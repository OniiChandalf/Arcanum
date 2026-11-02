import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates,reviewed,approve,identity} from './helpers/identity-candidates.mjs';
import {emptyCatalog,applyBatch,inventoryWithCatalog,productionProjection,recordReview,rollback} from '../scripts/rule-import/catalog.mjs';
import {createIdentityIndex,identityLabelErrors} from '../scripts/rule-import/identity.mjs';
import {digest} from '../scripts/rule-import/registry.mjs';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
import {sourceFingerprint} from '../scripts/rule-import/pipeline.mjs';

function imported(){
 const x=candidates();
 x.inventory=[{id:'required',name:'Required',category:'feat',identity:identity('required',['old-required']),definition:{name:'Required',category:'feat',ruleSet:'dnd-3.5',mechanics:{value:2},prerequisites:null}}];
 x.records[0].prerequisites={op:'feat',name:'Required',ids:['old-required']};
 const batch=reviewed(x),approval=approve(batch);
 const catalog=applyBatch(batch,approval,emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
 return {x,batch,approval,catalog};
}
test('current targets must retain their approved type, identity and mechanical definition',()=>{
 const {x,catalog}=imported();
 for(const change of [e=>e.category='spell',e=>e.identity.canonicalId='other',e=>e.definition.mechanics.value=3,e=>e.identity.aliases=[],e=>e.name='Impostor']){
  const current=structuredClone(x.inventory);change(current[0]);
  assert.throws(()=>productionProjection(catalog,x.registry,current));
 }
 assert.throws(()=>productionProjection(catalog,x.registry,[]));
});
test('unrelated inventory changes do not invalidate a retained dependency',()=>{
 const {x,catalog}=imported();
 const current=[...x.inventory,{id:'unrelated',name:'Unrelated',category:'spell'}];
 assert.equal(productionProjection(catalog,x.registry,current).rules.length,1);
});
test('a repeated signed import cannot bypass current validation through NOOP',()=>{
 const {x,batch,approval,catalog}=imported(),current=structuredClone(x.inventory);
 current[0].definition.mechanics.value=100;
 assert.throws(()=>applyBatch(batch,approval,catalog,current,x.registry,{dryRun:false}));
 assert.equal(applyBatch(batch,approval,catalog,x.inventory,x.registry,{dryRun:false}).action,'NOOP');
});
test('reference bindings and canonical identity survive projection and JSON reload',()=>{
 const {x,catalog}=imported();
 const projected=productionProjection(catalog,x.registry,x.inventory),record=projected.rules[0];
 assert.equal(record.identity.canonicalId,catalog.rules[0].id);
 assert.equal(record.provenance.approvalHash,digest(catalog.rules[0].approval));
 assert.equal(record.provenance.importRevision,1);
 assert.equal(record.references[0].identity.canonicalId,'required');
 assert.equal(record.references[0].definitionHash.length,64);
 assert.deepEqual(productionProjection(JSON.parse(JSON.stringify(catalog)),x.registry,x.inventory),projected);
});
test('rejection and explicit reapproval are required to bind a changed dependency',()=>{
 const {x,catalog,batch,approval}=imported();
 const current=structuredClone(x.inventory);current[0].definition.mechanics.value=3;
 const withdrawn=recordReview(batch,{decision:'REJECTED',reviewer:'Fixture',note:'Withdraw stale dependent'},catalog).catalog;
 const fresh=reviewed({...x,inventory:inventoryWithCatalog(current,withdrawn)});
 assert.throws(()=>applyBatch(fresh,approval,withdrawn,current,x.registry,{dryRun:false}));
 const grant=recordReview(fresh,{decision:'APPROVED',reviewer:'Fixture',note:'Reviewed changed target'},withdrawn);
 const next=applyBatch(fresh,grant.approval,grant.catalog,current,x.registry,{dryRun:false}).catalog;
 assert.equal(productionProjection(next,x.registry,current).rules.length,1);
 assert.throws(()=>productionProjection(next,x.registry,x.inventory));
});
test('rollback authenticates history but cannot certify drifted current targets',()=>{
 const {x,catalog}=imported(),undone=rollback(catalog,1,{reviewer:'Fixture',note:'Undo dependency fixture'});
 assert.equal(productionProjection(undone,x.registry,[]).rules.length,0);
 const current=structuredClone(x.inventory);current[0].category='spell';
 assert.throws(()=>productionProjection(catalog,x.registry,current));
});
test('all resolution label roles are reserved symmetrically',()=>{
 const a={id:'a',category:'feat',identity:identity('canon-a',['alias-a'])};
 for(const [id,canonical,aliases] of [['alias-a','new',[]],['b','alias-a',[]],['canon-a','new',[]],['b','new',['canon-a']],['b','new',['a']]]){
  const b={id,category:'feat',identity:identity(canonical,aliases)};
  assert.ok(identityLabelErrors(b,[a]).length);
 }
});
test('same canonical labels across qualified versions remain distinct',()=>{
 const a={id:'a',category:'feat',identity:{...identity('common'),version:'first'}};
 const b={id:'b',category:'feat',identity:{...identity('common'),version:'second'}};
 assert.deepEqual(identityLabelErrors(b,[a]),[]);
 const index=createIdentityIndex([a,b]);
 assert.throws(()=>index.resolve('common','feat'));
 assert.equal(index.resolve({id:'common',category:'feat',version:'second'}).entry.id,'b');
});
test('a type override cannot conceal a contradictory reference declaration',()=>{
 const index=createIdentityIndex([{id:'feat-a',category:'feat'}]);
 assert.throws(()=>index.resolve({id:'feat-a',category:'spell'},'feat'));
});
test('conflicting inventory rows cannot collapse into one apparently valid reference',()=>{
 const entries=[{id:'required',name:'Required',category:'feat',referenceHash:'first'},{id:'required',name:'Required',category:'feat',referenceHash:'second'}];
 assert.throws(()=>createIdentityIndex(entries).resolve('required','feat'));
});
test('CLI detects raw legacy drift and permits authorized withdrawal followed by fresh review',t=>{
 const f=fixture(t),r=f.read('rule-import/a-records.json')[0];
 r.prerequisites={op:'feat',name:'Power Attack',ids:['feat-power-attack']};
 f.json('rule-import/a-records.json',[r]);
 f.json('rule-import/a-reviews.json',[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-02',note:'Synthetic reference test'}]);
 f.prepare('a');const old=f.read(f.approval('a'));assertSuccess(f.imp('a'));
 const entries=f.read('public/compendium.json');entries.find(e=>e.id==='feat-power-attack').meta.Benefit='Synthetic changed target metadata';f.json('public/compendium.json',entries);
 assert.notEqual(f.cli('verify').status,0);
 assertSuccess(f.cli('reject',f.stage('a'),f.approval('a'),'Fixture','Withdraw stale reference'));
 assertSuccess(f.cli('verify'));f.json('rule-import/staging/old.json',old);
 assert.notEqual(f.cli('import',f.stage('a'),'rule-import/staging/old.json').status,0);
 f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
});

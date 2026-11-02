import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadInputs} from '../scripts/rule-import/io.mjs';
import {assessBatch} from '../scripts/rule-import/pipeline.mjs';
import {candidates,reviewed,identity} from './helpers/identity-candidates.mjs';
import {assertIdentityOwnership} from '../scripts/rule-import/identity.mjs';
import {emptyCatalog,recordReview,applyBatch,productionProjection,validateHistory,rollback,inventoryWithCatalog} from '../scripts/rule-import/catalog.mjs';
import {verifyAuthorization} from '../scripts/rule-import/authority.mjs';

function commit(x, catalog=emptyCatalog(), existing=[]){
 const batch=reviewed({...x,inventory:inventoryWithCatalog(existing,catalog)});
 const grant=recordReview(batch,{decision:'APPROVED',reviewer:'Synthetic operator',note:'Exact reviewed fixture'},catalog);
 return {batch,approval:grant.approval,catalog:applyBatch(batch,grant.approval,grant.catalog,existing,x.registry,{dryRun:false}).catalog};
}
for(const category of ['feat','spell']){
 test('unreferenced imported feat rejects a later legacy '+category+' owner of its public ID',()=>{
  const x=candidates(),first=commit(x),legacy=[{id:x.records[0].id,name:'Other definition',category}];
  const characters=[{feats:[{id:x.records[0].id,name:x.records[0].name,choice:'preserved'}]}];
  const before=JSON.stringify(characters),history=JSON.stringify(first.catalog);
  assert.throws(()=>productionProjection(first.catalog,x.registry,legacy),/ownership collision/);
  assert.throws(()=>applyBatch(first.batch,first.approval,first.catalog,legacy,x.registry,{dryRun:false}),/ownership collision/);
  // The signed history is intact. It does not certify the new inventory.
  assert.deepEqual(validateHistory(first.catalog),first.catalog);
  verifyAuthorization(first.approval);
  assert.equal(JSON.stringify(first.catalog),history);
  assert.equal(JSON.stringify(characters),before);
 });
}
test('two separate identical owners cannot establish identity equivalence by matching payloads',()=>{
 const x=candidates(),first=commit(x);
 assert.throws(()=>productionProjection(first.catalog,x.registry,inventoryWithCatalog([],first.catalog)),/ownership collision/);
});
test('aliases reserve public and canonical labels across every type',()=>{
 const a={id:'a',category:'feat',identity:identity('canonical-a',['alias-a'])};
 for(const other of [
  {id:'alias-a',category:'spell'},
  {id:'b',category:'spell',identity:identity('alias-a')},
  {id:'b',category:'feat',identity:identity('canonical-b',['a'])}
 ])assert.throws(()=>assertIdentityOwnership([a],[other]),/ownership collision/);
});
test('duplicate canonical identities fail even with unique public IDs and no references',()=>{
 const a={id:'a',category:'feat',identity:identity('shared')};
 assert.throws(()=>assertIdentityOwnership([a],[{...a,id:'b'}]),/Canonical identity ownership collision/);
});
test('qualified canonical versions and categories may share labels while public IDs stay unique',()=>{
 const a={id:'a',category:'feat',identity:{...identity('family'),version:'v1'}};
 const b={id:'b',category:'feat',identity:{...identity('family'),version:'v2'}};
 const c={id:'c',category:'spell',identity:{...identity('family'),version:'v1'}};
 assert.doesNotThrow(()=>assertIdentityOwnership([a,b],[c]));
});
test('unrelated duplicate legacy public IDs fail current generation validation',()=>{
 const x=candidates(),first=commit(x);
 assert.throws(()=>productionProjection(first.catalog,x.registry,[{id:'legacy',category:'feat'},{id:'legacy',category:'spell'}]),/ownership collision/);
});
test('approved version supersession uses new public IDs and survives rollback without remapping selections',()=>{
 const x=candidates(['Original fixture','Revised fixture']);
 for(let i=0;i<2;i++){
  const r=x.records[i];r.identity={...identity('family'),version:'v'+(i+1)};
  x.registry.sources[0].documents[i].version=r.identity.version;
 }
 x.records[1].identity.relationship={kind:'supersedes',target:{id:x.records[0].id,category:'feat',version:'v1'},reason:'Explicit synthetic revised source'};
 const old=commit({...x,records:[x.records[0]]});
 const next=commit({...x,records:[x.records[1]]},old.catalog);
 assert.deepEqual(productionProjection(next.catalog,x.registry).rules.map(r=>r.id),x.records.map(r=>r.id));
 const undone=rollback(next.catalog,2,{reviewer:'Fixture',note:'Undo revised definition'});
 assert.deepEqual(productionProjection(undone,x.registry).rules.map(r=>r.id),[x.records[0].id]);
 assert.deepEqual(undone.rules[0].approval,old.approval);
});
test('an exact generation reload preserves the signed rule and public ID',()=>{
 const x=candidates(),first=commit(x);
 assert.deepEqual(productionProjection(JSON.parse(JSON.stringify(first.catalog)),x.registry),
  productionProjection(first.catalog,x.registry));
 assert.equal(first.catalog.rules[0].id,x.records[0].id);
});

test('the three real pilot definitions remain NOOP comparisons with their original public IDs',()=>{
 const input=loadInputs('rule-import/pilot/manifest.json');
 const before=JSON.stringify(input.records),batch=assessBatch(input);
 assert.deepEqual(batch.entries.map(e=>e.record.id),['feat-improved-initiative','feat-great-fortitude','feat-iron-will']);
 assert.ok(batch.entries.every(e=>e.action==='NOOP'&&e.state==='SOURCE_VERIFIED'));
 assert.equal(JSON.stringify(input.records),before);
});

test('legacy identity metadata inside a definition cannot bypass alias ownership',()=>{
 const a={id:'a',category:'feat',identity:identity('canonical-a',['reserved'])};
 const legacy={id:'b',category:'spell',definition:{identity:identity('reserved')}};
 assert.throws(()=>assertIdentityOwnership([a],[legacy]),/ownership collision/);
});

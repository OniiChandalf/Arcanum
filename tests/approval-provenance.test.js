import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
import {loadInputs} from '../scripts/rule-import/io.mjs';
import {digest,sha256} from '../scripts/rule-import/registry.mjs';
import {assessBatch,checkBatch,reviewBatch,sourceFingerprint} from '../scripts/rule-import/pipeline.mjs';
import {applyBatch,emptyCatalog,productionProjection,rollback} from '../scripts/rule-import/catalog.mjs';
import {authorize,verifyAuthorization} from '../scripts/rule-import/authority.mjs';

function candidate(){
 const pilot=loadInputs('rule-import/pilot/manifest.json'),r=structuredClone(pilot.records[0]);
 const bytes=Buffer.from('<h2 id="fixture">Approval Fixture</h2><p>Synthetic benefit.</p>');
 const source={...structuredClone(pilot.registry.sources.at(-1)),id:'approval-source',documents:[{id:'approval-file',sha256:sha256(bytes)}],errata:[]};
 r.id='approval-fixture';r.name='Approval Fixture';r.source={bookId:source.id,fileId:'approval-file',anchor:'fixture',section:r.name,fileSha256:sha256(bytes),sectionSha256:sha256(r.name+' Synthetic benefit.')};r.sourceFacts={benefit:'Synthetic benefit.',special:null};
 const x={records:[r],registry:{schemaVersion:1,sources:[source]},documents:{'approval-file':{format:'html',bytes}},inventory:[],reviews:[]};
 x.reviews=[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-01',note:'Synthetic'}];
 return x;
}
const approve=b=>reviewBatch(b,{decision:'APPROVED',reviewer:'Display name',note:'Reviewed synthetic source'});
function imported(){
 const x=candidate(),batch=assessBatch(x),approval=approve(batch);
 return {x,batch,approval,catalog:applyBatch(batch,approval,emptyCatalog(),[],x.registry,{dryRun:false}).catalog};
}
function rehash(b){delete b.batchHash;b.batchHash=digest(b);}

test('changed content and recalculated hashes cannot reuse verified outcomes or approval signatures',()=>{
 const {x,batch,approval}=imported();
 batch.entries[0].record.mechanics.benefits[0].value=20;
 batch.entries[0].ruleHash=digest(batch.entries[0].record);rehash(batch);
 assert.throws(()=>checkBatch(batch));
 // Even an independently restaged/review-receipted candidate needs a new authorized approval.
 x.records[0].mechanics.benefits[0].value=20;x.reviews[0].ruleHash=digest(x.records[0]);
 const fresh=assessBatch(x);
 assert.throws(()=>applyBatch(fresh,approval,emptyCatalog(),[],x.registry,{dryRun:false}));
});
test('manual conflict relabeling, removed stages and forged ADD outcomes fail independent reassessment',()=>{
 const x=candidate();x.inventory=[{id:x.records[0].id,definition:null}];
 const b=assessBatch(x),e=b.entries[0];e.state='SOURCE_VERIFIED';e.steps=[];e.action='ADD';rehash(b);
 assert.throws(()=>approve(b));
});
test('rule type, identifier and source changes invalidate the exact authorized payload',()=>{
 const {x,batch,approval}=imported();
 for(const mutate of [b=>b.entries[0].record.id='another',b=>b.entries[0].record.category='spell',b=>b.entries[0].record.source.bookId='other']){
  const b=structuredClone(batch);mutate(b);rehash(b);
  assert.throws(()=>applyBatch(b,approval,emptyCatalog(),[],x.registry,{dryRun:false}));
 }
});
test('reviewer text, review action, context and decision cannot impersonate signing authority',()=>{
 const {approval}=imported();
 for(const mutate of [a=>a.reviewer='Another',a=>a.action='OTHER',a=>a.authorizationContext.keyId='invented',a=>delete a.authorization,a=>a.decision='REJECTED']){
  const a=structuredClone(approval);mutate(a);assert.throws(()=>verifyAuthorization(a));
 }
});
test('missing key, wrong key permissions and arbitrary self-declared approvals fail closed',()=>{
 const {x,batch}=imported(),file=process.env.ARCANUM_IMPORT_PRIVATE_KEY;
 try{
  process.env.ARCANUM_IMPORT_PRIVATE_KEY=file+'.missing';assert.throws(()=>approve(batch));
  process.env.ARCANUM_IMPORT_PRIVATE_KEY=file;fs.chmodSync(file,0o644);assert.throws(()=>approve(batch));
 }finally{process.env.ARCANUM_IMPORT_PRIVATE_KEY=file;fs.chmodSync(file,0o600);}
 assert.throws(()=>applyBatch(batch,{batchHash:batch.batchHash,decision:'APPROVED',reviewer:'Owner',note:'claim'},emptyCatalog(),[],x.registry,{dryRun:false}));
 assert.throws(()=>reviewBatch(batch,{decision:'APPROVED',reviewer:'',note:'Incomplete'}));
});
test('no event, orphaned approval and tampered import history cannot project rules',()=>{
 const {x,catalog}=imported();
 for(const mutate of [c=>c.events=[],c=>delete c.events[0].evidence,c=>c.events[0].added=[],c=>c.events[0].beforeRules=[{}],c=>c.rules[0].mechanics.benefits[0].value=7,c=>c.events[0].approval.note='tampered',c=>c.revision++,c=>c.schemaVersion=999]){
  const c=structuredClone(catalog);mutate(c);assert.throws(()=>productionProjection(c,x.registry));
 }
 assert.equal(productionProjection(catalog,x.registry).rules.length,1);
});
test('legitimate repeated approvals, restart serialization and imports remain idempotent',()=>{
 const {x,batch,approval,catalog}=imported();assert.deepEqual(approve(batch),approval);
 const reloaded=JSON.parse(JSON.stringify(catalog));
 assert.equal(productionProjection(reloaded,x.registry).rules.length,1);
 assert.equal(applyBatch(batch,approval,reloaded,[],x.registry,{dryRun:false}).action,'NOOP');
 const restored=rollback(reloaded,1,{reviewer:'Fixture',note:'Rollback'});
 assert.throws(()=>applyBatch(batch,approval,restored,[],x.registry,{dryRun:false}));
 const reviewed=reviewBatch(batch,{decision:'APPROVED',reviewer:'Fixture',note:'Reapprove after rollback',catalogHash:digest(restored)});
 assert.equal(applyBatch(batch,reviewed,restored,[],x.registry,{dryRun:false}).action,'IMPORTED');
});
test('signed rollback cannot be changed or transplanted into another catalog history',()=>{
 const {x,catalog}=imported(),restored=rollback(catalog,1,{reviewer:'Fixture',note:'Undo'});
 assert.equal(productionProjection(restored,x.registry).rules.length,0);
 restored.events.at(-1).note='changed';assert.throws(()=>productionProjection(restored,x.registry));
});
test('actual CLI rejects unauthorized and tampered approvals and preflight replays committed evidence',t=>{
 const f=fixture(t),catalog='rule-import/catalog.json',snapshot='rule-import/transaction.json';
 const prior=f.read(catalog);
 let r=f.inject("delete process.env.ARCANUM_IMPORT_PRIVATE_KEY;process.env.ARCANUM_IMPORT_PRIVATE_KEY='/missing/unauthorized';",['approve',f.stage('a'),f.approval('a'),'Untrusted','claim']);
 assert.notEqual(r.status,0);assert.deepEqual(f.read(catalog),prior);
 const approval=f.read(f.approval('a'));approval.reviewer='changed';f.json(f.approval('a'),approval);
 assert.notEqual(f.imp('a').status,0);f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
 const state=f.read(snapshot);state.catalog.events.at(-1).added=[];
 // An attacker able to rewrite candidate/store files but not the external key
 // can recompute every ordinary checksum and both exports.
 const code="import fs from 'node:fs';import {digest} from './scripts/rule-import/registry.mjs';const s=JSON.parse(fs.readFileSync('"+snapshot+"'));s.catalog.events.at(-1).added=[];delete s.hash;s.hash=digest(s);fs.writeFileSync('"+snapshot+"',JSON.stringify(s));fs.writeFileSync('"+catalog+"',JSON.stringify(s.catalog));";
 assertSuccess(f.run('--input-type=module','-e',code));
 assert.notEqual(f.cli('verify').status,0);assert.notEqual(f.cli('recover').status,0);
});
test('an interrupted approval write retains the old signed decision and safe retry persists a valid review',t=>{
 const f=fixture(t),old=f.read(f.approval('a'));
 const source="const fs=require('node:fs'),mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('/"+f.approval('a')+"'))process.kill(process.pid,'SIGKILL');return mv(a,b)}";
 assert.notEqual(f.inject(source,['reject',f.stage('a'),f.approval('a'),'Fixture','Reject']).status,0);
 assert.deepEqual(f.read(f.approval('a')),old);f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
});

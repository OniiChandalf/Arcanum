import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates,reviewed,identity} from './helpers/identity-candidates.mjs';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
import {digest} from '../scripts/rule-import/registry.mjs';
import {reviewBatch} from '../scripts/rule-import/pipeline.mjs';
import {emptyCatalog,applyBatch,inventoryWithCatalog,productionProjection,validateHistory,rollback,recordReview} from '../scripts/rule-import/catalog.mjs';
import {verifyAuthorization} from '../scripts/rule-import/authority.mjs';
import {generationHash} from '../scripts/rule-import/review-history.mjs';

const decision=(batch,catalog,value='APPROVED',note='Explicit synthetic review')=>recordReview(batch,{decision:value,reviewer:'Lifecycle fixture',note},catalog);
const stage=(x,catalog)=>reviewed({...x,inventory:inventoryWithCatalog([],catalog)});
function imported(x,catalog=emptyCatalog()){
 const batch=stage(x,catalog),review=decision(batch,catalog);
 const next=applyBatch(batch,review.approval,review.catalog,[],x.registry,{dryRun:false}).catalog;
 return {catalog:next,batch,approval:review.approval};
}
const names=catalog=>catalog.rules.map(r=>r.name);
const reload=value=>JSON.parse(JSON.stringify(value));
const cache='rule-import/catalog.json',snapshot='rule-import/transaction.json';
const renameHook=(file,action)=>"const fs=require('node:fs'),mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith("+JSON.stringify('/'+file)+")){"+action+"}return mv(a,b)}";

test('E01 recorded rejection blocks copied legacy and new approvals before idempotent replay',()=>{
 const x=candidates(),b=stage(x,emptyCatalog());
 const legacy=reviewBatch(b,{decision:'APPROVED',reviewer:'Prior operator',note:'Prior valid review'});
 const rejected=decision(b,emptyCatalog(),'REJECTED');
 assert.throws(()=>applyBatch(b,legacy,rejected.catalog,[],x.registry,{dryRun:false}),/rejected|revoked|superseded/);
 const freshButUnrecorded=reviewBatch(b,{decision:'APPROVED',reviewer:'Operator',note:'Unrecorded',catalogHash:generationHash(rejected.catalog)});
 assert.throws(()=>applyBatch(b,freshButUnrecorded,rejected.catalog,[],x.registry,{dryRun:false}),/recorded review/);
 const grant=decision(b,rejected.catalog);
 const committed=applyBatch(b,grant.approval,grant.catalog,[],x.registry,{dryRun:false}).catalog;
 const withdrawn=decision(b,committed,'REJECTED','Withdraw committed definition');
 assert.deepEqual(withdrawn.catalog.rules,[]);
 assert.throws(()=>applyBatch(b,grant.approval,withdrawn.catalog,[],x.registry,{dryRun:false}),/rejected|revoked/);
 assert.equal(validateHistory(reload(withdrawn.catalog)).events.length,1);
});
test('E02 rejection and fresh explicit reapproval survive restarts and preserve the full chain',()=>{
 const x=candidates(),first=imported(x),rejected=decision(first.batch,first.catalog,'REJECTED');
 const restored=reload(rejected.catalog),newBatch=stage(x,restored),newReview=decision(newBatch,restored);
 assert.equal(newReview.approval.reviewSequence,3);
 assert.notDeepEqual(newReview.approval,first.approval);
 assert.throws(()=>applyBatch(first.batch,first.approval,newReview.catalog,[],x.registry,{dryRun:false}));
 const next=applyBatch(newBatch,newReview.approval,newReview.catalog,[],x.registry,{dryRun:false}).catalog;
 assert.equal(next.events.length,2);assert.equal(next.rules.length,1);
 assert.deepEqual(validateHistory(reload(next)),next);
 assert.equal(applyBatch(newBatch,newReview.approval,next,[],x.registry,{dryRun:false}).action,'NOOP');
 assert.equal(productionProjection(next,x.registry).rules.length,1);
});
test('E03 withdrawal preserves unrelated approvals and requires a new import generation',()=>{
 const x=candidates(['Alpha','Beta']);
 const a=imported({...x,records:[x.records[0]]}),b=imported({...x,records:[x.records[1]]},a.catalog);
 const rejected=decision(a.batch,b.catalog,'REJECTED');
 assert.deepEqual(names(rejected.catalog),['Beta']);
 assert.deepEqual(rejected.catalog.rules[0].approval,b.approval);
 assert.equal(productionProjection(rejected.catalog,x.registry).rules.length,1);
 const restored=imported({...x,records:[x.records[0]]},rejected.catalog);
 assert.deepEqual(names(restored.catalog),['Beta','Alpha']);assert.equal(restored.catalog.events.length,3);
});
test('E04 signed review metadata and exact source/content bindings cannot be edited',()=>{
 const x=candidates(),first=imported(x);
 for(const mutate of [r=>r.decision='REJECTED',r=>r.bindings[0].id='other',r=>r.bindings[0].category='spell',r=>r.bindings[0].ruleHash='a'.repeat(64),r=>r.bindings[0].sourceFingerprint='b'.repeat(64),r=>r.reviewSequence++,r=>r.previousReviewHash='c'.repeat(64)]){
  const changed=reload(first.catalog);mutate(changed.reviews[0]);assert.throws(()=>validateHistory(changed));
 }
 const b=reload(first.batch);b.entries[0].record.dependencies=['other'];delete b.batchHash;b.batchHash=digest(b);
 assert.throws(()=>applyBatch(b,first.approval,first.catalog,[],x.registry,{dryRun:false}));
});
test('E05 reordered, selectively deleted and incomplete review history fails closed',()=>{
 const x=candidates(),b=stage(x,emptyCatalog()),a=decision(b,emptyCatalog()),r=decision(b,a.catalog,'REJECTED'),again=decision(b,r.catalog);
 const committed=applyBatch(b,again.approval,again.catalog,[],x.registry,{dryRun:false}).catalog;
 for(const mutate of [c=>c.reviews.splice(1,1),c=>c.reviews.reverse(),c=>delete c.reviews,c=>c.reviews.push({...c.reviews.at(-1),catalogRevision:999}),c=>c.reviews[1]=null]){
  const changed=reload(committed);mutate(changed);assert.throws(()=>validateHistory(changed));
 }
 assert.equal(validateHistory(committed).reviews.length,3);
});
test('E06 repeated exact review decisions are idempotent; a new decision needs new authority',()=>{
 const x=candidates(),b=stage(x,emptyCatalog()),a=decision(b,emptyCatalog());
 const repeat=decision(b,a.catalog);assert.equal(repeat.action,'NOOP');assert.deepEqual(repeat.approval,a.approval);
 const rejection=decision(b,a.catalog,'REJECTED'),repeatRejection=decision(b,rejection.catalog,'REJECTED');
 assert.equal(repeatRejection.action,'NOOP');assert.equal(repeatRejection.catalog.reviews.length,2);
 const again=decision(b,rejection.catalog);assert.equal(again.approval.reviewSequence,3);
 assert.equal(again.catalog.revision,0);
});
test('E07 rollback cannot restore a generation withdrawn after a later import',()=>{
 const x=candidates(['Unrelated','Withdrawn','Latest']);
 const c=imported({...x,records:[x.records[0]]}),a=imported({...x,records:[x.records[1]]},c.catalog),b=imported({...x,records:[x.records[2]]},a.catalog);
 const rejected=decision(a.batch,b.catalog,'REJECTED');
 assert.deepEqual(names(rejected.catalog),['Unrelated','Latest']);
 const undone=rollback(rejected.catalog,3,{reviewer:'Fixture',note:'Undo latest without resurrecting withdrawn rules'});
 assert.deepEqual(names(undone),['Unrelated']);assert.equal(undone.reviews.length,4);
 assert.deepEqual(validateHistory(reload(undone)),undone);
 assert.throws(()=>rollback(undone,3,{reviewer:'Fixture',note:'Repeat'}),/latest import/);
 assert.throws(()=>rollback(undone,1,{reviewer:'Fixture',note:'Arbitrary old generation'}),/latest import/);
});
test('E08 later approval does not un-revoke old generations during rollback',()=>{
 const x=candidates(['Alpha','Beta']),a=imported({...x,records:[x.records[0]]}),b=imported({...x,records:[x.records[1]]},a.catalog);
 const rejected=decision(a.batch,b.catalog,'REJECTED');
 const nextBatch=stage({...x,records:[x.records[0]]},rejected.catalog),pending=decision(nextBatch,rejected.catalog);
 const undone=rollback(pending.catalog,2,{reviewer:'Fixture',note:'Pending approval is not a committed replacement'});
 assert.deepEqual(undone.rules,[]);
 assert.throws(()=>applyBatch(nextBatch,pending.approval,undone,[],x.registry,{dryRun:false}),/different catalog/);
});
test('E09 rollback/reimport publication checks use the active signed review generation',()=>{
 const x=candidates(),first=imported(x),open=structuredClone(x.registry.sources[0].licensing);
 const undone=rollback(first.catalog,1,{reviewer:'Fixture',note:'Withdraw first import'});
 x.registry.sources[0].licensing={status:'proprietary',publication:'hold',note:'Explicit new source review hold'};
 const second=imported(x,undone);assert.equal(productionProjection(second.catalog,x.registry).rules.length,0);
 x.registry.sources[0].licensing=open;
 assert.equal(productionProjection(reload(second.catalog),x.registry).rules.length,0);
 const again=rollback(second.catalog,3,{reviewer:'Fixture',note:'Withdraw held generation'});
 const third=imported(x,again);assert.equal(productionProjection(third.catalog,x.registry).rules.length,1);
 assert.equal(third.catalog.events.length,5);
});
test('E10 withdrawn dependency generations hold dependents until explicit withdrawal and reapproval',()=>{
 const x=candidates(['Alpha','Beta']);x.records[0].identity=identity(x.records[0].id,['alpha-alias']);
 const a=imported({...x,records:[x.records[0]]});
 x.records[1].prerequisites={op:'reference',ref:{id:'alpha-alias',category:'feat'}};
 const b=imported({...x,records:[x.records[1]]},a.catalog),rejected=decision(a.batch,b.catalog,'REJECTED');
 assert.deepEqual(names(rejected.catalog),['Beta']);assert.equal(productionProjection(rejected.catalog,x.registry).rules.length,0);
 const replacement=imported({...x,records:[x.records[0]]},rejected.catalog);
 assert.deepEqual(productionProjection(replacement.catalog,x.registry).rules.map(r=>r.name),['Alpha']);
 const withdrawDependent=decision(b.batch,replacement.catalog,'REJECTED');
 const reviewedDependent=imported({...x,records:[x.records[1]]},withdrawDependent.catalog);
 assert.equal(productionProjection(reviewedDependent.catalog,x.registry).rules.length,2);
});
test('E11 advisory references do not make an unrelated approval executable or require acquisition',()=>{
 const x=candidates(['Alpha','Beta']),a=imported({...x,records:[x.records[0]]});
 x.records[1].relatedRules=[{id:x.records[0].id,category:'feat',kind:'advisory'}];
 const b=imported({...x,records:[x.records[1]]},a.catalog),rejected=decision(a.batch,b.catalog,'REJECTED');
 assert.deepEqual(productionProjection(rejected.catalog,x.registry).rules.map(r=>r.name),['Beta']);
});
test('E12 valid legacy imported events remain byte-for-byte unchanged when reviews are introduced',()=>{
 const x=candidates(),b=stage(x,emptyCatalog()),a=reviewBatch(b,{decision:'APPROVED',reviewer:'Prior operator',note:'Prior valid import'});
 const old=applyBatch(b,a,emptyCatalog(),[],x.registry,{dryRun:false}).catalog,oldEvents=reload(old.events);
 const rejected=decision(b,old,'REJECTED');assert.deepEqual(rejected.catalog.events,oldEvents);
 assert.deepEqual(rejected.catalog.rules,[]);assert.equal(validateHistory(rejected.catalog).reviews.length,1);
 assert.throws(()=>applyBatch(b,a,rejected.catalog,[],x.registry,{dryRun:false}),/rejected|revoked/);
 verifyAuthorization(oldEvents[0].approval);
});
test('E13 review authority cannot replace missing staged/source evidence or a wrong source',()=>{
 const x=candidates(),b=stage(x,emptyCatalog());
 const missing=reload(b);delete missing.evidence.documents;delete missing.batchHash;missing.batchHash=digest(missing);
 assert.throws(()=>decision(missing,emptyCatalog()));
 const grant=decision(b,emptyCatalog()),changed=reload(b);changed.entries[0].record.source.bookId='other-source';delete changed.batchHash;changed.batchHash=digest(changed);
 assert.throws(()=>applyBatch(changed,grant.approval,grant.catalog,[],x.registry,{dryRun:false}));
});

test('E14 CLI rejection after import survives restart, blocks old approval, and permits explicit restaged reapproval',t=>{
 const f=fixture(t),old=f.read(f.approval('a'));assertSuccess(f.imp('a'));
 f.prepare('b');assertSuccess(f.imp('b'));
 f.json('rule-import/staging/old-a.json',old);
 assertSuccess(f.cli('reject',f.stage('a'),f.approval('a'),'Fixture','Withdraw committed rule'));
 assert.deepEqual(f.read(cache).rules.map(r=>r.id),['fixture-b']);assertSuccess(f.cli('verify'));
 assert.notEqual(f.cli('import',f.stage('a'),'rule-import/staging/old-a.json').status,0);
 f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
 assert.deepEqual(f.read(cache).rules.map(r=>r.id),['fixture-b','fixture-a']);
 assert.deepEqual(f.read(cache).events[0].preserved,['feat-improved-initiative','feat-great-fortitude','feat-iron-will']);
});
test('E15 uncommitted approval cache cannot authorize import after failed snapshot persistence',t=>{
 const f=fixture(t),before=f.read(cache),old=f.read(f.approval('a'));
 const result=f.inject(renameHook(snapshot,"throw Error('injected review snapshot failure');"),['approve',f.stage('a'),f.approval('a'),'Fixture','New explicit review']);
 assert.notEqual(result.status,0);assert.deepEqual(f.read(cache),before);
 assert.notDeepEqual(f.read(f.approval('a')),old);assert.notEqual(f.imp('a').status,0);
 assertSuccess(f.cli('recover'));f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
});
test('E16 interrupted committed rejection recovers withdrawal and preserves unrelated imports',t=>{
 const f=fixture(t),old=f.read(f.approval('a'));assertSuccess(f.imp('a'));f.prepare('b');assertSuccess(f.imp('b'));
 f.json('rule-import/staging/old-a.json',old);
 const result=f.inject(renameHook(cache,"process.kill(process.pid,'SIGKILL');"),['reject',f.stage('a'),f.approval('a'),'Fixture','Withdraw with interrupted export']);
 assert.notEqual(result.status,0);assert.notEqual(f.cli('verify').status,0);
 assertSuccess(f.cli('recover'));assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 assert.deepEqual(f.read(cache).rules.map(r=>r.id),['fixture-b']);
 assert.notEqual(f.cli('import',f.stage('a'),'rule-import/staging/old-a.json').status,0);
 assert.equal(f.read(cache).reviews.at(-1).decision,'REJECTED');
});
test('E17 concurrent approval cannot race a rollback, and recovered rollback retains review history',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));
 const args=['scripts/import-rules.mjs','approve',f.stage('b'),f.approval('b'),'Fixture','Competing review'];
 const action="const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{encoding:'utf8'});fs.writeFileSync('review-race.json',JSON.stringify({status:r.status,error:r.stderr}));";
 assertSuccess(f.inject(renameHook(snapshot,action),['rollback','2','Fixture','Rollback with competing review']));
 assert.equal(f.read('review-race.json').status,1);assert.match(f.read('review-race.json').error,/busy/);
 assertSuccess(f.cli('recover'));assert.deepEqual(f.read(cache).rules,[]);assertSuccess(f.cli('verify'));
 assert.notEqual(f.cli('rollback','2','Fixture','Repeat').status,0);
 assert.notEqual(f.imp('a').status,0);f.prepare('a');assertSuccess(f.imp('a'));
});
test('E18 concurrent rejection is busy during import and withdraws safely when retried',t=>{
 const f=fixture(t),args=['scripts/import-rules.mjs','reject',f.stage('a'),f.approval('a'),'Fixture','Concurrent rejection'];
 const action="const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{encoding:'utf8'});fs.writeFileSync('reject-race.json',JSON.stringify({status:r.status,error:r.stderr}));";
 assertSuccess(f.inject(renameHook(snapshot,action)));
 assert.equal(f.read('reject-race.json').status,1);assert.match(f.read('reject-race.json').error,/busy/);
 assertSuccess(f.cli(...args.slice(1)));assert.deepEqual(f.read(cache).rules,[]);assert.notEqual(f.imp('a').status,0);assertSuccess(f.cli('verify'));
});
test('E19 recomputed snapshot checksums cannot conceal modified review or deleted authority',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));const original=f.read(snapshot);
 for(const mutate of [s=>s.catalog.reviews.at(-1).decision='REJECTED',s=>delete s.catalog.reviews]){
  const changed=reload(original);mutate(changed);delete changed.hash;changed.hash=digest(changed);f.json(snapshot,changed);
  const before=f.read(cache);assert.notEqual(f.cli('recover').status,0);assert.deepEqual(f.read(cache),before);
 }
 f.json(snapshot,original);assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
});
test('E20 rejection fsync failure reports no success; recovery resolves the committed decision',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));
 // Receipt uses barriers 1-3, then snapshot rename precedes barrier 6.
 const hook="const fs=require('node:fs'),sync=fs.fsyncSync;let n=0;fs.fsyncSync=fd=>{if(++n===6)throw Error('injected review fsync failure');return sync(fd)}";
 const result=f.inject(hook,['reject',f.stage('a'),f.approval('a'),'Fixture','Withdraw with uncertain acknowledgement']);
 assert.notEqual(result.status,0);assert.match(result.stderr,/did not acknowledge success/);
 assertSuccess(f.cli('recover'));assert.deepEqual(f.read(cache).rules,[]);assert.notEqual(f.imp('a').status,0);assertSuccess(f.cli('verify'));
});
test('E21 an approval cannot endorse stale imported inventory while an exact historical rejection remains possible',()=>{
 const x=candidates(['Alpha','Beta']),stale=stage({...x,records:[x.records[1]]},emptyCatalog());
 const a=imported({...x,records:[x.records[0]]});
 assert.throws(()=>decision(stale,a.catalog),/inventory changed/);
 const rejected=decision(a.batch,a.catalog,'REJECTED');assert.deepEqual(rejected.catalog.rules,[]);
});
test('E22 projection generations distinguish review-only withdrawals from imports and remain stable on replay',()=>{
 const x=candidates(),first=imported(x),before=productionProjection(first.catalog,x.registry);
 const rejected=decision(first.batch,first.catalog,'REJECTED'),after=productionProjection(rejected.catalog,x.registry);
 assert.equal(after.revision,before.revision);assert.equal(after.reviewSequence,before.reviewSequence+1);
 assert.equal(before.rules.length,1);assert.equal(after.rules.length,0);
 assert.deepEqual(productionProjection(reload(rejected.catalog),x.registry),after);
 const repeat=decision(first.batch,rejected.catalog,'REJECTED');
 assert.deepEqual(productionProjection(repeat.catalog,x.registry),after);
});
test('E23 independently approved competing payloads keep their authority until a commit selects one',()=>{
 const x=candidates(),a=stage(x,emptyCatalog()),first=decision(a,emptyCatalog());
 const other={...x,records:structuredClone(x.records)};other.records[0].mechanics.benefits[0].value=9;
 const b=stage(other,first.catalog),second=decision(b,first.catalog);
 const winner=applyBatch(a,first.approval,second.catalog,[],x.registry,{dryRun:false}).catalog;
 assert.equal(winner.rules[0].mechanics.benefits[0].value,4);
 assert.throws(()=>applyBatch(b,second.approval,winner,[],x.registry,{dryRun:false}),/different catalog|Catalog changed/);
 const rejection=decision(b,second.catalog,'REJECTED');
 assert.throws(()=>applyBatch(b,second.approval,rejection.catalog,[],x.registry,{dryRun:false}),/rejected|revoked/);
 assert.throws(()=>applyBatch(a,first.approval,rejection.catalog,[],x.registry,{dryRun:false}),/rejected|revoked/);
});
test('E24 rejecting a conflicting proposal does not withdraw an existing different definition',()=>{
 const x=candidates(),first=imported(x),other={...x,records:structuredClone(x.records)};
 other.records[0].mechanics.benefits[0].value=9;
 const conflict=stage(other,first.catalog);assert.equal(conflict.entries[0].state,'CONFLICT_REVIEW');
 const rejected=decision(conflict,first.catalog,'REJECTED');
 assert.deepEqual(rejected.catalog.rules,first.catalog.rules);
 assert.equal(productionProjection(rejected.catalog,x.registry).rules.length,1);
 assert.throws(()=>applyBatch(first.batch,first.approval,rejected.catalog,[],x.registry,{dryRun:false}),/rejected|revoked/);
});

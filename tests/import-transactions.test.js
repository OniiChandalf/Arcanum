import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
const catalog='rule-import/catalog.json',projection='src/rules-data/imported-rules.json',snapshot='rule-import/transaction.json';
const ids=f=>f.read(catalog).rules.map(r=>r.id);
const renameHook=(target,action)=>"const fs=require('node:fs'),rename=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith("+JSON.stringify('/'+target)+")){"+action+"}return rename(a,b)}";

test('overlapping imports reject busy writers; restaged disjoint successes all persist after reload',t=>{
 const f=fixture(t);
 const commands=['b','c'].map(s=>['scripts/import-rules.mjs','import',f.stage(s),f.approval(s)]);
 const hook="const cp=require('node:child_process');fs.writeFileSync('competing.json',JSON.stringify("+JSON.stringify(commands)+".map(a=>cp.spawnSync(process.execPath,a,{encoding:'utf8'}).status)));";
 assertSuccess(f.inject(renameHook(snapshot,hook)));
 assert.deepEqual(f.read('competing.json'),[1,1]);assert.deepEqual(ids(f),['fixture-a']);
 // Old reviews cannot silently merge against a different inventory.
 assert.notEqual(f.imp('b').status,0);
 for(const s of ['b','c']){f.prepare(s);assertSuccess(f.imp(s));}
 assert.deepEqual(ids(f),['fixture-a','fixture-b','fixture-c']);
 assertSuccess(f.cli('verify'));
 const state=f.read(snapshot);
 assert.deepEqual(state.catalog,f.read(catalog));assert.deepEqual(state.projection,f.read(projection));
 assert.ok(state.catalog.events.slice(1).every(e=>e.evidence.batch&&e.evidence.approval));
 assert.deepEqual(state.catalog.events.slice(1).flatMap(e=>e.added),ids(f));
});

test('overlapping same-rule imports acknowledge once and retries are idempotent',t=>{
 const f=fixture(t),args=['scripts/import-rules.mjs','import',f.stage('a'),f.approval('a')];
 const hook="const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{encoding:'utf8'});fs.writeFileSync('nested.json',JSON.stringify({status:r.status,error:r.stderr}));";
 assertSuccess(f.inject(renameHook(projection,hook)));
 assert.equal(f.read('nested.json').status,1);assert.match(f.read('nested.json').error,/busy/);
 for(let i=0;i<3;i++){const r=f.imp('a');assertSuccess(r);assert.equal(JSON.parse(r.stdout).action,'NOOP');}
 assert.deepEqual(ids(f),['fixture-a']);assert.equal(f.read(catalog).events.length,2);
});

for(const boundary of [snapshot,projection,catalog]){
 for(const mode of ['throw','kill']){
  test(mode+' before '+boundary+' produces no success and recovers without losing an acknowledged import',t=>{
   const f=fixture(t);
   // Retain one successful import before every failure experiment.
   assertSuccess(f.imp('b'));f.prepare('a');
   const before=f.read(catalog);
   const action=mode==='throw'?"throw Error('injected disk error');":"process.kill(process.pid,'SIGKILL');";
   const result=f.inject(renameHook(boundary,action));
   assert.notEqual(result.status,0);
   if(boundary===snapshot){
    assert.deepEqual(f.read(catalog),before);
    assertSuccess(f.cli('verify'));
   }else{
    assert.notEqual(f.cli('verify').status,0);
    assert.notEqual(f.imp('a').status,0);
   }
   assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
   assert.ok(ids(f).includes('fixture-b'));
   assertSuccess(f.imp('a'));
   assert.deepEqual(ids(f),['fixture-b','fixture-a']);
   assert.equal(f.read(catalog).events.length,3);
  });
 }
}

test('failed file or directory fsync cannot acknowledge success; recovery establishes durability',t=>{
 const f=fixture(t);
 const hook="const fs=require('node:fs'),sync=fs.fsyncSync;let n=0;fs.fsyncSync=fd=>{if(++n===3)throw Error('injected fsync');return sync(fd)}";
 const result=f.inject(hook);
 assert.notEqual(result.status,0);assert.match(result.stderr,/did not acknowledge success/);
 assertSuccess(f.cli('recover'));assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
 assert.deepEqual(ids(f),['fixture-a']);
});

test('failed approval write cannot commit a new decision or change the catalog',t=>{
 const f=fixture(t),before=f.read(catalog),old=f.read(f.approval('a'));
 const r=f.inject(renameHook(f.approval('a'),"throw Error('approval disk error');"),['reject',f.stage('a'),f.approval('a'),'Fixture','Reject']);
 assert.notEqual(r.status,0);assert.deepEqual(f.read(f.approval('a')),old);
 assert.deepEqual(f.read(catalog),before);
});

test('rollback is atomic and concurrent import or rollback cannot overwrite it',t=>{
 const f=fixture(t);
 assertSuccess(f.imp('a'));
 const args=['scripts/import-rules.mjs','rollback','2','Fixture','nested'];
 const hook="const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{encoding:'utf8'});fs.writeFileSync('nested.json',JSON.stringify(r.status));";
 const result=f.inject(renameHook(snapshot,hook),['rollback','2','Fixture','revert']);
 assertSuccess(result);assert.equal(f.read('nested.json'),1);
 assert.deepEqual(ids(f),[]);assert.equal(f.read(catalog).events.at(-1).kind,'ROLLBACK');
 assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 // A rolled-back request can be applied once again against the restored inventory.
 assert.notEqual(f.imp('a').status,0);f.prepare('a');
 assertSuccess(f.imp('a'));assert.deepEqual(ids(f),['fixture-a']);
});

test('interrupted rollback recovers the committed rollback and preserves its journal',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));
 const result=f.inject(renameHook(catalog,"process.kill(process.pid,'SIGKILL');"),['rollback','2','Fixture','revert']);
 assert.notEqual(result.status,0);assert.notEqual(f.cli('verify').status,0);
 assertSuccess(f.cli('recover'));assert.deepEqual(ids(f),[]);
 assert.equal(f.read(catalog).events.at(-1).kind,'ROLLBACK');assertSuccess(f.cli('verify'));
});

test('stale manually restored exports and damaged snapshots fail closed',t=>{
 const f=fixture(t),oldCatalog=f.read(catalog),oldProjection=f.read(projection);
 assertSuccess(f.imp('a'));
 f.json(catalog,oldCatalog);f.json(projection,oldProjection);
 assert.notEqual(f.cli('verify').status,0);
 assertSuccess(f.cli('recover'));assert.deepEqual(ids(f),['fixture-a']);
 const state=f.read(snapshot);state.catalog.rules=[];
 f.json(snapshot,state);assert.notEqual(f.cli('recover').status,0);
});

test('recovery can be repeated after its own interrupted export',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));
 const r=f.inject(renameHook(catalog,"process.kill(process.pid,'SIGKILL');"),['recover']);
 assert.notEqual(r.status,0);
 assertSuccess(f.cli('recover'));assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 assert.deepEqual(ids(f),['fixture-a']);
});

test('competing different definitions for one stable ID cannot replace the successful rule',t=>{
 const f=fixture(t);
 const r=f.read('rule-import/a-records.json')[0];
 r.mechanics.benefits[0].value=9;
 f.json('rule-import/b-records.json',[r]);
 const review=f.read('rule-import/a-reviews.json')[0];
 // Recompute only the explicit fixture receipt, using the production canonical hash.
 const code="import {digest} from './scripts/rule-import/registry.mjs';import fs from 'node:fs';const r=JSON.parse(fs.readFileSync('rule-import/b-records.json'))[0];const v="+JSON.stringify(review)+";v.ruleHash=digest(r);fs.writeFileSync('rule-import/b-reviews.json',JSON.stringify([v]));";
 assertSuccess(f.run('--input-type=module','-e',code));
 const manifest=f.read('rule-import/a.json');
 manifest.records='rule-import/b-records.json';manifest.reviews='rule-import/b-reviews.json';
 f.json('rule-import/b.json',manifest);f.prepare('b');
 const args=['scripts/import-rules.mjs','import',f.stage('b'),f.approval('b')];
 const hook="const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{encoding:'utf8'});fs.writeFileSync('nested.json',JSON.stringify(r.status));";
 assertSuccess(f.inject(renameHook(snapshot,hook)));assert.equal(f.read('nested.json'),1);
 assert.notEqual(f.imp('b').status,0);
 assertSuccess(f.cli('stage','rule-import/b.json',f.stage('b')));
 assert.notEqual(f.cli('approve',f.stage('b'),f.approval('b'),'Fixture','conflict').status,0);
 assert.equal(f.read(catalog).rules[0].mechanics.benefits[0].value,4);
 assertSuccess(f.cli('verify'));
});

for(const boundary of [1,2]){
 test('fsync failure '+boundary+' before commit retains the prior catalog and reports failure',t=>{
  const f=fixture(t),before=f.read(catalog);
  const hook="const fs=require('node:fs'),sync=fs.fsyncSync;let n=0;fs.fsyncSync=fd=>{if(++n==="+boundary+")throw Error('fsync failure');return sync(fd)}";
  const result=f.inject(hook);assert.notEqual(result.status,0);
  assert.deepEqual(f.read(catalog),before);assertSuccess(f.cli('verify'));
  assertSuccess(f.imp('a'));assert.deepEqual(ids(f),['fixture-a']);
 });
}

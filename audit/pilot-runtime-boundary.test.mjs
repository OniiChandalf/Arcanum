// Review probes only. All modern reviews use a disposable test key and an
// in-memory catalog. Never write the real staging area, catalog or characters.
import '../tests/helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {assessBatch} from '../scripts/rule-import/pipeline.mjs';
import {applyBatch, productionProjection, recordReview, rollback, validateHistory} from '../scripts/rule-import/catalog.mjs';
import {existingInventory, loadInputs, readJSON, validatePendingInputs} from '../scripts/rule-import/io.mjs';
import {preferredOptions, defaultCharacter, derive, featProblems} from '../src/rules.js';
import {ruleForFeat} from '../src/engine/feat-rules.js';

const ids=['feat-improved-initiative','feat-great-fortitude','feat-iron-will'];
test('current pilot evidence preserves existing definitions without a runtime grant',()=>{
  const catalog=readJSON('rule-import/catalog.json');
  const historical=catalog.events[0];
  assert.deepEqual(historical.added,[]);
  assert.deepEqual(historical.preserved,ids);
  assert.equal(historical.approval.schemaVersion,1);
  assert.equal(historical.evidence,undefined);
  assert.deepEqual(catalog.rules,[]);
  assert.deepEqual(readJSON('src/rules-data/imported-rules.json').rules,[]);
});

test('a new signed file-bound NOOP review can retain evidence without adding a second effect owner',()=>{
  const inputs=loadInputs('rule-import/pilot/manifest.json',{bindManifest:true});
  const existing=existingInventory(), before=readJSON('rule-import/catalog.json');
  const batch=assessBatch(inputs);
  assert.deepEqual(batch.entries.map(e=>[e.record.id,e.action,e.sourceStatus]),ids.map(id=>[id,'NOOP','SOURCE_VERIFIED']));
  validatePendingInputs(batch);
  const review=recordReview(batch,{decision:'APPROVED',reviewer:'Disposable test',note:'Exact pilot comparisons'},before);
  const local=applyBatch(batch,review.approval,review.catalog,existing,inputs.registry,{dryRun:false}).catalog;
  const event=local.events.at(-1);
  assert.equal(event.approval.schemaVersion,3);
  assert.equal(event.evidence.batch.batchHash,batch.batchHash);
  assert.deepEqual(event.preserved,ids);
  assert.deepEqual(event.added,[]);
  assert.deepEqual(productionProjection(local,inputs.registry,existing).rules,[]);
  const rejected=recordReview(batch,{decision:'REJECTED',reviewer:'Disposable test',note:'Withdraw comparisons'},local);
  assert.throws(()=>applyBatch(batch,review.approval,rejected.catalog,existing,inputs.registry,{dryRun:false}),/rejected|revoked|superseded/);
  const undone=rollback(local,event.revision,{reviewer:'Disposable test',note:'Undo local evidence generation'});
  assert.throws(()=>applyBatch(batch,review.approval,undone,existing,inputs.registry,{dryRun:false}));
  assert.deepEqual(validateHistory(structuredClone(undone)).rules,[]);
});

test('picker names and legacy modifier ownership alone cannot authorize an imported binding',()=>{
  const entries=readJSON('public/compendium.json').concat(readJSON('public/book-options.json'));
  for(const id of ids){
    const legacy=entries.find(e=>e.id===id),phb=entries.find(e=>e.id==='player-s-handbook-'+id);
    assert.equal(legacy.name,phb.name);
    assert.equal(preferredOptions([legacy,phb],'feat',['player-s-handbook'])[0].id,phb.id);
    assert.equal(ruleForFeat(legacy),null);
    assert.deepEqual(featProblems(defaultCharacter(),legacy),[]);
  }
  const ch=defaultCharacter(),base=derive(ch);
  ch.feats=[{id:'custom-other',name:'Iron Will',choice:'',bonusFrom:'general'}];
  assert.equal(derive(ch).saves.will-base.saves.will,2); // observed legacy name lookup
});

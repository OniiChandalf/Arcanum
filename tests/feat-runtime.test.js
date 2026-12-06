// Version 22A · read-only feat runtime adapter.
// Positive cases use a disposable test operator key and in-memory catalogs.
// The real catalog, staging area and characters are never written here.
import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {assessBatch} from '../scripts/rule-import/pipeline.mjs';
import {applyBatch,recordReview,rollback} from '../scripts/rule-import/catalog.mjs';
import {existingInventory,loadInputs,readJSON,validatePendingInputs,verifyManifestSourcePaths} from '../scripts/rule-import/io.mjs';
import {deriveFeatRuntimeView,verifyFeatRuntimeView,verifyRetainedCrossCheck,FEAT_RUNTIME_VIEW_PATH} from '../scripts/rule-import/runtime-bindings.mjs';
import {createFeatRuntime,validateFeatRuntimeView,generationKey,FEAT_RUNTIME_ALLOWLIST,FEAT_RUNTIME_DEFAULT_ENABLED} from '../src/engine/feat-runtime.js';
import {defaultCharacter,derive} from '../src/rules.js';

const ids=['feat-improved-initiative','feat-great-fortitude','feat-iron-will'];
const options={verifySourceFiles:(_r,batch)=>verifyManifestSourcePaths(batch),verifyCrossCheck:verifyRetainedCrossCheck};
const registry=readJSON('src/rules-data/sourcebook-registry.json');
const realCatalog=readJSON('rule-import/catalog.json');
const existing=existingInventory();

let cached;
function signedFixture(){
 if(!cached){
  const inputs=loadInputs('rule-import/pilot/manifest.json',{bindManifest:true});
  const batch=assessBatch(inputs);
  validatePendingInputs(batch);
  const review=recordReview(batch,{decision:'APPROVED',reviewer:'Disposable test',note:'Exact pilot comparisons for 22A'},realCatalog);
  const catalog=applyBatch(batch,review.approval,review.catalog,existing,inputs.registry,{dryRun:false}).catalog;
  cached={batch,catalog};
 }
 return structuredClone(cached);
}
const byId=view=>Object.fromEntries([...view.bindings,...view.held].map(x=>[x.id,x]));

test('real store: the pinned legacy checkpoint yields zero bindings and the committed view is current',()=>{
 const view=deriveFeatRuntimeView(realCatalog,registry,existing,options);
 assert.deepEqual(view.bindings,[]);
 assert.deepEqual(view.held.map(h=>[h.id,h.code]),ids.map(id=>[id,'LEGACY_CHECKPOINT']));
 assert.deepEqual(readJSON(FEAT_RUNTIME_VIEW_PATH),view);
 assert.deepEqual(verifyFeatRuntimeView().bound,[]);
 const runtime=createFeatRuntime(readJSON(FEAT_RUNTIME_VIEW_PATH),{enabled:true});
 assert.equal(runtime.status,'ready');
 for(const id of ids)assert.deepEqual([runtime.lookup('feat',id).status,runtime.lookup('feat',id).code],['unavailable','LEGACY_CHECKPOINT']);
});

test('the adapter is disabled by default and then never returns a binding',()=>{
 assert.equal(FEAT_RUNTIME_DEFAULT_ENABLED,false);
 const view=deriveFeatRuntimeView(signedFixture().catalog,registry,existing,options);
 const runtime=createFeatRuntime(view);
 assert.equal(runtime.status,'disabled');
 for(const id of ids)assert.equal(runtime.lookup('feat',id).code,'DISABLED');
});

test('a freshly signed file-bound NOOP review binds exactly the three existing owners',()=>{
 const {catalog,batch}=signedFixture();
 const view=deriveFeatRuntimeView(catalog,registry,existing,options);
 assert.deepEqual(view.held,[]);
 assert.deepEqual(view.bindings.map(b=>[b.id,b.effect.stat,b.effect.value,b.effect.type,b.effect.ownerId]),[
  ['feat-improved-initiative','initiative',4,'untyped','feat:improved-initiative'],
  ['feat-great-fortitude','fort',2,'untyped','feat:Great Fortitude'],
  ['feat-iron-will','will',2,'untyped','feat:Iron Will']]);
 assert.deepEqual(view.bindings.map(b=>b.citation.crossCheck?.pdfPage),[96,94,97]);
 assert.deepEqual(view.bindings.map(b=>b.selection.fighterBonus),[true,false,false]);
 for(const b of view.bindings){
  assert.equal(b.citation.bookId,'srd-3.5-feats');
  assert.equal(b.selection.prerequisites,'VERIFIED_NONE');
  assert.equal(b.verification.status,'SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK');
  assert.equal(b.provenance.batchHash,batch.batchHash);
  assert.equal(b.provenance.importRevision,catalog.revision);
 }
 assert.equal(view.generation.reviewSequence,1);
 const runtime=createFeatRuntime(view,{enabled:true});
 const hit=runtime.lookup('feat','feat-iron-will',{expectedGeneration:runtime.generationKey});
 assert.equal(hit.status,'eligible');
 assert.equal(hit.effect.ownerId,'feat:Iron Will');
 assert.ok(Object.isFrozen(hit.effect));
});

test('the sanitized view carries no source text, reviewer notes, signatures or retained evidence',()=>{
 const text=JSON.stringify(deriveFeatRuntimeView(signedFixture().catalog,registry,existing,options));
 for(const forbidden of ['You get a','Disposable test','Exact pilot','signature','base64','authorization','sourceFacts','reviewer','note','inventory'])assert.ok(!text.includes(forbidden),forbidden);
});

test('exact typed IDs only: same-name PHB/custom rows, other categories and stale editors are unavailable',()=>{
 const runtime=createFeatRuntime(deriveFeatRuntimeView(signedFixture().catalog,registry,existing,options),{enabled:true});
 for(const id of ids.map(id=>'player-s-handbook-'+id).concat(['custom-iron-will','Iron Will']))assert.equal(runtime.lookup('feat',id).code,'NOT_BOUND');
 assert.equal(runtime.lookup('spell','feat-iron-will').code,'UNSUPPORTED_CATEGORY');
 assert.equal(runtime.lookup('feat','feat-iron-will',{expectedGeneration:'0:0:old:old'}).code,'STALE_GENERATION');
 assert.equal(runtime.lookup('feat','feat-iron-will',{expectedGeneration:generationKey(runtime.generation)}).status,'eligible');
});

test('a later recorded rejection revokes the bindings',()=>{
 const {catalog,batch}=signedFixture();
 const rejected=recordReview(batch,{decision:'REJECTED',reviewer:'Disposable test',note:'Withdraw comparisons'},catalog).catalog;
 const view=deriveFeatRuntimeView(rejected,registry,existing,options);
 assert.deepEqual(view.bindings,[]);
 assert.deepEqual(view.held.map(h=>h.code),ids.map(()=>'NOT_CURRENTLY_APPROVED'));
});

test('rolling back the evidence generation returns to the unbound legacy checkpoint',()=>{
 const {catalog}=signedFixture();
 const undone=rollback(catalog,catalog.revision,{reviewer:'Disposable test',note:'Undo local evidence generation'});
 const view=deriveFeatRuntimeView(undone,registry,existing,options);
 assert.deepEqual(view.bindings,[]);
 assert.deepEqual(view.held.map(h=>h.code),ids.map(()=>'LEGACY_CHECKPOINT'));
});

test('current owner drift holds only the affected binding',()=>{
 const {catalog}=signedFixture();
 const changedEntry=existing.map(e=>e.id==='feat-iron-will'?{...e,referenceHash:'f'.repeat(64)}:e);
 let view=deriveFeatRuntimeView(catalog,registry,changedEntry,options);
 assert.equal(byId(view)['feat-iron-will'].code,'OWNER_DRIFT');
 assert.deepEqual(view.bindings.map(b=>b.id),['feat-improved-initiative','feat-great-fortitude']);
 const changedMechanic=existing.map(e=>e.id==='feat-great-fortitude'?{...e,definition:{...e.definition,mechanics:{...e.definition.mechanics,benefits:[{...e.definition.mechanics.benefits[0],value:3}]}}}:e);
 view=deriveFeatRuntimeView(catalog,registry,changedMechanic,options);
 assert.equal(byId(view)['feat-great-fortitude'].code,'OWNER_DRIFT');
 const removed=existing.filter(e=>e.id!=='feat-improved-initiative');
 view=deriveFeatRuntimeView(catalog,registry,removed,options);
 assert.equal(byId(view)['feat-improved-initiative'].code,'OWNER_DRIFT');
});

test('source drift, unverifiable bytes and unresolved rights hold bindings',()=>{
 const {catalog}=signedFixture();
 let view=deriveFeatRuntimeView(catalog,registry,existing,{...options,verifySourceFiles:()=>{throw Error('Retained manifest source bytes missing or changed');}});
 assert.deepEqual(view.held.map(h=>h.code),ids.map(()=>'SOURCE_DRIFT'));
 const altered=structuredClone(registry),src=altered.sources.find(s=>s.id==='srd-3.5-feats');
 src.licensing.publication='private';
 view=deriveFeatRuntimeView(catalog,altered,existing,options);
 assert.deepEqual(view.held.map(h=>h.code),ids.map(()=>'RIGHTS_UNRESOLVED'));
});

test('an unverifiable sourcebook cross-check drops only that citation, not the SRD binding',()=>{
 const view=deriveFeatRuntimeView(signedFixture().catalog,registry,existing,{...options,verifyCrossCheck:()=>false});
 assert.equal(view.bindings.length,3);
 assert.ok(view.bindings.every(b=>b.citation.crossCheck===null));
});

test('tampered retained evidence yields no view at all',()=>{
 const {catalog}=signedFixture();
 catalog.events.at(-1).evidence.batch.entries[0].record.mechanics.benefits[0].value=5;
 assert.throws(()=>deriveFeatRuntimeView(catalog,registry,existing,options));
});

test('the runtime rejects malformed or altered views as a whole',()=>{
 const good=deriveFeatRuntimeView(signedFixture().catalog,registry,existing,options);
 assert.deepEqual(validateFeatRuntimeView(good),[]);
 const cases=[
  v=>{v.bindings[0].effect.value=5;},
  v=>{v.bindings[1].effect.ownerId='feat:Something Else';},
  v=>{v.bindings[2].selection.prerequisites='UNKNOWN';},
  v=>{v.bindings[0].extra=true;},
  v=>{v.bindings.push(structuredClone(v.bindings[0]));},
  v=>{v.bindings[0].id='feat-power-attack';},
  v=>{v.held.push({id:'feat-iron-will',code:'OWNER_DRIFT',reason:'x'});},
  v=>{v.schemaVersion=2;},
  v=>{v.generation.generationHash='nope';},
  v=>{v.bindings[0].verification.status='VERIFIED';}
 ];
 for(const mutate of cases){
  const v=structuredClone(good);mutate(v);
  const runtime=createFeatRuntime(v,{enabled:true});
  assert.equal(runtime.status,'invalid');
  for(const id of ids)assert.equal(runtime.lookup('feat',id).code,'INVALID_VIEW');
 }
 for(const junk of [null,'x',[],{}])assert.equal(createFeatRuntime(junk,{enabled:true}).status,'invalid');
});

test('allowlisted effect owners are the existing engine owners and apply exactly once',()=>{
 assert.equal(readJSON('src/rules-data/initiative.json').feat.sourceId,FEAT_RUNTIME_ALLOWLIST.find(a=>a.id==='feat-improved-initiative').ownerId);
 const base=derive(defaultCharacter()),ch=defaultCharacter();
 ch.feats=ids.map(id=>({id,name:FEAT_RUNTIME_ALLOWLIST.find(a=>a.id===id).name,choice:'',bonusFrom:'general'}));
 const d=derive(JSON.parse(JSON.stringify(ch)));
 for(const a of FEAT_RUNTIME_ALLOWLIST){
  const rows=a.stat==='initiative'?d.initiativeTrace.modifiers.filter(m=>m.sourceId===a.ownerId):d.saveEvaluation.intrinsic[a.stat].filter(r=>r.sourceId===a.ownerId);
  assert.equal(rows.length,1,a.id);
  assert.equal(rows[0].value,a.value);
  assert.equal(rows[0].type,a.type);
 }
 assert.equal(d.initiative-base.initiative,4);
 assert.equal(d.saves.fort-base.saves.fort,2);
 assert.equal(d.saves.will-base.saves.will,2);
 assert.equal(d.ac,base.ac);
});

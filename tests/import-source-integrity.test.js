import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {candidates,reviewed,approve,identity} from './helpers/identity-candidates.mjs';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
import {sha256,digest,registerSource} from '../scripts/rule-import/registry.mjs';
import {manifestInput} from '../scripts/rule-import/manifest.mjs';
import {assessBatch,checkBatch,sourceFingerprint,reviewBatch} from '../scripts/rule-import/pipeline.mjs';
import {emptyCatalog,applyBatch,productionProjection,validateHistory,rollback} from '../scripts/rule-import/catalog.mjs';
import {authorize} from '../scripts/rule-import/authority.mjs';
const catalogOf=(x,b=reviewed(x),a=approve(b))=>applyBatch(b,a,emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
function original(){
 const x=candidates(),book=x.registry.sources[0],r=x.records[0],bytes=Buffer.from('%PDF synthetic printing one');
 book.printing='printing-1';book.pdfs=[{id:'original-pdf',version:'printing-1',sha256:sha256(bytes)}];
 book.documents[0].derivedFrom={fileId:'original-pdf',sha256:sha256(bytes),method:'Synthetic extractor',toolVersion:'1.0'};
 x.documents['original-pdf']={format:'pdf',bytes};
 Object.assign(r.source,{originalFileId:'original-pdf',originalFileSha256:sha256(bytes),version:'printing-1'});
 r.identity=identity(r.id);r.identity.version='printing-1';
 return x;
}
test('signed lineage cannot lose or substitute original, extraction version or source printing metadata',()=>{
 const x=original(),catalog=catalogOf(x);
 for(const change of [s=>{delete s.documents[0].derivedFrom;s.pdfs=[];},s=>s.documents[0].derivedFrom.method='Other extractor',s=>s.documents[0].derivedFrom.toolVersion='2.0',s=>s.pdfs[0].sha256='a'.repeat(64),s=>s.printing='printing-2']){
  const registry=structuredClone(x.registry);change(registry.sources[0]);
  assert.throws(()=>productionProjection(catalog,registry,[]));
 }
 assert.equal(productionProjection(catalog,x.registry,[]).rules.length,1);
});
test('same extracted text cannot substitute changed or missing original PDF bytes',()=>{
 const x=original();x.documents['original-pdf'].bytes=Buffer.from('%PDF other printing with same extracted text');
 assert.throws(()=>approve(reviewed(x)));
 delete x.documents['original-pdf'];assert.throws(()=>approve(reviewed(x)));
});
test('an original PDF cannot be relabeled as an HTML evidence artifact',()=>{
 const x=original();x.documents['original-pdf'].format='html';
 assert.throws(()=>approve(reviewed(x)));
});
test('private nested metadata cannot be projected through extraction versions or artifact formats',()=>{
 for(const mutate of [x=>x.records[0].extraction.toolVersion={privateNote:'Synthetic private marker'},x=>x.documents['original-pdf'].format={privateNote:'Synthetic private marker'},x=>x.registry.sources[0].documents[0].format={privateNote:'Synthetic private marker'},x=>x.records[0].source.pdfPageEnd={privateNote:'Synthetic private marker'},x=>x.records[0].source.version={privateNote:'Synthetic private marker'}]){
  const x=original();mutate(x);const b=reviewed(x);
  assert.notEqual(b.entries[0].state,'SOURCE_VERIFIED');assert.throws(()=>approve(b));
 }
});
test('explicit extraction versions must agree between manifest and original lineage',()=>{
 const x=original(),documents=Object.entries(x.documents).map(([fileId,d])=>({fileId,format:d.format,path:'private/'+fileId, ...(d.format==='html'?{processing:{tool:'Synthetic extractor',version:'2.0'}}:{})}));
 const raw={schemaVersion:1,records:'private/records.json',documents};x.manifest=manifestInput(raw,'private/manifest.json');
 assert.throws(()=>approve(reviewed(x)));
 raw.documents[0].processing.version='1.0';x.manifest=manifestInput(raw,'private/manifest.json');
 assert.doesNotThrow(()=>approve(reviewed(x)));
});
test('every original ancestor needs actual retained bytes, not only a parent fingerprint',()=>{
 const x=original(),book=x.registry.sources[0],ancestor=Buffer.from('%PDF older retained source');
 book.pdfs[0].derivedFrom={fileId:'ancestor',sha256:sha256(ancestor),method:'Synthetic normalization',toolVersion:'1'};
 book.pdfs.push({id:'ancestor',sha256:sha256(ancestor)});
 assert.throws(()=>approve(reviewed(x)));
 x.documents.ancestor={format:'pdf',bytes:ancestor};assert.doesNotThrow(()=>approve(reviewed(x)));
});
test('genuine source registration repeats idempotently; another printing needs separate identities',()=>{
 const x=original(),book=x.registry.sources[0];
 assert.equal(registerSource(x.registry,structuredClone(book)).action,'NOOP');
 const changed=structuredClone(book);changed.pdfs[0].sha256='b'.repeat(64);
 assert.equal(registerSource(x.registry,changed).ok,false);
 const replacement=structuredClone(book);replacement.id='printing-two';replacement.printing='printing-2';replacement.supersedes=book.id;
 replacement.documents=[];replacement.pdfs=[{id:'printing-two-pdf',sha256:sha256('%PDF synthetic printing two'),version:'printing-2',supersedes:'original-pdf'}];
 assert.equal(registerSource(x.registry,replacement).ok,true);
 const r=x.records[0];r.source.version='printing-2';assert.throws(()=>approve(reviewed(x)));
});
test('changed approved errata metadata requires revalidation without automatic replacement',()=>{
 const x=original(),r=x.records[0],book=x.registry.sources[0];
 r.errataRefs=['erratum'];book.errata=[{id:'erratum',sha256:sha256('Synthetic erratum v1')}];
 reviewed(x);x.reviews[0].errataChecks=[{id:'erratum',sha256:book.errata[0].sha256,status:'verified'}];
 const b=assessBatch(x),c=catalogOf(x,b),registry=structuredClone(x.registry);
 registry.sources[0].errata[0].sha256=sha256('Synthetic erratum v2');
 assert.throws(()=>productionProjection(c,registry,[]));
 assert.deepEqual(c.rules[0].mechanics,x.records[0].mechanics);
});
test('projection separates original bytes, extracted artifact, processing and manifest generation',()=>{
 const x=original(),b=reviewed(x),c=catalogOf(x,b),p=productionProjection(c,x.registry,[]),e=p.rules[0].provenance.sourceEvidence;
 assert.equal(b.schemaVersion,3);assert.equal(b.manifestHash,digest(b.evidence.manifest));
 assert.equal(e.manifest.generation,b.manifestHash);
 assert.equal(e.lineage.documents[1].sha256,sha256(x.documents['original-pdf'].bytes));
 assert.equal(e.artifacts[1].format,'pdf');assert.equal(e.artifacts[1].verification,'RETAINED_APPROVAL_BYTES');
 assert.equal(e.lineage.documents[0].derivedFrom.toolVersion,'1.0');
 assert.equal(e.currentExternalBytes,'NOT_ATTESTED_BY_PROJECTION');
 assert.equal(JSON.stringify(p).includes('%PDF synthetic printing'),false);
 assert.deepEqual(productionProjection(JSON.parse(JSON.stringify(c)),x.registry,[]),p);
 assert.equal(productionProjection(rollback(c,1,{reviewer:'Fixture',note:'Bounded rollback'}),x.registry,[]).rules.length,0);
});
const rawManifest=()=>({schemaVersion:1,documents:[{fileId:'doc',path:'private/source.pdf',format:'pdf',processing:{tool:'synthetic',version:'1'}}],records:'private/records.json',reviews:'private/reviews.json'});
test('manifest v1 and the explicit legacy adapter reject unknown versions and ambiguous documents',()=>{
 const raw=rawManifest();assert.equal(manifestInput(raw,'private/input.json').inputFormat,'v1');
 const legacy=structuredClone(raw);delete legacy.schemaVersion;
 assert.equal(manifestInput(legacy,'private/input.json').inputFormat,'legacy-unversioned');
 for(const version of [0,2,999,null,'1'])assert.throws(()=>manifestInput({...raw,schemaVersion:version},'private/input.json'));
 assert.throws(()=>manifestInput({...raw,documents:[...raw.documents,...raw.documents]},'private/input.json'));
 assert.throws(()=>manifestInput({...raw,records:'../outside.json'},'private/input.json'));
 assert.throws(()=>manifestInput({...raw,unknown:'uninterpreted field'},'private/input.json'));
});
test('manifest generations bind processing, records and source inputs; old signatures cannot bless changes',()=>{
 const x=original(),b=reviewed(x),a=approve(b),changed=structuredClone(b);
 changed.evidence.manifest.recordsHash='b'.repeat(64);changed.manifestHash=digest(changed.evidence.manifest);
 delete changed.batchHash;changed.batchHash=digest(changed);
 assert.throws(()=>checkBatch(changed));
 const newer=structuredClone(x);newer.records[0].extraction.toolVersion='2.0';
 const fresh=reviewed(newer);assert.notEqual(fresh.manifestHash,b.manifestHash);
 assert.throws(()=>applyBatch(fresh,a,emptyCatalog(),[],x.registry,{dryRun:false}));
});
test('pre-manifest signed history remains exact, explicitly unbound, and cannot grant fresh admission',()=>{
 const x=original(),modern=reviewed(x),c=catalogOf(x,modern),old=structuredClone(modern);
 old.schemaVersion=2;delete old.manifestHash;delete old.evidence.manifest;delete old.batchHash;old.batchHash=digest(old);
 assert.doesNotThrow(()=>checkBatch(old));
 const grant=authorize({schemaVersion:2,action:'RULE_BATCH_REVIEW',catalogSchemaVersion:1,catalogHash:digest(emptyCatalog()),batchHash:old.batchHash,decision:'APPROVED',reviewer:'Historical fixture',note:'Synthetic pre-21G authority'});
 const e=c.events[0];e.batchHash=old.batchHash;e.approval=grant;e.evidence={batch:old,approval:grant};c.rules[0].approval=grant;
 const before=JSON.stringify(c);assert.deepEqual(validateHistory(c),c);
 assert.equal(productionProjection(c,x.registry,[]).rules[0].provenance.sourceEvidence.manifest.status,'LEGACY_UNRECORDED');
 assert.equal(JSON.stringify(c),before);
 assert.throws(()=>reviewBatch(old,{decision:'APPROVED',reviewer:'Fixture',note:'Cannot silently upgrade'}));
 assert.throws(()=>applyBatch(old,grant,emptyCatalog(),[],x.registry,{dryRun:false}));
});
test('declared current originals cannot disappear from registry lineage while retaining verification flags',()=>{
 const x=original();delete x.registry.sources[0].documents[0].derivedFrom;
 assert.throws(()=>approve(reviewed(x)));
 delete x.records[0].source.originalFileId;delete x.records[0].source.originalFileSha256;
 assert.throws(()=>approve(reviewed(x)));
});
test('wrong page evidence remains unverified despite intact original bytes',()=>{
 const x=original();x.documents[x.records[0].source.fileId]={format:'page-json',bytes:Buffer.from(JSON.stringify({pages:[{text:'Unrelated heading Synthetic benefit.'}]}))};
 const r=x.records[0];r.source.pdfPage=1;delete r.source.anchor;r.source.fileSha256=sha256(x.documents[r.source.fileId].bytes);x.registry.sources[0].documents[0].sha256=r.source.fileSha256;
 assert.throws(()=>approve(reviewed(x)));
});
function attachOriginal(f){
 const registry=f.read('src/rules-data/sourcebook-registry.json'),book=registry.sources.find(s=>s.id==='fixture-book-a'),bytes=Buffer.from('%PDF original synthetic CLI fixture'),file='rule-import/original-a.pdf';
 fs.writeFileSync(path.join(f.dir,file),bytes);
 // Intentionally no registry path: retained manifest still binds this local original.
 book.pdfs=[{id:'original-a',sha256:sha256(bytes)}];book.documents[0].derivedFrom={fileId:'original-a',sha256:sha256(bytes),method:'Synthetic extraction',toolVersion:'1'};
 const r=f.read('rule-import/a-records.json')[0];Object.assign(r.source,{originalFileId:'original-a',originalFileSha256:sha256(bytes)});
 f.json('src/rules-data/sourcebook-registry.json',registry);f.json('rule-import/a-records.json',[r]);
 f.json('rule-import/a-reviews.json',[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-02',note:'Synthetic original review'}]);
 const manifest=f.read('rule-import/a.json');manifest.schemaVersion=1;manifest.documents.push({fileId:'original-a',path:file,format:'pdf'});f.json('rule-import/a.json',manifest);
 f.prepare('a');return {file,bytes};
}
test('CLI rejects changed pending manifest/records/bytes before approval or import, then permits explicit restaging',t=>{
 const f=fixture(t),original=attachOriginal(f),old=f.read(f.approval('a')),manifest=f.read('rule-import/a.json');
 manifest.documents[0].processing={tool:'Synthetic extractor',version:'1'};f.json('rule-import/a.json',manifest);
 assert.notEqual(f.cli('approve',f.stage('a'),f.approval('a'),'Fixture','Changed manifest').status,0);
 assert.notEqual(f.imp('a').status,0);
 f.prepare('a');f.json('rule-import/staging/old-approval.json',old);
 assert.notEqual(f.cli('import',f.stage('a'),'rule-import/staging/old-approval.json').status,0);
 fs.writeFileSync(path.join(f.dir,original.file),'%PDF different bytes');assert.notEqual(f.imp('a').status,0);
 fs.writeFileSync(path.join(f.dir,original.file),original.bytes);assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
});
test('CLI current-source and recovery checks fail closed for unavailable manifest-only original bytes',t=>{
 const f=fixture(t),original=attachOriginal(f);assertSuccess(f.imp('a'));
 const before=f.read('rule-import/catalog.json'),snapshot=f.read('rule-import/transaction.json');
 fs.rmSync(path.join(f.dir,original.file));
 assert.notEqual(f.cli('verify').status,0);assert.notEqual(f.cli('recover').status,0);
 assert.deepEqual(f.read('rule-import/catalog.json'),before);assert.deepEqual(f.read('rule-import/transaction.json'),snapshot);
 fs.writeFileSync(path.join(f.dir,original.file),original.bytes);assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 assert.deepEqual(f.read('rule-import/catalog.json'),before);
});

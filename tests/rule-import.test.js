import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sha256,digest,validateRegistry,registerSource,stable} from '../scripts/rule-import/registry.mjs';
import {validateRule,categories} from '../scripts/rule-import/schemas.mjs';
import {assessBatch,extractSection,ruleHash,sourceFingerprint,reviewBatch,preview,stages} from '../scripts/rule-import/pipeline.mjs';
import {emptyCatalog,applyBatch,rollback,productionProjection,inventoryWithCatalog} from '../scripts/rule-import/catalog.mjs';
import {loadInputs,readJSON,existingInventory,validateImportCatalog,localPath} from '../scripts/rule-import/io.mjs';
import * as R from '../src/rules.js';
const clone=structuredClone;
const inputs=loadInputs('rule-import/pilot/manifest.json');
const base=()=>({...inputs,records:clone(inputs.records),registry:clone(inputs.registry),reviews:clone(inputs.reviews),inventory:clone(inputs.inventory)});
const failed=(batch,stage)=>batch.entries[0].steps.find(s=>s.stage===stage).status==='FAILED';
const receipt=record=>({ruleHash:ruleHash(record),sourceFingerprint:sourceFingerprint(record),reviewer:'Fixture review',reviewedOn:'2026-11-01',note:'Controlled test receipt; not published source verification',errataChecks:[]});
const approve=batch=>reviewBatch(batch,{decision:'APPROVED',reviewer:'Test reviewer',note:'Review exact fixture batch'});
function changed(fn){const x=base();fn(x.records[0],x);return x;}

test('source registry extends existing identities and records unknown metadata honestly',()=>{
 assert.deepEqual(validateRegistry(inputs.registry),[]);
 const phb=inputs.registry.sources.find(s=>s.id==='player-s-handbook');assert.equal(phb.printing,null);assert.deepEqual(phb.chapters,[]);assert.equal(phb.licensing.publication,'hold');assert.equal(phb.pageRanges[0].last,330);
 const srd=inputs.registry.sources.find(s=>s.id==='srd-3.5-feats');assert.equal(srd.edition,'3.5');assert.equal(srd.licensing.status,'OGL-1.0a');
 assert.ok(inputs.registry.sources.some(s=>s.edition==='3.0'));
});
test('source registration validates hashes and is idempotent without replacing definitions',()=>{
 const source=inputs.registry.sources.at(-1),empty={schemaVersion:1,sources:[]};const a=registerSource(empty,source);assert.equal(a.action,'ADD');assert.equal(empty.sources.length,0);assert.equal(registerSource(a.registry,source).action,'NOOP');
 assert.equal(registerSource(a.registry,{...source,title:'Changed'}).ok,false);
 assert.equal(registerSource(empty,{...source,documents:[{id:'bad',sha256:'invented'}]}).ok,false);
});
test('source hash validation detects changed document bytes',()=>{
 const x=base();x.documents={...x.documents,'srd35-feats-html':{format:'html',bytes:Buffer.from('changed')}};assert.ok(failed(assessBatch(x),'SOURCE_DOCUMENT'));
});
test('reviewed pilot gives three no-op comparisons and all explicit pipeline stages',()=>{
 const batch=assessBatch(base());assert.equal(batch.entries.length,3);
 for(const e of batch.entries){assert.deepEqual(e.steps.map(s=>s.stage),stages);assert.equal(e.action,'NOOP');assert.equal(e.sourceStatus,'SOURCE_VERIFIED');assert.equal(e.steps.at(-2).status,'PENDING');assert.equal(e.engineStatus,'NOT_INTEGRATED');}
 assert.equal(preview(batch).ready,true);
});
test('HTML section extraction preserves original subsection and excludes next feat',()=>{
 const r=inputs.records[0],section=extractSection(inputs.documents[r.source.fileId].bytes,'html',r.source);assert.match(section.text,/\+4 bonus on initiative/);assert.doesNotMatch(section.text,/Improved Overrun/);assert.equal(sha256(section.text),r.source.sectionSha256);
});
test('section extraction rejects absent, duplicate and nonheading anchors',()=>{
 for(const html of ['<h3 id="x">x</h3>','<h3 id="improved-initiative">a</h3><h3 id="improved-initiative">b</h3>','<p id="improved-initiative">a</p>'])assert.throws(()=>extractSection(Buffer.from(html),'html',inputs.records[0].source));
});
test('existing offline page-text extraction is a distinct input adapter',()=>{
 const b=Buffer.from(JSON.stringify({pages:[{text:'Recorded page'}]}));assert.equal(extractSection(b,'page-json',{pdfPage:1,section:'Recorded page'}).text,'Recorded page');assert.throws(()=>extractSection(b,'pdf',{pdfPage:1}));
});
test('common record and feat schema validate reviewed records',()=>{for(const r of inputs.records)assert.deepEqual(validateRule(r),[]);});
test('schema rejects missing fields and invalid field types',()=>{
 for(const key of ['id','name','source','mechanics','dependencies','prerequisites','exceptions','relatedRules','errataRefs','licensing','tests','extraction','implementation']){const r=clone(inputs.records[0]);delete r[key];assert.ok(validateRule(r).length,key);}
 for(const [k,v] of [['dependencies','bad'],['prerequisites',false],['category',{}],['mechanics',[]],['source',null]]){const r={...clone(inputs.records[0]),[k]:v};assert.ok(validateRule(r).length,k);}
});
test('new extraction never self-verifies or bypasses source review',()=>{
 const x=base();x.reviews=[];assert.ok(failed(assessBatch(x),'SOURCE_VERIFICATION'));assert.equal(assessBatch(x).entries[0].sourceStatus,'UNVERIFIED');
 assert.ok(validateRule({...inputs.records[0],verification:'VERIFIED'}).length);
});
test('review receipt is invalid after mechanics or source changes',()=>{
 const x=changed(r=>r.mechanics.benefits[0].value=8);assert.ok(failed(assessBatch(x),'SOURCE_VERIFICATION'));
 const y=changed(r=>r.source.sectionSha256='a'.repeat(64));assert.ok(failed(assessBatch(y),'SOURCE_VERIFICATION'));
});
test('source facts must actually occur in retained section',()=>{
 const x=changed(r=>r.sourceFacts.benefit='Invented effect');x.reviews=[receipt(x.records[0])];assert.ok(failed(assessBatch(x),'SOURCE_VERIFICATION'));
});
test('duplicate stable IDs require conflict review',()=>{
 const x=base();x.records=[x.records[0],clone(x.records[0])];assert.ok(failed(assessBatch(x),'CONFLICT_DETECTION'));assert.equal(assessBatch(x).entries[0].state,'CONFLICT_REVIEW');
});
test('conflicting existing definitions cannot be overwritten',()=>{
 const x=base();x.inventory.find(e=>e.id===x.records[0].id).definition.mechanics.benefits[0].value=6;const batch=assessBatch(x);assert.ok(failed(batch,'CONFLICT_DETECTION'));assert.throws(()=>approve(batch));
});
test('different IDs do not silently duplicate a known feat name',()=>{
 const x=changed(r=>r.id='feat-another-initiative');x.reviews=[receipt(x.records[0]),...x.reviews];assert.ok(failed(assessBatch(x),'CONFLICT_DETECTION'));
});
test('unknown existing definition is preserved for explicit review',()=>{
 const x=base();x.inventory.find(e=>e.id===x.records[0].id).definition=null;assert.ok(failed(assessBatch(x),'CONFLICT_DETECTION'));
});
test('different editions and unknown sources cannot be combined',()=>{
 for(const edition of ['3.0','5e','Pathfinder-1','unknown']){const x=base();x.registry.sources.at(-1).edition=edition;assert.ok(failed(assessBatch(x),'SOURCE_DOCUMENT'));}
 const x=changed(r=>r.source.bookId='missing');assert.ok(failed(assessBatch(x),'SOURCE_DOCUMENT'));
});
test('missing file and section references fail explicitly',()=>{
 const x=base();x.documents={};assert.ok(failed(assessBatch(x),'SOURCE_DOCUMENT'));
 const y=changed(r=>r.source.anchor='missing');assert.ok(failed(assessBatch(y),'SECTION_EXTRACTION'));
});
test('unresolved dependencies and prerequisite references are detected',()=>{
 for(const fn of [r=>r.dependencies.push('feat-unknown'),r=>r.relatedRules.push('feat-unknown'),r=>r.prerequisites={op:'feat',name:'Unknown',ids:['feat-unknown']}]){const x=changed(fn);x.reviews=[receipt(x.records[0])];assert.ok(failed(assessBatch(x),'CONFLICT_DETECTION'));}
});
test('invalid prerequisites reuse existing strict validator',()=>{
 const x=changed(r=>r.prerequisites={op:'eval',code:'return true'});assert.ok(failed(assessBatch(x),'SCHEMA_VALIDATION'));
});
test('unsupported mechanics cannot execute imported expressions',()=>{
 for(const b of [{operation:'multiply'}, {value:'1d4'}, {stat:'spellcasting'}, {code:'globalThis.x=1'}, {type:'made-up'}]){const x=changed(r=>Object.assign(r.mechanics.benefits[0],b));assert.ok(failed(assessBatch(x),'SCHEMA_VALIDATION'));}
 assert.ok(categories.includes('monster'));assert.match(validateRule({...inputs.records[0],category:'spell'}).join(' '),/Unsupported category schema/);
});
test('unverified errata override fails even with a source-review receipt',()=>{
 const x=changed(r=>r.errataRefs=['unknown-errata']);x.reviews=[receipt(x.records[0])];assert.ok(failed(assessBatch(x),'SOURCE_VERIFICATION'));
});
test('registered errata still requires matching reviewed hash',()=>{
 const x=changed(r=>r.errataRefs=['errata-fixture']);x.registry.sources.at(-1).errata=[{id:'errata-fixture',sha256:'a'.repeat(64)}];x.reviews=[receipt(x.records[0])];assert.ok(failed(assessBatch(x),'SOURCE_VERIFICATION'));
 x.reviews[0].errataChecks=[{id:'errata-fixture',sha256:'a'.repeat(64),status:'verified'}];assert.equal(assessBatch(x).entries[0].sourceStatus,'SOURCE_VERIFIED');
});
test('staging is read-only and supports JSON persistence and review preview',()=>{
 const x=base(),before=stable(x),b=assessBatch(x);assert.equal(stable(x),before);assert.deepEqual(JSON.parse(JSON.stringify(b)),b);assert.equal(preview(b).entries[0].action,'NOOP');
});
test('approval and rejection are explicit, hash-bound review decisions',()=>{
 const b=assessBatch(base());assert.equal(approve(b).decision,'APPROVED');assert.throws(()=>reviewBatch(b,{decision:'APPROVED',reviewer:'',note:'x'}));
 const edited=clone(b);edited.entries[0].record.mechanics.benefits[0].value=9;assert.throws(()=>approve(edited));
 const bad=base();bad.reviews=[];const reject=reviewBatch(assessBatch(bad),{decision:'REJECTED',reviewer:'Reviewer',note:'Missing source review'});assert.equal(reject.decision,'REJECTED');
});
test('import requires matching approval and current inventory',()=>{
 const x=base(),b=assessBatch(x),cat=emptyCatalog();assert.throws(()=>applyBatch(b,null,cat,x.inventory,x.registry,{dryRun:false}));
 assert.throws(()=>applyBatch(b,{...approve(b),decision:'REJECTED'},cat,x.inventory,x.registry,{dryRun:false}));
 assert.throws(()=>applyBatch(b,approve(b),cat,[...x.inventory,{id:'new'}],x.registry,{dryRun:false}));
});
test('pilot dry run, approved import and idempotent replay preserve all existing data',()=>{
 const x=base(),b=assessBatch(x),a=approve(b),cat=emptyCatalog(),before=stable(x.inventory);
 assert.equal(applyBatch(b,a,cat,x.inventory,x.registry).action,'DRY_RUN');assert.equal(cat.revision,0);
 const applied=applyBatch(b,a,cat,x.inventory,x.registry,{dryRun:false});assert.deepEqual(applied.added,[]);assert.equal(applied.preserved.length,3);assert.equal(applied.catalog.rules.length,0);assert.equal(stable(x.inventory),before);
 assert.equal(applyBatch(b,a,applied.catalog,x.inventory,x.registry,{dryRun:false}).action,'NOOP');
});
test('controlled new-record transaction imports only approved data and remains nonexecuting',()=>{
 const x=base();x.inventory=x.inventory.filter(e=>!x.records.some(r=>r.id===e.id)&&!x.records.some(r=>r.name===e.name));
 const b=assessBatch(x),applied=applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false});assert.equal(applied.added.length,3);
 const out=productionProjection(applied.catalog,x.registry);assert.equal(out.rules.length,3);assert.equal(out.rules[0].implementation.status,'NOT_INTEGRATED');assert.equal(out.rules[0].sourceFacts,undefined);assert.equal(out.rules[0].approval,undefined);
 assert.equal(inventoryWithCatalog(x.inventory,applied.catalog).filter(e=>e.id===x.records[0].id).length,1);
});
test('rollback restores the previous catalog and rejects rolling over later changes',()=>{
 const x=base(),b=assessBatch(x),applied=applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
 const restored=rollback(applied,1,{reviewer:'Review',note:'Undo test'});assert.deepEqual(restored.rules,[]);assert.equal(restored.revision,2);assert.equal(restored.events[0].preserved.length,3);assert.throws(()=>rollback(restored,1,{reviewer:'x',note:'x'}));
});
test('uncertain publication rights do not prevent private approval and never export',()=>{
 const x=changed(r=>r.licensing.publication='hold');x.reviews=[receipt(x.records[0]),...x.reviews];const b=assessBatch(x);assert.equal(b.entries[0].sourceStatus,'SOURCE_VERIFIED');const imported=applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false});assert.equal(imported.action,'IMPORTED');assert.equal(productionProjection(imported.catalog,x.registry).rules.length,0);
});
test('source support and engine integration are independent of imported test claims',()=>{
 const x=changed(r=>r.implementation={status:'ENGINE_SUPPORTED',adapters:['claim']});x.reviews=[receipt(x.records[0]),...x.reviews];assert.equal(assessBatch(x).entries[0].engineStatus,'NOT_INTEGRATED');
});
test('pilot source facts and independent PHB page fingerprints agree with expected values',()=>{
 // Expected numbers independently read from SRD definitions and uploaded PHB 94/96/97.
 const phb=readJSON('public/books/player-s-handbook.json');const expected=[['Improved Initiative',4,'initiative',96],['Great Fortitude',2,'fort',94],['Iron Will',2,'will',97]];
 for(const [name,value,stat,page] of expected){const r=inputs.records.find(r=>r.name===name),review=inputs.reviews.find(v=>v.ruleHash===ruleHash(r));assert.equal(r.mechanics.benefits[0].value,value);assert.equal(r.mechanics.benefits[0].stat,stat);assert.equal(sha256(phb.pages[page-1].text),review.crossCheck.pageSha256);assert.ok(phb.pages[page-1].text.includes(r.sourceFacts.benefit));}
});
test('existing feat character references, source-aware calculations and storage are unchanged',()=>{
 const ch={...R.defaultCharacter(),raceId:'human',baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},levels:[{classId:'fighter',hpRoll:10,intAtLevel:10,skills:{}}],feats:[]},before=R.derive(ch);
 ch.feats=inputs.records.map(r=>({id:r.id,name:r.name}));const copy=clone(ch),after=R.derive(ch);
 assert.equal(after.initiative-before.initiative,4);assert.equal(after.saves.fort-before.saves.fort,2);assert.equal(after.saves.will-before.saves.will,2);assert.equal(after.ac,before.ac);assert.deepEqual(ch,copy);assert.deepEqual(R.derive(JSON.parse(JSON.stringify(ch))),after);
});
test('private staging and source documents are not in frontend entry imports or public assets',()=>{
 for(const file of ['src/main.jsx','src/rules.js','worker/index.js'])assert.doesNotMatch(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),/rule-import\//);
 assert.equal(fs.existsSync(new URL('../public/rule-import',import.meta.url)),false);assert.throws(()=>localPath('../outside.json'));assert.equal(validateImportCatalog().rules,0);
});
test('changed source registry invalidates previously approved batches',()=>{
 const x=base(),b=assessBatch(x),r=clone(x.registry);r.sources.at(-1).printing='New declared version';assert.throws(()=>applyBatch(b,approve(b),emptyCatalog(),x.inventory,r,{dryRun:false}),/registry changed/);
});
test('rollback removes controlled new imports while preserving prior records',()=>{
 const x=base();x.inventory=x.inventory.filter(e=>!x.records.some(r=>r.id===e.id)&&!x.records.some(r=>r.name===e.name));
 const b=assessBatch(x),cat=applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
 assert.equal(cat.rules.length,3);const restored=rollback(cat,1,{reviewer:'QA',note:'Return to prior snapshot'});assert.equal(restored.rules.length,0);assert.equal(cat.rules.length,3);
});
test('stage path containment prevents traversing into public or production data',async()=>{
 const {stagingPath}=await import('../scripts/rule-import/io.mjs');assert.throws(()=>stagingPath('rule-import/staging/../../public/test.json'));assert.throws(()=>stagingPath('src/rules-data/imported-rules.json'));assert.equal(stagingPath('rule-import/staging/test.json'),'rule-import/staging/test.json');
});
test('malformed extraction records fail with explicit stage reports',()=>{
 const x=base();x.records=[null];const b=assessBatch(x);assert.equal(b.entries[0].state,'REJECTED');assert.equal(preview(b).ready,false);assert.throws(()=>assessBatch({...x,records:[]}));
});
test('an inherited edition label alone cannot verify a new import source',()=>{
 const x=base();x.registry.sources.at(-1).editionStatus='DECLARED';assert.ok(failed(assessBatch(x),'SOURCE_DOCUMENT'));
});
test('test coverage claims are recorded separately and not promoted automatically',()=>{
 const b=assessBatch(base());assert.equal(b.entries[0].declaredTestStatus,'TESTED');assert.equal(b.entries[0].testStatus,'UNVERIFIED');
});
test('verified engine catalog and prerequisite stable IDs cannot be overwritten',()=>{
 const x=changed(r=>r.id='core.feat.cleave.prerequisites');assert.ok(x.inventory.some(r=>r.id==='core.feat.cleave.prerequisites'));x.reviews=[receipt(x.records[0])];assert.ok(failed(assessBatch(x),'CONFLICT_DETECTION'));
});
test('rule identification requires the complete heading name, not a substring',()=>{
 const x=changed(r=>r.name='Improved');assert.ok(failed(assessBatch(x),'RULE_IDENTIFICATION'));
});
test('non-SRD sources can be verified and privately imported independently of redistribution rights',()=>{
 // Controlled source-format fixture, not a claim of new PHB semantic verification.
 const x=base();x.records=[x.records[0]];const source=clone(x.registry.sources.at(-1));source.id='private-source-fixture';source.sourceKind='rulebook-or-supplement';source.title='Private source fixture';source.documents[0].id='private-document-fixture';source.licensing={status:'proprietary',publication:'hold',note:'Controlled private fixture; rights review unresolved'};x.registry.sources.push(source);
 x.documents={...x.documents,'private-document-fixture':x.documents['srd35-feats-html']};const r=x.records[0];r.source.bookId=source.id;r.source.fileId='private-document-fixture';r.licensing={status:'proprietary',publication:'hold'};x.reviews=[receipt(r)];
 x.inventory=x.inventory.filter(e=>e.id!==r.id&&e.name!==r.name);const b=assessBatch(x);assert.equal(b.entries[0].sourceStatus,'SOURCE_VERIFIED');assert.equal(b.entries[0].action,'ADD');
 const imported=applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;assert.equal(imported.rules.length,1);assert.equal(imported.rules[0].licensing.status,'proprietary');assert.equal(productionProjection(imported,x.registry).rules.length,0);assert.equal(JSON.parse(JSON.stringify(imported)).rules[0].source.bookId,source.id);
 assert.equal(rollback(imported,1,{reviewer:'QA',note:'Revert fixture'}).rules.length,0);
});

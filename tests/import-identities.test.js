import './helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {candidates,reviewed,approve,identity} from './helpers/identity-candidates.mjs';
import {createIdentityIndex,canonicalPrerequisite,canonicalDependencies,validateImportPrerequisite} from '../scripts/rule-import/identity.mjs';
import {registerSource,sha256,digest,validateRegistry} from '../scripts/rule-import/registry.mjs';
import {emptyCatalog,applyBatch,inventoryWithCatalog,productionProjection} from '../scripts/rule-import/catalog.mjs';
import {ruleHash,sourceFingerprint,extractSection,checkBatch} from '../scripts/rule-import/pipeline.mjs';
import {validateRule} from '../scripts/rule-import/schemas.mjs';
import {loadInputs} from '../scripts/rule-import/io.mjs';
const ready=batch=>{assert.equal(batch.entries.every(e=>e.state==='SOURCE_VERIFIED'),true,JSON.stringify(batch.entries.map(e=>e.steps.filter(s=>s.status==='FAILED'))));};
const blocked=batch=>assert.throws(()=>approve(batch));
const ref=(record)=>({op:'feat',name:record.name,ids:[record.id]});

test('one batch cannot add the same feat twice under different IDs or canonical labels',()=>{
 const x=candidates(['Alpha','Alpha']);blocked(reviewed(x));
 x.records[1].identity=identity(x.records[0].id);blocked(reviewed(x));
});
test('same-name distinct variants need an explicit reviewed relationship and material difference',()=>{
 const x=candidates(['Alpha','Alpha']);
 x.records[1].mechanics.benefits[0].value=2;
 const alternate=Buffer.from('<h2 id="heading">Alpha</h2><p>Alternate synthetic benefit.</p>');
 x.documents[x.records[1].source.fileId].bytes=alternate;
 x.registry.sources[0].documents[1].sha256=sha256(alternate);
 x.records[1].source.fileSha256=sha256(alternate);
 x.records[1].source.sectionSha256=sha256('Alpha Alternate synthetic benefit.');
 x.records[1].sourceFacts.benefit='Alternate synthetic benefit.';
 blocked(reviewed(x));
 x.records[1].identity={...identity(x.records[1].id),relationship:{kind:'variant-of',target:{category:'feat',id:x.records[0].id},reason:'Synthetic source-specific alternate benefit'}};
 ready(reviewed(x));
 x.records[1].mechanics.benefits[0].value=4;blocked(reviewed(x));
});
test('similar names remain distinct, and a claimed alias cannot shadow another rule',()=>{
 const x=candidates(['Alpha','Alpha Mastery']);ready(reviewed(x));
 x.records[1].identity=identity(x.records[1].id,[x.records[0].id]);blocked(reviewed(x));
});
test('typed prerequisites cannot resolve through a spell ID or a spell alias',()=>{
 const x=candidates();
 x.inventory=[{id:'spell-fixture',name:'Magic',category:'spell',identity:identity('spell-fixture',['feat-shaped-alias'])}];
 for(const id of ['spell-fixture','feat-shaped-alias']){x.records[0].prerequisites={op:'feat',name:'Magic',ids:[id]};blocked(reviewed(x));}
});
test('direct self-prerequisites fail even inside an alternative, including canonical aliases',()=>{
 const x=candidates();
 x.records[0].prerequisites={op:'any',children:[ref(x.records[0]),{op:'ability',ability:'str',minimum:13}]};blocked(reviewed(x));
});
test('impossible acquisition cycles fail; a reachable OR branch allows eventual acquisition',()=>{
 const x=candidates(['Alpha','Beta','Gamma']),[a,b,c]=x.records;
 a.prerequisites=ref(b);b.prerequisites=ref(a);blocked(reviewed(x));
 a.prerequisites={op:'any',children:[ref(b),ref(c)]};ready(reviewed(x));
});
test('mandatory typed acquisition dependencies cycle, while advisory and support cycles are valid',()=>{
 const x=candidates(['Alpha','Beta']),[a,b]=x.records;
 a.dependencies=[{id:b.id,category:'feat',kind:'acquisition'}];b.dependencies=[{id:a.id,category:'feat',kind:'acquisition'}];blocked(reviewed(x));
 a.dependencies=[{id:b.id,category:'feat',kind:'support'}];b.dependencies=[];
 a.relatedRules=[b.id];b.relatedRules=[a.id];ready(reviewed(x));
});
test('approved aliases and source-qualified references resolve to one canonical typed rule',()=>{
 const x=candidates(),a=x.records[0];a.identity=identity(a.id,['old-alpha']);
 const first=reviewed(x),catalog=applyBatch(first,approve(first),emptyCatalog(),[],x.registry,{dryRun:false}).catalog;
 const inventory=inventoryWithCatalog([],catalog),index=createIdentityIndex(inventory);
 assert.equal(index.resolve('old-alpha','feat').key,index.resolve(a.id,'feat').key);
 assert.equal(index.resolve({id:'old-alpha',category:'feat',source:{bookId:a.source.bookId,fileId:a.source.fileId}}).key,index.resolve(a.id).key);
 assert.throws(()=>index.resolve({id:'old-alpha',category:'feat',source:{bookId:'wrong',fileId:'wrong'}}));
 assert.throws(()=>index.resolve('old-alpha','spell'));
});
test('ambiguous aliases require review and a proposed alias has no preapproval resolution authority',()=>{
 const inventory=[{id:'one',name:'One',category:'feat',identity:identity('one',['shared'])},{id:'two',name:'Two',category:'feat',identity:identity('two',['shared'])}];
 assert.throws(()=>createIdentityIndex(inventory).resolve('shared','feat'));
 const x=candidates(['Alpha','Beta']);x.records[0].identity=identity(x.records[0].id,['pending-alias']);
 x.records[1].dependencies=['pending-alias'];blocked(reviewed(x));
});
test('equivalent repeated references canonicalize without changing AND/OR or numeric thresholds',()=>{
 const entry={id:'canonical',name:'Alpha',category:'feat',identity:identity('canonical',['alias'])};
 const index=createIdentityIndex([entry]);
 assert.equal(canonicalDependencies(['canonical','alias'],index).length,1);
 const a={op:'feat',name:'Alpha',ids:['canonical']},b={op:'feat',name:'Alpha',ids:['alias']};
 assert.deepEqual(canonicalPrerequisite({op:'all',children:[a,b]},index),canonicalPrerequisite(a,index));
 assert.notDeepEqual(canonicalPrerequisite({op:'any',children:[a,{op:'bab',minimum:4}]},index),canonicalPrerequisite({op:'all',children:[a,{op:'bab',minimum:4}]},index));
 assert.notDeepEqual(canonicalPrerequisite({op:'bab',minimum:4},index),canonicalPrerequisite({op:'bab',minimum:5},index));
});
test('generic typed skill/spell/class-feature requirements preserve their thresholds and enforce types',()=>{
 const inventory=['skill','spell','class-feature'].map(category=>({id:category+'-id',name:category,category}));
 const index=createIdentityIndex(inventory);
 for(const entry of inventory){
  const node={op:'reference',ref:{id:entry.id,category:entry.category},minimum:5};
  assert.deepEqual(validateImportPrerequisite(node),[]);
  assert.equal(canonicalPrerequisite(node,index).minimum,5);
  assert.throws(()=>canonicalPrerequisite({...node,ref:{...node.ref,category:'feat'}},index));
 }
 assert.deepEqual(validateImportPrerequisite({op:'ability',ability:'int',minimum:13}),[]);
});
test('changed dependencies are material while alias-equivalent dependencies preserve the definition',()=>{
 const x=candidates();x.inventory=[{id:'required',name:'Required',category:'feat',identity:identity('required',['old-required'])}];
 x.records[0].dependencies=['required'];
 const batch=reviewed(x),catalog=applyBatch(batch,approve(batch),emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
 x.inventory=inventoryWithCatalog(x.inventory,catalog);x.records[0].dependencies=['old-required'];
 assert.equal(reviewed(x).entries[0].action,'NOOP');
 x.records[0].dependencies=[];blocked(reviewed(x));
});
test('source registration rejects colliding IDs, changed bytes, edition mismatch and foreign associations',()=>{
 const x=candidates(),source=x.registry.sources[0],clone=structuredClone(source);clone.id='second';
 assert.equal(registerSource(x.registry,clone).ok,false);
 clone.documents[0].id='second-file';clone.documents[0].edition='3.0';assert.equal(registerSource(x.registry,clone).ok,false);
 delete clone.documents[0].edition;clone.documents[0].bookId='other';assert.equal(registerSource(x.registry,clone).ok,false);
 const changed=structuredClone(source);changed.documents[0].sha256='a'.repeat(64);assert.equal(registerSource(x.registry,changed).ok,false);
});
test('new printing/document replacement uses separate stable identities and explicit supersession',()=>{
 const x=candidates(),source=structuredClone(x.registry.sources[0]),old=source.documents[0];
 source.id='new-printing';source.printing='Fixture printing 2';source.supersedes=x.registry.sources[0].id;
 source.documents=[{id:'new-file',sha256:'a'.repeat(64),version:'Fixture printing 2',supersedes:old.id,edition:'3.5'}];
 const registered=registerSource(x.registry,source);assert.equal(registered.ok,true);assert.deepEqual(validateRegistry(registered.registry),[]);
 source.documents[0].supersedes='unknown';assert.equal(registerSource(x.registry,source).ok,false);
});
test('approved source IDs cannot silently point to changed bytes or missing registry entries',()=>{
 const x=candidates(),batch=reviewed(x),catalog=applyBatch(batch,approve(batch),emptyCatalog(),[],x.registry,{dryRun:false}).catalog;
 const altered=structuredClone(x.registry);altered.sources[0].documents[0].sha256='a'.repeat(64);
 assert.throws(()=>productionProjection(catalog,altered));
 altered.sources=[];assert.throws(()=>productionProjection(catalog,altered));
});
function pageRecord(texts,{explicit=true,kind='heading',heading='Alpha',segments}={}){
 const x=candidates(),r=x.records[0],bytes=Buffer.from(JSON.stringify({pages:texts.map(text=>({text}))}));
 x.documents[r.source.fileId]={format:'page-json',bytes};x.registry.sources[0].documents[0].sha256=sha256(bytes);
 delete r.source.anchor;r.source.pdfPage=1;r.source.pdfPageEnd=texts.length;r.source.fileSha256=sha256(bytes);
 if(explicit){
  const spans=segments||texts.map((text,i)=>({pdfPage:i+1,start:0,end:text.length,sha256:sha256(text),role:i===0?'heading':'body'}));
  // Heading is a separate precise span; body/footnotes are independently retained.
  if(!segments)spans.splice(0,1,{pdfPage:1,start:0,end:heading.length,sha256:sha256(texts[0].slice(0,heading.length)),role:kind==='table'?'table':'heading'},{pdfPage:1,start:heading.length,end:texts[0].length,sha256:sha256(texts[0].slice(heading.length)),role:'body'});
  r.source.identityEvidence={kind,label:heading,segments:spans,...(kind!=='heading'?{note:'Explicit synthetic layout/label review'}:{})};
 }
 r.source.sectionSha256=sha256(extractSection(bytes,'page-json',r.source).text);
 return x;
}
test('benefit text on the wrong page cannot establish a rule heading',()=>{
 const x=pageRecord(['An unrelated section\nSynthetic benefit.'],{explicit:false});
 blocked(reviewed(x));assert.equal(reviewed(x).entries[0].sourceStatus,'UNVERIFIED');
});
test('verified multi-page spans retain heading, continued body and footnote fingerprints',()=>{
 const x=pageRecord(['Alpha\nSynthetic benefit.','Continued text and a footnote.']);
 x.records[0].source.identityEvidence.segments.at(-1).role='footnote';ready(reviewed(x));
 const changed=structuredClone(x.records[0].source.identityEvidence);changed.segments[0].sha256='a'.repeat(64);
 x.records[0].source.identityEvidence=changed;blocked(reviewed(x));
});
test('explicit table/known layout exceptions can identify reviewed source aliases without guessing',()=>{
 const x=pageRecord(['ALPHA TABLE\nSynthetic benefit.'],{kind:'table',heading:'ALPHA TABLE'});
 x.records[0].identity={...identity(x.records[0].id),names:['ALPHA TABLE']};
 x.records[0].source.section='ALPHA TABLE';ready(reviewed(x));
 delete x.records[0].source.identityEvidence.note;blocked(reviewed(x));
});
test('incomplete spans, missing pages, invalid fingerprints and derived PDF mismatches fail closed',()=>{
 const x=pageRecord(['Alpha\nSynthetic benefit.']);x.records[0].source.identityEvidence.segments=[];blocked(reviewed(x));
 const y=pageRecord(['Alpha\nSynthetic benefit.']);y.records[0].source.pdfPageEnd=2;blocked(reviewed(y));
 const z=pageRecord(['Alpha\nSynthetic benefit.']);z.registry.sources[0].documents[0].derivedFrom={fileId:'missing-pdf',sha256:'a'.repeat(64),method:'Fixture extraction'};blocked(reviewed(z));
});
test('material identity changes after review invalidate approval and cannot enter projection',()=>{
 const x=candidates(),batch=reviewed(x),approval=approve(batch);
 batch.entries[0].record.identity=identity('replacement');
 batch.entries[0].ruleHash=ruleHash(batch.entries[0].record);delete batch.batchHash;batch.batchHash=digest(batch);
 assert.throws(()=>checkBatch(batch));
 assert.throws(()=>applyBatch(batch,approval,emptyCatalog(),[],x.registry,{dryRun:false}));
});
test('PHB core examples independently verify feat/numeric/multiple/no-prerequisite cases',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../src/rules-data/core-feat-prerequisites.json',import.meta.url)));
 const pages=JSON.parse(fs.readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url))).pages;
 const expected=[['Cleave',92,'Str 13, Power Attack'],['Combat Expertise',92,'Int 13'],['Dodge',93,'Dex 13'],['Great Cleave',94,'Str 13, Cleave, Power Attack, base attack bonus +4']];
 for(const [name,page,words] of expected){
  const rule=data.find(r=>r.name===name),text=pages[page-1].text;
  assert.equal(sha256(text),rule.source.extractedPageSha256);
  const section=text.slice(text.indexOf(name.toUpperCase()+' ['));
  assert.ok(section.includes(words),name);
  const inventory=[];
  function collect(node){if(node.op==='feat')inventory.push({id:node.ids[0],name:node.name,category:'feat',identity:identity(node.ids[0],node.ids.slice(1))});else for(const n of node.children||[])collect(n);}
  collect(rule.requirements);
  assert.doesNotThrow(()=>canonicalPrerequisite(rule.requirements,createIdentityIndex(inventory)));
 }
 const pilot=loadInputs('rule-import/pilot/manifest.json');assert.equal(pilot.records[0].prerequisites,null);
 assert.deepEqual(validateRule(pilot.records[0]),[]);
 const duplicate=structuredClone(pilot.records[0]);duplicate.id='duplicate-improved-initiative';
 pilot.records=[duplicate];blocked(reviewed(pilot));
 // A prerequisite-only source example is not a fabricated executable feat.
 const unsupported={...structuredClone(duplicate),mechanics:{featType:'General',fighterBonus:true,benefits:[{kind:'power-attack-conversion'}]}};
 assert.ok(validateRule(unsupported).some(e=>e.includes('Unsupported effect')));
});

test('namespace and version disambiguate typed canonical labels without merging versions',()=>{
 const entries=[{id:'one',name:'One',category:'feat',identity:{...identity('label'),namespace:'dnd-3.5.core',version:'first'}},{id:'two',name:'Two',category:'feat',identity:{...identity('label'),namespace:'dnd-3.5.core',version:'second'}},{id:'three',name:'Three',category:'spell',identity:identity('label')}];
 const index=createIdentityIndex(entries);
 assert.throws(()=>index.resolve('label'));
 assert.equal(index.resolve({id:'label',category:'spell'}).entry.id,'three');
 assert.equal(index.resolve({id:'label',category:'feat',namespace:'dnd-3.5.core',version:'second'}).entry.id,'two');
});
test('nested equivalent conjunctions normalize without changing alternative structure',()=>{
 const index=createIdentityIndex([{id:'a',name:'A',category:'feat'}]);
 const ref={op:'feat',name:'A',ids:['a']},minimum={op:'bab',minimum:4};
 const nested={op:'all',children:[ref,{op:'all',children:[minimum,ref]}]};
 assert.deepEqual(canonicalPrerequisite(nested,index),canonicalPrerequisite({op:'all',children:[minimum,ref]},index));
});
test('an extracted heading alone stays review-required; explicit original PDF lineage verifies bytes',()=>{
 const unannotated=pageRecord(['Alpha\nSynthetic benefit.'],{explicit:false});blocked(reviewed(unannotated));
 const x=pageRecord(['Alpha\nSynthetic benefit.']),r=x.records[0],source=x.registry.sources[0];
 const original=Buffer.from('%PDF synthetic original only');
 source.pdfs=[{id:'original-pdf',sha256:sha256(original),bookId:source.id,edition:'3.5'}];
 source.documents[0].derivedFrom={fileId:'original-pdf',sha256:sha256(original),method:'Synthetic extraction fixture'};
 x.documents['original-pdf']={format:'pdf',bytes:original};
 r.source.originalFileId='original-pdf';r.source.originalFileSha256=sha256(original);
 ready(reviewed(x));
 x.documents['original-pdf'].bytes=Buffer.from('%PDF different original');
 blocked(reviewed(x));
});

test('a correctly typed foreign-edition reference still requires explicit conversion review',()=>{
 const x=candidates();x.inventory=[{id:'old-feat',name:'Old Feat',category:'feat',edition:'3.0',ruleSet:'dnd-3.0'}];
 x.records[0].prerequisites={op:'feat',name:'Old Feat',ids:['old-feat']};blocked(reviewed(x));
});

test('renaming a duplicate cannot hide its source identity or shared reviewed names',()=>{
 const x=candidates(['Alpha']),a=x.records[0],b=structuredClone(a);
 b.id='renamed';b.name='Another Display Name';b.identity={...identity(b.id),names:['Alpha']};
 x.records.push(b);blocked(reviewed(x));
 const y=candidates(['Alpha','Beta']);
 y.records[1].identity={...identity(y.records[1].id),names:['Alpha']};
 blocked(reviewed(y));
});

test('contradictory page mappings and self-supersession identities require review',()=>{
 const x=pageRecord(['Alpha\nSynthetic benefit.']),r=x.records[0];
 const bytes=Buffer.from(JSON.stringify({pages:[{pdfPage:2,text:'Alpha\nSynthetic benefit.'}]}));
 x.documents[r.source.fileId].bytes=bytes;x.registry.sources[0].documents[0].sha256=sha256(bytes);r.source.fileSha256=sha256(bytes);
 blocked(reviewed(x));
 const y=candidates();y.records[0].identity={...identity(y.records[0].id),relationship:{kind:'supersedes',target:{id:y.records[0].id,category:'feat'},reason:'Invalid same-version self reference'}};
 blocked(reviewed(y));
});

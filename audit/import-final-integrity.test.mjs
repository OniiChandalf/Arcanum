// Version 21D independent acceptance gates. Failures are retained release blockers.
// Synthetic content only. Signing keys and CLI stores are disposable test fixtures.
import '../tests/helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixture,assertSuccess} from '../tests/helpers/import-store.mjs';
import {loadInputs} from '../scripts/rule-import/io.mjs';
import {sha256,digest,validateRegistry} from '../scripts/rule-import/registry.mjs';
import {assessBatch,checkBatch,reviewBatch,sourceFingerprint} from '../scripts/rule-import/pipeline.mjs';
import {emptyCatalog,applyBatch,inventoryWithCatalog,productionProjection,validateHistory,rollback} from '../scripts/rule-import/catalog.mjs';
import {createIdentityIndex,canonicalPrerequisite} from '../scripts/rule-import/identity.mjs';
import {verifyAuthorization} from '../scripts/rule-import/authority.mjs';
import {evaluatePrerequisite} from '../src/engine/prerequisites.js';

const identity=(id,aliases=[])=>({namespace:'dnd-3.5',canonicalId:id,edition:'3.5',version:null,aliases,names:[]});
function input(names=['Audit Alpha']){
 const pilot=loadInputs('rule-import/pilot/manifest.json');
 const book=structuredClone(pilot.registry.sources.at(-1));
 book.id='final-audit-synthetic';book.documents=[];book.pdfs=[];book.errata=[];book.pageRanges=[];
 const documents={},records=names.map((name,i)=>{
  const id='audit-rule-'+i,bytes=Buffer.from('<h2 id="rule">'+name+'</h2><p>Synthetic audit benefit.</p>');
  book.documents.push({id:id+'-doc',sha256:sha256(bytes)});
  documents[id+'-doc']={format:'html',bytes};
  return {schemaVersion:1,id,name,category:'feat',ruleSet:'dnd-3.5',
   source:{bookId:book.id,fileId:id+'-doc',fileSha256:sha256(bytes),section:name,anchor:'rule',sectionSha256:sha256(name+' Synthetic audit benefit.')},
   extraction:{status:'EXTRACTED',method:'Synthetic fixture'},sourceFacts:{benefit:'Synthetic audit benefit.',special:null},
   mechanics:{featType:'General',fighterBonus:false,benefits:[{kind:'modifier',operation:'add',stat:'will',value:2,type:'untyped',sourceId:'audit:'+id}]},
   dependencies:[],prerequisites:null,exceptions:[],relatedRules:[],errataRefs:[],
   implementation:{status:'NOT_INTEGRATED',adapters:[]},tests:{status:'UNTESTED',references:[]},
   licensing:{status:'OGL-1.0a',publication:'reviewed-open-content'}};
 });
 return {records,registry:{schemaVersion:1,sources:[book]},documents,inventory:[],reviews:[]};
}
function stage(x){
 return assessBatch({...x,reviews:x.records.map(r=>({ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Synthetic auditor',reviewedOn:'2026-11-01',note:'Test fixture, not real rulebook content'}))});
}
function approval(batch,catalog=emptyCatalog()){
 return reviewBatch(batch,{decision:'APPROVED',reviewer:'Synthetic auditor',note:'Exact synthetic test case',catalogHash:digest(catalog)});
}
function commit(x,catalog=emptyCatalog(),existing=[]){
 const b=stage({...x,inventory:inventoryWithCatalog(existing,catalog)});
 return applyBatch(b,approval(b,catalog),catalog,existing,x.registry,{dryRun:false}).catalog;
}
function unready(batch){assert.throws(()=>approval(batch),undefined,'Unsafe assessment must not authorize an approval');}
function refreshReceipt(f,s){
 const r=f.read('rule-import/'+s+'-records.json')[0];
 f.json('rule-import/'+s+'-reviews.json',[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Synthetic auditor',reviewedOn:'2026-11-01',note:'Explicit synthetic case'}]);
}

test('D01 a new primary ID must not shadow a retained approved alias',()=>{
 const x=input(['Audit Alpha','Audit Beta']);x.records[0].identity=identity('canonical-alpha',[x.records[1].id]);
 const c=commit({...x,records:[x.records[0]]});
 const b=stage({...x,records:[x.records[1]],inventory:inventoryWithCatalog([],c)});
 unready(b);
});
test('D02 a new alias must not shadow a different approved canonical label',()=>{
 const x=input(['Audit Alpha','Audit Beta']);x.records[0].identity=identity('canonical-alpha');
 const c=commit({...x,records:[x.records[0]]});x.records[1].identity=identity(x.records[1].id,['canonical-alpha']);
 unready(stage({...x,records:[x.records[1]],inventory:inventoryWithCatalog([],c)}));
});
test('D03 projection must retain enough identity to resolve an approved alias prerequisite',()=>{
 const x=input(['Audit Alpha','Audit Beta']);x.records[0].identity=identity('canonical-alpha',['approved-alpha']);
 let c=commit({...x,records:[x.records[0]]});
 x.records[1].prerequisites={op:'reference',ref:{id:'approved-alpha',category:'feat'}};
 c=commit({...x,records:[x.records[1]]},c);
 const projected=productionProjection(c,x.registry);
 assert.deepEqual(projected.rules[0].identity,x.records[0].identity,'Derived read model dropped approved canonical/alias identity');
 assert.doesNotThrow(()=>canonicalPrerequisite(projected.rules[1].prerequisites,createIdentityIndex(projected.rules)));
});
test('D04 explicit relationship category must agree with the target category',()=>{
 const x=input();x.inventory=[{id:'target-feat',name:'Target Feat',category:'feat'}];
 x.records[0].identity={...identity(x.records[0].id),relationship:{kind:'distinct-from',target:{id:'target-feat',category:'spell'},reason:'Contradictory category must not be ignored'}};
 unready(stage(x));
});
test('D05 removing approved original-document lineage must block projection',()=>{
 const x=input(),r=x.records[0],book=x.registry.sources[0],bytes=Buffer.from('%PDF synthetic original');
 book.pdfs=[{id:'audit-original',sha256:sha256(bytes)}];
 book.documents[0].derivedFrom={fileId:'audit-original',sha256:sha256(bytes),method:'Synthetic extraction'};
 x.documents['audit-original']={format:'pdf',bytes};r.source.originalFileId='audit-original';r.source.originalFileSha256=sha256(bytes);
 const c=commit(x);assert.equal(productionProjection(c,x.registry).rules.length,1);
 delete book.documents[0].derivedFrom;book.pdfs=[];
 assert.deepEqual(validateRegistry(x.registry),[]);
 assert.throws(()=>productionProjection(c,x.registry),undefined,'A signed derivative cannot lose its original lineage silently');
});
test('D06 even semantically equivalent alias rewrites invalidate the original signature',()=>{
 const x=input();x.inventory=[{id:'required',name:'Required',category:'feat',identity:identity('required',['old-required'])}];
 x.records[0].dependencies=['required'];const b=stage(x),a=approval(b);
 x.records[0].dependencies=['old-required'];const restaged=stage(x);
 assert.throws(()=>applyBatch(restaged,a,emptyCatalog(),x.inventory,x.registry,{dryRun:false}));
 const c=applyBatch(b,a,emptyCatalog(),x.inventory,x.registry,{dryRun:false}).catalog;
 const repeat=stage({...x,inventory:inventoryWithCatalog(x.inventory,c)});
 assert.equal(repeat.entries[0].action,'NOOP');
 const next=applyBatch(repeat,approval(repeat,c),c,x.inventory,x.registry,{dryRun:false}).catalog;
 assert.deepEqual(next.rules[0].dependencies,['required']);
});
test('D07 signatures bind identity, review outcomes and authorization metadata',()=>{
 const x=input();x.records[0].identity=identity('canonical-alpha',['alpha']);const b=stage(x),a=approval(b);
 for(const change of [v=>v.authorizationContext.kind='human-name',v=>v.action='RULE_BATCH_REVIEW_OTHER',v=>v.catalogHash='a'.repeat(64),v=>v.decision='REJECTED']){
  const altered=structuredClone(a);change(altered);assert.throws(()=>verifyAuthorization(altered));
 }
 const altered=structuredClone(b);altered.entries[0].record.identity.aliases=['beta'];
 altered.entries[0].ruleHash=digest(altered.entries[0].record);delete altered.batchHash;altered.batchHash=digest(altered);
 assert.throws(()=>checkBatch(altered));assert.throws(()=>applyBatch(altered,a,emptyCatalog(),[],x.registry,{dryRun:false}));
});
test('D08 a signed event cannot be spliced into an unrelated signed history',()=>{
 const x=input(['Audit Alpha','Audit Beta']);const a=commit({...x,records:[x.records[0]]}),b=commit({...x,records:[x.records[1]]});
 const forged=structuredClone(a);forged.events.push(b.events[0]);forged.revision++;forged.rules.push(b.rules[0]);
 assert.throws(()=>validateHistory(forged));assert.throws(()=>productionProjection(forged,x.registry));
});
test('D09 rollback and explicit reapproval retain history and never reuse the old authority context',()=>{
 const x=input(),b=stage(x),a=approval(b);const c=applyBatch(b,a,emptyCatalog(),[],x.registry,{dryRun:false}).catalog;
 const undone=rollback(c,1,{reviewer:'Auditor',note:'Synthetic rollback'});
 assert.equal(productionProjection(undone,x.registry).rules.length,0);
 assert.throws(()=>applyBatch(b,a,undone,[],x.registry,{dryRun:false}));
 const reapproved=applyBatch(b,approval(b,undone),undone,[],x.registry,{dryRun:false}).catalog;
 assert.equal(validateHistory(reapproved).events.length,3);
 assert.deepEqual(reapproved.rules[0].source,x.records[0].source);
 assert.equal(applyBatch(b,approval(b,undone),reapproved,[],x.registry,{dryRun:false}).action,'NOOP');
});
test('D10 page evidence cannot combine a valid heading with an unrecorded changed body',()=>{
 const x=input(),r=x.records[0],heading=r.name,body='\nSynthetic audit benefit.',page=heading+body;
 const bytes=Buffer.from(JSON.stringify({pages:[{text:page}]}));
 x.documents[r.source.fileId]={format:'page-json',bytes};x.registry.sources[0].documents[0].sha256=sha256(bytes);
 r.source={...r.source,fileSha256:sha256(bytes),pdfPage:1,sectionSha256:sha256(heading+'\n'+body),identityEvidence:{kind:'heading',label:heading,segments:[{pdfPage:1,start:0,end:heading.length,sha256:sha256(heading),role:'heading'},{pdfPage:1,start:heading.length,end:page.length,sha256:sha256(body),role:'body'}]}};
 delete r.source.anchor;assert.doesNotThrow(()=>checkBatch(stage(x)));
 r.source.identityEvidence.segments[1].sha256=sha256('Different body');unready(stage(x));
});
test('D11 unsupported effects, malformed nested logic and unknown rule versions fail closed',()=>{
 for(const alter of [r=>r.mechanics.benefits[0].operation='eval',r=>r.mechanics.benefits[0].code='globalThis.exploit=true',r=>r.prerequisites={op:'any',children:[]},r=>r.schemaVersion=2]){
  const x=input();alter(x.records[0]);unready(stage(x));
 }
 assert.equal(globalThis.exploit,undefined);
});
test('D12 historical publication hold cannot be widened by current registry metadata alone',()=>{
 const x=input();x.registry.sources[0].licensing={status:'proprietary',publication:'hold',note:'Synthetic hold'};
 const c=commit(x);x.registry.sources[0].licensing=structuredClone(loadInputs('rule-import/pilot/manifest.json').registry.sources.at(-1).licensing);
 assert.equal(productionProjection(c,x.registry).rules.length,0);
});
test('D13 authenticated recovery fails on a recomputed snapshot with altered identity metadata',t=>{
 const f=fixture(t);assertSuccess(f.imp('a'));
 const original=f.read('rule-import/transaction.json'),altered=structuredClone(original);
 altered.catalog.rules[0].identity=identity('forged');delete altered.hash;altered.hash=digest(altered);
 f.json('rule-import/transaction.json',altered);
 const before=f.read('rule-import/catalog.json');
 assert.notEqual(f.cli('recover').status,0);assert.deepEqual(f.read('rule-import/catalog.json'),before);
 f.json('rule-import/transaction.json',original);assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
});
test('D14 concurrent approval during a commit is busy; signed alias history survives interrupted export',t=>{
 const f=fixture(t),r=f.read('rule-import/a-records.json')[0];r.identity=identity(r.id,['approved-a']);
 f.json('rule-import/a-records.json',[r]);refreshReceipt(f,'a');f.prepare('a');
 const nested=['scripts/import-rules.mjs','approve',f.stage('b'),f.approval('b'),'Auditor','Concurrent review'];
 const hook="const fs=require('node:fs'),mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('/src/rules-data/imported-rules.json')){const r=require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(nested)+",{encoding:'utf8'});fs.writeFileSync('concurrent-review.json',JSON.stringify({status:r.status,stderr:r.stderr}));process.kill(process.pid,'SIGKILL')}return mv(a,b)}";
 const result=f.inject(hook);assert.notEqual(result.status,0);
 assert.equal(f.read('concurrent-review.json').status,1);assert.match(f.read('concurrent-review.json').stderr,/busy/);
 assert.notEqual(f.cli('verify').status,0);assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 const c=f.read('rule-import/catalog.json');assert.deepEqual(c.rules[0].identity.aliases,['approved-a']);
 verifyAuthorization(c.events.at(-1).approval);assert.deepEqual(validateHistory(c),c);
 assertSuccess(f.imp('a'));assert.equal(f.read('rule-import/catalog.json').events.length,2);
 assert.deepEqual(c.events[0].preserved,['feat-improved-initiative','feat-great-fortitude','feat-iron-will']);
});
test('D15 current legacy catalog type changes must invalidate approved dependencies at preflight',t=>{
 const f=fixture(t),r=f.read('rule-import/a-records.json')[0];
 r.prerequisites={op:'feat',name:'Power Attack',ids:['feat-power-attack']};
 f.json('rule-import/a-records.json',[r]);refreshReceipt(f,'a');f.prepare('a');assertSuccess(f.imp('a'));
 const legacy=f.read('public/compendium.json'),target=legacy.find(e=>e.id==='feat-power-attack');assert.equal(target.kind,'feat');target.kind='spell';
 f.json('public/compendium.json',legacy);
 assert.notEqual(f.cli('verify').status,0,'Current feat reference became a spell but preflight accepted it');
});
test('D16 local original PDF byte changes must fail preflight even when derivatives are intact',t=>{
 const f=fixture(t),registry=f.read('src/rules-data/sourcebook-registry.json'),book=registry.sources.find(s=>s.id==='fixture-book-a');
 const original=Buffer.from('%PDF synthetic original'),file='rule-import/a-original.pdf';fs.writeFileSync(path.join(f.dir,file),original);
 book.pdfs=[{id:'audit-local-pdf',path:file,sha256:sha256(original)}];book.documents[0].derivedFrom={fileId:'audit-local-pdf',sha256:sha256(original),method:'Synthetic fixture'};
 const r=f.read('rule-import/a-records.json')[0];r.source.originalFileId='audit-local-pdf';r.source.originalFileSha256=sha256(original);
 f.json('src/rules-data/sourcebook-registry.json',registry);f.json('rule-import/a-records.json',[r]);refreshReceipt(f,'a');
 const manifest=f.read('rule-import/a.json');manifest.documents.push({fileId:'audit-local-pdf',path:file,format:'pdf'});f.json('rule-import/a.json',manifest);
 f.prepare('a');assertSuccess(f.imp('a'));assertSuccess(f.cli('verify'));
 fs.writeFileSync(path.join(f.dir,file),'%PDF different synthetic source');
 assert.notEqual(f.cli('verify').status,0,'Original PDF path was not rehashed during preflight');
});
test('D17 a later explicit rejection must prevent committing a copied older approval',t=>{
 const f=fixture(t),old=f.read(f.approval('a'));
 f.json('rule-import/staging/copied-approval.json',old);
 assertSuccess(f.cli('reject',f.stage('a'),f.approval('a'),'Auditor','Explicit rejection after review'));
 assert.equal(f.read(f.approval('a')).decision,'REJECTED');
 const result=f.cli('import',f.stage('a'),'rule-import/staging/copied-approval.json');
 assert.notEqual(result.status,0,'A copied approval remained usable after an acknowledged rejection');
});
test('D18 real PHB choice and numerical prerequisites remain meaningful after canonicalization',()=>{
 const rules=JSON.parse(fs.readFileSync(new URL('../src/rules-data/core-feat-prerequisites.json',import.meta.url)));
 const pages=JSON.parse(fs.readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url))).pages;
 const augment=rules.find(r=>r.name==='Augment Summoning'),great=rules.find(r=>r.name==='Great Cleave');
 for(const r of [augment,great])assert.equal(sha256(pages[r.source.pdfPage-1].text),r.source.extractedPageSha256);
 assert.match(pages[augment.source.pdfPage-1].text,/Spell Focus\s*\(conjuration\)/i);
 assert.match(pages[great.source.pdfPage-1].text,/Str 13, Cleave, Power Attack, base attack bonus \+4/);
 const feat=augment.requirements.children.find(n=>n.op==='feat');assert.equal(feat.choice.toLowerCase(),'conjuration');
 const index=createIdentityIndex([{id:feat.ids[0],name:feat.name,category:'feat',identity:identity(feat.ids[0],feat.ids.slice(1))}]);
 assert.equal(canonicalPrerequisite(feat,index).choice.toLowerCase(),'conjuration');
 assert.equal(evaluatePrerequisite(feat,{feats:[{id:feat.ids[0],name:feat.name,choice:'evocation'}]}).status,'unmet');
 assert.equal(evaluatePrerequisite(feat,{feats:[{id:feat.ids[0],name:feat.name,choice:'conjuration'}]}).status,'met');
});

test('D19 a third signed import must not invalidate an earlier approved alias prerequisite',t=>{
 const f=fixture(t),a=f.read('rule-import/a-records.json')[0];
 a.identity=identity(a.id,['fixture-c']);f.json('rule-import/a-records.json',[a]);refreshReceipt(f,'a');f.prepare('a');assertSuccess(f.imp('a'));
 const b=f.read('rule-import/b-records.json')[0];b.prerequisites={op:'reference',ref:{id:'fixture-c',category:'feat'}};
 f.json('rule-import/b-records.json',[b]);refreshReceipt(f,'b');f.prepare('b');assertSuccess(f.imp('b'));assertSuccess(f.cli('verify'));
 const stageResult=f.cli('stage','rule-import/c.json',f.stage('c'));assertSuccess(stageResult);
 const approveResult=f.cli('approve',f.stage('c'),f.approval('c'),'Auditor','Third synthetic record');
 if(approveResult.status!==0)return;
 const result=f.imp('c');if(result.status!==0)return;
 const c=f.read('rule-import/catalog.json');
 assert.throws(()=>createIdentityIndex(inventoryWithCatalog([],c)).resolve({id:'fixture-c',category:'feat'}),/Ambiguous/);
 assert.notEqual(f.cli('verify').status,0,'Three signed commits survived reload, but an earlier approved prerequisite became ambiguous');
});
test('D20 explicitly unknown manifest versions must not be interpreted as the legacy format',t=>{
 const f=fixture(t),manifest=f.read('rule-import/a.json');manifest.schemaVersion=999;f.json('rule-import/a.json',manifest);
 assert.notEqual(f.cli('stage','rule-import/a.json',f.stage('a')).status,0,'Unknown manifest version was silently accepted');
});
test('D21 substituted source metadata cannot complete recovery of an interrupted signed import',t=>{
 const f=fixture(t),before=f.read('rule-import/catalog.json');
 const hook="const fs=require('node:fs'),mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('/src/rules-data/imported-rules.json'))process.kill(process.pid,'SIGKILL');return mv(a,b)}";
 assert.notEqual(f.inject(hook).status,0);
 const registry=f.read('src/rules-data/sourcebook-registry.json'),altered=structuredClone(registry);
 altered.sources.find(s=>s.id==='fixture-book-a').documents[0].sha256='a'.repeat(64);f.json('src/rules-data/sourcebook-registry.json',altered);
 assert.notEqual(f.cli('recover').status,0);assert.deepEqual(f.read('rule-import/catalog.json'),before);
 f.json('src/rules-data/sourcebook-registry.json',registry);assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
 assert.equal(f.read('rule-import/catalog.json').rules[0].id,'fixture-a');
});
test('D22 malformed extraction bytes and missing verification evidence cannot obtain approval',()=>{
 const x=input();x.documents[x.records[0].source.fileId].format='page-json';unready(stage(x));
 const y=input();const b=assessBatch(y);unready(b);
});
test('D23 rollback and reimport must use the active approval event for historical publication rights',()=>{
 const x=input(),first=commit(x);
 assert.equal(productionProjection(first,x.registry).rules.length,1);
 const undone=rollback(first,1,{reviewer:'Auditor',note:'Withdraw original import before new review'});
 const openRights=structuredClone(x.registry.sources[0].licensing);
 x.registry.sources[0].licensing={status:'proprietary',publication:'hold',note:'New review explicitly withholds web publication'};
 const second=commit(x,undone);
 assert.equal(second.events.length,3);assert.equal(productionProjection(second,x.registry).rules.length,0);
 // Changing current registry rights cannot authorize publication that was held
 // by the event which actually added the currently active record.
 x.registry.sources[0].licensing=openRights;
 assert.equal(productionProjection(second,x.registry).rules.length,0,'Projection selected the rolled-back first event instead of the active held approval');
});

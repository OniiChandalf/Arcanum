import '../tests/helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {loadInputs,root} from '../scripts/rule-import/io.mjs';
import {digest,sha256,registerSource} from '../scripts/rule-import/registry.mjs';
import {assessBatch,reviewBatch,sourceFingerprint} from '../scripts/rule-import/pipeline.mjs';
import {applyBatch,emptyCatalog,productionProjection,inventoryWithCatalog} from '../scripts/rule-import/catalog.mjs';

const pilot=loadInputs('rule-import/pilot/manifest.json');
const template=pilot.records[0];
const source=pilot.registry.sources.find(s=>s.id===template.source.bookId);
const approve=batch=>reviewBatch(batch,{decision:'APPROVED',reviewer:'Audit fixture',note:'Synthetic only'});
function inputs(){
 const record=structuredClone(template);
 // Neutral offline fixture, keeping only the supported data shape.
 record.id='audit-alpha';record.name='Audit Alpha';
 const bytes=Buffer.from('<h2 id="alpha">Audit Alpha</h2><p>A synthetic benefit.</p>');
 const hash=sha256(bytes);
 record.source={bookId:'audit-book',fileId:'audit-file',section:'Audit Alpha',anchor:'alpha',fileSha256:hash,sectionSha256:sha256('Audit Alpha A synthetic benefit.')};
 record.sourceFacts={benefit:'A synthetic benefit.',special:null};
 const book={...structuredClone(source),id:'audit-book',documents:[{id:'audit-file',sha256:hash}],errata:[]};
 return {records:[record],registry:{schemaVersion:1,sources:[book]},documents:{'audit-file':{format:'html',bytes}},inventory:[],reviews:[]};
}
function assess(x,extra={}){
 x.reviews=x.records.map(r=>({ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewedOn:'2026-11-01',reviewer:'Fixture only',note:'Synthetic record',...extra}));
 return assessBatch(x);
}
function rehash(batch){const {batchHash,...rest}=batch;batch.batchHash=digest(rest);}
function failsApproval(batch){assert.throws(()=>approve(batch));}
test('Different IDs cannot silently add the same feat twice in one batch',()=>{
 const x=inputs();x.records.push({...structuredClone(x.records[0]),id:'audit-beta'});
 failsApproval(assess(x));
});
test('A feat prerequisite must resolve to a feat of that identity, not a spell ID',()=>{
 const x=inputs();x.inventory.push({id:'existing-spell',name:'Audit Spell',category:'spell',definition:null});
 x.records[0].prerequisites={op:'feat',name:'Another Feat',ids:['existing-spell']};
 failsApproval(assess(x));
});
test('A mandatory self-prerequisite cannot qualify for automated selection',()=>{
 const x=inputs();x.records[0].prerequisites={op:'feat',name:x.records[0].name,ids:[x.records[0].id]};
 failsApproval(assess(x));
});
test('Unresolved conflict cannot be approved by relabeling result fields and rehashing',()=>{
 const x=inputs();x.inventory=[{id:x.records[0].id,definition:null}];
 const b=assess(x);failsApproval(b);const e=b.entries[0];e.state='SOURCE_VERIFIED';e.steps=[];e.action='ADD';rehash(b);
 assert.throws(()=>applyBatch(b,approve(b),emptyCatalog(),x.inventory,x.registry,{dryRun:false}));
});
test('A catalog entry with no import event must not enter the web projection',()=>{
 const x=inputs();const r={...x.records[0],importState:'IMPORTED',sourceStatus:'SOURCE_VERIFIED',engineStatus:'NOT_INTEGRATED',approval:{decision:'APPROVED'}};
 const c=emptyCatalog();c.rules.push(r);
 assert.throws(()=>productionProjection(c,x.registry));
});
test('Page evidence must identify the rule independently of the proposed heading',()=>{
 const x=inputs(),r=x.records[0];const page='An entirely different rule. A synthetic benefit.';
 const bytes=Buffer.from(JSON.stringify({pages:[{text:page}]}));
 x.documents['audit-file']={format:'page-json',bytes};x.registry.sources[0].documents[0].sha256=sha256(bytes);
 delete r.source.anchor;Object.assign(r.source,{pdfPage:1,fileSha256:sha256(bytes),sectionSha256:sha256(page)});
 failsApproval(assess(x));
});
test('Registration refuses a second book reusing another book’s file ID',()=>{
 const x=inputs();const result=registerSource(x.registry,{...x.registry.sources[0],id:'second-book'});
 assert.equal(result.ok,false);
});
test('Changed mandatory dependencies cannot be silently classified as equivalent',()=>{
 const x=inputs();const first=assess(x);
 const cat=applyBatch(first,approve(first),emptyCatalog(),[],x.registry,{dryRun:false}).catalog;
 x.inventory=inventoryWithCatalog([{id:'second-book-rule',category:'feat',name:'Another Feat'}],cat);
 x.records[0].dependencies=['second-book-rule'];failsApproval(assess(x));
});
test('Reachable unknown edition, missing reference, invalid fingerprint and unknown effect fail closed',()=>{
 for(const change of [x=>x.registry.sources[0].edition='3.0',x=>x.records[0].dependencies=['missing'],x=>x.records[0].source.sectionSha256='a'.repeat(64),x=>x.records[0].mechanics.benefits[0].operation='eval',x=>x.documents['audit-file'].bytes=Buffer.from('changed')]){
  const x=inputs();change(x);failsApproval(assess(x));
 }
});
test('Replay preserves identity and rejected approval cannot commit',()=>{
 const x=inputs(),batch=assess(x),review=approve(batch),before=emptyCatalog();
 const committed=applyBatch(batch,review,before,[],x.registry,{dryRun:false}).catalog;
 assert.equal(applyBatch(batch,review,committed,[],x.registry).action,'NOOP');
 assert.equal(before.rules.length,0);assert.equal(committed.rules.length,1);
 assert.throws(()=>applyBatch(batch,{...review,decision:'REJECTED'},before,[],x.registry,{dryRun:false}));
});
function disposable(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-v21-audit-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(const name of ['scripts','src','rule-import','package.json'])fs.cpSync(path.join(root,name),path.join(dir,name),{recursive:true});
 fs.symlinkSync(path.join(root,'node_modules'),path.join(dir,'node_modules'),'dir');
 fs.mkdirSync(path.join(dir,'public'));
 for(const name of ['compendium.json','book-options.json'])fs.copyFileSync(path.join(root,'public',name),path.join(dir,'public',name));
 return {dir,run:(...args)=>spawnSync(process.execPath,args,{cwd:dir,encoding:'utf8'}),read:name=>fs.readFileSync(path.join(dir,name),'utf8')};
}
test('A staged CLI write cannot follow a directory link outside staging',t=>{
 const {dir,run}=disposable(t);fs.symlinkSync(path.join(dir,'public'),path.join(dir,'rule-import/staging/link'),'dir');
 const res=run('scripts/import-rules.mjs','stage','rule-import/pilot/manifest.json','rule-import/staging/link/canary.json');
 assert.ok(res.status!==0 && !fs.existsSync(path.join(dir,'public/canary.json')));
});
test('An unknown catalog version must fail preflight even with an empty matching projection',t=>{
 const {dir,run,read}=disposable(t);const p='rule-import/catalog.json',c=JSON.parse(read(p));c.schemaVersion=999;
 fs.writeFileSync(path.join(dir,p),JSON.stringify(c));assert.notEqual(run('scripts/import-rules.mjs','verify').status,0);
});
test('Interrupted second rename blocks preflight; snapshot recovery restores a consistent committed revision',t=>{
 const {dir,run,read}=disposable(t),catalog='rule-import/catalog.json',projection='src/rules-data/imported-rules.json';
 const original=[read(catalog),read(projection)];
 fs.writeFileSync(path.join(dir,'interrupt.cjs'),"const fs=require('node:fs');const mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('/rule-import/catalog.json'))process.exit(78);return mv(a,b)}");
 const r=run('--require','./interrupt.cjs','scripts/import-rules.mjs','rollback','1','fixture','simulate interrupted write');
 assert.equal(r.status,78);assert.equal(read(catalog),original[0]);assert.notEqual(read(projection),original[1]);
 assert.notEqual(run('scripts/import-rules.mjs','verify').status,0);
 assert.equal(run('scripts/import-rules.mjs','recover').status,0);
 assert.equal(run('scripts/import-rules.mjs','verify').status,0);
 assert.equal(JSON.parse(read(catalog)).revision,2);
 assert.equal(JSON.parse(read(projection)).revision,2);
 assert.equal(JSON.parse(read(catalog)).events.at(-1).kind,'ROLLBACK');
});
test('Two overlapping authorized CLI imports preserve both commits or reject one',t=>{
 const {dir,run,read}=disposable(t);
 const json=(p,v)=>fs.writeFileSync(path.join(dir,p),JSON.stringify(v));
 const registryPath='src/rules-data/sourcebook-registry.json',registry=JSON.parse(read(registryPath));
 for(const suffix of ['a','b']){
  const x=inputs(),book=x.registry.sources[0],r=x.records[0];
  book.id='audit-book-'+suffix;book.documents[0].id='audit-file-'+suffix;
  book.licensing={status:'proprietary',publication:'hold',note:'Synthetic private fixture'};
  const bytes=Buffer.from('<h2 id="alpha">Audit '+suffix+'</h2><p>A synthetic benefit.</p>');
  const file='rule-import/source-'+suffix+'.html';fs.writeFileSync(path.join(dir,file),bytes);
  book.documents[0].path=file;book.documents[0].sha256=sha256(bytes);
  registry.sources.push(book);
  r.name='Audit '+suffix;r.id='audit-'+suffix;
  Object.assign(r.source,{bookId:book.id,fileId:book.documents[0].id,section:r.name,fileSha256:sha256(bytes),sectionSha256:sha256(r.name+' A synthetic benefit.')});
  r.licensing={status:'proprietary',publication:'hold'};
  const prefix='rule-import/'+suffix;
  json(prefix+'-records.json',[r]);json(prefix+'-reviews.json',[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'QA',reviewedOn:'2026-11-01',note:'Synthetic'}]);
  json(prefix+'.json',{schemaVersion:1,records:prefix+'-records.json',reviews:prefix+'-reviews.json',documents:[{fileId:r.source.fileId,path:file,format:'html'}]});
 }
 json(registryPath,registry);
 const cli='scripts/import-rules.mjs',stage=s=>'rule-import/staging/'+s+'.json',approval=s=>'rule-import/staging/'+s+'-approval.json';
 for(const s of ['a','b']){
  assert.equal(run(cli,'stage','rule-import/'+s+'.json',stage(s)).status,0);
  assert.equal(run(cli,'approve',stage(s),approval(s),'QA','Synthetic').status,0);
 }
 const nestedArgs=JSON.stringify([cli,'import',stage('b'),approval('b')]);
 fs.writeFileSync(path.join(dir,'overlap.cjs'),"const fs=require('node:fs'),mv=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('/src/rules-data/imported-rules.json')){const res=require('node:child_process').spawnSync(process.execPath,"+nestedArgs+",{encoding:'utf8'});fs.writeFileSync('nested-status',String(res.status));}return mv(a,b)}");
 const first=run('--require','./overlap.cjs',cli,'import',stage('a'),approval('a'));
 const expected=[];
 if(first.status===0)expected.push('audit-a');
 if(fs.existsSync(path.join(dir,'nested-status'))&&read('nested-status')==='0')expected.push('audit-b');
 assert.ok(expected.length>0);assert.equal(run(cli,'verify').status,0);
 assert.deepEqual(JSON.parse(read('rule-import/catalog.json')).rules.map(r=>r.id).sort(),expected);
});
test('Related feats across two books resolve; changing them to a shared ID blocks approval',()=>{
 const x=inputs(),r=structuredClone(x.records[0]),book=structuredClone(x.registry.sources[0]);
 book.id='audit-supplement';book.documents[0].id='audit-second-file';
 const bytes=Buffer.from('<h2 id="beta">Audit Beta</h2><p>A synthetic benefit.</p>');
 book.documents[0].sha256=sha256(bytes);x.registry.sources.push(book);
 x.documents[book.documents[0].id]={format:'html',bytes};
 r.name='Audit Beta';r.id='audit-beta';r.source={bookId:book.id,fileId:book.documents[0].id,fileSha256:sha256(bytes),anchor:'beta',section:r.name,sectionSha256:sha256(r.name+' A synthetic benefit.')};
 r.prerequisites={op:'feat',ids:[x.records[0].id],name:x.records[0].name};
 x.records.unshift(r);const batch=assess(x);
 assert.equal(applyBatch(batch,approve(batch),emptyCatalog(),[],x.registry,{dryRun:false}).added.length,2);
 r.id=x.records[1].id;failsApproval(assess(x));
});
test('Build preflight must reject matching projection and catalog with no approval history',t=>{
 const {dir,run,read}=disposable(t);
 const catalog='rule-import/catalog.json',projection='src/rules-data/imported-rules.json';
 const r=structuredClone(template);r.id='audit-eventless';
 const c=emptyCatalog();c.rules=[{...r,importState:'IMPORTED',sourceStatus:'SOURCE_VERIFIED',engineStatus:'NOT_INTEGRATED',approval:{decision:'APPROVED'}}];
 // Use the real pilot book and unchanged evidence files; only the local database is forged.
 const registry=JSON.parse(read('src/rules-data/sourcebook-registry.json'));
 let projected;
 try{projected=productionProjection(c,registry);}catch{return;}
 fs.writeFileSync(path.join(dir,catalog),JSON.stringify(c));fs.writeFileSync(path.join(dir,projection),JSON.stringify(projected));
 assert.notEqual(run('scripts/import-rules.mjs','verify').status,0);
});

import './approval-authority.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runSubprocess,processFailure,importProcessWatchdog} from './subprocess.mjs';
import assert from 'node:assert/strict';
import {root,loadInputs} from '../../scripts/rule-import/io.mjs';
import {sha256,digest} from '../../scripts/rule-import/registry.mjs';
import {sourceFingerprint} from '../../scripts/rule-import/pipeline.mjs';

export function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-21a-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(const name of ['scripts','src','rule-import','package.json'])fs.cpSync(path.join(root,name),path.join(dir,name),{recursive:true});
 // A live descriptor's lock inode must never be replaced in a real store.
 fs.rmSync(path.join(dir,'rule-import/.transaction.lock'),{force:true});
 fs.symlinkSync(path.join(root,'node_modules'),path.join(dir,'node_modules'),'dir');
 fs.mkdirSync(path.join(dir,'public'));
 for(const name of ['compendium.json','book-options.json'])fs.copyFileSync(path.join(root,'public',name),path.join(dir,'public',name));
 const read=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
 const json=(p,v)=>fs.writeFileSync(path.join(dir,p),JSON.stringify(v));
 const run=(...args)=>runSubprocess(process.execPath,args,{cwd:dir,encoding:'utf8',...importProcessWatchdog});
 const cli=(...args)=>run('scripts/import-rules.mjs',...args);
 const stage=s=>'rule-import/staging/'+s+'.json',approval=s=>'rule-import/staging/'+s+'-approval.json';
 const pilot=loadInputs('rule-import/pilot/manifest.json'),registry=read('src/rules-data/sourcebook-registry.json');
 for(const suffix of ['a','b','c']){
  const r=structuredClone(pilot.records[0]),book=structuredClone(pilot.registry.sources.at(-1));
  book.id='fixture-book-'+suffix;book.documents=[{id:'fixture-file-'+suffix}];
  book.licensing={status:'proprietary',publication:'hold',note:'Synthetic fixture'};
  const bytes=Buffer.from('<h2 id="feat">Fixture '+suffix+'</h2><p>Synthetic benefit.</p>');
  const file='rule-import/source-'+suffix+'.html';fs.writeFileSync(path.join(dir,file),bytes);
  Object.assign(book.documents[0],{path:file,sha256:sha256(bytes)});registry.sources.push(book);
  r.id='fixture-'+suffix;r.name='Fixture '+suffix;
  r.source={bookId:book.id,fileId:book.documents[0].id,section:r.name,anchor:'feat',fileSha256:sha256(bytes),sectionSha256:sha256(r.name+' Synthetic benefit.')};
  r.sourceFacts={benefit:'Synthetic benefit.',special:null};r.licensing={status:'proprietary',publication:'hold'};
  json('rule-import/'+suffix+'-records.json',[r]);
  json('rule-import/'+suffix+'-reviews.json',[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-01',note:'Synthetic'}]);
  json('rule-import/'+suffix+'.json',{documents:[{fileId:r.source.fileId,path:file,format:'html'}],records:'rule-import/'+suffix+'-records.json',reviews:'rule-import/'+suffix+'-reviews.json'});
 }
 json('src/rules-data/sourcebook-registry.json',registry);
 function prepare(s){
  assertSuccess(cli('stage','rule-import/'+s+'.json',stage(s)));
  assertSuccess(cli('approve',stage(s),approval(s),'Fixture','Explicit review'));
 }
 for(const s of ['a','b','c'])prepare(s);
 const imp=s=>cli('import',stage(s),approval(s));
 function inject(source,args=['import',stage('a'),approval('a')]){
  fs.writeFileSync(path.join(dir,'inject.cjs'),source);
  return run('--require','./inject.cjs','scripts/import-rules.mjs',...args);
 }
 return {dir,read,json,run,cli,stage,approval,prepare,imp,inject};
}
export const assertSuccess=result=>assert.equal(result.status,0,processFailure(result));

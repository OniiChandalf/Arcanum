import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {STORE_KEY,STORE_BACKUP_KEY,STORE_VERSION,classifyStoredData,openStore,recoveryData,storeProblemMessage} from '../src/storage.js';

// SAVE-001: saved data this version cannot read must never be silently
// replaced by an empty store.

function memoryStorage(initial={},{failWrites=()=>false,failReads=false}={}){
 const map=new Map(Object.entries(initial)),writes=[];
 return {map,writes,
  getItem(k){if(failReads)throw Error('unavailable');return map.has(k)?map.get(k):null;},
  setItem(k,v){if(failWrites(k))throw Error('QuotaExceededError');writes.push(k);map.set(k,String(v));}};
}
const character={...R.defaultCharacter(),id:'kept-1',name:'Kept Fighter'};
const current=JSON.stringify({version:1,characters:[character],custom:[],rolls:[],favorites:[]});
const newer=JSON.stringify({version:2,characters:[character],custom:[],rolls:[],favorites:[],somethingNew:{a:1}});
const damaged=current.slice(0,current.length-20);

test('stored data is classified without guessing',()=>{
 assert.equal(STORE_VERSION,1);
 assert.equal(STORE_KEY,'arcanum35-v1','the key of existing saves is unchanged');
 assert.deepEqual(classifyStoredData(null),{status:'empty'});
 assert.deepEqual(classifyStoredData('null'),{status:'empty'});
 assert.equal(classifyStoredData(current).status,'ok');
 assert.equal(classifyStoredData(current).store.characters[0].name,'Kept Fighter');
 assert.deepEqual(classifyStoredData(damaged),{status:'unreadable',reason:'damaged'});
 assert.deepEqual(classifyStoredData('[]'),{status:'unreadable',reason:'damaged'});
 assert.deepEqual(classifyStoredData('42'),{status:'unreadable',reason:'damaged'});
 assert.deepEqual(classifyStoredData(newer),{status:'unreadable',reason:'newer',version:2});
 assert.deepEqual(classifyStoredData('{"characters":[]}'),{status:'unreadable',reason:'unknown-version'});
 assert.deepEqual(classifyStoredData('{"version":"1","characters":[]}'),{status:'unreadable',reason:'unknown-version'});
 assert.deepEqual(classifyStoredData('{"version":0,"characters":[]}'),{status:'unreadable',reason:'unknown-version'});
});

test('current and missing stores open as before and write nothing',()=>{
 const s=memoryStorage({[STORE_KEY]:current});
 const opened=openStore(s);
 assert.equal(opened.problem,null);
 assert.equal(opened.store.characters[0].id,'kept-1');
 assert.deepEqual(s.writes,[]);
 const empty=memoryStorage();
 const fresh=openStore(empty);
 assert.equal(fresh.problem,null);
 assert.deepEqual(fresh.store,{version:1,characters:[],custom:[],rolls:[],favorites:[]});
 assert.deepEqual(empty.writes,[]);
 const unavailable=openStore(memoryStorage({},{failReads:true}));
 assert.equal(unavailable.problem,null,'unavailable storage behaves as before');
 assert.equal(unavailable.store.characters.length,0);
});

test('damaged data is copied to a backup before the session may save',()=>{
 const s=memoryStorage({[STORE_KEY]:damaged});
 const opened=openStore(s);
 assert.equal(opened.problem.reason,'damaged');
 assert.equal(opened.problem.backupKey,STORE_BACKUP_KEY);
 assert.equal(opened.problem.saveBlocked,false);
 assert.equal(opened.problem.raw,damaged);
 assert.equal(s.map.get(STORE_BACKUP_KEY),damaged,'exact original text kept');
 assert.equal(s.map.get(STORE_KEY),damaged,'opening alone never touches the main key');
 assert.match(storeProblemMessage(opened.problem),/could not be read.*kept unchanged.*arcanum35-v1-unreadable-backup/);
 // Opening again (reload before any save) reuses the identical backup.
 const again=openStore(s);
 assert.equal(again.problem.backupKey,STORE_BACKUP_KEY);
 assert.deepEqual(s.writes,[STORE_BACKUP_KEY]);
});

test('an earlier, different backup is never overwritten',()=>{
 const s=memoryStorage({[STORE_KEY]:'{"characters":[1]}',[STORE_BACKUP_KEY]:'older backup'});
 const opened=openStore(s);
 assert.equal(opened.problem.reason,'unknown-version');
 assert.notEqual(opened.problem.backupKey,STORE_BACKUP_KEY);
 assert.ok(opened.problem.backupKey.startsWith(STORE_BACKUP_KEY+'-'));
 assert.equal(s.map.get(STORE_BACKUP_KEY),'older backup');
 assert.equal(s.map.get(opened.problem.backupKey),'{"characters":[1]}');
 assert.equal(opened.problem.saveBlocked,false);
});

test('a failed backup blocks saving so the original survives',()=>{
 const s=memoryStorage({[STORE_KEY]:damaged},{failWrites:k=>k!==STORE_KEY});
 const opened=openStore(s);
 assert.equal(opened.problem.backupKey,null);
 assert.equal(opened.problem.saveBlocked,true);
 assert.equal(s.map.get(STORE_KEY),damaged);
 assert.match(storeProblemMessage(opened.problem),/no backup copy could be written.*nothing is saved/);
});

test('data from a newer version is left alone and saving is blocked',()=>{
 const s=memoryStorage({[STORE_KEY]:newer});
 const opened=openStore(s);
 assert.deepEqual({reason:opened.problem.reason,version:opened.problem.version,saveBlocked:opened.problem.saveBlocked,backupKey:opened.problem.backupKey},{reason:'newer',version:2,saveBlocked:true,backupKey:null});
 assert.deepEqual(s.writes,[],'no backup and no write: the newer version still finds its data');
 assert.match(storeProblemMessage(opened.problem),/newer version of Arcanum \(data version 2\)/);
});

test('the recovery export contains the stored data, never a substituted empty store',()=>{
 assert.equal(recoveryData(memoryStorage({[STORE_KEY]:newer})).version,2);
 assert.equal(recoveryData(memoryStorage({[STORE_KEY]:newer})).characters[0].name,'Kept Fighter');
 assert.deepEqual(recoveryData(memoryStorage({[STORE_KEY]:damaged})),{unreadableText:damaged});
 assert.equal(recoveryData(memoryStorage({[STORE_KEY]:current})).characters[0].id,'kept-1');
 assert.deepEqual(recoveryData(memoryStorage()),{version:1,characters:[],custom:[],rolls:[],favorites:[]});
});

// The bundled app, through its normal start-up and save path.
const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const pause=()=>new Promise(r=>setTimeout(r,25));
async function until(fn,label){for(let i=0;i<200;i++){const v=fn();if(v)return v;await pause();}throw Error('Timed out: '+label);}
const norm=s=>s.replace(/\s+/g,' ').trim();
const button=(doc,label)=>[...doc.querySelectorAll('button')].find(b=>norm(b.textContent)===label||norm(b.textContent).startsWith(label+' '));

async function startApp(t,stored,{failBackupWrites=false}={}){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...a)=>errors.push(a.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 if(stored!==null)w.localStorage.setItem(STORE_KEY,stored);
 if(failBackupWrites){const original=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(k,v){if(String(k).startsWith(STORE_BACKUP_KEY))throw new w.DOMException('full','QuotaExceededError');return original.call(this,k,v);};}
 w.URL.createObjectURL=()=>'blob:test';w.URL.revokeObjectURL=()=>{};
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(bundle.outputFiles[0].text);
 return w;
}

test('app: data saved by a newer version survives a session that changes characters',async t=>{
 const w=await startApp(t,newer),doc=w.document;
 const notice=await until(()=>[...doc.querySelectorAll('[role="alert"]')].find(n=>n.textContent.includes('newer version of Arcanum')),'newer-version notice');
 assert.ok([...notice.querySelectorAll('button')].some(b=>norm(b.textContent).startsWith('Download saved data')));
 assert.ok(![...notice.querySelectorAll('button')].some(b=>norm(b.textContent)==='Dismiss'),'a blocking notice cannot be dismissed');
 await until(()=>button(doc,'Try example character'),'empty collection');
 button(doc,'Try example character').click();
 await until(()=>doc.body.textContent.includes('Eryndor'),'example character opened');
 await until(()=>doc.body.textContent.includes('Save unavailable'),'sheet says saving is unavailable');
 for(let i=0;i<4;i++)await pause();
 assert.equal(w.localStorage.getItem(STORE_KEY),newer,'the newer data is byte-for-byte unchanged');
});

test('app: damaged data is kept as a backup and the new session saves normally',async t=>{
 const w=await startApp(t,damaged),doc=w.document;
 const notice=await until(()=>[...doc.querySelectorAll('[role="alert"]')].find(n=>n.textContent.includes('could not be read')),'damaged-data notice');
 assert.ok(notice.textContent.includes(STORE_BACKUP_KEY));
 assert.equal(w.localStorage.getItem(STORE_BACKUP_KEY),damaged);
 await until(()=>button(doc,'Try example character'),'empty collection');
 button(doc,'Try example character').click();
 await until(()=>doc.body.textContent.includes('Saved on this device'),'sheet saves');
 await until(()=>JSON.parse(w.localStorage.getItem(STORE_KEY)||'null')?.characters?.some(c=>c.name==='Eryndor'),'new work is saved');
 assert.equal(w.localStorage.getItem(STORE_BACKUP_KEY),damaged,'backup still intact after saving');
});

test('app: if no backup can be written, the damaged original is not overwritten',async t=>{
 const w=await startApp(t,damaged,{failBackupWrites:true}),doc=w.document;
 await until(()=>[...doc.querySelectorAll('[role="alert"]')].find(n=>n.textContent.includes('no backup copy could be written')),'blocked notice');
 button(doc,'Try example character').click();
 await until(()=>doc.body.textContent.includes('Eryndor'),'example character opened');
 for(let i=0;i<4;i++)await pause();
 assert.equal(w.localStorage.getItem(STORE_KEY),damaged);
});

test('app: a current save opens without a notice and keeps saving as before',async t=>{
 const w=await startApp(t,current),doc=w.document;
 await until(()=>doc.body.textContent.includes('Kept Fighter'),'saved character listed');
 for(let i=0;i<4;i++)await pause();
 assert.equal(doc.querySelector('[role="alert"]'),null);
 const saved=JSON.parse(w.localStorage.getItem(STORE_KEY));
 assert.equal(saved.version,1);
 assert.equal(saved.characters[0].id,'kept-1');
 assert.equal(w.localStorage.getItem(STORE_BACKUP_KEY),null);
});

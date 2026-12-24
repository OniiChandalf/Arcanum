import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import hidden from '../src/rules-data/hidden-sourcebooks.json' with {type:'json'};
import bookOptions from '../public/book-options.json' with {type:'json'};
import bookClasses from '../src/book-classes.json' with {type:'json'};

// Owner decision of 24 Dec 2026: Savage Species is ignored. Its content stays
// in the catalog but is not offered; characters that already use it keep it.
const ss=bookOptions.filter(e=>e.bookId==='savage-species');

test('the hidden list names Savage Species with the decision',()=>{
 assert.equal(hidden.kind,'hidden-sourcebooks');
 assert.deepEqual(hidden.books.map(b=>b.bookId),['savage-species']);
 assert.ok(hidden.books.every(b=>/^\d{4}-\d{2}-\d{2}$/.test(b.decidedOn)&&b.reason.trim()));
 assert.ok(R.bookHidden('savage-species'));
 assert.equal(R.bookHidden('complete-arcane'),false);
});

test('hidden content is never offered, even when a stored list enables the book',()=>{
 assert.ok(ss.length>400,'Savage Species entries are still in the catalog');
 for(const e of ss){assert.equal(R.sourceAllowed(e,undefined),false,e.id);assert.equal(R.sourceAllowed(e,['savage-species']),false,e.id);}
 const other=bookOptions.find(e=>e.bookId==='complete-arcane');
 assert.equal(R.sourceAllowed(other,undefined),true);
 assert.equal(R.sourceAllowed(other,['complete-arcane']),true);
 assert.equal(R.sourceAllowed({id:'srd-thing'},[]),true,'SRD entries are unaffected');
 for(const kind of ['feat','spell','class','rules','monster'])assert.ok(!R.preferredOptions(bookOptions,kind,['savage-species']).some(e=>e.bookId==='savage-species'),kind);
 const ssClasses=Object.values(bookClasses).filter(c=>c.bookId==='savage-species');
 assert.equal(ssClasses.length,9);
 for(const c of ssClasses)assert.equal(R.sourceAllowed(c,undefined),false,c.id);
});

test('a saved character with a Savage Species class still resolves and calculates',()=>{
 assert.equal(R.getClass('sybil').name,'Sybil');
 assert.ok(R.allClasses()['sybil'],'class data is kept');
 const ch={...R.defaultCharacter(),name:'Old sybil',raceId:'human',baseAbilities:{str:10,dex:12,con:12,int:12,wis:14,cha:13},levels:[{classId:'wizard',hpRoll:4,intAtLevel:12,skills:{}},{classId:'sybil',hpRoll:3,intAtLevel:12,skills:{}}]};
 const d=R.derive(ch);
 assert.equal(d.level,2);
 assert.ok(d.hpMax>0);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const pause=()=>new Promise(r=>setTimeout(r,25));
async function until(fn,label){for(let i=0;i<200;i++){const v=fn();if(v)return v;await pause();}throw Error('Timed out: '+label);}
const norm=s=>s.replace(/\s+/g,' ').trim();
const button=(doc,label)=>[...doc.querySelectorAll('button')].find(b=>norm(b.textContent)===label||norm(b.textContent).startsWith(label+' '));

test('the app shows no Savage Species book or entry, and an existing sybil character still opens',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...a)=>errors.push(a.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch={...R.defaultCharacter(),id:'old-sybil',name:'Old sybil',raceId:'human',baseAbilities:{str:10,dex:12,con:12,int:12,wis:14,cha:13},levels:[{classId:'wizard',hpRoll:4,intAtLevel:12,skills:{}},{classId:'sybil',hpRoll:3,intAtLevel:12,skills:{}}],hp:7};
 // A stored list that still enables Savage Species must not bring it back.
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[],enabledBooks:['savage-species','complete-arcane']}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(bundle.outputFiles[0].text);
 const doc=w.document;
 await until(()=>button(doc,'Open character sheet'),'character card');
 button(doc,'Open character sheet').click();
 await until(()=>doc.body.textContent.includes('Sybil'),'sheet shows the sybil level');
 const sourcebooks=await until(()=>[...doc.querySelectorAll('button')].find(b=>norm(b.textContent).startsWith('Sourcebooks')),'sourcebooks nav');
 sourcebooks.click();
 await until(()=>doc.querySelector('.book-grid'),'library');
 assert.ok(!doc.querySelector('.book-grid').textContent.includes('Savage Species'),'no library card');
 assert.ok(![...doc.querySelectorAll('[aria-label="Search in book"] option')].some(o=>o.textContent==='Savage Species'),'not searchable');
 const compendium=[...doc.querySelectorAll('button')].find(b=>norm(b.textContent)==='Compendium');
 compendium.click();
 const classes=await until(()=>[...doc.querySelectorAll('nav button')].find(b=>norm(b.textContent).startsWith('Classes')),'class tab');
 classes.click();
 const all=await until(()=>doc.querySelector('[aria-label="Filter by sourcebook"]'),'source filter');
 Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(all,'all');all.dispatchEvent(new w.Event('change',{bubbles:true}));
 await until(()=>all.value==='all','source filter set');
 assert.ok(![...all.options].some(o=>o.textContent==='Savage Species'),'not a compendium source');
 const search=doc.querySelector('[aria-label="Search compendium"]');
 for(const name of ['Slaad Brooder','Yuan-Ti Cultist']){
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(search,name);search.dispatchEvent(new w.Event('input',{bubbles:true}));
  await pause();await pause();
  assert.ok(![...doc.querySelectorAll('.rule-name')].some(el=>norm(el.textContent).startsWith(name)),name+' is not listed');
 }
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(search,'Wizard');search.dispatchEvent(new w.Event('input',{bubbles:true}));
 await until(()=>[...doc.querySelectorAll('.rule-name')].some(el=>norm(el.textContent).startsWith('Wizard')),'control: a visible class is listed');
});

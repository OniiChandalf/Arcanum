import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';

// Exercise the actual React application with the actual bundled rules and catalogs.
const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label||b.getAttribute('aria-label')===label);
function evoker(school,extra={}){
 const ch=R.defaultCharacter();
 return {...ch,id:'prh-fixture',name:'Prohibited test',raceId:'human',school,levels:Array.from({length:3},(_,i)=>({classId:'wizard',hpRoll:i?3:4,intAtLevel:16,skills:{}})),baseAbilities:{str:8,dex:12,con:12,int:16,wis:10,cha:10},hp:12,
  spells:[['spell-magic-missile',1],['spell-charm-person',1],['spell-ray-of-frost',0]].map(([id,level])=>({id,classId:'wizard',level,prepared:1,spent:0})),...extra};
}

async function app(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');
 button(w.document,'Open character sheet').click();
 const tab=()=>[...w.document.querySelectorAll('.sheet-tabs button')].find(b=>b.textContent.startsWith('Spells & powers'));
 await until(tab,'character sheet');
 tab().click();
 const stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0];
 return {w,document:w.document,stored};
}



const row=(document,name)=>[...document.querySelectorAll('.spell-row')].find(r=>r.querySelector('.rule-name')?.textContent===name);

test('known spells of a prohibited school are marked and cannot be prepared or cast; the library refuses them',async t=>{
 const {w,document}=await app(t,evoker('Evocation',{prohibitedSchools:['Enchantment','Necromancy']}));
 await until(()=>row(document,'Charm Person'),'charm person row');
 const charm=row(document,'Charm Person');
 assert.match(normalize(charm.textContent),/Prohibited school/);
 assert.equal([...charm.querySelectorAll('button')].find(b=>normalize(b.textContent).startsWith('Cast')).disabled,true);
 assert.equal(button(document,'Prepare Charm Person').disabled,true);
 assert.equal(button(document,'Metamagic Charm Person'),undefined);
 const missile=row(document,'Magic Missile');
 assert.doesNotMatch(normalize(missile.textContent),/Prohibited/);
 assert.equal([...missile.querySelectorAll('button')].find(b=>normalize(b.textContent).startsWith('Cast')).disabled,false);
 assert.equal(document.querySelector('.prohibited-notice'),null);
 button(document,'Browse spells').click();
 await until(()=>document.querySelector('.spell-list .spell-row button.compact'),'library');
 const search=document.querySelector('input[aria-label="Search spells"]');
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(search,'Hold Person');search.dispatchEvent(new w.Event('input',{bubbles:true}));
 const lib=name=>[...document.querySelectorAll('.spell-row')].find(r=>r.querySelector('.rule-name')?.textContent===name);
 await until(()=>lib('Hold Person'),'hold person in the library');
 const hold=[...lib('Hold Person').querySelectorAll('button')].pop();
 assert.equal(normalize(hold.textContent),'Prohibited');
 assert.equal(hold.disabled,true);
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(search,'Fireball');search.dispatchEvent(new w.Event('input',{bubbles:true}));
 await until(()=>lib('Fireball'),'fireball in the library');
 const fire=[...lib('Fireball').querySelectorAll('button')].pop();
 assert.match(normalize(fire.textContent),/Learn/);
 assert.equal(fire.disabled,false);
});

test('a specialist records the prohibited schools on Edit character',async t=>{
 const {w,document,stored}=await app(t,evoker('Divination'));
 await until(()=>document.querySelector('.prohibited-notice')&&row(document,'Charm Person'),'notice and spells');
 assert.match(normalize(document.querySelector('.prohibited-notice').textContent),/gives up one other school/);
 assert.doesNotMatch(normalize(row(document,'Charm Person').textContent),/Prohibited/,'nothing is refused until recorded (PRH-001)');
 button(document,'Edit').click();
 await until(()=>document.querySelector('fieldset.prohibited-schools'),'prohibited fieldset');
 const boxes=()=>[...document.querySelectorAll('fieldset.prohibited-schools label')];
 assert.ok(!boxes().some(l=>normalize(l.textContent)==='Divination'));
 boxes().find(l=>normalize(l.textContent)==='Enchantment').querySelector('input').click();
 await until(()=>boxes().find(l=>normalize(l.textContent)==='Necromancy').querySelector('input').disabled,'only one school for a diviner');
 button(document,'Save changes').click();
 await until(()=>stored().prohibitedSchools?.length===1,'stored');
 assert.deepEqual(stored().prohibitedSchools,['Enchantment']);
 await until(()=>!document.querySelector('.prohibited-notice')&&/Prohibited school/.test(normalize(row(document,'Charm Person')?.textContent||'')),'charm person now prohibited');
});

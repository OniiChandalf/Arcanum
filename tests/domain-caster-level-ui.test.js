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
function cleric(domains){
 const ch=R.defaultCharacter();
 return {...ch,id:'dcl-fixture',name:'Domain CL test',raceId:'human',alignment:'Lawful Good',levels:Array.from({length:5},(_,i)=>({classId:'cleric',hpRoll:i?5:8,intAtLevel:10,skills:{}})),baseAbilities:{str:10,dex:10,con:12,int:10,wis:16,cha:12},hp:30,
  clericDomains:domains,spells:[{id:'spell-protection-from-evil',classId:'cleric',level:1,prepared:1,spent:0},{id:'spell-shield-of-faith',classId:'cleric',level:1,prepared:1,spent:0}]};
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

test('a Good domain cleric casts good spells at +1 caster level on the spell row (PHB p. 187)',async t=>{
 const {document}=await app(t,cleric(['good','strength']));
 await until(()=>row(document,'Protection From Evil')&&row(document,'Shield of Faith'),'spell rows');
 const pfe=row(document,'Protection From Evil');
 assert.equal(normalize(pfe.querySelector('.spell-cl').textContent),'· CL 6');
 assert.match(pfe.querySelector('.spell-cl').title,/\+1 Good domain \(PHB 187\)/);
 assert.match(normalize(pfe.querySelector('.spell-duration').textContent),/6 min\./);
 const sof=row(document,'Shield of Faith');
 assert.equal(sof.querySelector('.spell-cl'),null);
 assert.match(normalize(sof.querySelector('.spell-duration').textContent),/5 min\./);
});

test('without the domain the spell keeps the class caster level',async t=>{
 const {document}=await app(t,cleric(['sun','strength']));
 await until(()=>row(document,'Protection From Evil'),'spell rows');
 assert.equal(row(document,'Protection From Evil').querySelector('.spell-cl'),null);
 assert.match(normalize(row(document,'Protection From Evil').querySelector('.spell-duration').textContent),/5 min\./);
});

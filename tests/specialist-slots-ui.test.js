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
function evoker(school){
 const ch=R.defaultCharacter();
 return {...ch,id:'spec-fixture',name:'Specialist test',raceId:'human',school,levels:Array.from({length:3},(_,i)=>({classId:'wizard',hpRoll:i?3:4,intAtLevel:16,skills:{}})),baseAbilities:{str:8,dex:12,con:12,int:16,wis:10,cha:10},hp:12,
  spells:[['spell-magic-missile',1],['spell-sleep',1],['spell-ray-of-frost',0],['spell-scorching-ray',2]].map(([id,level])=>({id,classId:'wizard',level,prepared:0,spent:0}))};
}
const panel=document=>document.querySelector('[aria-label="Specialist slots"]');
const select=(document,level)=>document.querySelector(`select[aria-label="Specialist spell, level ${level}"]`);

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



test('an evoker prepares and casts one evocation spell per level in the specialist slot',async t=>{
 const {w,document,stored}=await app(t,evoker('Evocation'));
 await until(()=>panel(document)&&select(document,2)?.options.length>1,'specialist panel with options');
 assert.deepEqual([...select(document,2).options].map(o=>o.textContent),['Choose a known evocation spell','Scorching Ray','Magic Missile (level 1)','Ray of Frost (level 0)']);
 assert.deepEqual([...select(document,0).options].map(o=>o.textContent),['Choose a known evocation spell','Ray of Frost']);
 const s=select(document,1);s.value='spell-magic-missile';s.dispatchEvent(new w.Event('change',{bubbles:true}));
 await until(()=>stored().specialistSlots?.['1'],'stored');
 button(document,'Cast specialist spell, level 1').click();
 await until(()=>stored().specialistSlots['1'].spent,'spent');
 button(document,'Refresh spells').click();
 await until(()=>stored().specialistSlots['1'].spent===false,'refreshed');
});

test('a wizard without a specialty has no specialist panel',async t=>{
 const {document}=await app(t,evoker(''));
 await until(()=>document.querySelector('.spell-header'),'spells tab');
 assert.equal(panel(document),null);
});

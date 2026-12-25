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
function paladin(){
 const ch=R.defaultCharacter();
 return {...ch,id:'resources-fixture',name:'Resource test',raceId:'human',levels:Array.from({length:7},(_,i)=>({classId:'paladin',hpRoll:i?6:10,intAtLevel:10,skills:{}})),baseAbilities:{str:14,dex:10,con:12,int:10,wis:12,cha:16},hp:40,
  trackers:[{id:'custom',name:'Potion of luck',max:2,used:1}],resourceUses:{'remove-disease':1},notes:'Preserve this character.'};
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
 await until(()=>button(w.document,'Inventory'),'character sheet');
 const stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0];
 return {w,document:w.document,stored};
}
const list=document=>document.querySelector('[aria-label="Class feature uses"]');
const rowOf=(document,name)=>[...list(document).children].find(r=>r.querySelector('strong').textContent.startsWith(name));

test('class feature uses are derived, spent, saved and restored by a full rest',async t=>{
 const ctx=await app(t,paladin()),{document,w}=ctx;
 button(document,'Combat').click();
 await until(()=>list(document),'class feature uses');
 assert.match(normalize(rowOf(document,'Smite evil').textContent),/2\/2 per day/);
 assert.match(normalize(rowOf(document,'Turn or rebuke undead').textContent),/6\/6 per day/);
 assert.match(normalize(rowOf(document,'Lay on hands').textContent),/21\/21 points per day/);
 assert.match(normalize(rowOf(document,'Remove disease').textContent),/0\/1 per week/);
 rowOf(document,'Smite evil').querySelector('.slot-dots button').click();
 await until(()=>normalize(rowOf(document,'Smite evil').textContent).includes('1/2 per day'),'smite spent');
 button(document,'Spend 1 Lay on hands').click();
 await until(()=>normalize(rowOf(document,'Lay on hands').textContent).includes('20/21'),'lay on hands spent');
 assert.deepEqual(ctx.stored().resourceUses,{'remove-disease':1,'smite-evil':1,'lay-on-hands':1});
 button(document,'Rest').click();
 await until(()=>button(document,'Apply rest'),'rest dialog');
 button(document,'Apply rest').click();
 await until(()=>normalize(rowOf(document,'Smite evil').textContent).includes('2/2 per day'),'restored');
 assert.deepEqual(ctx.stored().resourceUses,{'remove-disease':1},'weekly use kept');
 assert.equal(ctx.stored().trackers[0].used,0,'manual trackers still restored');
 button(document,'Reset Remove disease for a new week').click();
 await until(()=>ctx.stored().resourceUses===undefined,'weekly reset');
 assert.equal(ctx.stored().notes,'Preserve this character.');
});

test('negative levels are entered in the Conditions panel and lower hit points and saves',async t=>{
 const ctx=await app(t,paladin()),{document,w}=ctx;
 button(document,'Combat').click();
 const input=await until(()=>document.querySelector('input[aria-label="Negative levels"]'),'negative levels field');
 const hp=()=>normalize(document.querySelector('.hp-box').textContent);
 const before=hp();
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,'2');input.dispatchEvent(new w.Event('input',{bubbles:true}));
 await until(()=>ctx.stored().negativeLevels===2,'stored');
 await until(()=>normalize(document.querySelector('.negative-levels').textContent).includes('−10 maximum hit points'),'summary');
 assert.notEqual(hp(),before);
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,'0');input.dispatchEvent(new w.Event('input',{bubbles:true}));
 await until(()=>ctx.stored().negativeLevels===undefined,'cleared');
});

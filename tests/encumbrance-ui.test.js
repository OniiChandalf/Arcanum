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
function wizard(){
 const ch=R.defaultCharacter();
 return {...ch,id:'encumbrance-fixture',name:'Load test',raceId:'human',levels:[{classId:'wizard',hpRoll:4,intAtLevel:10,skills:{}}],baseAbilities:{str:10,dex:16,con:10,int:10,wis:10,cha:10},hp:4,gold:500,encumbrance:{mode:'apply'},notes:'Preserve this character.',
  inventory:[{instanceId:'pack',id:'custom-pack',name:'Field pack',kind:'gear',quantity:1,weight:28,equipped:false},{instanceId:'chest',id:'custom-chest',name:'Iron chest',kind:'gear',quantity:1,weight:30,equipped:false}]};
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
const speed=document=>normalize([...document.querySelectorAll('.defense-box')].find(b=>b.textContent.includes('SPEED')).textContent);
const panel=document=>document.querySelector('[aria-label="Carrying capacity"]');

test('inventory shows load, applies it to speed, and persists stored items and table settings',async t=>{
 const ctx=await app(t,wizard()),{document,w}=ctx;
 assert.match(speed(document),/20 ft\..*Medium load/,'58 lb. is a medium load for Strength 10');
 button(document,'Inventory').click();
 await until(()=>panel(document),'carrying capacity panel');
 assert.match(normalize(panel(document).textContent),/Medium load/);
 assert.match(normalize(panel(document).textContent),/Carried58 lb\..*Lightup to 33 lb\..*Mediumup to 66 lb\..*Heavy \(max\. load\)up to 100 lb\./);
 // Store the chest: 28 lb. is a light load.
 button(document,'Store Iron chest (not carried)').click();
 await until(()=>normalize(panel(document).textContent).includes('Light load'),'light after storing');
 assert.equal(ctx.stored().inventory.find(i=>i.instanceId==='chest').carried,false);
 assert.match(normalize(panel(document).textContent),/1 stored item \(30 lb\.\) not carried/);
 assert.match(speed(document),/30 ft\./);
 // Counting 500 gp adds 10 lb.: medium again.
 const coins=[...panel(document).querySelectorAll('input[type=checkbox]')][0];coins.click();
 await until(()=>normalize(panel(document).textContent).includes('Medium load'),'medium with coins');
 assert.deepEqual(ctx.stored().encumbrance,{mode:'apply',countCoins:true});
 assert.match(normalize(panel(document).textContent),/Items 28 lb\. \+ coins 10 lb\./);
 // Track only: the load is shown but statistics are unchanged.
 const select=panel(document).querySelector('select');
 Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,'track');select.dispatchEvent(new w.Event('change',{bubbles:true}));
 await until(()=>normalize(panel(document).textContent).includes('Track only:'),'track notice');
 assert.deepEqual(ctx.stored().encumbrance,{countCoins:true});
 assert.match(speed(document),/30 ft\./);
 assert.doesNotMatch(speed(document),/load/);
 assert.equal(ctx.stored().notes,'Preserve this character.');
});

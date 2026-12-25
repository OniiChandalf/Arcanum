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
 return {...ch,id:'domain-fixture',name:'Domain test',raceId:'human',levels:Array.from({length:3},(_,i)=>({classId:'cleric',hpRoll:i?5:8,intAtLevel:10,skills:{}})),baseAbilities:{str:10,dex:10,con:12,int:10,wis:14,cha:12},hp:20,
  clericDomains:domains,spells:[{id:'spell-bless',classId:'cleric',level:1,prepared:1,spent:0}]};
}
const panel=document=>document.querySelector('[aria-label="Domain spell slots"]');
const select=(document,level)=>document.querySelector(`select[aria-label="Domain spell, level ${level}"]`);
async function choose(w,level,text){
 const s=select(w.document,level),o=[...s.options].find(o=>o.textContent===text);
 assert.ok(o,'option '+text);
 s.value=o.value;s.dispatchEvent(new w.Event('change',{bubbles:true}));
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

test('a cleric prepares and casts one domain spell per level and refreshing restores the slot',async t=>{
 const {w,document,stored}=await app(t,cleric(['good','healing']));
 await until(()=>panel(document),'domain slot panel');
 // Wisdom 14: 1st- and 2nd-level slots, each with a domain slot.
 assert.ok(select(document,1)&&select(document,2));
 assert.equal(select(document,3),null);
 assert.deepEqual([...select(document,2).options].map(o=>o.textContent),['Choose a domain spell','Aid (Good)','Cure Moderate Wounds (Healing)','Protection from Evil (Good, level 1)','Cure Light Wounds (Healing, level 1)']);
 assert.ok(button(document,'Cast domain spell, level 1').disabled,'nothing prepared yet');
 await choose(w,1,'Cure Light Wounds (Healing)');
 await until(()=>stored().domainSlots?.['1'],'level 1 stored');
 await choose(w,2,'Protection from Evil (Good, level 1)');
 await until(()=>stored().domainSlots?.['2'],'level 2 stored');
 assert.deepEqual(stored().domainSlots,{'1':{spellId:'spell-cure-light-wounds',domainId:'healing',spent:false},'2':{spellId:'spell-protection-from-evil',domainId:'good',spent:false}});
 // The lower-level spell keeps its own level for the DC: 10 + 1 + Wis 2.
 const row2=select(document,2).closest('.domain-slot');
 await until(()=>normalize(row2.textContent).includes('(Healing, level 1)Protection From Evil · Abjuration [Good] · DC 13'),'domain spell details once the compendium has loaded');
 button(document,'Cast domain spell, level 1').click();
 await until(()=>stored().domainSlots['1'].spent,'level 1 spent');
 await until(()=>normalize(button(document,'Cast domain spell, level 1').textContent)==='Used','used label');
 assert.equal(stored().spells[0].spent,0,'the regular prepared spell is untouched');
 button(document,'Refresh spells').click();
 await until(()=>stored().domainSlots['1'].spent===false,'refreshed');
 assert.equal(stored().domainSlots['2'].spellId,'spell-protection-from-evil','refreshing keeps the preparation');
 // A full rest with spell preparation also makes the domain slots castable again.
 button(document,'Cast domain spell, level 2').click();
 await until(()=>stored().domainSlots['2'].spent,'level 2 spent');
 button(document,'Rest').click();
 await until(()=>button(document,'Apply rest'),'rest dialog');
 button(document,'Apply rest').click();
 await until(()=>stored().domainSlots['2'].spent===false,'rest restores the domain slot');
});

test('a cleric without recorded domains is told where to record them',async t=>{
 const {document}=await app(t,cleric([]));
 await until(()=>panel(document),'domain slot panel');
 assert.match(normalize(panel(document).textContent),/Record the cleric's two domains in the character editor/);
 assert.equal(select(document,1),null);
});

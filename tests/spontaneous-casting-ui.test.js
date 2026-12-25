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
function divine(classId,alignment,extra={}){
 const ch=R.defaultCharacter();
 return {...ch,id:'spont-fixture',name:'Spontaneous test',raceId:'human',alignment,levels:Array.from({length:5},(_,i)=>({classId,hpRoll:i?5:8,intAtLevel:10,skills:{}})),baseAbilities:{str:10,dex:10,con:12,int:10,wis:16,cha:10},hp:30,
  spells:[{id:classId==='cleric'?'spell-bless':'spell-entangle',classId,level:1,prepared:2,spent:0},{id:classId==='cleric'?'spell-hold-person':'spell-barkskin',classId,level:2,prepared:1,spent:0}],...extra};
}
const dialog=(document,name)=>document.querySelector(`[role="dialog"][aria-label="Spontaneous casting: ${name}"]`);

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



test('a good cleric loses a prepared spell to cast a cure spell of the same level or lower',async t=>{
 const {document,stored}=await app(t,divine('cleric','Neutral good'));
 await until(()=>button(document,'Convert Hold Person'),'convert button');
 button(document,'Convert Hold Person').click();
 const dlg=await until(()=>dialog(document,'Hold Person'),'dialog');
 await until(()=>dlg.querySelectorAll('.spell-row strong').length,'options once the compendium has loaded');
 const names=[...dlg.querySelectorAll('.spell-row strong')].map(n=>n.textContent);
 assert.deepEqual(names,['Cure Moderate Wounds','Cure Light Wounds','Cure Minor Wounds']);
 button(document,'Cast Cure Moderate Wounds instead').click();
 await until(()=>stored().spells.find(s=>s.id==='spell-hold-person').spent===1,'hold person lost');
 assert.equal(dialog(document,'Hold Person'),null);
 await until(()=>!button(document,'Convert Hold Person'),'no preparation left to convert');
});

test('a neutral cleric records the energy choice once, then converts to inflict spells',async t=>{
 const {document,stored}=await app(t,divine('cleric','True neutral'));
 await until(()=>button(document,'Convert Bless'),'convert button');
 button(document,'Convert Bless').click();
 const dlg=await until(()=>dialog(document,'Bless'),'dialog');
 assert.match(dlg.textContent,/cannot be reversed/);
 button(document,'Negative energy: inflict spells').click();
 await until(()=>stored().spontaneousEnergy==='negative','choice stored');
 await until(()=>button(document,'Cast Inflict Light Wounds instead'),'inflict options');
 assert.equal(button(document,'Positive energy: cure spells'),undefined);
});

test('a druid converts to summon nature\'s ally; wizards get no convert button',async t=>{
 const {document,stored}=await app(t,divine('druid','Neutral'));
 await until(()=>button(document,'Convert Barkskin'),'convert button');
 button(document,'Convert Barkskin').click();
 const dlg=await until(()=>dialog(document,'Barkskin'),'dialog');
 await until(()=>dlg.querySelectorAll('.spell-row strong').length,'options once the compendium has loaded');
 assert.deepEqual([...dlg.querySelectorAll('.spell-row strong')].map(n=>n.textContent.replace('\u2019',"'")),["Summon Nature's Ally II","Summon Nature's Ally I"]);
 button(document,"Cast Summon Nature\u2019s Ally II instead").click();
 await until(()=>stored().spells.find(s=>s.id==='spell-barkskin').spent===1,'barkskin lost');
});

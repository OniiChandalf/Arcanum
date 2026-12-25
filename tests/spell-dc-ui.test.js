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
function wizard(raceId){
 const ch=R.defaultCharacter();
 return {...ch,id:'dc-fixture',name:'DC test',raceId,levels:Array.from({length:3},(_,i)=>({classId:'wizard',hpRoll:i?3:4,intAtLevel:16,skills:{}})),baseAbilities:{str:8,dex:12,con:12,int:16,wis:10,cha:10},hp:12,
  feats:[{id:'feat-spell-focus',name:'Spell Focus',choice:'Illusion',bonusFrom:'general'}],
  spells:['spell-color-spray','spell-sleep','spell-magic-missile'].map(id=>({id,classId:'wizard',level:1,prepared:1,spent:0}))};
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
 return {w,document:w.document};
}
const dcOf=(document,name)=>{const row=[...document.querySelectorAll('.spell-row.known')].find(r=>r.querySelector('.rule-name')?.textContent===name);return row?.querySelector('.spell-dc');};

test('each spell row shows its own save DC with school feats and the gnome illusion trait',async t=>{
 const {document}=await app(t,wizard('gnome'));
 await until(()=>dcOf(document,'Color Spray'),'spell rows');
 // Int 16 (+3), 1st-level spells: base DC 14.
 assert.equal(normalize(dcOf(document,'Sleep').textContent),'DC 14');
 assert.equal(dcOf(document,'Magic Missile'),null,'Magic Missile allows no save');
 assert.match(normalize([...document.querySelectorAll('.spell-row.known')].find(r=>r.querySelector('.rule-name')?.textContent==='Magic Missile').textContent),/Evocation \[Force\] · No save/);
 const spray=dcOf(document,'Color Spray');
 assert.equal(normalize(spray.textContent),'DC 16 (incl. Spell Focus +1, Gnome illusion spells +1)');
 assert.equal(spray.getAttribute('title'),'10 Base (RC 113), +1 Spell level (RC 113), +3 Intelligence modifier (RC 113), +1 Spell Focus (Illusion) (PHB 100), +1 Gnome illusion spells (PHB 17) = DC 16');
});

test('a human wizard gets Spell Focus but not the gnome bonus',async t=>{
 const {document}=await app(t,wizard('human'));
 await until(()=>dcOf(document,'Color Spray'),'spell rows');
 assert.equal(normalize(dcOf(document,'Color Spray').textContent),'DC 15 (incl. Spell Focus +1)');
 assert.equal(normalize(dcOf(document,'Sleep').textContent),'DC 14');
 // Durations are worked out for caster level 3 (Sleep: 1 min./level; Color Spray: 1d4 rounds stays as written).
 const row=name=>[...document.querySelectorAll('.spell-row.known')].find(r=>r.querySelector('.rule-name')?.textContent===name);
 assert.equal(normalize(row('Sleep').querySelector('.spell-duration').textContent),'· 3 min.');
 assert.equal(row('Color Spray').querySelector('.spell-duration'),null);
});

test('caster level checks roll d20 + caster level, with Spell Penetration against spell resistance',async t=>{
 const ch=wizard('human');ch.feats=[...ch.feats,{id:'feat-spell-penetration',name:'Spell Penetration',bonusFrom:'general'}];
 const {w,document}=await app(t,ch);
 const general=await until(()=>button(document,'Roll caster level check'),'caster level check button');
 assert.equal(normalize(general.textContent),'CL check +3');
 const sr=button(document,'Roll caster level check against spell resistance');
 assert.equal(normalize(sr.textContent),'vs. SR +5');
 assert.equal(sr.getAttribute('title'),'+3 Caster level (RC 31), +2 Spell Penetration (PHB 100)');
 sr.click();
 const rolls=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).rolls||[];
 await until(()=>rolls().length===1,'roll saved');
 assert.equal(rolls()[0].label,'Wizard caster level check vs. spell resistance');
 assert.equal(rolls()[0].expression,'1d20+5');
 // Touch attacks for spells: wizard 3 has BAB +1, Str 8 (−1), Dex 12 (+1).
 assert.equal(normalize(button(document,'Roll melee touch attack').textContent),'Melee touch +0');
 const ranged=button(document,'Roll ranged touch attack');
 assert.equal(normalize(ranged.textContent),'Ranged touch +2');
 assert.equal(ranged.getAttribute('title'),'+1 Base attack bonus, +1 Dexterity');
 ranged.click();
 await until(()=>rolls().length===2,'touch attack roll saved');
 assert.equal(rolls()[0].label,'Ranged touch attack (spell)');
});

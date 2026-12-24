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
function fighter(){
 const ch=R.defaultCharacter(),item=(id,instanceId)=>({...R.equipCatalog.find(i=>i.id===id),instanceId,quantity:1,equipped:true});
 return {...ch,id:'combat-options-fixture',name:'Combat test',raceId:'human',levels:Array.from({length:6},(_,i)=>({classId:'fighter',hpRoll:i?6:10,intAtLevel:10,skills:{}})),baseAbilities:{str:16,dex:14,con:12,int:10,wis:10,cha:10},hp:50,
  feats:[{id:'feat-power-attack',name:'Power Attack',bonusFrom:'general'},{id:'feat-two-weapon-fighting',name:'Two-Weapon Fighting',bonusFrom:'general'}],
  inventory:[item('gear-longsword','sword'),item('gear-sword-short','short')],notes:'Preserve this character.'};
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
const ac=document=>Number(normalize([...document.querySelectorAll('.defense-box')].find(b=>b.textContent.includes('ARMOR CLASS')).querySelector('strong').textContent));
const row=(document,name)=>[...document.querySelectorAll('.attack-row')].find(r=>r.querySelector('strong').textContent.startsWith(name));
const rolls=(document,name)=>[...row(document,name).querySelectorAll('.roll-button')].map(b=>b.textContent);
const optionsPanel=document=>document.querySelector('[aria-label="Combat options"]');
function setValue(w,el,value){const proto=el.tagName==='SELECT'?w.HTMLSelectElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));}

test('combat options change AC and attack buttons and are saved on the character',async t=>{
 const ctx=await app(t,fighter()),{document,w}=ctx;
 const baseAC=ac(document);
 button(document,'Combat').click();
 await until(()=>optionsPanel(document),'combat options panel');
 // BAB +6, Str +3: longsword +9/+4.
 assert.deepEqual(rolls(document,'Longsword'),['+9','+4']);
 const checkbox=label=>[...optionsPanel(document).querySelectorAll('label')].find(l=>l.textContent.includes(label)).querySelector('input');
 checkbox('Fighting defensively').click();
 await until(()=>ac(document)===baseAC+2,'AC +2 when fighting defensively');
 assert.deepEqual(rolls(document,'Longsword'),['+5','+0']);
 assert.deepEqual(ctx.stored().combatOptions,{fightingDefensively:true});
 checkbox('Fighting defensively').click();
 await until(()=>ac(document)===baseAC,'AC restored');
 assert.equal(ctx.stored().combatOptions,undefined);
 // Two-weapon fighting with a light off-hand weapon and the feat: -2/-2.
 setValue(w,optionsPanel(document).querySelector('select[aria-label="Off-hand weapon"]'),'short');
 await until(()=>rolls(document,'Longsword')[0]==='+7','primary hand -2');
 assert.deepEqual(rolls(document,'Sword, short'),['+7']);
 assert.match(normalize(row(document,'Sword, short').textContent),/Off hand/);
 assert.match(normalize(optionsPanel(document).textContent),/Two-weapon fighting: primary hand -2, off hand \(Sword, short\) -2/);
 // Power Attack 3 with a one-handed longsword: -3 attack, +3 damage (1d8+3 becomes 1d8+6).
 setValue(w,optionsPanel(document).querySelector('input[aria-label="Power Attack"]'),'3');
 await until(()=>rolls(document,'Longsword')[0]==='+4','Power Attack applied');
 assert.match(normalize(row(document,'Longsword').querySelector('.damage-button').textContent),/1d8\+6/);
 assert.deepEqual(ctx.stored().combatOptions,{offHand:'short',powerAttack:3});
 button(document,'Clear all').click();
 await until(()=>rolls(document,'Longsword')[0]==='+9','cleared');
 assert.equal(ctx.stored().combatOptions,undefined);
 assert.equal(ctx.stored().notes,'Preserve this character.');
});

test('conditions restrict attacks, change AC and show included conditions',async t=>{
 const ctx=await app(t,fighter()),{document}=ctx;
 const baseAC=ac(document);
 button(document,'Combat').click();
 await until(()=>optionsPanel(document),'combat tab');
 button(document,'Unconscious').click();
 // Dex 14 (+2) becomes -5 while helpless.
 await until(()=>ac(document)===baseAC-7,'helpless AC');
 assert.ok([...row(document,'Longsword').querySelectorAll('.roll-button')].every(b=>b.disabled));
 assert.match(normalize(row(document,'Longsword').textContent),/Unconscious: no actions/);
 assert.match(normalize(document.querySelector('.condition-descriptions').textContent),/Helpless \(included\)/);
 assert.deepEqual(ctx.stored().conditions,['unconscious']);
 button(document,'Unconscious').click();
 await until(()=>ac(document)===baseAC,'condition removed');
 button(document,'Staggered').click();
 await until(()=>rolls(document,'Longsword').length===1,'single attack while staggered');
 assert.deepEqual(rolls(document,'Longsword'),['+9']);
 assert.equal(ac(document),baseAC);
});

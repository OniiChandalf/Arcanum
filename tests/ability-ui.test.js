import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';

// Exercise the actual React application with the actual bundled rules and catalogs.
// Browser layout and the password Worker are separate verification surfaces.
const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
function button(document,label){return [...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);}
function wizard(school){
 const ch=R.defaultCharacter();
 return {...ch,id:'prerequisite-fixture',name:'Prerequisite test',levels:[{classId:'wizard',hpRoll:4,intAtLevel:16,skills:{spellcraft:4}}],baseAbilities:{str:10,dex:10,con:10,int:16,wis:10,cha:10},hp:4,notes:'Preserve this character.',feats:[{id:'feat-spell-focus',name:'Spell Focus',choice:school,bonusFrom:'general'}]};
}
async function app(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const initial={version:1,characters:[ch],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');
 button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Features & feats'),'character sheet');button(w.document,'Features & feats').click();
 await until(()=>button(w.document,'Choose feat'),'features');
 const stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1'));
 return {w,document:w.document,stored,initial};
}
async function pick(ctx,name){
 button(ctx.document,'Choose feat').click();
 const input=await until(()=>ctx.document.querySelector('[aria-label="Search available feats"]'),'feat search');
 Object.getOwnPropertyDescriptor(ctx.w.HTMLInputElement.prototype,'value').set.call(input,name);input.dispatchEvent(new ctx.w.Event('input',{bubbles:true}));
 const option=await until(()=>[...ctx.document.querySelectorAll('.feat-picker-list button')].find(b=>b.querySelector('strong')?.textContent===name),'loaded feat '+name);option.click();
 return until(()=>button(ctx.document,'Add '+name),'selection details');
}

import {modifierInputErrors} from '../src/engine/modifier-input.js';
async function combat(t,ch=wizard('Conjuration')){const ctx=await app(t,ch);button(ctx.document,'Combat').click();await until(()=>button(ctx.document,'Add effect'),'combat');return ctx;}
async function change(ctx,label,value){const el=await until(()=>ctx.document.querySelector('[aria-label="'+label+'"]'),label);const proto=el.tagName==='SELECT'?ctx.w.HTMLSelectElement.prototype:ctx.w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new ctx.w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await pause();}
async function save(ctx){const b=button(ctx.document,'Save effect');assert.equal(b.disabled,false);b.click();await until(()=>!ctx.document.querySelector('[aria-label="Effect name"]'),'saved');}
test('temporary Dexterity reaches displayed AC Reflex ranged rolls; disable and reload restores base',async t=>{
 const c=wizard('Conjuration');c.inventory=[{...R.equipCatalog.find(w=>w.name==='Crossbow, light'),instanceId:'bow',quantity:1,equipped:true}];c.effects=[{id:'grace',name:'Grace',bonuses:[{stat:'dex',type:'enhancement',value:4}]}];const ctx=await combat(t,c);
 assert.match(ctx.document.querySelectorAll('.ability-box')[1].textContent,/14/);assert.match(ctx.document.querySelectorAll('.save-row')[1].textContent,/\+2/);assert.equal(ctx.document.querySelector('.attack-buttons button').textContent,'+2');
 ctx.document.querySelectorAll('.save-row')[1].click();await until(()=>ctx.stored().rolls.length===1,'Reflex roll');let r=ctx.stored().rolls[0];assert.equal(r.savingThrow.abilityModifier,2);assert.equal(r.abilitySnapshot.scores.dex,14);assert.equal(r.total,r.savingThrow.d20+2);
 ctx.document.querySelector('.attack-buttons button').click();await until(()=>ctx.stored().rolls.length===2,'ranged roll');r=ctx.stored().rolls[0];assert.equal(r.attackRoll.ability,2);assert.equal(r.total,r.attackRoll.d20+2);
 ctx.document.querySelector('[aria-label="Toggle Grace"]').click();await until(()=>ctx.stored().characters[0].effects[0].active===false,'disable');assert.equal(ctx.document.querySelector('.attack-buttons button').textContent,'+0');assert.ok(ctx.document.querySelectorAll('.save-row')[1]);assert.deepEqual(ctx.stored().characters[0].baseAbilities,c.baseAbilities);
 const reloaded=await combat(t,ctx.stored().characters[0]);assert.ok(reloaded.document.querySelectorAll('.save-row')[1]);assert.match(reloaded.document.querySelector('.ability-inspector').textContent,/Inactive source/);assert.equal(reloaded.stored().characters[0].effects[0].active,false);
 reloaded.document.querySelector('[aria-label="Edit effect Grace"]').click();await until(()=>reloaded.document.querySelector('[aria-label="Enable ability modifier 1"]'),'ability editor');assert.ok(reloaded.document.querySelector('[aria-label="Source identity 1"]'));button(reloaded.document,'Cancel').click();
});
test('ability zero is reported and automatic character rolls stop; manual dice and restoration remain available',async t=>{
 const c=wizard('Conjuration');c.abilityLosses=[{id:'loss',ability:'con',kind:'damage',amount:10,source:'Test loss'}];const ctx=await combat(t,c);assert.match(ctx.document.querySelector('.ability-inspector').textContent,/Constitution 0: Dead/);ctx.document.querySelectorAll('.save-row')[0].click();await pause();assert.equal(ctx.stored().rolls.length,0);ctx.document.querySelector('[aria-label="Open dice roller"]').click();await until(()=>button(ctx.document,'Roll'),'manual roller');button(ctx.document,'Roll').click();await until(()=>ctx.stored().rolls.length===1,'manual roll');ctx.document.querySelector('[aria-label="Restore loss 1"]').click();await until(()=>ctx.stored().characters[0].abilityLosses.length===0,'restored');ctx.document.querySelectorAll('.save-row')[0].click();await until(()=>ctx.stored().rolls.length===2,'restored roll');
});
test('Constitution effect toggles adjust current and maximum HP reversibly, preserving base Constitution',async t=>{
 const c=wizard('Conjuration');c.effects=[{id:'endurance',name:'Endurance',active:false,bonuses:[{stat:'con',type:'enhancement',value:4}]}];const ctx=await combat(t,c);ctx.document.querySelector('[aria-label="Toggle Endurance"]').click();await until(()=>ctx.stored().characters[0].hp===6,'CON HP increase');ctx.document.querySelector('[aria-label="Toggle Endurance"]').click();await until(()=>ctx.stored().characters[0].hp===4,'CON HP restoration');assert.equal(ctx.stored().characters[0].baseAbilities.con,10);
});

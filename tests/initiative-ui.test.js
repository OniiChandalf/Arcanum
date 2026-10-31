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
test('initiative modifier editing, conditional preview, actual roll, deactivation and reload share one trace',async t=>{
 const c=wizard('Conjuration');c.feats.push({id:'feat-improved-initiative',name:'Improved Initiative'});const ctx=await combat(t,c);
 button(ctx.document,'Add effect').click();await change(ctx,'Effect name','Initiative ward');await change(ctx,'Affected statistic','initiative');await change(ctx,'Bonus type','luck');await change(ctx,'Effect modifier 1','3');await change(ctx,'Source label 1','Ward source');await change(ctx,'Source identity 1','ward');await change(ctx,'Required condition 1','prone');await save(ctx);
 assert.match(ctx.document.querySelector('.initiative-inspector summary').textContent,/\+4/);assert.match(ctx.document.querySelector('.initiative-inspector').textContent,/Condition not active/);button(ctx.document,'Prone').click();await pause();assert.match(ctx.document.querySelector('.initiative-inspector summary').textContent,/\+7/);button(ctx.document,'Roll initiative with this calculation').click();await until(()=>ctx.stored().rolls.length===1,'initiative roll');const r=ctx.stored().rolls[0];assert.equal(r.initiativeRoll.modifier,7);assert.equal(r.total,r.initiativeRoll.d20+7);assert.equal(r.initiativeRoll.dexterity,0);assert.ok(r.initiativeRoll.trace.modifiers.some(m=>m.applied&&m.source==='Ward source'));assert.match(ctx.document.querySelector('.save-roll-details').textContent,/effective Dexterity modifier/);
 ctx.document.querySelector('[aria-label="Toggle Initiative ward"]').click();await until(()=>ctx.stored().characters[0].effects[0].active===false,'deactivate');const loaded=await combat(t,ctx.stored().characters[0]);assert.match(loaded.document.querySelector('.initiative-inspector summary').textContent,/\+4/);assert.match(loaded.document.querySelector('.initiative-inspector').textContent,/Inactive source/);assert.equal(loaded.stored().characters[0].effects[0].bonuses[0].sourceId,'ward');assert.deepEqual(loaded.stored().characters[0].baseAbilities,c.baseAbilities);
});
test('effective Dexterity changes update hero initiative and rolls while declared feat duplicates suppress',async t=>{
 const c=wizard('Conjuration');c.feats.push({id:'feat-improved-initiative',name:'Improved Initiative'});c.effects=[{id:'feat-copy',name:'Declared feat copy',bonuses:[{stat:'initiative',type:'untyped',value:4,initiativeRuleId:'improved-initiative'}]},{id:'dex',name:'Dexterity effect',active:false,bonuses:[{stat:'dex',type:'enhancement',value:4}]}];const ctx=await combat(t,c);assert.match(ctx.document.querySelector('.initiative-inspector summary').textContent,/\+4/);assert.match(ctx.document.querySelector('.initiative-inspector').textContent,/Does not stack/);
 ctx.document.querySelector('[aria-label="Toggle Dexterity effect"]').click();await pause();assert.match(ctx.document.querySelector('.initiative-inspector summary').textContent,/\+6/);ctx.document.querySelector('.defense-box.rollable').click();await until(()=>ctx.stored().rolls.length===1,'increased initiative');assert.equal(ctx.stored().rolls[0].initiativeRoll.modifier,6);assert.equal(ctx.stored().rolls[0].initiativeRoll.dexterity,2);assert.equal(ctx.stored().rolls[0].abilitySnapshot.scores.dex,14);
 ctx.document.querySelector('[aria-label="Toggle Dexterity effect"]').click();await pause();ctx.document.querySelector('.defense-box.rollable').click();await until(()=>ctx.stored().rolls.length===2,'restored initiative');assert.equal(ctx.stored().rolls[0].initiativeRoll.modifier,4);const loaded=await combat(t,ctx.stored().characters[0]);assert.match(loaded.document.querySelector('.initiative-inspector summary').textContent,/\+4/);assert.equal(loaded.stored().characters[0].effects[1].active,false);
});

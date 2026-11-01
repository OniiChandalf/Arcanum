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
async function combat(t,ch=wizard('Conjuration')){const ctx=await app(t,ch);button(ctx.document,'Combat').click();await until(()=>button(ctx.document,'Add effect'),'combat');return ctx;}
async function change(ctx,label,value){const el=await until(()=>ctx.document.querySelector('[aria-label="'+label+'"]'),label);const proto=el.tagName==='SELECT'?ctx.w.HTMLSelectElement.prototype:ctx.w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new ctx.w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await pause();}
async function save(ctx){const b=button(ctx.document,'Save effect');assert.equal(b.disabled,false);b.click();await until(()=>!ctx.document.querySelector('[aria-label="Effect name"]'),'saved');}
async function skills(ctx){button(ctx.document,'Skills').click();await until(()=>ctx.document.querySelector('[aria-label="Inspect skill"]'),'skills');}
test('skill editor, condition activation, inspected roll, disable and reload share the exact modifier',async t=>{
 const ctx=await combat(t);button(ctx.document,'Add effect').click();await change(ctx,'Effect name','Balance ward');await change(ctx,'Affected statistic','skill:balance');await change(ctx,'Bonus type','luck');await change(ctx,'Effect modifier 1','3');await change(ctx,'Source label 1','Verified table ward');await change(ctx,'Source identity 1','ward');await change(ctx,'Required condition 1','prone');await save(ctx);
 await skills(ctx);assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Balance: \+0/);assert.match(ctx.document.querySelector('.skill-inspector').textContent,/Condition not active/);
 button(ctx.document,'Combat').click();await pause();button(ctx.document,'Prone').click();await skills(ctx);assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Balance: \+3/);button(ctx.document,'Roll inspected skill').click();await until(()=>ctx.stored().rolls.length===1,'skill roll');const r=ctx.stored().rolls[0];assert.equal(r.skillRoll.modifier,3);assert.equal(r.total,r.skillRoll.d20+3);assert.ok(r.skillRoll.trace.modifiers.some(m=>m.applied&&m.source==='Verified table ward'));assert.match(ctx.document.querySelector('.save-roll-details').textContent,/ranks 0/);
 button(ctx.document,'Combat').click();await pause();ctx.document.querySelector('[aria-label="Edit effect Balance ward"]').click();await change(ctx,'Effect modifier 1','5');await save(ctx);await skills(ctx);assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Balance: \+5/);
 button(ctx.document,'Combat').click();await pause();ctx.document.querySelector('[aria-label="Toggle Balance ward"]').click();await until(()=>ctx.stored().characters[0].effects[0].active===false,'disable');const loaded=await combat(t,ctx.stored().characters[0]);await skills(loaded);assert.match(loaded.document.querySelector('.skill-inspector h3').textContent,/Balance: \+0/);assert.match(loaded.document.querySelector('.skill-inspector').textContent,/Inactive source/);assert.equal(loaded.stored().characters[0].effects[0].bonuses[0].sourceId,'ward');
});
test('ordinary table rolls use effective Dexterity and preserve training and legacy state',async t=>{
 const c=wizard('Conjuration');c.effects=[{id:'dex',name:'Temporary Dexterity',active:false,bonuses:[{stat:'dex',value:4,type:'enhancement'}]}];c.levels[0].skills['open-lock']=1;const ctx=await combat(t,c);ctx.document.querySelector('[aria-label="Toggle Temporary Dexterity"]').click();await skills(ctx);assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Balance: \+2/);const balance=[...ctx.document.querySelectorAll('.skill-row')].find(el=>el.querySelector('.rule-name')?.textContent==='Balance');balance.querySelector('.roll-button').click();await until(()=>ctx.stored().rolls.length===1,'table roll');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,2);assert.equal(ctx.stored().rolls[0].abilitySnapshot.scores.dex,14);const disabled=[...ctx.document.querySelectorAll('.skill-row')].find(el=>el.querySelector('.rule-name')?.textContent==='Disable Device');assert.equal(disabled.querySelector('.roll-button').disabled,true);
 button(ctx.document,'Combat').click();await pause();ctx.document.querySelector('[aria-label="Toggle Temporary Dexterity"]').click();await skills(ctx);assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Balance: \+0/);const loaded=await combat(t,ctx.stored().characters[0]);await skills(loaded);assert.match(loaded.document.querySelector('.skill-inspector h3').textContent,/Balance: \+0/);assert.deepEqual(loaded.stored().characters[0].levels,c.levels);assert.deepEqual(loaded.stored().characters[0].baseAbilities,c.baseAbilities);
});
test('skill task context affects only explicit inspected rolls and resets after a roll',async t=>{
 const c=wizard('Conjuration');c.inventory=[{...R.equipCatalog.find(i=>i.id==='gear-chainmail'),quantity:1,instanceId:'armor',equipped:true}];const ctx=await combat(t,c);await skills(ctx);await change(ctx,'Inspect skill','ride');await change(ctx,'Skill task','fast-mount');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Ride: -5/);button(ctx.document,'Roll inspected skill').click();await until(()=>ctx.stored().rolls.length===1,'fast mount');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,-5);assert.equal(ctx.stored().rolls[0].skillRoll.context.task,'fast-mount');await until(()=>ctx.document.querySelector('[aria-label="Skill task"]').value==='ordinary','task reset');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/Ride: \+0/);const row=[...ctx.document.querySelectorAll('.skill-row')].find(el=>el.querySelector('.rule-name')?.textContent==='Ride');row.querySelector('.roll-button').click();await until(()=>ctx.stored().rolls.length===2,'ordinary ride');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,0);assert.equal(ctx.stored().rolls[0].skillRoll.context.task,'ordinary');
});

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
const recordedWizard=()=>R.distributeSkillPoints(wizard('Conjuration'));
test('unknown Intelligence is shown without altering ranks; existing Save/Cancel supplies an explicit correction',async t=>{
 const c=recordedWizard();delete c.levels[0].intAtLevel;const ctx=await combat(t,c);await skills(ctx);assert.match(ctx.document.querySelector('.skill-history-review summary').textContent,/Missing historical information/);assert.match(ctx.document.querySelector('.skill-history-review').textContent,/INT unknown/);assert.deepEqual(ctx.stored().characters[0].levels,c.levels);
 button(ctx.document,'Edit recorded history').click();await change(ctx,'Permanent INT at level 1','16');button(ctx.document,'Cancel').click();await pause();assert.equal(ctx.stored().characters[0].levels[0].intAtLevel,undefined);assert.match(ctx.document.querySelector('.skill-history-review summary').textContent,/Missing/);
 button(ctx.document,'Edit recorded history').click();await change(ctx,'Permanent INT at level 1','16');button(ctx.document,'Save changes').click();await until(()=>ctx.stored().characters[0].levels[0].intAtLevel===16,'explicit snapshot saved');assert.match(ctx.document.querySelector('.skill-history-review summary').textContent,/Verified recorded history/);assert.deepEqual(ctx.stored().characters[0].levels[0].skills,c.levels[0].skills);assert.deepEqual(R.derive(ctx.stored().characters[0]).skills,R.derive(c).skills);const loaded=await combat(t,ctx.stored().characters[0]);await skills(loaded);assert.match(loaded.document.querySelector('.skill-history-review summary').textContent,/Verified recorded history/);
});
test('conflicting old allocations remain visible and ordinary skill rolls still work',async t=>{
 const c=wizard('Conjuration');c.baseAbilities={str:10,dex:10,con:10,int:10,wis:10,cha:10};c.levels=[{classId:'fighter',hpRoll:10,intAtLevel:10,skills:{hide:3}},{classId:'rogue',hpRoll:4,intAtLevel:10,skills:{}}];const ctx=await combat(t,c);await skills(ctx);assert.match(ctx.document.querySelector('.skill-history-review summary').textContent,/Conflicting historical information/);const row=[...ctx.document.querySelectorAll('.skill-row')].find(el=>el.querySelector('.rule-name')?.textContent==='Hide');assert.equal(row.querySelector('.roll-button').disabled,false);row.querySelector('.roll-button').click();await until(()=>ctx.stored().rolls.length===1,'legacy skill roll');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,3);assert.deepEqual(ctx.stored().characters[0].levels,c.levels);
});
test('supplied DM declaration survives reload without bypassing old review and permits a legal new level',async t=>{
 let c=recordedWizard();delete c.levels[0].intAtLevel;c=R.confirmDMSkillHistory(c,{by:'Campaign DM (supplied)',note:'Reviewed current totals; original Intelligence record is missing.'});const ctx=await combat(t,c);await skills(ctx);assert.match(ctx.document.querySelector('.skill-history-review summary').textContent,/DM-confirmed history/);assert.match(ctx.document.querySelector('.skill-history-review').textContent,/Underlying rules status: missing/);button(ctx.document,'Allocate ranks').click();await pause();assert.equal(ctx.document.querySelector('[aria-label="Add rank Spellcraft"]').disabled,true);assert.match(ctx.document.querySelector('[aria-label="Add rank Spellcraft"]').title,/Historical data requires review/);button(ctx.document,'Done').click();await pause();const loaded=await combat(t,ctx.stored().characters[0]);await skills(loaded);assert.match(loaded.document.querySelector('.skill-history-review summary').textContent,/DM-confirmed history/);
 button(loaded.document,'Level up').click();await until(()=>button(loaded.document,'Continue'),'level up');button(loaded.document,'Continue').click();await until(()=>button(loaded.document,'Distribute this level'),'new level skills');button(loaded.document,'Distribute this level').click();await pause();button(loaded.document,'Continue').click();await until(()=>button(loaded.document,'Complete level up'),'new level review');assert.equal(button(loaded.document,'Complete level up').disabled,false);button(loaded.document,'Complete level up').click();await until(()=>loaded.stored().characters[0].levels.length===2,'new level saved');await skills(loaded);assert.match(loaded.document.querySelector('.skill-history-review summary').textContent,/Partially verified history/);assert.match(loaded.document.querySelector('.skill-history-review').textContent,/does not match this history/);assert.deepEqual(loaded.stored().characters[0].levels[0],c.levels[0]);
});

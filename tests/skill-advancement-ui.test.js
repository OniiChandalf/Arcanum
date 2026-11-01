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
async function levelUp(ctx,classId){button(ctx.document,'Level up').click();await until(()=>button(ctx.document,'Continue'),'level dialog');if(classId)await change(ctx,'Class',classId);button(ctx.document,'Continue').click();await until(()=>ctx.document.querySelector('[aria-label="Level-up permanent Intelligence"]'),'skill stage');}
async function finish(ctx){button(ctx.document,'Continue').click();await until(()=>button(ctx.document,'Complete level up'),'level review');assert.equal(button(ctx.document,'Complete level up').disabled,false);button(ctx.document,'Complete level up').click();await until(()=>!ctx.document.querySelector('[aria-label="Level-up permanent Intelligence"]')&&!button(ctx.document,'Complete level up'),'completed');}
test('level-up ignores temporary Intelligence, blocks unspent/capped purchases, saves exact level history',async t=>{
 const c=wizard('Conjuration');c.effects=[{id:'temp',name:'Temporary Intelligence',bonuses:[{stat:'int',type:'enhancement',value:4}]}];const ctx=await combat(t,c);await levelUp(ctx);assert.equal(ctx.document.querySelector('[aria-label="Level-up permanent Intelligence"]').value,'16');button(ctx.document,'Continue').click();await pause();assert.match(ctx.document.querySelector('[role="alert"]').textContent,/remaining 6 skill points/);await change(ctx,'Search skills to allocate','Spellcraft');ctx.document.querySelector('[aria-label="Add rank Spellcraft"]').click();await pause();const capped=ctx.document.querySelector('[aria-label="Add rank Spellcraft"]');assert.equal(capped.disabled,true);assert.match(capped.title,/would have 6 ranks; maximum 5/);await change(ctx,'Search skills to allocate','');button(ctx.document,'Distribute this level').click();await pause();await finish(ctx);await until(()=>ctx.stored().characters[0].levels.length===2,'saved level');const saved=ctx.stored().characters[0];assert.equal(saved.levels[1].intAtLevel,16);assert.equal(R.skillSpent(saved,1),6);assert.deepEqual(saved.levels[0],c.levels[0]);const loaded=await combat(t,saved);assert.deepEqual(loaded.stored().characters[0].levels,saved.levels);
});
test('multiclass advancement buys a former class skill at cross-class price while retaining its higher cap',async t=>{
 const c=wizard('Conjuration');c.levels=[{classId:'fighter',hpRoll:10,intAtLevel:10,skills:{climb:4}}];c.baseAbilities={str:10,dex:10,con:10,int:10,wis:10,cha:10};const ctx=await combat(t,c);await levelUp(ctx,'wizard');await change(ctx,'Search skills to allocate','Climb');const row=()=>[...ctx.document.querySelectorAll('.allocation-list>div')].find(el=>el.querySelector('strong')?.textContent==='Climb');assert.match(row().textContent,/Cross-class.*Max 5/);assert.match(row().textContent,/0.5 Climb rank.*2 points per rank/);ctx.document.querySelector('[aria-label="Add rank Climb"]').click();await pause();ctx.document.querySelector('[aria-label="Add rank Climb"]').click();await pause();assert.equal(ctx.document.querySelector('[aria-label="Add rank Climb"]').disabled,true);assert.match(ctx.document.querySelector('[aria-label="Add rank Climb"]').title,/maximum 5/);await change(ctx,'Search skills to allocate','Hide');ctx.document.querySelector('[aria-label="Add rank Hide"]').click();await pause();await finish(ctx);await until(()=>ctx.stored().characters[0].levels.length===2,'multiclass saved');const saved=ctx.stored().characters[0];assert.deepEqual(saved.levels.map(l=>l.classId),['fighter','wizard']);assert.equal(saved.levels[0].skills.climb,4);assert.equal(saved.levels[1].skills.climb,1);assert.equal(saved.levels[1].skills.hide,.5);assert.equal(R.skillSpent(saved,1),3);assert.equal(R.derive(saved).skills.climb.total,5);
});
test('backtracking a level-four Intelligence increase cannot complete an over-budget draft',async t=>{
 const c=wizard('Conjuration');c.baseAbilities.int=13;c.levels=Array.from({length:3},()=>({classId:'wizard',hpRoll:3,intAtLevel:13,skills:{}}));const ctx=await combat(t,c);button(ctx.document,'Level up').click();await change(ctx,'Ability increase: +1 to','int');button(ctx.document,'Continue').click();await until(()=>button(ctx.document,'Distribute this level'),'skills');button(ctx.document,'Distribute this level').click();await pause();assert.match(ctx.document.querySelector('.allocation-budget').textContent,/5 \/ 5 allocated/);button(ctx.document,'Back').click();await change(ctx,'Ability increase: +1 to','str');button(ctx.document,'Continue').click();await pause();assert.match(ctx.document.querySelector('.skill-advancement-report').textContent,/1 skill points over budget/);button(ctx.document,'Continue').click();await pause();assert.match(ctx.document.querySelector('[role="alert"]').textContent,/over budget/);assert.equal(ctx.stored().characters[0].levels.length,3);await change(ctx,'Search skills to allocate','Concentration');ctx.document.querySelector('[aria-label="Remove rank Concentration"]').click();await pause();await finish(ctx);await until(()=>ctx.stored().characters[0].levels.length===4,'corrected level');assert.equal(ctx.stored().characters[0].levels[3].intAtLevel,13);assert.equal(R.skillSpent(ctx.stored().characters[0],3),4);assert.equal(ctx.stored().characters[0].baseAbilities.int,13);
});
test('character creation cannot advance with unspent ranks and saves a validated first-level ledger',async t=>{
 const ctx=await combat(t);button(ctx.document,'Characters').click();await until(()=>button(ctx.document,'Create character'),'cards');button(ctx.document,'Create character').click();await change(ctx,'Character name','Validated creation');button(ctx.document,'Next: Race & classes').click();await pause();button(ctx.document,'Next: Abilities').click();await pause();button(ctx.document,'Next: Skills & feats').click();await until(()=>button(ctx.document,'Distribute all levels'),'creation skills');button(ctx.document,'Next: Equipment').click();await pause();assert.match(ctx.document.querySelector('.notice.warning').textContent,/remaining 16 skill points/);button(ctx.document,'Distribute all levels').click();await pause();button(ctx.document,'Next: Equipment').click();await pause();button(ctx.document,'Next: Review').click();await pause();const create=button(ctx.document.querySelector('.modal'),'Create character');assert.equal(create.disabled,false);create.click();await until(()=>ctx.stored().characters.length===2,'created');const c=ctx.stored().characters.find(c=>c.name==='Validated creation');assert.equal(R.skillSpent(c,0),16);assert.deepEqual(R.skillAdvancementProblems(c,[],{requireSpent:true}),[]);
});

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
function taskCharacter(){const c=wizard('Conjuration');c.levels=[{classId:'bard',hpRoll:6,intAtLevel:16,skills:{spellcraft:4,'decipher-script':4,'use-magic-device':1,bluff:4}},{classId:'bard',hpRoll:4,intAtLevel:16,skills:{spellcraft:1,'decipher-script':1,bluff:1}}];return c;}
test('scroll task previews and actual rolls share synergies, DC and notes; all transient inputs reset',async t=>{
 const c=taskCharacter(),ctx=await combat(t,c);await skills(ctx);await change(ctx,'Inspect skill','use-magic-device');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+1/);await change(ctx,'Skill task','scroll-check');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+5/);assert.match(ctx.document.querySelector('.skill-inspector').textContent,/decipher-script conditional synergy/);assert.match(ctx.document.querySelector('.skill-inspector').textContent,/spellcraft conditional synergy/);await change(ctx,'Skill DC','12');await change(ctx,'Skill environment note','Quiet room');await change(ctx,'Skill target note','Old scroll');button(ctx.document,'Roll inspected skill').click();await until(()=>ctx.stored().rolls.length===1,'scroll roll');const r=ctx.stored().rolls[0].skillRoll;assert.equal(r.modifier,5);assert.equal(r.total,r.d20+5);assert.equal(r.comparison.dc,12);assert.equal(r.comparison.meets,r.total>=12);assert.equal(r.context.environment.description,'Quiet room');assert.equal(r.context.target.description,'Old scroll');assert.equal(r.trace.modifiers.filter(m=>m.applied&&m.requiredSkill).length,2);assert.equal(ctx.document.querySelector('[aria-label="Skill task"]').value,'ordinary');assert.equal(ctx.document.querySelector('[aria-label="Skill DC"]').value,'');assert.equal(ctx.document.querySelector('[aria-label="Skill environment note"]').value,'');assert.equal(ctx.document.querySelector('[aria-label="Skill target note"]').value,'');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+1/);
 const row=[...ctx.document.querySelectorAll('.skill-row')].find(el=>el.querySelector('.rule-name')?.textContent==='Use Magic Device');row.querySelector('.roll-button').click();await until(()=>ctx.stored().rolls.length===2,'ordinary roll');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,1);assert.equal(ctx.stored().rolls[0].skillRoll.comparison.meets,null);const loaded=await combat(t,ctx.stored().characters[0]);await skills(loaded);await change(loaded,'Inspect skill','use-magic-device');assert.equal(loaded.document.querySelector('[aria-label="Skill task"]').value,'ordinary');assert.deepEqual(loaded.stored().characters[0].levels,c.levels);assert.equal(loaded.stored().characters[0].task,undefined);
});
test('observed Disguise task uses an explicit circumstance and reports unresolved opposition',async t=>{
 const ctx=await combat(t,taskCharacter());await skills(ctx);await change(ctx,'Inspect skill','disguise');await change(ctx,'Skill task','act-in-character');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+0/);assert.match(ctx.document.querySelector('.skill-inspector').textContent,/Requires knowing you are being observed/);assert.equal(ctx.document.querySelector('[aria-label="Skill DC"]'),null);ctx.document.querySelector('[aria-label="I know I am being observed"]').click();await pause();assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+2/);button(ctx.document,'Roll inspected skill').click();await until(()=>ctx.stored().rolls.length===1,'observed roll');const r=ctx.stored().rolls[0].skillRoll;assert.equal(r.modifier,2);assert.equal(r.context.circumstances.observed,true);assert.equal(r.comparison.kind,'opposed');assert.equal(r.comparison.meets,null);assert.match(ctx.document.querySelector('.save-roll-details').textContent,/Opposed check unresolved/);assert.equal(ctx.document.querySelector('[aria-label="Skill task"]').value,'ordinary');
});
test('task-specific effect editing persists without leaking into ordinary skills and invalid DC blocks rolls',async t=>{
 const ctx=await combat(t,taskCharacter());button(ctx.document,'Add effect').click();await change(ctx,'Effect name','Scroll ward');await change(ctx,'Affected statistic','skill:use-magic-device');await change(ctx,'Bonus type','luck');await change(ctx,'Effect modifier 1','3');await change(ctx,'Source label 1','Scroll practice');await change(ctx,'Skill task applicability 1','scroll-check');await save(ctx);await skills(ctx);await change(ctx,'Inspect skill','use-magic-device');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+1/);await change(ctx,'Skill task','scroll-check');assert.match(ctx.document.querySelector('.skill-inspector h3').textContent,/\+8/);await change(ctx,'Skill DC','1.5');assert.equal(button(ctx.document,'Roll inspected skill').disabled,true);assert.match(ctx.document.querySelector('.skill-inspector').textContent,/whole-number DC/);await change(ctx,'Skill DC','15');button(ctx.document,'Roll inspected skill').click();await until(()=>ctx.stored().rolls.length===1,'task ward roll');assert.equal(ctx.stored().rolls[0].skillRoll.modifier,8);const loaded=await combat(t,ctx.stored().characters[0]);assert.equal(loaded.stored().characters[0].effects[0].bonuses[0].skillTask,'scroll-check');await skills(loaded);await change(loaded,'Inspect skill','use-magic-device');assert.match(loaded.document.querySelector('.skill-inspector h3').textContent,/\+1/);await change(loaded,'Skill task','scroll-check');assert.match(loaded.document.querySelector('.skill-inspector h3').textContent,/\+8/);
});

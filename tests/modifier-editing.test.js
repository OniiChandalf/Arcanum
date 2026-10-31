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
test('AC editing adds source and condition, activates, toggles, reloads, edits and removes without losing other state',async t=>{
 const ctx=await combat(t);button(ctx.document,'Add effect').click();
 await change(ctx,'Effect name','Conditional ward');await change(ctx,'Bonus type','dodge');await change(ctx,'Effect modifier 1','3');await change(ctx,'Source label 1','Test source');await change(ctx,'Source identity 1','ward:one');await change(ctx,'Required condition 1','prone');await save(ctx);
 let ch=ctx.stored().characters[0];assert.equal(ch.effects[0].bonuses[0].sourceId,'ward:one');assert.equal(R.derive(ch).ac,10);assert.match(ctx.document.querySelector('.ac-inspector').textContent,/Condition not active: prone/);
 button(ctx.document,'Prone').click();await until(()=>ctx.stored().characters[0].conditions.includes('prone'),'condition');ch=ctx.stored().characters[0];assert.equal(R.derive(ch).ac,13);assert.equal(R.derive(ch).flat,10);
 ctx.document.querySelector('[aria-label="Toggle Conditional ward"]').click();await until(()=>ctx.stored().characters[0].effects[0].active===false,'toggle off');assert.equal(R.derive(ctx.stored().characters[0]).ac,10);assert.match(ctx.document.querySelector('.ac-inspector').textContent,/Inactive source/);
 const reloaded=await combat(t,ctx.stored().characters[0]);assert.equal(reloaded.stored().characters[0].effects[0].active,false);reloaded.document.querySelector('[aria-label="Toggle Conditional ward"]').click();await until(()=>reloaded.stored().characters[0].effects[0].active,'toggle on');
 reloaded.document.querySelector('[aria-label="Edit effect Conditional ward"]').click();await change(reloaded,'Bonus type','natural-enhancement');await change(reloaded,'Effect modifier 1','4');await save(reloaded);ch=reloaded.stored().characters[0];assert.equal(R.derive(ch).ac,14);assert.equal(R.derive(ch).touch,10);assert.equal(ch.notes,'Preserve this character.');
 reloaded.document.querySelector('[aria-label="Remove effect Conditional ward"]').click();await until(()=>reloaded.stored().characters[0].effects.length===0,'remove');assert.equal(R.derive(reloaded.stored().characters[0]).ac,10);
});
test('individual AC modifier disabling and invalid values block unsafe saves',async t=>{
 const ctx=await combat(t);button(ctx.document,'Add effect').click();await change(ctx,'Effect name','Ward');
 for(const value of ['', '1.5','41']){await change(ctx,'Effect modifier 1',value);assert.equal(button(ctx.document,'Save effect').disabled,true);}
 await change(ctx,'Effect modifier 1','2');ctx.document.querySelector('[aria-label="Enable AC modifier 1"]').click();await pause();await save(ctx);
 const ch=ctx.stored().characters[0];assert.equal(ch.effects[0].bonuses[0].active,false);assert.equal(R.derive(ch).ac,10);assert.match(ctx.document.querySelector('.ac-inspector').textContent,/Inactive source/);
});
test('explicit source identity suppresses renamed copies, while different sources stack and toggling restores suppressed effects',()=>{
 const ch=wizard('Conjuration');ch.effects=[{name:'One',bonuses:[{stat:'ac',type:'dodge',value:2,sourceId:' SAME '}]},{name:'Two',bonuses:[{stat:'ac',type:'dodge',value:3,sourceId:'same'}]}];assert.equal(R.derive(ch).ac,13);ch.effects[1].active=false;assert.equal(R.derive(ch).ac,12);ch.effects[1].active=true;ch.effects[1].bonuses[0].sourceId='other';assert.equal(R.derive(ch).ac,15);
});
test('modifier input validation rejects nonfinite, invalid types, sources and conditions',()=>{
 const valid={stat:'ac',type:'armor',value:2};assert.deepEqual(modifierInputErrors(valid),[]);
 for(const b of [{...valid,value:NaN},{...valid,value:Infinity},{...valid,type:'code'},{...valid,source:{}},{...valid,condition:'invented'},{...valid,active:'yes'}])assert.ok(modifierInputErrors(b).length);
});
test('character import preserves AC metadata and rejects malformed source fields',()=>{
 const ch=wizard('Conjuration');ch.effects=[{id:'ward',name:'Ward',active:true,bonuses:[{stat:'ac',type:'deflection',value:2,source:'Ring',sourceId:'ring:one',condition:'prone',active:false}]}];
 assert.deepEqual(R.validateImport(ch).effects,ch.effects);
 ch.effects[0].bonuses[0].sourceId={bad:'source'};assert.throws(()=>R.validateImport(ch),/Invalid character content/);
});

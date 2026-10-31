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
test('wrong-school prerequisite blocks selection, explains the source, and leaves saved data untouched until DM override',async t=>{
 const ch=wizard('Evocation'),ctx=await app(t,ch),add=await pick(ctx,'Augment Summoning');
 assert.equal(add.disabled,true);
 const report=ctx.document.querySelector('.prerequisite-inspector');
 assert.match(report.textContent,/requirements missing/);assert.match(report.textContent,/Conjuration/i);assert.match(report.textContent,/Evocation/);
 assert.equal(report.querySelector('a').getAttribute('href'),'/api/pdfs/player-s-handbook.pdf#page=89');
 assert.deepEqual(ctx.stored(),ctx.initial,'viewing a rule does not mutate the save');
 const override=[...ctx.document.querySelectorAll('label')].find(l=>l.textContent.includes('My DM allows this choice')).querySelector('input');override.click();
 await until(()=>!add.disabled,'DM override');add.click();
 await until(()=>ctx.stored().characters[0].feats.length===2,'persisted feat');
 const after=ctx.stored().characters[0];assert.deepEqual(after.feats[0],ch.feats[0]);assert.equal(after.feats[1].name,'Augment Summoning');
 const {feats:beforeFeats,updatedAt:beforeDate,...beforeRest}=ch,{feats:afterFeats,updatedAt:afterDate,...afterRest}=after;
 assert.deepEqual(afterRest,beforeRest,'other character state survives the addition');
 assert.deepEqual(R.derive(after),R.derive(ch),'this prerequisite-only change adds no automatic feat benefits');
 assert.equal(ctx.stored().version,1);
});
test('the correct school enables normal selection and persists across an application reload',async t=>{
 const ch=wizard('Conjuration'),ctx=await app(t,ch),add=await pick(ctx,'Augment Summoning');
 assert.equal(add.disabled,false);assert.match(ctx.document.querySelector('.prerequisite-inspector').textContent,/requirements met/);
 assert.equal([...ctx.document.querySelectorAll('label')].some(l=>l.textContent.includes('My DM allows this choice')),false);
 add.click();await until(()=>ctx.stored().characters[0].feats.length===2,'normal persisted feat');
 const after=ctx.stored().characters[0],reloaded=await app(t,after);assert.deepEqual(reloaded.stored().characters[0],after);
 assert.match(reloaded.document.querySelector('main').textContent,/Augment Summoning/);
});
test('unverified feats show a review notice and plural imported prerequisite metadata remains visible',async t=>{
 const ctx=await app(t,wizard('Conjuration'));await pick(ctx,'Alertness');
 assert.match(ctx.document.querySelector('.prerequisite-review').textContent,/no verified structured prerequisite check/);
 assert.equal(ctx.document.querySelector('.prerequisite-inspector'),null);
 button(ctx.document,'Back to feats').click();
 const input=await until(()=>ctx.document.querySelector('[aria-label="Search available feats"]'),'search after back');
 Object.getOwnPropertyDescriptor(ctx.w.HTMLInputElement.prototype,'value').set.call(input,'Cleave');input.dispatchEvent(new ctx.w.Event('input',{bubbles:true}));
 const cleave=await until(()=>[...ctx.document.querySelectorAll('.feat-picker-list button')].find(b=>b.querySelector('strong')?.textContent==='Cleave'),'Cleave option');cleave.click();
 await until(()=>button(ctx.document,'Add Cleave'),'Cleave details');
 const notice=[...ctx.document.querySelectorAll('.notice')].find(n=>n.textContent.startsWith('Prerequisites:'));
 assert.ok(notice);assert.match(notice.textContent,/Power Attack/i);assert.match(notice.textContent,/Str 13/i);
 assert.deepEqual(ctx.stored(),ctx.initial);
});

// Prestige class entry qualification, starting with the Duelist (DMG p. 185).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements,entryRuleForClass,evaluateClassEntry,needsEntryCheck} from '../src/engine/class-entry.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';

const DODGE={id:'player-s-handbook-feat-dodge',name:'Dodge',choice:'',bonusFrom:'general'};
const MOBILITY={id:'feat-mobility',name:'Mobility',choice:'',bonusFrom:'general'};
const FINESSE={id:'player-s-handbook-feat-weapon-finesse',name:'Weapon Finesse',choice:'',bonusFrom:'general'};
// Rogue 8: BAB +6, Tumble and Perform are class skills.
function rogue({levels=8,tumble=5,perform=3,feats=[DODGE,MOBILITY,FINESSE],dex=13}={}){
 const rows=Array.from({length:levels},(_,i)=>({classId:'rogue',hpRoll:6,intAtLevel:10,skills:i===0?{tumble:Math.min(4,tumble),perform:Math.min(4,perform)}:i===1?{tumble:Math.max(0,tumble-4),perform:Math.max(0,perform-4)}:{}}));
 return {...R.defaultCharacter(),name:'Duelist candidate',levels:rows,baseAbilities:{str:10,dex,con:10,int:10,wis:10,cha:10},feats};
}
const labels=report=>unmetRequirements(report.trace);

test('entry data is valid, quoted and marked as sourcebook- and errata-checked',()=>{
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 const duelist=classEntryRequirements.records.find(r=>r.classId==='duelist');
 assert.equal(duelist.verification.status,'VERIFIED');
 assert.equal(duelist.verification.errata,'CHECKED');
 assert.deepEqual(duelist.verification.errataSources,["Dungeon Master's Guide v.3.5 Errata 3/10/04, Version 032004 (Wizards of the Coast)"]);
 assert.deepEqual(duelist.sources.map(s=>[s.bookId,s.pdfPage]),[['dungeon-master-s-guide',185]]);
 assert.match(classEntryRequirements.timing.sources[0].quote,/before that first step/);
 const bad=[
  {...classEntryRequirements,records:[...classEntryRequirements.records,duelist]},
  {...classEntryRequirements,records:[{...duelist,sources:[]}]},
  {...classEntryRequirements,records:[{...duelist,requirements:{op:'alignment',value:'lawful'}}]},
  {...classEntryRequirements,records:[{...duelist,verification:{status:'APPROVED'}}]},
  {...classEntryRequirements,timing:{sources:[]}},
 ];
 for(const value of bad)assert.ok(validateClassEntryRequirements(value).length>0);
});

test('the shared prerequisite engine evaluates skill ranks, including half ranks',()=>{
 const node={op:'skill',skill:'tumble',name:'Tumble',minimum:5};
 assert.deepEqual(validateRequirement(node),[]);
 assert.ok(validateRequirement({...node,minimum:0}).length);
 assert.ok(validateRequirement({...node,skill:'Tumble!'}).length);
 assert.ok(validateRequirement({...node,extra:1}).length);
 assert.equal(evaluatePrerequisite(node,{ranks:{tumble:5}}).status,'met');
 assert.equal(evaluatePrerequisite(node,{ranks:{tumble:4.5}}).status,'unmet','two half ranks make one rank; 4.5 is not 5');
 assert.equal(evaluatePrerequisite(node,{ranks:{}}).status,'unmet');
 assert.equal(evaluatePrerequisite(node,{}).status,'review','no rank snapshot is not a silent pass or fail');
 assert.equal(evaluatePrerequisite(node,{ranks:{tumble:'x'}}).status,'review');
});

test('a rogue 8 with the listed ranks and feats qualifies for duelist',()=>{
 const report=R.classEntryReport(rogue(),'duelist');
 assert.equal(report.status,'met');
 assert.equal(report.rule.id,'dmg.prestige.duelist.entry');
 assert.equal(report.characterLevel,8);
 assert.deepEqual(report.trace.children.map(c=>c.label),['BAB +6','Perform 3 ranks','Tumble 5 ranks','Dodge','Mobility','Weapon Finesse']);
});

test('each missing requirement is reported on its own',()=>{
 assert.deepEqual(labels(R.classEntryReport(rogue({levels:7}),'duelist')),['BAB +6'],'rogue 7 has BAB +5');
 assert.deepEqual(labels(R.classEntryReport(rogue({perform:2}),'duelist')),['Perform 3 ranks']);
 assert.deepEqual(labels(R.classEntryReport(rogue({tumble:4}),'duelist')),['Tumble 5 ranks']);
 assert.deepEqual(labels(R.classEntryReport(rogue({feats:[MOBILITY,FINESSE]}),'duelist')),['Dodge']);
 assert.deepEqual(labels(R.classEntryReport(rogue({feats:[DODGE,FINESSE]}),'duelist')),['Mobility']);
 assert.deepEqual(labels(R.classEntryReport(rogue({feats:[DODGE,MOBILITY]}),'duelist')),['Weapon Finesse']);
 assert.deepEqual(labels(R.classEntryReport(rogue({levels:6,perform:0,tumble:0,feats:[]}),'duelist')).length,6);
});

test('cross-class ranks count as half ranks toward the requirement',()=>{
 // Fighter 6 (BAB +6): Tumble and Perform are cross-class, maximum 4.5 ranks at level 6.
 const levels=Array.from({length:6},(_,i)=>({classId:'fighter',hpRoll:10,intAtLevel:10,skills:i<5?{tumble:0.5,perform:0.5}:{tumble:1.5,perform:0.5}}));
 const ch={...R.defaultCharacter(),levels,baseAbilities:{str:13,dex:13,con:10,int:10,wis:10,cha:10},feats:[DODGE,MOBILITY,FINESSE]};
 assert.equal(R.ranksOf(ch).tumble,4);
 assert.deepEqual(labels(R.classEntryReport(ch,'duelist')),['Tumble 5 ranks']);
});

test('only the character before the new level counts',()=>{
 // A rogue 7 cannot use the BAB of the level it is about to take.
 const before=rogue({levels:7});
 const after={...before,levels:[...before.levels,{classId:'duelist',hpRoll:10,intAtLevel:10,skills:{}}]};
 assert.equal(R.classEntryReport(before,'duelist').status,'unmet');
 assert.equal(R.derive(after).bab,6);
 assert.equal(R.classEntryReport(after,'duelist'),null,'no entry check once the class is held');
});

test('unverified feat sources need DM review instead of silent credit or block',()=>{
 const custom=R.classEntryReport(rogue({feats:[DODGE,MOBILITY,{id:'custom-finesse',name:'Weapon Finesse',choice:'',bonusFrom:'general'}]}),'duelist');
 assert.equal(custom.status,'review');
 // Swashbuckler's legacy name-based Weapon Finesse: still honoured by hasFeat, but only 'review' here.
 const ch=rogue({feats:[DODGE,MOBILITY]});ch.levels[7]={...ch.levels[7],classId:'swashbuckler'};
 assert.equal(R.hasFeat(ch,'Weapon Finesse'),true);
 const report=R.classEntryReport(ch,'duelist');
 const finesse=report.trace.children.find(c=>c.label==='Weapon Finesse');
 assert.equal(finesse.status,'review');
 assert.deepEqual(R.legacyVirtualFeats(ch).map(f=>[f.name,f.origin]),[['Weapon Finesse','legacy-virtual']]);
});

test('base, NPC, custom and already-held classes need no entry check; unrecorded prestige classes need review',()=>{
 const ch=rogue();
 for(const id of ['fighter','rogue','adept','warlock'])assert.equal(R.classEntryReport(ch,id),null,id);
 assert.equal(R.classEntryReport(ch,'no-such-class'),null);
 const unrecorded=R.classEntryReport(ch,'red-wizard');
 assert.equal(unrecorded.status,'review');assert.equal(unrecorded.rule,null);
 const lookalike={id:'duelist',name:'Duelist',core:false,custom:true,referenceId:'class-duelist'};
 assert.equal(entryRuleForClass('duelist',lookalike),null);
 assert.equal(evaluateClassEntry('duelist',{...R.getClass('duelist'),referenceId:'class-other'},{}).rule,null,'a different reference entry gets no automatic result');
 assert.equal(needsEntryCheck(R.getClass('duelist'),1),false);
 const custom=[{id:'custom-x',kind:'class',name:'Custom',custom:true,classData:{id:'custom-x',name:'Custom',custom:true,hitDie:8,skillPoints:2,babRate:1,goodSaves:[],classSkills:[]}}];
 assert.equal(R.classEntryReport(ch,'custom-x',custom),null);
});

test('checking entry never changes the character',()=>{
 const ch=rogue(),before=structuredClone(ch);
 R.classEntryReport(ch,'duelist');R.classEntryReport(ch,'shadowdancer');R.classEntryReport(ch,'arcane-trickster');
 assert.deepEqual(ch,before);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
function button(document,label){return [...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);}
async function levelUp(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const initial={version:1,characters:[{...ch,id:'entry-fixture',hp:40}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');
 button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='duelist')),'class select');
 const choose=id=>{Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,id);select.dispatchEvent(new w.Event('change',{bubbles:true}));};
 const stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1'));
 return {w,document:w.document,choose,stored,initial};
}

test('level-up shows the duelist check and needs the DM checkbox when a requirement is missing',async t=>{
 const ctx=await levelUp(t,rogue({feats:[DODGE,MOBILITY]}));
 ctx.choose('duelist');
 const report=await until(()=>ctx.document.querySelector('.class-entry-inspector'),'entry report');
 assert.match(report.textContent,/requirements missing/);
 assert.match(report.textContent,/MissingWeapon Finesse/);
 assert.match(report.textContent,/Dungeon Master’s Guide, p\. 185/);
 const cont=button(ctx.document,'Continue');
 assert.equal(cont.disabled,true);
 const box=ctx.document.querySelector('[aria-label="My DM allows this class"]');
 box.click();
 await until(()=>!button(ctx.document,'Continue').disabled,'override enables continue');
 ctx.choose('rogue');
 await until(()=>!ctx.document.querySelector('.class-entry-inspector'),'report hidden for base class');
 assert.equal(ctx.document.querySelector('[aria-label="My DM allows this class"]'),null);
 ctx.choose('duelist');
 await until(()=>ctx.document.querySelector('.class-entry-inspector'),'report again');
 assert.equal(button(ctx.document,'Continue').disabled,true,'override resets when the class changes');
 assert.deepEqual(ctx.stored(),ctx.initial,'viewing does not change the save');
});

test('a qualified candidate can continue; an unrecorded prestige class keeps the review notice',async t=>{
 const ctx=await levelUp(t,rogue());
 ctx.choose('duelist');
 const report=await until(()=>ctx.document.querySelector('.class-entry-inspector'),'entry report');
 assert.match(report.textContent,/requirements met/);
 assert.equal(button(ctx.document,'Continue').disabled,false);
 assert.equal(ctx.document.querySelector('[aria-label="My DM allows this class"]'),null);
 ctx.choose('dervish');
 const notice=await until(()=>ctx.document.querySelector('.class-entry-review'),'review notice');
 assert.match(notice.textContent,/no verified automatic entry check/);
 assert.equal(button(ctx.document,'Continue').disabled,false,'unrecorded classes keep the previous non-blocking behaviour');
});

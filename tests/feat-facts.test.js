// Version 22B · feat facts layer: class-granted bonus feats and the quoted
// prerequisite records that depend on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classFeatGrants,validateClassFeatGrants,grantedFeats,featFacts} from '../src/engine/feat-facts.js';
import {ruleForFeat} from '../src/engine/feat-rules.js';

const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url),'utf8'));
const bookOptions=JSON.parse(await readFile(new URL('../public/book-options.json',import.meta.url),'utf8'));
const srd=name=>compendium.find(e=>e.kind==='feat'&&e.name===name);
const phb=name=>bookOptions.find(e=>e.kind==='feat'&&e.bookId==='player-s-handbook'&&e.name===name);
const names=cls=>grantedFeats(cls).map(f=>f.name).sort();
function hero(classes,abilities={},feats=[]){
 const levels=classes.flatMap(([classId,n])=>Array.from({length:n},()=>({classId,hpRoll:6,intAtLevel:10,skills:{}})));
 return {...R.defaultCharacter(),levels,baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10,...abilities},feats};
}

test('grant data is valid and every grant cites a quoted PHB passage',()=>{
 assert.deepEqual(validateClassFeatGrants(classFeatGrants),[]);
 assert.equal(classFeatGrants.grants.length,28);
 for(const g of classFeatGrants.grants){assert.ok(g.sources.length>=1);assert.equal(g.verification.errata,'CHECKED');assert.equal(g.verification.status,'SOURCE_VERIFIED');assert.ok(srd(g.feat.name)||g.feat.id.startsWith('feat-'),g.id);}
 assert.equal(validateClassFeatGrants({...classFeatGrants,grants:[...classFeatGrants.grants,classFeatGrants.grants[0]]}).length>0,true);
});

test('core classes receive exactly their unconditional bonus feats by class level',()=>{
 assert.deepEqual(names({wizard:1}),['Scribe Scroll']);
 assert.deepEqual(names({sorcerer:20}),[]);
 assert.deepEqual(names({monk:1}),['Improved Unarmed Strike']);
 assert.deepEqual(names({rogue:1}),['Armor Proficiency (Light)']);
 assert.deepEqual(names({ranger:2}),['Armor Proficiency (Light)','Shield Proficiency','Track']);
 assert.deepEqual(names({ranger:3}),['Armor Proficiency (Light)','Endurance','Shield Proficiency','Track']);
 assert.deepEqual(names({fighter:1}),['Armor Proficiency (Heavy)','Armor Proficiency (Light)','Armor Proficiency (Medium)','Shield Proficiency','Tower Shield Proficiency']);
 assert.deepEqual(names({cleric:1}),['Armor Proficiency (Heavy)','Armor Proficiency (Light)','Armor Proficiency (Medium)','Shield Proficiency']);
 assert.deepEqual(names({druid:1}),['Armor Proficiency (Light)','Armor Proficiency (Medium)','Shield Proficiency']);
 assert.deepEqual(names({barbarian:1}),['Armor Proficiency (Light)','Armor Proficiency (Medium)','Shield Proficiency']);
 assert.deepEqual(names({paladin:1}),['Armor Proficiency (Heavy)','Armor Proficiency (Light)','Armor Proficiency (Medium)','Shield Proficiency']);
 assert.deepEqual(names({duelist:10,'custom-class':5,swashbuckler:3}),[],'non-core, prestige and custom classes grant nothing here');
});

test('the bard medium-armor conflict is recorded and resolved to the class rule (Main 3.5 FAQ)',()=>{
 assert.deepEqual(names({bard:1}),['Armor Proficiency (Light)','Shield Proficiency']);
 const conflict=classFeatGrants.conflicts.find(c=>c.id==='PRO-001');
 assert.equal(conflict.decision,'NOT_GRANTED');
 assert.equal(conflict.resolution.pdfPage,10);assert.match(conflict.resolution.answer,/class description takes precedence/);
 assert.deepEqual(conflict.sources.map(s=>s.pdfPage),[89,28]);
});

test('multiclass grants are unioned once and saved feats are never rewritten',()=>{
 const ch=hero([['fighter',1],['wizard',1]],{},[{id:'player-s-handbook-feat-shield-proficiency',name:'Shield Proficiency',choice:'',bonusFrom:'general'}]);
 const before=structuredClone(ch);
 const facts=featFacts(ch,R.classLevels(ch));
 assert.deepEqual(facts.selected.map(({origin,...f})=>f),ch.feats);
 assert.equal(facts.granted.filter(f=>f.name==='Shield Proficiency').length,1);
 assert.ok(facts.granted.some(f=>f.name==='Scribe Scroll'));
 R.derive(ch);R.featProblems(ch,srd('Tower Shield Proficiency'));
 assert.deepEqual(ch,before);
});

test('class-granted Improved Unarmed Strike satisfies monk-line prerequisites; others still need it',()=>{
 const monk=hero([['monk',1]],{dex:13,wis:13});
 for(const entry of [srd('Deflect Arrows'),phb('Deflect Arrows'),srd('Improved Grapple')]){
  assert.ok(ruleForFeat(entry),entry.id);
  assert.equal(R.featPrerequisiteReport(monk,entry).status,'met',entry.id);
  assert.deepEqual(R.featProblems(monk,entry),[]);
 }
 assert.deepEqual(R.featProblems(monk,srd('Stunning Fist')),['BAB +8']);
 const fighter=hero([['fighter',1]],{dex:13,wis:13});
 assert.deepEqual(R.featProblems(fighter,srd('Deflect Arrows')),['Improved Unarmed Strike']);
 assert.deepEqual(R.featProblems(hero([['monk',1]],{dex:14}),srd('Snatch Arrows')),['DEX 15','Deflect Arrows']);
});

test('ranger Endurance at 3rd level unlocks Diehard; proficiency chains follow class grants',()=>{
 assert.deepEqual(R.featProblems(hero([['ranger',2]]),srd('Diehard')),['Endurance']);
 assert.deepEqual(R.featProblems(hero([['ranger',3]]),srd('Diehard')),[]);
 assert.deepEqual(R.featProblems(hero([['fighter',1]]),srd('Tower Shield Proficiency')),[]);
 assert.deepEqual(R.featProblems(hero([['wizard',1]]),srd('Tower Shield Proficiency')),['Shield Proficiency']);
 assert.deepEqual(R.featProblems(hero([['rogue',1]]),srd('Improved Shield Bash')),['Shield Proficiency']);
 assert.deepEqual(R.featProblems(hero([['bard',1]]),srd('Armor Proficiency (Medium)')),[]);
 assert.deepEqual(R.featProblems(hero([['bard',1]]),phb('Armor Proficiency (Heavy)')),['Armor Proficiency (Medium)']);
 assert.deepEqual(R.featProblems(hero([['wizard',1]]),srd('Armor Proficiency (Heavy)')),['Armor Proficiency (Light)','Armor Proficiency (Medium)']);
});

test('a selected same-name feat from another source still needs review, not silent credit',()=>{
 const ch=hero([['fighter',1]],{dex:13},[{id:'custom-ius',name:'Improved Unarmed Strike',choice:'',bonusFrom:'general'}]);
 assert.equal(R.featPrerequisiteReport(ch,srd('Deflect Arrows')).status,'review');
});

test('hasFeat sees class grants',()=>{
 const wiz=hero([['wizard',1]]);
 assert.equal(R.hasFeat(wiz,'Scribe Scroll'),true);
 assert.equal(R.hasFeat(wiz,'Track'),false);
});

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

test('the sheet lists class feats and the picker credits them without changing the save',async t=>{
 const ch={...hero([['monk',1]],{dex:13,wis:13}),id:'feat-facts-fixture',name:'Feat facts test',hp:8};
 const ctx=await app(t,ch);
 const granted=await until(()=>[...ctx.document.querySelectorAll('.granted-feat')].find(n=>n.textContent.includes('Improved Unarmed Strike')),'granted feat row');
 assert.match(granted.textContent,/MONK 1/);assert.match(granted.textContent,/PHB p\. 41/);
 button(ctx.document,'Choose feat').click();
 const input=await until(()=>ctx.document.querySelector('[aria-label="Search available feats"]'),'feat search');
 Object.getOwnPropertyDescriptor(ctx.w.HTMLInputElement.prototype,'value').set.call(input,'Improved Unarmed Strike');input.dispatchEvent(new ctx.w.Event('input',{bubbles:true}));
 const row=await until(()=>[...ctx.document.querySelectorAll('.feat-picker-list button')].find(b=>b.querySelector('strong')?.textContent==='Improved Unarmed Strike'),'granted option');
 assert.match(row.textContent,/FROM CLASS/);
 const close=[...ctx.document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Close dialog');
 assert.ok(close,'picker close button');close.click();
 await until(()=>!ctx.document.querySelector('[aria-label="Search available feats"]'),'picker closed');
 const add=await pick(ctx,'Deflect Arrows');
 const report=ctx.document.querySelector('.prerequisite-inspector');
 assert.match(report.textContent,/requirements met/);
 assert.equal(add.disabled,false);
 assert.deepEqual(ctx.stored(),ctx.initial,'viewing does not mutate the save');
});

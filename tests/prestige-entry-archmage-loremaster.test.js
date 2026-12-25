// DMG prestige class entry checks for the archmage and the loremaster: feat
// choices, skill groups, feat types and spell schools.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';

const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
const bookOptions=JSON.parse(await readFile(new URL('../public/book-options.json',import.meta.url)));
const entries=[...compendium,...bookOptions];
const feat=(slug,name,choice='')=>({id:'player-s-handbook-feat-'+slug,name,choice,bonusFrom:'general'});
const status=(report,label)=>report.trace.children.find(c=>c.label===label)?.status;
function character({classes,ranks={},feats=[],spells=[]}){
 const levels=classes.flatMap(([classId,n])=>Array.from({length:n},()=>({classId,hpRoll:4,intAtLevel:18,skills:{}})));
 for(const [skill,total] of Object.entries(ranks)){let left=total;for(let i=0;i<levels.length&&left>0;i++){const add=Math.min(left,i===0?4:1);levels[i].skills[skill]=add;left-=add;}}
 return {...R.defaultCharacter(),name:'Entry candidate',baseAbilities:{str:10,dex:14,con:12,int:18,wis:14,cha:10},levels,feats,spells};
}
const wiz=(slug,level)=>({id:'spell-'+slug,classId:'wizard',level});
const FIVE_SCHOOLS=[wiz('cone-of-cold',5),wiz('teleport',5),wiz('dominate-person',5),wiz('break-enchantment',5),wiz('magic-jar',5)];
const archmageFeats=[feat('skill-focus','Skill Focus','spellcraft'),feat('spell-focus','Spell Focus','Evocation'),feat('spell-focus','Spell Focus','Conjuration')];
const DIVINATIONS=['detect-magic','read-magic','comprehend-languages','identify','detect-thoughts','see-invisibility','locate-object'];

test('the two records are valid, quoted and agree with the bundled SRD',()=>{
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 const squash=s=>s.replace(/-\s/g,'-').replace(/\s+/g,' ').replace(/ \./g,'.').trim().toLowerCase();
 for(const id of ['archmage','loremaster']){
  const record=classEntryRequirements.records.find(r=>r.classId===id);
  assert.ok(record,id);assert.equal(record.verification.errata,'CHECKED');
  const meta=compendium.find(e=>e.id===record.classReferenceId).meta,quote=squash(record.sources[0].quote);
  for(const k of ['Skills','Feats','Spells'])if(meta[k])assert.ok(quote.includes(squash(k+': '+meta[k])),id+' '+k);
 }
});

test('new requirement operations are validated and need their facts',()=>{
 const good=[{op:'featType',name:'x',types:['metamagic','item-creation'],minimum:3},{op:'featChoices',name:'x',featName:'Spell Focus',ids:['a'],minimum:2},{op:'skillAny',name:'x',skills:['a','b'],count:2,minimum:10},{op:'spellSchools',name:'x',minimumLevel:5,schools:5},{op:'schoolSpells',name:'x',school:'Divination',count:7,highLevel:3}];
 for(const node of good)assert.deepEqual(validateRequirement(node),[],node.op);
 const bad=[{op:'featType',name:'x',type:'metamagic',types:['metamagic'],minimum:1},{op:'featType',name:'x',types:[],minimum:1},{op:'featType',name:'x',types:['metamagic','metamagic'],minimum:1},{op:'featChoices',name:'x',featName:'Spell Focus',ids:['a'],minimum:1},{op:'featChoices',name:'x',ids:['a'],minimum:2},{op:'skillAny',name:'x',skills:['a','b'],count:3,minimum:10},{op:'spellSchools',name:'x',minimumLevel:10,schools:5},{op:'spellSchools',name:'x',minimumLevel:5,schools:9},{op:'schoolSpells',name:'x',school:'Psionics',count:7},{op:'schoolSpells',name:'x',school:'Divination',count:0}];
 for(const node of bad)assert.notDeepEqual(validateRequirement(node),[],JSON.stringify(node));
 for(const node of good.slice(1))assert.equal(evaluatePrerequisite(node,{}).status,'review',node.op);
});

test('archmage: Spell Focus needs two different schools; five schools of 5th-level spells',()=>{
 const base={classes:[['wizard',13]],ranks:{'knowledge-arcana':15,spellcraft:15}};
 const ready=character({...base,feats:archmageFeats,spells:FIVE_SCHOOLS});
 const report=R.classEntryReport(ready,'archmage',[],entries);
 assert.equal(report.status,'met',JSON.stringify(unmetRequirements(report.trace)));
 // The same school twice is one choice.
 const twice=character({...base,feats:[archmageFeats[0],archmageFeats[1],feat('spell-focus','Spell Focus','Evocation')],spells:FIVE_SCHOOLS});
 assert.equal(status(R.classEntryReport(twice,'archmage',[],entries),'Spell Focus in two schools of magic'),'unmet');
 // Four schools only, or the fifth spell below 5th level.
 const four=character({...base,feats:archmageFeats,spells:[...FIVE_SCHOOLS.slice(0,4),wiz('fireball',3)]});
 const r4=R.classEntryReport(four,'archmage',[],entries).trace.children.find(c=>c.op==='spellSchools');
 assert.equal(r4.status,'unmet');assert.equal(r4.actual,4);
 // Skill Focus in another skill does not count.
 const other=character({...base,feats:[feat('skill-focus','Skill Focus','concentration'),...archmageFeats.slice(1)],spells:FIVE_SCHOOLS});
 assert.equal(status(R.classEntryReport(other,'archmage',[],entries),'Skill Focus (Spellcraft)'),'unmet');
 // Without the catalog the school check is shown for review.
 assert.equal(R.classEntryReport(ready,'archmage').trace.children.find(c=>c.op==='spellSchools').status,'review');
});

test('a dual-school spell counts for one school only',()=>{
 const node={op:'spellSchools',name:'x',minimumLevel:5,schools:2};
 const s=(name,schools)=>({name,level:5,schools});
 assert.equal(evaluatePrerequisite(node,{knownSpells:[s('a',['Evocation','Transmutation'])]}).status,'unmet');
 assert.equal(evaluatePrerequisite(node,{knownSpells:[s('a',['Evocation','Transmutation']),s('b',['Evocation'])]}).status,'met');
 assert.equal(evaluatePrerequisite(node,{knownSpells:[s('a',['Evocation']),s('b',[])]}).status,'review');
 // Universal is not a school (PHB p. 57).
 assert.equal(evaluatePrerequisite(node,{knownSpells:[s('a',['Universal']),s('b',['Evocation'])]}).status,'unmet');
 assert.deepEqual(R.spellSchoolsOf({meta:{School:'Conjuration (Creation) [Acid]'}}),['Conjuration']);
 assert.deepEqual(R.spellSchoolsOf({meta:{School:'Evocation/Transmutation'}}),['Evocation','Transmutation']);
});

test('loremaster: two Knowledge skills, three metamagic or item creation feats, seven divinations',()=>{
 const feats=[feat('empower-spell','Empower Spell'),feat('scribe-scroll','Scribe Scroll'),feat('craft-wondrous-item','Craft Wondrous Item'),feat('skill-focus','Skill Focus','knowledge-history')];
 const spells=[...DIVINATIONS.map((slug,i)=>wiz(slug,[0,0,1,1,2,2,2][i])),wiz('clairaudience-clairvoyance',3)];
 const base={classes:[['wizard',7]],ranks:{'knowledge-arcana':10,'knowledge-history':10}};
 const report=R.classEntryReport(character({...base,feats,spells}),'loremaster',[],entries);
 assert.equal(report.status,'met',JSON.stringify(unmetRequirements(report.trace)));
 // One Knowledge skill with 10 ranks is not enough.
 assert.equal(status(R.classEntryReport(character({...base,ranks:{'knowledge-arcana':10,'knowledge-history':9},feats,spells}),'loremaster',[],entries),'Knowledge (any two) 10 ranks in each'),'unmet');
 // Two feats of the two types are not enough.
 assert.equal(status(R.classEntryReport(character({...base,feats:[...feats.slice(1)],spells}),'loremaster',[],entries),'Any three metamagic or item creation feats'),'unmet');
 // Skill Focus must be a Knowledge skill.
 const sfOther=[...feats.slice(0,3),feat('skill-focus','Skill Focus','spellcraft')];
 assert.equal(R.classEntryReport(character({...base,feats:sfOther,spells}),'loremaster',[],entries).status,'unmet');
 // Seven divinations but none of 3rd level or higher.
 const low=R.classEntryReport(character({...base,feats,spells:[...spells.slice(0,7)]}),'loremaster',[],entries).trace.children.find(c=>c.op==='schoolSpells');
 assert.equal(low.status,'unmet');assert.match(low.reason,/none of 3rd-level or higher/);
 // A recorded spell above the highest castable level does not count.
 const wiz3=R.classEntryReport(character({classes:[['wizard',3]],ranks:{'knowledge-arcana':6},feats,spells}),'loremaster',[],entries).trace.children.find(c=>c.op==='schoolSpells');
 assert.equal(wiz3.actual,7);assert.equal(wiz3.status,'unmet');
});

test('a cleric counts the divination spells of the whole cleric list',()=>{
 const ch=character({classes:[['cleric',5]],ranks:{'knowledge-religion':8}});
 const node=R.classEntryReport(ch,'loremaster',[],entries).trace.children.find(c=>c.op==='schoolSpells');
 assert.equal(node.status,'met',node.reason);assert.ok(node.actual>=7);
 // A cleric 1 casts only 0- and 1st-level divinations.
 const low=R.classEntryReport(character({classes:[['cleric',1]]}),'loremaster',[],entries).trace.children.find(c=>c.op==='schoolSpells');
 assert.equal(low.status,'unmet');
});

test('the check does not change the character',()=>{
 const ch=character({classes:[['wizard',13]],feats:archmageFeats,spells:FIVE_SCHOOLS}),before=structuredClone(ch);
 for(const id of ['archmage','loremaster'])R.classEntryReport(ch,id,[],entries);
 assert.deepEqual(ch,before);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<200;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);

test('level-up shows the loremaster spell school check with the loaded catalog',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch=character({classes:[['wizard',7]],ranks:{'knowledge-arcana':10,'knowledge-history':10},feats:[feat('empower-spell','Empower Spell'),feat('scribe-scroll','Scribe Scroll')],spells:DIVINATIONS.slice(0,5).map(slug=>wiz(slug,1))});
 const initial={version:1,characters:[{...ch,id:'loremaster-fixture',hp:30}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='loremaster')),'class select');
 Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,'loremaster');select.dispatchEvent(new w.Event('change',{bubbles:true}));
 const report=await until(()=>{const r=w.document.querySelector('.class-entry-inspector');return r&&/divination spells you can cast: \d/.test(r.textContent)&&r;},'entry report with catalog');
 assert.match(report.textContent,/MetKnowledge \(any two\) 10 ranks in each/);
 assert.match(report.textContent,/MissingAny three metamagic or item creation feats/);
 assert.match(report.textContent,/Different divination spells you can cast: 5/);
 assert.equal(button(w.document,'Continue').disabled,true);
 assert.deepEqual(JSON.parse(w.localStorage.getItem('arcanum35-v1')),initial,'viewing does not change the save');
});

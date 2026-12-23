// Prestige class spellcasting requirements ("Able to cast 2nd-level arcane
// spells"), starting with the Mystic Theurge (DMG p. 192).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
import {spellcastingTraditions,validateSpellcastingTraditions,traditionForClass,highestCastableLevel,spellcastingFact} from '../src/engine/spellcasting.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';

const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
const books=new Map();
async function page(bookId,pdfPage){
 if(!books.has(bookId))books.set(bookId,JSON.parse(await readFile(new URL('../public/books/'+bookId+'.json',import.meta.url))));
 return books.get(bookId).pages[pdfPage-1].text;
}
const levels=(classId,n,first={},hpRoll=4)=>Array.from({length:n},(_,i)=>({classId,hpRoll,intAtLevel:14,skills:i===0?first:{}}));
// Cleric 3 / wizard 3 with 6 ranks each in Knowledge (arcana) and (religion).
function theurge({cleric=3,wizard=3,int=14,wis=14,arcana=6,religion=6}={}){
 const rows=[...levels('cleric',cleric,{},8),...levels('wizard',wizard)];
 const per=Math.ceil(Math.max(arcana,religion)/rows.length)+1;
 let a=arcana,r=religion;
 for(const row of rows){const x=Math.min(a,per,4),y=Math.min(r,per,4);row.skills={'knowledge-arcana':x,'knowledge-religion':y};a-=x;r-=y;}
 return {...R.defaultCharacter(),name:'Theurge candidate',baseAbilities:{str:10,dex:10,con:10,int,wis,cha:10},levels:rows};
}
const labels=report=>unmetRequirements(report.trace);
const node=(tradition,minimumLevel)=>({op:'spellcasting',tradition,minimumLevel});

test('tradition data and the mystic theurge record are valid, quoted and pending the owner errata check',async()=>{
 assert.deepEqual(validateSpellcastingTraditions(spellcastingTraditions),[]);
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 assert.deepEqual(spellcastingTraditions.classes.map(c=>[c.classId,c.tradition]),[['bard','arcane'],['sorcerer','arcane'],['wizard','arcane'],['cleric','divine'],['druid','divine'],['paladin','divine'],['ranger','divine'],['assassin','arcane'],['blackguard','divine']]);
 assert.equal(spellcastingTraditions.verification.errata,'PENDING_OWNER_CHECK');
 const theurge=classEntryRequirements.records.find(r=>r.classId==='mystic-theurge');
 assert.equal(theurge.verification.errata,'PENDING_OWNER_CHECK');
 const quotes=[...spellcastingTraditions.ableToCast.sources,...spellcastingTraditions.classes.flatMap(c=>c.sources),...theurge.sources];
 for(const s of quotes){
  const text=await page(s.bookId,s.pdfPage);
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,s.bookId+' p. '+s.pdfPage);
  assert.ok(squash(text).includes(squash(s.quote)),'quote on '+s.bookId+' p. '+s.pdfPage);
 }
 const bad=[
  {...spellcastingTraditions,classes:[...spellcastingTraditions.classes,spellcastingTraditions.classes[0]]},
  {...spellcastingTraditions,classes:[{...spellcastingTraditions.classes[0],tradition:'psionic'}]},
  {...spellcastingTraditions,classes:[{...spellcastingTraditions.classes[0],sources:[]}]},
  {...spellcastingTraditions,ableToCast:{rule:'x',sources:[]}},
  {...spellcastingTraditions,verification:{status:'APPROVED'}},
 ];
 for(const value of bad)assert.ok(validateSpellcastingTraditions(value).length>0);
});

test('the bundled SRD class entries agree with every recorded tradition and with the mystic theurge requirements',async()=>{
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
 for(const c of spellcastingTraditions.classes){
  const entry=compendium.find(e=>e.id===c.classReferenceId);
  assert.ok(entry,c.classId);
  assert.match(squash(entry.meta?.Spells||''),new RegExp(c.tradition+' spells','i'),c.classId);
  assert.doesNotMatch(squash(entry.meta?.Spells||''),new RegExp((c.tradition==='arcane'?'divine':'arcane')+' spells','i'),c.classId);
 }
 const mt=compendium.find(e=>e.id==='class-mystic-theurge');
 assert.equal(mt.meta.Skills,'Knowledge (arcana) 6 ranks, Knowledge (religion) 6 ranks.');
 assert.equal(mt.meta.Spells,'Able to cast 2nd-level divine spells and 2nd-level arcane spells.');
});

test('the spellcasting requirement validates its fields',()=>{
 assert.deepEqual(validateRequirement(node('arcane',2)),[]);
 assert.deepEqual(validateRequirement(node('divine',0)),[]);
 for(const bad of [node('psionic',2),node('arcane',-1),node('arcane',10),node('arcane',2.5),{...node('arcane',2),extra:1},{op:'spellcasting',tradition:'arcane'}])assert.ok(validateRequirement(bad).length,JSON.stringify(bad));
});

test('the spellcasting requirement credits only reviewed traditions',()=>{
 const wizard={classId:'wizard',name:'Wizard',tradition:'arcane',highestLevel:2};
 const cleric={classId:'cleric',name:'Cleric',tradition:'divine',highestLevel:1};
 const favored={classId:'favored-soul',name:'Favored Soul',tradition:null,highestLevel:3};
 const met=evaluatePrerequisite(node('arcane',2),{spellcasting:[wizard,cleric]});
 assert.equal(met.status,'met');assert.equal(met.label,'Able to cast 2nd-level arcane spells');assert.match(met.reason,/Wizard can cast 2nd-level arcane spells/);
 const low=evaluatePrerequisite(node('divine',2),{spellcasting:[wizard,cleric]});
 assert.equal(low.status,'unmet');assert.match(low.reason,/Highest divine spell level you can cast: 1 \(Cleric\)/);
 assert.equal(evaluatePrerequisite(node('divine',2),{spellcasting:[wizard]}).reason,'No class that casts divine spells.');
 assert.equal(evaluatePrerequisite(node('divine',1),{spellcasting:[{...cleric,highestLevel:-1,name:'Paladin'}]}).reason,'Paladin cannot cast divine spells yet.');
 const review=evaluatePrerequisite(node('divine',2),{spellcasting:[wizard,cleric,favored]});
 assert.equal(review.status,'review','an unreviewed caster is not silently credited or rejected');assert.match(review.reason,/Favored Soul.*not verified/);
 assert.equal(evaluatePrerequisite(node('divine',4),{spellcasting:[favored]}).status,'unmet','an unreviewed caster below the level cannot qualify either way');
 assert.equal(evaluatePrerequisite(node('arcane',1),{}).status,'review','no spellcasting snapshot is not a silent pass or fail');
 assert.equal(evaluatePrerequisite(node('arcane',0),{spellcasting:[{...wizard,highestLevel:0}]}).label,'Able to cast 0-level arcane spells');
 assert.equal(evaluatePrerequisite(node('arcane',3),{spellcasting:[{...wizard,highestLevel:3},{...wizard,classId:'bard',name:'Bard',highestLevel:1}]}).status,'met');
});

test('able to cast counts bonus, domain and specialist slots and needs the ability minimum',()=>{
 assert.equal(highestCastableLevel([{level:0,max:3},{level:1,max:2},{level:2,max:0}]),1,'an entry of 0 without a bonus spell is not castable');
 assert.equal(highestCastableLevel([{level:0,max:3},{level:1,max:0,domain:1}]),1);
 assert.equal(highestCastableLevel([{level:1,max:0,specialist:1}]),1);
 assert.equal(highestCastableLevel([]),-1);assert.equal(highestCastableLevel(undefined),-1);
 // Bard 4: Table 3-4 gives 0 second-level spells; Cha 14 grants a bonus 2nd-level spell, Cha 12 does not (PHB pp. 8, 23, 28).
 const bard=cha=>({...R.defaultCharacter(),baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha},levels:levels('bard',4,{},6)});
 assert.deepEqual(R.spellcastingFacts(bard(14)),[{classId:'bard',name:'Bard',tradition:'arcane',highestLevel:2,verified:true}]);
 assert.equal(R.spellcastingFacts(bard(12))[0].highestLevel,1);
 // Wizard 3 with Int 11 cannot cast 2nd-level spells (PHB p. 56).
 assert.equal(R.spellcastingFacts({...theurge({int:11}),levels:levels('wizard',3)})[0].highestLevel,1);
 // Paladin 3 has no spells; paladin 4 with Wis 12 casts 1st-level spells through its bonus spell.
 const paladin=(n,wis)=>({...R.defaultCharacter(),baseAbilities:{str:10,dex:10,con:10,int:10,wis,cha:10},levels:levels('paladin',n,{},10)});
 assert.deepEqual(R.spellcastingFacts(paladin(3,12)).map(f=>f.highestLevel),[-1]);
 assert.equal(R.spellcastingFacts(paladin(4,12))[0].highestLevel,1);
 assert.equal(R.spellcastingFacts(paladin(4,11))[0].highestLevel,-1);
});

test('a cleric 3 / wizard 3 with the listed ranks qualifies for mystic theurge',()=>{
 const ch=theurge();
 assert.deepEqual(R.ranksOf(ch),{'knowledge-arcana':6,'knowledge-religion':6});
 const report=R.classEntryReport(ch,'mystic-theurge');
 assert.equal(report.status,'met');
 assert.equal(report.rule.id,'dmg.prestige.mystic-theurge.entry');
 assert.deepEqual(report.trace.children.map(c=>[c.label,c.status]),[['Knowledge (arcana) 6 ranks','met'],['Knowledge (religion) 6 ranks','met'],['Able to cast 2nd-level divine spells','met'],['Able to cast 2nd-level arcane spells','met']]);
});

test('each missing mystic theurge requirement is reported on its own',()=>{
 assert.deepEqual(labels(R.classEntryReport(theurge({wizard:2}),'mystic-theurge')),['Able to cast 2nd-level arcane spells'],'wizard 2 casts only 1st-level spells');
 assert.deepEqual(labels(R.classEntryReport(theurge({cleric:2,wizard:4}),'mystic-theurge')),['Able to cast 2nd-level divine spells']);
 assert.deepEqual(labels(R.classEntryReport(theurge({int:11}),'mystic-theurge')),['Able to cast 2nd-level arcane spells'],'Int 11 is below 10 + 2');
 assert.deepEqual(labels(R.classEntryReport(theurge({wis:11}),'mystic-theurge')),['Able to cast 2nd-level divine spells']);
 assert.deepEqual(labels(R.classEntryReport(theurge({arcana:5}),'mystic-theurge')),['Knowledge (arcana) 6 ranks']);
 assert.deepEqual(labels(R.classEntryReport(theurge({religion:5}),'mystic-theurge')),['Knowledge (religion) 6 ranks']);
 // A single-tradition caster never qualifies, however high its level.
 const wizard={...theurge(),levels:levels('wizard',9,{'knowledge-arcana':4,'knowledge-religion':4})};wizard.levels[1].skills={'knowledge-arcana':2,'knowledge-religion':2};
 assert.deepEqual(labels(R.classEntryReport(wizard,'mystic-theurge')),['Able to cast 2nd-level divine spells']);
});

test('prestige class spellcasting advancement counts toward later spellcasting requirements',()=>{
 // Cleric 3 / wizard 4 / mystic theurge 1 advancing both: wizard casts as 5th level (3rd-level spells).
 const ch=theurge({wizard:4});
 ch.levels.push({classId:'mystic-theurge',hpRoll:4,intAtLevel:14,skills:{},advance:['wizard','cleric']});
 const facts=Object.fromEntries(R.spellcastingFacts(ch).map(f=>[f.classId,f.highestLevel]));
 assert.deepEqual(facts,{cleric:2,wizard:3});
 assert.equal(R.classEntryReport(ch,'mystic-theurge'),null,'no entry check once the class is held');
});

test('unreviewed casters, warlocks and custom look-alikes get no automatic credit',()=>{
 // Favored soul (Complete Divine) is not in the reviewed list yet: review, not pass or fail.
 const fs={...theurge(),levels:[...levels('favored-soul',4,{'knowledge-arcana':4,'knowledge-religion':4},8),...levels('wizard',3,{'knowledge-arcana':2,'knowledge-religion':2})],baseAbilities:{str:10,dex:10,con:10,int:14,wis:14,cha:16}};
 const report=R.classEntryReport(fs,'mystic-theurge');
 assert.equal(report.status,'review');
 assert.equal(report.trace.children.find(c=>c.label==='Able to cast 2nd-level divine spells').status,'review');
 // Warlock invocations are not spells (Complete Arcane pp. 18, 72).
 const warlock={...theurge(),levels:[...levels('warlock',6,{'knowledge-arcana':4,'knowledge-religion':4},6),...levels('cleric',3,{'knowledge-arcana':2,'knowledge-religion':2},8)]};
 assert.deepEqual(R.spellcastingFacts(warlock).map(f=>f.classId),['cleric']);
 assert.deepEqual(labels(R.classEntryReport(warlock,'mystic-theurge')),['Able to cast 2nd-level arcane spells']);
 assert.equal(traditionForClass('wizard',{id:'wizard',name:'Wizard',custom:true,referenceId:'class-wizard'}),null);
 assert.equal(traditionForClass('wizard',{...R.getClass('wizard'),referenceId:'class-other'}),null);
 assert.equal(spellcastingFact('wizard',{...R.getClass('wizard'),referenceId:'class-other'},[{level:1,max:1}]).tradition,null);
});

test('checking spellcasting entry never changes the character',()=>{
 const ch=theurge(),before=structuredClone(ch);
 R.classEntryReport(ch,'mystic-theurge');R.spellcastingFacts(ch);
 assert.deepEqual(ch,before);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
function button(document,label){return [...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);}

test('level-up shows the mystic theurge spellcasting check and needs the DM checkbox when it is missing',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const initial={version:1,characters:[{...theurge({wizard:2}),id:'theurge-fixture',hp:30}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='mystic-theurge')),'class select');
 Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,'mystic-theurge');select.dispatchEvent(new w.Event('change',{bubbles:true}));
 const report=await until(()=>w.document.querySelector('.class-entry-inspector'),'entry report');
 assert.match(report.textContent,/requirements missing/);
 assert.match(report.textContent,/MissingAble to cast 2nd-level arcane spells/);
 assert.match(report.textContent,/Highest arcane spell level you can cast: 1 \(Wizard\)/);
 assert.match(report.textContent,/MetAble to cast 2nd-level divine spells/);
 assert.match(report.textContent,/Dungeon Master’s Guide, p\. 192/);
 assert.equal(button(w.document,'Continue').disabled,true);
 w.document.querySelector('[aria-label="My DM allows this class"]').click();
 // Mystic theurge levels also need both spellcasting advancement choices before Continue.
 const setSelect=(el,value)=>{Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(el,value);el.dispatchEvent(new w.Event('change',{bubbles:true}));};
 setSelect(await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='wizard')&&s!==select),'arcane advancement'),'wizard');
 setSelect(await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='cleric')&&s!==select&&!s.value),'divine advancement'),'cleric');
 await until(()=>!button(w.document,'Continue').disabled,'override enables continue');
 assert.deepEqual(JSON.parse(w.localStorage.getItem('arcanum35-v1')),initial,'viewing does not change the save');
});

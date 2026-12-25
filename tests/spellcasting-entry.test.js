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
import {martialWeaponProficiency,validateMartialWeaponProficiency,martialWeaponFact} from '../src/engine/weapon-proficiency.js';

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

test('tradition data and the mystic theurge record are valid, quoted and carry their errata status',async()=>{
 assert.deepEqual(validateSpellcastingTraditions(spellcastingTraditions),[]);
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 assert.deepEqual(spellcastingTraditions.classes.map(c=>[c.classId,c.tradition]),[['bard','arcane'],['sorcerer','arcane'],['wizard','arcane'],['cleric','divine'],['druid','divine'],['paladin','divine'],['ranger','divine'],['assassin','arcane'],['blackguard','divine']]);
 assert.equal(spellcastingTraditions.verification.errata,'CHECKED');assert.equal(spellcastingTraditions.verification.status,'VERIFIED');
 assert.match(spellcastingTraditions.verification.errataResult,/Complete Arcane errata/);
 const theurge=classEntryRequirements.records.find(r=>r.classId==='mystic-theurge');
 assert.equal(theurge.verification.errata,'CHECKED');assert.equal(theurge.verification.status,'VERIFIED');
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
 assert.deepEqual(R.spellcastingFacts(bard(14)),[{classId:'bard',name:'Bard',tradition:'arcane',highestLevel:2,verified:true,spontaneousArcane:true}]);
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

// Eldritch knight (DMG p. 188) and arcane archer (DMG p. 176).
const feat=(slug,name,choice='')=>({id:'player-s-handbook-feat-'+slug,name,choice,bonusFrom:'general'});
function knight({fighter=1,wizard=5,int=14,feats=[],raceId='human',first='fighter'}={}){
 const rows=first==='fighter'?[...levels(first,fighter,{},10),...levels('wizard',wizard)]:[...levels(first,fighter,{},8),...levels('wizard',wizard)];
 return {...R.defaultCharacter(),name:'Knight candidate',raceId,baseAbilities:{str:14,dex:12,con:12,int,wis:10,cha:10},levels:rows,feats};
}
const ARCHER_FEATS=[feat('point-blank-shot','Point Blank Shot'),feat('precise-shot','Precise Shot'),feat('weapon-focus','Weapon Focus','gear-longbow')];
function archer({raceId='elf',fighter=6,wizard=1,int=12,feats=ARCHER_FEATS}={}){
 return {...R.defaultCharacter(),name:'Archer candidate',raceId,baseAbilities:{str:12,dex:16,con:12,int,wis:10,cha:10},levels:[...levels('fighter',fighter,{},10),...levels('wizard',wizard)],feats};
}

test('martial weapon proficiency data is valid, quoted and agrees with the bundled SRD classes',async()=>{
 assert.deepEqual(validateMartialWeaponProficiency(martialWeaponProficiency),[]);
 assert.deepEqual(martialWeaponProficiency.allMartial.map(c=>c.classId),['barbarian','fighter','paladin','ranger','arcane-archer','blackguard','duelist','dwarven-defender']);
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
 for(const s of [...martialWeaponProficiency.rule.sources,...martialWeaponProficiency.allMartial.flatMap(c=>c.sources),...martialWeaponProficiency.notAllMartial.flatMap(c=>c.sources)]){
  const text=await page(s.bookId,s.pdfPage);
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256);
  assert.ok(squash(text).includes(squash(s.quote)),s.quote);
 }
 for(const [list,grants] of [[martialWeaponProficiency.allMartial,true],[martialWeaponProficiency.notAllMartial,false]])for(const c of list){
  const text=squash(compendium.find(e=>e.id===c.classReferenceId).text),at=text.indexOf('Weapon and Armor Proficiency:');
  // The bundled SRD text for these five omits the proficiency paragraph; the PHB quote above covers them.
  if(['bard','cleric','druid','monk','sorcerer'].includes(c.classId)&&at<0)continue;
  assert.ok(at>=0,c.classId);
  assert.equal(/all simple and martial weapons/.test(text.slice(at,at+160)),grants,c.classId);
 }
 assert.ok(validateMartialWeaponProficiency({...martialWeaponProficiency,notAllMartial:[...martialWeaponProficiency.notAllMartial,martialWeaponProficiency.allMartial[0]]}).length,'a class cannot be in both lists');
 assert.ok(validateMartialWeaponProficiency({...martialWeaponProficiency,rule:{sources:[]}}).length);
});

test('martial weapon proficiency comes only from reviewed classes; feats and unreviewed classes need review',()=>{
 const get=id=>R.getClass(id);
 assert.equal(martialWeaponFact({fighter:1,wizard:5},get).status,'met');
 assert.equal(martialWeaponFact({wizard:6},get).status,'unmet');
 assert.equal(martialWeaponFact({cleric:1,wizard:5},get).status,'unmet');
 assert.equal(martialWeaponFact({wizard:5},get,[feat('martial-weapon-proficiency','Martial Weapon Proficiency','gear-longsword')]).status,'review');
 const hex=martialWeaponFact({hexblade:1,wizard:5},get);
 assert.equal(hex.status,'review');assert.match(hex.reason,/Hexblade/);
 assert.equal(martialWeaponFact({fighter:1},()=>({id:'fighter',name:'Fighter',custom:true,referenceId:'class-fighter'})).status,'review','a custom look-alike is not credited');
 assert.equal(evaluatePrerequisite({op:'martialWeapons'},{}).status,'review');
 assert.ok(validateRequirement({op:'martialWeapons',group:'x'}).length);
});

test('a fighter 1 / wizard 5 qualifies for eldritch knight; each gap is reported',()=>{
 const report=R.classEntryReport(knight(),'eldritch-knight');
 assert.equal(report.status,'met');assert.equal(report.rule.id,'dmg.prestige.eldritch-knight.entry');
 assert.deepEqual(report.trace.children.map(c=>[c.label,c.status]),[['Proficient with all martial weapons','met'],['Able to cast 3rd-level arcane spells','met']]);
 assert.deepEqual(labels(R.classEntryReport(knight({wizard:4}),'eldritch-knight')),['Able to cast 3rd-level arcane spells']);
 assert.deepEqual(labels(R.classEntryReport(knight({int:12}),'eldritch-knight')),['Able to cast 3rd-level arcane spells'],'Int 12 is below 10 + 3');
 assert.deepEqual(labels(R.classEntryReport(knight({first:'cleric'}),'eldritch-knight')),['Proficient with all martial weapons']);
 assert.deepEqual(labels(R.classEntryReport(knight({first:'wizard',fighter:1}),'eldritch-knight')),['Proficient with all martial weapons']);
 assert.deepEqual(labels(R.classEntryReport(knight({first:'cleric',raceId:'elf'}),'eldritch-knight')),['Proficient with all martial weapons'],'elven weapon proficiency is not all martial weapons');
 assert.equal(R.classEntryReport(knight({first:'cleric',feats:[feat('martial-weapon-proficiency','Martial Weapon Proficiency','gear-longsword')]}),'eldritch-knight').status,'review');
 // A sorcerer 6 (3rd-level spells) / barbarian 1 qualifies the same way.
 const sorc={...knight(),baseAbilities:{str:14,dex:12,con:12,int:10,wis:10,cha:16},levels:[...levels('barbarian',1,{},12),...levels('sorcerer',6)]};
 assert.equal(R.classEntryReport(sorc,'eldritch-knight').status,'met');
});

test('an elf fighter 6 / wizard 1 with the archery feats qualifies for arcane archer; each gap is reported',()=>{
 const report=R.classEntryReport(archer(),'arcane-archer');
 assert.equal(report.status,'met');assert.equal(report.rule.id,'dmg.prestige.arcane-archer.entry');
 assert.deepEqual(report.trace.children.map(c=>[c.label,c.status]),[['Elf or half-elf','met'],['BAB +6','met'],['Point Blank Shot','met'],['Precise Shot','met'],['At least one requirement','met'],['Able to cast 1st-level arcane spells','met']]);
 assert.equal(R.classEntryReport(archer({raceId:'half-elf'}),'arcane-archer').status,'met');
 assert.deepEqual(labels(R.classEntryReport(archer({raceId:'human'}),'arcane-archer')),['Elf or half-elf']);
 assert.deepEqual(labels(R.classEntryReport(archer({raceId:'mongrelfolk',int:14}),'arcane-archer')),['Elf or half-elf'],'a name that merely contains the letters is not a review case');
 assert.equal(R.classEntryReport({...archer(),raceId:'no-such-race'},'arcane-archer').status,'review');
 assert.deepEqual(labels(R.classEntryReport(archer({fighter:5}),'arcane-archer')),['BAB +6']);
 assert.deepEqual(labels(R.classEntryReport(archer({int:10}),'arcane-archer')),['Able to cast 1st-level arcane spells'],'Int 10 casts only 0-level spells');
 assert.deepEqual(labels(R.classEntryReport(archer({wizard:0,fighter:7}),'arcane-archer')),['Able to cast 1st-level arcane spells']);
 assert.deepEqual(labels(R.classEntryReport(archer({feats:ARCHER_FEATS.slice(1)}),'arcane-archer')),['Point Blank Shot']);
 const shortbow=[...ARCHER_FEATS.slice(0,2),feat('weapon-focus','Weapon Focus','gear-shortbow')];
 assert.equal(R.classEntryReport(archer({feats:shortbow}),'arcane-archer').status,'met');
 const longsword=[...ARCHER_FEATS.slice(0,2),feat('weapon-focus','Weapon Focus','gear-longsword')];
 assert.deepEqual(labels(R.classEntryReport(archer({feats:longsword}),'arcane-archer')),['One of: Weapon Focus (longbow); Weapon Focus (shortbow)']);
 const composite=[...ARCHER_FEATS.slice(0,2),feat('weapon-focus','Weapon Focus','gear-longbow-composite')];
 const review=R.classEntryReport(archer({feats:composite}),'arcane-archer');
 assert.equal(review.status,'review','composite bows are a DM decision, not a silent pass or fail');
 assert.equal(review.trace.children[4].children[0].actual,'gear-longbow-composite');
});

test('race and feat choice requirement fields are validated',()=>{
 const race={op:'race',name:'Elf or half-elf',ids:['elf','half-elf'],reviewNames:['elf']};
 assert.deepEqual(validateRequirement(race),[]);
 for(const bad of [{...race,ids:[]},{...race,name:''},{...race,reviewNames:[]},{...race,extra:1}])assert.ok(validateRequirement(bad).length,JSON.stringify(bad));
 assert.equal(evaluatePrerequisite(race,{race:{id:'wood-elf',name:'Wood Elf',bookId:'monster-manual'}}).status,'review');
 assert.equal(evaluatePrerequisite(race,{race:{id:'elf',name:'Elf',bookId:'some-book'}}).status,'review','a supplement race reusing a core ID is not credited');
 assert.equal(evaluatePrerequisite({...race,reviewNames:undefined},{race:{id:'wood-elf',name:'Wood Elf',bookId:'x'}}).status,'unmet');
 const wf={op:'feat',name:'Weapon Focus',ids:['feat-weapon-focus'],choice:'gear-longbow',choiceLabel:'longbow',reviewChoices:['gear-longbow-composite']};
 assert.deepEqual(validateRequirement(wf),[]);
 assert.ok(validateRequirement({...wf,choice:undefined}).length,'review choices need a choice');
 assert.ok(validateRequirement({op:'feat',name:'Dodge',ids:['feat-dodge'],choiceLabel:'x'}).length);
 assert.ok(validateRequirement({...wf,reviewChoices:[]}).length);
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

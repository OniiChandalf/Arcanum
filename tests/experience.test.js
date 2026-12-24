// Experience points (PHB pp. 22, 58, 60, 88, 140, 304; DMG pp. 172, 206).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {experienceRules,validateExperienceRules,xpForLevel,levelForXp,experienceStatus,multiclassXpPenalty,penaltyClassKind,planAward,planSpend,planAdjust,startTracking,appendEntry,experienceImportErrors,favoredClassFor} from '../src/engine/experience.js';

const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
const books=new Map();
async function page(bookId,pdfPage){if(!books.has(bookId))books.set(bookId,JSON.parse(await readFile(new URL('../public/books/'+bookId+'.json',import.meta.url))));return books.get(bookId).pages[pdfPage-1].text;}
const ledger=(...amounts)=>({entries:amounts.map((amount,i)=>({id:'e'+i,kind:i===0?'start':amount<0?'spend':'award',amount}))});
const BASE={barbarian:'base',bard:'base',cleric:'base',fighter:'base',rogue:'base',wizard:'base',sorcerer:'base'};
const level=(classId,hpRoll=6)=>({classId,hpRoll,intAtLevel:10,skills:{}});
function character(classes,{raceId='human',experience}={}){
 const ch={...R.defaultCharacter(),name:'XP fixture',raceId,levels:classes.map(c=>level(c))};
 if(experience!==undefined)ch.experience=experience;
 return ch;
}

test('rule data is valid, sourced and errata-checked',()=>{
 assert.deepEqual(validateExperienceRules(experienceRules),[]);
 assert.equal(experienceRules.verification.status,'VERIFIED');
 assert.equal(experienceRules.verification.errata,'CHECKED');
 assert.deepEqual(experienceRules.favoredClasses.map(f=>[f.raceId,f.favored==='any'?'any':f.favored.classId]),[['human','any'],['dwarf','fighter'],['elf','wizard'],['gnome','bard'],['half-elf','any'],['half-orc','barbarian'],['halfling','rogue']]);
 const bad=[
  {...experienceRules,thresholds:{...experienceRules.thresholds,table:experienceRules.thresholds.table.map(r=>r.level===5?{...r,xp:5000}:r)}},
  {...experienceRules,thresholds:{...experienceRules.thresholds,table:[{...experienceRules.thresholds.table[0],xp:100},...experienceRules.thresholds.table.slice(1)]}},
  {...experienceRules,multiclassPenalty:{...experienceRules.multiclassPenalty,percentPerClass:10}},
  {...experienceRules,favoredClasses:[...experienceRules.favoredClasses,experienceRules.favoredClasses[0]]},
  {...experienceRules,advancement:{...experienceRules.advancement,sources:[]}},
  {...experienceRules,limitations:[]},
 ];
 for(const value of bad)assert.notDeepEqual(validateExperienceRules(value),[]);
});

test('every quote and every threshold row is on its fingerprinted PHB or DMG page',async()=>{
 const sources=[...['thresholds','effectiveLevel','advancement','spending','multiclassPenalty'].flatMap(k=>experienceRules[k].sources),...experienceRules.favoredClasses.flatMap(f=>f.sources)];
 for(const s of sources){
  const text=await page(s.bookId,s.pdfPage);
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,s.bookId+' p. '+s.pdfPage);
  assert.ok(squash(text).includes(squash(s.quote)),s.quote);
 }
 const phb=squash(await page('player-s-handbook',22)),dmg=squash(await page('dungeon-master-s-guide',206));
 const phbTable=phb.slice(phb.lastIndexOf('Table 3–2: Experience and Level-Dependent Benefits')),dmgTable=dmg.slice(dmg.lastIndexOf('Table 6–19'));
 for(const [n,xp] of [['1st',0],['2nd',1000],['3rd',3000],['10th',45000],['11th',55000],['20th',190000]])assert.ok(phbTable.includes(n+' '+xp.toLocaleString('en-US')+' '),n);
 for(const [n,xp] of [['21st',210000],['22nd',231000],['30th',435000]])assert.ok(dmgTable.includes(n+' '+xp.toLocaleString('en-US')+' '),n);
 assert.ok(!phbTable.includes('5th 12,000 '),'a wrong row is not found');
});

test('thresholds follow PHB Table 3-2, DMG Table 6-19 and the DMG rule beyond 30th level',()=>{
 assert.deepEqual([1,2,3,4,5,6,10,19,20].map(xpForLevel),[0,1000,3000,6000,10000,15000,45000,171000,190000]);
 assert.deepEqual([21,22,25,30].map(xpForLevel),[210000,231000,300000,435000]);
 assert.equal(xpForLevel(31),465000,'DMG p. 206 example');
 assert.equal(xpForLevel(32),465000+31000);
 for(let n=1;n<=60;n++)assert.equal(xpForLevel(n),500*n*(n-1),'level '+n);
 assert.throws(()=>xpForLevel(0),RangeError);
 assert.throws(()=>xpForLevel(2.5),RangeError);
 assert.deepEqual([0,999,1000,2999,3000,9999,10000,189999,190000,464999,465000].map(levelForXp),[1,1,2,2,3,4,5,19,20,30,31]);
 assert.equal(levelForXp(-50),1);
});

test('a single award raises a character one level at most (PHB p. 58, Tordek example)',()=>{
 const tordek=planAward(ledger(5000),3,6000);
 assert.equal(tordek.after,9999);
 assert.equal(tordek.applied,4999);
 assert.equal(tordek.capped,true);
 assert.equal(tordek.lost,1001);
 const normal=planAward(ledger(1500),2,1000);
 assert.deepEqual([normal.after,normal.capped,normal.lost],[2500,false,0]);
 // XP already above the cap (level not taken yet) is kept, nothing is added.
 const pending=planAward(ledger(9999),2,500);
 assert.deepEqual([pending.before,pending.after,pending.applied,pending.capped],[9999,9999,0,true]);
 assert.equal(planAward(ledger(0),1,0).applied,0);
 assert.equal(planAward(ledger(0),1,-5).valid,false);
 assert.equal(planAward(ledger(0),1,'x').valid,false);
 assert.equal(planAward(ledger(0),1,100,15).valid,false,'penalty must be a multiple of 20%');
});

test('multiclass penalty: PHB p. 60 examples, favored classes and rounding down',()=>{
 // 4th-level wizard/3rd-level rogue: no penalty; at wizard 5th: -20%. A
 // dwarf is used so that neither class is favored.
 assert.equal(multiclassXpPenalty({wizard:4,rogue:3},BASE,'dwarf').percent,0);
 assert.equal(multiclassXpPenalty({fighter:2,wizard:2,rogue:3},BASE,'dwarf').percent,0);
 const uneven=multiclassXpPenalty({wizard:5,rogue:3},BASE,'dwarf');
 assert.deepEqual([uneven.percent,uneven.lagging],[20,['rogue']]);
 // Bergwin, gnome (bard favored): rogue 9/bard 2 none; + fighter 1: -20%;
 // + cleric 1: -40%. 1,200 XP at -20% is 960 XP.
 assert.equal(multiclassXpPenalty({rogue:9,bard:2},BASE,'gnome').percent,0);
 const bergwin=multiclassXpPenalty({rogue:9,bard:2,fighter:1},BASE,'gnome');
 assert.deepEqual([bergwin.percent,bergwin.lagging,bergwin.excludedFavored],[20,['fighter'],'bard']);
 assert.equal(planAward(ledger(66000),12,1200,bergwin.percent).afterPenalty,960);
 assert.equal(multiclassXpPenalty({rogue:9,bard:2,fighter:1,cleric:1},BASE,'gnome').percent,40);
 // Dwarf fighter 7/cleric 2 (+ rogue 1): fighter is favored, no penalty.
 assert.equal(multiclassXpPenalty({fighter:7,cleric:2},BASE,'dwarf').percent,0);
 assert.equal(multiclassXpPenalty({fighter:7,cleric:2,rogue:1},BASE,'dwarf').percent,0);
 // Humans and half-elves: the highest-level class does not count.
 assert.equal(multiclassXpPenalty({wizard:5,rogue:3},BASE,'human').percent,0);
 assert.equal(multiclassXpPenalty({wizard:5,rogue:3,fighter:1},BASE,'half-elf').percent,20);
 assert.equal(multiclassXpPenalty({wizard:5,sorcerer:5,rogue:1},BASE,'human').percent,20,'a tie leaves out one highest class');
 // Fractions round down (PHB p. 304).
 assert.equal(planAward(ledger(0),1,333,20).afterPenalty,266);
 assert.equal(planAward(ledger(0),1,999,40).afterPenalty,599);
 assert.equal(multiclassXpPenalty({fighter:12},BASE,'elf').percent,0,'single class');
});

test('unverified inputs need a DM ruling only when they change the result',()=>{
 // Race without a recorded favored class.
 assert.equal(favoredClassFor('goliath'),null);
 const unknown=multiclassXpPenalty({wizard:5,rogue:3},BASE,'goliath');
 assert.deepEqual([unknown.percent,unknown.review,unknown.options,unknown.reasons],[null,true,[0,20],['favored-class-unknown']]);
 assert.deepEqual(multiclassXpPenalty({wizard:4,rogue:3},BASE,'goliath'),{...multiclassXpPenalty({wizard:4,rogue:3},BASE,'goliath'),percent:0,review:false});
 // Prestige classes (XP-001): the owner's campaign ruling says they do not
 // count, so fighter 6/assassin 1 has no penalty and needs no DM ruling.
 const kinds={...BASE,assassin:'prestige',duelist:'prestige',homebrew:'custom'};
 assert.deepEqual(experienceRules.multiclassPenalty.prestigeClasses,{...experienceRules.multiclassPenalty.prestigeClasses,count:false,basis:'campaign-ruling',decidedBy:'owner',issue:'XP-001'});
 assert.equal(multiclassXpPenalty({rogue:6,assassin:1},kinds,'halfling').percent,0);
 const prestige=multiclassXpPenalty({fighter:6,assassin:1},kinds,'halfling');
 assert.deepEqual([prestige.percent,prestige.review,prestige.excludedPrestige],[0,false,['assassin']]);
 // Leaving the prestige class out can change the highest class: human
 // rogue 8/fighter 3/duelist 9 -> duelist ignored, rogue favored, fighter
 // alone: no penalty. Dwarf rogue 8/wizard 3/duelist 9: wizard lags, -20%.
 assert.equal(multiclassXpPenalty({rogue:8,fighter:3,duelist:9},kinds,'human').percent,0);
 assert.deepEqual(multiclassXpPenalty({rogue:8,wizard:3,duelist:9},kinds,'dwarf').lagging,['wizard']);
 // The ruling is data: invalid shapes are rejected.
 assert.notDeepEqual(validateExperienceRules({...experienceRules,multiclassPenalty:{...experienceRules.multiclassPenalty,prestigeClasses:{count:'no'}}}),[]);
 assert.deepEqual(multiclassXpPenalty({fighter:6,homebrew:1},kinds,'dwarf').options,[0],'favored fighter leaves one class');
 assert.deepEqual(multiclassXpPenalty({rogue:6,homebrew:1},kinds,'dwarf').reasons,['custom-class-treatment']);
 // Class kinds from class data.
 assert.equal(penaltyClassKind(R.getClass('fighter')),'base');
 assert.equal(penaltyClassKind({...R.getClass('scout'),id:'scout'}),'base');
 assert.equal(penaltyClassKind({...R.getClass('expert'),id:'expert'}),'base','DMG NPC class');
 assert.equal(penaltyClassKind({...R.getClass('assassin'),id:'assassin'}),'prestige');
 assert.equal(penaltyClassKind({id:'x',custom:true}),'custom');
});

test('spending XP may not cost a level; pending-level XP may be spent (PHB pp. 88, 140)',()=>{
 assert.deepEqual(planSpend(ledger(3500),3,500),{valid:true,applied:-500,floor:3000,spare:500,before:3500,after:3000});
 const over=planSpend(ledger(3500),3,501);
 assert.equal(over.valid,false);
 assert.match(over.reason,/Only 500 XP can be spent/);
 assert.equal(planSpend(ledger(6500),3,3500).valid,true,'XP for the next level may be spent instead');
 assert.equal(planSpend(ledger(3500),3,0).valid,false);
 assert.equal(planSpend(ledger(2000),3,1).valid,false,'below the current level nothing can be spent');
});

test('DM corrections set a new total; ledger helpers keep entries valid',()=>{
 assert.deepEqual(planAdjust(ledger(3000),1500),{valid:true,applied:-1500,before:3000,after:1500});
 assert.equal(planAdjust(ledger(3000),3000).valid,false);
 assert.equal(planAdjust(ledger(3000),-1).valid,false);
 assert.equal(planAdjust(ledger(3000),'').valid,false);
 const exp=appendEntry(startTracking(1000,{id:'s',at:1,ecl:2}),{id:'a',at:2,kind:'award',amount:300,note:'x'.repeat(900)});
 assert.equal(exp.entries[1].note.length,500);
 assert.deepEqual(experienceImportErrors(exp),[]);
 assert.throws(()=>appendEntry(exp,{kind:'start',amount:1}));
 assert.throws(()=>appendEntry(exp,{kind:'award',amount:1.5}));
 assert.throws(()=>startTracking(-1));
});

test('status: untracked, ready, pending levels and XP below the current level',()=>{
 assert.deepEqual(experienceStatus(undefined,3),{tracked:false,ecl:3});
 const s=experienceStatus(ledger(4500),3);
 assert.deepEqual([s.total,s.current,s.next,s.toNext,s.ready,s.progress,s.issues],[4500,3000,6000,1500,false,0.5,[]]);
 assert.equal(experienceStatus(ledger(6000),3).ready,true);
 assert.deepEqual(experienceStatus(ledger(15000),3).issues.map(i=>i.code),['several-levels-pending']);
 assert.deepEqual(experienceStatus(ledger(2000),3).issues.map(i=>i.code),['below-current-level']);
 assert.equal(experienceStatus(ledger(500000),31).next,496000);
});

test('characters: ECL includes level adjustment; existing characters stay untracked',()=>{
 const old=character(['fighter','fighter']);
 assert.equal(R.experienceReport(old).tracked,false);
 assert.deepEqual(R.derive(old).hpMax,R.derive({...old,experience:ledger(1000)}).hpMax);
 const goliath=character(['barbarian'],{raceId:'goliath',experience:ledger(1000)});
 const g=R.experienceReport(goliath);
 assert.equal(g.ecl,R.derive(goliath).ecl);
 assert.deepEqual([g.ecl,g.current,g.next,g.ready],[2,1000,3000,false]);
 const human=R.experienceReport(character(['wizard','wizard','wizard','wizard','wizard','rogue','rogue','rogue','fighter'],{experience:ledger(36000)}));
 assert.deepEqual([human.penalty.percent,human.penalty.lagging,human.ready],[20,['fighter'],false]);
 const prestige=R.experienceReport(character(['fighter','fighter','fighter','fighter','fighter','fighter','duelist'],{raceId:'halfling',experience:ledger(21000)}));
 assert.deepEqual([prestige.classKinds.duelist,prestige.penalty.review,prestige.penalty.percent,prestige.penalty.excludedPrestige],['prestige',false,0,['duelist']]);
 const custom=[{id:'custom-class-hb',kind:'class',name:'Homebrew',classData:{id:'custom-class-hb',name:'Homebrew',hitDie:8,skillPoints:2,goodSaves:['fort'],classSkills:[],babRate:1}}];
 assert.equal(R.experienceReport(character(['fighter','custom-class-hb'],{experience:ledger(1000)}),custom).classKinds['custom-class-hb'],'custom');
});

test('saved characters: import keeps a valid XP history and rejects a broken one',()=>{
 const valid=character(['fighter'],{experience:appendEntry(startTracking(0,{id:'s',at:1,ecl:1}),{id:'a',at:2,kind:'award',amount:800,award:{base:800,penaltyPercent:0,penaltyBasis:'rule',afterPenalty:800,capped:false,lost:0}})});
 assert.deepEqual(R.validateImport(valid).experience,valid.experience);
 assert.equal(R.validateImport(character(['fighter'])).experience,undefined);
 for(const experience of [{},[],{entries:[]},{entries:[{kind:'award',amount:5}]},{entries:[{kind:'start',amount:5},{kind:'start',amount:5}]},{entries:[{kind:'start',amount:100},{kind:'spend',amount:-200}]},{entries:[{kind:'start',amount:1.5}]},{entries:[{kind:'start',amount:0},{kind:'award',amount:-5}]},{entries:[{kind:'start',amount:0,note:5}]},{entries:[{kind:'start',amount:0,award:{x:{}}}]}])
  assert.throws(()=>R.validateImport(character(['fighter'],{experience})),/Invalid experience point data/,JSON.stringify(experience));
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(r=>setTimeout(r,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);
function setValue(w,el,value){const proto=el.tagName==='SELECT'?w.HTMLSelectElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));}

async function open(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 return {w,d:w.document,stored:()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0]};
}

test('the sheet starts XP tracking, awards with the multiclass penalty and spends within the limit',async t=>{
 const ch={...character(['wizard','wizard','wizard','wizard','wizard','rogue','rogue','rogue','fighter'],{raceId:'human'}),id:'xp-fixture',hp:30};
 const {w,d,stored}=await open(t,ch);
 await until(()=>button(d,'Open character sheet'),'character card');button(d,'Open character sheet').click();
 const strip=await until(()=>d.querySelector('[aria-label="Experience points"]'),'XP strip');
 assert.match(strip.textContent,/not tracked/);
 button(d,'Track XP').click();
 const start=await until(()=>d.querySelector('[aria-label="Current XP total"]'),'start field');
 assert.equal(start.value,'36000','defaults to the minimum for ECL 9');
 setValue(w,start,'40000');
 button(d,'Start tracking').click();
 await until(()=>stored().experience,'saved ledger');
 assert.deepEqual(stored().experience.entries.map(e=>[e.kind,e.amount]),[['start',40000]]);
 await until(()=>/40,000 XP/.test(d.querySelector('[aria-label="Experience points"]').textContent),'tracked strip');
 assert.match(d.querySelector('[aria-label="Experience points"]').textContent,/5,000 XP to ECL 10 at 45,000/);
 button(d,'Manage XP').click();
 const award=await until(()=>d.querySelector('[aria-label="XP awarded"]'),'award field');
 assert.match(d.querySelector('.modal').textContent,/Multiclass XP penalty −20%.*Fighter is more than one level below/);
 setValue(w,award,'1200');
 await until(()=>/New total 40,960 XP/.test(d.querySelector('.xp-preview')?.textContent||''),'award preview');
 setValue(w,d.querySelector('[aria-label="XP note"]'),'Sunless Citadel');
 button(d,'Award XP').click();
 await until(()=>stored().experience.entries.length===2,'award saved');
 const entry=stored().experience.entries[1];
 assert.deepEqual([entry.kind,entry.amount,entry.note,entry.award.base,entry.award.penaltyPercent,entry.award.penaltyBasis],['award',960,'Sunless Citadel',1200,20,'rule']);
 button(d,'Manage XP').click();
 await until(()=>button(d,'Spend'),'spend mode');button(d,'Spend').click();
 const spend=await until(()=>d.querySelector('[aria-label="XP to spend"]'),'spend field');
 setValue(w,spend,'5000');
 await until(()=>/Only 4,960 XP can be spent/.test(d.querySelector('.modal').textContent),'spend limit');
 assert.equal(button(d,'Spend XP').disabled,true);
 setValue(w,spend,'500');
 await until(()=>!button(d,'Spend XP').disabled,'spend enabled');
 button(d,'Spend XP').click();
 await until(()=>stored().experience.entries.length===3,'spend saved');
 assert.deepEqual(stored().experience.entries.map(e=>e.amount),[40000,960,-500]);
});

test('level up asks for the DM when XP is short and shows readiness on the card and sheet',async t=>{
 const ch={...character(['fighter','fighter'],{raceId:'dwarf',experience:ledger(2500)}),id:'xp-level',hp:20};
 const {w,d,stored}=await open(t,ch);
 await until(()=>button(d,'Open character sheet'),'character card');
 assert.equal(d.querySelector('.card-ready'),null);
 button(d,'Open character sheet').click();
 await until(()=>button(d,'Level up'),'level up button');button(d,'Level up').click();
 await until(()=>/ECL 3 needs 3,000 XP \(500 more/.test(d.querySelector('.modal')?.textContent||''),'XP warning');
 assert.equal(button(d,'Continue').disabled,true);
 const allow=d.querySelector('[aria-label="My DM allows this level without the XP"]');
 allow.click();
 await until(()=>!button(d,'Continue').disabled,'DM override enables continue');
 d.querySelector('[aria-label="Close dialog"]').click();
 // Award enough XP: the strip and the character card show readiness.
 await until(()=>button(d,'Manage XP'),'manage');button(d,'Manage XP').click();
 setValue(w,await until(()=>d.querySelector('[aria-label="XP awarded"]'),'award'),'600');
 button(d,'Award XP').click();
 await until(()=>d.querySelector('.xp-ready'),'ready badge');
 assert.equal(stored().experience.entries.at(-1).amount,600);
 button(d,'Level up').click();
 await until(()=>/3,100 XP: enough for ECL 3/.test(d.querySelector('.modal')?.textContent||''),'ready notice');
 assert.equal(d.querySelector('[aria-label="My DM allows this level without the XP"]'),null);
 d.querySelector('[aria-label="Close dialog"]').click();
 button(d,'All characters').click();
 await until(()=>d.querySelector('.card-ready'),'card badge');
});

test('an uncertain multiclass penalty is awarded only after the DM ruling is chosen',async t=>{
 const ch={...character(['wizard','wizard','wizard','wizard','wizard','rogue','rogue','rogue'],{raceId:'goliath',experience:ledger(36000)}),id:'xp-ruling',hp:30};
 const {w,d,stored}=await open(t,ch);
 await until(()=>button(d,'Open character sheet'),'character card');button(d,'Open character sheet').click();
 await until(()=>button(d,'Manage XP'),'manage');button(d,'Manage XP').click();
 setValue(w,await until(()=>d.querySelector('[aria-label="XP awarded"]'),'award'),'1000');
 await until(()=>/needs a DM ruling.*favored class of this race is not recorded.*0% or 20%/.test(d.querySelector('.modal').textContent),'ruling notice');
 assert.equal(button(d,'Award XP').disabled,true);
 setValue(w,d.querySelector('[aria-label="DM ruling on the multiclass penalty"]'),'20');
 await until(()=>/New total 36,800 XP/.test(d.querySelector('.xp-preview')?.textContent||''),'preview with ruling');
 button(d,'Award XP').click();
 await until(()=>stored().experience.entries.length===2,'saved');
 assert.deepEqual([stored().experience.entries[1].amount,stored().experience.entries[1].award.penaltyBasis],[800,'dm-ruling']);
 button(d,'Manage XP').click();
 await until(()=>/−20% multiclass penalty \(DM ruling\) = 800/.test(d.querySelector('.xp-history')?.textContent||''),'history explains the ruling');
});

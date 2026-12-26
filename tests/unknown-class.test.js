import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';

// DATA-001: a class ID missing from the catalog is named as unknown and, by
// the owner's decision of 25 Dec 2026, contributes nothing to the character's
// values. The saved levels stay unchanged, so restoring the class restores
// every value.

const abilities={str:14,dex:12,con:13,int:10,wis:10,cha:8};
const levels=ids=>ids.map((classId,i)=>({classId,hpRoll:i===0?10:6,intAtLevel:10,skills:{}}));
const character=(ids,extra={})=>({...R.defaultCharacter(),id:'c-'+ids.join('-'),name:'Test',raceId:'human',baseAbilities:abilities,levels:levels(ids),hp:20,...extra});
const customClass={id:'custom-bladesinger',kind:'class',name:'Bladesinger (house)',custom:true,classData:{id:'custom-bladesinger',name:'Bladesinger (house)',hitDie:8,skillPoints:4,goodSaves:['ref'],babRate:0.75,classSkills:['tumble','jump'],custom:true,referenceId:'custom-bladesinger'}};

test('known classes resolve exactly as before',()=>{
 for(const id of ['fighter','wizard','duelist','sybil','warlock']){
  const c=R.getClass(id);
  assert.equal(c,R.allClasses()[id],id);
  assert.notEqual(c.unknown,true,id);
 }
 assert.equal(R.getClass('custom-bladesinger',[customClass]).name,'Bladesinger (house)');
 assert.deepEqual(R.unknownClassLevels(character(['fighter','wizard','fighter'])),[]);
 assert.deepEqual(R.derive(character(['fighter','wizard'])).unknownClassLevels,[]);
});

test('an unknown class is named as unknown and carries no class data',()=>{
 const u=R.getClass('lost-class');
 assert.equal(u.unknown,true);
 assert.equal(u.id,'lost-class');
 assert.equal(u.name,'Unknown class (lost-class)');
 assert.equal(u.referenceId,null,'opens no rules entry');
 assert.equal(u.hitDie,null);
 assert.equal(u.skillPoints,null);
 assert.deepEqual(u.rows,[]);
 assert.deepEqual(u.classSkills,[]);
 assert.equal(u.core,false);
 for(const level of [1,2,5,20,25])assert.deepEqual(R.classRow('lost-class',level),{level,bab:0,fort:0,ref:0,will:0,special:'',slots:[],advance:false,dualAdvance:false},'level '+level);
 assert.equal(R.classLabel(character(['lost-class','lost-class','wizard'])),'Unknown class (lost-class) 2 / Wizard 1');
 const fighter=R.getClass('fighter');
 assert.equal(fighter.name,'Fighter','the shared Fighter record is not modified');
 assert.equal(fighter.rows.length,20);
});

test('unknown class levels add no base attack, saves or hit points but still count as character levels',()=>{
 const ch=character(['lost-class','lost-class','lost-class','wizard']),d=R.derive(ch);
 // The same character with only its known level, rolled the same way.
 const known=R.derive({...ch,levels:[{classId:'wizard',hpRoll:6,intAtLevel:10,skills:{}}]});
 assert.equal(d.bab,known.bab);
 assert.deepEqual(d.saves,known.saves);
 assert.equal(d.hpMax,known.hpMax,'only the wizard level counts: 6 + 1 Constitution');
 assert.equal(d.hpMax,7);
 assert.equal(d.level,4,'character level is unchanged');
 assert.deepEqual(d.unknownClassLevels,[1,2,3]);
 // Before this decision the placeholder computed these levels as Fighter.
 const asFighter=R.derive(character(['fighter','fighter','fighter','wizard']));
 assert.equal(asFighter.bab,3);
 assert.equal(d.bab,0);
 const fort=d.saveEvaluation.intrinsic.fort.find(r=>r.sourceId==='class:lost-class');
 assert.equal(fort.value,0,'the save explanation names the unknown class with 0');
 assert.match(fort.source,/^Unknown class \(lost-class\) 3 base save$/);
});

test('unknown class levels add no skill points, class skills or bonus feat slots',()=>{
 const ch=character(['lost-class','lost-class','lost-class','wizard']);
 for(let i=0;i<3;i++)assert.equal(R.skillBudget(ch,i),0,'skill budget level '+(i+1));
 assert.ok(R.validation(ch).some(x=>x.includes('skill-point data for lost-class is unavailable; review required')));
 for(const s of ['climb','tumble','spellcraft','jump'])assert.equal(R.classSkill('lost-class',s),false,s);
 assert.equal(R.featSlots(character(['lost-class','lost-class'])).class,0,'no Fighter bonus feats');
 // A custom class is looked up with its definition, not as an unknown class.
 assert.equal(R.featSlots(character(['fighter','custom-bladesinger']),[customClass]).class,0);
});

test('casting and invoking advancement recorded on an unknown class level is not counted',()=>{
 const ch=character(['wizard','wizard','wizard','lost-class']);
 ch.levels[3].advance=['wizard'];
 assert.equal(R.derive(ch).casterLevels.wizard,3);
 assert.deepEqual(ch.levels[3].advance,['wizard'],'the saved choice is kept');
 const warlock=character(['warlock','warlock','lost-class']);
 warlock.levels[2].advance=['warlock'];
 assert.equal(R.invokerStats(warlock,'warlock').level,2);
});

test('the multiclass XP penalty treats an unknown class as unknown, not as a base class',()=>{
 const ledger={entries:[{id:'s',kind:'start',amount:6000}]};
 const report=R.experienceReport(character(['wizard','wizard','wizard','lost-class'],{experience:ledger}));
 assert.equal(report.classKinds['lost-class'],'unknown');
 assert.equal(report.classKinds.wizard,'base');
});

test('restoring the class restores every value, and the saved character is not changed',()=>{
 const ch=character(['fighter','custom-bladesinger','custom-bladesinger']),before=structuredClone(ch);
 const lost=R.derive(ch,[]),restored=R.derive(ch,[customClass]);
 assert.deepEqual(lost.unknownClassLevels,[2,3]);
 assert.deepEqual(restored.unknownClassLevels,[]);
 assert.ok(restored.hpMax>lost.hpMax);
 assert.ok(restored.bab>lost.bab);
 assert.equal(lost.hpMax,11,'fighter level only: 10 + 1 Constitution');
 assert.equal(restored.hpMax,11+7+7);
 R.validation(ch,[]);R.featSlots(ch,[]);R.experienceReport(ch,[]);
 assert.deepEqual(ch,before,'derivation does not change saved data');
});

test('validation names the unknown class, the affected levels and what they no longer add',()=>{
 const w=R.validation(character(['fighter','lost-class','wizard','lost-class']));
 const hit=w.filter(x=>x.includes('not in the class catalog'));
 assert.equal(hit.length,1);
 assert.match(hit[0],/^Character levels 2, 4: class "lost-class" is not in the class catalog/);
 assert.match(hit[0],/They add no base attack, saves, hit points, skill points, class skills, bonus feats or class features until the class is restored or the DM corrects the class history; the saved levels and hit die rolls are kept\.$/);
 const single=R.validation(character(['other-lost']));
 assert.ok(single.some(x=>x.startsWith('Character level 1: class "other-lost"')&&x.includes('It adds no base attack')));
 assert.ok(!R.validation(character(['fighter','wizard'])).some(x=>x.includes('not in the class catalog')));
 assert.deepEqual(R.unknownClassLevels(character(['fighter','lost-class','wizard','lost-class'])),[{classId:'lost-class',levels:[2,4]}]);
});

test('a deleted custom class is reported; with its definition present it is not',()=>{
 const ch=character(['fighter','custom-bladesinger']);
 assert.equal(R.getClass('custom-bladesinger',[customClass]).unknown,undefined);
 assert.deepEqual(R.unknownClassLevels(ch,[customClass]),[]);
 assert.ok(!R.validation(ch,[customClass]).some(x=>x.includes('not in the class catalog')));
 assert.deepEqual(R.unknownClassLevels(ch,[]),[{classId:'custom-bladesinger',levels:[2]}]);
 assert.ok(R.validation(ch,[]).some(x=>x.includes('"custom-bladesinger" is not in the class catalog')));
});

test('level up offers the latest known class, never an unknown one',()=>{
 assert.equal(R.levelUpClass(character(['fighter','wizard'])),'wizard');
 assert.equal(R.levelUpClass(character(['wizard','lost-class'])),'wizard');
 assert.equal(R.levelUpClass(character(['fighter','custom-bladesinger']),[customClass]),'custom-bladesinger');
 assert.equal(R.levelUpClass(character(['lost-class'])),R.CORE_CLASSES[0]);
});

test('object prototype names are never treated as classes',()=>{
 for(const id of ['constructor','toString','__proto__','hasOwnProperty']){
  const c=R.getClass(id);
  assert.equal(typeof c,'object',id);
  assert.equal(c.unknown,true,id);
  assert.equal(c.hitDie,null,id);
 }
});

test('character import still rejects classes that are not available',()=>{
 assert.throws(()=>R.validateImport(character(['lost-class'])),/Invalid or unavailable class level/);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const pause=()=>new Promise(r=>setTimeout(r,25));
async function until(fn,label){for(let i=0;i<200;i++){const v=fn();if(v)return v;await pause();}throw Error('Timed out: '+label);}
const norm=s=>s.replace(/\s+/g,' ').trim();
const button=(doc,label)=>[...doc.querySelectorAll('button')].find(b=>norm(b.textContent)===label||norm(b.textContent).startsWith(label+' '));

function openApp(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...a)=>errors.push(a.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(bundle.outputFiles[0].text);
 return {w,doc:w.document,stored:()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0]};
}

test('app: a character with a deleted custom class opens, shows what is not counted and keeps its data',async t=>{
 const ch={...character(['fighter','custom-bladesinger']),id:'orphan',name:'Orphaned Blade',hp:17};
 const {w,doc,stored}=openApp(t,ch);
 await until(()=>button(doc,'Open character sheet'),'character card');
 button(doc,'Open character sheet').click();
 await until(()=>doc.body.textContent.includes('Unknown class (custom-bladesinger)'),'sheet names the unknown class');
 assert.ok(!/Fighter 2\b/.test(doc.querySelector('.character-heading')?.textContent||''),'not shown as Fighter 2');
 assert.match(doc.body.textContent,/17\s*\/\s*11/,'current HP is kept; maximum counts only the fighter level');
 button(doc,'Features & feats').click();
 await until(()=>[...doc.querySelectorAll('.review-list p')].some(p=>p.textContent.includes('"custom-bladesinger" is not in the class catalog')&&p.textContent.includes('It adds no base attack')),'build review warning');
 const section=[...doc.querySelectorAll('.class-feature-section')].find(s=>s.textContent.includes('Unknown class (custom-bladesinger)'));
 assert.match(section.textContent,/Not in the class catalog; adds nothing until restored/);
 assert.equal(section.querySelectorAll('li').length,0,'no class features listed');
 assert.ok(![...section.querySelectorAll('button')].some(b=>/Read class rules/.test(b.textContent)),'no rules link');
 // Edit character: the class history shows the unknown class as itself and saving keeps the level.
 await until(()=>button(doc,'Edit'),'edit button');button(doc,'Edit').click();
 const select=await until(()=>doc.querySelector('.class-plan-level:nth-child(2) select'),'class plan select');
 assert.equal(select.value,'custom-bladesinger');
 assert.equal(select.selectedOptions[0].textContent,'Unknown class (custom-bladesinger)');
 assert.equal(select.selectedOptions[0].disabled,true);
 assert.match(doc.querySelector('.class-plan-level:nth-child(2)').textContent,/not in the class catalog; this level adds nothing until the class is restored/);
 button(doc,'Save changes').click();
 await until(()=>!doc.querySelector('.class-plan'),'dialog closed');
 const saved=stored();
 assert.deepEqual(saved.levels.map(l=>[l.classId,l.hpRoll]),[['fighter',10],['custom-bladesinger',6]],'saved class IDs and hit die rolls are kept');
 // Level up offers the fighter, not the unknown class, and does not fail.
 await until(()=>button(doc,'Level up'),'level up button');button(doc,'Level up').click();
 const levelSelect=await until(()=>[...doc.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='duelist')),'level-up class select');
 assert.equal(levelSelect.value,'fighter');
 assert.match(doc.body.textContent,/Hit die result \(d10\)/);
 await pause();
 assert.equal(w.localStorage.getItem('arcanum35-v1').includes('"custom-bladesinger"'),true);
});

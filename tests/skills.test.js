import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {createSkillEvaluation,evaluateSkill,skillRoll,SKILL_GROUPS} from '../src/engine/skills.js';
import {modifierInputErrors} from '../src/engine/modifier-input.js';
import rules from '../src/rules-data/skills.json' with {type:'json'};
const character=()=>({...R.defaultCharacter(),name:'Skill fixture',baseAbilities:{str:14,dex:16,con:12,int:14,wis:10,cha:8},levels:[{classId:'rogue',hpRoll:6,intAtLevel:14,skills:{'open-lock':4,climb:4,tumble:1}}]});
const effect=(value,type='untyped',extra={})=>({name:'Skill '+value,bonuses:[{stat:'skill:climb',value,type,...extra}]});
const evaluation=(c,id='climb')=>R.derive(c).skillEvaluation[id];
const equip=(id,extra={})=>({...R.equipCatalog.find(i=>i.id===id),instanceId:id,quantity:1,equipped:true,...extra});
// Expected figures are arithmetic from PHB 62–67, 77, 80, 84, 122–123.
// They are not snapshots generated from the evaluator under test.
test('trained skill checks use ranks plus effective key ability and preserve fractional purchases',()=>{
 const c=character();c.levels[0].skills['open-lock']=3.5;const before=structuredClone(c),d=R.derive(c);assert.equal(d.skills['open-lock'].total,6);assert.equal(d.skills.climb.total,6);assert.deepEqual(c,before);
});
test('untrained usable skills include ability and bonuses without granting ranks',()=>{
 const c=character();c.effects=[effect(3,'competence',{stat:'skill:balance'})];const d=R.derive(c);assert.equal(d.skills.balance.total,6);assert.equal(d.skills.balance.ranks,0);assert.equal(d.skills.balance.canRoll,true);
});
test('trained-only requires one full actual rank; a large check bonus cannot train',()=>{
 const c=character();c.levels[0].skills['disable-device']=.5;c.effects=[effect(20,'competence',{stat:'skills'})];let d=R.derive(c);assert.equal(d.skills['disable-device'].canRoll,false);assert.match(d.skills['disable-device'].restriction,/at least 1/);c.levels[0].skills['disable-device']=1;assert.equal(R.derive(c).skills['disable-device'].canRoll,true);
});
test('limited untrained Knowledge and Sleight of Hand uses are explicitly withheld for manual adjudication',()=>{
 const c=character();for(const id of ['knowledge-arcana','sleight-of-hand']){const e=evaluation(c,id),t=evaluateSkill(e);assert.equal(t.canRoll,false);assert.match(t.limitation,/Limited untrained uses/);assert.throws(()=>skillRoll(e,{},R.rollDice('1d20'+R.signed(t.total),()=>0)),/Requires/);}
});
test('armor and shield ACP add independently; Swim doubles both; Open Lock is unaffected',()=>{
 const c=character();c.inventory=[equip('gear-chainmail'),equip('gear-shield-heavy-steel')];assert.equal(c.inventory[1].acp,-2);const d=R.derive(c);assert.equal(d.skills.climb.total,-1);assert.equal(d.skills.swim.total,-12);assert.equal(d.skills['open-lock'].total,7);assert.equal(d.skills.climb.armor,-7);assert.equal(d.skills.climb.modifiers.filter(m=>m.applied&&m.component==='armor').length,2);
});
test('armor maximum DEX never caps skill ability; explicit nonproficiency extends ACP to Dex skills once',()=>{
 const c=character();c.inventory=[equip('gear-chainmail',{maxDex:0,proficient:false})];const d=R.derive(c);assert.equal(d.skills['open-lock'].ability,3);assert.equal(d.skills['open-lock'].total,2);assert.equal(d.skills.climb.armor,-5);
});
test('Ride fast mount applies ACP only to the selected task and context rolls agree',()=>{
 const c=character();c.inventory=[equip('gear-chainmail')];const e=evaluation(c,'ride');assert.equal(evaluateSkill(e).total,3);const t=evaluateSkill(e,{task:'fast-mount'});assert.equal(t.total,-2);const r=skillRoll(e,{task:'fast-mount'},R.rollDice('1d20-2',()=>.5));assert.deepEqual(r.trace,t);assert.equal(r.total,9);assert.equal(evaluateSkill(e).total,3);assert.throws(()=>evaluateSkill(e,{task:'unknown'}),/Unsupported/);
});
test('Tumble is withheld when armor reduces movement, without changing rank storage',()=>{
 const c=character();c.inventory=[equip('gear-chainmail')];assert.equal(R.derive(c).skills.tumble.canRoll,false);c.raceId='dwarf';assert.equal(R.derive(c).skills.tumble.canRoll,true);assert.equal(c.levels[0].skills.tumble,1);
});
test('verified unconditional synergy needs 5 actual ranks rather than check bonuses',()=>{
 const c=character();c.levels[0].skills.tumble=4.5;c.effects=[effect(10,'competence',{stat:'skill:tumble'})];assert.equal(R.derive(c).skills.balance.total,3);c.levels[0].skills.tumble=5;const d=R.derive(c);assert.equal(d.skills.balance.total,5);assert.equal(d.skills.jump.total,4);assert.ok(d.skills.balance.modifiers.some(m=>m.applied&&m.sourceId==='synergy:tumble'&&m.sourceRef.pdfPage===66));
});
test('separate synergies to Diplomacy stack but conditional synergies are not generalized',()=>{
 const c=character();c.levels[0].skills={bluff:5,'sense-motive':5,'knowledge-nobility-and-royalty':5,'use-rope':5};const d=R.derive(c);assert.equal(d.skills.diplomacy.total,5);assert.equal(d.skills.climb.total,2);
});
test('typed bonuses use shared highest/worst stacking across general, group and specific targets',()=>{
 const c=character();c.effects=[effect(2,'competence',{stat:'skills'}),effect(4,'competence',{stat:'skill-group:strength'}),effect(3,'competence'),effect(-1,'luck'),effect(-3,'luck'),effect(2,'insight')];const t=evaluateSkill(evaluation(c));assert.equal(t.total,9);assert.equal(t.modifiers.filter(m=>!m.applied&&m.reason.startsWith('Does not stack')).length,3);assert.equal(R.derive(c).skills.listen.total,2);
});
test('untyped same-source duplicates suppress; distinct circumstances and penalties stack',()=>{
 const c=character();c.effects=[effect(2,'untyped',{sourceId:'same'}),effect(4,'untyped',{sourceId:' SAME '}),effect(1,'untyped',{sourceId:'different'}),effect(2,'circumstance',{circumstanceId:'tool'}),effect(3,'circumstance',{circumstanceId:'help'}),effect(-2,'untyped',{sourceId:'difficulty'})];const t=evaluateSkill(evaluation(c));assert.equal(t.total,14);assert.match(t.modifiers.find(m=>m.sourceId==='same').reason,/Does not stack/);
});
test('conditions and matching skill facts activate while unrelated context facts remain excluded',()=>{
 const c=character();c.effects=[effect(3,'luck',{condition:'prone'}),effect(2,'insight',{when:{check:'skill',skill:'climb',task:'ordinary'}}),effect(20,'morale',{when:{againstPoison:true}})];assert.equal(R.derive(c).skills.climb.total,8);c.conditions=['prone'];const t=evaluateSkill(evaluation(c));assert.equal(t.total,11);assert.match(t.modifiers.find(m=>m.value===20).reason,/Context requirement not met/);
});
test('effect, row, item and target activation all preserve source-aware inactive explanations',()=>{
 const c=character();c.effects=[{...effect(3),active:false},effect(5,'luck',{active:false}),effect(20,'insight',{stat:'skill:swim'})];c.inventory=[{name:'Skill item',quantity:1,kind:'gear',equipped:true,bonuses:[{stat:'skills',value:2,type:'competence',source:'Item source'}]}];const t=evaluateSkill(evaluation(c));assert.equal(t.total,8);assert.ok(t.modifiers.some(m=>m.reason==='Inactive source'));assert.ok(t.modifiers.some(m=>m.reason==='Targets a different skill or group'));c.inventory[0].equipped=false;c.effects[0].active=true;assert.equal(R.derive(c).skills.climb.total,9);
});
test('effective temporary ability effects, damage and drain update and restore check totals',()=>{
 const c=character(),base=R.derive(c);c.effects=[{name:'Dexterity',bonuses:[{stat:'dex',value:4,type:'enhancement'}]}];assert.equal(R.derive(c).skills['open-lock'].total,9);c.effects[0].active=false;assert.equal(R.derive(c).skills['open-lock'].total,base.skills['open-lock'].total);c.abilityLosses=[{ability:'dex',kind:'damage',amount:2,source:'Damage'},{ability:'dex',kind:'drain',amount:1,source:'Drain'}];assert.equal(R.derive(c).skills['open-lock'].total,5);assert.equal(c.baseAbilities.dex,16);
});
test('racial, size, speed and existing skill feats remain independently attributed',()=>{
 const c=character();c.raceId='halfling';c.feats=[{id:'a',name:'Athletic'},{id:'b',name:'Skill Focus',choice:'climb'},{id:'c',name:'Skill Focus',choice:'climb'}];const d=R.derive(c);assert.equal(d.skills.climb.total,12);assert.equal(d.skills.hide.total,8);assert.equal(d.skills.jump.total,-3);assert.equal(d.skills.climb.modifiers.filter(m=>m.source==='Skill Focus').length,1);
});
test('fear family and sickness penalties are applied once each through shared stacking',()=>{
 const c=character();c.conditions=['shaken','frightened','panicked','sickened'];assert.equal(R.derive(c).skills.climb.total,2);
});
test('actual skill rolls retain exactly the inspected trace and natural 1/20 have no automatic outcome',()=>{
 const c=character();c.effects=[effect(3,'luck')];const e=evaluation(c),t=evaluateSkill(e);for(const random of [()=>0,()=>.999]){const dice=R.rollDice('1d20'+R.signed(t.total),random),r=skillRoll(e,{},dice);assert.deepEqual(r.trace,t);assert.equal(r.total,r.d20+9);assert.match(r.outcome,/No automatic success or failure/);assert.equal(r.ranks,4);assert.equal(r.ability,2);}assert.throws(()=>skillRoll(e,{},R.rollDice('1d20+99',()=>0)),/does not match/);
});
test('legacy skill effects and new group metadata survive safe import without altering advancement or overrides',()=>{
 const c=character();c.effects=[effect(2,undefined,{stat:'skills',source:'Legacy'}),effect(3,'luck',{stat:'skill-group:dexterity',condition:'prone',sourceId:'ward',active:false})];delete c.effects[0].bonuses[0].type;const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.deepEqual(loaded.levels,c.levels);assert.deepEqual(loaded.baseAbilities,c.baseAbilities);assert.deepEqual(loaded.effects,c.effects);assert.equal(R.derive(loaded).skills.climb.total,8);assert.deepEqual(Object.keys(SKILL_GROUPS),['strength','dexterity','knowledge']);
});
test('invalid modifier data is rejected on import and cannot poison deterministic totals',()=>{
 const c=character();for(const b of [{value:NaN},{value:3.5},{type:'invented'},{condition:'invented'},{stat:'skill-group:invented'},{active:'yes'}]){assert.ok(modifierInputErrors({stat:'skills',type:'luck',value:2,...b},R.CONDITIONS.map(c=>c.id)).length);}c.effects=[effect(NaN)];assert.equal(R.derive(c).skills.climb.total,6);assert.throws(()=>R.validateImport(c),/Invalid/);
});
test('skill source page fingerprints and official errata member match accessible uploaded evidence',()=>{
 const book=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of rules.source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.sha256);assert.equal(rules.errata.member,'PHBErrata02172006.pdf');assert.match(book.pages[65].text,/at least 1 rank/);assert.match(book.pages[62].text,/not an automatic success/);assert.match(book.pages[79].text,/Armor check penalty applies/);
});

test('Hide uses its own size table rather than multiplying the nonlinear AC size modifier',()=>{
 const c=character(),skill=R.SKILLS.find(s=>s.id==='hide');for(const [size,expected] of [['Fine',16],['Diminutive',12],['Tiny',8],['Small',4],['Medium',0],['Large',-4],['Huge',-8],['Gargantuan',-12],['Colossal',-16]]){const e=createSkillEvaluation(c,{skill,ranks:{},ability:0,abilityScore:10,race:{id:'fixture',name:'Fixture',size},size:1,speed:30,conditions:[],hasFeat:()=>false});assert.equal(evaluateSkill(e).total,expected);}
});

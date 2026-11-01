import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {skillAdvancementRules as rules} from '../src/engine/skill-advancement.js';
const character=(classes=['fighter'],int=10,raceId='human')=>({...R.defaultCharacter(),name:'Advancement fixture',raceId,baseAbilities:{str:10,dex:10,con:10,int,wis:10,cha:10},levels:classes.map(classId=>({classId,hpRoll:4,intAtLevel:int,skills:{}}))});
const purchase=(c,levelIndex,skillId,extra={})=>R.validateSkillRankPurchase(c,{levelIndex,skillId,...extra});
// Expected budgets/costs/caps come from PHB 13, 58–59 and 62, not derived snapshots.
test('first character level uses fourfold class allowance, plus exactly four human points',()=>{
 assert.equal(R.skillBudget(character(['rogue'],14,'halfling'),0),40);assert.equal(R.skillBudget(character(['rogue'],14),0),44);assert.equal(R.skillBudget(character(['wizard'],16,'elf'),0),20);
});
test('new class level uses that class allowance and no additional first-level multiplier',()=>{
 const c=character(['fighter','rogue','wizard'],12);assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[16,10,4]);assert.equal(R.skillSummary(c).earned,30);
});
test('minimum class allowance applies before adding human racial points',()=>{
 assert.deepEqual(R.skillSummary(character(['wizard','wizard'],3,'elf')).levels.map(l=>l.earned),[4,1]);assert.deepEqual(R.skillSummary(character(['wizard','wizard'],3)).levels.map(l=>l.earned),[8,2]);
});
test('recorded Intelligence remains historical after permanent base increases and temporary enhancements',()=>{
 const c=character(['fighter','wizard'],10);c.baseAbilities.int=18;c.effects=[{name:'Fox enhancement',bonuses:[{stat:'int',type:'enhancement',value:4}]}];assert.equal(R.derive(c).abilities.int,22);assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[12,3]);c.levels[1].intAtLevel=18;assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[12,7]);
});
test('future skill point Intelligence includes inherent bonuses and drain, excluding enhancement and damage',()=>{
 const c=character(['wizard'],14);c.effects=[{name:'Inherent 2',bonuses:[{stat:'int',type:'inherent',value:2}]},{name:'Inherent 4',bonuses:[{stat:'int',type:'inherent',value:4}]},{name:'Enhancement',bonuses:[{stat:'int',type:'enhancement',value:6}]}];c.abilityLosses=[{ability:'int',kind:'damage',amount:3,source:'Damage'},{ability:'int',kind:'drain',amount:2,source:'Drain'}];const permanent=R.skillPointIntelligence(c);assert.equal(permanent.score,16);assert.equal(R.derive(c).abilities.int,19);assert.ok(permanent.trace.modifiers.some(m=>!m.applied&&m.type==='inherent'));assert.equal(permanent.trace.modifiers.some(m=>m.type==='damage'),false);c.levels.push({classId:'wizard',hpRoll:3,intAtLevel:permanent.score,skills:{}});assert.equal(R.skillBudget(c,1),6);assert.equal(R.skillBudget(c,0),20);
});
test('racial Intelligence and a same-level permanent ability increase apply to the new snapshot',()=>{
 const c=character(['fighter','fighter','fighter'],13,'half-orc');c.levels.forEach(l=>l.intAtLevel=11);c.baseAbilities.int=14;const score=R.skillPointIntelligence(c).score;assert.equal(score,12);c.levels.push({classId:'fighter',hpRoll:5,intAtLevel:score,skills:{},abilityIncrease:'int'});assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[8,2,2,3]);
});
test('one class-skill point buys one rank without a Pathfinder class skill bonus',()=>{
 let c=character();assert.deepEqual([purchase(c,0,'climb').cost,purchase(c,0,'climb').rankGain],[1,1]);c=R.adjustSkillPurchase(c,'climb',1,0);assert.equal(c.levels[0].skills.climb,1);assert.equal(R.skillSpent(c,0),1);assert.equal(R.derive(c).skills.climb.total,1);
});
test('cross-class points buy half ranks, preserving fractions without rounding the cap',()=>{
 let c=character(['fighter','fighter'],12);c=R.adjustSkillPurchase(c,'hide',1,0);assert.equal(c.levels[0].skills.hide,.5);assert.equal(R.skillSpent(c,0),1);assert.equal(R.maxRankAtLevel(c,'hide',1),2.5);assert.equal(R.derive(c).skills.hide.total,0);assert.equal(purchase(c,1,'hide',{points:4,ranks:2}).valid,true);
});
test('multiclass class history raises caps while later purchase costs use the advanced class only',()=>{
 const c=character(['fighter','wizard']);c.levels[0].skills.climb=4;const p=purchase(c,1,'climb');assert.equal(p.valid,true);assert.equal(p.classSkill,false);assert.equal(p.cost,2);assert.equal(p.rankGain,.5);assert.equal(p.maximum,5);const next=R.adjustSkillPurchase(c,'climb',1,1);assert.equal(R.ranksOf(next).climb,4.5);assert.equal(next.levels[0].skills.climb,4);
});
test('a cross-class skill becomes class-priced only at a class level that grants it',()=>{
 let c=character(['fighter','rogue']);c=R.adjustSkillPurchase(c,'hide',1,0);assert.equal(c.levels[0].skills.hide,.5);assert.equal(purchase(c,1,'hide').rankGain,1);c=R.adjustSkillPurchase(c,'hide',1,1);assert.equal(R.ranksOf(c).hide,1.5);assert.equal(R.skillSpent(c,1),1);assert.equal(R.maxRankAtLevel(c,'hide',0),2);assert.equal(R.maxRankAtLevel(c,'hide',1),5);
});
test('a future class cannot justify illegal earlier ranks',()=>{
 const c=character(['fighter','rogue']);c.levels[0].skills.hide=2;assert.equal(purchase(c,0,'hide').valid,false);assert.match(purchase(c,0,'hide').reason,/Level 1.*maximum 2/);assert.equal(purchase(c,1,'hide').valid,true);
});
test('earlier edits validate every later prefix and do not corrupt later legal purchases',()=>{
 const c=character(['fighter','fighter','rogue']);c.levels[0].skills.hide=2;c.levels[1].skills.hide=.5;assert.equal(R.adjustSkillPurchase(c,'hide',1,0),c);assert.equal(purchase(c,2,'hide').valid,true);assert.match(purchase(c,1,'hide').reason,/maximum 2.5/);
});
test('incorrect rank gain, claimed price and class identification are rejected with explanations',()=>{
 const c=character(['fighter','wizard']);assert.match(purchase(c,1,'climb',{claimedClassSkill:true}).reason,/cross-class.*wizard/);assert.match(purchase(c,1,'climb',{ranks:1}).reason,/incorrect purchase cost/);assert.match(purchase(c,1,'climb',{claimedCost:1}).reason,/2 points per rank/);assert.equal(purchase(c,1,'climb',{points:2,ranks:1,claimedClassSkill:false,claimedCost:2}).valid,true);
});
test('insufficient points at one level cannot be paid from another level',()=>{
 const c=character(['fighter','rogue'],3);c.levels[0].skills={climb:4,craft:4};assert.equal(R.skillBudget(c,0),8);assert.equal(R.skillBudget(c,1),5);assert.match(purchase(c,0,'jump').reason,/insufficient.*0 available/);assert.equal(purchase(c,1,'jump').valid,true);assert.equal(R.adjustSkillPurchase(c,'jump',1,0),c);
});
test('noninteger or malformed purchases are rejected while existing irregular records are preserved for review',()=>{
 const c=character();assert.equal(purchase(c,0,'climb',{points:.5}).valid,false);assert.equal(purchase(c,0,'invented').valid,false);c.levels[0].skills.climb=.5;const before=structuredClone(c),report=R.skillAdvancementReport(c);assert.ok(report.issues.some(i=>i.code==='purchase-cost'));assert.equal(purchase(c,0,'jump').valid,false);assert.deepEqual(c,before);const loaded=R.validateImport(c);assert.equal(loaded.levels[0].skills.climb,.5);
});
test('each advancement step reports its own budget, rank limit and exact cumulative purchases',()=>{
 const c=character(['fighter','rogue','wizard']);c.levels[0].skills={hide:2.5};c.levels[1].skills={hide:3};const r=R.skillAdvancementReport(c);assert.ok(r.issues.some(i=>i.level===1&&i.code==='rank-cap'));assert.ok(r.issues.some(i=>i.level===2&&i.code==='rank-cap'));assert.deepEqual(r.levels.map(l=>l.spent),[5,3,0]);assert.deepEqual(r.levels.map(l=>l.earned),[12,9,3]);
});
test('new advancement must spend its own points and old unspent or invalid legacy history is separately reported',()=>{
 const c=character(['fighter','wizard']);assert.match(R.skillAdvancementProblems(c,[],{fromLevel:1,requireSpent:true})[0],/Level 2: spend.*3/);c.levels[1].skills={spellcraft:3};assert.deepEqual(R.skillAdvancementProblems(c,[],{fromLevel:1,requireSpent:true}),[]);assert.ok(R.skillSummary(c).levels[0].remaining>0);
});
test('reducing recorded Intelligence after allocating points makes new-level completion invalid',()=>{
 let c=R.distributeSkillPoints(character(['fighter','fighter','fighter','fighter'],12));assert.deepEqual(R.skillAdvancementProblems(c,[],{requireSpent:true}),[]);c.levels[3].intAtLevel=10;assert.ok(R.skillAdvancementProblems(c,[],{fromLevel:3,requireSpent:true}).some(m=>/over budget/.test(m)));
});
test('missing historical Intelligence and allocation ledgers are never silently reconstructed',()=>{
 const c=character(['fighter','wizard']);delete c.levels[0].intAtLevel;delete c.levels[1].skills;const before=JSON.stringify(c),r=R.skillSummary(c);assert.equal(r.historyComplete,false);assert.ok(r.issues.some(i=>i.code==='int-history'));assert.ok(r.issues.some(i=>i.code==='rank-history'));assert.equal(purchase(c,0,'climb').valid,false);assert.equal(purchase(c,1,'spellcraft').valid,false);assert.equal(JSON.stringify(c),before);const loaded=R.validateImport(c);assert.equal(loaded.levels[0].intAtLevel,undefined);assert.equal(loaded.levels[1].skills,undefined);
});
test('explicit historical correction enables validation without changing any old rank allocations',()=>{
 const c=character();delete c.levels[0].intAtLevel;c.levels[0].skills.climb=1;assert.equal(purchase(c,0,'jump').valid,false);c.levels[0].intAtLevel=10;assert.equal(purchase(c,0,'jump').valid,true);assert.equal(c.levels[0].skills.climb,1);
});
test('existing Able Learner purchase exception and skill-trick costs remain intact',()=>{
 const c=character();c.feats=[{id:'feat-able-learner',name:'Able Learner'}];assert.equal(purchase(c,0,'spellcraft').rankGain,1);assert.equal(purchase(c,0,'spellcraft').maximum,2);c.levels[0].skills.spellcraft=1;c.skillTricks=[{id:'manual',name:'Existing trick',levelBought:0}];assert.equal(R.skillSummary(c).levels[0].spent,3);assert.ok(R.skillSummary(c).limitations.some(m=>m.includes('timing')));
});
test('six multiclass levels allocate independent budgets and survive persistence without recalculating skill checks incorrectly',()=>{
 const c=R.distributeSkillPoints(character(['rogue','fighter','wizard','wizard','fighter','rogue'],12)),loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.deepEqual(loaded.levels,c.levels);assert.deepEqual(R.skillAdvancementProblems(loaded,[],{requireSpent:true}),[]);assert.deepEqual(R.derive(loaded).skills,R.derive(c).skills);assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[40,4,4,4,4,10]);
});
test('unknown class data is a limitation rather than an invented fighter skill allowance',()=>{
 const c=character();c.levels[0].classId='unknown-class';const r=R.skillSummary(c);assert.ok(r.issues.some(i=>i.code==='class-data'));assert.equal(r.levels[0].earned,0);assert.equal(purchase(c,0,'climb').valid,false);
});
test('core class point allowances and represented class skill lists match the reviewed PHB catalog',()=>{
 const coreSkills=R.SKILLS.filter(s=>!['autohypnosis','knowledge-psionics','psicraft','use-psionic-device'].includes(s.id));for(const [id,rule] of Object.entries(rules.coreClasses)){assert.equal(R.getClass(id).skillPoints,rule.skillPoints);assert.deepEqual(coreSkills.filter(s=>R.classSkill(id,s.id)).map(s=>s.id),rule.classSkills);assert.equal(rule.status,'verified-against-uploaded-PHB');}assert.deepEqual(Object.values(rules.coreClasses).map(c=>c.skillPoints),[4,6,2,4,2,4,2,6,8,2,2]);
});
test('advancement source fingerprints identify the uploaded PHB evidence and applicable errata',()=>{
 const b=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of rules.source.pages)assert.equal(createHash('sha256').update(b.pages[p.pdfPage-1].text).digest('hex'),p.sha256);assert.match(b.pages[57].text,/including all permanent changes/);assert.match(b.pages[57].text,/not any temporary changes/);assert.match(b.pages[61].text,/can’t save them/);assert.equal(rules.errata.member,'PHBErrata02172006.pdf');
});

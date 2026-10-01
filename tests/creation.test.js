import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';

function character(classes,intelligence=12,raceId='human'){
 const c=R.defaultCharacter();
 return {...c,raceId,baseAbilities:{...c.baseAbilities,int:intelligence},levels:classes.map(classId=>({classId,hpRoll:R.getClass(classId).hitDie,intAtLevel:intelligence,skills:{}}))};
}
test('a sixth-level human fighter has 36 total points at INT 12, with 16 earned at first level',()=>{
 const c=character(Array(6).fill('fighter'));
 assert.deepEqual(R.skillSummary(c).levels.map(l=>l.earned),[16,4,4,4,4,4]);
 assert.equal(R.skillSummary(c).earned,36);
 assert.equal(R.skillSummary(c).remaining,36);
});
test('the first class and the order of Intelligence increases change the lifetime skill allowance',()=>{
 const rogueFirst=character(['rogue','fighter','fighter','fighter','fighter','fighter'],10);
 const fighterFirst=character(['fighter','rogue','fighter','fighter','fighter','fighter'],10);
 assert.equal(R.skillSummary(rogueFirst).earned,51);
 assert.equal(R.skillSummary(fighterFirst).earned,33);
 fighterFirst.levels.slice(3).forEach(l=>l.intAtLevel=12);
 assert.equal(R.skillSummary(fighterFirst).earned,36);
 assert.equal(R.skillBudget(fighterFirst,0),12);
});
test('multiclass selection uses the purchased class for cost and all preceding classes for caps',()=>{
 let c=character(['fighter','rogue'],10);
 c=R.adjustSkillPurchase(c,'hide',1,null);
 assert.equal(c.levels[0].skills.hide,undefined);
 assert.equal(c.levels[1].skills.hide,1);
 assert.equal(R.skillSummary(c).spent,1);
 c=R.adjustSkillPurchase(c,'hide',1,0);
 assert.equal(c.levels[0].skills.hide,0.5);
 assert.equal(R.ranksOf(c).hide,1.5);
});
test('buying an earlier rank cannot invalidate an intermediate cross-class cap',()=>{
 const c=character(['fighter','fighter','rogue'],10);
 c.levels[0].skills.hide=2;c.levels[1].skills.hide=0.5;
 assert.equal(R.canBuySkill(c,0,'hide'),false);
 assert.equal(R.adjustSkillPurchase(c,'hide',1,0),c);
 assert.equal(R.skillPurchaseLevel(c,'hide'),2);
});
test('allocating all six levels spends each separate budget and keeps every prefix legal',()=>{
 const c=R.distributeSkillPoints(character(['rogue','fighter','wizard','wizard','fighter','rogue']));
 assert.equal(R.skillSummary(c).remaining,0);
 assert.ok(R.skillSummary(c).levels.every(l=>l.spent===l.earned));
 for(let i=0;i<c.levels.length;i++)for(const [id,ranks] of Object.entries(R.ranksOf({...c,levels:c.levels.slice(0,i+1)})))assert.ok(ranks<=R.maxRankAtLevel(c,id,i));
 assert.ok(!R.validation(c).some(w=>/skill points|ranks exceed/.test(w)));
});
test('rank removal restores the point at the original level without changing another class budget',()=>{
 let c=character(['fighter','wizard'],10);
 c=R.adjustSkillPurchase(c,'spellcraft',1,0);
 c=R.adjustSkillPurchase(c,'spellcraft',1,1);
 c=R.adjustSkillPurchase(c,'spellcraft',-1,null);
 assert.equal(c.levels[0].skills.spellcraft,0.5);
 assert.equal(c.levels[1].skills.spellcraft,0);
 assert.equal(R.skillSummary(c).spent,1);
});
test('low Intelligence grants the one-point minimum before the human bonus and first-level multiplier',()=>{
 assert.equal(R.skillSummary(character(['fighter','fighter'],3,'human')).earned,10);
 assert.equal(R.skillSummary(character(['fighter','fighter'],3,'elf')).earned,5);
});

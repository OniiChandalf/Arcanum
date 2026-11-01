import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';

function character(classes=['fighter'],changes={}) {
  return {...R.defaultCharacter(),name:'Test',levels:classes.map((classId,i)=>({classId,hpRoll:i?4:R.getClass(classId).hitDie,intAtLevel:10,skills:{}})),...changes};
}
const effect=(bonuses)=>({id:R.uid(),name:'Test effect',active:true,bonuses});
const equipped=(id)=>({...R.equipCatalog.find(i=>i.id===id),instanceId:R.uid(),quantity:1,equipped:true});

test('negative ability modifiers round down and 3.5 point buy is nonlinear',()=>{
 assert.equal(R.mod(9),-1);assert.equal(R.mod(7),-2);
 assert.equal(R.pointCost({str:15,dex:14,con:13,int:12,wis:10,cha:8}),25);
 assert.equal(R.POINT_COST[18],16);
});
test('multiclass BAB and base saves use each individual class table',()=>{
 const d=R.derive(character(['fighter','wizard','wizard']));
 assert.equal(d.bab,2);assert.deepEqual(d.saves,{fort:2,ref:0,will:3});
});
test('racial adjustments, size, and racial save bonuses apply separately',()=>{
 const d=R.derive(character(['fighter'],{raceId:'halfling'}));
 assert.equal(d.abilities.str,8);assert.equal(d.abilities.dex,12);
 assert.equal(d.ac,12);assert.equal(d.saves.fort,3);assert.equal(d.saves.ref,2);
});
test('first-level skill points multiply the human bonus too; Intelligence is historical',()=>{
 const c=character(['fighter','wizard'],{baseAbilities:{str:10,dex:10,con:10,int:20,wis:10,cha:10}});
 assert.equal(R.skillBudget(c,0),12);assert.equal(R.skillBudget(c,1),3);
 c.levels[1].intAtLevel=16;assert.equal(R.skillBudget(c,1),6);
});
test('cross-class purchases cost two points per rank, but multiclass class-skill caps use total level',()=>{
 const c=character(['fighter','wizard']);c.levels[1].skills={climb:1,spellcraft:2};
 assert.equal(R.skillSpent(c,1),4);assert.equal(R.maxRank(c,'climb'),5);assert.equal(R.maxRank(c,'hide'),2.5);
});
test('fractional ranks round down and trained-only checks require at least one full rank',()=>{
 const c=character();c.levels[0].skills={'spellcraft':0.5,'hide':0.5};
 assert.equal(R.derive(c).skills.hide.total,0);assert.equal(R.derive(c).skills.spellcraft.canRoll,false);
 assert.equal(R.derive(c).skills['disable-device'].canRoll,false);
});
test('historical rank limits cannot use a class or character level acquired later',()=>{
 const c=character(['fighter','wizard','wizard','wizard']);
 assert.equal(R.maxRank(c,'spellcraft'),7);assert.equal(R.maxRankAtLevel(c,'spellcraft',0),2);
 assert.equal(R.maxRankAtLevel(c,'spellcraft',1),5);
 c.levels[0].skills.spellcraft=3;assert.ok(R.validation(c).some(w=>w==='Level 1: Spellcraft ranks exceed maximum.'));
});
test('cleric domain skills are not silently granted to all clerics',()=>{
 assert.equal(R.classSkill('cleric','knowledge-religion'),true);
 assert.equal(R.classSkill('cleric','knowledge-nature'),false);assert.equal(R.classSkill('cleric','hide'),false);
});
test('same-type bonuses use highest value, while dodge and separate penalties stack',()=>{
 assert.equal(R.stackBonuses([{value:2,type:'enhancement'},{value:4,type:'enhancement'},{value:1,type:'dodge'},{value:2,type:'dodge'},{value:-2,type:'morale'},{value:-1,type:'luck'}]),4);
});
test('general and specific bonuses of the same type do not double-count',()=>{
 const c=character(['fighter'],{effects:[effect([{stat:'saves',value:2,type:'resistance'},{stat:'fort',value:3,type:'resistance'},{stat:'skills',value:2,type:'competence'},{stat:'skill:climb',value:3,type:'competence'}])]});
 assert.equal(R.derive(c).saves.fort,5);assert.equal(R.derive(c).skills.climb.total,3);
});
test('armor, Dexterity caps, touch AC, and flat-footed AC use the right contributions',()=>{
 const c=character(['fighter'],{baseAbilities:{str:10,dex:18,con:10,int:10,wis:10,cha:10},inventory:[equipped('gear-full-plate'),equipped('gear-shield-heavy-steel')]});
 const d=R.derive(c);assert.equal(d.ac,21);assert.equal(d.touch,11);assert.equal(d.flat,20);assert.equal(d.acp,-8);
});
test('mage armor does not stack with worn armor, and loses armor contribution for touch',()=>{
 const c=character(['fighter'],{inventory:[equipped('gear-leather')],effects:[effect([{stat:'ac',value:4,type:'armor'}])]});
 assert.equal(R.derive(c).ac,14);assert.equal(R.derive(c).touch,10);
});
test('being blinded denies positive Dex and dodge bonuses but keeps deflection',()=>{
 const c=character(['fighter'],{baseAbilities:{str:10,dex:16,con:10,int:10,wis:10,cha:10},conditions:['blinded'],effects:[effect([{stat:'ac',value:2,type:'dodge'},{stat:'ac',value:1,type:'deflection'}])]});
 assert.equal(R.derive(c).ac,9);assert.equal(R.derive(c).touch,9);
});
test('fatigue and exhaustion use only the greater ability penalty; fear and sickness both apply',()=>{
 const c=character(['fighter'],{baseAbilities:{str:18,dex:16,con:10,int:10,wis:10,cha:10},conditions:['fatigued','exhausted','shaken','frightened','sickened']});
 const d=R.derive(c);assert.equal(d.abilities.str,12);assert.equal(d.abilities.dex,10);assert.equal(d.attackPenalty,-4);assert.equal(d.speed,15);
});
test('Constitution adjusts every hit die with a minimum of one HP per level',()=>{
 const c=character(['wizard','wizard'],{baseAbilities:{str:10,dex:10,con:6,int:10,wis:10,cha:10}});c.levels[1].hpRoll=1;
 assert.equal(R.derive(c).hpMax,3);c.baseAbilities.con=14;assert.equal(R.derive(c).hpMax,9);
});
test('wizard bonus slots, minimum casting scores, and cantrip rules follow 3.5',()=>{
 const c=character(Array(5).fill('wizard'),{baseAbilities:{str:10,dex:10,con:10,int:18,wis:10,cha:10}});
 const slots=R.spellSlots(c,'wizard');assert.deepEqual(slots.slice(0,4).map(s=>s.max),[4,4,3,2]);assert.equal(slots[3].dc,17);
 c.baseAbilities.int=12;assert.equal(R.spellSlots(c,'wizard')[3].available,false);
});
test('paladins can cast a zero-base slot only if Wisdom grants a bonus',()=>{
 const c=character(Array(4).fill('paladin'),{baseAbilities:{str:10,dex:10,con:10,int:10,wis:12,cha:10}});
 assert.equal(R.spellSlots(c,'paladin')[0].max,1);assert.equal(R.casterLevel(c,'paladin'),2);
 c.baseAbilities.wis=11;assert.equal(R.spellSlots(c,'paladin')[0].max,0);
});
test('prestige casting advancement modifies spell progression, not hit dice or BAB',()=>{
 const c=character([...Array(5).fill('wizard'),'loremaster']);c.levels.at(-1).advance=['wizard'];
 assert.equal(R.derive(c).casterLevels.wizard,6);assert.equal(R.casterLevel(c,'wizard'),6);assert.equal(R.derive(c).level,6);
});
test('two-handed Strength, iterative attacks, small weapon damage, and double weapons roll correctly',()=>{
 const c=character(Array(6).fill('fighter'),{baseAbilities:{str:16,dex:10,con:10,int:10,wis:10,cha:10}});
 const w=equipped('gear-greatsword'),s=R.weaponStats(c,w);assert.deepEqual(s.iterative,[9,4]);assert.equal(s.damage,'2d6+4');
 assert.doesNotThrow(()=>R.rollDice(R.weaponStats(c,equipped('gear-quarterstaff')).damage));
 c.raceId='halfling';assert.equal(R.weaponStats(c,w).damage,'1d10+3');
});
test('monk exotic proficiencies and explicit proficiency overrides are respected',()=>{
 assert.equal(R.weaponProficient(character(['monk']),equipped('gear-kama')),true);
 assert.equal(R.weaponProficient(character(['wizard']),{...equipped('gear-kama'),proficient:true}),true);
 assert.equal(R.weaponProficient(character(['wizard']),equipped('gear-greatsword')),false);
});
test('armor penalties do not apply to Open Lock; swimming doubles them',()=>{
 const c=character(['rogue'],{inventory:[equipped('gear-chainmail')]});c.levels[0].skills={'open-lock':4,'swim':1};
 assert.equal(R.derive(c).skills['open-lock'].total,4);assert.equal(R.derive(c).skills.swim.total,-9);
});
test('dice expressions are bounded and reject code or malformed input',()=>{
 assert.equal(R.rollDice('2d6+3',()=>0).total,5);assert.equal(R.rollDice('1d20-2',()=>.999).total,18);
 for(const e of ['1d0','99d6+2d6','alert(1)','2d6/2','0d20'])assert.throws(()=>R.rollDice(e));
});
test('valid exports import as new copies; malformed nested data is rejected',()=>{
 const c=character();const imported=R.validateImport(c);assert.notEqual(imported.id,c.id);assert.equal(imported.name,c.name);
 assert.throws(()=>R.validateImport({...c,feats:[{}]}));assert.throws(()=>R.validateImport({...c,levels:[{classId:'not-a-class',hpRoll:5,skills:{}}]}));
 assert.throws(()=>R.validateImport({...c,spells:[{id:'spell-x',classId:'wizard',level:99}]}));
});

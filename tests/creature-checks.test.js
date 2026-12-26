import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStatBlock,CLASSIC_LABELS} from '../src/engine/creature-statblock.js';
import {
 runCreatureChecks,checkSummary,abilityModifier,featCount,adjustmentDelta,
 creatureCheckRules,validateCreatureCheckRules,creatureTableRowErrors,baseSaveTableRows,creatureCheckQuotes,
 checkModeFor,CHECK_RULE_SETS
} from '../src/engine/creature-checks.js';

// Builds parsed statistics from stat block lines (defaults: a Medium animal).
function creature(typeLine,lines={}){
 const texts=Object.fromEntries(CLASSIC_LABELS.map(l=>[l,'—']));
 Object.assign(texts,{'Hit Dice':'2d8+2 (11 hp)','Initiative':'+1','Speed':'30 ft. (6 squares)','Armor Class':'13 (+1 Dex, +2 natural), touch 11, flat-footed 12','Base Attack/Grapple':'+1/+2','Attack':'Bite +2 melee (1d6+1)','Full Attack':'Bite +2 melee (1d6+1)','Space/Reach':'5 ft./5 ft.','Saves':'Fort +4, Ref +4, Will +1','Abilities':'Str 13, Dex 13, Con 13, Int 2, Wis 12, Cha 6','Skills':'Listen +3','Feats':'Alertness','Challenge Rating':'1','Advancement':'3 HD (Medium)','Level Adjustment':'—'},lines);
 const {creature:c,unparsed}=parseStatBlock(texts,typeLine);
 assert.deepEqual(unparsed,[]);
 return c;
}
const byId=(checks,id)=>checks.find(c=>c.id===id);

test('a consistent animal passes every check', ()=>{
 const checks=runCreatureChecks(creature('Medium Animal'));
 assert.deepEqual(checks.filter(c=>c.result==='flag'),[]);
 // Bite as sole natural attack adds 1-1/2 × Str 1 = 1.
 assert.equal(byId(checks,'attack-1-1-damage').result,'pass');
 assert.equal(checkSummary(checks).flag,0);
});

test('hit points: average rounded down and Constitution, Toughness and construct bonuses', ()=>{
 assert.equal(byId(runCreatureChecks(creature('Medium Animal',{'Hit Dice':'2d8+2 (12 hp)'})),'hp-average').result,'flag');
 const tough=creature('Medium Animal',{'Hit Dice':'2d8+5 (14 hp)','Feats':'Toughness'});
 assert.equal(byId(runCreatureChecks(tough),'hp-bonus').result,'pass');
 // Huge construct: +40 bonus hit points (Monster Manual p. 307), no Con.
 const golem=creature('Huge Construct',{'Hit Dice':'10d10+40 (95 hp)','Abilities':'Str 31, Dex 17, Con —, Int —, Wis 11, Cha 1','Feats':'—','Base Attack/Grapple':'+7/+25','Saves':'Fort +3, Ref +6, Will +3','Armor Class':'11 (–2 size, +3 Dex), touch 11, flat-footed 8','Initiative':'+3','Space/Reach':'15 ft./10 ft.','Attack':'Slam +15 melee (2d6+15)','Full Attack':'Slam +15 melee (2d6+15)'});
 const checks=runCreatureChecks(golem);
 assert.equal(byId(checks,'hp-bonus').result,'pass');
 assert.equal(byId(checks,'feat-count').expected,0);
});

test('base attack and saves follow the type table and PHB Table 3-1', ()=>{
 const checks=runCreatureChecks(creature('Medium Animal',{'Hit Dice':'8d8+8 (44 hp)','Base Attack/Grapple':'+6/+7','Saves':'Fort +7, Ref +7, Will +3','Feats':'Alertness, Endurance, Run','Attack':'Bite +7 melee (1d6+1)','Full Attack':'Bite +7 melee (1d6+1)'}));
 assert.equal(byId(checks,'base-attack').result,'pass');
 assert.equal(byId(checks,'save-fort').result,'pass');
 assert.equal(byId(checks,'save-will').result,'pass');
 const iron=runCreatureChecks(creature('Large Construct',{'Hit Dice':'18d10+30 (129 hp)','Base Attack/Grapple':'+12/+28','Abilities':'Str 33, Dex 9, Con —, Int —, Wis 11, Cha 1','Feats':'—'}));
 // Construct: three-quarters of 18 HD is 13; the printed +12 is flagged.
 assert.deepEqual([byId(iron,'base-attack').result,byId(iron,'base-attack').expected],['flag',13]);
});

test('grapple includes the size modifier and Improved Grapple', ()=>{
 const small=creature('Small Monstrous Humanoid',{'Hit Dice':'3d8+3 (16 hp)','Base Attack/Grapple':'+3/–1','Abilities':'Str 11, Dex 14, Con 13, Int 10, Wis 5, Cha 16','Saves':'Fort +2, Ref +5, Will +0','Feats':'Blind-Fight, Improved Initiative','Initiative':'+6','Armor Class':'15 (+1 size, +2 Dex, +2 natural), touch 13, flat-footed 13','Attack':'—','Full Attack':'—'});
 assert.equal(byId(runCreatureChecks(small),'grapple').result,'pass');
 const grappler=creature('Medium Outsider (Evil, Extraplanar, Lawful)',{'Hit Dice':'12d8+72 (126 hp)','Base Attack/Grapple':'+12/+22','Abilities':'Str 23, Dex 23, Con 23, Int 12, Wis 14, Cha 18','Feats':'Alertness, Cleave, Improved Grapple, Iron Will, Power Attack'});
 const g=byId(runCreatureChecks(grappler),'grapple');
 assert.equal(g.result,'pass');
 assert.ok(g.rules.includes('improvedGrapple'));
});

test('armor class: total, touch and flat-footed; never flat-footed is skipped', ()=>{
 const flagged=runCreatureChecks(creature('Medium Animal',{'Armor Class':'13 (+1 Dex, +2 natural), touch 13, flat-footed 12'}));
 assert.equal(byId(flagged,'ac-touch').result,'flag');
 const mino=runCreatureChecks(creature('Medium Animal',{'Armor Class':'13 (+1 Dex, +2 natural), touch 11, flat-footed — (see text)'}));
 assert.equal(byId(mino,'ac-flat-footed').result,'skip');
});

test('initiative and feat count', ()=>{
 const c=creature('Medium Animal',{'Initiative':'+5','Feats':'Improved Initiative'});
 assert.equal(byId(runCreatureChecks(c),'initiative').result,'pass');
 assert.equal(featCount({name:'Toughness (3)',bonus:false}),3);
 assert.equal(featCount({name:'Alertness',bonus:false}),1);
 assert.equal(abilityModifier(5),-3);
 assert.equal(abilityModifier(null),0);
});

test('natural attacks: secondary attacks, Multiattack and herbivore footnotes', ()=>{
 const wyvern=creature('Large Dragon',{'Hit Dice':'7d12+14 (59 hp)','Base Attack/Grapple':'+7/+15','Abilities':'Str 19, Dex 12, Con 15, Int 6, Wis 12, Cha 9','Feats':'Ability Focus (poison), Alertness, Flyby Attack, MultiattackB','Saves':'Fort +7, Ref +6, Will +6','Armor Class':'18 (–1 size, +1 Dex, +8 natural), touch 10, flat-footed 17','Space/Reach':'10 ft./5 ft.','Attack':'Sting +10 melee (1d6+4)','Full Attack':'Sting +10 melee (1d6+4) and bite +8 melee (2d8+2)'});
 const w=runCreatureChecks(wyvern);
 assert.equal(byId(w,'attack-1-2-bonus').result,'pass');
 assert.equal(byId(w,'attack-1-2-damage').result,'pass');
 // A footnoted animal attack is secondary (Monster Manual p. 268).
 const horse=creature('Large Animal',{'Hit Dice':'3d8+6 (19 hp)','Base Attack/Grapple':'+2/+8','Abilities':'Str 14, Dex 13, Con 15, Int 2, Wis 12, Cha 6','Saves':'Fort +5, Ref +4, Will +2','Armor Class':'13 (–1 size, +1 Dex, +3 natural), touch 10, flat-footed 12','Space/Reach':'10 ft./5 ft.','Feats':'Endurance, Run','Attack':'Hoof –2 melee* (1d4+1)','Full Attack':'2 hooves –2 melee* (1d4+1)'});
 const h=byId(runCreatureChecks(horse),'attack-1-1-bonus');
 assert.equal(h.result,'pass');
 assert.ok(h.rules.includes('herbivores'));
});

test('swarms occupy 10 feet with reach 0; elementals with several element subtypes', ()=>{
 const swarm=creature('Tiny Animal (Swarm)',{'Space/Reach':'10 ft./0 ft.','Attack':'Swarm (1d6)','Full Attack':'Swarm (1d6)'});
 assert.equal(byId(runCreatureChecks(swarm),'space-reach').result,'pass');
 const thoqqua=creature('Medium Elemental (Earth, Extraplanar, Fire)',{'Hit Dice':'3d8+3 (16 hp)','Base Attack/Grapple':'+2/+3','Saves':'Fort +4, Ref +2, Will +2','Abilities':'Str 15, Dex 13, Con 13, Int 6, Wis 12, Cha 10','Feats':'Alertness, Track','Attack':'Slam +3 melee (1d6+3)','Full Attack':'Slam +3 melee (1d6+3)'});
 // Monster Manual thoqqua (p. 242): earth and fire subtypes, good Fort only.
 const t=runCreatureChecks(thoqqua);
 assert.deepEqual(['save-fort','save-ref','save-will'].map(id=>byId(t,id).result),['pass','pass','pass']);
 // The good saves of all its elements are accepted too (Monster Manual III
 // omnimental, all four elements: Fort and Ref good).
 const both=runCreatureChecks({...thoqqua,saves:{fort:4,ref:4,will:2}});
 assert.deepEqual(['save-fort','save-ref','save-will'].map(id=>byId(both,id).result),['pass','pass','pass']);
 assert.match(byId(both,'save-ref').detail,/chosen jointly: fort, ref/);
 // The set is chosen jointly: a good Will fits no set of an earth and fire elemental.
 const will=runCreatureChecks({...thoqqua,saves:{fort:4,ref:2,will:4}});
 assert.deepEqual(['save-fort','save-ref','save-will'].map(id=>byId(will,id).result),['pass','pass','flag']);
 const humanoid=creature('Medium Humanoid (Reptilian)',{'Hit Dice':'2d8+2 (11 hp)','Saves':'Fort +4, Ref +4, Will +3','Abilities':'Str 13, Dex 13, Con 13, Int 9, Wis 12, Cha 6','Feats':'Alertness'});
 const h=runCreatureChecks(humanoid);
 assert.equal(['save-fort','save-ref','save-will'].filter(id=>byId(h,id).result==='flag').length,2);
});

test('a reach the creature text gives replaces the size table reach; the space is still checked', ()=>{
 const c=creature('Large Undead',{'Space/Reach':'10 ft./20 ft.'});
 const plain=byId(runCreatureChecks(c),'space-reach');
 assert.deepEqual([plain.result,plain.expected,plain.actual],['flag','10/10 or 5','10/20']);
 const r=byId(runCreatureChecks(c,{adjustments:[{id:'reaching-claws',checks:['space-reach'],reach:20}]}),'space-reach');
 assert.deepEqual([r.result,r.expected,r.adjustments],['pass','10/20',[{id:'reaching-claws',value:20}]]);
 const wrongSpace=byId(runCreatureChecks({...c,spaceReach:{space:15,reach:20}},{adjustments:[{id:'reaching-claws',checks:['space-reach'],reach:20}]}),'space-reach');
 assert.equal(wrongSpace.result,'flag');
 assert.throws(()=>runCreatureChecks(c,{adjustments:[{id:'bad',checks:['grapple','space-reach'],reach:20}]}),/Reach adjustment on another check/);
});

test('reviewed adjustments change expected values only and must match a check', ()=>{
 const c=creature('Small Aberration',{'Hit Dice':'3d8+3 (16 hp)','Base Attack/Grapple':'+2/+5','Abilities':'Str 16, Dex 14, Con 13, Int 4, Wis 13, Cha 7','Saves':'Fort +2, Ref +3, Will +4','Feats':'Alertness, Stealthy','Armor Class':'15 (+1 size, +2 Dex, +2 natural), touch 13, flat-footed 13','Initiative':'+2','Attack':'—','Full Attack':'—'});
 assert.equal(byId(runCreatureChecks(c),'grapple').result,'flag');
 const adjusted=runCreatureChecks(c,{adjustments:[{id:'racial',checks:['grapple'],value:4}]});
 const g=byId(adjusted,'grapple');
 assert.deepEqual([g.result,g.expected,g.adjustments],['pass',5,[{id:'racial',value:4}]]);
 assert.equal(c.grapple,5);
 assert.throws(()=>runCreatureChecks(c,{adjustments:[{id:'none',checks:['nothing-*'],value:1}]}),/matches no check/);
 assert.equal(adjustmentDelta(c,{replaceAbility:{from:'wis',to:'cha'}}),-3);
 assert.equal(adjustmentDelta({...c,hitDice:{dice:[{count:17,die:12}],bonus:0,hp:110}},{perHitDie:2}),34);
});

test('check rules: schema, quoted table rows and PHB Table 3-1 patterns', ()=>{
 assert.deepEqual(validateCreatureCheckRules(creatureCheckRules),[]);
 assert.deepEqual(creatureTableRowErrors(creatureCheckRules),[]);
 const broken=structuredClone(creatureCheckRules);
 broken.sizes[0].grapple=-15;
 assert.equal(creatureTableRowErrors(broken).length,1);
 const rows=baseSaveTableRows(creatureCheckRules);
 assert.equal(rows.length,20);
 assert.ok(rows[19].pattern.test('20th +12 +6 +20/+15/+10/+5 +15/+10/+5 +10/+5 '));
 assert.ok(!rows[19].pattern.test('20th +12 +7 +20/+15/+10/+5 +15/+10/+5 +10/+5 '));
 // Every rule key a check names has quoted sources.
 const keys=new Set(Object.keys(creatureCheckRules.sources).concat('sizeTable','typeTable'));
 const checks=runCreatureChecks(creature('Medium Animal',{'Feats':'Improved Grapple, Toughness'}));
 for(const c of checks)for(const k of c.rules)assert.ok(keys.has(k),k);
 assert.ok(creatureCheckQuotes(creatureCheckRules).every(([,s])=>s.quote&&s.extractedPageSha256));
});

test('check rules are selected by edition: 3.5 rules flag, a 3.0 creature gets conversion hints only', ()=>{
 assert.equal(checkModeFor('3.5'),'rules');
 assert.equal(checkModeFor('3.0'),'conversion-hints');
 assert.equal(checkModeFor('pathfinder'),null);
 assert.deepEqual(CHECK_RULE_SETS,{'3.5':'dnd-3.5'});
 const wrong=creature('Medium Animal',{'Hit Dice':'2d8+2 (12 hp)'});
 assert.equal(byId(runCreatureChecks(wrong,{edition:'3.5'}),'hp-average').result,'flag');
 const hints=runCreatureChecks(wrong,{edition:'3.0'});
 assert.equal(byId(hints,'hp-average').result,'hint');
 assert.equal(hints.filter(c=>c.result==='flag').length,0);
 assert.deepEqual(checkSummary(hints),{pass:checkSummary(hints).pass,flag:0,skip:checkSummary(hints).skip,hint:1});
 assert.throws(()=>runCreatureChecks(wrong,{edition:'4e'}),/No creature check rules/);
});

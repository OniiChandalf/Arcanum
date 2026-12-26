import test from 'node:test';
import assert from 'node:assert/strict';
import {
 joinLines,parseTypeLine,parseHitDice,parseSpeed,parseArmorClass,parseBaseAttackGrapple,parseAttackLine,
 parseSpaceReach,parseSaves,parseAbilities,parseSkills,parseFeats,parseChallengeRating,parseAdvancement,
 parseLevelAdjustment,parseStatBlock,CLASSIC_LABELS
} from '../src/engine/creature-statblock.js';

test('line joining keeps hyphens of compound words and drops soft hyphens', ()=>{
 assert.equal(joinLines(['+3 natu-','ral)']),'+3 natural)');
 assert.equal(joinLines(['low-','light vision']),'low-light vision');
 assert.equal(joinLines(['Spell-','Like']),'Spell-Like');
});

test('size and type line with subtypes and augmented type', ()=>{
 assert.deepEqual(parseTypeLine('Large Outsider (Chaotic, Extraplanar, Evil, Tanar’ri)'),{size:'Large',type:'outsider',subtypes:['Chaotic','Extraplanar','Evil','Tanar’ri'],augmented:null});
 assert.equal(parseTypeLine('Medium Magical Beast').type,'magical beast');
 const unparsed=[];
 parseTypeLine('Enormous Thing',unparsed);
 assert.ok(unparsed.length);
});

test('hit dice: dice, fractions, bonus and average', ()=>{
 assert.deepEqual(parseHitDice('10d8+20 (65 hp)'),{dice:[{count:10,die:8}],bonus:20,hp:65});
 assert.deepEqual(parseHitDice('1/2 d8+2 (4 hp)'),{dice:[{count:0.5,die:8}],bonus:2,hp:4});
 assert.deepEqual(parseHitDice('1d8–1 (3 hp)'),{dice:[{count:1,die:8}],bonus:-1,hp:3});
 const unparsed=[];
 assert.equal(parseHitDice('see text',unparsed),null);
 assert.deepEqual(unparsed,['Hit Dice']);
});

test('speed modes with maneuverability', ()=>{
 assert.deepEqual(parseSpeed('50 ft. (10 squares), fly 150 ft. (perfect)').modes,[{mode:'land',feet:50},{mode:'fly',feet:150,maneuverability:'perfect'}]);
});

test('armor class components, alternate forms and never flat-footed', ()=>{
 const ac=parseArmorClass('25 (+1 Dex, +14 natural), touch 11, flat-footed 24, or 14 (+1 Dex, +3 deflection), touch 14, flat-footed 13');
 assert.equal(ac.total,25);
 assert.deepEqual(ac.components.map(c=>c.type),['dex','natural']);
 assert.equal(ac.flatFooted,24);
 assert.match(ac.note,/^or 14/);
 assert.equal(parseArmorClass('14 (–1 size, +5 natural), touch 9, flat-footed — (see text)').flatFooted,null);
 const unparsed=[];
 assert.equal(parseArmorClass('27 (+3 Dex, +14 natural)',unparsed),null);
 assert.deepEqual(unparsed,['Armor Class']);
});

test('base attack and grapple, with footnote and no grapple', ()=>{
 assert.deepEqual(parseBaseAttackGrapple('+3/–1'),{baseAttack:3,grapple:-1});
 assert.deepEqual(parseBaseAttackGrapple('+2/+8*'),{baseAttack:2,grapple:8,grappleFootnote:true});
 assert.deepEqual(parseBaseAttackGrapple('+1/—'),{baseAttack:1,grapple:null});
});

test('attack lines: "or" separates options, "and" and bare ";" separate attacks', ()=>{
 const full=parseAttackLine('Bite +15 melee (2d6+6); 2 claws +10 melee (1d6+3)','Full Attack');
 assert.equal(full.length,1);
 assert.deepEqual(full[0].map(a=>[a.count,a.weapon,a.bonuses[0]]),[[1,'Bite',15],[2,'claws',10]]);
 const options=parseAttackLine('2 short swords +5 melee (1d6+2/19–20, 1d6+1/19–20) and 2 claws +5 melee (1d4+1); or 4 claws +5 melee (1d4+2, 1d4+1); or 2 longbows +4 ranged (1d8/×3)','Full Attack');
 assert.equal(options.length,3);
 assert.equal(options[0].length,2);
 assert.deepEqual(parseAttackLine('Sword +11/+6 melee (1d8+3/19–20)','Attack')[0][0].bonuses,[11,6]);
 assert.equal(parseAttackLine('Ram –1 melee* (1d6+1)','Attack')[0][0].footnote,true);
 assert.deepEqual(parseAttackLine('—','Attack'),[]);
});

test('space and reach, saves, abilities with footnotes', ()=>{
 assert.deepEqual(parseSpaceReach('2-1/2 ft./0 ft.'),{space:2.5,reach:0});
 assert.deepEqual(parseSpaceReach('5 ft./5 ft..'),{space:5,reach:5});
 assert.deepEqual(parseSaves('Fort +9, Ref +8, Will +10'),{fort:9,ref:8,will:10});
 const footnotes=[];
 assert.deepEqual(parseAbilities('Str 11, Dex 14, Con 13, Int 10, Wis 5*, Cha 16*',[],footnotes),{str:11,dex:14,con:13,int:10,wis:5,cha:16});
 assert.deepEqual(footnotes,['wis','cha']);
 assert.equal(parseAbilities('Str 31, Dex 18, Con —, Int 18, Wis 20, Cha 18').con,null);
});

test('skills, feats with bonus marker, challenge rating, advancement, level adjustment', ()=>{
 assert.deepEqual(parseSkills('Hide +16*, Survival +5 (+7 following tracks)'),[{name:'Hide',bonus:16,conditional:true},{name:'Survival',bonus:5,note:'+7 following tracks'}]);
 assert.deepEqual(parseFeats('Improved InitiativeB, Lightning Reflexes'),[{name:'Improved Initiative',bonus:true},{name:'Lightning Reflexes',bonus:false}]);
 assert.deepEqual(parseChallengeRating('1/10'),{value:0.1});
 assert.deepEqual(parseChallengeRating('4 (5 with Otto’s irresistible dance)'),{value:4,note:'(5 with Otto’s irresistible dance)'});
 assert.deepEqual(parseAdvancement('11–15 HD (Medium); 16–30 HD (Large)'),{ranges:[{min:11,max:15,size:'Medium'},{min:16,max:30,size:'Large'}],byClass:false});
 assert.deepEqual(parseLevelAdjustment('+3 (cohort)'),{value:3,note:'cohort'});
 assert.deepEqual(parseLevelAdjustment('—'),{value:null});
});

test('a complete stat block reports missing required lines as unparsed', ()=>{
 const texts=Object.fromEntries(CLASSIC_LABELS.map(l=>[l,'—']));
 Object.assign(texts,{'Hit Dice':'2d8+2 (11 hp)','Initiative':'+1','Speed':'30 ft. (6 squares)','Armor Class':'13 (+1 Dex, +2 natural), touch 11, flat-footed 12','Base Attack/Grapple':'+1/+2','Attack':'Bite +2 melee (1d6+1)','Full Attack':'Bite +2 melee (1d6+1)','Space/Reach':'5 ft./5 ft.','Saves':'Fort +4, Ref +4, Will +1','Abilities':'Str 13, Dex 13, Con 13, Int 2, Wis 12, Cha 6','Skills':'Listen +3','Feats':'Alertness','Challenge Rating':'1','Advancement':'3 HD (Medium)','Level Adjustment':'—'});
 const {creature,unparsed}=parseStatBlock(texts,'Medium Animal');
 assert.deepEqual(unparsed,[]);
 assert.equal(creature.hitDice.hp,11);
 delete texts['Saves'];
 assert.ok(parseStatBlock(texts,'Medium Animal').unparsed.includes('missing line: Saves'));
});

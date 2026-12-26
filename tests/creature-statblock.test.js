import test from 'node:test';
import assert from 'node:assert/strict';
import {
 joinLines,parseTypeLine,parseHitDice,parseSpeed,parseArmorClass,parseBaseAttackGrapple,parseAttackLine,
 parseSpaceReach,parseSaves,parseAbilities,parseSkills,parseFeats,parseChallengeRating,parseAdvancement,
 parseLevelAdjustment,parseStatBlock,parseAbilityList,CLASSIC_LABELS
} from '../src/engine/creature-statblock.js';
import {roundTripMismatches,renderStatistics} from '../src/engine/creature-roundtrip.js';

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

test('advancement: open-ended ranges, ranges without "HD", comma segments; anything else unparsed', ()=>{
 assert.deepEqual(parseAdvancement('5–16 HD (Huge); 17–32 HD (Gargantuan); 33+ HD (Colossal)').ranges.at(-1),{min:33,max:null,size:'Colossal'});
 assert.deepEqual(parseAdvancement('13–24 (Medium); 25–36 HD (Large)').ranges,[{min:13,max:24,size:'Medium'},{min:25,max:36,size:'Large'}]);
 assert.deepEqual(parseAdvancement('3–5 HD (Medium), 6–10 HD (Large), or by character class'),{ranges:[{min:3,max:5,size:'Medium'},{min:6,max:10,size:'Large'}],byClass:true});
 assert.deepEqual(parseAdvancement('None'),{ranges:[],byClass:false});
 const unparsed=[];
 parseAdvancement('7–12 HD (Medium) or by character class',unparsed);
 assert.deepEqual(unparsed,['Advancement: 7–12 HD (Medium) or by character class']);
});

test('special abilities keep immunity and resistance enumerations together', ()=>{
 const unparsed=[];
 assert.deepEqual(parseAbilityList('Damage reduction 10/evil, immunity to acid, cold, and petrification, resistance to electricity 10 and fire 10, tongues','Special Qualities',unparsed),['Damage reduction 10/evil','immunity to acid, cold, and petrification','resistance to electricity 10 and fire 10','tongues']);
 assert.deepEqual(unparsed,[]);
 parseAbilityList('Darkvision 60 ft., and more','Special Qualities',unparsed);
 assert.deepEqual(unparsed,['Special Qualities: and more']);
});

test('speed: armor condition and base speeds; a repeated movement mode is unparsed', ()=>{
 const sp=parseSpeed('35 ft. in plate barding (7 squares), fly 40 ft. (average) in plate barding (8 squares); base speed 50 ft., fly 60 ft. (average)');
 assert.deepEqual(sp,{modes:[{mode:'land',feet:35},{mode:'fly',feet:40,maneuverability:'average'}],notes:[],condition:'in plate barding',base:[{mode:'land',feet:50},{mode:'fly',feet:60,maneuverability:'average'}]});
 assert.deepEqual(parseSpeed('20 ft. (4 squares), fly 15 ft. (perfect) in chainmail; base land speed 30 ft., base fly speed 20 ft. (perfect)').base,[{mode:'land',feet:30},{mode:'fly',feet:20,maneuverability:'perfect'}]);
 const unparsed=[];
 parseSpeed('30 ft. (6 squares), swim 30 ft., swim 40 ft.',unparsed);
 assert.deepEqual(unparsed,['Speed: movement mode listed twice']);
});

test('round trip: parsed values render back to their lines; a dropped value is found', ()=>{
 const texts=Object.fromEntries(CLASSIC_LABELS.map(l=>[l,'—']));
 Object.assign(texts,{'Hit Dice':'2d8+2 (11 hp)','Initiative':'+1','Speed':'30 ft. (6 squares), climb 20 ft.','Armor Class':'13 (+1 Dex, +2 natural), touch 11, flat-footed 12','Base Attack/Grapple':'+1/+2','Attack':'Bite +2 melee (1d6+1)','Full Attack':'Bite +2 melee (1d6+1) and 2 claws –3 melee (1d3)','Space/Reach':'5 ft./5 ft.','Special Qualities':'Darkvision 60 ft., immunity to acid, cold, and petrification','Saves':'Fort +4, Ref +4, Will +1','Abilities':'Str 13, Dex 13, Con 13, Int 2, Wis 12, Cha 6','Skills':'Listen +3*','Feats':'Alertness','Challenge Rating':'1','Advancement':'3–4 HD (Medium); 5+ HD (Large)','Level Adjustment':'—'});
 const {creature}=parseStatBlock(texts,'Medium Animal');
 assert.deepEqual(roundTripMismatches(creature,texts),[]);
 assert.match(renderStatistics(creature).Advancement,/5\+ HD \(Large\)/);
 const dropped=structuredClone(creature);
 dropped.advancement.ranges.pop();
 assert.deepEqual(roundTripMismatches(dropped,texts).map(m=>m.label),['Advancement']);
 const split=structuredClone(creature);
 split.specialQualities=['Darkvision 60 ft.','immunity to acid'];
 assert.deepEqual(roundTripMismatches(split,texts).map(m=>m.label),['Special Qualities']);
});

test('attack damage is read into parts that render back exactly; anything else stays text and is reported', async()=>{
 const {parseDamage,renderDamage}=await import('../src/engine/creature-statblock.js');
 const p=t=>parseDamage(t);
 assert.deepEqual(p('2d6+4'),[{components:[{dice:{count:2,die:6},bonus:4}]}]);
 assert.deepEqual(p('1d4–1')[0].components[0].bonus,-1);
 assert.deepEqual(p('3d6+13/19–20')[0].critical,{threat:19});
 assert.deepEqual(p('4d8+17/ 18–20/×3')[0].critical,{threat:18,multiplier:3});
 assert.deepEqual(p('1d8+1/×3 plus 1 fire')[0].components,[{dice:{count:1,die:8},bonus:1},{fixed:1,type:'fire',join:'plus'}]);
 assert.deepEqual(p('1d4 Wisdom drain')[0].components[0].type,'Wisdom drain');
 assert.deepEqual(p('1d3 and 1d4 fire')[0].components[1],{dice:{count:1,die:4},bonus:0,type:'fire',join:'and'});
 assert.deepEqual(p('2d6+12 plus 3d6 sonic or 3d6 electricity')[0].components[1].alternatives.map(a=>a.type),['sonic','electricity']);
 assert.deepEqual(p('1d4+4 plus 1d6 fire plus entangle')[0].components[2],{effect:'entangle',join:'plus'});
 assert.deepEqual(p('positive energy'),[{components:[{effect:'positive energy'}]}]);
 assert.equal(p('1d6+2/19–20, 1d6+1/19–20').length,2);
 assert.deepEqual(p('1d4+2*')[0].components[0].footnote,true);
 for(const t of ['2d6+7 plus 1d4 acid','1','1d6/19–20 plus poison','2d6+9/×3 plus slow'])assert.equal(renderDamage(p(t)),t);
 // Unknown damage types and stray numbers are not guessed.
 assert.equal(p('2d6 bogus'),null);
 assert.equal(p('1d6+2 plus 3 negative levels'),null);
 const unparsed=[];
 const [[attack]]=parseAttackLine('Claw +5 melee (1d6+2 plus 2d4 holy)','Attack',unparsed);
 assert.equal(attack.damage,'1d6+2 plus 2d4 holy');
 assert.equal(attack.damageParts,undefined);
 assert.deepEqual(unparsed,['Attack: damage 1d6+2 plus 2d4 holy']);
});

test('senses and defenses are structured from the special qualities; misfits are reported, not guessed', async()=>{
 const {parseQualities}=await import('../src/engine/creature-statblock.js');
 const unparsed=[];
 const q=parseQualities(['Darkvision 60 ft.','low-light vision','scent','Blindsight 30 ft.','telepathy 100 ft','Damage reduction 10/good and cold iron','damage reduction 5/silver or good','damage reduction 10/—','spell resistance 28','immunity to acid, cold, and petrification','immune to weapon damage','resistance to acid 10, cold 10, and fire 10','resistance to charm','vulnerability to cold','fast healing 5','regeneration 10','+2 turn resistance','change shape'],unparsed);
 assert.deepEqual(q.senses,[{sense:'darkvision',range:60},{sense:'low-light vision'},{sense:'scent'},{sense:'blindsight',range:30}]);
 assert.equal(q.telepathy,100);
 assert.deepEqual(q.defenses.damageReduction,[{amount:10,bypass:['good','cold iron'],combine:'and'},{amount:5,bypass:['silver','good'],combine:'or'},{amount:10,bypass:[]}]);
 assert.equal(q.defenses.spellResistance,28);
 assert.deepEqual(q.defenses.immunities,['acid','cold','petrification','weapon damage']);
 assert.deepEqual(q.defenses.resistances,[{type:'acid',amount:10},{type:'cold',amount:10},{type:'fire',amount:10}]);
 assert.deepEqual(q.defenses.vulnerabilities,['cold']);
 assert.deepEqual([q.defenses.fastHealing,q.defenses.regeneration,q.defenses.turnResistance],[5,10,2]);
 assert.deepEqual(unparsed,[]);
 // A missing comma or a missing range is a printing problem for the DM.
 const bad=[];
 parseQualities(['Darkvision','spell resistance 15 vulnerability to sunlight','resistance to cold 10 and fire 10 spell resistance 28','damage reduction 10/magic and good or evil'],bad);
 assert.equal(bad.length,4);
});

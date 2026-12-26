// Stat block forms and checks added for Monster Manual III (CRE-007): the
// parser reads them, they render back to their lines, and the checks apply
// the rules the book defines. Lines are invented unless a comment names the
// creature they follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 joinLines,parseHitDice,parseSpeed,parseArmorClass,parseAttackLine,parseSpaceReach,parseAbilities,
 parseDamage,renderDamage,parseStatBlock,parseAbilityList,parseQualities,CLASSIC_LABELS
} from '../src/engine/creature-statblock.js';
import {roundTripMismatches} from '../src/engine/creature-roundtrip.js';
import {runCreatureChecks} from '../src/engine/creature-checks.js';

function block(typeLine,lines={}){
 const texts=Object.fromEntries(CLASSIC_LABELS.map(l=>[l,'—']));
 Object.assign(texts,{'Hit Dice':'4d8+4 (22 hp)','Initiative':'+1','Speed':'30 ft. (6 squares)','Armor Class':'13 (+1 Dex, +2 natural), touch 11, flat-footed 12','Base Attack/Grapple':'+3/+4','Attack':'Slam +4 melee (1d6+1)','Full Attack':'Slam +4 melee (1d6+1)','Space/Reach':'5 ft./5 ft.','Saves':'Fort +2, Ref +2, Will +5','Abilities':'Str 13, Dex 13, Con 13, Int 10, Wis 12, Cha 10','Skills':'Listen +6','Feats':'Alertness, Iron Will','Challenge Rating':'2','Advancement':'5–8 HD (Medium)','Level Adjustment':'—'},lines);
 const {creature,unparsed}=parseStatBlock(texts,typeLine);
 return {creature,unparsed,texts};
}
const byId=(checks,id)=>checks.find(c=>c.id===id);

test('line joining: one word split as a compound, damage split after a slash', ()=>{
 // Monster Manual III prints "Light-" / "ning Reflexes" at line ends.
 assert.equal(joinLines(['Iron Will, Light-','ning Reflexes']),'Iron Will, Lightning Reflexes');
 assert.equal(joinLines(['darkvision 60 ft., low-','light vision']),'darkvision 60 ft., low-light vision');
 assert.equal(joinLines(['Greatsword +20 melee (4d8+17/','18–20/×3)']),'Greatsword +20 melee (4d8+17/18–20/×3)');
});

test('hit points printed apart with "plus N" count with the bonus and render back', ()=>{
 assert.deepEqual(parseHitDice('12d12 plus 36 (114 hp)'),{dice:[{count:12,die:12}],bonus:0,plus:36,hp:114});
 const {creature,unparsed,texts}=block('Medium Undead',{'Hit Dice':'4d12 plus 8 (34 hp)','Abilities':'Str 13, Dex 13, Con —, Int 10, Wis 12, Cha 14','Special Qualities':'Undead traits, unholy toughness','Feats':'Alertness'});
 assert.deepEqual(unparsed,[]);
 assert.deepEqual(roundTripMismatches(creature,texts),[]);
 // Unholy toughness: Charisma modifier × Hit Dice (Monster Manual III).
 const hp=byId(runCreatureChecks(creature),'hp-bonus');
 assert.deepEqual([hp.result,hp.expected],['pass',8]);
 assert.equal(byId(runCreatureChecks({...creature,hitDice:{...creature.hitDice,plus:4}}),'hp-bonus').result,'flag');
});

test('Improved Toughness adds 1 hit point per Hit Die; a living construct gets no size bonus', ()=>{
 const tough=block('Medium Humanoid (Human)',{'Hit Dice':'4d8+8 (26 hp)','Feats':'Improved Toughness, Iron Will'}).creature;
 assert.equal(byId(runCreatureChecks(tough),'hp-bonus').result,'pass');
 const living=block('Medium Construct (Living Construct)',{'Hit Dice':'4d10+4 (26 hp)','Abilities':'Str 13, Dex 13, Con 13, Int 10, Wis 12, Cha 10'}).creature;
 const hp=byId(runCreatureChecks(living),'hp-bonus');
 assert.deepEqual([hp.result,hp.expected],['pass',4]);
 assert.match(hp.detail,/living construct: no size bonus/);
});

test('armor class: feats and warforged plating count by the bonus type they give', ()=>{
 const ac=parseArmorClass('28 (+1 Dex, +7 natural, +9 +1 full plate, +1 Two- Weapon Defense feat), touch 11, flat-footed 27');
 assert.deepEqual(ac.components.map(c=>c.type),['dex','natural','armor','shield']);
 assert.deepEqual(parseArmorClass('15 (+5 Mithral Body), touch 10, flat-footed 15').components[0].type,'armor');
 assert.deepEqual(parseArmorClass('17 (–1 size, +8 Adamantine Body), touch 9, flat-footed 17').components.map(c=>c.type),['size','armor']);
 assert.deepEqual(parseArmorClass('16 (+1 size, +2 Dex, +2 composite plating, +1 light steel shield), touch 13, flat- footed 14').flatFooted,14);
 const {creature}=block('Medium Humanoid (Human)',{'Armor Class':'15 (+1 Dex, +3 natural, +1 Two-Weapon Defense feat), touch 11, flat-footed 14'});
 const touch=byId(runCreatureChecks(creature),'ac-touch');
 assert.deepEqual([touch.result,touch.rules],['pass',['armorClass','armorClassComponents']]);
});

test('uncanny dodge: the flat-footed value may keep the Dexterity bonus or not', ()=>{
 const base={'Armor Class':'15 (+3 Dex, +2 natural), touch 13, flat-footed 15','Abilities':'Str 13, Dex 16, Con 13, Int 10, Wis 12, Cha 10','Initiative':'+3','Saves':'Fort +2, Ref +4, Will +5','Special Qualities':'Uncanny dodge'};
 const kept=block('Medium Humanoid (Human)',base).creature;
 const flat=byId(runCreatureChecks(kept),'ac-flat-footed');
 assert.deepEqual([flat.result,flat.expected],['pass','15 or 12']);
 const lost=block('Medium Humanoid (Human)',{...base,'Armor Class':'15 (+3 Dex, +2 natural), touch 13, flat-footed 12'}).creature;
 assert.equal(byId(runCreatureChecks(lost),'ac-flat-footed').result,'pass');
 const neither=block('Medium Humanoid (Human)',{...base,'Armor Class':'15 (+3 Dex, +2 natural), touch 13, flat-footed 13'}).creature;
 assert.equal(byId(runCreatureChecks(neither),'ac-flat-footed').result,'flag');
});

test('speed in feet, a space of 2 1/2 feet, Constitution "—"', ()=>{
 assert.deepEqual(parseSpeed('20 feet (4 squares), swim 60 ft.').modes,[{mode:'land',feet:20},{mode:'swim',feet:60}]);
 assert.deepEqual(parseSpaceReach('2 1/2 ft./0 ft.'),{space:2.5,reach:0});
 assert.equal(parseAbilities('Str 21, Dex 18, Con —, Int 14, Wis 14, Cha 19').con,null);
});

test('attacks: a footnote after the damage, ability and negative energy damage, named alternatives', ()=>{
 const [[claws]]=parseAttackLine('2 piercing claws +7 melee (2d6+7)*','Full Attack');
 assert.deepEqual([claws.count,claws.footnote,claws.damage],[2,true,'2d6+7']);
 const [[swarm]]=parseAttackLine('Swarm (1d6 Str)','Full Attack');
 assert.equal(swarm.damageParts[0].components[0].type,'Str');
 const [[slams]]=parseAttackLine('2 slams +17 melee (1d6+4 plus 1d8+5 negative energy plus paralysis)','Full Attack');
 assert.equal(slams.damageParts[0].components[1].type,'negative energy');
 // Powerful Charge (Monster Manual III feat): a named alternative damage.
 const charge=parseDamage('1d8+4 or Powerful Charge 1d8+4 plus 2d6');
 assert.equal(charge[0].alternative.name,'Powerful Charge');
 assert.equal(renderDamage(charge),'1d8+4 or Powerful Charge 1d8+4 plus 2d6');
 // Ability damage alone is no hit point damage roll: its Strength is not checked.
 const {creature}=block('Medium Undead',{'Abilities':'Str 13, Dex 13, Con —, Int 10, Wis 12, Cha 10','Attack':'Slam +4 melee (1d4 Str)','Full Attack':'Slam +4 melee (1d4 Str)','Feats':'Alertness'});
 const damage=byId(runCreatureChecks(creature),'attack-1-1-damage');
 assert.deepEqual([damage.result,damage.detail],['skip','ability damage, no hit point damage roll']);
});

test('"up to N" damage without an attack roll is read, rendered back and not checked as an attack', ()=>{
 // Monster Manual III vasuthant: enervating crushes against grappled victims.
 const line='Slam +2 melee (1d4) and up to 4 enervating crushes (1d4 plus 1d4 Str)';
 const [[slam,crush]]=parseAttackLine(line,'Full Attack');
 assert.equal(slam.weapon,'Slam');
 assert.deepEqual([crush.count,crush.weapon,crush.kind,crush.upTo,crush.bonuses],[4,'enervating crushes','no attack roll',true,[]]);
 const {creature,unparsed,texts}=block('Small Undead',{'Full Attack':line,'Attack':'Slam +2 melee (1d4)','Abilities':'Str 10, Dex 13, Con —, Int 10, Wis 12, Cha 10','Feats':'Alertness'});
 assert.deepEqual(unparsed,[]);
 assert.deepEqual(roundTripMismatches(creature,texts),[]);
 assert.equal(byId(runCreatureChecks(creature),'attack-1').result,'skip');
});

test('damage reduction with two values, the second with alternatives', ()=>{
 // Monster Manual III alchemical golem.
 const unparsed=[];
 const q=parseQualities(parseAbilityList('Construct traits, damage reduction 10/adamantine and 20/piercing or slashing, darkvision 60 ft.','Special Qualities',unparsed),unparsed);
 assert.deepEqual(unparsed,[]);
 assert.deepEqual(q.defenses.damageReduction,[{amount:10,bypass:['adamantine']},{amount:20,bypass:['piercing','slashing'],combine:'or'}]);
});

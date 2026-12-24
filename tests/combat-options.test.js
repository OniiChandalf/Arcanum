import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateAttack,attackRoll} from '../src/engine/attacks.js';
import {validateCombatOptionRules,combatOptionQuotes,normalizeCombatOptions} from '../src/engine/combat-options.js';

const abilities=(o={})=>({str:16,dex:14,con:12,int:13,wis:10,cha:10,...o});
const weapon=(id,changes={})=>({...R.equipCatalog.find(i=>i.id===id),instanceId:id+'-'+Math.random().toString(36).slice(2),quantity:1,equipped:true,...changes});
function character(classes,changes={}){
 return {...R.defaultCharacter(),name:'Test',baseAbilities:abilities(),levels:classes.map((classId,i)=>({classId,hpRoll:i?4:R.getClass(classId).hitDie,intAtLevel:13,skills:{}})),...changes};
}
const fighter=(level,changes={})=>character(Array(level).fill('fighter'),changes);
const feats=(...names)=>names.map(name=>({id:'feat-'+name.toLowerCase().replace(/\W+/g,'-'),name,bonusFrom:'general'}));
const stats=(ch,w)=>R.weaponStats(ch,w);
const acRow=(d,id)=>d.acTrace.normal.modifiers.find(m=>m.sourceId===id);

test('fighting defensively: -4 on all attacks, +2 dodge AC, +3 with 5 Tumble ranks; lost when flat-footed',()=>{
 const sword=weapon('gear-longsword'),bow=weapon('gear-longbow');
 const base=fighter(1,{inventory:[sword,bow]}),on={...base,combatOptions:{fightingDefensively:true}};
 assert.equal(stats(on,sword).attack,stats(base,sword).attack-4);
 assert.equal(stats(on,bow).attack,stats(base,bow).attack-4,'all attacks in the round (PHB 140)');
 const d=R.derive(on),d0=R.derive(base);
 assert.equal(d.ac,d0.ac+2);assert.equal(d.touch,d0.touch+2);assert.equal(d.flat,d0.flat,'dodge bonus lost when flat-footed');
 const tumbler=character(['rogue','rogue','rogue','rogue','rogue'],{levels:Array(5).fill(0).map((_,i)=>({classId:'rogue',hpRoll:6,intAtLevel:13,skills:i===0?{tumble:5}:{}})),combatOptions:{fightingDefensively:true}});
 assert.equal(acRow(R.derive(tumbler),'combat:fighting-defensively').value,3);
});
test('total defense: +4 dodge AC (+6 with 5 Tumble ranks), no attacks, cannot combine with fighting defensively or Combat Expertise',()=>{
 const sword=weapon('gear-longsword');
 const ch=fighter(4,{feats:feats('Combat Expertise'),inventory:[sword],combatOptions:{totalDefense:true,fightingDefensively:true,combatExpertise:2}});
 const d=R.derive(ch);
 assert.equal(acRow(d,'combat:total-defense').value,4);
 assert.equal(acRow(d,'combat:fighting-defensively'),undefined);assert.equal(acRow(d,'combat:combat-expertise'),undefined);
 assert.equal(d.combat.problems.length,2);
 assert.match(stats(ch,sword).unavailable,/Total defense/);
});
test('Combat Expertise needs the feat, is capped at 5 and BAB, applies to melee and stacks with fighting defensively',()=>{
 const sword=weapon('gear-longsword'),bow=weapon('gear-longbow');
 const without=fighter(6,{inventory:[sword],combatOptions:{combatExpertise:3}});
 assert.equal(acRow(R.derive(without),'combat:combat-expertise'),undefined);
 assert.match(R.derive(without).combat.problems[0],/needs the feat/);
 const low=fighter(2,{feats:feats('Combat Expertise'),inventory:[sword,bow],combatOptions:{combatExpertise:5}});
 assert.equal(acRow(R.derive(low),'combat:combat-expertise').value,2,'not more than BAB +2');
 const high=fighter(8,{feats:feats('Combat Expertise'),inventory:[sword,bow],combatOptions:{combatExpertise:9,fightingDefensively:true}});
 const base=fighter(8,{feats:feats('Combat Expertise'),inventory:[sword,bow]});
 assert.equal(acRow(R.derive(high),'combat:combat-expertise').value,5);
 assert.equal(R.derive(high).ac,R.derive(base).ac+7,'stacks with fighting defensively (PHB 140)');
 assert.equal(stats(high,sword).attack,stats(base,sword).attack-9);
 assert.equal(stats(high,bow).attack,stats(base,bow).attack-4,'Combat Expertise is a melee option');
});
test('Power Attack: capped at BAB; damage x2 two-handed, x1 one-handed, none for light weapons except unarmed strikes; ranged unaffected',()=>{
 const long=weapon('gear-longsword'),great=weapon('gear-greatsword'),short=weapon('gear-sword-short'),fist=weapon('gear-unarmed-strike'),bow=weapon('gear-longbow');
 const opts={feats:feats('Power Attack'),inventory:[long,great,short,fist,bow]};
 const base=fighter(4,opts),pa=fighter(4,{...opts,combatOptions:{powerAttack:6}});
 assert.match(R.derive(pa).combat.problems[0],/limited to your base attack bonus \(4\)/);
 assert.equal(stats(pa,long).attack,stats(base,long).attack-4);
 assert.equal(stats(pa,long).damageMod,stats(base,long).damageMod+4);
 assert.equal(stats(pa,great).damageMod,stats(base,great).damageMod+8);
 assert.equal(stats(pa,short).damageMod,stats(base,short).damageMod,'no damage bonus with a light weapon');
 assert.equal(stats(pa,short).attack,stats(base,short).attack-4,'the penalty still applies');
 assert.equal(stats(pa,fist).damageMod,stats(base,fist).damageMod+4,'unarmed strike exception');
 assert.equal(stats(pa,bow).attack,stats(base,bow).attack);
 assert.equal(R.derive(fighter(4,{inventory:[long],combatOptions:{powerAttack:2}})).combat.problems[0],'Power Attack needs the feat.');
});
test('charge: +2 on a single melee attack and -2 AC; ranged weapons and extra attacks are not available',()=>{
 const sword=weapon('gear-longsword'),dagger=weapon('gear-dagger'),bow=weapon('gear-longbow');
 const base=fighter(11,{inventory:[sword,dagger,bow]}),ch={...base,combatOptions:{charge:true,offHand:dagger.instanceId}};
 assert.equal(stats(ch,sword).attack,stats(base,sword).attack+2);
 assert.deepEqual(stats(ch,sword).iterative,[stats(base,sword).attack+2]);
 assert.equal(R.derive(ch).ac,R.derive(base).ac-2);
 assert.match(stats(ch,bow).unavailable,/melee/);
 assert.ok(R.derive(ch).combat.problems.some(p=>/only one attack/.test(p)));
});
test('two-weapon fighting penalties follow Table 8-10, with extra off-hand attacks from the feat chain and half Strength on off-hand damage',()=>{
 const sword=weapon('gear-longsword'),short=weapon('gear-sword-short'),other=weapon('gear-longsword');
 const pen=(featList,off)=>{const base=fighter(11,{baseAbilities:abilities({dex:19}),feats:feats(...featList),inventory:[sword,off]}),ch={...base,combatOptions:{offHand:off.instanceId}};return [stats(ch,sword).attack-stats(base,sword).attack,stats(ch,off).attack-stats(base,off).attack,ch,base];};
 assert.deepEqual(pen([],other).slice(0,2),[-6,-10]);
 assert.deepEqual(pen([],short).slice(0,2),[-4,-8]);
 assert.deepEqual(pen(['Two-Weapon Fighting'],other).slice(0,2),[-4,-4]);
 assert.deepEqual(pen(['Two-Weapon Fighting'],short).slice(0,2),[-2,-2]);
 const [, ,ch,base]=pen(['Two-Weapon Fighting','Improved Two-Weapon Fighting','Greater Two-Weapon Fighting'],short);
 const off=stats(ch,short),main=stats(ch,sword);
 assert.deepEqual(off.iterative,[off.attack,off.attack-5,off.attack-10]);
 assert.equal(main.iterative.length,stats(base,sword).iterative.length,'primary hand keeps its iterative attacks');
 assert.equal(off.offHand,true);
 // Strength 16 (+3): off hand adds +1 (half, rounded down) instead of +3.
 assert.equal(off.damageMod,stats(base,short).damageMod-2);
 // Two-handed weapons cannot be off-hand weapons; bows are not usable alongside an off-hand weapon.
 const great=weapon('gear-greatsword'),bow=weapon('gear-longbow');
 const bad=fighter(4,{inventory:[sword,great,bow],combatOptions:{offHand:great.instanceId}});
 assert.match(R.derive(bad).combat.problems[0],/cannot be used as an off-hand weapon/);
 const withBow=fighter(4,{inventory:[sword,short,bow],combatOptions:{offHand:short.instanceId}});
 assert.match(stats(withBow,bow).unavailable,/off-hand/);
 // Rolling the third off-hand attack uses the sequence.
 const e=off.attackEvaluation;
 assert.equal(evaluateAttack(e,{index:2}).total,off.attack-10);
 assert.throws(()=>evaluateAttack(e,{index:3}),/Unsupported/);
 const r=attackRoll(e,{index:1},{total:10+off.attack-5,detail:[{rolls:[10]}]});
 assert.equal(r.trace.iterativeAdjustment,-5);
});
test('flurry of blows: extra attack at -2/-1/0 by monk level, a second extra at 11th, only unarmored and with monk weapons',()=>{
 const fist=weapon('gear-unarmed-strike'),staff=weapon('gear-quarterstaff'),sword=weapon('gear-longsword');
 const monk=(lv,changes={})=>character(Array(lv).fill('monk'),{inventory:[fist,staff,sword],combatOptions:{flurry:true},...changes});
 const plain=lv=>character(Array(lv).fill('monk'),{inventory:[fist,staff,sword]});
 let s=stats(monk(1),fist);
 assert.equal(s.attack,stats(plain(1),fist).attack-2);assert.deepEqual(s.iterative,[s.attack,s.attack]);
 assert.equal(stats(monk(5),fist).attack,stats(plain(5),fist).attack-1);
 assert.equal(stats(monk(9),fist).attack,stats(plain(9),fist).attack);
 s=stats(monk(11),fist);
 assert.deepEqual(s.iterative,[s.attack,s.attack,s.attack,s.attack-5],'PHB Table 3-10: +8/+8/+8/+3 at 11th');
 assert.equal(stats(monk(4),staff).iterative.length,2,'quarterstaff is a special monk weapon');
 assert.match(stats(monk(4),sword).unavailable,/monk weapons/);
 const armored=monk(4,{inventory:[fist,{...weapon('gear-sword-short'),equipped:false},{...R.equipCatalog.find(i=>i.id==='gear-leather'),instanceId:'leather',quantity:1,equipped:true}]});
 assert.match(R.derive(armored).combat.problems[0],/armor/);
 assert.equal(stats(armored,fist).iterative.length,1);
});
test('Rapid Shot: one extra ranged attack at the highest bonus, -2 on each ranged attack',()=>{
 const bow=weapon('gear-longbow'),sword=weapon('gear-longsword');
 const base=fighter(6,{feats:feats('Point Blank Shot','Rapid Shot'),inventory:[bow,sword]}),ch={...base,combatOptions:{rapidShot:true}};
 const s=stats(ch,bow);
 assert.equal(s.attack,stats(base,bow).attack-2);
 assert.deepEqual(s.iterative,[s.attack,s.attack,s.attack-5]);
 assert.equal(stats(ch,sword).attack,stats(base,sword).attack);
 assert.match(R.derive(fighter(6,{inventory:[bow],combatOptions:{rapidShot:true}})).combat.problems[0],/needs the feat/);
});
test('characters without combat options are unchanged; import validates the new field',()=>{
 const sword=weapon('gear-longsword');
 const ch=fighter(6,{inventory:[sword]});
 assert.deepEqual(stats(ch,sword).iterative,[stats(ch,sword).attack,stats(ch,sword).attack-5]);
 assert.deepEqual(R.derive(ch).combat.acRows,[]);
 const ok=R.validateImport(structuredClone({...ch,combatOptions:{powerAttack:2,fightingDefensively:true,offHand:sword.instanceId}}));
 assert.deepEqual(ok.combatOptions,{powerAttack:2,fightingDefensively:true,offHand:sword.instanceId});
 for(const bad of [{powerAttack:-1},{charge:'yes'},{tripleAttack:true},[]])assert.throws(()=>R.validateImport(structuredClone({...ch,combatOptions:bad})),/combat options/i);
 assert.deepEqual(normalizeCombatOptions({powerAttack:0,charge:false,offHand:''}),{});
});
test('combat option data is schema-valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validateCombatOptionRules(),[]);
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 const books={};
 for(const [id,s] of combatOptionQuotes()){
  books[s.bookId]??=JSON.parse(await readFile(new URL('../public/books/'+s.bookId+'.json',import.meta.url)));
  const text=books[s.bookId].pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,id);
  assert.ok(squash(text).includes(squash(s.quote)),id);
 }
});
test('a one-handed weapon held in two hands adds 1-1/2 Strength and doubles Power Attack damage; light weapons gain nothing',()=>{
 const long=weapon('gear-longsword'),short=weapon('gear-sword-short');
 const opts={feats:feats('Power Attack'),inventory:[long,short]};
 const base=fighter(4,opts);
 // Strength 16 (+3): one hand +3, two hands +4 (1-1/2 rounded down).
 const grip=fighter(4,{...opts,combatOptions:{twoHands:long.instanceId}});
 assert.equal(stats(grip,long).damageMod,stats(base,long).damageMod+1);
 assert.equal(stats(grip,short).damageMod,stats(base,short).damageMod,'only the chosen weapon');
 const pa=fighter(4,{...opts,combatOptions:{twoHands:long.instanceId,powerAttack:3}});
 assert.equal(stats(pa,long).damageMod,stats(base,long).damageMod+1+6);
 assert.equal(stats(pa,long).attack,stats(base,long).attack-3);
 const light=fighter(4,{...opts,combatOptions:{twoHands:short.instanceId}});
 assert.match(R.derive(light).combat.problems[0],/light weapon gives no advantage/);
 assert.equal(stats(light,short).damageMod,stats(base,short).damageMod);
 const both=fighter(4,{...opts,feats:feats('Power Attack','Two-Weapon Fighting'),combatOptions:{twoHands:long.instanceId,offHand:short.instanceId}});
 assert.match(R.derive(both).combat.problems[0],/cannot be held in two hands/);
 assert.equal(stats(both,short).offHand,true);
 assert.equal(stats(both,long).damageMod,stats(base,long).damageMod,'grip ignored while two-weapon fighting');
 // A Strength penalty is not halved or multiplied (Rules Compendium p. 151).
 const weak=(c={})=>fighter(4,{baseAbilities:abilities({str:8}),feats:feats('Two-Weapon Fighting'),inventory:[long,short],...c});
 assert.equal(stats(weak({combatOptions:{offHand:short.instanceId}}),short).damageMod,-1);
 assert.equal(stats(weak({combatOptions:{twoHands:long.instanceId}}),long).damageMod,-1);
});

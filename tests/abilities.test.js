import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateAbilities,actualAbilityLoss} from '../src/engine/abilities.js';
import {modifierInputErrors} from '../src/engine/modifier-input.js';
const effect=(stat,value,type='enhancement',extra={})=>({name:'Source '+stat+' '+value,bonuses:[{stat,value,type,...extra}]});
const weapon=name=>({...R.equipCatalog.find(w=>w.name===name),equipped:true,quantity:1});
const fixture=()=>({...R.defaultCharacter(),name:'Ability fixture',levels:Array.from({length:6},()=>({classId:'fighter',hpRoll:5,intAtLevel:10,skills:{}})),baseAbilities:{str:16,dex:12,con:12,int:10,wis:10,cha:10}});

test('enhancement +4 and +2 use only +4; other types add; sources explain suppression',()=>{
 const c=fixture();c.effects=[effect('dex',4),effect('dex',2),effect('dex',2,'morale')];const d=R.derive(c);assert.equal(d.abilities.dex,18);const suppressed=d.abilityEvaluation.traces.dex.modifiers.find(m=>!m.applied);assert.match(suppressed.reason,/Source dex 4/);assert.equal(suppressed.source,'Source dex 2');
});
test('same untyped sources suppress, distinct sources stack; inactive and unmet conditions remain visible',()=>{
 const c=fixture();c.effects=[effect('str',2,'untyped',{sourceId:' SAME '}),effect('str',4,'untyped',{sourceId:'same'}),effect('str',1,'untyped',{sourceId:'different'}),effect('str',20,'luck',{active:false}),effect('str',8,'morale',{condition:'prone'}),effect('str',9,'insight',{when:{unknown:true}})];const d=R.derive(c);assert.equal(d.abilities.str,21);assert.equal(d.abilityEvaluation.traces.str.modifiers.filter(m=>!m.applied).length,4);c.conditions=['prone'];assert.equal(R.derive(c).abilities.str,29);
});
test('temporary DEX updates AC Reflex ranged attack initiative and skills; disable restores all',()=>{
 const c=fixture(),before=structuredClone(c),base=R.derive(c);c.effects=[effect('dex',4)];const d=R.derive(c);assert.deepEqual([d.ac,d.saves.ref,d.initiative,d.skills.balance.total],[13,5,3,3]);assert.equal(R.weaponStats(c,weapon('Longbow')).attack,9);assert.equal(R.weaponStats(c,weapon('Longsword')).attack,9);c.effects[0].active=false;const restored=R.derive(c);for(const k of ['abilities','mods','ac','saves','initiative','skills'])assert.deepEqual(restored[k],base[k]);assert.deepEqual(c.baseAbilities,before.baseAbilities);
});
test('temporary STR propagates to melee and two-handed damage without altering ranged attack',()=>{
 const c=fixture();c.effects=[effect('str',4)];assert.equal(R.weaponStats(c,weapon('Longsword')).attack,11);assert.equal(R.weaponStats(c,weapon('Longsword')).damage,'1d8+5');assert.equal(R.weaponStats(c,weapon('Greatsword')).damage,'2d6+7');assert.equal(R.weaponStats(c,weapon('Longbow')).attack,7);
});
test('CON changes update Fortitude and retroactive HP with one-hit-point-per-HD floor',()=>{
 const c=fixture();c.effects=[effect('con',4)];assert.equal(R.derive(c).saves.fort,8);assert.equal(R.derive(c).hpMax,48);c.effects=[effect('con',-10,'untyped')];assert.equal(R.derive(c).saves.fort,1);assert.equal(R.derive(c).hpMax,6);
});
test('damage and drain accumulate separately, including repeated sources, and never expire with buffs',()=>{
 const c=fixture();c.effects=[effect('dex',4)];c.abilityLosses=[{ability:'dex',kind:'damage',amount:2,source:'Poison'},{ability:'dex',kind:'damage',amount:2,source:'Poison'},{ability:'dex',kind:'drain',amount:1,source:'Creature'}];assert.equal(R.derive(c).abilities.dex,11);c.effects[0].active=false;const d=R.derive(c);assert.equal(d.abilities.dex,7);assert.equal(d.abilityEvaluation.traces.dex.loss,5);assert.equal(d.abilityEvaluation.traces.dex.modifiers.filter(m=>m.type==='damage'&&m.applied).length,2);assert.match(d.abilityEvaluation.traces.dex.modifiers.find(m=>m.type==='drain').reason,/magical restoration/);c.abilityLosses=c.abilityLosses.filter(l=>l.kind!=='damage');assert.equal(R.derive(c).abilities.dex,11);
});
test('penalties change scores rather than applying 5e odd-damage shortcuts; no loss inferred by name',()=>{
 const c=fixture();c.effects=[{...effect('dex',-1,'untyped'),name:'Ability drain (legacy notes only)'}];assert.equal(R.derive(c).abilities.dex,11);assert.equal(R.derive(c).mods.dex,0);assert.equal(R.derive(c).abilityEvaluation.traces.dex.loss,0);assert.equal(c.abilityLosses,undefined);
});
test('zero scores clamp at zero and report source-backed states without negative point tracking',()=>{
 for(const a of R.ABILITIES){const c=fixture();c.abilityLosses=[actualAbilityLoss({ability:a,kind:'damage',amount:100,source:'Test loss'},c.baseAbilities[a])];const d=R.derive(c);assert.equal(d.abilities[a],0);assert.equal(d.mods[a],-5);assert.equal(d.abilityEvaluation.zeroStates[0].ability,a);assert.equal(c.abilityLosses[0].amount,c.baseAbilities[a]);assert.match(d.abilityEvaluation.zeroStates[0].description,a==='con'?/Dead/:/helpless/);}
});
test('legacy save/load and new loss ledger preserve permanent scores and activation metadata',()=>{
 const c=fixture();c.effects=[effect('dex',4),effect('str',2,'untyped',{active:false})];const legacy=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(legacy).abilities.dex,16);assert.deepEqual(legacy.baseAbilities,c.baseAbilities);c.abilityLosses=[{ability:'dex',kind:'drain',amount:3,source:'Verified loss'}];const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(loaded).abilities.dex,13);assert.deepEqual(loaded.abilityLosses,c.abilityLosses);assert.throws(()=>R.validateImport({...c,abilityLosses:[{ability:'dex',kind:'drain',amount:-2,source:'Bad'}]}));
});
test('equipped item, effect and individual toggles use identical ability activation',()=>{
 const c=fixture();c.inventory=[{name:'Dexterity item',kind:'gear',quantity:1,equipped:true,bonuses:[{stat:'dex',type:'enhancement',value:2}]}];c.effects=[effect('dex',4,'enhancement',{active:false})];assert.equal(R.derive(c).abilities.dex,14);c.inventory[0].active=false;assert.equal(R.derive(c).abilities.dex,12);c.effects[0].bonuses[0].active=true;assert.equal(R.derive(c).abilities.dex,16);
});
test('fatigue/exhaustion and entanglement are traceable score penalties, fear remains a check penalty',()=>{
 const c=fixture();c.conditions=['fatigued','exhausted','entangled','shaken'];const d=R.derive(c);assert.equal(d.abilities.dex,2);assert.equal(d.abilities.str,10);assert.equal(d.checkPenalty,-2);assert.equal(d.abilityEvaluation.traces.dex.modifiers.length,2);
});
test('positive inherent bonuses cap at +5; damage/drain cannot be smuggled into typed stacking',()=>{
 const c=fixture();c.effects=[effect('str',8,'inherent')];assert.equal(R.derive(c).abilities.str,21);assert.match(R.derive(c).abilityEvaluation.traces.str.modifiers[0].reason,/limited/);assert.ok(modifierInputErrors({stat:'str',value:8,type:'inherent'}).length);c.effects=[effect('str',-4,'untyped',{abilityChange:'drain'})];assert.equal(R.derive(c).abilities.str,16);assert.match(R.derive(c).abilityEvaluation.traces.str.modifiers[0].reason,/loss ledger/);
});
test('explicit no-bonus-spell mental enhancement increases DCs without extra bonus spells or skill points',()=>{
 const c=fixture();c.levels=Array.from({length:5},()=>({classId:'wizard',hpRoll:4,intAtLevel:14,skills:{}}));c.baseAbilities.int=14;const points=R.skillSummary(c).earned,before=R.spellSlots(c,'wizard');c.effects=[effect('int',4,'enhancement',{bonusSpells:false})];const slots=R.spellSlots(c,'wizard');assert.equal(R.derive(c).abilities.int,18);assert.deepEqual(slots.map(s=>s.max),before.map(s=>s.max));assert.equal(slots[1].dc,before[1].dc+2);assert.equal(R.skillSummary(c).earned,points);
});
test('evaluation and imports reject malformed losses; effective changes never write base scores',()=>{
 const c=fixture(),before=structuredClone(c);evaluateAbilities(c);assert.deepEqual(c,before);assert.throws(()=>actualAbilityLoss({ability:'str',kind:'damage',amount:2,source:'Test'},0));assert.throws(()=>R.validateImport({...c,effects:[effect('dex',2,'enhancement',{active:'yes'})]}));
});
test('ability rule references and source fingerprints match the available PHB and DMG pages',()=>{
 const data=JSON.parse(readFileSync(new URL('../src/rules-data/ability-effects.json',import.meta.url)));for(const source of data.sources){const book=JSON.parse(readFileSync(new URL('../public/books/'+source.bookId+'.json',import.meta.url)));for(const p of source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.sha256);}
});

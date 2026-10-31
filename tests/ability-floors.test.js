import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {resolveFloorModifier,floorModifierErrors,FLOOR_ORDERS} from '../src/engine/ability-floors.js';
const character=(str=10)=>({...R.defaultCharacter(),name:'Floor fixture',baseAbilities:{str,dex:10,con:10,int:10,wis:10,cha:10},levels:Array.from({length:6},()=>({classId:'fighter',hpRoll:5,intAtLevel:10,skills:{}}))});
const ray=(value,extra={})=>({id:'ray'+value,name:'Ray of Enfeeblement',bonuses:[{stat:'str',type:'untyped',value,abilityRuleId:'ray-of-enfeeblement',...extra}]});
const row=d=>d.abilityEvaluation.traces.str.modifiers.find(m=>m.applied&&m.abilityRuleId);
const sword=()=>({...R.equipCatalog.find(w=>w.name==='Longsword'),equipped:true,quantity:1});

const confirm=c=>{c.effects[0].bonuses[0].floorOrderBasis=R.derive(c).abilityEvaluation.traces.str.floorContext;};

test('source penalty stays unchanged when Strength remains above one',()=>{
 const c=character(16);c.effects=[ray(-5)];const d=R.derive(c);assert.equal(d.abilities.str,11);assert.equal(row(d).originalValue,-5);assert.equal(row(d).effectiveValue,-5);assert.equal(row(d).floorBasis,16);
});
test('only the source penalty is limited; floor explanation and PHB attribution survive',()=>{
 const c=character(6);c.effects=[ray(-8)];const d=R.derive(c),m=row(d);assert.equal(d.abilities.str,1);assert.equal(m.originalValue,-8);assert.equal(m.value,-5);assert.match(m.reason,/Original penalty -8; effective -5/);assert.deepEqual(m.sourceRef,{bookId:'player-s-handbook',pdfPage:269});assert.equal(c.baseAbilities.str,6);
});
test('caster-level contribution increases per two levels and caps at +5 without inventing a die',()=>{
 for(const [casterLevel,die,expected] of [[1,1,-1],[1,6,-6],[2,3,-4],[3,3,-4],[8,6,-10],[10,6,-11],[20,6,-11],[1000,1,-6]])assert.equal(resolveFloorModifier({stat:'str',abilityRuleId:'ray-of-enfeeblement',penaltyInput:'rolled',casterLevel,penaltyDie:die}).value,expected);
 for(const args of [{casterLevel:0,penaltyDie:1},{casterLevel:2,penaltyDie:0},{casterLevel:2,penaltyDie:7},{casterLevel:2},{casterLevel:2.5,penaltyDie:1},{casterLevel:true,penaltyDie:1},{casterLevel:2,penaltyDie:[1]}])assert.ok(floorModifierErrors({stat:'str',abilityRuleId:'ray-of-enfeeblement',penaltyInput:'rolled',...args}).length);
});
test('resolved inputs require explicit whole negative penalties within unmodified spell range',()=>{
 for(const value of ['',0,1,-12,-2.5])assert.ok(floorModifierErrors({stat:'str',abilityRuleId:'ray-of-enfeeblement',value}).length);
 for(const value of [-1,-11])assert.deepEqual(floorModifierErrors({stat:'str',abilityRuleId:'ray-of-enfeeblement',value}),[]);
});
test('enhancement bonuses are stacked first and the floor recalculates when they change',()=>{
 const c=character(6);c.effects=[ray(-11),{name:'Enhancement',bonuses:[{stat:'str',value:4,type:'enhancement'}]},{name:'Weaker enhancement',bonuses:[{stat:'str',value:2,type:'enhancement'}]}];const d=R.derive(c);assert.equal(d.abilities.str,1);assert.equal(row(d).value,-9);c.effects[1].active=false;assert.equal(row(R.derive(c)).value,-7);c.effects[2].active=false;assert.equal(row(R.derive(c)).value,-5);
});
test('repeated rays share the registered source even with conflicting user identities',()=>{
 const c=character(16);c.effects=[ray(-4,{sourceId:'a'}),ray(-6,{sourceId:'b'})];assert.equal(R.derive(c).abilities.str,10);assert.equal(R.derive(c).abilityEvaluation.traces.str.modifiers.filter(m=>m.abilityRuleId&&m.applied).length,1);c.effects[1].active=false;assert.equal(R.derive(c).abilities.str,12);
});
test('later independent damage and drain can reduce Strength below this source minimum',()=>{
 const c=character();c.effects=[ray(-8,{floorOrder:FLOOR_ORDERS[0]})];c.abilityLosses=[{ability:'str',kind:'damage',amount:3,source:'Poison'},{ability:'str',kind:'drain',amount:1,source:'Drain'}];confirm(c);const d=R.derive(c);assert.equal(d.abilities.str,0);assert.equal(row(d).value,-8);assert.equal(d.abilityEvaluation.traces.str.loss,4);assert.equal(d.abilityEvaluation.floorReviews.length,0);
});
test('declared existing losses limit only the new source; an already zero score is never raised',()=>{
 const c=character();c.effects=[ray(-8,{floorOrder:FLOOR_ORDERS[1]})];c.abilityLosses=[{ability:'str',kind:'damage',amount:4,source:'Existing damage'}];confirm(c);let d=R.derive(c);assert.equal(d.abilities.str,1);assert.equal(row(d).value,-5);assert.equal(row(d).floorBasis,6);c.abilityLosses[0].amount=10;confirm(c);d=R.derive(c);assert.equal(d.abilities.str,0);assert.equal(row(d).value,0);
});
test('mixed reductions without a declared order are explicitly unresolved, not silently clamped',()=>{
 const c=character();c.effects=[ray(-8)];c.conditions=['fatigued'];const d=R.derive(c);assert.equal(d.abilityEvaluation.floorReviews.length,1);assert.ok(d.abilityEvaluation.traces.str.modifiers.some(m=>m.abilityRuleId&&!m.applied&&m.reason.includes('unresolved')));
 c.effects[0].bonuses[0].floorOrder=FLOOR_ORDERS[0];confirm(c);assert.equal(R.derive(c).abilities.str,0);c.effects[0].bonuses[0].floorOrder=FLOOR_ORDERS[1];confirm(c);assert.equal(R.derive(c).abilities.str,1);
});
test('effect, row and condition switches remove and restore the floor without changing base state',()=>{
 const c=character(6);c.effects=[ray(-8,{condition:'prone'})];assert.equal(R.derive(c).abilities.str,6);c.conditions=['prone'];assert.equal(R.derive(c).abilities.str,1);c.effects[0].bonuses[0].active=false;assert.equal(R.derive(c).abilities.str,6);c.effects[0].bonuses[0].active=true;c.effects[0].active=false;assert.equal(R.derive(c).abilities.str,6);assert.equal(c.baseAbilities.str,6);
});
test('melee attacks Strength damage and Strength skills use the restricted score',()=>{
 const c=character(6);c.effects=[ray(-8)];const d=R.derive(c),w=R.weaponStats(c,sword());assert.equal(w.attack,1);assert.equal(w.damage,'1d8-5');assert.equal(d.skills.climb.total,-5);c.effects[0].active=false;assert.equal(R.weaponStats(c,sword()).attack,4);assert.equal(R.derive(c).skills.climb.total,-2);
});
test('legacy names remain generic; source-specific records round trip without destructive migration',()=>{
 const c=character(6);c.effects=[{name:'Ray of Enfeeblement',bonuses:[{stat:'str',type:'untyped',value:-8}]}];const before=structuredClone(c),legacy=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(legacy).abilities.str,0);assert.deepEqual(c,before);c.effects=[ray(-8)];const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(loaded).abilities.str,1);assert.equal(loaded.effects[0].bonuses[0].value,-8);assert.deepEqual(loaded.baseAbilities,c.baseAbilities);
});
test('invalid imported rule metadata is rejected and a forged generic floor does not execute',()=>{
 const c=character();c.effects=[ray(-12)];assert.throws(()=>R.validateImport(c));c.effects=[ray(-3,{floorOrder:'invented'})];assert.throws(()=>R.validateImport(c));c.effects=[{name:'Generic',bonuses:[{stat:'str',type:'untyped',value:-20,scoreRestriction:{minimumScore:1}}]}];assert.equal(R.derive(c).abilities.str,0);
});
test('registered source floor page fingerprints match actual uploaded PHB sections',()=>{
 const data=JSON.parse(readFileSync(new URL('../src/rules-data/ability-floors.json',import.meta.url))),book=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of data.source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.sha256);
});

test('changed independent reductions invalidate an earlier order confirmation',()=>{const c=character();c.effects=[ray(-8,{floorOrder:FLOOR_ORDERS[1]})];c.abilityLosses=[{ability:'str',kind:'damage',amount:2,source:'Existing loss'}];confirm(c);assert.equal(R.derive(c).abilityEvaluation.floorReviews.length,0);c.abilityLosses.push({ability:'str',kind:'drain',amount:1,source:'New independent loss'});assert.equal(R.derive(c).abilityEvaluation.floorReviews.length,1);confirm(c);assert.equal(R.derive(c).abilities.str,1);const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(loaded).abilityEvaluation.floorReviews.length,0);});

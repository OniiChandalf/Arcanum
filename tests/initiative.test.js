import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateInitiative,initiativeRoll,IMPROVED_INITIATIVE} from '../src/engine/initiative.js';
import {modifierInputErrors} from '../src/engine/modifier-input.js';
const character=()=>({...R.defaultCharacter(),name:'Initiative fixture',baseAbilities:{str:10,dex:14,con:10,int:10,wis:10,cha:10}});
const effect=(value,type='untyped',extra={})=>({name:'Initiative '+value,bonuses:[{stat:'initiative',type,value,...extra}]});

test('ordinary initiative uses effective Dexterity, ignoring armor Dex cap and skill-only bonuses',()=>{
 const c=character();c.inventory=[{kind:'armor',name:'Armor',equipped:true,quantity:1,armor:6,maxDex:0,acp:-6}];c.effects=[{name:'Skill boon',bonuses:[{stat:'skills',type:'luck',value:8},{stat:'skill:balance',type:'competence',value:5},{stat:'dex-checks',type:'luck',value:7}]}];const d=R.derive(c);assert.equal(d.initiative,2);assert.equal(d.initiativeTrace.modifiers.length,1);assert.equal(d.initiativeTrace.modifiers[0].value,2);
});
test('Improved Initiative uses source-verified structured +4 once despite duplicate feat records',()=>{
 const c=character();c.feats=[{id:'one',name:'Improved Initiative'},{id:'two',name:'improved initiative'}];const d=R.derive(c);assert.equal(d.initiative,6);assert.equal(d.initiativeTrace.modifiers.filter(m=>m.sourceId===IMPROVED_INITIATIVE.sourceId).length,1);assert.deepEqual(d.initiativeTrace.modifiers[1].sourceRef,{bookId:'player-s-handbook',pdfPage:96});
});
test('declared feat-derived modifiers normalize identity/type and do not double-count the actual feat',()=>{
 const c=character();c.feats=[{id:'feat-improved-initiative',name:'Improved Initiative'}];c.effects=[effect(4,'luck',{initiativeRuleId:'improved-initiative',sourceId:'arbitrary'}),effect(4,'untyped',{sourceId:' FEAT:IMPROVED-INITIATIVE '})];const d=R.derive(c);assert.equal(d.initiative,6);assert.equal(d.initiativeTrace.modifiers.filter(m=>m.applied&&m.sourceId===IMPROVED_INITIATIVE.sourceId).length,1);assert.equal(d.initiativeTrace.modifiers.filter(m=>!m.applied).length,2);
});
test('typed initiative bonuses/penalties share highest/worst policy; different types add',()=>{
 const c=character();c.effects=[effect(2,'luck'),effect(4,'luck'),effect(-1,'luck'),effect(-3,'luck'),effect(1,'insight')];assert.equal(R.derive(c).initiative,4);
});
test('untyped source identity suppresses duplicates while distinct sources stack',()=>{
 const c=character();c.effects=[effect(2,'untyped',{sourceId:'same'}),effect(3,'untyped',{sourceId:' SAME '}),effect(4,'untyped',{sourceId:'different'})];const d=R.derive(c);assert.equal(d.initiative,9);assert.match(d.initiativeTrace.modifiers.find(m=>!m.applied).reason,/Initiative 3/);
});
test('conditional initiative bonuses and static check context activate only when requirements hold',()=>{
 const c=character();c.effects=[effect(3,'luck',{condition:'prone'}),effect(2,'insight',{when:{check:'initiative'}}),effect(20,'morale',{when:{attackKind:'melee'}})];let d=R.derive(c);assert.equal(d.initiative,4);assert.match(d.initiativeTrace.modifiers[3].reason,/Context requirement not met/);c.conditions=['prone'];assert.equal(R.derive(c).initiative,7);
});
test('effect, individual and equipped-item switches preserve inactive explanations and restore totals',()=>{
 const c=character();c.effects=[{...effect(4,'luck'),active:false},effect(8,'insight',{active:false})];c.inventory=[{name:'Item',kind:'gear',quantity:1,equipped:true,bonuses:[{stat:'initiative',type:'luck',value:2}]}];assert.equal(R.derive(c).initiative,4);c.effects[0].active=true;assert.equal(R.derive(c).initiative,6);c.inventory[0].equipped=false;c.effects[0].active=false;assert.equal(R.derive(c).initiative,2);assert.ok(R.derive(c).initiativeTrace.modifiers.some(m=>m.reason==='Inactive source'));
});
test('verified ability-check penalties affect initiative once per fear family and separately for sickened',()=>{
 const c=character();c.conditions=['shaken','frightened','panicked','sickened'];const d=R.derive(c);assert.equal(d.initiative,-2);assert.equal(d.initiativeTrace.modifiers.filter(m=>m.value===-2).length,2);
});
test('temporary Dexterity, ability damage and drain propagate and restore initiative',()=>{
 const c=character();c.feats=[{id:'feat-improved-initiative',name:'Improved Initiative'}];c.effects=[{name:'Dexterity',bonuses:[{stat:'dex',value:4,type:'enhancement'}]}];assert.equal(R.derive(c).initiative,8);c.effects[0].active=false;assert.equal(R.derive(c).initiative,6);c.abilityLosses=[{ability:'dex',kind:'damage',amount:3,source:'Damage'},{ability:'dex',kind:'drain',amount:2,source:'Drain'}];const d=R.derive(c);assert.equal(d.initiative,3);assert.equal(d.initiativeEvaluation.abilityScore,9);
});
test('actual initiative dice use exactly the preview trace and retain immutable source explanations',()=>{
 const c=character();c.effects=[effect(3,'luck',{condition:'prone'})];c.conditions=['prone'];const d=R.derive(c),dice=R.rollDice('1d20+5',()=>0.5),r=initiativeRoll(d.initiativeEvaluation,dice);assert.equal(r.d20,11);assert.equal(r.dexterity,2);assert.equal(r.otherModifiers,3);assert.equal(r.total,16);assert.deepEqual(r.trace,d.initiativeTrace);c.effects[0].active=false;assert.equal(R.derive(c).initiative,2);assert.equal(r.modifier,5);assert.equal(r.trace.modifiers[1].source,'Initiative 3');assert.throws(()=>initiativeRoll(d.initiativeEvaluation,{...dice,total:99}));
});
test('natural 1 and 20 are numeric initiative results without attack/save outcome rules',()=>{
 const e=R.derive(character()).initiativeEvaluation;for(const die of [1,20]){const r=initiativeRoll(e,R.rollDice('1d20+2',()=> (die-1)/20));assert.equal(r.total,die+2);assert.equal(r.outcome,undefined);}
});
test('legacy initiative rows and new metadata round trip without changing permanent character data',()=>{
 const c=character();c.effects=[{name:'Legacy',bonuses:[{stat:'initiative',value:1}]}];const before=structuredClone(c),loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(loaded).initiative,3);R.derive(c);assert.deepEqual(c,before);c.effects=[effect(4,'untyped',{initiativeRuleId:'improved-initiative',condition:'prone'})];c.conditions=['prone'];const next=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(R.derive(next).initiative,6);assert.deepEqual(next.effects,c.effects);assert.deepEqual(next.baseAbilities,c.baseAbilities);
});
test('initiative input validation rejects invalid registered feat values and malformed activation metadata',()=>{
 assert.ok(modifierInputErrors({stat:'initiative',value:5,type:'untyped',initiativeRuleId:'improved-initiative'}).length);assert.ok(modifierInputErrors({stat:'initiative',value:4,type:'untyped',initiativeRuleId:'unknown'}).length);const c=character();c.effects=[effect(2,'luck',{active:'yes'})];assert.throws(()=>R.validateImport(c));c.effects=[effect(2,'luck',{when:{bad:[]}})];assert.throws(()=>R.validateImport(c));
});
test('initiative and Improved Initiative source fingerprints resolve to the actual PHB sections',()=>{
 const data=JSON.parse(readFileSync(new URL('../src/rules-data/initiative.json',import.meta.url))),book=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of data.source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.sha256);assert.equal(data.feat.value,4);assert.equal(data.ties.implemented,false);
});

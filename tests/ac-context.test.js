import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateArmorClass as ac} from '../src/engine/armor-class.js';
import * as R from '../src/rules.js';
const mods=[{source:'Mail',type:'armor',value:4},{source:'Dodge',type:'dodge',value:2},{source:'Ward',type:'deflection',value:1}];
const evaluate=(context,options={},items=mods)=>ac(items,{dexterity:3,...options,context}).selected;
test('melee/ranged, touch and flat-footed are independent combinations',()=>{
 for(const attackKind of ['melee','ranged'])for(const touch of [false,true])for(const flatFooted of [false,true])assert.equal(evaluate({attackKind,touch,flatFooted}).total,10+1+(touch?0:4)+(flatFooted?0:5));
});
test('prone applies only in explicit attack kind contexts including touch and flat-footed',()=>{
 assert.equal(evaluate({attackKind:'melee',touch:true,flatFooted:true},{conditions:['prone']}).total,7);
 assert.equal(evaluate({attackKind:'ranged',touch:true,flatFooted:true},{conditions:['prone']}).total,15);
 assert.equal(evaluate({attackKind:'unspecified'},{conditions:['prone']}).total,20);
});
test('uncanny dodge retains Dex and dodge vs flat-footed and invisible attackers but not immobilization',()=>{
 for(const context of [{flatFooted:true},{invisibleAttacker:true}]){assert.equal(evaluate(context,{uncanny:true}).total,20);assert.equal(evaluate(context).total,15);}
 assert.equal(evaluate({flatFooted:true,immobilized:true},{uncanny:true}).total,15);
 assert.equal(evaluate({flatFooted:true},{uncanny:true,deniedDex:true}).total,15);
});
test('activation, condition and all context requirements are combined before stacking',()=>{
 const items=[{source:'A',sourceId:'same',type:'dodge',value:4,acAttack:'ranged',acTouch:'touch',acFlat:'no',condition:'prone'},{source:'B',sourceId:'same',type:'dodge',value:2}];
 assert.equal(evaluate({attackKind:'ranged',touch:true},{conditions:['prone']},items).total,21);
 assert.equal(evaluate({attackKind:'melee',touch:true},{conditions:['prone']},items).total,11);
 items[0].active=false;assert.equal(evaluate({attackKind:'ranged',touch:true},{conditions:['prone']},items).total,19);
});
test('legacy calls preserve three variants and do not infer attack kind or prone modifiers',()=>{
 const x=ac(mods,{dexterity:3,conditions:['prone']});assert.deepEqual(Object.keys(x),['normal','touch','flat']);assert.deepEqual([x.normal.total,x.touch.total,x.flat.total],[20,16,15]);
 const ch=R.defaultCharacter();ch.conditions=['prone'];const before=structuredClone(ch),d=R.derive(ch);ac(d.acEvaluation.modifiers,{...d.acEvaluation.options,context:{attackKind:'ranged',touch:true,flatFooted:true}});assert.deepEqual(ch,before);assert.equal(d.ac,10);
});
test('negative Dexterity survives denial and context exclusions are explained',()=>{
 const x=evaluate({attackKind:'ranged',touch:true,flatFooted:true},{dexterity:-2});assert.equal(x.total,9);assert.ok(x.modifiers.some(m=>m.reason==='Excluded from touch AC'));assert.ok(x.modifiers.some(m=>m.reason.includes('dodge bonus lost')));
});

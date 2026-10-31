import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateArmorClass as ac} from '../src/engine/armor-class.js';
import * as R from '../src/rules.js';
const m=(type,value,sourceId=type)=>({type,value,sourceId,source:sourceId});
test('armor shield natural and enhancement are omitted for touch, deflection survives',()=>{
 const x=ac([m('armor',4),m('shield',2),m('natural',3),m('natural-enhancement',2),m('deflection',1)],{dexterity:2});
 assert.equal(x.normal.total,24);assert.equal(x.touch.total,13);assert.equal(x.flat.total,22);
});
test('highest typed bonus and worst typed penalty apply separately',()=>{
 const x=ac([m('deflection',2,'a'),m('deflection',4,'b'),m('deflection',-1,'c'),m('deflection',-3,'d')]);assert.equal(x.normal.total,11);assert.equal(x.normal.modifiers.filter(m=>!m.applied).length,2);
});
test('distinct dodge untyped and circumstance sources stack; repeated sources do not',()=>{
 for(const type of ['dodge','untyped','circumstance']){assert.equal(ac([m(type,2,'a'),m(type,3,'b'),m(type,2,'a')]).normal.total,15);}
});
test('same circumstance identity does not stack despite different sources',()=>{assert.equal(ac([{...m('circumstance',2,'a'),circumstanceId:'cover'},{...m('circumstance',4,'b'),circumstanceId:'cover'}]).normal.total,14);});
test('flat-footed denies positive dex and dodge, uncanny dodge retains them',()=>{
 const mods=[m('dodge',2)];assert.equal(ac(mods,{dexterity:3}).flat.total,10);assert.equal(ac(mods,{dexterity:3,uncanny:true}).flat.total,15);assert.equal(ac(mods,{dexterity:3,uncanny:true,deniedDex:true}).flat.total,10);
});
test('dex penalties survive denial and armor caps only restrict positive dex',()=>{assert.equal(ac([],{dexterity:-2,maxDex:1,deniedDex:true}).flat.total,8);assert.equal(ac([],{dexterity:4,maxDex:1}).touch.total,11);});
test('conditional and inactive modifiers remain traceable without applying',()=>{
 const mods=[{...m('dodge',4),condition:'prone'},{...m('luck',2),active:false}];assert.equal(ac(mods).normal.total,10);assert.equal(ac(mods,{conditions:['prone']}).normal.total,14);assert.ok(ac(mods).normal.modifiers.some(m=>m.reason.includes('Condition')));
});
test('natural armor enhancement stacks with base natural but not itself',()=>{assert.equal(ac([m('natural',3),m('natural-enhancement',2,'a'),m('natural-enhancement',4,'b')]).normal.total,17);});
test('derive preserves saved data and suppresses duplicate named effects including penalties',()=>{
 const ch=R.defaultCharacter();ch.effects=[{name:'Ward',bonuses:[{stat:'ac',type:'untyped',value:2}]},{name:'Ward',bonuses:[{stat:'ac',type:'untyped',value:2}]}];const before=structuredClone(ch);assert.equal(R.derive(ch).ac,12);assert.deepEqual(ch,before);assert.ok(R.derive(ch).acTrace.normal.modifiers.some(m=>!m.applied));
});

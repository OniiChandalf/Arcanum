import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateSavingThrows} from '../src/engine/saving-throws.js';
import fixtures from '../src/rules-data/saving-throws.json' with {type:'json'};
const ch=(classes=['fighter'],abilities={})=>({...R.defaultCharacter(),baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10,...abilities},levels:classes.map(classId=>({classId,hpRoll:5,intAtLevel:10,skills:{}}))});
const effect=(name,bonuses,extra={})=>({id:name,name,bonuses,...extra});
for(const f of fixtures.fixtures)test('verified save fixture: '+f.name,()=>assert.deepEqual(Object.values(R.derive(ch(f.classes,f.abilities)).saves),f.expected));
test('general/specific resistance bonuses share stacking; typed penalties use worst',()=>{
 const c=ch();c.effects=[effect('cloak',[{stat:'saves',type:'resistance',value:2}]),effect('ward',[{stat:'fort',type:'resistance',value:4}]),effect('curse',[{stat:'fort',type:'luck',value:-2}]),effect('curse2',[{stat:'fort',type:'luck',value:-3}])];const d=R.derive(c);assert.equal(d.saves.fort,3);assert.equal(d.saves.ref,2);assert.equal(d.saveTrace.fort.modifiers.filter(m=>!m.applied).length,2);
});
test('same-source copies suppress, conditions and individual/effect switches apply',()=>{
 const c=ch();c.effects=[effect('A',[{stat:'saves',type:'untyped',value:2,sourceId:'same'}]),effect('B',[{stat:'saves',type:'untyped',value:3,sourceId:'same'}]),effect('C',[{stat:'saves',type:'untyped',value:8,condition:'prone'}]),effect('D',[{stat:'saves',type:'untyped',value:20,active:false}]),effect('E',[{stat:'saves',type:'untyped',value:20}],{active:false})];assert.equal(R.derive(c).saves.fort,5);c.conditions=['prone'];assert.equal(R.derive(c).saves.fort,13);
});
test('fear and sickness stack; ability penalties recalculate saves without armor Dex cap',()=>{
 const c=ch(['fighter'],{dex:18});c.conditions=['shaken','frightened','sickened'];assert.deepEqual(R.derive(c).saves,{fort:-2,ref:0,will:-4});c.conditions=['exhausted'];assert.equal(R.derive(c).saves.ref,1);
});
test('halfling fear morale bonus stacks with racial bonus, context effects remain previews',()=>{
 const c=ch();c.raceId='halfling';const d=R.derive(c);assert.deepEqual(d.saves,{fort:3,ref:2,will:1});const fear=evaluateSavingThrows(d.saveEvaluation,{fear:true});assert.deepEqual(Object.values(fear).map(t=>t.total),[5,4,3]);assert.deepEqual(d.saves,{fort:3,ref:2,will:1});
 c.effects=[effect('courage',[{stat:'saves',type:'morale',value:4,saveAgainst:'fear'}])];assert.equal(evaluateSavingThrows(R.derive(c).saveEvaluation,{fear:true}).fort.total,7);
});
test('Divine Grace uses only positive Charisma; core save feats add independently',()=>{
 const c=ch(['paladin','paladin'],{cha:8});assert.deepEqual(R.derive(c).saves,{fort:3,ref:0,will:0});c.feats=['Great Fortitude','Lightning Reflexes','Iron Will'].map(name=>({id:R.slug(name),name}));assert.deepEqual(R.derive(c).saves,{fort:5,ref:2,will:2});
});
test('save contexts combine with conditions and shared when; saves do not change AC or character data',()=>{
 const c=ch();c.effects=[effect('poison ward',[{stat:'fort',type:'resistance',value:4,source:'Amulet',saveAgainst:'poison',when:{spells:true}}])];const before=structuredClone(c),d=R.derive(c);assert.equal(d.saves.fort,2);assert.equal(evaluateSavingThrows(d.saveEvaluation,{poison:true,spells:true}).fort.total,6);assert.equal(evaluateSavingThrows(d.saveEvaluation,{poison:true}).fort.total,2);assert.equal(d.ac,10);assert.deepEqual(c,before);
});
test('save source fingerprints match available PHB pages',()=>{
 const b=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of fixtures.source.pages)assert.equal(createHash('sha256').update(b.pages[p.pdfPage-1].text).digest('hex'),p.sha256);
});

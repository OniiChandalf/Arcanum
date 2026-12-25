import test from 'node:test';
import assert from 'node:assert/strict';
import {specialistSlotOptions,evaluateSpecialistSlots,prepareSpecialistSlot,spendSpecialistSlot,refreshSpecialistSlots,normalizeSpecialistSlots,specialistSlotImportErrors,validateSpecialistSlotRules,specialistSlotRules,specialistSlotQuotes} from '../src/engine/specialist-slots.js';
import * as R from '../src/rules.js';

const known=[{spellId:'mm',level:1,school:'Evocation [Force]',name:'Magic Missile'},{spellId:'sl',level:1,school:'Enchantment (Compulsion)',name:'Sleep'},{spellId:'fb',level:3,school:'Evocation [Fire]',name:'Fireball'},{spellId:'rf',level:0,school:'Evocation [Cold]',name:'Ray of Frost'},{spellId:'du',level:2,school:'Conjuration/Evocation [Fire]',name:'Dual'}];

test('a specialist slot holds a known spell of the specialty school of its level or lower (PHB pp. 57, 180)',()=>{
 assert.deepEqual(specialistSlotOptions({school:'Evocation',known,slotLevel:2}).map(o=>o.name),['Dual','Magic Missile','Ray of Frost'],'dual-school spells count (RC p. 123)');
 assert.deepEqual(specialistSlotOptions({school:'Evocation',known,slotLevel:0}).map(o=>o.name),['Ray of Frost']);
 assert.deepEqual(specialistSlotOptions({school:'',known,slotLevel:3}),[]);
 assert.deepEqual(specialistSlotOptions({school:'Enchantment',known,slotLevel:3}).map(o=>o.name),['Sleep']);
});

test('slots follow the wizard slot rows; prepare, spend, refresh and stale choices',()=>{
 const slots=[{level:0,specialist:1},{level:1,specialist:1},{level:2,specialist:0}];
 let raw=prepareSpecialistSlot(undefined,1,{spellId:'mm'});
 assert.deepEqual(raw,{'1':{spellId:'mm',spent:false}});
 let rows=evaluateSpecialistSlots({school:'Evocation',slots,known,raw});
 assert.deepEqual(rows.map(r=>[r.level,r.chosen?.name??null]),[[0,null],[1,'Magic Missile']]);
 raw=spendSpecialistSlot(raw,1);assert.equal(raw['1'].spent,true);
 assert.equal(spendSpecialistSlot(raw,1),null);
 raw=refreshSpecialistSlots(raw);assert.equal(raw['1'].spent,false);
 rows=evaluateSpecialistSlots({school:'Illusion',slots,known,raw});
 assert.equal(rows[1].chosen,null);assert.match(rows[1].problem,/not a known Illusion spell/);
 assert.equal(prepareSpecialistSlot(raw,1,null),undefined);
});

test('stored specialist slots are validated on import',()=>{
 assert.deepEqual(specialistSlotImportErrors(undefined),[]);
 assert.deepEqual(specialistSlotImportErrors({'0':{spellId:'x',spent:true}}),[]);
 assert.equal(specialistSlotImportErrors({'10':{spellId:'x'}}).length,1);
 assert.equal(specialistSlotImportErrors([]).length,1);
 assert.deepEqual(normalizeSpecialistSlots({'2':{spellId:'x'},'q':1}),{'2':{spellId:'x',spent:false}});
 assert.throws(()=>R.validateImport({...R.defaultCharacter(),specialistSlots:{'1':{spellId:''}}}),/Invalid specialist slots/);
 assert.deepEqual(validateSpecialistSlotRules(specialistSlotRules),[]);
 assert.equal(specialistSlotQuotes().length,3);
});

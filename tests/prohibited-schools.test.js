import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
import {prohibitedSchoolCount,prohibitedSchoolChoices,prohibitedSchoolProblems,spellProhibitedSchools,normalizeProhibitedSchools,prohibitedSchoolImportErrors,validateProhibitedSchoolRules,prohibitedSchoolQuotes} from '../src/engine/prohibited-schools.js';
import {evaluateSpecialistSlots} from '../src/engine/specialist-slots.js';

test('specialists give up two schools, diviners one, never divination (PHB p. 57)',()=>{
 assert.equal(prohibitedSchoolCount('Evocation'),2);
 assert.equal(prohibitedSchoolCount('Divination'),1);
 assert.equal(prohibitedSchoolCount(''),0);
 assert.equal(prohibitedSchoolCount('Universal'),0,'universal is not a specialty');
 assert.deepEqual(prohibitedSchoolChoices('Evocation'),['Abjuration','Conjuration','Enchantment','Illusion','Necromancy','Transmutation']);
 assert.ok(!prohibitedSchoolChoices('Divination').includes('Divination'));
 assert.deepEqual(prohibitedSchoolProblems('Evocation',['Enchantment','Necromancy']),[]);
 assert.deepEqual(prohibitedSchoolProblems('Divination',['Necromancy']),[]);
 assert.match(prohibitedSchoolProblems('Evocation',['Enchantment']).join(' '),/gives up two other schools/);
 assert.match(prohibitedSchoolProblems('Evocation',['Divination','Enchantment']).join(' '),/Divination can never be a prohibited school/);
 assert.match(prohibitedSchoolProblems('Evocation',['Evocation','Enchantment']).join(' '),/specialty school cannot also be prohibited/);
 assert.deepEqual(prohibitedSchoolProblems('',[]),[],'generalists have none');
 assert.deepEqual(normalizeProhibitedSchools(['Necromancy','Enchantment','Necromancy','Universal']),['Enchantment','Necromancy']);
});

test('a spell of a prohibited school, or a dual-school spell with one, is ruled out (PHB p. 57; RC p. 123)',()=>{
 assert.deepEqual(spellProhibitedSchools('Enchantment (Compulsion) [Mind-Affecting]',['Enchantment','Necromancy']),['enchantment']);
 assert.deepEqual(spellProhibitedSchools('Conjuration/Necromancy',['Enchantment','Necromancy']),['necromancy']);
 assert.deepEqual(spellProhibitedSchools('Evocation [Fire]',['Enchantment','Necromancy']),[]);
 assert.deepEqual(spellProhibitedSchools('Universal',['Enchantment','Necromancy']),[]);
 const ch={...R.defaultCharacter(),school:'Evocation',prohibitedSchools:['Enchantment','Necromancy']};
 const charm={name:'Charm Person',meta:{School:'Enchantment (Charm) [Mind-Affecting]'}};
 assert.deepEqual(R.spellProhibited(ch,charm,'wizard'),['enchantment']);
 assert.deepEqual(R.spellProhibited(ch,charm,'sorcerer'),[],'sorcerers have no prohibited schools');
 assert.deepEqual(R.spellProhibited({...ch,school:''},charm,'wizard'),[],'generalist');
 assert.deepEqual(R.spellProhibited({...ch,prohibitedSchools:undefined},charm,'wizard'),[],'not recorded yet (PRH-001)');
 // The specialist slot never offers a dual-school spell with a prohibited school.
 const known=[{spellId:'a',level:1,school:'Evocation/Necromancy',name:'Dual'},{spellId:'b',level:1,school:'Evocation [Force]',name:'Missile'}];
 const rows=evaluateSpecialistSlots({school:'Evocation',slots:[{level:1,specialist:1,max:3,available:true}],known:known.filter(k=>!spellProhibitedSchools(k.school,ch.prohibitedSchools).length)});
 assert.deepEqual(rows[0].options.map(o=>o.name),['Missile']);
});

test('prohibited schools import validation and sourced data',()=>{
 assert.deepEqual(prohibitedSchoolImportErrors(undefined),[]);
 assert.deepEqual(prohibitedSchoolImportErrors([]),[]);
 assert.deepEqual(prohibitedSchoolImportErrors(['Enchantment','Necromancy']),[]);
 assert.equal(prohibitedSchoolImportErrors(['Divination']).length,1);
 assert.equal(prohibitedSchoolImportErrors(['Enchantment','Enchantment']).length,1);
 assert.equal(prohibitedSchoolImportErrors(['A','B','C']).length,1);
 assert.equal(prohibitedSchoolImportErrors('Enchantment').length,1);
 assert.throws(()=>R.validateImport({...R.defaultCharacter(),prohibitedSchools:['Divination']}),/Invalid prohibited schools/);
 assert.deepEqual(validateProhibitedSchoolRules(),[]);
 assert.equal(prohibitedSchoolQuotes().length,5);
});

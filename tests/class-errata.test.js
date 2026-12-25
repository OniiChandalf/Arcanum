// Official errata applied to supplement catalog classes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as R from '../src/rules.js';
import {classErrata,validateClassErrata,applyClassErrata} from '../src/engine/class-errata.js';

const catalog=JSON.parse(await readFile(new URL('../src/book-classes.json',import.meta.url)));

test('the corrections are valid and name their catalog class',()=>{
 assert.deepEqual(validateClassErrata(classErrata,catalog),[]);
 assert.deepEqual(classErrata.corrections.map(c=>c.id),['complete-adventurer.scout.disable-device','complete-divine.shugenja.level-20-cantrips','complete-divine.shugenja.spell-progression']);
 const bad=structuredClone(classErrata);bad.corrections[0].referenceId='other';
 assert.notDeepEqual(validateClassErrata(bad,catalog),[]);
 const both=structuredClone(classErrata);both.corrections[0].bookSource=both.corrections[1].bookSource;
 assert.notDeepEqual(validateClassErrata(both,catalog),[]);
 // An invalid file changes nothing.
 assert.equal(applyClassErrata(catalog,bad).classes,catalog);
});

test('scout: Disable Device is a class skill (Complete Adventurer errata, p. 11)',()=>{
 assert.equal(catalog.scout.classSkillsText.toLowerCase().includes('disable device'),false,'the book list lacks it');
 assert.equal(R.classSkill('scout','disable-device'),true);
 assert.equal(R.classSkill('scout','hide'),true);
 assert.equal(R.classSkill('scout','open-lock'),false);
});

test('shugenja: 8th-level spells at 16th and 9th-level spells at 18th (Complete Divine errata, p. 11)',()=>{
 const rows=R.getClass('shugenja').rows,col=(l,n)=>rows.map(r=>r.slots[l]??null).slice(n-1);
 assert.deepEqual(catalog.shugenja.rows[13].slots.slice(7,10),[3,3,null],'the book table gives 8th-level spells at 14th');
 assert.deepEqual(col(8,14),[null,null,3,4,5,6,6]);
 assert.deepEqual(col(9,14),[null,null,null,null,3,4,5]);
 assert.deepEqual(col(7,14),[3,4,5,6,6,6,6],'7th-level column unchanged');
 assert.equal(rows[19].slots[0],6,'0-level spells at 20th (extraction fix)');
 // The catalog file itself is not changed.
 assert.equal(catalog.shugenja.rows[19].slots[0],null);
});

test('a custom class with the same ID is not corrected',()=>{
 const custom=[{kind:'class',id:'scout',classData:{...catalog.scout,id:'scout'}}];
 assert.equal(R.classSkill('scout','disable-device',custom),false);
});

test('a shugenja 14 casts 7th-level spells but not 8th',()=>{
 const ch={...R.defaultCharacter(),baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:20},levels:Array.from({length:14},()=>({classId:'shugenja',hpRoll:4,intAtLevel:10,skills:{}}))};
 const slots=R.spellSlots(ch,'shugenja');
 assert.ok(slots.some(s=>s.level===7&&s.available));
 assert.ok(!slots.some(s=>s.level===8&&s.available));
});

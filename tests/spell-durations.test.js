import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spellDuration,extendedDuration,validateSpellDurationRules,spellDurationRules,spellDurationQuotes} from '../src/engine/spell-durations.js';

test('per-level durations are worked out for the caster level (PHB pp. 171, 176)',()=>{
 const at=(l,cl)=>spellDuration(l,cl).text;
 assert.equal(at('1 min./level (D)',7),'7 min. (D)');
 assert.equal(at('10 min./level',3),'30 min.');
 assert.equal(at('1 hour/level',1),'1 hour');
 assert.equal(at('2 hours/level (D)',5),'10 hours (D)');
 assert.equal(at('One day/level (D)',4),'4 days (D)');
 assert.equal(at('1 round/level',1),'1 round');
 assert.equal(at('Concentration, up to 10 min./ level (D)',6),'Concentration, up to 60 min. (D)');
 assert.equal(at('1 round + 1 round per three levels',9),'4 rounds','acid arrow at 9th level');
 assert.equal(at('1 round per three levels; see text',2),'0 rounds; see text');
 assert.equal(at('1 hour/caster level or until discharged, then 1 round/caster level; see text',5),'5 hours or until discharged, then 5 rounds; see text');
});

test('other lines are kept as written',()=>{
 for(const l of ['Instantaneous','Permanent','24 hours','1d4+1 rounds','See text','Concentration']){const r=spellDuration(l,9);assert.equal(r.text,l);assert.equal(r.computed,false);}
 assert.deepEqual(spellDuration('',5),{text:'',computed:false});
 assert.equal(spellDuration('1 min./level',undefined).text,'0 min.');
});

test('Extend Spell doubles timed durations only (PHB p. 94)',()=>{
 assert.deepEqual(extendedDuration('1 min./level (D)',7),{text:'14 min. (D)',doubled:true,note:''});
 assert.equal(extendedDuration('24 hours',3).text,'48 hours');
 assert.equal(extendedDuration('1 round + 1 round per three levels',9).text,'8 rounds');
 for(const l of ['Instantaneous','Permanent','Concentration, up to 1 round/level (D)','1d4+1 rounds','1 round/level or until discharged, whichever comes first','1 round per three levels; see text']){
  const r=extendedDuration(l,6);assert.equal(r.doubled,false,l);assert.match(r.note,/PHB p. 94/);
 }
});

test('every duration line in the compendium gives a result and the data is complete',async()=>{
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url),'utf8'));
 const lines=[...new Set(compendium.filter(e=>e.kind==='spell'&&e.meta?.Duration).map(e=>e.meta.Duration))];
 let computed=0;
 for(const l of lines){const r=spellDuration(l,10);assert.ok(r.text.length>0,l);assert.doesNotMatch(r.text,/\/\s*level/i,'no per-level part left: '+l);if(r.computed)computed++;}
 assert.ok(computed>=55,'most distinct per-level lines are worked out: '+computed);
 assert.deepEqual(validateSpellDurationRules(spellDurationRules),[]);
 assert.equal(spellDurationQuotes().length,4);
});

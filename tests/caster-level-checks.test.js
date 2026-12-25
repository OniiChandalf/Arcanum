import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCasterLevelChecks,casterLevelCheckExplanation,validateCasterLevelCheckRules,casterLevelCheckRules,casterLevelCheckQuotes} from '../src/engine/caster-level-checks.js';

test('a caster level check is d20 + caster level (RC p. 31, PHB p. 177)',()=>{
 const r=evaluateCasterLevelChecks({casterLevel:7,feats:[]});
 assert.equal(r.general.bonus,7);
 assert.equal(r.spellResistance.bonus,7);
 assert.equal(casterLevelCheckExplanation(r.general),'+7 Caster level (RC 31)');
});

test('Spell Penetration and Greater Spell Penetration add +2 each against spell resistance only (PHB pp. 95, 100)',()=>{
 const one=evaluateCasterLevelChecks({casterLevel:9,feats:[{name:'Spell Penetration'}]});
 assert.equal(one.general.bonus,9);assert.equal(one.spellResistance.bonus,11);
 const both=evaluateCasterLevelChecks({casterLevel:9,feats:[{name:'Spell Penetration'},{name:'Greater Spell Penetration'},{name:'Toughness'}]});
 assert.equal(both.spellResistance.bonus,13);
 assert.equal(casterLevelCheckExplanation(both.spellResistance),'+9 Caster level (RC 31), +2 Spell Penetration (PHB 100), +2 Greater Spell Penetration (PHB 95)');
});

test('bad input gives a caster level of 0 and the data is complete',()=>{
 assert.equal(evaluateCasterLevelChecks({casterLevel:-3,feats:null}).general.bonus,0);
 assert.equal(evaluateCasterLevelChecks().spellResistance.bonus,0);
 assert.deepEqual(validateCasterLevelCheckRules(casterLevelCheckRules),[]);
 assert.equal(casterLevelCheckQuotes().length,6);
});

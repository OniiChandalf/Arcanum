import test from 'node:test';
import assert from 'node:assert/strict';
import {spellTouchAttackEvaluation,validateSpellTouchAttackRules,spellTouchAttackRules,spellTouchAttackQuotes} from '../src/engine/spell-touch-attacks.js';
import {evaluateAttack} from '../src/engine/attacks.js';
import * as R from '../src/rules.js';

const lv=(c,n)=>Array.from({length:n},(_,i)=>({classId:c,hpRoll:4,intAtLevel:16,skills:{}}));
function wizard(extra={}){return {...R.defaultCharacter(),raceId:'human',levels:lv('wizard',6),baseAbilities:{str:8,dex:16,con:12,int:16,wis:10,cha:10},...extra};}

test('melee touch uses Strength and ranged touch uses Dexterity (RC p. 16)',()=>{
 const t=R.spellTouchAttacks(wizard());
 // Wizard 6: BAB +3; Str 8 (−1), Dex 16 (+3).
 assert.equal(t.melee.total,2);
 assert.equal(t.ranged.total,6);
 assert.equal(t.notice,'');
 assert.deepEqual(t.ranged.evaluation.sequence,[0],'one touch attack per roll');
});

test('size, effects, conditions and negative levels apply like on every attack roll',()=>{
 const gnome=R.spellTouchAttacks(wizard({raceId:'gnome'}));
 assert.equal(gnome.ranged.total,7,'Small size +1');
 const blessed=R.spellTouchAttacks(wizard({effects:[{id:'bless',name:'Bless',bonuses:[{stat:'attacks',type:'morale',value:1}]}]}));
 assert.equal(blessed.melee.total,3);assert.equal(blessed.ranged.total,7);
 const drained=R.spellTouchAttacks(wizard({negativeLevels:2}));
 assert.equal(drained.ranged.total,4);
 const prone=R.spellTouchAttacks(wizard({conditions:['prone']}));
 assert.equal(prone.melee.total,2-4,'prone: −4 on melee attacks');
});

test('weapon feats and Weapon Finesse are not added (TCH-001)',()=>{
 const ch=wizard({feats:[{name:'Weapon Finesse'},{name:'Weapon Focus',choice:'ray'}]});
 const t=R.spellTouchAttacks(ch);
 assert.equal(t.melee.total,2);assert.equal(t.ranged.total,6);
});

test('the pure evaluation matches evaluateAttack and the data is complete',()=>{
 const e=spellTouchAttackEvaluation('ranged',{bab:4,mods:{str:0,dex:2},size:1});
 assert.equal(evaluateAttack(e).total,7);
 assert.equal(e.ranged,true);
 assert.throws(()=>spellTouchAttackEvaluation('thrown',{}),/Unknown touch attack/);
 assert.deepEqual(validateSpellTouchAttackRules(spellTouchAttackRules),[]);
 assert.equal(spellTouchAttackQuotes().length,7);
 assert.match(spellTouchAttackRules.interpretations.find(i=>i.id==='TCH-001').rule,/Weapon Focus \(ray\) is a PHB rule \(PHB p\. 102/);
});

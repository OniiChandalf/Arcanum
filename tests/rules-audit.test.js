import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateModifiers} from '../src/engine/modifiers.js';
import {calculateArmorClass} from '../src/engine/armor-class.js';
import {evaluateSavingThrows} from '../src/engine/saving-throws.js';
import {savingThrowRoll} from '../src/engine/save-rolls.js';
import {evaluateAttack,attackRoll} from '../src/engine/attacks.js';
const weapon=name=>({...R.equipCatalog.find(w=>w.name===name),equipped:true,quantity:1,instanceId:name});
const level=classId=>({classId,hpRoll:4,intAtLevel:10,skills:{}});
const effect=(stat,bonuses)=>bonuses.map((b,i)=>({name:'Effect '+i,bonuses:[{stat,...b}]}));

test('ordinary save preview and actual roll agree for explicit false context requirements',()=>{
 const c=R.defaultCharacter();c.effects=effect('saves',[{type:'luck',value:3,when:{fear:false}}]);const e=R.derive(c).saveEvaluation;
 for(const context of [{},{fear:false},{fear:true}]){const t=evaluateSavingThrows(e,context).fort,r=savingThrowRoll(e,'fort',{context},R.rollDice('1d20'+R.signed(t.total),()=>0.5));assert.equal(r.modifier,t.total);assert.equal(r.total,11+t.total);}
 assert.equal(R.derive(c).saves.fort,5);
});
test('racial size and explicit size modifiers share the same typed policy in AC and attacks',()=>{
 const c=R.defaultCharacter();c.raceId='halfling';c.effects=[...effect('ac',[{type:'size',value:1}]),...effect('attacks',[{type:'size',value:1}])];const d=R.derive(c),a=R.weaponStats(c,weapon('Longsword'));
 assert.equal(d.acTrace.normal.modifiers.filter(m=>m.type==='size'&&m.applied).length,1);assert.equal(a.attackTrace.modifiers.filter(m=>m.type==='size'&&m.applied).length,1);
 assert.equal(d.ac,12);assert.equal(a.attack,1); // STR 8 (-1), BAB 1, size +1; fighter is proficient.
});
test('monk class AC survives flat-footed/touch but is lost in existing immobilized context',()=>{
 const c=R.defaultCharacter();c.levels=Array.from({length:5},()=>level('monk'));c.baseAbilities.wis=16;c.baseAbilities.dex=14;const d=R.derive(c),before=structuredClone(c);
 assert.equal(d.ac,16);assert.equal(d.touch,16);assert.equal(d.flat,14);
 const t=calculateArmorClass(d.acEvaluation.modifiers,{...d.acEvaluation.options,context:{touch:true,flatFooted:true,immobilized:true}}).selected;assert.equal(t.total,10);assert.ok(t.modifiers.some(m=>m.reason.includes('class AC bonus lost')));assert.deepEqual(c,before);
});
test('shared source identities normalize whitespace/case without mutating saved metadata',()=>{
 const rows=[{source:'First',sourceId:' Ward ',type:'untyped',value:2},{source:'Second',sourceId:'ward',type:'untyped',value:4}],before=structuredClone(rows);assert.equal(evaluateModifiers(rows).total,4);assert.deepEqual(rows,before);
});
test('suppression explanations reference final applied winner after multiple replacements',()=>{
 const r=evaluateModifiers([1,2,3].map(value=>({source:'Luck '+value,type:'luck',value})));assert.equal(r.total,3);for(const m of r.modifiers.filter(m=>!m.applied))assert.match(m.reason,/Luck 3/);
});
test('same-benefit circumstance identities and conditional activation are consistent across consumers',()=>{
 const c=R.defaultCharacter(),rows=[{source:'Tool A',sourceId:'a',circumstanceId:'same benefit',type:'circumstance',value:2},{source:'Tool B',sourceId:'b',circumstanceId:'SAME BENEFIT',type:'circumstance',value:4},{source:'Off',type:'untyped',value:30,active:false},{source:'Conditional',type:'luck',value:8,condition:'prone'}];c.effects=[...effect('ac',rows),...effect('saves',rows),...effect('attacks',rows)];const d=R.derive(c),a=R.weaponStats(c,weapon('Longsword'));assert.equal(d.ac,14);assert.equal(d.saves.fort,6);assert.equal(a.attack,5);for(const t of [d.acTrace.normal,d.saveTrace.fort,a.attackTrace])assert.equal(t.modifiers.filter(m=>m.type==='circumstance'&&m.applied).length,1);
});
test('typed penalties and independent untyped penalties remain consistent across consumers',()=>{
 const rows=[{type:'luck',value:-1,sourceId:'a'},{type:'luck',value:-3,sourceId:'b'},{type:'untyped',value:-2,sourceId:'c'},{type:'untyped',value:-2,sourceId:'d'}],c=R.defaultCharacter();c.effects=[...effect('ac',rows),...effect('saves',rows),...effect('attacks',rows)];const d=R.derive(c);assert.equal(d.ac,3);assert.equal(d.saves.fort,-5);assert.equal(R.weaponStats(c,weapon('Longsword')).attack,-6);
});
test('natural armor enhancement differs from generic enhancement and retains negative Dexterity',()=>{
 const rows=[{type:'natural',value:3},{type:'natural-enhancement',value:2},{type:'natural-enhancement',value:4},{type:'deflection',value:1}],r=calculateArmorClass(rows,{dexterity:-2,maxDex:1,context:{touch:true,flatFooted:true}});assert.equal(r.normal.total,16);assert.equal(r.selected.total,9);
});
test('multiclass base progressions are summed per class and bonuses do not grant iteratives',()=>{
 const c=R.defaultCharacter();c.levels=[...Array.from({length:4},()=>level('fighter')),...Array.from({length:4},()=>level('wizard'))];c.effects=effect('attacks',[{type:'luck',value:10}]);const d=R.derive(c),s=R.weaponStats(c,weapon('Longsword'));assert.equal(d.bab,6);assert.deepEqual(d.saves,{fort:5,ref:2,will:5});assert.deepEqual(s.iterative,[16,11]);assert.equal(evaluateAttack(s.attackEvaluation,{index:1}).total,11);
});
test('natural extremes retain distinct attack and save semantics with known or missing targets',()=>{
 const c=R.defaultCharacter(),d=R.derive(c),a=R.weaponStats(c,weapon('Longsword')).attackEvaluation;
 for(const die of [1,20]){const ar=attackRoll(a,{},R.rollDice('1d20+1',()=> (die-1)/20)),sr=savingThrowRoll(d.saveEvaluation,'fort',{dc:15,saveMode:'allowed'},R.rollDice('1d20+2',()=> (die-1)/20));assert.equal(ar.outcome,die===1?'miss':'hit');assert.equal(sr.outcome,die===1?'failure':'success');assert.equal(savingThrowRoll(d.saveEvaluation,'fort',{},R.rollDice('1d20+2',()=> (die-1)/20)).outcome,'unresolved');}
});
test('official PHB 2006 errata grants rogue sap proficiency without altering weapon data',()=>{
 const c=R.defaultCharacter();c.levels=[level('rogue')];const w=weapon('Sap');assert.equal(w.proficiency,'martial');assert.equal(R.weaponProficient(c,w),true);assert.equal(R.weaponStats(c,w).attack,0);
});
test('all integrated rule catalog page fingerprints resolve to uploaded PHB text',()=>{
 const book=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const name of ['armor-class-rules','modifier-stacking','attacks','saving-throws','save-immunities','audit-v13']){const data=JSON.parse(readFileSync(new URL('../src/rules-data/'+name+'.json',import.meta.url)));for(const p of data.source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.extractedPageSha256??p.sha256,name+' page '+p.pdfPage);}
});
test('repeated Weapon Focus does not stack but Greater Weapon Focus contributes separately',()=>{
 const c=R.defaultCharacter(),w=weapon('Longsword');c.feats=[{id:'one',name:'Weapon Focus',choice:w.id},{id:'two',name:'Weapon Focus',choice:w.id},{id:'three',name:'Greater Weapon Focus',choice:w.id},{id:'four',name:'Greater Weapon Focus',choice:w.id}];assert.equal(R.weaponStats(c,w).attack,3);assert.equal(c.feats.length,4);
});

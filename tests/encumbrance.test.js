import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {carryingCapacity,loadCategory,reducedSpeed,evaluateEncumbrance,effectiveArmorCategory,runMultiplier,validateEncumbranceRules,encumbranceQuotes,encumbranceRules} from '../src/engine/encumbrance.js';

// Load effects are opt-in per character; most cases below test the PHB rule.
function character(classes=['fighter'],changes={}){
 return {...R.defaultCharacter(),name:'Test',levels:classes.map((classId,i)=>({classId,hpRoll:i?4:R.getClass(classId).hitDie,intAtLevel:10,skills:{}})),encumbrance:{mode:'apply'},...changes};
}
const abilities=(o={})=>({str:10,dex:10,con:10,int:10,wis:10,cha:10,...o});
const equipped=id=>({...R.equipCatalog.find(i=>i.id===id),instanceId:R.uid(),quantity:1,equipped:true});
const gear=(weight,changes={})=>({instanceId:R.uid(),id:'custom-gear',name:'Gear',kind:'gear',quantity:1,weight,equipped:false,...changes});
const skill=(d,id)=>d.skills[id];

test('carrying capacity table and size multipliers match the PHB worked examples',()=>{
 // Tordek: Strength 15, maximum load 200 lb.; medium from 67 lb., heavy from 134 lb. (PHB p. 161).
 assert.deepEqual([carryingCapacity(15).light,carryingCapacity(15).medium,carryingCapacity(15).heavy],[66,133,200]);
 assert.equal(loadCategory(71.5,carryingCapacity(15)),'medium');
 assert.equal(loadCategory(175.5,carryingCapacity(15)),'heavy');
 // Mialee: light load up to 33 lb.; Lidda (Small, Str 10) carries 75 lb.; a donkey 150 lb. (PHB p. 162).
 assert.equal(loadCategory(28,carryingCapacity(10)),'light');
 assert.equal(loadCategory(38,carryingCapacity(10)),'medium');
 assert.equal(carryingCapacity(10).heavy,100);
 assert.equal(carryingCapacity(10,{size:'Small'}).heavy,75);
 assert.equal(carryingCapacity(10,{quadruped:true}).heavy,150);
 // Cloud giant: Strength 35, Huge: 3,200 x 4 = 12,800 lb. (Tremendous Strength, PHB p. 162).
 assert.equal(carryingCapacity(35,{size:'Huge'}).heavy,12800);
 assert.equal(carryingCapacity(40).heavy,400*16);
 assert.equal(carryingCapacity(30).light,133*4);
});
test('load boundaries, zero Strength, overload and unknown sizes',()=>{
 const c=carryingCapacity(10);
 assert.equal(loadCategory(33,c),'light');assert.equal(loadCategory(33.5,c),'medium');
 assert.equal(loadCategory(66,c),'medium');assert.equal(loadCategory(100,c),'heavy');
 assert.equal(loadCategory(100.5,c),'overloaded');assert.equal(loadCategory(200,c),'overloaded');assert.equal(loadCategory(201,c),'beyond-lift');
 assert.deepEqual([carryingCapacity(0).heavy,carryingCapacity(-3).heavy],[0,0]);
 assert.equal(loadCategory(0,carryingCapacity(0)),'light');
 assert.equal(carryingCapacity(10.9).heavy,100);
 assert.match(carryingCapacity(10,{size:'Enormous'}).review,/Unknown size/);
});
test('reduced speed uses the PHB and Rules Compendium tables and flags other speeds',()=>{
 for(const [base,reduced] of [[20,15],[30,20],[40,30],[50,35],[60,40],[70,50],[80,55],[90,60],[100,70]])assert.deepEqual(reducedSpeed(base),{speed:reduced,fromTable:true});
 assert.deepEqual(reducedSpeed(35),{speed:25,fromTable:false});
 assert.deepEqual(reducedSpeed(110),{speed:75,fromTable:false});
});
test('armor and load combine to the worse category; light load does not encumber',()=>{
 assert.equal(effectiveArmorCategory('none','light'),'none');
 assert.equal(effectiveArmorCategory('light','medium'),'medium');
 assert.equal(effectiveArmorCategory('heavy','medium'),'heavy');
 assert.equal(effectiveArmorCategory('none','overloaded'),'heavy');
 assert.deepEqual([runMultiplier('none'),runMultiplier('medium'),runMultiplier('heavy')],[4,4,3]);
 assert.deepEqual([runMultiplier('medium',{runFeat:true}),runMultiplier('heavy',{runFeat:true})],[5,4]);
});
test('Tordek: medium load under scale mail adds nothing; heavy load worsens Dex cap, check penalty and run',()=>{
 const scale=equipped('gear-scale-mail');
 const base={raceId:'dwarf',baseAbilities:abilities({str:15,dex:16}),inventory:[scale,gear(71.5-scale.weight)]};
 let d=R.derive(character(['fighter'],base));
 assert.equal(d.encumbrance.load,'medium');
 assert.equal(d.speed,20,'dwarf speed is not reduced by armor or load');
 assert.equal(skill(d,'climb').armor,-4,'scale mail penalty is equal or worse than the medium load penalty');
 assert.equal(d.acTrace.normal.modifiers.find(m=>m.source==='Dexterity').value,3);
 assert.equal(d.encumbrance.run,4);
 d=R.derive(character(['fighter'],{...base,inventory:[scale,gear(175.5-scale.weight)]}));
 assert.equal(d.encumbrance.load,'heavy');
 assert.equal(d.acTrace.normal.modifiers.find(m=>m.source==='Dexterity').value,1);
 assert.match(d.acTrace.normal.modifiers.find(m=>m.source==='Dexterity').reason,/heavy load maximum Dexterity/);
 const climb=skill(d,'climb');
 assert.equal(climb.armor,-6);
 assert.equal(climb.modifiers.find(m=>m.sourceId==='skill:acp:armor').applied,false);
 assert.match(climb.modifiers.find(m=>m.sourceId==='skill:acp:armor').reason,/do not stack/);
 assert.equal(d.encumbrance.run,3);
 assert.equal(d.speed,20);
});
test('Mialee: 500 counted gold pieces turn a light load into a medium load',()=>{
 const base={raceId:'elf',baseAbilities:abilities({str:10,dex:16}),levels:[{classId:'wizard',hpRoll:4,intAtLevel:10,skills:{}}],inventory:[gear(28)],gold:500};
 let d=R.derive(character(['wizard'],base));
 assert.equal(d.encumbrance.load,'light');assert.equal(d.weight,28);assert.equal(d.speed,30);
 d=R.derive(character(['wizard'],{...base,encumbrance:{mode:'apply',countCoins:true}}));
 assert.equal(d.weight,38);assert.equal(d.encumbrance.coinWeight,10);
 assert.equal(d.encumbrance.load,'medium');assert.equal(d.speed,20);
 assert.equal(skill(d,'climb').armor,-3);assert.equal(skill(d,'swim').armor,-6);
 assert.equal(skill(d,'spot').armor,0,'skills without armor check penalty are unaffected');
 // Elf Dex 18 (+4) is capped at +3 by the medium load.
 d=R.derive(character(['wizard'],{...base,baseAbilities:abilities({str:10,dex:16}),encumbrance:{mode:'apply',countCoins:true},effects:[{id:'cat',name:"Cat's grace",active:true,bonuses:[{stat:'dex',value:4,type:'enhancement'}]}]}));
 assert.equal(d.acTrace.normal.modifiers.find(m=>m.source==='Dexterity').value,3);
});
test('barbarian fast movement: 40 ft. drops to 30 ft. with medium armor or medium load; lost with a heavy load',()=>{
 const barb=changes=>R.derive(character(['barbarian'],{baseAbilities:abilities({str:10}),...changes}));
 assert.equal(barb({}).speed,40);
 assert.equal(barb({inventory:[equipped('gear-hide')]}).speed,30,'PHB p. 25 example');
 assert.equal(barb({inventory:[gear(50)]}).speed,30);
 assert.equal(barb({inventory:[gear(90)]}).speed,20,'heavy load: no fast movement, 30 ft. reduced to 20 ft.');
 assert.equal(barb({raceId:'halfling',inventory:[gear(30)]}).speed,20,'halfling barbarian example');
});
test('monk loses AC bonus and fast movement with a medium load',()=>{
 const monk=inventory=>R.derive(character(['monk','monk','monk'],{baseAbilities:abilities({str:10,wis:16}),inventory}));
 let d=monk([gear(30)]);
 assert.equal(d.speed,40);assert.equal(d.ac,13);
 d=monk([gear(40)]);
 assert.equal(d.encumbrance.load,'medium');assert.equal(d.speed,20);assert.equal(d.ac,10);
});
test('Tumble is unavailable when load reduces speed, but not for dwarves',()=>{
 const tumble=changes=>R.derive(character(['rogue'],{baseAbilities:abilities({str:10}),levels:[{classId:'rogue',hpRoll:6,intAtLevel:10,skills:{tumble:4}}],...changes})).skills.tumble;
 assert.equal(tumble({inventory:[gear(30)]}).canRoll,true);
 assert.equal(tumble({inventory:[gear(40)]}).canRoll,false);
 assert.match(tumble({inventory:[gear(40)]}).restriction,/load reduces speed/);
 assert.equal(tumble({raceId:'dwarf',inventory:[gear(40)]}).canRoll,true);
});
test('by default the load is shown but not applied; old saves without settings keep their statistics',()=>{
 const c=character(['fighter'],{baseAbilities:abilities({str:10,dex:16}),inventory:[gear(80)]});delete c.encumbrance;
 const d=R.derive(c);
 assert.equal(d.encumbrance.mode,'track');assert.equal(d.encumbrance.load,'heavy');assert.equal(d.encumbrance.applied,'light');
 assert.equal(d.speed,30);assert.equal(d.ac,13);assert.equal(d.skills.climb.armor,0);assert.equal(d.encumbrance.run,4);
 // Armor still slows and penalizes as before, and the 40 ft. speed correction is independent of the setting.
 const b=character(['barbarian'],{baseAbilities:abilities({str:10}),inventory:[equipped('gear-hide')]});delete b.encumbrance;
 assert.equal(R.derive(b).speed,30);
});
test('stored items are not carried, equipped items always are, and track mode keeps statistics unchanged',()=>{
 const base={baseAbilities:abilities({str:10,dex:16}),inventory:[gear(60,{carried:false}),gear(20)]};
 let d=R.derive(character(['fighter'],base));
 assert.equal(d.weight,20);assert.equal(d.encumbrance.storedWeight,60);assert.equal(d.encumbrance.load,'light');
 d=R.derive(character(['fighter'],{...base,inventory:[gear(60,{carried:false,equipped:true}),gear(20)]}));
 assert.equal(d.weight,80);assert.equal(d.encumbrance.load,'heavy');
 const tracked=R.derive(character(['fighter'],{...base,inventory:[gear(80)],encumbrance:{mode:'track'}}));
 assert.equal(tracked.encumbrance.load,'heavy');assert.equal(tracked.encumbrance.applied,'light');
 assert.equal(tracked.speed,30);assert.equal(tracked.ac,13);assert.equal(tracked.skills.climb.armor,0);
});
test('overloaded characters lose positive Dexterity to AC and move 5 ft.',()=>{
 const d=R.derive(character(['fighter'],{baseAbilities:abilities({str:10,dex:14}),inventory:[gear(150)]}));
 assert.equal(d.encumbrance.load,'overloaded');assert.equal(d.speed,5);assert.equal(d.encumbrance.run,null);
 assert.equal(d.ac,10);assert.match(d.acTrace.normal.modifiers.find(m=>m.source==='Dexterity').reason,/Overloaded/);
 assert.ok(d.encumbrance.reviews.length);
});
test('Run feat and fatigue change the running multiplier',()=>{
 const run=changes=>R.derive(character(['fighter'],{baseAbilities:abilities({str:10}),...changes})).encumbrance;
 assert.equal(run({}).run,4);assert.equal(run({}).runSpeed,120);
 assert.equal(run({feats:[{id:'feat-run',name:'Run'}]}).run,5);
 assert.equal(run({feats:[{id:'feat-run',name:'Run'}],inventory:[gear(80)]}).run,4);
 assert.equal(run({conditions:['fatigued']}).run,null);
});
test('existing characters without encumbrance fields keep their previous statistics when lightly loaded',()=>{
 const c=character(['fighter'],{baseAbilities:abilities({str:14,dex:12}),inventory:[equipped('gear-chainmail'),equipped('gear-longsword')]});
 const d=R.derive(c);
 assert.equal(d.encumbrance.load,'light');assert.equal(d.speed,20);assert.equal(d.skills.climb.armor,-5);
 assert.equal(d.weight,40+4);
});
test('swashbuckler grace is lost with a medium load',()=>{
 const sw=inventory=>R.derive(character(['swashbuckler','swashbuckler'],{baseAbilities:abilities({str:10}),inventory}));
 assert.equal(sw([gear(30)]).saves.ref-sw([gear(40)]).saves.ref,1);
});
test('character import accepts encumbrance settings and stored items, and rejects invalid ones',()=>{
 const c=character(['fighter'],{encumbrance:{mode:'track',countCoins:true},inventory:[gear(5,{carried:false})]});
 const imported=R.validateImport(structuredClone(c));
 assert.deepEqual(imported.encumbrance,{mode:'track',countCoins:true});
 assert.equal(imported.inventory[0].carried,false);
 assert.throws(()=>R.validateImport({...structuredClone(c),encumbrance:{mode:'ignore-everything'}}),/encumbrance/i);
 assert.throws(()=>R.validateImport({...structuredClone(c),encumbrance:{countCoins:'yes'}}),/encumbrance/i);
 assert.throws(()=>R.validateImport({...structuredClone(c),inventory:[gear(5,{carried:'no'})]}),/content/i);
});
test('encumbrance data is schema-valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validateEncumbranceRules(),[]);
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim(),cache={};
 for(const [id,s] of encumbranceQuotes()){
  cache[s.bookId]??=JSON.parse(await readFile(new URL('../public/books/'+s.bookId+'.json',import.meta.url)));
  const text=cache[s.bookId].pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,id);
  assert.ok(squash(text).includes(squash(s.quote)),id);
 }
});
test('every carrying capacity row appears on PHB p. 162 and Rules Compendium p. 47',async()=>{
 const squash=s=>String(s).replace(/\s+/g,' ');
 const phb=squash(JSON.parse(await readFile(new URL('../public/books/player-s-handbook.json',import.meta.url))).pages[161].text);
 const rc=squash(JSON.parse(await readFile(new URL('../public/books/rules-compendium.json',import.meta.url))).pages[47].text);
 for(const [s,l,m,h] of encumbranceRules.carryingCapacity.rows){
  assert.ok(phb.includes(`${s} ${l} lb. or less ${l+1}–${m} lb. ${m+1}–${h.toLocaleString('en-US')} lb.`),'PHB row '+s);
  assert.ok(rc.includes(`${s} up to ${l} lb. ${l+1}–${m} lb. ${m+1}–${h.toLocaleString('en-US')} lb.`),'RC row '+s);
 }
});
test('evaluateEncumbrance ignores malformed weights and quantities',()=>{
 const e=evaluateEncumbrance({strength:10,items:[gear('x'),gear(5,{quantity:-2}),null,gear(3,{quantity:2})]});
 assert.equal(e.weight,6);
});

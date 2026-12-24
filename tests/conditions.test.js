import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {validateConditionRules,conditionQuotes,expandConditions} from '../src/engine/conditions.js';

const weapon=(id,changes={})=>({...R.equipCatalog.find(i=>i.id===id),instanceId:id+'-'+Math.random().toString(36).slice(2),quantity:1,equipped:true,...changes});
const feats=(...names)=>names.map(name=>({id:'feat-'+name.toLowerCase().replace(/\W+/g,'-'),name,bonusFrom:'general'}));
function character(classId,level,changes={}){
 return {...R.defaultCharacter(),name:'Test',baseAbilities:{str:16,dex:14,con:12,int:10,wis:10,cha:10},levels:Array.from({length:level},(_,i)=>({classId,hpRoll:i?4:R.getClass(classId).hitDie,intAtLevel:10,skills:{}})),...changes};
}
const fighter=(level,changes)=>character('fighter',level,changes);
const withConditions=(ch,...conditions)=>({...ch,conditions});
const acRow=(d,id)=>d.acTrace.normal.modifiers.find(m=>m.sourceId===id);

test('the sheet lists the new conditions after the existing twelve, each with a description',()=>{
 const ids=R.CONDITIONS.map(c=>c.id);
 assert.deepEqual(ids.slice(0,12),['shaken','frightened','panicked','sickened','fatigued','exhausted','entangled','prone','blinded','stunned','dazed','nauseated']);
 for(const id of ['cowering','dazzled','deafened','disabled','dying','fascinated','flat-footed','grappling','helpless','invisible','paralyzed','pinned','stable','staggered','unconscious'])assert.ok(R.CONDITIONS.find(c=>c.id===id)?.description,id);
 assert.equal(new Set(ids).size,ids.length);
});
test('implied conditions: unconscious and paralyzed are helpless, dying and stable are unconscious, pinned is grappling',()=>{
 assert.deepEqual(expandConditions(['dying']),['dying','unconscious','helpless']);
 assert.deepEqual(expandConditions(['paralyzed']),['paralyzed','helpless']);
 assert.deepEqual(expandConditions(['pinned']),['pinned','grappling']);
 const d=R.derive(withConditions(fighter(1),'stable'));
 assert.deepEqual(d.conditionEffects.implied,['unconscious','helpless']);
});
test('dazzled: -1 on attacks, Search and Spot; invisible: +2 on attacks',()=>{
 const sword=weapon('gear-longsword'),base=fighter(3,{inventory:[sword]});
 const dz=withConditions(base,'dazzled'),inv=withConditions(base,'invisible');
 assert.equal(R.weaponStats(dz,sword).attack,R.weaponStats(base,sword).attack-1);
 assert.equal(R.derive(dz).skills.search.total,R.derive(base).skills.search.total-1);
 assert.equal(R.derive(dz).skills.spot.total,R.derive(base).skills.spot.total-1);
 assert.equal(R.derive(dz).skills.listen.total,R.derive(base).skills.listen.total);
 assert.equal(R.weaponStats(inv,sword).attack,R.weaponStats(base,sword).attack+2);
 assert.match(R.weaponStats(inv,sword).attackTrace.modifiers.find(m=>m.sourceId==='condition:invisible').source,/sighted opponents/);
});
test('deafened: -4 initiative; blinded adds -4 Search; fascinated -4 Listen and Spot and no attacks',()=>{
 const sword=weapon('gear-longsword'),base=fighter(1,{inventory:[sword]}),d0=R.derive(base);
 assert.equal(R.derive(withConditions(base,'deafened')).initiative,d0.initiative-4);
 assert.equal(R.derive(withConditions(base,'blinded')).skills.search.total,d0.skills.search.total-4);
 const f=withConditions(base,'fascinated'),df=R.derive(f);
 assert.equal(df.skills.listen.total,d0.skills.listen.total-4);assert.equal(df.skills.spot.total,d0.skills.spot.total-4);
 assert.match(R.weaponStats(f,sword).unavailable,/Fascinated: no actions/);
});
test('cowering: -2 AC and no Dexterity bonus; flat-footed loses Dexterity unless the character has uncanny dodge',()=>{
 const base=fighter(1),d0=R.derive(base);
 const c=R.derive(withConditions(base,'cowering'));
 assert.equal(c.ac,d0.ac-2-2,'Dex 14 (+2) lost and -2');
 assert.equal(R.derive(withConditions(base,'flat-footed')).ac,d0.flat);
 const barbarian=character('barbarian',2),db=R.derive(barbarian);
 assert.equal(R.derive(withConditions(barbarian,'flat-footed')).ac,db.ac,'uncanny dodge (barbarian 2)');
});
test('helpless and pinned: Dexterity counts as 0 (-5) for AC, dodge bonuses lost; helpless takes -4 against melee only in the selected context',async()=>{
 const base=fighter(1,{feats:feats('Dodge')}),d0=R.derive(base);
 for(const id of ['helpless','unconscious','paralyzed','pinned']){
  const d=R.derive(withConditions(base,id));
  assert.equal(d.acTrace.normal.modifiers.find(m=>m.sourceId==='dex').value,-5,id);
  assert.equal(d.ac,d0.ac-2-5-(acRow(d0,'feat:dodge')?.value>0?1:0),id);
  assert.equal(d.touch,d.ac,id);
 }
 const {calculateArmorClass}=await import('../src/engine/armor-class.js');
 const d=R.derive(withConditions(base,'helpless'));
 const melee=calculateArmorClass(d.acEvaluation.modifiers,{...d.acEvaluation.options,context:{attackKind:'melee'}}),ranged=calculateArmorClass(d.acEvaluation.modifiers,{...d.acEvaluation.options,context:{attackKind:'ranged'}});
 assert.equal(melee.selected.total,d.ac-4);assert.equal(ranged.selected.total,d.ac);
});
test('no actions, no attacks and single actions restrict the attack buttons',()=>{
 const sword=weapon('gear-longsword'),base=fighter(11,{inventory:[sword]});
 for(const id of ['dazed','stunned','cowering','helpless','unconscious','dying','paralyzed','pinned','panicked'])assert.ok(R.weaponStats(withConditions(base,id),sword).unavailable,id);
 assert.match(R.weaponStats(withConditions(base,'nauseated'),sword).unavailable,/unable to attack/);
 for(const id of ['staggered','disabled']){const s=R.weaponStats(withConditions(base,id),sword);assert.deepEqual(s.iterative,[s.attack],id);assert.equal(s.unavailable,'');}
 assert.deepEqual(R.weaponStats(base,sword).iterative.length,3);
});
test('disabled halves speed; staggered keeps it',()=>{
 const base=fighter(1);
 assert.equal(R.derive(withConditions(base,'disabled')).speed,15);
 assert.equal(R.derive(withConditions(base,'staggered')).speed,30);
});
test('prone: only crossbows and shuriken among ranged weapons',()=>{
 const bow=weapon('gear-longbow'),xbow=weapon('gear-crossbow-light'),sword=weapon('gear-longsword'),base=fighter(1,{inventory:[bow,xbow,sword]}),p=withConditions(base,'prone');
 assert.match(R.weaponStats(p,bow).unavailable,/crossbow or shuriken/);
 assert.equal(R.weaponStats(p,xbow).unavailable,'');
 assert.equal(R.weaponStats(p,sword).attack,R.weaponStats(base,sword).attack-4);
});
test('grappling: only light weapons and unarmed strikes at -4, no two-weapon fighting',()=>{
 const sword=weapon('gear-longsword'),dagger=weapon('gear-dagger'),fist=weapon('gear-unarmed-strike'),base=fighter(4,{feats:feats('Two-Weapon Fighting'),inventory:[sword,dagger,fist]});
 const g=withConditions(base,'grappling');
 assert.match(R.weaponStats(g,sword).unavailable,/light weapon/);
 assert.equal(R.weaponStats(g,dagger).attack,R.weaponStats(base,dagger).attack-4);
 assert.equal(R.weaponStats(g,fist).attack,R.weaponStats(base,fist).attack-4);
 const twf={...g,combatOptions:{offHand:fist.instanceId}};
 assert.ok(R.derive(twf).combat.problems.some(p=>/two weapons while grappling/.test(p)));
 assert.equal(R.weaponStats(twf,fist).offHand,false);
});
test('fatigued, exhausted and entangled characters cannot charge; staggered characters lose full-attack options',()=>{
 const sword=weapon('gear-longsword'),short=weapon('gear-sword-short'),base=fighter(6,{feats:feats('Two-Weapon Fighting'),inventory:[sword,short]});
 for(const id of ['fatigued','exhausted','entangled']){
  const ch=withConditions({...base,combatOptions:{charge:true}},id);
  assert.ok(R.derive(ch).combat.problems.some(p=>/cannot charge/.test(p)),id);
  assert.equal(acRow(R.derive(ch),'combat:charge'),undefined,id);
 }
 const st=withConditions({...base,combatOptions:{offHand:short.instanceId}},'staggered');
 assert.ok(R.derive(st).combat.problems.some(p=>/Two-weapon fighting is ignored/.test(p)));
 assert.equal(R.weaponStats(st,sword).attack,R.weaponStats(base,sword).attack);
 const charging=withConditions({...base,combatOptions:{charge:true}},'staggered');
 assert.ok(acRow(R.derive(charging),'combat:charge'),'a character limited to a standard action can still charge (PHB 155)');
});
test('panicked no longer gives an attack penalty but keeps the save and skill penalty (CND-003)',()=>{
 const sword=weapon('gear-longsword'),base=fighter(1,{inventory:[sword]}),p=withConditions(base,'panicked'),d0=R.derive(base),d=R.derive(p);
 assert.equal(R.weaponStats(p,sword).attackTrace.modifiers.find(m=>m.sourceId==='condition:attack'),undefined);
 assert.equal(d.saves.will,d0.saves.will-2);
 assert.equal(d.skills.spot.total,d0.skills.spot.total-2);
 const shaken=withConditions(base,'shaken');
 assert.equal(R.weaponStats(shaken,sword).attack,R.weaponStats(base,sword).attack-2);
});
test('warforged immunity still filters fatigue and nausea before implications',()=>{
 const sword=weapon('gear-longsword'),wf=withConditions(fighter(1,{raceId:'warforged',inventory:[sword]}),'nauseated');
 assert.equal(R.weaponStats(wf,sword).unavailable,'');
});
test('characters without conditions are unchanged',()=>{
 const sword=weapon('gear-longsword'),ch=fighter(6,{inventory:[sword]}),d=R.derive(ch);
 assert.deepEqual(d.conditionEffects.active,[]);
 assert.deepEqual(R.weaponStats(ch,sword).iterative,[R.weaponStats(ch,sword).attack,R.weaponStats(ch,sword).attack-5]);
});
test('condition data is schema-valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validateConditionRules(),[]);
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim(),books={};
 for(const [id,s] of conditionQuotes()){
  books[s.bookId]??=JSON.parse(await readFile(new URL('../public/books/'+s.bookId+'.json',import.meta.url)));
  const text=books[s.bookId].pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,id);
  assert.ok(squash(text).includes(squash(s.quote)),id);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};
import {BOOKS,validateBookClassSkills,recordSources} from '../src/engine/book-class-skills.js';

// DATA-005 part 4. Expected lists below are written out from the Class Skills
// paragraphs in the owner's PDFs of the Eberron Campaign Setting (printed
// pp. 74-85) and Complete Arcane (pp. 19 and 35), not derived from the data
// under test.
const EXPECTED={
 'eberron-campaign-setting':{
  'dragonmark-heir':['appraise','bluff','diplomacy','gather-information','intimidate','knowledge-arcana','knowledge-nobility-and-royalty','perform','ride','sense-motive','spellcraft'],
  'eldeen-ranger':['climb','craft','handle-animal','heal','hide','jump','knowledge-dungeoneering','knowledge-geography','knowledge-nature','listen','move-silently','profession','ride','search','spot','survival','swim','use-rope'],
  'exorcist-of-the-silver-flame':['concentration','craft','intimidate','knowledge-arcana','knowledge-the-planes','knowledge-religion','profession','sense-motive','spellcraft'],
  'extreme-explorer':['balance','climb','decipher-script','disable-device','escape-artist','jump','knowledge-arcana','knowledge-dungeoneering','knowledge-history','listen','open-lock','ride','search','survival','swim','tumble','use-magic-device','use-rope'],
  'master-inquisitive':['bluff','decipher-script','gather-information','knowledge-local','listen','search','sense-motive','spot'],
  'weretouched-master':['balance','climb','handle-animal','hide','intimidate','jump','knowledge-nature','listen','move-silently','spot','survival','swim'],
  'warforged-juggernaut':['climb','craft','intimidate','jump','survival','swim'],
 },
 'complete-arcane':{
  'acolyte-of-the-skin':['concentration','craft','intimidate','knowledge-arcana','knowledge-the-planes','profession','spellcraft'],
  'enlightened-fist':['balance','climb','concentration','craft','escape-artist','hide','jump','knowledge-arcana','knowledge-religion','listen','move-silently','profession','spellcraft','spot','swim','tumble'],
 },
};
const EXCLUDED={'eberron-campaign-setting':['heir-of-siberys'],'complete-arcane':[]};
const skillIds=new Set(R.SKILLS.map(s=>s.id));
const sorted=a=>[...a].sort();
const fixture=classes=>({...R.defaultCharacter(),name:'Class skill fixture',raceId:'human',baseAbilities:{str:12,dex:12,con:12,int:12,wis:14,cha:12},levels:classes.map(classId=>({classId,hpRoll:8,intAtLevel:12,skills:{}}))});

for(const bookId of Object.keys(EXPECTED)){
 const book=BOOKS.find(b=>b.bookId===bookId);
 test(bookId+': valid, covers every catalog class without a list except the documented exclusions, lists match the book',()=>{
  assert.deepEqual(validateBookClassSkills(book,skillIds),[]);
  const missing=Object.entries(bookClasses).filter(([,c])=>c.bookId===bookId&&!String(c.classSkillsText||'').trim()&&!c.classSkills).map(([k])=>k);
  assert.deepEqual((book.excludedClasses??[]).map(e=>e.classId),EXCLUDED[bookId]);
  assert.deepEqual(sorted(book.records.map(r=>r.classId)),sorted(missing.filter(k=>!EXCLUDED[bookId].includes(k))));
  assert.deepEqual(sorted(book.records.map(r=>r.classId)),sorted(Object.keys(EXPECTED[bookId])),'every record has a hand-written list');
  for(const r of book.records){
   assert.equal(bookClasses[r.classId].referenceId,r.referenceId,r.classId);
   assert.deepEqual(sorted(r.skills),sorted(EXPECTED[bookId][r.classId]),r.classId);
  }
  const pages=JSON.parse(readFileSync(new URL('../public/books/'+bookId+'.json',import.meta.url))).pages;
  const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
  for(const r of book.records)for(const part of recordSources(r)){
   const page=pages.find(p=>p.pdfPage===part.pdfPage);
   assert.ok(page&&squash(page.text).includes(squash(part.quote)),r.classId+' quote on p. '+part.pdfPage);
  }
 });
}

test('Eberron printed pages are recorded; Speak Language is not credited',()=>{
 const ecs=BOOKS.find(b=>b.bookId==='eberron-campaign-setting');
 const jug=ecs.records.find(r=>r.classId==='warforged-juggernaut');
 assert.deepEqual([jug.pdfPage,jug.printedPage],[87,84]);
 for(const id of ['dragonmark-heir','extreme-explorer'])assert.deepEqual(ecs.records.find(r=>r.classId===id).unrepresented,['Speak Language'],id);
});

test('heir of Siberys stays without a list until the engine supports its rule',()=>{
 assert.equal(R.classSkill('heir-of-siberys','diplomacy'),false);
});

test('runtime: warforged juggernaut and enlightened fist lists',()=>{
 assert.equal(R.classSkill('warforged-juggernaut','intimidate'),true);
 assert.equal(R.classSkill('warforged-juggernaut','hide'),false);
 // Fighter 5 (Intimidate is a fighter class skill) then juggernaut 1; Survival is cross-class for a fighter.
 const ch=fixture([...Array(5).fill('fighter'),'warforged-juggernaut']);
 assert.equal(R.skillCost(ch,'warforged-juggernaut','survival'),1);
 assert.equal(R.skillCost(ch,'warforged-juggernaut','hide'),2);
 assert.equal(R.maxRankAtLevel(ch,'survival',5),9);
 assert.equal(R.maxRankAtLevel(ch,'survival',4),4);
 assert.equal(R.classSkill('enlightened-fist','tumble'),true);
});

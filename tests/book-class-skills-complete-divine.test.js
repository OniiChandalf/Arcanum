import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};
import {BOOKS,validateBookClassSkills,recordSources} from '../src/engine/book-class-skills.js';

// DATA-005 part 2. Expected lists below are written out from the Class Skills
// paragraphs in the owner's PDF of Complete Divine (pp. 22-75), not derived
// from the data under test.
const KNOWLEDGE=['knowledge-arcana','knowledge-architecture-and-engineering','knowledge-dungeoneering','knowledge-geography','knowledge-history','knowledge-local','knowledge-nature','knowledge-nobility-and-royalty','knowledge-religion','knowledge-the-planes'];
const EXPECTED={
 'black-flame-zealot':['balance','climb','concentration','craft','escape-artist','hide','jump','knowledge-religion','listen','move-silently','open-lock','profession','search','sleight-of-hand','spellcraft','spot','swim','tumble','use-rope'],
 'blighter':['concentration','craft','diplomacy','handle-animal','heal','knowledge-nature','listen','profession','spellcraft','spot','survival','swim'],
 'consecrated-harrier':['bluff','climb','diplomacy','disguise','gather-information','intimidate','knowledge-local','profession','ride','search','use-rope'],
 'divine-crusader':['climb','concentration','craft','diplomacy','intimidate','jump','knowledge-religion','ride','swim'],
 'evangelist':['bluff','craft','diplomacy','disguise','escape-artist','intimidate',...KNOWLEDGE,'listen','perform','profession','sense-motive'],
 'geomancer':['climb','concentration','craft','diplomacy','handle-animal','heal','knowledge-arcana','knowledge-geography','knowledge-nature','spellcraft','survival','swim'],
 'sacred-fist':['balance','concentration','escape-artist','heal','jump','profession','spellcraft','tumble'],
 'seeker-of-the-misty-isle':['balance','climb','concentration','craft','diplomacy','hide','jump','knowledge-geography','knowledge-religion','listen','move-silently','ride','spellcraft','spot','survival'],
 'stormlord':['concentration','disguise','gather-information','intimidate','knowledge-nature','knowledge-religion','survival','swim'],
 'temple-raider-of-olidammara':['appraise','climb','craft','decipher-script','disable-device','hide','jump','knowledge-religion','listen','move-silently','open-lock','search','spot','tumble','use-magic-device','use-rope'],
 'ur-priest':['bluff','concentration','craft','knowledge-arcana','knowledge-the-planes','knowledge-religion','profession','spellcraft'],
 'void-disciple':['concentration','craft','diplomacy','heal',...KNOWLEDGE,'profession','spellcraft'],
 'warpriest':['concentration','craft','diplomacy','handle-animal','knowledge-history','ride','sense-motive','spellcraft','swim'],
};
const cd=BOOKS.find(b=>b.bookId==='complete-divine');
const skillIds=new Set(R.SKILLS.map(s=>s.id));
const sorted=a=>[...a].sort();
const rec=id=>cd.records.find(r=>r.classId===id);
const fixture=(classes,skills=[])=>({...R.defaultCharacter(),name:'Class skill fixture',raceId:'human',baseAbilities:{str:12,dex:12,con:12,int:12,wis:14,cha:12},levels:classes.map((classId,i)=>({classId,hpRoll:8,intAtLevel:12,skills:skills[i]||{}}))});

test('Complete Divine data is valid and covers exactly the catalog classes without a list',()=>{
 assert.deepEqual(validateBookClassSkills(cd,skillIds),[]);
 const missing=Object.entries(bookClasses).filter(([,c])=>c.bookId==='complete-divine'&&!String(c.classSkillsText||'').trim()&&!c.classSkills).map(([k])=>k);
 assert.equal(cd.records.length,20);
 assert.deepEqual(sorted(cd.records.map(r=>r.classId)),sorted(missing));
 for(const r of cd.records)assert.equal(bookClasses[r.classId].referenceId,r.referenceId,r.classId);
});

test('lists match the book; Scry and Speak Language are not credited',()=>{
 for(const [id,skills] of Object.entries(EXPECTED))assert.deepEqual(sorted(rec(id).skills),sorted(skills),id);
 assert.deepEqual(rec('geomancer').unrepresented,['Scry (Int)']);
 for(const id of ['evangelist','seeker-of-the-misty-isle'])assert.ok(rec(id).unrepresented.some(s=>/Speak Language/.test(s)),id);
 for(const r of cd.records)assert.ok(!r.skills.includes('knowledge-psionics'),r.classId);
 assert.ok(rec('blighter').notes.some(n=>/Profession \(herbalist\)/.test(n)),'category note');
});

test('every quote part is on its fingerprinted page; the seeker paragraph continues on the next page',()=>{
 const pages=JSON.parse(readFileSync(new URL('../public/books/complete-divine.json',import.meta.url))).pages;
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 for(const r of cd.records)for(const part of recordSources(r)){
  const page=pages.find(p=>p.pdfPage===part.pdfPage);
  assert.ok(page,r.classId);
  assert.ok(squash(page.text).includes(squash(part.quote)),r.classId+' quote on p. '+part.pdfPage);
 }
 const seeker=rec('seeker-of-the-misty-isle');
 assert.equal(seeker.continuation.pdfPage,62);
 assert.match(seeker.continuation.quote,/Survival \(Wis\)\.$/);
 assert.match(rec('stormlord').quote,/class skills of a storm/);
});

test('continuation and paragraph checks reject bad records',()=>{
 const s=rec('seeker-of-the-misty-isle');
 const bad=[
  {...s,continuation:{...s.continuation,pdfPage:64}},
  {...s,continuation:{...s.continuation,quote:''}},
  {...s,continuation:{...s.continuation,extractedPageSha256:'x'}},
  {...s,quote:'Balance (Dex), Climb (Str).'},
 ];
 for(const r of bad)assert.notDeepEqual(validateBookClassSkills({...cd,records:[r]},skillIds),[],JSON.stringify(r).slice(0,80));
});

test('runtime: a Complete Divine list changes skill cost and maximum ranks',()=>{
 assert.equal(R.classSkill('sacred-fist','tumble'),true);
 assert.equal(R.classSkill('sacred-fist','hide'),false);
 assert.equal(R.classSkill('stormlord','swim'),true);
 assert.equal(R.classSkill('geomancer','search'),false);
 // Cleric 5 (Tumble is cross-class for a cleric) then sacred fist 1.
 const ch=fixture([...Array(5).fill('cleric'),'sacred-fist']);
 assert.equal(R.skillCost(ch,'sacred-fist','tumble'),1);
 assert.equal(R.skillCost(ch,'sacred-fist','hide'),2);
 assert.equal(R.maxRankAtLevel(ch,'tumble',5),9,'class skill of a class held at character level 6');
 assert.equal(R.maxRankAtLevel(ch,'tumble',4),4,'before the sacred fist level Tumble is cross-class for a cleric');
});

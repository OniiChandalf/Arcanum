import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};
import {BOOKS,validateBookClassSkills,recordSources} from '../src/engine/book-class-skills.js';

// DATA-005 part 3. Expected lists below are written out from the Class Skills
// paragraphs in the owner's PDF of Complete Adventurer (pp. 23-93), not
// derived from the data under test.
const KNOWLEDGE=['knowledge-arcana','knowledge-architecture-and-engineering','knowledge-dungeoneering','knowledge-geography','knowledge-history','knowledge-local','knowledge-nature','knowledge-nobility-and-royalty','knowledge-religion','knowledge-the-planes'];
const PSIONIC=['knowledge-psionics','psicraft','use-psionic-device'];
const EXPECTED={
 'animal-lord':['climb','escape-artist','handle-animal','heal','hide','intimidate','jump','knowledge-nature','listen','move-silently','spot','survival','swim'],
 'dungeon-delver':['appraise','balance','climb','craft','disable-device','hide','jump','knowledge-dungeoneering','listen','move-silently','open-lock','search','spot','survival','swim','tumble','use-magic-device','use-rope'],
 'fochlucan-lyrist':['appraise','bluff','concentration','craft','decipher-script','diplomacy','disguise','gather-information','handle-animal','heal','hide',...KNOWLEDGE,'listen','move-silently','perform','profession','ride','sense-motive','sleight-of-hand','spellcraft','survival','swim','use-magic-device'],
 'ghost-faced-killer':['bluff','climb','concentration','hide','intimidate','jump','listen','move-silently','open-lock','search','spot','swim','tumble'],
 'maester':['appraise','concentration','craft','disable-device','knowledge-arcana','knowledge-architecture-and-engineering','spellcraft','use-magic-device'],
 'master-of-many-forms':['climb','concentration','craft','diplomacy','disguise','handle-animal','hide','jump','knowledge-nature','listen','spot','swim','survival'],
 'ollam':['concentration','craft','decipher-script','diplomacy','gather-information','heal',...KNOWLEDGE,'listen','perform','search','sense-motive','spellcraft'],
 'spymaster':['appraise','balance','bluff','climb','decipher-script','diplomacy','disable-device','disguise','escape-artist','forgery','gather-information','hide','intimidate','jump','knowledge-geography','knowledge-history','knowledge-local','knowledge-nobility-and-royalty','listen','move-silently','open-lock','search','sense-motive','sleight-of-hand','spot','swim','tumble','use-magic-device','use-rope'],
 'streetfighter':['bluff','climb','disable-device','hide','intimidate','jump','knowledge-local','listen','move-silently','open-lock','ride','search','spot','tumble'],
 'tempest':['balance','climb','craft','jump','sleight-of-hand','tumble'],
 'wild-plains-outrider':['balance','handle-animal','jump','knowledge-nature','listen','move-silently','ride','spot','survival','swim'],
};
const ca=BOOKS.find(b=>b.bookId==='complete-adventurer');
const skillIds=new Set(R.SKILLS.map(s=>s.id));
const sorted=a=>[...a].sort();
const rec=id=>ca.records.find(r=>r.classId===id);
const fixture=(classes,skills=[])=>({...R.defaultCharacter(),name:'Class skill fixture',raceId:'human',baseAbilities:{str:12,dex:12,con:12,int:12,wis:14,cha:12},levels:classes.map((classId,i)=>({classId,hpRoll:8,intAtLevel:12,skills:skills[i]||{}}))});

test('Complete Adventurer data is valid and covers the catalog classes without a list, except the psionic shadowmind',()=>{
 assert.deepEqual(validateBookClassSkills(ca,skillIds),[]);
 const missing=Object.entries(bookClasses).filter(([,c])=>c.bookId==='complete-adventurer'&&!String(c.classSkillsText||'').trim()&&!c.classSkills).map(([k])=>k);
 assert.equal(missing.length,26);
 assert.deepEqual(ca.excludedClasses.map(e=>e.classId),['shadowmind']);
 assert.equal(ca.records.length,25);
 assert.deepEqual(sorted(ca.records.map(r=>r.classId)),sorted(missing.filter(k=>k!=='shadowmind')));
 for(const r of ca.records)assert.equal(bookClasses[r.classId].referenceId,r.referenceId,r.classId);
 assert.equal(R.classSkill('shadowmind','hide'),false,'shadowmind stays without a list');
});

test('lists match the book; exemplar gets every non-psionic skill; Speak Language is not credited',()=>{
 for(const [id,skills] of Object.entries(EXPECTED))assert.deepEqual(sorted(rec(id).skills),sorted(skills),id);
 assert.match(rec('exemplar').quote,/^All skills are class skills for an exem- ?plar\.$/);
 assert.deepEqual(sorted(rec('exemplar').skills),sorted(R.SKILLS.map(s=>s.id).filter(s=>!PSIONIC.includes(s))));
 for(const id of ['fochlucan-lyrist','ollam','spymaster'])assert.deepEqual(rec(id).unrepresented,['Speak Language'],id);
 for(const r of ca.records)assert.ok(!r.skills.some(s=>PSIONIC.includes(s)),r.classId);
});

test('every quote is on its fingerprinted page of the stored book text',()=>{
 const pages=JSON.parse(readFileSync(new URL('../public/books/complete-adventurer.json',import.meta.url))).pages;
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 for(const r of ca.records)for(const part of recordSources(r)){
  const page=pages.find(p=>p.pdfPage===part.pdfPage);
  assert.ok(page&&squash(page.text).includes(squash(part.quote)),r.classId+' quote on p. '+part.pdfPage);
 }
});

test('psionic skills, bad exclusions and non-paragraph quotes are rejected',()=>{
 const r0=rec('tempest');
 const bad=[
  {...ca,records:[{...r0,skills:['psicraft']}]},
  {...ca,records:[{...r0,skills:['use-psionic-device']}]},
  {...ca,records:[{...r0,quote:'All skills are useful.'}]},
  {...ca,records:[r0],excludedClasses:[{classId:'tempest',reason:'x'}]},
  {...ca,records:[r0],excludedClasses:[{classId:'shadowmind'}]},
 ];
 for(const b of bad)assert.notDeepEqual(validateBookClassSkills(b,skillIds),[]);
});

test('runtime: streetfighter and exemplar lists change cost and maximum ranks',()=>{
 assert.equal(R.classSkill('streetfighter','tumble'),true);
 assert.equal(R.classSkill('streetfighter','swim'),false);
 assert.equal(R.classSkill('exemplar','use-magic-device'),true);
 assert.equal(R.classSkill('exemplar','psicraft'),false);
 // Fighter 5 (Tumble is cross-class for a fighter) then streetfighter 1.
 const ch=fixture([...Array(5).fill('fighter'),'streetfighter']);
 assert.equal(R.skillCost(ch,'streetfighter','tumble'),1);
 assert.equal(R.skillCost(ch,'streetfighter','swim'),2);
 assert.equal(R.maxRankAtLevel(ch,'tumble',5),9);
 assert.equal(R.maxRankAtLevel(ch,'tumble',4),4);
});

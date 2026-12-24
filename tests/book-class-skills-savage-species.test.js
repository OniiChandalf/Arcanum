import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};
import {BOOKS,validateBookClassSkills,recordSources} from '../src/engine/book-class-skills.js';

// DATA-005 part 5. Expected lists below are written out from the Class Skills
// paragraphs in the owner's PDF of Savage Species (pp. 75-97), a D&D 3.0 book,
// not derived from the data under test.
const EXPECTED={
 'emancipated-spawn':['bluff','climb','disguise','hide','intimidate','jump','listen','move-silently','search','sense-motive','spot'],
 'illithid-savant':['bluff','concentration','hide','intimidate','listen','move-silently','search','sense-motive','spot'],
 'master-of-flies':['balance','climb','disguise','escape-artist','handle-animal','hide','jump','knowledge-nature','move-silently','survival','swim'],
 'scaled-horror':['climb','concentration','hide','jump','listen','move-silently','search','spot','survival','swim'],
 'slaad-brooder':['climb','concentration','hide','jump','listen','move-silently','search','spot'],
 'sybil':['concentration','craft','diplomacy','gather-information','hide','knowledge-arcana','knowledge-religion','listen','profession','sense-motive'],
 'waverider':['diplomacy','handle-animal','intimidate','jump','profession','ride'],
 'yuan-ti-cultist':['concentration','craft','diplomacy','knowledge-arcana','knowledge-architecture-and-engineering','knowledge-religion','perform','profession','spellcraft'],
};
const ss=BOOKS.find(b=>b.bookId==='savage-species');
const skillIds=new Set(R.SKILLS.map(s=>s.id));
const sorted=a=>[...a].sort();
const rec=id=>ss.records.find(r=>r.classId===id);

test('Savage Species data is valid, marked 3.0, and covers the catalog classes without a list except survivor',()=>{
 assert.deepEqual(validateBookClassSkills(ss,skillIds),[]);
 assert.equal(ss.edition,'3.0');
 const missing=Object.entries(bookClasses).filter(([,c])=>c.bookId==='savage-species'&&!String(c.classSkillsText||'').trim()&&!c.classSkills).map(([k])=>k);
 assert.equal(missing.length,9);
 assert.deepEqual(ss.excludedClasses.map(e=>e.classId),['survivor']);
 assert.deepEqual(sorted(ss.records.map(r=>r.classId)),sorted(missing.filter(k=>k!=='survivor')));
 assert.deepEqual(sorted(ss.records.map(r=>r.classId)),sorted(Object.keys(EXPECTED)));
 for(const r of ss.records){
  assert.equal(bookClasses[r.classId].referenceId,r.referenceId,r.classId);
  assert.deepEqual(sorted(r.skills),sorted(EXPECTED[r.classId]),r.classId);
 }
});

test('3.0-only skills and unclear entries are recorded, not converted',()=>{
 assert.deepEqual(rec('master-of-flies').unrepresented,['Control Shape (Wis)']);
 for(const id of ['sybil','yuan-ti-cultist'])assert.ok(rec(id).unrepresented.some(s=>/^Scry/.test(s)),id);
 assert.deepEqual(rec('illithid-savant').unrepresented,['Knowledge (any) (Int)','Scry (Int, exclusive skill)']);
 assert.ok(!rec('illithid-savant').skills.some(s=>s.startsWith('knowledge-')),'Knowledge (any) is not credited');
 assert.ok(rec('yuan-ti-cultist').notes.some(n=>/Knowledge \(architecture\)/.test(n)),'architecture reading is flagged');
 assert.equal(R.classSkill('survivor','hide'),false,'survivor stays without a list');
});

test('every quote is on its fingerprinted page of the stored book text',()=>{
 const pages=JSON.parse(readFileSync(new URL('../public/books/savage-species.json',import.meta.url))).pages;
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 for(const r of ss.records)for(const part of recordSources(r)){
  const page=pages.find(p=>p.pdfPage===part.pdfPage);
  assert.ok(page&&squash(page.text).includes(squash(part.quote)),r.classId+' quote on p. '+part.pdfPage);
 }
});

test('runtime: waverider list',()=>{
 assert.equal(R.classSkill('waverider','ride'),true);
 assert.equal(R.classSkill('waverider','spot'),false);
});

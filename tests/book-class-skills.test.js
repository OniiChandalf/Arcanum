import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};
import {BOOKS,validateBookClassSkills,bookClassSkillRecord} from '../src/engine/book-class-skills.js';

// DATA-005. Expected lists below are written out from the owner's PDF of the
// Book of Exalted Deeds (pp. 50-82), not derived from the data under test.
const KNOWLEDGE=['knowledge-arcana','knowledge-architecture-and-engineering','knowledge-dungeoneering','knowledge-geography','knowledge-history','knowledge-local','knowledge-nature','knowledge-nobility-and-royalty','knowledge-religion','knowledge-the-planes'];
const EXPECTED={
 'beloved-of-valarian':['concentration','diplomacy','handle-animal','heal','knowledge-nature','ride','sense-motive','survival'],
 'defender-of-sealtiel':['craft','listen','sense-motive','spot'],
 'exalted-arcanist':['concentration','craft','decipher-script','diplomacy','knowledge-arcana','knowledge-religion','perform','profession','sense-motive','spellcraft','use-magic-device'],
 'vassal-of-bahamut':['bluff','concentration','craft','diplomacy','heal','intimidate','knowledge-nobility-and-royalty','knowledge-religion','ride','sense-motive'],
 'skylord':['balance','handle-animal','heal',...KNOWLEDGE,'listen','ride','spot','survival'],
 'sentinel-of-bharrai':['concentration','decipher-script','gather-information','handle-animal','heal',...KNOWLEDGE,'profession','spellcraft','survival','use-magic-device'],
};
const boed=BOOKS.find(b=>b.bookId==='book-of-exalted-deeds');
const skillIds=new Set(R.SKILLS.map(s=>s.id));
const sorted=a=>[...a].sort();
const fixture=(classes,skills=[])=>({...R.defaultCharacter(),name:'Class skill fixture',raceId:'human',baseAbilities:{str:12,dex:12,con:12,int:12,wis:14,cha:12},levels:classes.map((classId,i)=>({classId,hpRoll:8,intAtLevel:12,skills:skills[i]||{}}))});

test('Book of Exalted Deeds data is valid and covers exactly the catalog classes without a list',()=>{
 for(const b of BOOKS)assert.deepEqual(validateBookClassSkills(b,skillIds),[],b.bookId);
 const missing=Object.entries(bookClasses).filter(([,c])=>c.bookId==='book-of-exalted-deeds'&&!String(c.classSkillsText||'').trim()&&!c.classSkills).map(([k])=>k);
 assert.equal(boed.records.length,21);
 assert.deepEqual(sorted(boed.records.map(r=>r.classId)),sorted(missing));
 for(const r of boed.records)assert.equal(bookClasses[r.classId].referenceId,r.referenceId,r.classId);
});

test('lists match the book; psionics, Speak Language and 3.0 skills are not credited',()=>{
 for(const [id,skills] of Object.entries(EXPECTED))assert.deepEqual(sorted(boed.records.find(r=>r.classId===id).skills),sorted(skills),id);
 for(const r of boed.records)assert.ok(!r.skills.includes('knowledge-psionics'),r.classId);
 const sentinel=boed.records.find(r=>r.classId==='sentinel-of-bharrai');
 assert.deepEqual(sentinel.unrepresented,['Alchemy (Int)','Read/Write Language','Speak Language']);
 assert.ok(!sentinel.skills.includes('craft'),'Alchemy is not converted to Craft');
 assert.ok(boed.records.find(r=>r.classId==='troubadour-of-stars').unrepresented.includes('Speak Language'));
 assert.ok(boed.records.find(r=>r.classId==='anointed-knight').notes.some(n=>/Heal \(Dex\)/.test(n)),'printed key ability differs from the PHB');
});

test('every quote is on its fingerprinted page of the stored book text',()=>{
 const pages=JSON.parse(readFileSync(new URL('../public/books/book-of-exalted-deeds.json',import.meta.url))).pages;
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 for(const r of boed.records){
  const page=pages.find(p=>p.pdfPage===r.pdfPage);
  assert.ok(page,r.classId);
  assert.ok(squash(page.text).includes(squash(r.quote)),r.classId+' quote on p. '+r.pdfPage);
 }
});

test('invalid records are rejected',()=>{
 const r0=boed.records[0];
 const bad=[
  {...boed,records:[...boed.records,r0]},
  {...boed,records:[{...r0,skills:['knowledge-psionics']}]},
  {...boed,records:[{...r0,skills:['made-up-skill']}]},
  {...boed,records:[{...r0,skills:[]}]},
  {...boed,records:[{...r0,referenceId:'complete-divine-class-'+r0.classId}]},
  {...boed,records:[{...r0,quote:'Concentration, Craft and Heal.'}]},
  {...boed,records:[{...r0,extractedPageSha256:'x'}]},
  {...boed,records:[{...r0,verification:{}}]},
  {...boed,pdfSha256:'nope'},
  {...boed,kind:'other'},
 ];
 for(const b of bad)assert.ok(validateBookClassSkills(b,skillIds).length>0,JSON.stringify(b.records?.[0]?.classId));
});

test('runtime: listed skills are class skills, others stay cross-class; cost and maximum follow',()=>{
 assert.equal(R.classSkill('beloved-of-valarian','ride'),true);
 assert.equal(R.classSkill('beloved-of-valarian','bluff'),false);
 assert.equal(R.classSkill('skylord','knowledge-history'),true);
 assert.equal(R.classSkill('skylord','knowledge-psionics'),false);
 // Ranger 7 (Ride is a ranger class skill) then beloved of Valarian 1.
 const ch=fixture([...Array(7).fill('ranger'),'beloved-of-valarian']);
 assert.equal(R.skillCost(ch,'beloved-of-valarian','diplomacy'),1);
 assert.equal(R.skillCost(ch,'beloved-of-valarian','bluff'),2);
 assert.equal(R.maxRankAtLevel(ch,'diplomacy',7),11,'class skill of a class held at character level 8');
 assert.equal(R.maxRankAtLevel(ch,'diplomacy',6),5,'before the beloved level Diplomacy is cross-class for a ranger');
});

test('only the catalog class gets the list: custom classes and classes with their own list are untouched',()=>{
 const custom=[{id:'beloved-of-valarian',kind:'class',name:'Homebrew beloved',classData:{id:'beloved-of-valarian',name:'Homebrew beloved',hitDie:8,skillPoints:2,babRate:1,goodSaves:['fort'],classSkills:['bluff'],custom:true,referenceId:'beloved-of-valarian'}}];
 assert.equal(R.classSkill('beloved-of-valarian','ride',custom),false);
 assert.equal(R.classSkill('beloved-of-valarian','bluff',custom),true);
 const cls=bookClasses['beloved-of-valarian'];
 assert.ok(bookClassSkillRecord('beloved-of-valarian',cls));
 assert.equal(bookClassSkillRecord('beloved-of-valarian',{...cls,classSkillsText:'Bluff (Cha).'}),null,'a catalog list of its own wins');
 assert.equal(bookClassSkillRecord('beloved-of-valarian',{...cls,referenceId:'other'}),null);
 assert.equal(bookClassSkillRecord('beloved-of-valarian',{...cls,custom:true}),null);
 assert.equal(bookClassSkillRecord('fighter',R.getClass('fighter')),null);
});

test('saved characters keep their ranks; half ranks bought before the list existed are flagged, not rewritten',()=>{
 const ch=fixture([...Array(7).fill('ranger'),'beloved-of-valarian']);
 ch.levels[7].skills={diplomacy:0.5};
 const before=JSON.stringify(ch);
 const imported=R.validateImport(JSON.parse(before));
 assert.equal(imported.levels[7].skills.diplomacy,0.5);
 const report=R.skillAdvancementReport(imported);
 assert.ok(report.issues.some(i=>i.code==='purchase-cost'&&/Diplomacy/.test(i.message)),'cross-class half rank no longer matches a whole-point class-skill purchase');
 assert.equal(JSON.stringify(ch),before,'no mutation');
});

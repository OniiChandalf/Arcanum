import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};

// DATA-004. Hit die and skill points per level of supplement prestige classes
// whose catalog values were taken from a neighbouring class during import.
// Expected values are written out from the owner's PDFs (page images read on
// 24 Dec 2026), not derived from the catalog under test. Each row names the
// PDF page and a short anchor that must appear in the stored page text.
const FIXED=[
 ['beloved-of-valarian','hitDie',10,'book-of-exalted-deeds',53,'fight evil. Hit Die: d10'],
 ['beloved-of-valarian','skillPoints',2,'book-of-exalted-deeds',54,/beloved of Valarian’s class skills.{0,500}?Skill Points at Each Level: 2 \+/],
 ['exalted-arcanist','skillPoints',4,'book-of-exalted-deeds',61,/exalted arcanist’s class skills.{0,500}?Skill Points at Each Level: 4 \+/],
 ['consecrated-harrier','hitDie',10,'complete-divine',28,'confront their targets. Hit Die: d10'],
 ['consecrated-harrier','skillPoints',4,'complete-divine',28,/consecrated harrier’s class skills.{0,500}?Skill Points at Each Level: 4 \+/],
 ['divine-crusader','hitDie',8,'complete-divine',33,'War domain). Hit Die: d8'],
 ['hospitaler','hitDie',8,'complete-divine',48,'injured during the battle. Hit Die: d8'],
 ['radiant-servant-of-pelor','hitDie',6,'complete-divine',52,'clerics turning undead. Hit Die: d6'],
 ['shining-blade-of-heironeous','hitDie',10,'complete-divine',63,'9th-level power). Hit Die: d10'],
 ['shining-blade-of-heironeous','skillPoints',2,'complete-divine',64,/shining blade of Heironeous’s class skills.{0,500}?Skill Points at Each Level: 2 \+/],
 ['temple-raider-of-olidammara','hitDie',6,'complete-divine',67,'temple raider into stealing. Hit Die: d6'],
 ['temple-raider-of-olidammara','skillPoints',4,'complete-divine',68,/temple raider’s class skills.{0,600}?Skill Points at Each Level: 4 \+/],
 ['exorcist-of-the-silver-flame','skillPoints',2,'eberron-campaign-setting',80,/exorcist of the Silver Flame’s class skills.{0,500}?Skill Points per Level: 2 \+/],
 ['warforged-juggernaut','hitDie',12,'eberron-campaign-setting',86,'Lord of Blades. Hit Die: d12'],
 ['loremaster','skillPoints',4,'dungeon-master-s-guide',191,/loremaster’s class skills.{0,600}?Skill Points at Each Level: 4 \+/],
];
// Values that were already right and are easy to confuse with a neighbour.
const UNCHANGED=[['exalted-arcanist','hitDie',4],['exorcist-of-the-silver-flame','hitDie',8],['divine-crusader','skillPoints',2],['hospitaler','skillPoints',2],['radiant-servant-of-pelor','skillPoints',2],['stormlord','skillPoints',2],['nightsong-infiltrator','skillPoints',8],['shadowstriker','skillPoints',2],['scarlet-corsair','skillPoints',4]];

const books=new Map();
const pageText=(bookId,pdfPage)=>{
 if(!books.has(bookId))books.set(bookId,JSON.parse(readFileSync(new URL(`../public/books/${bookId}.json`,import.meta.url))).pages);
 const page=books.get(bookId).find(p=>p.pdfPage===pdfPage);
 return String(page?.text||'').replace(/-\s+/g,'').replace(/\s+/g,' ');
};

test('corrected supplement prestige classes carry the source hit die and skill points',()=>{
 for(const [id,field,value] of FIXED)assert.equal(bookClasses[id]?.[field],value,`${id} ${field}`);
 for(const [id,field,value] of UNCHANGED)assert.equal(bookClasses[id]?.[field],value,`${id} ${field} (unchanged)`);
});

test('runtime classes use the corrected values; loremaster still resolves to the SRD entry',()=>{
 for(const [id,field,value] of FIXED)assert.equal(R.getClass(id)[field],value,`${id} ${field} at runtime`);
 assert.equal(R.getClass('loremaster').skillPoints,4);
});

test('each corrected value is stated on the cited page of the stored book text',()=>{
 for(const [id,field,,bookId,pdfPage,anchor] of FIXED){
  const text=pageText(bookId,pdfPage);
  assert.ok(text,`${id}: ${bookId} p. ${pdfPage} exists`);
  if(typeof anchor==='string')assert.ok(text.includes(anchor),`${id} ${field}: "${anchor}" on ${bookId} p. ${pdfPage}`);
  else assert.match(text,anchor,`${id} ${field} on ${bookId} p. ${pdfPage}`);
 }
});

test('the compendium entries show the same hit die and skill points as the class data',()=>{
 const options=new Map(JSON.parse(readFileSync(new URL('../public/book-options.json',import.meta.url))).map(e=>[e.id,e]));
 for(const id of new Set(FIXED.map(([id])=>id))){
  const cls=bookClasses[id],entry=options.get(cls.referenceId);
  assert.ok(entry,`${id}: compendium entry ${cls.referenceId}`);
  assert.equal(entry.meta['Hit Die'],'d'+cls.hitDie,`${id} hit die in compendium`);
  assert.equal(entry.meta['Skill Points'],cls.skillPoints,`${id} skill points in compendium`);
 }
});

test('saved characters keep their ranks and hit die rolls; budgets follow the corrected class data',()=>{
 const base={...R.defaultCharacter(),name:'Supplement fixture',raceId:'human',baseAbilities:{str:10,dex:10,con:12,int:10,wis:13,cha:10}};
 const levels=[...Array(6).fill('cleric'),'shining-blade-of-heironeous'].map(classId=>({classId,hpRoll:classId==='cleric'?6:7,intAtLevel:10,skills:{}}));
 const ch={...base,levels};
 const before=JSON.stringify(ch);
 const imported=R.validateImport(JSON.parse(before));
 assert.deepEqual(imported.levels.map(l=>l.hpRoll),levels.map(l=>l.hpRoll),'hit die rolls are stored, not recomputed');
 // Human: (2 + Int 0) + 1 = 3 points at the shining blade level.
 assert.equal(R.skillBudget(imported,6),3);
 assert.equal(JSON.stringify(ch),before,'no mutation');
});

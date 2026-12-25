import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import srdClasses from '../src/srd-classes.json' with {type:'json'};
import skillAdvancement from '../src/rules-data/skill-advancement.json' with {type:'json'};

// Class tables of the 11 PHB base classes (Tables 3-3 to 3-18) and the 15 DMG
// prestige classes (Tables 6-1 to 6-17), checked against the stored book page
// text. The catalog was built from the Revised 3.5 SRD; this test is the
// independent check against the books. It caught DATA-007 (archmage 3rd level).
const book=id=>JSON.parse(readFileSync(new URL(`../public/books/${id}.json`,import.meta.url))).pages;
const PHB=book('player-s-handbook'),DMG=book('dungeon-master-s-guide');
const squash=text=>text.replace(/\s+/g,' ').replace(/(\+\d+) ?\/ ?(?=\+)/g,'$1/');
const pageText=(pages,printed)=>squash(pages.filter(p=>p.printedPage===printed).map(p=>p.text).join(' '));

// [printed page of the class table, printed page of "Hit Die", hit die]
const PHB_CLASSES={
 barbarian:[25,24,12],bard:[27,28,6],cleric:[31,31,8],druid:[35,34,8],fighter:[39,38,10],monk:[40,40,8],
 paladin:[43,43,10],ranger:[46,47,8],rogue:[49,50,6],sorcerer:[52,54,4],wizard:[55,56,4],
};
const DMG_CLASSES={
 'arcane-archer':[176,176,8],'arcane-trickster':[178,177,4],archmage:[179,178,4],assassin:[180,180,6],
 blackguard:[182,181,10],'dragon-disciple':[184,184,12],duelist:[185,185,10],'dwarven-defender':[187,186,12],
 'eldritch-knight':[187,187,6],hierophant:[189,188,8],'horizon-walker':[190,189,8],loremaster:[191,191,4],
 'mystic-theurge':[193,192,4],shadowdancer:[195,195,8],thaumaturgist:[196,196,4],
};
const CASTERS=['bard','cleric','druid','paladin','ranger','sorcerer','wizard','assassin','blackguard'];
const ordinal=n=>n+(n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th');
const signed=n=>n<0?`–${-n}`:`\\+?${n}`;

// The table from its heading to the next table heading.
function classTable(pages,printed,name){
 const text=pageText(pages,printed),start=text.search(new RegExp(`Table [36]–\\d+: The ${name} Base`));
 assert.ok(start>=0,`Table "The ${name}" on p. ${printed}`);
 const next=text.indexOf('Table ',start+10);
 return text.slice(start,next>start?next:undefined);
}
// Each row of the table as the text from its level/attack/save cells to the next row.
function tableRows(table,cls){
 const found=cls.rows.map(row=>{
  const m=new RegExp(`\\b${ordinal(row.level)} \\+${row.bab}(?:/\\+\\d+)* ${signed(row.fort)} ${signed(row.ref)} ${signed(row.will)}(?= |$)`).exec(table);
  assert.ok(m,`${cls.id} ${ordinal(row.level)}: base attack +${row.bab}, Fort ${row.fort}, Ref ${row.ref}, Will ${row.will} in the book table`);
  return m;
 });
 return found.map((m,i)=>table.slice(m.index+m[0].length,found[i+1]?.index));
}

for(const [book,pages,classes] of [['PHB',PHB,PHB_CLASSES],['DMG',DMG,DMG_CLASSES]]){
 test(`${book} class tables: hit die, base attack bonus and saves`,()=>{
  for(const [id,[tablePage,hdPage,hitDie]] of Object.entries(classes)){
   const cls=srdClasses[id];
   assert.equal(cls.hitDie,hitDie,`${id} hit die`);
   assert.match(pageText(pages,hdPage),new RegExp(`Hit Die: d${hitDie}\\b`),`${id}: Hit Die on p. ${hdPage}`);
   assert.equal(cls.rows.length,book==='PHB'?20:['archmage','hierophant','thaumaturgist'].includes(id)?5:10,`${id} levels`);
   tableRows(classTable(pages,tablePage,cls.name),cls);
  }
 });
}

test('spells per day of the PHB and DMG spellcasting classes match the book tables',()=>{
 for(const id of CASTERS){
  const cls=srdClasses[id],[tablePage]=PHB_CLASSES[id]||DMG_CLASSES[id],pages=PHB_CLASSES[id]?PHB:DMG;
  const used=cls.rows[0].slots.map((_,i)=>cls.rows.some(r=>r.slots[i]!==null));
  const first=used.indexOf(true),last=used.lastIndexOf(true);
  tableRows(classTable(pages,tablePage,cls.name),cls).forEach((cells,i)=>{
   // The cleric table adds "+1" for the domain spell; the catalog keeps the base number (PHB p. 31).
   const tokens=cells.replace(/(\d)\+1\b/g,'$1').match(/(?<![\w+/–-])(\d+|—)(?![\w+/])/g)||[];
   const expected=cls.rows[i].slots.slice(first,last+1).map(n=>n===null?'—':String(n)).join(' ');
   assert.ok(tokens.join(' ').includes(expected),`${id} ${ordinal(i+1)}: ${expected} in "${cells}"`);
  });
 }
});

test('DMG prestige class levels advance spellcasting exactly where the table says so',()=>{
 for(const [id,[tablePage]] of Object.entries(DMG_CLASSES)){
  const cls=srdClasses[id];
  tableRows(classTable(DMG,tablePage,cls.name),cls).forEach((cells,i)=>{
   const row=cls.rows[i];
   assert.equal(row.advance,/\+1 ?level of existing/.test(cells),`${id} ${ordinal(row.level)} advance: "${cells}"`);
   assert.equal(row.dualAdvance,/existing arcane.*existing divine/.test(cells),`${id} ${ordinal(row.level)} dual advance`);
  });
 }
});

test('DATA-007: every archmage level, including 3rd, offers +1 level of arcane spellcasting',()=>{
 for(let level=1;level<=5;level++)assert.equal(R.classRow('archmage',level).advance,true,`archmage ${level}`);
 const ch={...R.defaultCharacter(),name:'Archmage fixture',baseAbilities:{str:10,dex:10,con:10,int:18,wis:10,cha:10},
  levels:[...Array(7).fill(0).map(()=>({classId:'wizard',hpRoll:4,skills:{}})),...Array(3).fill(0).map(()=>({classId:'archmage',hpRoll:4,skills:{},advance:['wizard']}))]};
 assert.equal(R.derive(ch).casterLevels.wizard,10);
});

test('PHB base class skills and skill points match the stored class descriptions',()=>{
 const slug=s=>s.toLowerCase().replace(/^knowledge \((.*)\)$/,'knowledge-$1').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 for(const [id,record] of Object.entries(skillAdvancement.coreClasses)){
  const text=pageText(PHB,record.sourceRef.pdfPage);
  const list=/class skills \(and the key ability for each skill\) are (.*?)\. See Chapter 4/.exec(text)?.[1];
  assert.ok(list,`${id}: class skill sentence on p. ${record.sourceRef.pdfPage}`);
  const names=[...list.matchAll(/(?:and )?([A-Z][A-Za-z ]*?(?: \((?!all skills)[a-z ]+\))?) (?:\(all skills, taken individually\) )?\((?:Str|Dex|Con|Int|Wis|Cha|n\/a)\)/g)].map(m=>m[1]);
  const book=new Set(names.map(slug).filter(s=>s!=='knowledge'&&s!=='speak-language'));
  const all=/Knowledge \(all skills, taken individually\)/.test(list);
  assert.equal(record.knowledgeAll,all,`${id}: Knowledge (all skills)`);
  const data=new Set(record.classSkills.filter(s=>!(all&&s.startsWith('knowledge-'))));
  assert.deepEqual([...data].sort(),[...book].sort(),`${id}: class skills`);
  assert.match(text,new RegExp(`Skill Points at 1st Level: \\(${record.skillPoints} \\+ Int modifier\\) × 4`),`${id}: skill points`);
  assert.equal(srdClasses[id].skillPoints,record.skillPoints,`${id}: catalog skill points`);
 }
});

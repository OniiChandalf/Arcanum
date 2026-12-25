// Player's Handbook spell entries in the catalog (DATA-006): every SRD spell has
// its PHB entry, and the PHB entries agree with the SRD on school and level.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spellKey,parseSchools} from '../src/engine/spell-knowledge.js';

const json=async path=>JSON.parse(await readFile(new URL('../public/'+path,import.meta.url)));
const compendium=await json('compendium.json'),options=await json('book-options.json'),phbBook=await json('books/player-s-handbook.json');
const srd=compendium.filter(e=>e.kind==='spell');
const phb=options.filter(e=>e.kind==='spell'&&e.bookId==='player-s-handbook');
const ABBR={wiz:'wizard',sor:'sorcerer',clr:'cleric',drd:'druid',brd:'bard',rgr:'ranger',pal:'paladin'};
const levels=e=>Object.fromEntries(Object.entries(e.meta.levels||{}).map(([k,v])=>[ABBR[k]||k,v]));
const squash=s=>String(s||'').replace(/\s+/g,' ').replace(/[’]/g,"'").trim();

test('catalog IDs stay unique and the three missing PHB spells have entries',()=>{
 const ids=options.map(e=>e.id);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['player-s-handbook-spell-aid','player-s-handbook-spell-fly','player-s-handbook-spell-web'])assert.ok(ids.includes(id),id);
 assert.equal(phb.length,605);
});

test('every SRD spell has a PHB entry; the only unmatched name is phantom trap (PHB: Leomund’s trap)',()=>{
 const keys=new Set(phb.map(e=>spellKey(e.name)));
 assert.deepEqual(srd.filter(e=>!keys.has(spellKey(e.name))).map(e=>e.name),['Phantom Trap']);
 assert.ok(phb.some(e=>e.name==='Leomund’s Trap'));
});

test('PHB entries agree with the SRD on school and on every class and domain level',()=>{
 const bySrd=new Map(srd.map(e=>[spellKey(e.name),e]));
 const bad=[];
 for(const e of phb){
  const s=bySrd.get(spellKey(e.name));
  if(!s)continue;
  if(JSON.stringify(parseSchools(e.meta.School))!==JSON.stringify(parseSchools(s.meta.School)))bad.push(e.name+': school');
  assert.ok(s.meta.levels,s.name);
  const a=levels(e),b=s.meta.levels;
  if(Object.keys(b).length!==Object.keys(a).length||Object.entries(b).some(([k,v])=>a[k]!==v))bad.push(e.name+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));
 }
 assert.deepEqual(bad,[]);
});

test('the repaired entries carry their own statistics as printed after their heading',()=>{
 const cases=[['Acid Splash',196],['Aid',196],['Flesh to Stone',232],['Fly',232],['Waves of Fatigue',301],['Web',301]];
 for(const [name,page] of cases){
  const e=phb.find(x=>x.name===name),text=phbBook.pages[page-1].text;
  assert.ok(e,name);
  assert.equal(e.pdfPage,page,name);
  const lines=text.split('\n').map(l=>l.trim()),at=lines.findIndex((l,i)=>l===name&&/^(Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation)/.test(lines[i+1]||''));
  assert.ok(at>=0,name+' heading');
  const block=lines.slice(at+1,at+14);
  for(const field of ['Level','Components','Casting Time','Duration','Saving Throw']){
   const line=block.find(l=>l.startsWith(field+':'));
   assert.ok(line,name+' '+field);
   assert.ok(squash(e.meta[field]).startsWith(squash(line.slice(field.length+1))),name+' '+field+': '+e.meta[field]+' / '+line);
  }
  // The entry text starts with its own school line, not with the previous or next spell.
  assert.ok(e.text.startsWith(block[0]),name);
  const srdEntry=srd.find(s=>spellKey(s.name)===spellKey(name));
  assert.equal(squash(e.meta.Components),squash(srdEntry.meta.Components),name+' components agree with the SRD');
 }
});

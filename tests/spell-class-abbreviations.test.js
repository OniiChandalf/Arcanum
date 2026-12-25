import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as R from '../src/rules.js';

const load=async f=>JSON.parse(await readFile(new URL('../'+f,import.meta.url),'utf8'));
const entries=[...await load('public/compendium.json'),...await load('public/book-options.json')];
const manifest=await load('src/book-manifest.json');
const enabled=(Array.isArray(manifest)?manifest:manifest.books).map(b=>b.id);

test('book spells with PHB class abbreviations have a level for that class (PHB p. 174)',()=>{
 const fireball=entries.find(e=>e.id==='player-s-handbook-spell-fireball');
 assert.deepEqual(fireball.meta.levels,{sor:3,wiz:3});
 assert.equal(R.spellLevel(fireball,'wizard'),3);
 assert.equal(R.spellLevel(fireball,'sorcerer'),3);
 assert.equal(R.spellLevel(fireball,'cleric'),undefined);
 const clw=entries.find(e=>e.id==='player-s-handbook-spell-cure-light-wounds');
 assert.deepEqual(['bard','cleric','druid','paladin','ranger'].map(c=>R.spellLevel(clw,c)),[1,1,1,1,2]);
});

test('with every book enabled, the class spell lists keep the PHB core spells',()=>{
 const offered=cls=>R.preferredOptions(entries,'spell',enabled).filter(e=>R.spellLevel(e,cls)!==undefined).map(e=>e.name);
 assert.ok(offered('wizard').includes('Fireball'));
 assert.ok(offered('wizard').includes('Magic Missile'));
 assert.ok(offered('cleric').includes('Cure Light Wounds'));
 assert.ok(offered('cleric').includes('Bless'));
 assert.ok(offered('druid').includes('Entangle'));
 // Every SRD spell of a core class is still offered under its name, from the SRD or a book.
 for(const cls of ['bard','cleric','druid','paladin','ranger','sorcerer','wizard']){
  const names=new Set(offered(cls).map(n=>n.toLowerCase()));
  const missing=entries.filter(e=>!e.bookId&&e.kind==='spell'&&e.meta?.levels?.[cls]!==undefined&&!names.has(e.name.toLowerCase())).map(e=>e.name);
  assert.deepEqual(missing,[],cls);
 }
});

test('the three PHB entries with a neighbouring Level line use their cited PHB levels (DATA-006)',()=>{
 const level=(id,cls)=>R.spellLevel(entries.find(e=>e.id===id),cls);
 assert.equal(level('player-s-handbook-spell-acid-splash','wizard'),0);
 assert.equal(level('player-s-handbook-spell-acid-splash','cleric'),undefined);
 assert.equal(level('player-s-handbook-spell-acid-splash','good'),undefined);
 assert.equal(level('player-s-handbook-spell-flesh-to-stone','sorcerer'),6);
 assert.equal(level('player-s-handbook-spell-flesh-to-stone','travel'),undefined);
 assert.equal(level('player-s-handbook-spell-waves-of-fatigue','wizard'),5);
 // Once the catalog entry is repaired, its own Level line is used as it is.
 const repaired={...entries.find(e=>e.id==='player-s-handbook-spell-acid-splash')};repaired.meta={...repaired.meta,Level:'Sor/Wiz 0',levels:{sor:0,wiz:0}};
 assert.equal(R.spellLevel(repaired,'wizard'),0);
 const changed={...repaired,meta:{...repaired.meta,levels:{sor:1,wiz:1}}};
 assert.equal(R.spellLevel(changed,'wizard'),1,'no silent override of repaired data');
 // Every PHB entry that shares a name with an SRD spell now has the SRD class levels.
 const abbr={brd:'bard',clr:'cleric',drd:'druid',pal:'paladin',rgr:'ranger',sor:'sorcerer',wiz:'wizard'};
 const srd=new Map(entries.filter(e=>!e.bookId&&e.kind==='spell').map(e=>[e.name.toLowerCase().replace(/’/g,"'"),e]));
 const differ=[];
 for(const e of entries.filter(e=>e.bookId==='player-s-handbook'&&e.kind==='spell')){
  const r=srd.get(e.name.toLowerCase().replace(/’/g,"'"));if(!r)continue;
  for(const cls of Object.values(abbr))if(R.spellLevel(e,cls)!==r.meta.levels?.[cls])differ.push(e.name+' '+cls);
 }
 assert.deepEqual(differ,[]);
});

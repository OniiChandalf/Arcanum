// Halfling outrider, Complete Warrior p. 39, Table 2–13. The table has an AC
// Bonus column between base attack bonus and Fort; the catalog import read it
// as Fort and shifted Fort, Ref and Will by one column (supplement class table
// review, 24 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import bookClasses from '../src/book-classes.json' with {type:'json'};

const page=JSON.parse(readFileSync(new URL('../public/books/complete-warrior.json',import.meta.url))).pages[39-1];
const text=page.text.replace(/\s+/g,' ');

test('the stored page is the reviewed one',()=>{
 assert.equal(page.printedPage,39);
 assert.equal(createHash('sha256').update(page.text).digest('hex'),'11673901adec8b059f2b90a28bc2f18d6739146866a41bb4feec1cec29b5341e');
 assert.match(text,/Table 2–13: The Halfl ing Outrider Base Attack AC Fort Ref Will Level Bonus Bonus Save Save Save Special/);
});

test('base attack bonus and saves match the book table, AC bonus column skipped',()=>{
 const table=text.slice(text.indexOf('Table 2–13'));
 const book=[...table.matchAll(/(\d+)(?:st|nd|rd|th) \+(\d+) \+(\d+) \+(\d+) \+(\d+) \+(\d+) /g)].slice(0,10)
  .map(([,level,bab,,fort,ref,will])=>({level:+level,bab:+bab,fort:+fort,ref:+ref,will:+will}));
 assert.equal(book.length,10);
 const rows=bookClasses['halfling-outrider'].rows.map(({level,bab,fort,ref,will})=>({level,bab,fort,ref,will}));
 assert.deepEqual(rows,book);
 // Poor Fort, good Ref, poor Will.
 assert.deepEqual(rows.map(r=>[r.fort,r.ref,r.will]),rows.map(r=>[Math.floor(r.level/3),2+Math.floor(r.level/2),Math.floor(r.level/3)]));
});

test('class features no longer start with the Will save value',()=>{
 const special=bookClasses['halfling-outrider'].rows.map(r=>r.special);
 assert.ok(special.every(s=>!/^[+–-]\d/.test(s)),special.join(' | '));
 assert.equal(special[0],'Mount, Alertness, Ride bonus');
 assert.equal(special[5],'','6th level has no new feature (—)');
});

test('a fighter 5 / halfling outrider 1 gets the corrected saves',()=>{
 const ch={...R.defaultCharacter(),name:'Outrider fixture',raceId:'halfling',baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
  levels:[...Array(5).fill(0).map(()=>({classId:'fighter',hpRoll:6,skills:{}})),{classId:'halfling-outrider',hpRoll:6,skills:{}}]};
 const base=R.derive({...ch,levels:ch.levels.slice(0,5)}).saves,d=R.derive(ch).saves;
 assert.deepEqual({fort:d.fort-base.fort,ref:d.ref-base.ref,will:d.will-base.will},{fort:0,ref:2,will:0});
});

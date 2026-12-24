import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {validateNegativeLevelRules,negativeLevelQuotes} from '../src/engine/negative-levels.js';

const sword={...R.equipCatalog.find(i=>i.id==='gear-longsword'),instanceId:'sword',quantity:1,equipped:true};
function character(classId,level,changes={}){
 return {...R.defaultCharacter(),name:'Test',baseAbilities:{str:14,dex:14,con:12,int:14,wis:10,cha:10},levels:Array.from({length:level},()=>({classId,hpRoll:6,intAtLevel:14,skills:{}})),inventory:[sword],...changes};
}

test('each negative level gives -1 on attacks, saves, skill and ability checks and initiative, and -5 maximum hit points',()=>{
 const base=character('fighter',6),drained={...base,negativeLevels:2},d0=R.derive(base),d=R.derive(drained);
 assert.equal(R.weaponStats(drained,sword).attack,R.weaponStats(base,sword).attack-2);
 for(const k of ['fort','ref','will'])assert.equal(d.saves[k],d0.saves[k]-2,k);
 for(const k of ['spot','climb','knowledge-arcana'].filter(k=>d0.skills[k]))assert.equal(d.skills[k].total,d0.skills[k].total-2,k);
 assert.equal(d.initiative,d0.initiative-2,'initiative is a Dexterity check (PHB 136)');
 assert.equal(d.checkPenalty,d0.checkPenalty-2);
 assert.equal(d.hpMax,d0.hpMax-10);
 assert.equal(d.negativeLevels.effectiveLevel,-2);
 assert.equal(d.negativeLevels.slain,false);
});
test('negative levels equal to the character level slay the character',()=>{
 assert.equal(R.derive(character('fighter',3,{negativeLevels:3})).negativeLevels.slain,true);
 assert.equal(R.derive(character('fighter',3,{negativeLevels:2})).negativeLevels.slain,false);
});
test('characters without negative levels are unchanged; import validates the field',()=>{
 const ch=character('fighter',2);
 assert.equal(R.derive(ch).negativeLevels.count,0);
 assert.deepEqual(R.derive(ch).negativeLevels.attackRows,[]);
 assert.equal(R.validateImport(structuredClone({...ch,negativeLevels:1})).negativeLevels,1);
 for(const bad of [-1,1.5,'2',1000])assert.throws(()=>R.validateImport(structuredClone({...ch,negativeLevels:bad})),/negative levels/i);
});
test('negative level data is schema-valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validateNegativeLevelRules(),[]);
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim(),books={};
 for(const [id,s] of negativeLevelQuotes()){
  books[s.bookId]??=JSON.parse(await readFile(new URL('../public/books/'+s.bookId+'.json',import.meta.url)));
  const text=books[s.bookId].pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,id+' '+s.pdfPage);
  assert.ok(squash(text).includes(squash(s.quote)),id+' '+s.pdfPage);
 }
});

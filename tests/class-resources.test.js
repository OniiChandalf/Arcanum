import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {validateClassResourceRules,classResourceQuotes,restoreResources,normalizeResourceUses} from '../src/engine/class-resources.js';

const feats=(...names)=>names.map(name=>({id:'feat-'+name.toLowerCase().replace(/\W+/g,'-'),name,bonusFrom:'general'}));
function character(classes,abilities={},changes={}){
 const levels=classes.flatMap(([classId,n])=>Array.from({length:n},()=>({classId,hpRoll:6,intAtLevel:10,skills:{}})));
 return {...R.defaultCharacter(),name:'Test',baseAbilities:{str:14,dex:14,con:12,int:10,wis:14,cha:10,...abilities},levels,...changes};
}
const uses=(ch,id)=>R.derive(ch).resources.find(r=>r.id===id);

test('rage: once per day, one more at 4th level and every four levels, six at 20th',()=>{
 for(const [lv,n] of [[1,1],[3,1],[4,2],[7,2],[8,3],[12,4],[16,5],[19,5],[20,6]])assert.equal(uses(character([['barbarian',lv]]),'barbarian-rage').max,n,'level '+lv);
 assert.equal(uses(character([['fighter',5]]),'barbarian-rage'),undefined);
});
test('smite evil, lay on hands and remove disease follow the paladin entries',()=>{
 for(const [lv,n] of [[1,1],[4,1],[5,2],[10,3],[15,4],[20,5]])assert.equal(uses(character([['paladin',lv]]),'smite-evil').max,n);
 // PHB p. 44 example: 7th-level paladin with Charisma 16 heals 21 points per day.
 assert.equal(uses(character([['paladin',7]],{cha:16}),'lay-on-hands').max,21);
 assert.equal(uses(character([['paladin',1]],{cha:16}),'lay-on-hands'),undefined,'from 2nd level');
 assert.equal(uses(character([['paladin',7]],{cha:11}),'lay-on-hands'),undefined,'needs Charisma 12');
 assert.equal(uses(character([['paladin',7]],{cha:16}),'lay-on-hands').unit,'points');
 for(const [lv,n] of [[5,0],[6,1],[8,1],[9,2],[12,3],[18,5]]){const r=uses(character([['paladin',lv]]),'remove-disease');assert.equal(r?.max||0,n);if(r)assert.equal(r.period,'week');}
});
test('turning: 3 + Charisma modifier, +4 per Extra Turning, one pool for clerics and paladins of 4th level',()=>{
 assert.equal(uses(character([['cleric',1]],{cha:14}),'turn-undead').max,5);
 assert.equal(uses(character([['cleric',1]],{cha:14},{feats:feats('Extra Turning','Extra Turning')}),'turn-undead').max,13);
 assert.equal(uses(character([['paladin',3]],{cha:14}),'turn-undead'),undefined);
 assert.equal(uses(character([['paladin',4]],{cha:14}),'turn-undead').max,5);
 assert.match(uses(character([['cleric',1]],{cha:14}),'turn-undead').summary,/\+2 for a cleric with 5 or more ranks in Knowledge \(religion\)/,'PHB p. 33');
 assert.equal(uses(character([['cleric',2],['paladin',4]],{cha:14}),'turn-undead').max,5,'RES-001: one pool');
 assert.equal(uses(character([['cleric',1]],{cha:3}),'turn-undead').max,0,'never negative');
});
test('bardic music, wild shape and elemental wild shape',()=>{
 assert.equal(uses(character([['bard',7]]),'bard-music').max,7);
 for(const [lv,n] of [[4,0],[5,1],[6,2],[7,3],[9,3],[10,4],[14,5],[18,6],[20,6]])assert.equal(uses(character([['druid',lv]]),'wild-shape')?.max||0,n);
 for(const [lv,n] of [[15,0],[16,1],[17,1],[18,2],[20,3]])assert.equal(uses(character([['druid',lv]]),'elemental-wild-shape')?.max||0,n);
});
test('monk pools and Stunning Fist with and without monk levels',()=>{
 assert.equal(uses(character([['monk',6]]),'wholeness-of-body'),undefined);
 assert.equal(uses(character([['monk',7]]),'wholeness-of-body').max,14);
 assert.equal(uses(character([['monk',12]]),'abundant-step').max,1);
 assert.equal(uses(character([['monk',15]]),'quivering-palm').period,'week');
 assert.equal(uses(character([['monk',19]]),'empty-body').max,19);
 assert.equal(uses(character([['monk',19]]),'empty-body').unit,'rounds');
 // A monk who selected the feat: monk level + 1 per 4 levels in other classes.
 assert.equal(uses(character([['monk',5],['fighter',8]],{},{feats:feats('Stunning Fist')}),'stunning-fist').max,7);
 assert.equal(uses(character([['fighter',8]],{},{feats:feats('Stunning Fist')}),'stunning-fist').max,2);
 assert.equal(uses(character([['monk',5]]),'stunning-fist'),undefined,'only with the feat (RES-003)');
});
test('a full rest restores daily uses and keeps weekly ones; stored uses are validated on import',()=>{
 assert.deepEqual(restoreResources({'barbarian-rage':2,'remove-disease':1},'day'),{'remove-disease':1});
 assert.equal(restoreResources({'barbarian-rage':2},'day'),undefined);
 assert.deepEqual(normalizeResourceUses({'barbarian-rage':2,unknown:3,'smite-evil':-1}),{'barbarian-rage':2});
 const ch=character([['barbarian',4]]);
 assert.deepEqual(R.validateImport(structuredClone({...ch,resourceUses:{'barbarian-rage':1}})).resourceUses,{'barbarian-rage':1});
 for(const bad of [[],{'barbarian-rage':'one'},{'barbarian-rage':-1}])assert.throws(()=>R.validateImport(structuredClone({...ch,resourceUses:bad})),/resource uses/i);
});
test('characters without these classes have no derived resources',()=>{
 assert.deepEqual(R.derive(character([['fighter',10]])).resources,[]);
 assert.deepEqual(R.derive(character([['wizard',10]])).resources,[]);
});
test('class resource data is schema-valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validateClassResourceRules(),[]);
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim(),books={};
 for(const [id,s] of classResourceQuotes()){
  books[s.bookId]??=JSON.parse(await readFile(new URL('../public/books/'+s.bookId+'.json',import.meta.url)));
  const text=books[s.bookId].pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,id);
  assert.ok(squash(text).includes(squash(s.quote)),id);
 }
});

test('cleric domain granted powers with daily uses follow the recorded domains (PHB pp. 94, 185-189; RES-005)',()=>{
 const cleric=(domains,extra={})=>character([['cleric',5]],{cha:14},{clericDomains:domains,...extra});
 const fire=cleric(['fire','sun']);
 assert.equal(uses(fire,'domain-fire').max,5,'3 + Cha modifier 2');
 assert.match(uses(fire,'domain-fire').name,/Turn water or rebuke fire creatures/);
 assert.equal(uses(fire,'domain-sun').max,1);
 assert.equal(uses(fire,'domain-travel'),undefined,'only recorded domains');
 // Extra Turning adds four uses to every turning or rebuking ability (PHB p. 94).
 const extra=cleric(['fire','plant'],{feats:feats('Extra Turning')});
 assert.equal(uses(extra,'turn-undead').max,9);
 assert.equal(uses(extra,'domain-fire').max,9);
 assert.equal(uses(extra,'domain-plant').max,9);
 const travel=cleric(['travel','strength']);
 assert.equal(uses(travel,'domain-travel').max,5);
 assert.equal(uses(travel,'domain-travel').unit,'rounds');
 assert.equal(uses(travel,'domain-strength').max,1);
 for(const d of ['animal','death','destruction','luck','protection'])assert.equal(uses(cleric([d]),'domain-'+d).max,1,d);
 // Domains without daily uses add nothing here.
 assert.equal(R.derive(cleric(['good','war'])).resources.filter(r=>r.id.startsWith('domain-')).length,0);
 // A low Charisma can leave an elemental pool at 0; it still shows.
 const low=character([['cleric',1]],{cha:4},{clericDomains:['air','luck']});
 assert.equal(uses(low,'domain-air').max,0);
 assert.equal(uses(character([['fighter',5]],{cha:14},{clericDomains:['fire']}),'domain-fire'),undefined,'only clerics');
});

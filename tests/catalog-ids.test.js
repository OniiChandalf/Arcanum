import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {CATALOGS,checkCatalogIds,updatedRecord,recordRows,catalogRows} from '../scripts/build/catalog-ids.mjs';

const root=new URL('../',import.meta.url);
const readJson=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));

// Small catalogs in the shapes of the real files.
function catalogs(){
 return {
  'public/book-options.json':[
   {id:'phb2-feat-able-learner',kind:'feat',bookId:'phb2'},
   {id:'phb2-spell-arcane-fusion',kind:'spell',bookId:'phb2'}
  ],
  'public/compendium.json':[
   {id:'spell-fireball',kind:'spell',bookId:''},
   {id:'feat-power-attack',kind:'feat',bookId:''}
  ],
  'src/book-classes.json':{'phb2-class-beguiler':{id:'phb2-class-beguiler',bookId:'phb2'}},
  'src/srd-classes.json':{fighter:{id:'fighter'}},
  'src/psionic-classes.json':{psion:{id:'psion'}},
  'src/book-races.json':[{id:'races-of-stone-race-goliath',bookId:'races-of-stone'}],
  'src/rules-data/creatures/monster-manual.json':{kind:'creature-data',bookId:'monster-manual',creatures:[{id:'monster-manual.gorgon'},{id:'monster-manual.iron-golem'}]},
  'src/rules-data/creatures/monster-manual-iii.json':{kind:'creature-data',bookId:'monster-manual-iii',creatures:[{id:'monster-manual-iii.boneclaw'}]}
 };
}
const recorded=current=>updatedRecord(current,null).record;
const clone=v=>structuredClone(v);

test('the shipped catalogs match the recorded catalog IDs', async()=>{
 const current={};
 for(const {file} of CATALOGS)current[file]=await readJson(file);
 const record=await readJson('scripts/build/catalog-ids.json');
 const manifest=await readJson('src/book-manifest.json');
 const result=checkCatalogIds(current,record,manifest);
 assert.deepEqual(result.errors,[]);
 const total=Object.values(record.catalogs).reduce((n,g)=>n+Object.values(g).reduce((m,ids)=>m+ids.length,0),0);
 assert.ok(total>17000,'every shipped catalog ID is recorded: '+total);
});

test('unchanged catalogs pass and recording is stable', ()=>{
 const current=catalogs(),record=recorded(current);
 assert.deepEqual(checkCatalogIds(current,record,[]).errors,[]);
 assert.deepEqual(updatedRecord(current,record).record,record);
 assert.deepEqual(record.catalogs['src/srd-classes.json'],{'class|':['fighter']});
 assert.deepEqual(record.catalogs['src/book-races.json'],{'race|races-of-stone':['races-of-stone-race-goliath']});
});

test('a removed ID fails the check until a reviewed retired record names it', ()=>{
 const before=catalogs(),record=recorded(before),after=clone(before);
 after['public/compendium.json']=after['public/compendium.json'].filter(e=>e.id!=='spell-fireball');
 const failed=checkCatalogIds(after,record,[]);
 assert.equal(failed.removed.length,1);
 assert.match(failed.errors.join('\n'),/recorded ID spell-fireball \(spell, no book\) is missing/);
 assert.match(updatedRecord(after,record).error,/Recording refused/);
 const retired={...record,retired:[{catalog:'public/compendium.json',id:'spell-fireball',replacement:null,reason:'Test: removed after review.',reviewedOn:'2026-12-24'}]};
 assert.deepEqual(checkCatalogIds(after,retired,[]).errors,[]);
 const incomplete={...record,retired:[{catalog:'public/compendium.json',id:'spell-fireball',reason:''}]};
 const result=checkCatalogIds(after,incomplete,[]);
 assert.match(result.errors.join('\n'),/Retired record 0 needs/);
 assert.match(result.errors.join('\n'),/spell-fireball .* is missing/);
});

test('an ID that changes kind or book fails the check', ()=>{
 const before=catalogs(),record=recorded(before),after=clone(before);
 after['public/book-options.json'][0].kind='rules';
 after['src/book-classes.json']['phb2-class-beguiler'].bookId='complete-arcane';
 const result=checkCatalogIds(after,record,[]);
 assert.equal(result.changed.length,2);
 assert.match(result.errors.join('\n'),/phb2-feat-able-learner changed from feat\/phb2 to rules\/phb2/);
 assert.match(result.errors.join('\n'),/phb2-class-beguiler changed from class\/phb2 to class\/complete-arcane/);
 assert.match(updatedRecord(after,record).error,/Recording refused/);
});

test('new IDs fail the check until they are recorded, and recording only adds', ()=>{
 const before=catalogs(),record=recorded(before),after=clone(before);
 after['public/book-options.json'].push({id:'mm2-monster-abyssal-ghoul',kind:'monster',bookId:'mm2'});
 const failed=checkCatalogIds(after,record,[]);
 assert.equal(failed.added['public/book-options.json'].length,1);
 assert.match(failed.errors.join('\n'),/1 new catalog ID is not recorded yet .*--record/);
 const {record:next,error}=updatedRecord(after,record);
 assert.equal(error,undefined);
 assert.deepEqual(next.catalogs['public/book-options.json']['monster|mm2'],['mm2-monster-abyssal-ghoul']);
 assert.deepEqual(checkCatalogIds(after,next,[]).errors,[]);
 // A catalog file that was never recorded counts all its IDs as new.
 const partial={...record,catalogs:{...record.catalogs}};
 delete partial.catalogs['src/book-races.json'];
 const missing=checkCatalogIds(before,partial,[]);
 assert.equal(missing.added['src/book-races.json'].length,1);
 assert.match(missing.errors.join('\n'),/No recorded IDs for src\/book-races.json/);
});

test('duplicate IDs within a catalog or across the shared compendium lookup fail', ()=>{
 const current=catalogs(),record=recorded(current);
 const within=clone(current);
 within['public/book-options.json'].push({id:'phb2-feat-able-learner',kind:'feat',bookId:'phb2'});
 assert.match(checkCatalogIds(within,record,[]).errors.join('\n'),/public\/book-options.json: duplicate ID phb2-feat-able-learner/);
 const across=clone(current);
 across['public/compendium.json'].push({id:'phb2-spell-arcane-fusion',kind:'spell',bookId:'phb2'});
 assert.match(checkCatalogIds(across,record,[]).errors.join('\n'),/ID phb2-spell-arcane-fusion appears in both public\/book-options.json and public\/compendium.json/);
 const badClass=clone(current);
 badClass['src/srd-classes.json'].fighter.id='warrior';
 assert.match(checkCatalogIds(badClass,record,[]).errors.join('\n'),/Class key fighter holds a record with ID warrior/);
});

test('collapsed duplicates reported by the book builder need a reviewed acknowledgement', ()=>{
 const current=catalogs(),record=recorded(current);
 const manifest=[{id:'mm2',collapsedDuplicates:[{id:'mm2-monster-golem',kept:{name:'Golem',kind:'monster',pdfPage:120},dropped:[{name:'Golem',kind:'monster',pdfPage:118}]}]}];
 const failed=checkCatalogIds(current,record,manifest);
 assert.equal(failed.collisions.length,1);
 assert.match(failed.errors.join('\n'),/mm2: 1 entry with ID mm2-monster-golem was dropped .*kept: Golem, PDF p. 120/);
 const acked={...record,acknowledgedCollisions:[{bookId:'mm2',id:'mm2-monster-golem',reason:'Test: page 118 is the chapter intro.',reviewedOn:'2026-12-24'}]};
 assert.deepEqual(checkCatalogIds(current,acked,manifest).errors,[]);
 const otherBook={...record,acknowledgedCollisions:[{bookId:'mm3',id:'mm2-monster-golem',reason:'Wrong book.',reviewedOn:'2026-12-24'}]};
 assert.equal(checkCatalogIds(current,otherBook,manifest).errors.length,1);
 const malformed={...record,acknowledgedCollisions:[{bookId:'mm2',id:'mm2-monster-golem'}]};
 const result=checkCatalogIds(current,malformed,manifest);
 assert.match(result.errors.join('\n'),/Acknowledged collision 0 needs/);
 assert.match(result.errors.join('\n'),/mm2-monster-golem was dropped/);
});

test('a missing or unknown record fails instead of passing silently', ()=>{
 const current=catalogs();
 assert.match(checkCatalogIds(current,null,[]).errors[0],/missing or has an unknown schema/);
 assert.match(checkCatalogIds(current,{schemaVersion:2,catalogs:{}},[]).errors[0],/unknown schema/);
 const record=recorded(current),notLoaded=clone(current);
 delete notLoaded['src/book-races.json'];
 assert.match(checkCatalogIds(notLoaded,record,[]).errors.join('\n'),/Catalog not loaded: src\/book-races.json/);
 assert.match(catalogRows('list',{}).problems[0],/not a list/);
 assert.match(catalogRows('list',[{kind:'feat'}]).problems[0],/Entry 0 has no ID/);
 assert.deepEqual(recordRows([{id:'b',kind:'feat',bookId:'x'},{id:'a',kind:'feat',bookId:'x'}]),{'feat|x':['a','b']});
});

// The book builder is Python; this test is reported as skipped where python3 is missing.
const python=spawnSync('python3',['--version'],{encoding:'utf8'});
test('the book builder keeps the longest same-ID entry and reports the dropped ones', {skip:python.status!==0&&'python3 is not available'}, ()=>{
 const script=fileURLToPath(new URL('scripts/catalog_dedupe.py',root));
 const entries=[
  {id:'mm2-monster-golem',name:'Golem',kind:'monster',pdfPage:118,text:'short'},
  {id:'mm2-monster-golem',name:'Golem',kind:'monster',pdfPage:120,text:'a longer stat block'},
  {id:'mm2-monster-golem',name:'Golem',kind:'monster',pdfPage:121,text:'same length text!!!'},
  {id:'mm2-monster-ghoul',name:'Ghoul',kind:'monster',pdfPage:90,text:'ghoul'}
 ];
 const run=spawnSync('python3',['-I',script],{input:JSON.stringify(entries),encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const {keptIds,report}=JSON.parse(run.stdout);
 assert.deepEqual(keptIds,['mm2-monster-golem','mm2-monster-ghoul']);
 assert.deepEqual(report,[{id:'mm2-monster-golem',kept:{name:'Golem',kind:'monster',pdfPage:120},dropped:[{name:'Golem',kind:'monster',pdfPage:118},{name:'Golem',kind:'monster',pdfPage:121}]}]);
});

test('creature records are part of the catalog ID gate: a lost or renamed creature ID fails', ()=>{
 const current=catalogs();
 const record=recorded(current);
 assert.deepEqual(record.catalogs['src/rules-data/creatures/monster-manual.json'],{'creature|monster-manual':['monster-manual.gorgon','monster-manual.iron-golem']});
 assert.deepEqual(record.catalogs['src/rules-data/creatures/monster-manual-iii.json'],{'creature|monster-manual-iii':['monster-manual-iii.boneclaw']});
 const renamed=clone(current);
 renamed['src/rules-data/creatures/monster-manual.json'].creatures[1].id='monster-manual.golem-iron';
 const result=checkCatalogIds(renamed,record);
 assert.ok(result.errors.some(e=>/recorded ID monster-manual\.iron-golem \(creature, monster-manual\) is missing/.test(e)));
 assert.ok(result.errors.some(e=>/1 new catalog ID is not recorded/.test(e)));
 assert.deepEqual(catalogRows('creatures',{kind:'creature-import'}).problems,['Creature file is not creature data.']);
});

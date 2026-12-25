// DATA-008: supplement prestige class levels that add a level of spellcasting
// ("+1 level of existing class" in a Spells per Day or Spellcasting column).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import importedBookClasses from '../src/book-classes.json' with {type:'json'};
import {prestigeSpellcastingAdvancement as DATA,validatePrestigeSpellcastingAdvancement,applySpellcastingAdvancement} from '../src/engine/spellcasting-advancement.js';

const books=new Map();
const pageOf=async(bookId,pdfPage)=>{
 if(!books.has(bookId))books.set(bookId,JSON.parse(await readFile(new URL(`../public/books/${bookId}.json`,import.meta.url))).pages);
 return books.get(bookId)[pdfPage-1].text;
};
const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
const ordinal=n=>n+(n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th');
const ADVANCE_ROW=/\+1\s*level of (?:existing class|ranger|sorcerer)(?! features)/;

test('records are valid and every quote is on its fingerprinted page',async()=>{
 assert.deepEqual(validatePrestigeSpellcastingAdvancement(DATA),[]);
 for(const r of DATA.records)for(const s of r.sources){
  const text=await pageOf(s.bookId,s.pdfPage);
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,`${r.classId} p. ${s.pdfPage} fingerprint`);
  assert.ok(squash(text).includes(squash(s.quote)),`${r.classId}: quote on p. ${s.pdfPage}`);
 }
 assert.equal(validatePrestigeSpellcastingAdvancement({...DATA,records:[{...DATA.records[0],levels:[2,1]}]}).length,1);
 assert.equal(validatePrestigeSpellcastingAdvancement({...DATA,records:[{...DATA.records[0],tradition:'psionic'}]}).length,1);
});

test('levels are the rows of the stored book table that read "+1 level of ..."',async()=>{
 for(const r of DATA.records){
  const [table]=r.sources,text=squash(await pageOf(table.bookId,table.pdfPage));
  const body=text.slice(text.indexOf(squash(table.quote))+squash(table.quote).length);
  const max=importedBookClasses[r.classId].rows.length,starts=[];
  for(let level=1,from=0;level<=max;level++){
   const m=new RegExp(`\\b${ordinal(level)} \\+\\d+`).exec(body.slice(from));
   assert.ok(m,`${r.classId}: row ${level} in the table`);starts.push(from+m.index);from+=m.index+m[0].length;
  }
  const rows=starts.map((s,i)=>body.slice(s,starts[i+1]??s+160));
  assert.deepEqual(rows.flatMap((row,i)=>ADVANCE_ROW.test(row)?[i+1]:[]),r.levels,`${r.classId} levels`);
 }
});

test('the paragraph names the tradition or classes recorded',()=>{
 for(const r of DATA.records){
  const rule=squash(r.sources[1].quote).toLowerCase().replace(/- /g,'');
  if(r.classes)for(const c of r.classes)assert.match(rule,new RegExp(c),`${r.classId} names ${c}`);
  else if(r.tradition==='divine')assert.match(rule,/divine/,r.classId);
  else if(r.tradition.startsWith('arcane'))assert.match(rule,/arcane/,r.classId);
  else assert.doesNotMatch(rule,/(arcane|divine) spellcasting class/,r.classId);
 }
});

test('every imported "+1 level of existing class" row is reviewed or explicitly excluded',()=>{
 const reviewed=new Set(DATA.records.map(r=>r.classId)),excluded=new Set(DATA.excluded.map(e=>e.classId));
 const open=Object.entries(importedBookClasses).filter(([id,c])=>c.rows?.some(row=>/\+1\s*level of/.test(row.special)&&!row.advance)).map(([id])=>id).filter(id=>!reviewed.has(id)&&!excluded.has(id));
 assert.deepEqual(open,[]);
});

test('runtime: reviewed levels advance, others do not, imports elsewhere are untouched',()=>{
 assert.equal(R.classRow('lion-of-talisid',1).advance,true);
 assert.equal(R.classRow('skylord',2).advance,true);
 assert.equal(R.classRow('skylord',3).advance,false);
 assert.equal(R.classRow('seeker-of-the-misty-isle',5).advance,false,'table/text conflict stays unchanged');
 assert.equal(R.classRow('uncanny-trickster',2).advance,false,'class features, not spellcasting');
 assert.equal(R.classRow('arcane-trickster',1).advance,true,'SRD entry still wins');
 assert.equal(R.getClass('dracolyte').castingAdvance,true);
 const applied=applySpellcastingAdvancement({skylord:{...importedBookClasses.skylord,bookId:'other-book'}});
 assert.equal(applied.skylord.rows[1].advance,false,'a record applies only to the class of its book');
 assert.equal(importedBookClasses.skylord.rows[1].advance,false,'the import itself is not mutated');
 assert.equal(R.advancementLabel(R.classRow('fist-of-raziel',2)),'Advance an existing divine spellcasting class');
 assert.equal(R.advancementLabel(R.classRow('troubadour-of-stars',2)),'Advance an existing spontaneous arcane spellcasting class');
 assert.equal(R.advancementLabel(R.classRow('eldritch-knight',2)),'Advance an existing spellcasting class');
});

const character=(classes,extra={})=>({...R.defaultCharacter(),name:'Advancement fixture',raceId:'human',baseAbilities:{str:12,dex:12,con:12,int:12,wis:14,cha:12},
 levels:classes.flatMap(([classId,n,advance])=>Array.from({length:n},()=>({classId,hpRoll:6,intAtLevel:12,skills:{},...(advance?{advance:[advance]}:{})}))),...extra});

test('named classes limit the choice; recorded advancement raises the caster level',()=>{
 const ch=character([['cleric',3],['ranger',5]]);
 assert.deepEqual(R.advancementChoices(ch,'stalker-of-kharash',R.classRow('stalker-of-kharash',1)),['ranger']);
 assert.deepEqual(R.advancementChoices(ch,'swanmay',R.classRow('swanmay',2)).sort(),['ranger']);
 assert.deepEqual(R.advancementChoices(ch,'dracolyte',R.classRow('dracolyte',1)).sort(),['cleric','ranger'],'tradition is shown, not enforced');
 assert.deepEqual(R.advancementChoices(character([['fighter',5]]),'heir-of-siberys',R.classRow('heir-of-siberys',2)),[],'no spellcasting class: nothing to advance');
 const stalker=character([['ranger',5],['stalker-of-kharash',2,'ranger']]);
 assert.equal(R.derive(stalker).casterLevels.ranger,7);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<200;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);

async function openLevelUp(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const initial={version:1,characters:[{...ch,id:'advancement-fixture',hp:40}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 await until(()=>button(w.document,'Continue'),'level-up dialog');
 return w;
}

test('level-up offers only ranger to a stalker of Kharash and requires the choice',async t=>{
 const w=await openLevelUp(t,character([['cleric',1],['ranger',4],['stalker-of-kharash',1,'ranger']]));
 const field=[...w.document.querySelectorAll('label')].find(l=>/Advance an existing divine spellcasting class/.test(l.textContent));
 assert.ok(field,'divine label');
 const select=field.querySelector('select')||field.parentElement.querySelector('select');
 assert.deepEqual([...select.options].map(o=>o.value),['','ranger']);
 assert.equal(button(w.document,'Continue').disabled,true);
});

test('level-up continues when there is no spellcasting class to advance',async t=>{
 const w=await openLevelUp(t,character([['fighter',5],['heir-of-siberys',1]]));
 assert.match(w.document.body.textContent,/No class to advance: this level adds no spellcasting/);
 assert.equal(button(w.document,'Continue').disabled,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';

// DATA-001: a class ID missing from the catalog is no longer a silent Fighter.

const abilities={str:14,dex:12,con:13,int:10,wis:10,cha:8};
const levels=ids=>ids.map((classId,i)=>({classId,hpRoll:i===0?10:6,intAtLevel:10,skills:{}}));
const character=ids=>({...R.defaultCharacter(),id:'c-'+ids.join('-'),name:'Test',raceId:'human',baseAbilities:abilities,levels:levels(ids),hp:20});
const customClass={id:'custom-bladesinger',kind:'class',name:'Bladesinger (house)',custom:true,classData:{id:'custom-bladesinger',name:'Bladesinger (house)',hitDie:8,skillPoints:4,goodSaves:['ref'],babRate:0.75,classSkills:['tumble','jump'],custom:true,referenceId:'custom-bladesinger'}};

test('known classes resolve exactly as before',()=>{
 for(const id of ['fighter','wizard','duelist','sybil','warlock']){
  const c=R.getClass(id);
  assert.equal(c,R.allClasses()[id],id);
  assert.notEqual(c.unknown,true,id);
 }
 assert.equal(R.getClass('custom-bladesinger',[customClass]).name,'Bladesinger (house)');
 assert.deepEqual(R.unknownClassLevels(character(['fighter','wizard','fighter'])),[]);
});

test('an unknown class is named as unknown but keeps the Fighter numbers it always had',()=>{
 const fighter=R.getClass('fighter'),u=R.getClass('lost-class');
 assert.equal(u.unknown,true);
 assert.equal(u.id,'lost-class');
 assert.equal(u.name,'Unknown class (lost-class)');
 assert.equal(u.placeholderFor,'fighter');
 assert.equal(u.referenceId,null,'opens no Fighter rules');
 for(const k of ['hitDie','skillPoints','rows','classSkillsText','core'])assert.deepEqual(u[k],fighter[k],k);
 assert.equal(R.classLabel(character(['lost-class','lost-class','wizard'])),'Unknown class (lost-class) 2 / Wizard 1');
 assert.equal(fighter.name,'Fighter','the shared Fighter record is not modified');
});

test('saved characters keep every derived number',()=>{
 const asUnknown=character(['lost-class','lost-class','lost-class','wizard']),asFighter=character(['fighter','fighter','fighter','wizard']);
 const a=R.derive(asUnknown),b=R.derive(asFighter);
 for(const k of ['bab','hpMax','ac','touch','flat','speed','level'])assert.equal(a[k],b[k],k);
 assert.deepEqual(a.saves,b.saves);
 // The skill engine already treated unknown classes explicitly before DATA-001:
 // no earned points and a review message. That stays as it was.
 for(let i=0;i<3;i++)assert.equal(R.skillBudget(asUnknown,i),0,'skill budget level '+(i+1));
 assert.equal(R.skillBudget(asUnknown,3),R.skillBudget(asFighter,3),'the known wizard level');
 assert.ok(R.validation(asUnknown).some(x=>x.includes('skill-point data for lost-class is unavailable; review required')));
 for(const s of ['climb','tumble','spellcraft'])assert.equal(R.classSkill('lost-class',s),R.classSkill('fighter',s),s);
});

test('validation names the unknown class and the affected character levels',()=>{
 const w=R.validation(character(['fighter','lost-class','wizard','lost-class']));
 const hit=w.filter(x=>x.includes('not in the class catalog'));
 assert.equal(hit.length,1);
 assert.match(hit[0],/^Character levels 2, 4: class "lost-class" is not in the class catalog/);
 assert.match(hit[0],/They use the Fighter base attack, saves and hit die as a placeholder/);
 const single=R.validation(character(['other-lost']));
 assert.ok(single.some(x=>x.startsWith('Character level 1: class "other-lost"')&&x.includes('It uses the Fighter base attack')));
 assert.ok(!R.validation(character(['fighter','wizard'])).some(x=>x.includes('not in the class catalog')));
 assert.deepEqual(R.unknownClassLevels(character(['fighter','lost-class','wizard','lost-class'])),[{classId:'lost-class',levels:[2,4]}]);
});

test('a deleted custom class is reported; with its definition present it is not',()=>{
 const ch=character(['fighter','custom-bladesinger']);
 assert.equal(R.getClass('custom-bladesinger',[customClass]).unknown,undefined);
 assert.deepEqual(R.unknownClassLevels(ch,[customClass]),[]);
 assert.ok(!R.validation(ch,[customClass]).some(x=>x.includes('not in the class catalog')));
 assert.deepEqual(R.unknownClassLevels(ch,[]),[{classId:'custom-bladesinger',levels:[2]}]);
 assert.ok(R.validation(ch,[]).some(x=>x.includes('"custom-bladesinger" is not in the class catalog')));
});

test('object prototype names are never treated as classes',()=>{
 for(const id of ['constructor','toString','__proto__','hasOwnProperty']){
  const c=R.getClass(id);
  assert.equal(typeof c,'object',id);
  assert.equal(c.unknown,true,id);
  assert.equal(c.hitDie,10,id);
 }
});

test('character import still rejects classes that are not available',()=>{
 assert.throws(()=>R.validateImport(character(['lost-class'])),/Invalid or unavailable class level/);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const pause=()=>new Promise(r=>setTimeout(r,25));
async function until(fn,label){for(let i=0;i<200;i++){const v=fn();if(v)return v;await pause();}throw Error('Timed out: '+label);}
const norm=s=>s.replace(/\s+/g,' ').trim();
const button=(doc,label)=>[...doc.querySelectorAll('button')].find(b=>norm(b.textContent)===label||norm(b.textContent).startsWith(label+' '));

test('app: a character with a deleted custom class opens and the build review names it',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...a)=>errors.push(a.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch={...character(['fighter','custom-bladesinger']),id:'orphan',name:'Orphaned Blade'};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(bundle.outputFiles[0].text);
 const doc=w.document;
 await until(()=>button(doc,'Open character sheet'),'character card');
 button(doc,'Open character sheet').click();
 await until(()=>doc.body.textContent.includes('Unknown class (custom-bladesinger)'),'sheet names the unknown class');
 assert.ok(!/Fighter 2\b/.test(doc.querySelector('.character-heading')?.textContent||''),'not shown as Fighter 2');
 button(doc,'Features & feats').click();
 await until(()=>[...doc.querySelectorAll('.review-list p')].some(p=>p.textContent.includes('"custom-bladesinger" is not in the class catalog')),'build review warning');
 const saved=JSON.parse(w.localStorage.getItem('arcanum35-v1'));
 assert.deepEqual(saved.characters[0].levels.map(l=>l.classId),['fighter','custom-bladesinger'],'saved class IDs are kept');
});

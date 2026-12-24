// Cleric domain class skills (PHB pp. 31, 32, 185-189).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {clericDomainRules,validateClericDomainRules,domainSkillIds,domainClassSkillGrants,clericDomainIssues,clericDomainImportErrors} from '../src/engine/cleric-domains.js';
import {skillHistoryBasis} from '../src/engine/skill-history.js';

const SKILL_IDS=new Set(R.SKILLS.map(s=>s.id));
const KNOWLEDGE=['knowledge-arcana','knowledge-architecture-and-engineering','knowledge-dungeoneering','knowledge-geography','knowledge-history','knowledge-local','knowledge-nature','knowledge-nobility-and-royalty','knowledge-religion','knowledge-the-planes'];
const level=(classId,skills={},hpRoll=8)=>({classId,hpRoll,intAtLevel:10,skills});
function character(classes,{domains,alignment='Neutral good',skills=[]}={}){
 const ch={...R.defaultCharacter(),name:'Domain fixture',alignment,levels:classes.map((c,i)=>level(c,skills[i]||{}))};
 if(domains!==undefined)ch.clericDomains=domains;
 return ch;
}

test('domain data is valid, complete for the PHB and marked pending the owner errata check',()=>{
 assert.deepEqual(validateClericDomainRules(clericDomainRules,SKILL_IDS),[]);
 const d=clericDomainRules.domains;
 assert.equal(d.length,22);
 assert.deepEqual(d.map(x=>x.domainId),['air','animal','chaos','death','destruction','earth','evil','fire','good','healing','knowledge','law','luck','magic','plant','protection','strength','sun','travel','trickery','war','water']);
 const grants=Object.fromEntries(d.filter(x=>domainSkillIds(x).length).map(x=>[x.domainId,domainSkillIds(x)]));
 assert.deepEqual(grants,{animal:['knowledge-nature'],knowledge:KNOWLEDGE,plant:['knowledge-nature'],travel:['survival'],trickery:['bluff','disguise','hide']});
 assert.deepEqual(Object.fromEntries(d.filter(x=>x.alignment).map(x=>[x.domainId,x.alignment])),{chaos:'chaotic',evil:'evil',good:'good',law:'lawful'});
 assert.equal(clericDomainRules.verification.status,'VERIFIED');
 assert.equal(clericDomainRules.verification.errata,'CHECKED');
 assert.deepEqual(clericDomainRules.verification.errataSources,["Player's Handbook v.3.5 Errata 02/17/2006 (Wizards of the Coast)"]);
 assert.equal(clericDomainRules.selection.count,2);
});

test('invalid domain data is rejected, including a grant its quote does not support',()=>{
 const base=clericDomainRules,war=base.domains.find(x=>x.domainId==='war'),travel=base.domains.find(x=>x.domainId==='travel');
 const bad=[
  {...base,domains:[...base.domains,war]},
  {...base,domains:[{...war,classSkills:['intimidate']}]},
  {...base,domains:[{...travel,classSkills:[]}]},
  {...base,domains:[{...travel,classSkills:['survival','survival']}]},
  {...base,domains:[{...war,classSkills:{group:'missing'}}]},
  {...base,domains:[{...war,alignment:'neutral'}]},
  {...base,domains:[{...war,sources:[]}]},
  {...base,selection:{...base.selection,count:3}},
  {...base,classReferenceId:'class-other'},
  {...base,verification:{status:'APPROVED'}},
 ];
 for(const value of bad)assert.ok(validateClericDomainRules(value,SKILL_IDS).length>0);
 assert.ok(validateClericDomainRules({...base,domains:[{...travel,classSkills:['not-a-skill']}]},SKILL_IDS).length>0);
});

test('every quote is on its fingerprinted PHB page; the SRD cleric entry agrees',async()=>{
 const book=JSON.parse(await readFile(new URL('../public/books/player-s-handbook.json',import.meta.url)));
 const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
 const sources=[...clericDomainRules.selection.sources,...clericDomainRules.classSkillRule.sources,...clericDomainRules.domains.flatMap(d=>d.sources)];
 for(const s of sources){
  const text=book.pages[s.pdfPage-1].text;
  assert.equal(createHash('sha256').update(text).digest('hex'),s.extractedPageSha256,s.section);
  assert.ok(squash(text).includes(squash(s.quote)),s.section);
 }
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
 const srd=compendium.find(e=>e.id==='class-cleric').meta['Domains and Class Skills'];
 assert.match(srd,/Animal or Plant domain adds Knowledge \(nature\)/);
 assert.match(srd,/Knowledge domain adds all Knowledge \(Int\) skills/);
 assert.match(srd,/Travel domain adds Survival/);
 assert.match(srd,/Trickery domain adds Bluff \(Cha\), Disguise \(Cha\), and Hide \(Dex\)/);
});

test('a cleric with Trickery buys Bluff, Disguise and Hide as class skills; without domains they stay cross-class',()=>{
 const none=character(['cleric']),trick=character(['cleric'],{domains:['trickery','good']});
 for(const id of ['bluff','disguise','hide']){
  assert.equal(R.skillCost(none,'cleric',id),2);
  assert.equal(R.skillCost(trick,'cleric',id),1);
  assert.equal(R.maxRank(none,id),2);
  assert.equal(R.maxRank(trick,id),4);
 }
 assert.equal(R.skillCost(trick,'cleric','survival'),2);
 const report=R.classSkillReport(trick,'cleric','hide');
 assert.equal(report.base,false);
 assert.deepEqual(report.domains.map(g=>[g.name,g.sourceRef.pdfPage]),[['Trickery domain',189]]);
 const ok=R.validateSkillRankPurchase({...trick,levels:[level('cleric')]},{levelIndex:0,skillId:'bluff',points:4,claimedClassSkill:true,ranks:4},[]);
 assert.equal(ok.valid,true,ok.reason);
 assert.equal(ok.rankGain,4);
 const wrong=R.validateSkillRankPurchase(none,{levelIndex:0,skillId:'bluff',points:1,claimedClassSkill:true},[]);
 assert.equal(wrong.valid,false);
});

test('Knowledge adds the ten PHB Knowledge skills but not Knowledge (psionics); Animal and Plant overlap',()=>{
 const ch=character(['cleric'],{domains:['knowledge','animal']});
 for(const id of KNOWLEDGE)assert.equal(R.classSkillFor(ch,'cleric',id),true,id);
 assert.equal(R.classSkillFor(ch,'cleric','knowledge-psionics'),false);
 assert.deepEqual(R.classSkillReport(ch,'cleric','knowledge-nature').domains.map(g=>g.domainId),['knowledge','animal']);
 assert.deepEqual(R.classSkillReport(ch,'cleric','knowledge-religion').domains.map(g=>g.domainId),['knowledge'],'already a base class skill; the domain is listed as an additional source');
 assert.equal(R.classSkillReport(ch,'cleric','knowledge-religion').base,true);
 const plant=character(['cleric'],{domains:['plant','animal']});
 assert.equal(R.skillCost(plant,'cleric','knowledge-nature'),1);
});

test('multiclass: domain skills are cleric class skills only; cost follows the level, maximum the classes held',()=>{
 const fc=character(['fighter','cleric'],{domains:['travel','trickery']});
 assert.equal(R.skillCost(fc,'fighter','bluff'),2,'fighter level: cross-class purchase');
 assert.equal(R.skillCost(fc,'cleric','bluff'),1,'cleric level: class purchase');
 assert.equal(R.maxRankAtLevel(fc,'bluff',0),2,'before the first cleric level Bluff is cross-class');
 assert.equal(R.maxRankAtLevel(fc,'bluff',1),5);
 const cf=character(['cleric','fighter'],{domains:['travel','trickery']});
 assert.equal(R.maxRankAtLevel(cf,'survival',1),5);
 assert.equal(R.skillCost(cf,'fighter','survival'),2);
 const before=R.validateSkillRankPurchase({...fc,levels:[level('fighter'),level('cleric')]},{levelIndex:0,skillId:'bluff',points:2},[]);
 assert.equal(before.valid,true,before.reason);assert.equal(before.rankGain,1,'2 points buy 1 cross-class rank at the fighter level');
});

test('only the PHB cleric gets the grant; unknown, extra and mismatched domains are reported, never invented',()=>{
 const custom=[{id:'cleric',kind:'class',name:'House cleric',classData:{id:'cleric',name:'House cleric',custom:true,hitDie:8,skillPoints:2,babRate:.75,goodSaves:['fort','will'],classSkills:['heal']}}];
 const ch=character(['cleric'],{domains:['trickery','luck']});
 assert.equal(R.classSkillFor(ch,'cleric','bluff',custom),false);
 assert.deepEqual(domainClassSkillGrants(ch,'cleric',R.getClass('druid'),'bluff'),[]);
 const issues=ch=>R.clericDomainReport(ch).issues.map(i=>i.code);
 assert.deepEqual(issues(character(['cleric'])),['domain-count']);
 assert.deepEqual(issues(character(['cleric'],{domains:['trickery']})),['domain-count']);
 assert.deepEqual(issues(character(['cleric'],{domains:['trickery','luck']})),[]);
 assert.deepEqual(issues(character(['cleric'],{domains:['trickery','luck','travel']})),['domain-count']);
 assert.deepEqual(issues(character(['cleric'],{domains:['luck','luck']})),['domain-duplicate']);
 assert.deepEqual(issues(character(['cleric'],{domains:['luck','mind']})),['domain-unknown']);
 assert.equal(R.classSkillFor(character(['cleric'],{domains:['luck','mind']}),'cleric','bluff'),false);
 assert.deepEqual(issues(character(['cleric'],{domains:['chaos','evil'],alignment:'Lawful good'})),['domain-alignment','domain-alignment']);
 assert.deepEqual(issues(character(['cleric'],{domains:['chaos','evil'],alignment:'Chaotic evil'})),[]);
 assert.deepEqual(issues(character(['cleric'],{domains:['law','good'],alignment:'Lawful good'})),[]);
 assert.deepEqual(issues(character(['fighter'],{domains:['luck']})),['domain-no-cleric']);
 assert.deepEqual(issues(character(['fighter'])),[]);
 assert.ok(R.validation(character(['cleric'])).some(w=>/choose your two domains/.test(w)));
 assert.deepEqual(clericDomainIssues({clericDomains:'trickery'},1).map(i=>i.code),['domain-data']);
});

test('saved characters: import keeps or rejects domain data; characters without domains are unchanged',()=>{
 const plain=character(['cleric']);
 const imported=R.validateImport(structuredClone(plain));
 assert.equal(Object.hasOwn(imported,'clericDomains'),false,'no field is added to existing characters');
 assert.deepEqual(R.validateImport(character(['cleric'],{domains:['trickery','luck']})).clericDomains,['trickery','luck']);
 assert.deepEqual(R.validateImport(character(['cleric'],{domains:['spell-compendium-domain']})).clericDomains,['spell-compendium-domain'],'unreviewed IDs are preserved for review');
 for(const bad of ['trickery',[1],['Trickery'],[''],Array(21).fill('luck')]){
  assert.deepEqual(clericDomainImportErrors(bad),['Invalid cleric domain data.']);
  assert.throws(()=>R.validateImport({...plain,clericDomains:bad}),/cleric domain/);
 }
});

test('skill history: basis unchanged without domains; domains change costs, so a confirmation goes stale',()=>{
 const ch=character(['cleric','cleric'],{skills:[{concentration:4,heal:4},{concentration:1,heal:1}]});
 const audit=R.skillAdvancementReport(ch,[],{requireSpent:true});
 assert.equal(skillHistoryBasis(ch,audit),skillHistoryBasis({...ch,clericDomains:[]},audit));
 assert.notEqual(skillHistoryBasis(ch,audit),skillHistoryBasis({...ch,clericDomains:['luck','trickery']},audit));
 assert.equal(skillHistoryBasis({...ch,clericDomains:['trickery','luck']},audit),skillHistoryBasis({...ch,clericDomains:['luck','trickery']},audit),'order does not matter');
 const confirmed=R.confirmDMSkillHistory(ch,{by:'DM',note:'Checked'});
 assert.equal(R.skillHistoryReport(confirmed).status,'dm-confirmed');
 assert.equal(R.skillHistoryReport({...confirmed,clericDomains:['luck','trickery']}).staleConfirmation,true);
 // A half rank bought cross-class before the domain was recorded no longer
 // matches a whole-point purchase: the history is flagged, not rewritten.
 const half=character(['cleric'],{skills:[{concentration:4,heal:3}]});
 half.levels[0].skills.bluff=0.5;
 assert.equal(R.skillAdvancementReport(half).issues.filter(i=>i.code==='purchase-cost').length,0);
 const flagged=R.skillAdvancementReport({...half,clericDomains:['trickery','luck']});
 assert.ok(flagged.issues.some(i=>i.code==='purchase-cost'&&/Bluff/.test(i.message)));
 assert.equal(half.levels[0].skills.bluff,0.5);
});

test('automatic distribution includes domain class skills at cleric levels only',()=>{
 const ch=character(['fighter','cleric'],{domains:['trickery','luck']});
 const next=R.distributeSkillPoints(ch,1);
 assert.deepEqual(next.levels[1].skills,{bluff:1,concentration:1,craft:1},'human cleric level: 3 points, Bluff first in skill order');
 assert.deepEqual(R.distributeSkillPoints({...ch,clericDomains:undefined},1).levels[1].skills,{concentration:1,craft:1,diplomacy:1});
 const fighterOnly=R.distributeSkillPoints(ch,0);
 for(const id of ['bluff','disguise'])assert.equal(fighterOnly.levels[0].skills[id]||0,0);
 assert.equal(R.SKILLS.filter(s=>R.classSkillFor(ch,'cleric',s.id)).length,R.SKILLS.filter(s=>R.classSkill('cleric',s.id)).length+3);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);

test('the sheet records domains in Edit character and marks domain class skills',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch={...character(['cleric'],{skills:[{concentration:4,heal:4}]}),id:'domain-fixture',hp:8};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 const d=w.document,stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0];
 await until(()=>button(d,'Open character sheet'),'character card');button(d,'Open character sheet').click();
 await until(()=>button(d,'Skills'),'skills tab');button(d,'Skills').click();
 const dot=name=>{const row=[...d.querySelectorAll('.skill-row')].find(r=>r.querySelector('.rule-name')?.textContent===name);return row.querySelector('.class-skill-dot');};
 await until(()=>d.querySelector('.skill-row .rule-name'),'skill rows');
 assert.equal(dot('Bluff').classList.contains('filled'),false);
 await until(()=>button(d,'Edit'),'edit button');button(d,'Edit').click();
 const picker=await until(()=>d.querySelector('[aria-label="Cleric domains"]'),'domain picker');
 assert.match(picker.textContent,/choose your two domains/);
 const pick=(n,id)=>{const select=d.querySelector(`[aria-label="Cleric domain ${n}"]`);Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,id);select.dispatchEvent(new w.Event('change',{bubbles:true}));};
 pick(1,'trickery');
 await until(()=>/choose your second domain/.test(d.querySelector('[aria-label="Cleric domains"]').textContent),'second domain warning');
 assert.equal([...d.querySelector('[aria-label="Cleric domain 2"]').options].find(o=>o.value==='trickery').disabled,true,'the same domain cannot be chosen twice');
 pick(2,'luck');
 await until(()=>!/choose your/.test(d.querySelector('[aria-label="Cleric domains"]').textContent),'warning cleared');
 assert.equal(stored().clericDomains,undefined,'nothing is saved before Save changes');
 button(d,'Save changes').click();
 await until(()=>stored().clericDomains,'saved domains');
 assert.deepEqual(stored().clericDomains,['trickery','luck']);
 await until(()=>dot('Bluff').classList.contains('filled'),'bluff marked');
 assert.match(dot('Bluff').title,/Cleric · Trickery domain/);
 assert.equal(dot('Survival').classList.contains('filled'),false);
});

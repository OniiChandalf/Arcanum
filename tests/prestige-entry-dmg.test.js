// DMG prestige class entry checks with alignment, race and special
// requirements: horizon walker, dwarven defender, assassin, blackguard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';

const IDS=['horizon-walker','dwarven-defender','assassin','blackguard'];
const feat=(slug,name)=>({id:'player-s-handbook-feat-'+slug,name,choice:'',bonusFrom:'general'});
const labels=report=>unmetRequirements(report.trace);
const statuses=report=>report.trace.children.map(c=>[c.label,c.status]);
// Spread `ranks` over the levels, at most `cap` ranks of a skill per level.
function character({classId,n,alignment='True neutral',raceId='human',ranks={},feats=[],hp=8}){
 const levels=Array.from({length:n},()=>({classId,hpRoll:hp,intAtLevel:14,skills:{}}));
 for(const [skill,total] of Object.entries(ranks)){
  let left=total;
  for(let i=0;i<n&&left>0;i++){const add=Math.min(left,i===0?4:1);levels[i].skills[skill]=add;left-=add;}
 }
 return {...R.defaultCharacter(),name:'Entry candidate',alignment,raceId,baseAbilities:{str:14,dex:14,con:12,int:14,wis:10,cha:10},levels,feats};
}

test('the four records are valid, quoted, and agree with the bundled SRD',async()=>{
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
 for(const id of IDS){
  const record=classEntryRequirements.records.find(r=>r.classId===id);
  assert.ok(record,id);
  assert.equal(record.verification.errata,'PENDING_OWNER_CHECK');
  const meta=compendium.find(e=>e.id===record.classReferenceId).meta,quote=record.sources[0].quote.replace(/- /g,'');
  for(const k of ['Race','Alignment','Base Attack Bonus','Skills','Feats','Special'])if(meta[k])assert.ok(quote.includes(k+': '+meta[k]),id+' '+k);
 }
});

test('alignment and special requirements are validated and evaluated without parsing',()=>{
 const evil={op:'alignment',name:'Any evil',allowed:['Lawful evil','Neutral evil','Chaotic evil']};
 assert.deepEqual(validateRequirement(evil),[]);
 for(const bad of [{...evil,allowed:['Evil']},{...evil,allowed:[]},{...evil,name:''},{...evil,allowed:['Lawful evil','Lawful evil']},{op:'alignment',value:'lawful'}])assert.ok(validateRequirement(bad).length,JSON.stringify(bad));
 assert.equal(evaluatePrerequisite(evil,{alignment:'Neutral evil'}).status,'met');
 assert.equal(evaluatePrerequisite(evil,{alignment:'neutral evil'}).status,'met','stored case does not matter');
 const unmet=evaluatePrerequisite(evil,{alignment:'True neutral'});
 assert.equal(unmet.status,'unmet');assert.equal(unmet.reason,'Current alignment: True neutral.');
 assert.equal(evaluatePrerequisite(evil,{alignment:'Evil-ish'}).status,'review');
 assert.equal(evaluatePrerequisite(evil,{}).status,'review');
 const special={op:'special',text:'Must have done something in play.'};
 assert.deepEqual(validateRequirement(special),[]);
 assert.ok(validateRequirement({op:'special',text:' '}).length);
 assert.equal(evaluatePrerequisite(special,{}).status,'review','never met automatically');
 assert.equal(evaluatePrerequisite({op:'all',children:[special,{op:'bab',minimum:1}]},{bab:0}).status,'unmet','a missing requirement still shows as missing');
});

test('horizon walker: ranger Endurance from the class grant counts',()=>{
 const ranger=character({classId:'ranger',n:5,ranks:{'knowledge-geography':8}});
 assert.equal(R.ranksOf(ranger)['knowledge-geography'],8);
 assert.deepEqual(statuses(R.classEntryReport(ranger,'horizon-walker')),[['Knowledge (geography) 8 ranks','met'],['Endurance','met']]);
 assert.deepEqual(labels(R.classEntryReport(character({classId:'ranger',n:5,ranks:{'knowledge-geography':7}}),'horizon-walker')),['Knowledge (geography) 8 ranks']);
 assert.deepEqual(labels(R.classEntryReport(character({classId:'fighter',n:5,hp:10}),'horizon-walker')),['Knowledge (geography) 8 ranks','Endurance']);
});

test('dwarven defender: race, any lawful alignment, BAB +7 and feats',()=>{
 const feats=[feat('dodge','Dodge'),feat('endurance','Endurance'),feat('toughness','Toughness')];
 const dwarf=over=>character({classId:'fighter',n:7,hp:10,alignment:'Lawful neutral',raceId:'dwarf',feats,...over});
 assert.equal(R.classEntryReport(dwarf(),'dwarven-defender').status,'met');
 assert.deepEqual(labels(R.classEntryReport(dwarf({alignment:'Chaotic good'}),'dwarven-defender')),['Alignment: Any lawful']);
 assert.equal(R.classEntryReport(dwarf({alignment:'Lawful evil'}),'dwarven-defender').status,'met');
 assert.deepEqual(labels(R.classEntryReport(dwarf({raceId:'human'}),'dwarven-defender')),['Dwarf']);
 assert.equal(R.classEntryReport(dwarf({raceId:'dream-dwarf'}),'dwarven-defender').status,'review','a supplement dwarf is a DM decision');
 assert.deepEqual(labels(R.classEntryReport(dwarf({n:6}),'dwarven-defender')),['BAB +7']);
 assert.deepEqual(labels(R.classEntryReport(dwarf({feats:feats.slice(0,2)}),'dwarven-defender')),['Toughness']);
});

test('assassin and blackguard: everything checkable is checked, the special requirement always needs the DM',()=>{
 const assassin=over=>character({classId:'rogue',n:5,hp:6,alignment:'Neutral evil',ranks:{disguise:4,hide:8,'move-silently':8},...over});
 const report=R.classEntryReport(assassin(),'assassin');
 assert.equal(report.status,'review');
 assert.deepEqual(statuses(report),[['Alignment: Any evil','met'],['Disguise 4 ranks','met'],['Hide 8 ranks','met'],['Move Silently 8 ranks','met'],['Special: The character must kill someone for no other reason than to join the assassins.','review']]);
 const good=R.classEntryReport(assassin({alignment:'Neutral good'}),'assassin');
 assert.equal(good.status,'unmet');
 assert.deepEqual(labels(good),['Alignment: Any evil','Special: The character must kill someone for no other reason than to join the assassins. — needs review']);
 // Rogue 8 (BAB +6): Knowledge (religion) is cross-class; four half ranks make 2 ranks.
 const feats=[feat('power-attack','Power Attack'),feat('cleave','Cleave'),feat('improved-sunder','Improved Sunder')];
 const bg=character({classId:'rogue',n:8,hp:6,alignment:'Chaotic evil',ranks:{hide:5},feats});
 for(let i=0;i<4;i++)bg.levels[i].skills['knowledge-religion']=0.5;
 assert.equal(R.ranksOf(bg)['knowledge-religion'],2);
 const blackguard=R.classEntryReport(bg,'blackguard');
 assert.equal(blackguard.status,'review');
 assert.deepEqual(blackguard.trace.children.filter(c=>c.status!=='met').map(c=>c.op),['special']);
 assert.deepEqual(labels(R.classEntryReport({...bg,feats:feats.slice(0,2)},'blackguard')).slice(0,1),['Improved Sunder']);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
function button(document,label){return [...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);}

test('level-up shows the assassin special requirement and needs the DM checkbox',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch=character({classId:'rogue',n:5,hp:6,alignment:'Neutral evil',ranks:{disguise:4,hide:8,'move-silently':8}});
 const initial={version:1,characters:[{...ch,id:'assassin-fixture',hp:25}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='assassin')),'class select');
 Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,'assassin');select.dispatchEvent(new w.Event('change',{bubbles:true}));
 const report=await until(()=>w.document.querySelector('.class-entry-inspector'),'entry report');
 assert.match(report.textContent,/review needed/);
 assert.match(report.textContent,/MetAlignment: Any evil/);
 assert.match(report.textContent,/ReviewSpecial: The character must kill someone/);
 assert.match(report.textContent,/Dungeon Master’s Guide, p\. 180/);
 assert.equal(button(w.document,'Continue').disabled,true);
 w.document.querySelector('[aria-label="My DM allows this class"]').click();
 await until(()=>!button(w.document,'Continue').disabled,'override enables continue');
 assert.deepEqual(JSON.parse(w.localStorage.getItem('arcanum35-v1')),initial,'viewing does not change the save');
});

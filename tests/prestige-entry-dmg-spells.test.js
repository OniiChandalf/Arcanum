// DMG prestige class entry checks that need feat types, sneak attack dice,
// spells and spontaneous arcane casting: hierophant, shadowdancer,
// thaumaturgist, arcane trickster, dragon disciple.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';
import {prestigeEntryFacts,validatePrestigeEntryFacts,featTypeFacts,sneakAttackFacts} from '../src/engine/prestige-entry-facts.js';

const IDS=['hierophant','shadowdancer','thaumaturgist','arcane-trickster','dragon-disciple'];
const feat=(slug,name,choice='')=>({id:'player-s-handbook-feat-'+slug,name,choice,bonusFrom:'general'});
const labels=report=>unmetRequirements(report.trace);
const status=(report,label)=>report.trace.children.find(c=>c.label===label)?.status;
// classes: [[classId, levels], ...] in order; ranks spread at most 1 per level after the first.
function character({classes,alignment='True neutral',raceId='human',ranks={},feats=[],spells=[],abilities={}}){
 const levels=classes.flatMap(([classId,n])=>Array.from({length:n},()=>({classId,hpRoll:6,intAtLevel:14,skills:{}})));
 for(const [skill,total] of Object.entries(ranks)){let left=total;for(let i=0;i<levels.length&&left>0;i++){const add=Math.min(left,i===0?4:1);levels[i].skills[skill]=add;left-=add;}}
 return {...R.defaultCharacter(),name:'Entry candidate',alignment,raceId,baseAbilities:{str:10,dex:14,con:12,int:14,wis:10,cha:10,...abilities},levels,feats,spells};
}

test('the five records and the facts data are valid, quoted and agree with the bundled SRD',async()=>{
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 assert.deepEqual(validatePrestigeEntryFacts(prestigeEntryFacts),[]);
 const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url)));
 const squash=s=>s.replace(/- /g,'').replace(/\s+/g,' ').replace(/ \./g,'.').trim();
 for(const id of IDS){
  const record=classEntryRequirements.records.find(r=>r.classId===id);
  assert.ok(record,id);
  assert.equal(record.verification.errata,'CHECKED');
  const meta=compendium.find(e=>e.id===record.classReferenceId).meta,quote=squash(record.sources[0].quote);
  for(const k of ['Race','Alignment','Skills','Feats','Spells','Spellcasting','Languages'])if(meta[k])assert.ok(quote.toLowerCase().includes(squash(k+': '+meta[k]).toLowerCase()),id+' '+k);
 }
 assert.equal(prestigeEntryFacts.featTypes.filter(f=>f.type==='metamagic').length,9);
 assert.equal(prestigeEntryFacts.featTypes.filter(f=>f.type==='item-creation').length,8);
});

test('new requirement operations are validated',()=>{
 for(const good of [{op:'featType',name:'Any metamagic feat',type:'metamagic',minimum:1},{op:'sneakAttack',minimumDice:2},{op:'castSpell',name:'mage hand',ids:['spell-mage-hand'],classLevels:{wizard:0}},{op:'spontaneousArcane'},{op:'skillCategory',skill:'perform',category:'dance',name:'Perform (dance)',minimum:5}])assert.deepEqual(validateRequirement(good),[],good.op);
 for(const bad of [{op:'featType',name:'x',type:'psionic',minimum:1},{op:'featType',name:'x',type:'metamagic',minimum:0},{op:'sneakAttack',minimumDice:0},{op:'castSpell',name:'x',ids:[],classLevels:{wizard:0}},{op:'castSpell',name:'x',ids:['a'],classLevels:{wizard:10}},{op:'castSpell',name:'x',ids:['a'],classLevels:{}},{op:'spontaneousArcane',tradition:'arcane'},{op:'skillCategory',skill:'perform',category:'',name:'x',minimum:5}])assert.ok(validateRequirement(bad).length,JSON.stringify(bad));
 // Snapshots without the facts never pass.
 for(const node of [{op:'featType',name:'x',type:'metamagic',minimum:1},{op:'sneakAttack',minimumDice:2},{op:'castSpell',name:'x',ids:['a'],classLevels:{wizard:0}},{op:'spontaneousArcane'},{op:'skillCategory',skill:'perform',category:'dance',name:'x',minimum:5}])assert.equal(evaluatePrerequisite(node,{}).status,'review',node.op);
});

test('feat types: reviewed PHB feats count, unknown supplement feats need review',()=>{
 assert.deepEqual(featTypeFacts([feat('empower-spell','Empower Spell'),feat('scribe-scroll','Scribe Scroll'),feat('dodge','Dodge')]).counts,{metamagic:1,'item-creation':1});
 const f=featTypeFacts([{id:'complete-arcane-feat-twin-spell',name:'Twin Spell'}]);
 assert.deepEqual(f.unknown,['Twin Spell']);
 const node={op:'featType',name:'Any metamagic feat',type:'metamagic',minimum:1};
 assert.equal(evaluatePrerequisite(node,{featTypes:f}).status,'review');
 assert.equal(evaluatePrerequisite(node,{featTypes:{counts:{},unknown:[]}}).status,'unmet');
 // A lookalike name with a different ID is not a reviewed metamagic feat.
 assert.deepEqual(featTypeFacts([{id:'custom-empower',name:'Empower Spell'}]).unknown,['Empower Spell']);
});

test('sneak attack dice stack across rogue, assassin and blackguard; the assassin text is primary over its table',()=>{
 const cls=id=>R.getClass(id);
 assert.equal(sneakAttackFacts({rogue:3},cls).dice,2);
 assert.equal(sneakAttackFacts({rogue:2},cls).dice,1);
 assert.equal(sneakAttackFacts({rogue:1,blackguard:4},cls).dice,2);
 // Assassin 2: text +2d6, table +1d6; the text is primary (PHB errata, ENTRY-004).
 const a=sneakAttackFacts({assassin:2},cls);
 assert.deepEqual([a.dice,a.alternativeDice,a.secondaryDice],[2,2,1]);
 const at=evaluatePrerequisite({op:'sneakAttack',minimumDice:2},{sneakAttack:a});
 assert.equal(at.status,'met');
 assert.match(at.reason,/a class table gives \+1d6; its text takes precedence/);
 assert.deepEqual([sneakAttackFacts({assassin:10},cls).dice,sneakAttackFacts({assassin:10},cls).secondaryDice],[6,5]);
 assert.equal(sneakAttackFacts({assassin:1},cls).dice,1);
 // An unresolved second reading still asks the DM.
 assert.equal(evaluatePrerequisite({op:'sneakAttack',minimumDice:2},{sneakAttack:{dice:1,alternativeDice:2,unknown:[]}}).status,'review');
 assert.equal(evaluatePrerequisite({op:'sneakAttack',minimumDice:2},{sneakAttack:{dice:1,alternativeDice:1,unknown:[]}}).status,'unmet');
 assert.equal(evaluatePrerequisite({op:'sneakAttack',minimumDice:2},{sneakAttack:{dice:1,alternativeDice:1,unknown:['Spellthief']}}).status,'review');
});

test('hierophant: Knowledge (religion) 15, any metamagic feat, 7th-level divine spells',()=>{
 const cleric=over=>character({classes:[['cleric',13]],abilities:{wis:18},ranks:{'knowledge-religion':16},feats:[feat('extend-spell','Extend Spell')],...over});
 assert.equal(R.classEntryReport(cleric(),'hierophant').status,'met');
 assert.deepEqual(labels(R.classEntryReport(cleric({feats:[feat('dodge','Dodge')]}),'hierophant')),['Any metamagic feat']);
 assert.equal(R.classEntryReport(cleric({feats:[{id:'complete-divine-feat-divine-metamagic',name:'Divine Metamagic',choice:''}]}),'hierophant').status,'review','a supplement metamagic feat is a DM decision');
 assert.deepEqual(labels(R.classEntryReport(cleric({classes:[['cleric',12]]}),'hierophant')),['Able to cast 7th-level divine spells']);
});

test('shadowdancer: enough Perform ranks still need the DM, because the sheet has no Perform category',()=>{
 const feats=[feat('combat-reflexes','Combat Reflexes'),feat('dodge','Dodge'),feat('mobility','Mobility')];
 const rogue=over=>character({classes:[['rogue',8]],ranks:{'move-silently':8,hide:10,perform:5},feats,...over});
 const report=R.classEntryReport(rogue(),'shadowdancer');
 assert.equal(report.status,'review');
 assert.equal(status(report,'Perform (dance) 5 ranks'),'review');
 assert.deepEqual(report.trace.children.filter(c=>c.status!=='met').map(c=>c.op),['skillCategory']);
 const low=R.classEntryReport(rogue({ranks:{'move-silently':8,hide:10,perform:4}}),'shadowdancer');
 assert.equal(low.status,'unmet');
 assert.deepEqual(labels(low),['Perform (dance) 5 ranks']);
 assert.deepEqual(labels(R.classEntryReport(rogue({feats:feats.slice(0,2)}),'shadowdancer')),['Perform (dance) 5 ranks — needs review','Mobility']);
});

test('thaumaturgist: Spell Focus (conjuration) and lesser planar ally',()=>{
 const sf=feat('spell-focus','Spell Focus','Conjuration');
 const cleric=over=>character({classes:[['cleric',7]],abilities:{wis:14},feats:[sf],...over});
 assert.equal(R.classEntryReport(cleric(),'thaumaturgist').status,'met','a cleric may prepare any cleric spell (PHB 32)');
 assert.deepEqual(labels(R.classEntryReport(cleric({classes:[['cleric',6]]}),'thaumaturgist')),['Able to cast lesser planar ally']);
 assert.deepEqual(labels(R.classEntryReport(cleric({feats:[feat('spell-focus','Spell Focus','Evocation')]}),'thaumaturgist')),['Spell Focus (conjuration)']);
 // A wizard has no lesser planar ally on the wizard list.
 const wizard=character({classes:[['wizard',9]],abilities:{int:18},feats:[sf]});
 assert.deepEqual(labels(R.classEntryReport(wizard,'thaumaturgist')),['Able to cast lesser planar ally']);
});

test('arcane trickster: nonlawful, skills, mage hand, 3rd-level arcane spells and sneak attack +2d6',()=>{
 const ranks={'decipher-script':7,'disable-device':7,'escape-artist':7,'knowledge-arcana':4};
 const mageHand={id:'spell-mage-hand',classId:'wizard',level:0,prepared:0,spent:0};
 const build=over=>character({classes:[['rogue',3],['wizard',5]],alignment:'Chaotic neutral',abilities:{int:16},ranks,spells:[mageHand],...over});
 const met=R.classEntryReport(build(),'arcane-trickster');
 assert.equal(met.status,'met',JSON.stringify(labels(met)));
 assert.deepEqual(labels(R.classEntryReport(build({alignment:'Lawful neutral'}),'arcane-trickster')),['Alignment: Any nonlawful']);
 // A wizard without mage hand on the list: the starting spellbook has every cantrip except prohibited schools.
 assert.equal(status(R.classEntryReport(build({spells:[]}),'arcane-trickster'),'Able to cast mage hand'),'review');
 // A sorcerer must know it.
 const sorc=over=>build({classes:[['rogue',3],['sorcerer',6]],abilities:{cha:16},spells:[],...over});
 assert.equal(status(R.classEntryReport(sorc(),'arcane-trickster'),'Able to cast mage hand'),'unmet');
 assert.equal(status(R.classEntryReport(sorc({spells:[{...mageHand,classId:'sorcerer'}]}),'arcane-trickster'),'Able to cast mage hand'),'met');
 // Rogue 2 gives only +1d6.
 assert.deepEqual(labels(R.classEntryReport(build({classes:[['rogue',2],['wizard',5]]}),'arcane-trickster')),['Sneak attack +2d6']);
 assert.deepEqual(labels(R.classEntryReport(build({classes:[['rogue',3],['wizard',4]]}),'arcane-trickster')),['Able to cast 3rd-level arcane spells']);
});

test('dragon disciple: checkable parts are checked, race, language and the dragon variety need the DM',()=>{
 const sorcerer=over=>character({classes:[['sorcerer',8]],abilities:{cha:16},ranks:{'knowledge-arcana':8},...over});
 const report=R.classEntryReport(sorcerer(),'dragon-disciple');
 assert.equal(report.status,'review');
 assert.deepEqual(report.trace.children.filter(c=>c.status!=='met').map(c=>c.op),['special','special','special']);
 assert.equal(status(report,'Able to cast arcane spells without preparation'),'met');
 const wizard=R.classEntryReport(character({classes:[['wizard',8]],abilities:{int:16},ranks:{'knowledge-arcana':8}}),'dragon-disciple');
 assert.equal(wizard.status,'unmet');
 assert.equal(status(wizard,'Able to cast arcane spells without preparation'),'unmet');
 assert.equal(status(R.classEntryReport(character({classes:[['rogue',2],['assassin',1]],abilities:{int:14},ranks:{'knowledge-arcana':5}}),'dragon-disciple'),'Able to cast arcane spells without preparation'),'met','an assassin casts spells just as a bard does (DMG 181)');
 assert.equal(status(R.classEntryReport(sorcerer({ranks:{'knowledge-arcana':7}}),'dragon-disciple'),'Knowledge (arcana) 8 ranks'),'unmet');
});

test('checking entry never changes the character',()=>{
 const ch=character({classes:[['rogue',3],['wizard',5]],spells:[{id:'spell-mage-hand',classId:'wizard',level:0}]}),before=structuredClone(ch);
 for(const id of IDS)R.classEntryReport(ch,id);
 assert.deepEqual(ch,before);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);

test('level-up shows the arcane trickster checks and the shadowdancer Perform review',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch=character({classes:[['rogue',8]],alignment:'Chaotic neutral',ranks:{'decipher-script':7,'disable-device':7,'escape-artist':7,'move-silently':8,hide:10,perform:5},feats:[feat('combat-reflexes','Combat Reflexes'),feat('dodge','Dodge'),feat('mobility','Mobility')]});
 const initial={version:1,characters:[{...ch,id:'trickster-fixture',hp:30}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='arcane-trickster')),'class select');
 const choose=id=>{Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,id);select.dispatchEvent(new w.Event('change',{bubbles:true}));};
 choose('arcane-trickster');
 let report=await until(()=>w.document.querySelector('.class-entry-inspector'),'entry report');
 assert.match(report.textContent,/MetAlignment: Any nonlawful/);
 assert.match(report.textContent,/MissingAble to cast mage hand/);
 assert.match(report.textContent,/MetSneak attack \+2d6/);
 assert.match(report.textContent,/Player’s Handbook, p\. 249 · Mage Hand · Level/);
 assert.equal(button(w.document,'Continue').disabled,true);
 choose('shadowdancer');
 await until(()=>/Perform \(dance\)/.test(w.document.querySelector('.class-entry-inspector')?.textContent||''),'shadowdancer report');
 report=w.document.querySelector('.class-entry-inspector');
 assert.match(report.textContent,/ReviewPerform \(dance\) 5 ranks/);
 assert.match(report.textContent,/does not record whether they are in dance/);
 assert.equal(button(w.document,'Continue').disabled,true);
 w.document.querySelector('[aria-label="My DM allows this class"]').click();
 await until(()=>!button(w.document,'Continue').disabled,'override enables continue');
 assert.deepEqual(JSON.parse(w.localStorage.getItem('arcanum35-v1')),initial,'viewing does not change the save');
});

// DMG prestige class entry checks that count spells by school and feats or
// skills by choice: archmage (DMG p. 178) and loremaster (DMG p. 191).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
import {evaluatePrerequisite,validateRequirement,unmetRequirements} from '../src/engine/prerequisites.js';
import {spellIndex,spellSchoolOf,parseSchools,spellKey,buildSpellKnowledge} from '../src/engine/spell-knowledge.js';

const IDS=['archmage','loremaster'];
const json=async path=>JSON.parse(await readFile(new URL('../public/'+path,import.meta.url)));
const compendium=await json('compendium.json'),bookOptions=await json('book-options.json');
const CATALOG=[...compendium,...bookOptions];
const feat=(slug,name,choice='')=>({id:'player-s-handbook-feat-'+slug,name,choice,bonusFrom:'general'});
const spell=(id,classId,level)=>({id,classId,level,prepared:0,spent:0});
const labels=report=>unmetRequirements(report.trace);
const child=(report,op)=>report.trace.children.find(c=>c.op===op);
function character({classes,alignment='True neutral',raceId='human',ranks={},feats=[],spells=[],abilities={},...rest}){
 const levels=classes.flatMap(([classId,n])=>Array.from({length:n},()=>({classId,hpRoll:4,intAtLevel:18,skills:{}})));
 for(const [skill,total] of Object.entries(ranks)){let left=total;for(let i=0;i<levels.length&&left>0;i++){const add=Math.min(left,i===0?4:1);levels[i].skills[skill]=add;left-=add;}}
 return {...R.defaultCharacter(),name:'Entry candidate',alignment,raceId,baseAbilities:{str:10,dex:14,con:12,int:14,wis:10,cha:10,...abilities},levels,feats,spells,...rest};
}

test('the two records are valid, quoted and agree with the bundled SRD',()=>{
 assert.deepEqual(validateClassEntryRequirements(classEntryRequirements),[]);
 const squash=s=>s.replace(/(\d(?:st|nd|rd|th))- /g,'$1-').replace(/- /g,'').replace(/\s+/g,' ').replace(/ \./g,'.').trim();
 for(const id of IDS){
  const record=classEntryRequirements.records.find(r=>r.classId===id);
  assert.ok(record,id);
  assert.equal(record.verification.errata,'CHECKED');
  const meta=compendium.find(e=>e.id===record.classReferenceId).meta,quote=squash(record.sources[0].quote);
  for(const k of ['Race','Alignment','Skills','Feats','Spells','Spellcasting','Languages'])if(meta[k])assert.ok(quote.toLowerCase().includes(squash(k+': '+meta[k]).toLowerCase()),id+' '+k);
 }
 // Every DMG prestige class in the SRD catalog has a record now.
 const dmg=compendium.filter(e=>e.kind==='class'&&/^class-/.test(e.id)&&R.getClass(e.id.slice(6))?.referenceId===e.id&&!R.getClass(e.id.slice(6)).core&&!['adept','aristocrat','commoner','expert','warrior'].includes(e.id.slice(6)));
 assert.equal(dmg.length,15);
 for(const e of dmg)assert.ok(classEntryRequirements.records.some(r=>r.classReferenceId===e.id),e.id);
});

test('new requirement operations are validated and never pass without facts',()=>{
 const good=[
  {op:'skillCount',name:'Knowledge (any two)',skills:['knowledge-arcana','knowledge-local'],minimum:10,count:2},
  {op:'featChoices',name:'Spell Focus in two schools',feat:'Spell Focus',ids:['feat-spell-focus'],choices:['Evocation','Illusion'],minimum:2},
  {op:'spellSchools',name:'x',minimumLevel:5,minimumSchools:5},
  {op:'schoolSpells',name:'x',school:'divination',minimum:7,highLevel:3},
  {op:'featType',name:'x',type:['metamagic','item-creation'],minimum:3},
  {op:'feat',name:'Skill Focus',ids:['feat-skill-focus'],choices:['knowledge-arcana'],choiceLabel:'any Knowledge skill',reviewChoices:['knowledge-psionics']}];
 for(const node of good)assert.deepEqual(validateRequirement(node),[],node.op);
 const bad=[
  {op:'skillCount',name:'x',skills:[],minimum:10,count:1},
  {op:'skillCount',name:'x',skills:['a','a'],minimum:10,count:1},
  {op:'skillCount',name:'x',skills:['a'],minimum:10,count:2},
  {op:'featChoices',name:'x',feat:'Spell Focus',ids:['a'],choices:['Evocation'],minimum:2},
  {op:'spellSchools',name:'x',minimumLevel:10,minimumSchools:5},
  {op:'spellSchools',name:'x',minimumLevel:5,minimumSchools:9},
  {op:'schoolSpells',name:'x',school:'universal',minimum:7},
  {op:'featType',name:'x',type:['metamagic','metamagic'],minimum:1},
  {op:'featType',name:'x',type:[],minimum:1},
  {op:'feat',name:'x',ids:['a'],choices:['b']},
  {op:'feat',name:'x',ids:['a'],choice:'b',choices:['b'],choiceLabel:'b'}];
 for(const node of bad)assert.ok(validateRequirement(node).length,JSON.stringify(node));
 for(const node of good.slice(0,5))assert.equal(evaluatePrerequisite(node,{}).status,'review',node.op);
});

test('spell schools: SRD and agreeing PHB entries are verified, universal is no school',()=>{
 assert.deepEqual(parseSchools('Conjuration (Creation) [Acid]'),['conjuration']);
 assert.deepEqual(parseSchools('Universal'),[]);
 assert.deepEqual(parseSchools('Conjuration/Necromancy'),['conjuration','necromancy']);
 assert.deepEqual(parseSchools('Transmutation/ Evocation'),['transmutation','evocation']);
 assert.equal(parseSchools(''),null);
 assert.equal(parseSchools('Psionic'),null);
 assert.equal(spellKey('Melf’s Acid Arrow'),'acid arrow');
 assert.equal(spellKey('Mordenkainen’s Disjunction'),spellKey('Mage’s Disjunction'));
 assert.equal(spellKey('Nature’s Favor'),'nature\'s favor','only the PHB wizard names are dropped');
 const index=spellIndex(CATALOG);
 assert.equal(index.srd.length,605);
 assert.equal(index.srdByKey.size,605,'one key per SRD spell');
 // The PHB extraction agrees with the SRD school for every core spell it can match.
 const phb=bookOptions.filter(e=>e.kind==='spell'&&e.bookId==='player-s-handbook');
 assert.deepEqual(phb.filter(e=>!spellSchoolOf(e,index).verified).map(e=>e.name),['Leomund’s Trap']);
 for(const e of index.srd)assert.ok(Array.isArray(spellSchoolOf(e,index).schools),e.name);
 // Supplement and custom spells are not verified.
 const spc=bookOptions.find(e=>e.id==='spell-compendium-spell-appraising-touch');
 assert.deepEqual(spellSchoolOf(spc,index),{schools:['divination'],verified:false});
 assert.equal(spellSchoolOf({...index.byId.get('spell-identify'),custom:true},index).verified,false);
 assert.equal(buildSpellKnowledge({catalog:[]}),null,'no catalog, no facts');
});

// Wizard 13 with Int 18 can cast 7th-level spells.
const ARCHMAGE_FEATS=[feat('skill-focus','Skill Focus','spellcraft'),feat('spell-focus','Spell Focus','Evocation'),feat('spell-focus','Spell Focus','Necromancy')];
const FIVE=[spell('player-s-handbook-spell-cone-of-cold','wizard',5),spell('spell-teleport','wizard',5),spell('spell-dominate-person','wizard',5),spell('spell-magic-jar','wizard',5),spell('spell-passwall','wizard',5)];
const wizard13=over=>character({classes:[['wizard',13]],abilities:{int:18},ranks:{'knowledge-arcana':16,spellcraft:16},feats:ARCHMAGE_FEATS,spells:FIVE,...over});

test('archmage: skills, Skill Focus (Spellcraft), Spell Focus in two schools, 7th-level arcane spells, five schools',()=>{
 const report=R.classEntryReport(wizard13(),'archmage',[],CATALOG);
 assert.equal(report.status,'met',JSON.stringify(labels(report)));
 assert.match(child(report,'spellSchools').reason,/conjuration, enchantment, evocation, necromancy, transmutation/);
 // Without the catalog the schools cannot be checked.
 assert.deepEqual(labels(R.classEntryReport(wizard13(),'archmage')),['Knowledge of 5th-level or higher spells from at least five schools — needs review']);
 // Permanency is universal, not a school (PHB p. 172).
 const four=[...FIVE.slice(0,4),spell('spell-permanency','wizard',5)];
 assert.deepEqual(labels(R.classEntryReport(wizard13({spells:four}),'archmage',[],CATALOG)),['Knowledge of 5th-level or higher spells from at least five schools']);
 // A 4th-level spell does not count.
 assert.equal(child(R.classEntryReport(wizard13({spells:[...FIVE.slice(0,4),spell('spell-stoneskin','wizard',4)]}),'archmage',[],CATALOG),'spellSchools').status,'unmet');
 // A Spell Compendium abjuration can close the gap, but its school is not reviewed.
 const spc=[...FIVE.slice(0,4),spell('spell-compendium-spell-anticold-sphere','wizard',5)];
 assert.equal(child(R.classEntryReport(wizard13({spells:spc}),'archmage',[],CATALOG),'spellSchools').status,'review');
 // Feats.
 assert.deepEqual(labels(R.classEntryReport(wizard13({feats:[ARCHMAGE_FEATS[0],ARCHMAGE_FEATS[1],feat('spell-focus','Spell Focus','Evocation')]}),'archmage',[],CATALOG)),['Spell Focus in two schools of magic']);
 assert.deepEqual(labels(R.classEntryReport(wizard13({feats:[feat('skill-focus','Skill Focus','knowledge-arcana'),...ARCHMAGE_FEATS.slice(1)]}),'archmage',[],CATALOG)),['Skill Focus (Spellcraft)']);
 assert.equal(child(R.classEntryReport(wizard13({feats:[...ARCHMAGE_FEATS.slice(0,2),{id:'custom-sf',name:'Spell Focus',choice:'Illusion'}]}),'archmage',[],CATALOG),'featChoices').status,'review','a custom Spell Focus is a DM decision');
 // Casting level and skills.
 assert.deepEqual(labels(R.classEntryReport(wizard13({classes:[['wizard',12]],ranks:{'knowledge-arcana':15,spellcraft:15}}),'archmage',[],CATALOG)),['Able to cast 7th-level arcane spells']);
 assert.deepEqual(labels(R.classEntryReport(wizard13({ranks:{'knowledge-arcana':14,spellcraft:16}}),'archmage',[],CATALOG)),['Knowledge (arcana) 15 ranks']);
});

test('without a ruling, a whole class list is a DM decision, not recorded knowledge',()=>{
 const node={op:'spellSchools',name:'five schools',minimumLevel:5,minimumSchools:5};
 const facts=(spells,wholeList=[])=>({spellKnowledge:{spells,wholeList,domainsUnknown:[]}});
 const s=(name,school,level=5,verified=true)=>({key:name,name,level,schools:school?[school]:null,verified,via:'recorded',castable:true});
 assert.equal(evaluatePrerequisite(node,facts([s('a','evocation'),s('b','illusion')])).status,'unmet');
 assert.equal(evaluatePrerequisite(node,facts([s('a','evocation'),s('b','illusion')],[{classId:'cleric',name:'Cleric',highestLevel:5}])).status,'review');
 assert.equal(evaluatePrerequisite(node,facts([s('a','evocation'),s('b','illusion')],[{classId:'cleric',name:'Cleric',highestLevel:4}])).status,'unmet','the list must reach the spell level');
 // An unknown spell could add one school at most.
 assert.equal(evaluatePrerequisite(node,facts([s('a','evocation'),s('b','illusion'),s('c','abjuration'),s('d','divination'),s('e',null)])).status,'review');
 assert.equal(evaluatePrerequisite(node,facts([s('a','evocation'),s('b','illusion'),s('c','abjuration'),s('e',null)])).status,'unmet');
});

test('archmage ruling (ENTRY-008): a cleric or druid class list counts as knowledge',()=>{
 const record=classEntryRequirements.records.find(r=>r.classId==='archmage');
 const node=record.requirements.children.find(c=>c.op==='spellSchools');
 assert.deepEqual(node.classListKnowledge.classes,['cleric','druid']);
 assert.equal(node.classListKnowledge.basis,'campaign-ruling');
 assert.equal(classEntryRequirements.records.find(r=>r.classId==='loremaster').requirements.children.some(c=>c.classListKnowledge),false,'the ruling is archmage only');
 const facts=(spells,wholeList=[])=>({spellKnowledge:{spells,wholeList,domainsUnknown:[]}});
 const s=(name,school,via='recorded',classId='wizard',level=5)=>({key:name,name,classId,level,schools:[school],verified:true,via,castable:true});
 const two=[s('a','evocation'),s('b','illusion')],list=['abjuration','conjuration','divination'].map(x=>s('c-'+x,x,'class-list','cleric'));
 const met=evaluatePrerequisite(node,facts([...two,...list],[{classId:'cleric',name:'Cleric',highestLevel:5}]));
 assert.equal(met.status,'met');
 assert.match(met.reason,/Includes the cleric class list by DM ruling \(ENTRY-008\)/);
 // Only the named classes, only up to the levels they can cast, never domain spells.
 assert.equal(evaluatePrerequisite(node,facts([...two,...list.map(x=>({...x,classId:'paladin'}))])).status,'unmet');
 assert.equal(evaluatePrerequisite(node,facts([...two,...list.map(x=>({...x,level:4}))])).status,'unmet');
 assert.equal(evaluatePrerequisite(node,facts([...two,...list.map(x=>({...x,via:'domain'}))])).status,'unmet');
 // The same node without the ruling keeps the DM review.
 const {classListKnowledge,...plain}=node;
 assert.equal(evaluatePrerequisite(plain,facts([...two,...list],[{classId:'cleric',name:'Cleric',highestLevel:5}])).status,'review');
 // Invalid rulings are rejected.
 assert.deepEqual(validateRequirement(node),[]);
 assert.ok(validateRequirement({...node,classListKnowledge:{...node.classListKnowledge,basis:'book'}}).length);
 assert.ok(validateRequirement({...node,classListKnowledge:{...node.classListKnowledge,extra:1}}).length);
});

test('archmage with cleric levels: the cleric list closes the five schools at level-up',()=>{
 // Wizard 13 with four schools recorded, plus cleric 9 (5th-level cleric spells).
 const ch=wizard13({classes:[['wizard',13],['cleric',9]],abilities:{int:18,wis:16},spells:FIVE.slice(0,4)});
 const report=R.classEntryReport(ch,'archmage',[],CATALOG);
 assert.equal(child(report,'spellSchools').status,'met',child(report,'spellSchools').reason);
 assert.match(child(report,'spellSchools').reason,/DM ruling/);
 // Without cleric levels the same four schools stay unmet.
 assert.equal(child(R.classEntryReport(wizard13({spells:FIVE.slice(0,4)}),'archmage',[],CATALOG),'spellSchools').status,'unmet');
});

const DIVINATIONS=[['spell-read-magic',0],['spell-detect-magic',0],['spell-comprehend-languages',1],['spell-detect-secret-doors',1],['player-s-handbook-spell-identify',1],['spell-see-invisibility',2],['spell-arcane-sight',3]].map(([id,l])=>spell(id,'wizard',l));
const LORE_FEATS=[feat('scribe-scroll','Scribe Scroll'),feat('brew-potion','Brew Potion'),feat('craft-wondrous-item','Craft Wondrous Item'),feat('skill-focus','Skill Focus','knowledge-history')];
const lore=over=>character({classes:[['wizard',7]],abilities:{int:16},ranks:{'knowledge-arcana':10,'knowledge-history':10},feats:LORE_FEATS,spells:DIVINATIONS,...over});
const loreReport=(ch,catalog=CATALOG)=>R.classEntryReport(ch,'loremaster',[],catalog);

test('loremaster: two Knowledge skills, three metamagic or item creation feats, Skill Focus (Knowledge), seven divination spells',()=>{
 const report=loreReport(lore());
 assert.equal(report.status,'met',JSON.stringify(labels(report)));
 assert.match(child(report,'schoolSpells').reason,/: 7\. Highest: 3\./);
 // Without arcane sight there is no 3rd-level divination spell.
 assert.deepEqual(labels(loreReport(lore({spells:DIVINATIONS.slice(0,6)}))),['Able to cast seven different divination spells, one of 3rd level or higher']);
 // A recorded spell the class cannot cast yet does not count (wizard 4 casts 2nd-level spells).
 assert.equal(child(loreReport(lore({classes:[['wizard',4]]})),'schoolSpells').status,'unmet');
 // A wizard's unrecorded cantrips (detect poison) may count, but prohibited schools are not recorded.
 const six=DIVINATIONS.filter(s=>s.id!=='spell-detect-magic');
 assert.equal(child(loreReport(lore({spells:six})),'schoolSpells').status,'review');
 // The same spell for two classes counts once.
 const twice=[...DIVINATIONS.slice(1),spell('spell-detect-magic','sorcerer',0)];
 assert.equal(child(loreReport(lore({classes:[['wizard',6],['sorcerer',1]],spells:twice})),'schoolSpells').actual,6);
 // Without the catalog: review.
 assert.equal(child(loreReport(lore(),null),'schoolSpells').status,'review');
});

test('loremaster: skills, feat types and Skill Focus choices',()=>{
 assert.deepEqual(labels(loreReport(lore({ranks:{'knowledge-arcana':10,'knowledge-history':9}}))),['Knowledge (any two) 10 ranks in each']);
 assert.equal(child(loreReport(lore({ranks:{'knowledge-arcana':10,'knowledge-psionics':10}})),'skillCount').status,'review','Knowledge (psionics) is a supplement skill');
 assert.deepEqual(labels(loreReport(lore({feats:[...LORE_FEATS.slice(0,2),feat('empower-spell','Empower Spell'),LORE_FEATS[3]]}))),[],'metamagic and item creation feats count together');
 assert.deepEqual(labels(loreReport(lore({feats:[...LORE_FEATS.slice(0,2),feat('dodge','Dodge'),LORE_FEATS[3]]}))),['Any three metamagic or item creation feats']);
 assert.equal(child(loreReport(lore({feats:[...LORE_FEATS.slice(0,2),{id:'complete-arcane-feat-twin-spell',name:'Twin Spell'},LORE_FEATS[3]]})),'featType').status,'review');
 const skillFocus=choice=>loreReport(lore({feats:[...LORE_FEATS.slice(0,3),feat('skill-focus','Skill Focus',choice)]})).trace.children.find(c=>c.op==='feat');
 assert.equal(skillFocus('knowledge-the-planes').status,'met');
 assert.equal(skillFocus('knowledge-psionics').status,'review');
 assert.equal(skillFocus('spellcraft').status,'unmet');
 assert.equal(skillFocus('spellcraft').label,'Skill Focus (any individual Knowledge skill)');
});

test('loremaster: clerics and druids cast from their whole list, clerics also from their domains',()=>{
 const ranks={'knowledge-religion':10,'knowledge-history':10};
 const cleric=over=>character({classes:[['cleric',7]],abilities:{wis:16},ranks,feats:LORE_FEATS,clericDomains:['war','strength'],...over});
 assert.equal(loreReport(cleric()).status,'met',JSON.stringify(labels(loreReport(cleric()))));
 const druid=character({classes:[['druid',7]],abilities:{wis:16},ranks,feats:LORE_FEATS});
 assert.equal(child(loreReport(druid),'schoolSpells').status,'met');
 // Cleric 4 casts 2nd-level spells: no 3rd-level divination spell on the list.
 assert.equal(child(loreReport(cleric({classes:[['cleric',4]]})),'schoolSpells').status,'unmet');
 // Without recorded domains a domain spell could be the missing one.
 assert.equal(child(loreReport(cleric({classes:[['cleric',4]],clericDomains:undefined})),'schoolSpells').status,'review');
 // Knowledge domain at cleric 5: clairaudience/clairvoyance (Knowledge 3) is a domain spell.
 const knowledge=buildSpellKnowledge({casting:[{classId:'cleric',name:'Cleric',highestLevel:3}],catalog:CATALOG,domainClass:'cleric',domains:['knowledge']});
 assert.ok(knowledge.spells.some(s=>s.via==='domain'&&s.name==='Clairaudience/Clairvoyance'&&s.level===3));
 assert.ok(!knowledge.spells.some(s=>s.via==='domain'&&s.level>3));
});

test('checking entry never changes the character',()=>{
 const ch=wizard13(),before=structuredClone(ch);
 for(const id of IDS)R.classEntryReport(ch,id,[],CATALOG);
 assert.deepEqual(ch,before);
});

const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<200;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label);

test('level-up checks archmage spell schools with the loaded catalog',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const ch=wizard13({spells:[...FIVE.slice(0,4),spell('spell-permanency','wizard',5)]});
 const initial={version:1,characters:[{...ch,id:'archmage-fixture',hp:40}],custom:[],rolls:[],favorites:[]};w.localStorage.setItem('arcanum35-v1',JSON.stringify(initial));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');button(w.document,'Open character sheet').click();
 await until(()=>button(w.document,'Level up'),'level up button');button(w.document,'Level up').click();
 const select=await until(()=>[...w.document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='archmage')),'class select');
 const choose=id=>{Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(select,id);select.dispatchEvent(new w.Event('change',{bubbles:true}));};
 choose('archmage');
 await until(()=>/Missing\s*Knowledge of 5th-level/.test(w.document.querySelector('.class-entry-inspector')?.textContent||''),'archmage report with catalog');
 const report=w.document.querySelector('.class-entry-inspector');
 assert.match(report.textContent,/MetSpell Focus in two schools of magic/);
 assert.match(report.textContent,/MetAble to cast 7th-level arcane spells/);
 assert.match(report.textContent,/conjuration, enchantment, evocation, necromancy\./);
 assert.match(report.textContent,/Player’s Handbook, p\. 172/);
 assert.equal(button(w.document,'Continue').disabled,true);
 assert.deepEqual(JSON.parse(w.localStorage.getItem('arcanum35-v1')),initial,'viewing does not change the save');
});

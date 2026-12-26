import {classifySkillHistory,skillTimingIssues,unverifiedSkillLevels,skillRankHistoryGap,recordDMHistoryConfirmation} from './engine/skill-history.js';
import {skillPointIntelligence as permanentSkillInt,skillLevelLedger,auditSkillAdvancement,validateSkillPurchase} from './engine/skill-advancement.js';
import {createSkillEvaluation,evaluateSkill} from './engine/skills.js';
import {evaluateCombatOptions,combatWeaponEffects,combatOptionImportErrors} from './engine/combat-options.js';
import {evaluateNaturalAttacks,naturalStrengthDamage,naturalAttackImportErrors} from './engine/natural-attacks.js';
import {evaluateConditions,conditionWeaponEffects,addedConditions} from './engine/conditions.js';
import {evaluateClassResources,resourceUseImportErrors} from './engine/class-resources.js';
import {evaluateNegativeLevels,negativeLevelImportErrors} from './engine/negative-levels.js';
import {domainSlotImportErrors} from './engine/domain-spells.js';
import {metamagicImportErrors} from './engine/metamagic.js';
import {specialistSlotImportErrors} from './engine/specialist-slots.js';
import {spontaneousEnergyImportErrors} from './engine/spontaneous-casting.js';
import {spellProhibitedSchools,prohibitedSchoolImportErrors} from './engine/prohibited-schools.js';
import spellClassAbbreviations from './rules-data/spell-class-abbreviations.json' with {type:'json'};
const spellLevelCorrections=new Map(spellClassAbbreviations.levelCorrections.map(c=>[c.entryId,c]));
import {spellTouchAttackEvaluation} from './engine/spell-touch-attacks.js';
import {evaluateEncumbrance,effectiveArmorCategory,reducedSpeed,runMultiplier,speedExemptRace,ENCUMBRANCE_MODES} from './engine/encumbrance.js';
import {createInitiativeEvaluation,evaluateInitiative,IMPROVED_INITIATIVE} from './engine/initiative.js';
import {modifierInputErrors} from './engine/modifier-input.js';
import {evaluateAbilities,abilityLossErrors} from './engine/abilities.js';
import {collectAttackModifiers,evaluateAttack} from './engine/attacks.js';
import {immunityCandidates} from './engine/save-rolls.js';
import {collectSaveModifiers,evaluateSavingThrows} from './engine/saving-throws.js';
import {calculateArmorClass} from './engine/armor-class.js';
import srdClasses from './srd-classes.json' with { type: 'json' };
import equipment from './equipment.json' with { type: 'json' };
import importedBookClasses from './book-classes.json' with { type: 'json' };
import {applySpellcastingAdvancement} from './engine/spellcasting-advancement.js';
import {applyClassErrata} from './engine/class-errata.js';
// Reviewed spellcasting advancement levels of supplement prestige classes
// (DATA-008), then official errata (src/rules-data/class-errata.json).
const bookClasses=applyClassErrata(applySpellcastingAdvancement(importedBookClasses)).classes;
import spellLists from './book-spell-lists.json' with { type: 'json' };
import psionicClasses from './psionic-classes.json' with { type: 'json' };
import additionalRaces from './book-races.json' with { type: 'json' };
import hiddenSourcebooks from './rules-data/hidden-sourcebooks.json' with { type: 'json' };
import {RACE_OPTIONS, WARLOCK_KNOWN, WARLOCK_BLAST, ADEPT_KNOWN, PP_TABLES, swashbucklerLevel} from './book-mechanics.js';
import {evaluateFeatRule,ruleForFeat} from './engine/feat-rules.js';
import {featFacts,grantedFeats,hasGrantedFeat} from './engine/feat-facts.js';
import {unmetRequirements} from './engine/prerequisites.js';
import {bookClassSkillRecord} from './engine/book-class-skills.js';
import {evaluateClassEntry,needsEntryCheck} from './engine/class-entry.js';
import {featTypeFacts,sneakAttackFacts,spontaneousArcaneClass,spellAccessFor} from './engine/prestige-entry-facts.js';
import {buildSpellKnowledge} from './engine/spell-knowledge.js';
import {spellcastingFact} from './engine/spellcasting.js';
import {martialWeaponFact} from './engine/weapon-proficiency.js';
import {experienceStatus,multiclassXpPenalty,penaltyClassKind,experienceImportErrors,isTracked} from './engine/experience.js';
import {clericDomainRules,domainClassSkillGrants,clericDomainIssues,clericDomainImportErrors,domainSkillIds,domainRecord,domainGrantsApply} from './engine/cleric-domains.js';

export const ABILITIES = ['str','dex','con','int','wis','cha'];
export const ABILITY_NAMES = {str:'Strength',dex:'Dexterity',con:'Constitution',int:'Intelligence',wis:'Wisdom',cha:'Charisma'};
export const CORE_CLASSES = ['barbarian','bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','wizard'];
export const ALIGNMENTS = ['Lawful good','Neutral good','Chaotic good','Lawful neutral','True neutral','Chaotic neutral','Lawful evil','Neutral evil','Chaotic evil'];
const CORE_RACES = [
  {id:'human',name:'Human',size:'Medium',speed:30,adjust:{},summary:'An extra feat at 1st level and an extra skill point each level.',ref:'race-humans'},
  {id:'dwarf',name:'Dwarf',size:'Medium',speed:20,adjust:{con:2,cha:-2},summary:'Darkvision 60 ft.; steady movement in armor; stonecunning.',ref:'race-dwarves'},
  {id:'elf',name:'Elf',size:'Medium',speed:30,adjust:{dex:2,con:-2},summary:'Low-light vision; +2 Listen, Search, and Spot; immunity to sleep.',ref:'race-elves'},
  {id:'gnome',name:'Gnome',size:'Small',speed:20,adjust:{con:2,str:-2},summary:'Low-light vision; +2 Listen; small size and spell-like abilities.',ref:'race-gnomes'},
  {id:'half-elf',name:'Half-Elf',size:'Medium',speed:30,adjust:{},summary:'Low-light vision; +2 Diplomacy and Gather Information; keen senses.',ref:'race-half-elves'},
  {id:'half-orc',name:'Half-Orc',size:'Medium',speed:30,adjust:{str:2,int:-2,cha:-2},summary:'Darkvision 60 ft.; powerful Strength.',ref:'race-half-orcs'},
  {id:'halfling',name:'Halfling',size:'Small',speed:20,adjust:{dex:2,str:-2},summary:'+1 all saves; +2 Climb, Jump, Listen, and Move Silently.',ref:'race-halflings'},
];
export const RACES=[...CORE_RACES,...RACE_OPTIONS,...additionalRaces.filter(r=>![...CORE_RACES,...RACE_OPTIONS].some(known=>known.id===r.id))];
const skillRows=[
  ['Appraise','int'],['Balance','dex',false,true],['Bluff','cha'],['Climb','str',false,true],['Concentration','con'],['Craft','int'],['Decipher Script','int',true],['Diplomacy','cha'],['Disable Device','int',true],['Disguise','cha'],['Escape Artist','dex',false,true],['Forgery','int'],['Gather Information','cha'],['Handle Animal','cha',true],['Heal','wis'],['Hide','dex',false,true],['Intimidate','cha'],['Jump','str',false,true],
  ...['arcana','architecture and engineering','dungeoneering','geography','history','local','nature','nobility and royalty','religion','the planes'].map(n=>[`Knowledge (${n})`,'int',true]),
  ['Listen','wis'],['Move Silently','dex',false,true],['Open Lock','dex',true],['Perform','cha'],['Profession','wis',true],['Ride','dex'],['Search','int'],['Sense Motive','wis'],['Sleight of Hand','dex',true,true],['Spellcraft','int',true],['Spot','wis'],['Survival','wis'],['Swim','str',false,true],['Tumble','dex',true,true],['Use Magic Device','cha',true],['Use Rope','dex'],['Autohypnosis','wis',true],['Knowledge (psionics)','int',true],['Psicraft','int',true],['Use Psionic Device','cha',true],
];
export const slug = s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const SKILLS=skillRows.map(([name,ability,trained=false,armor=false])=>({id:slug(name),name,ability,trained,armor}));
export const CONDITIONS=[
  {id:'shaken',name:'Shaken',description:'−2 attacks, saving throws, skill checks, and ability checks.'},
  {id:'frightened',name:'Frightened',description:'Shaken penalties; must flee when possible. Fear penalties do not stack.'},
  {id:'panicked',name:'Panicked',description:'Shaken penalties (−2 attacks, saves, skill and ability checks); drop held items and flee; no other actions.'},
  {id:'sickened',name:'Sickened',description:'−2 attacks, weapon damage, saves, skill checks, and ability checks.'},
  {id:'fatigued',name:'Fatigued',description:'−2 Strength and Dexterity; cannot run or charge.'},
  {id:'exhausted',name:'Exhausted',description:'−6 Strength and Dexterity; half speed; cannot run or charge.'},
  {id:'entangled',name:'Entangled',description:'−4 Dexterity, −2 attacks, half speed. Casting requires Concentration DC 15 + spell level.'},
  {id:'prone',name:'Prone',description:'−4 melee attacks. Against you: −4 AC vs melee, +4 AC vs ranged. Those AC modifiers are situational.'},
  {id:'blinded',name:'Blinded',description:'−2 AC, lose Dexterity bonus to AC, half speed. Concealment and sight-based failures require adjudication.'},
  {id:'stunned',name:'Stunned',description:'−2 AC, lose Dexterity bonus to AC, drop held items, cannot act.'},
  {id:'dazed',name:'Dazed',description:'Cannot take actions. No AC penalty.'},
  {id:'nauseated',name:'Nauseated',description:'Only a single move action each turn; no attacks or spellcasting.'},
  ...addedConditions,
];
export const CASTER = {
  wizard:{ability:'int',mode:'prepared',zero:true},sorcerer:{ability:'cha',mode:'spontaneous',zero:true},
  cleric:{ability:'wis',mode:'prepared',zero:true},druid:{ability:'wis',mode:'prepared',zero:true},
  bard:{ability:'cha',mode:'spontaneous',zero:true},paladin:{ability:'wis',mode:'prepared',zero:false},ranger:{ability:'wis',mode:'prepared',zero:false},
  assassin:{ability:'int',mode:'spontaneous',zero:false},blackguard:{ability:'wis',mode:'prepared',zero:false},
  ...Object.fromEntries(Object.entries(bookClasses).filter(([k,c])=>c.caster).map(([k,c])=>[k,c.caster])),
  'sublime-chord':{ability:'cha',mode:'spontaneous',zero:false,offset:4,list:'sublime-chord',arcane:true},
};
export const uid=()=>globalThis.crypto?.randomUUID?.() || 'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
export const mod=score=>Math.floor((score-10)/2);
export const signed=n=>n>=0?'+'+n:String(n);
export const POINT_COST={8:0,9:1,10:2,11:3,12:4,13:5,14:6,15:8,16:10,17:13,18:16};
export const pointCost=a=>ABILITIES.reduce((sum,k)=>sum+(POINT_COST[a[k]]??Infinity),0);
export const allClasses=custom=>({...bookClasses,...psionicClasses,...srdClasses,...Object.fromEntries((custom||[]).filter(e=>e.kind==='class'&&e.classData).map(e=>[e.id,e.classData]))});
// Books the owner decided not to use (src/rules-data/hidden-sourcebooks.json).
// They are never offered, whatever a stored enabledBooks list says. Lookups of
// content a character already has do not go through this check.
export const HIDDEN_BOOK_IDS=new Set(hiddenSourcebooks.books.map(b=>b.bookId));
export const bookHidden=bookId=>HIDDEN_BOOK_IDS.has(bookId);
export const sourceHidden=entry=>!!entry?.bookId&&bookHidden(entry.bookId);
export const sourceAllowed=(entry,enabled)=>!entry.bookId||!bookHidden(entry.bookId)&&(!enabled||enabled.includes(entry.bookId));
// Prohibited schools of a specialist wizard that rule out this spell (PHB p. 57; RC p. 123), lower case.
export function spellProhibited(ch,entry,classId){return classId==='wizard'&&ch?.school?spellProhibitedSchools(entry?.meta?.School,ch.prohibitedSchools):[];}
export function spellLevel(entry,classId){
 // Three PHB entries carry the Level line of a neighbouring spell (DATA-006); while they still do, their cited PHB page gives the levels.
 const corrected=spellLevelCorrections.get(entry.id);if(corrected&&entry.meta?.Level===corrected.wrongLevelLine)return corrected.levels[classId];
 const explicit=entry.meta?.levels?.[classId];if(explicit!==undefined)return explicit;
 // Book entries keep the PHB abbreviations of their Level line (PHB p. 174: "Sor/Wiz 3").
 const abbreviated=entry.meta?.levels?.[spellClassAbbreviations.abbreviations[classId]];if(abbreviated!==undefined)return abbreviated;
 const c=CASTER[classId],list=c?.list||classId,name=slug(entry.name);
 if(spellLists[list]?.[name]!==undefined)return spellLists[list][name];
 if(['cleric','druid'].includes(list))return entry.meta?.levels?.[list];
 if(list==='spellthief'&&/^(abjuration|divination|enchantment|illusion)/i.test(entry.meta?.School||'')){const lv=entry.meta?.levels?.wizard;return lv>0&&lv<=4?lv:undefined;}
 if(list==='sublime-chord'){const levels=[entry.meta?.levels?.bard,entry.meta?.levels?.wizard,entry.meta?.levels?.sorcerer].filter(n=>n>=4&&n<=9);return levels.length?Math.min(...levels):undefined;}
 return undefined;
}
export function preferredOptions(entries,kind,enabled){
 const selected=new Map();
 const score=e=>e.bookId==='spell-compendium'?100:e.custom?90:e.edition==='3.5'?50:e.source==='Revised 3.5 SRD'?40:e.edition==='3.0'?10:20;
 for(const e of entries)if(e.kind===kind&&sourceAllowed(e,enabled)){const key=slug(e.name);if(!selected.has(key)||score(e)>score(selected.get(key)))selected.set(key,e);}
 return [...selected.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function classListAdditions(ch,entries,classId,enabled,custom=[]){
 const available=new Set(spellSlots(ch,classId,custom).filter(s=>s.available).map(s=>s.level));
 const existing=new Set(ch.spells.filter(s=>s.classId===classId).map(s=>slug(entries.find(e=>e.id===s.id)?.name||s.id)));
 return preferredOptions(entries,'spell',enabled).filter(e=>available.has(spellLevel(e,classId))&&!existing.has(slug(e.name))).map(e=>({id:e.id,classId,level:spellLevel(e,classId),prepared:0,spent:0}));
}
// DATA-001: a class ID that is not in the class catalog (a deleted custom
// class, or an entry a catalog change removed) is named as unknown and, by the
// owner's decision of 25 Dec 2026, contributes nothing: no base attack, base
// saves, hit points, skill points, class skills, bonus feats, class features
// or spellcasting/manifesting advancement. The saved levels, hit die rolls and
// skill records stay unchanged, so restoring the class restores every value.
// The levels still count as character levels. `validation` names them.
export function unknownClass(id){return {id:String(id),name:`Unknown class (${id})`,referenceId:null,unknown:true,hitDie:null,skillPoints:null,rows:[],classSkills:[],core:false};}
export function getClass(id,custom=[]){const classes=allClasses(custom);return Object.hasOwn(classes,id)?classes[id]:unknownClass(id);}
export function unknownClassLevels(ch,custom=[]){
 const classes=allClasses(custom),found=new Map();
 (ch.levels||[]).forEach((l,i)=>{if(!Object.hasOwn(classes,l.classId)){if(!found.has(l.classId))found.set(l.classId,[]);found.get(l.classId).push(i+1);}});
 return [...found].map(([classId,levels])=>({classId,levels}));
}
export function classRow(id,level,custom=[]){
  const c=getClass(id,custom);
  if(c.unknown)return {level,bab:0,fort:0,ref:0,will:0,special:'',slots:[],advance:false,dualAdvance:false};
  if(c.rows?.[level-1])return c.rows[level-1];
  const good=c.goodSaves||[];
  return {level,bab:Math.floor(level*(c.babRate??0.75)),fort:good.includes('fort')?2+Math.floor(level/2):Math.floor(level/3),ref:good.includes('ref')?2+Math.floor(level/2):Math.floor(level/3),will:good.includes('will')?2+Math.floor(level/2):Math.floor(level/3),special:'',slots:[],advance:!!c.castingAdvance};
}
export function classLevels(ch){return (ch.levels||[]).reduce((a,l)=>({...a,[l.classId]:(a[l.classId]||0)+1}),{});}
// Levels whose class is in the catalog. Only these add hit points and
// spellcasting or manifesting advancement (DATA-001).
export function knownClassLevels(ch,custom=[]){const classes=allClasses(custom);return (ch.levels||[]).filter(l=>Object.hasOwn(classes,l.classId));}
// Class offered first when a character gains a level: the latest class in the
// history that is still in the catalog, never an unknown class.
export function levelUpClass(ch,custom=[]){return knownClassLevels(ch,custom).at(-1)?.classId||CORE_CLASSES[0];}
export function classLabel(ch,custom=[]){return Object.entries(classLevels(ch)).map(([k,v])=>`${getClass(k,custom).name} ${v}`).join(' / ');}
export function raceOf(ch){return RACES.find(r=>r.id===ch.raceId)||RACES[0];}
export function classSkill(classId,skillId,custom=[]){
  const cls=getClass(classId,custom),sk=SKILLS.find(s=>s.id===skillId);
  if(!sk)return false;
  if(cls.classSkills)return cls.classSkills.includes(skillId);
  // Class skills added by official errata to a catalog class (class-errata.json).
  if(cls.errataClassSkills?.includes(skillId))return true;
  // Quoted list for a supplement class whose catalog entry has none (DATA-005).
  const listed=bookClassSkillRecord(classId,cls);
  if(listed)return listed.skills.includes(skillId);
  const t=(cls.classSkillsText||'').toLowerCase();
  if(sk.name.startsWith('Knowledge') && /knowledge \(all/.test(t))return true;
  return t.includes(sk.name.toLowerCase()) || (['Craft','Perform','Profession'].includes(sk.name) && t.includes(sk.name.toLowerCase()+' ('));
}
// Class skill for this character at a level of `classId`: the class list plus
// any class skills the character's recorded cleric domains add to the cleric
// list (PHB p. 31). Returns the explanation as well as the result.
export function classSkillReport(ch,classId,skillId,custom=[]){
  const base=classSkill(classId,skillId,custom);
  // Only a character with recorded domains needs the class lookup.
  const domains=classId===clericDomainRules.classId&&Array.isArray(ch?.clericDomains)&&ch.clericDomains.length?domainClassSkillGrants(ch,classId,allClasses(custom)[classId],skillId):[];
  return {classSkill:base||domains.length>0,base,domains};
}
export function classSkillFor(ch,classId,skillId,custom=[]){return classSkillReport(ch,classId,skillId,custom).classSkill;}
// Where a skill is a class skill anywhere in the build (sheet marker and
// whole-build allocation), with the class or domain that makes it one.
export function characterClassSkill(ch,skillId,custom=[]){
  const sources=[];
  for(const id of new Set((ch.levels||[]).map(l=>l.classId))){const r=classSkillReport(ch,id,skillId,custom);if(r.base)sources.push(getClass(id,custom).name);for(const d of r.domains)sources.push(getClass(id,custom).name+' · '+d.name);}
  return {classSkill:sources.length>0,sources};
}
export {clericDomainRules};
export function domainSkillNames(domain){return domainSkillIds(domain).map(id=>SKILLS.find(s=>s.id===id)?.name||id);}
export function clericDomainReport(ch,custom=[]){
  const cls=allClasses(custom).cleric,clericLevels=domainGrantsApply('cleric',cls)?classLevels(ch).cleric||0:0;
  return {domains:(Array.isArray(ch.clericDomains)?ch.clericDomains:[]).map(id=>domainRecord(id)||{domainId:id,name:id,unknown:true}),issues:clericDomainIssues(ch,clericLevels),rules:clericDomainRules};
}
export function ranksOf(ch){const ranks={};for(const l of ch.levels||[])for(const [k,v] of Object.entries(l.skills||{}))ranks[k]=(ranks[k]||0)+Number(v);return ranks;}
export function maxRank(ch,skillId,custom=[]){return (ch.levels.some(l=>classSkillFor(ch,l.classId,skillId,custom))?1:0.5)*(ch.levels.length+3);}
export function maxRankAtLevel(ch,skillId,idx,custom=[]){return maxRank({...ch,levels:ch.levels.slice(0,idx+1)},skillId,custom);}
function skillAdvancementAPI(custom=[]){return {classes:allClasses(custom),customIds:custom.filter(c=>c.kind==='class').map(c=>c.id),skills:SKILLS,race:null,cost:(ch,cls,id)=>skillCost(ch,cls,id,custom),classSkill:(cls,id,ch)=>classSkillFor(ch,cls,id,custom),ranks:ranksOf,maximum:(ch,id,i)=>maxRankAtLevel(ch,id,i,custom)};}
function advancementAPI(ch,custom=[]){return {...skillAdvancementAPI(custom),race:raceOf(ch)};}
export function skillPointIntelligence(ch){return permanentSkillInt(ch,raceOf(ch).adjust);}
export function skillAdvancementReport(ch,custom=[],options={}){
 const report=auditSkillAdvancement(ch,advancementAPI(ch,custom),options),timing=skillTimingIssues(ch);
 for(const i of timing)report.levels[i.level-1].issues.push(i);
 const blocking=[...report.blocking,...timing.filter(i=>i.level-1>=(options.fromLevel||0))];
 return {...report,issues:[...report.issues,...timing],blocking,valid:blocking.length===0,historyComplete:report.historyComplete&&!timing.length};
}
export function skillHistoryReport(ch,custom=[]){return classifySkillHistory(ch,skillAdvancementReport(ch,custom,{requireSpent:true}),ranksOf(ch));}
export function confirmDMSkillHistory(ch,evidence,custom=[]){return recordDMHistoryConfirmation(ch,skillAdvancementReport(ch,custom,{requireSpent:true}),evidence);}
export function skillAdvancementProblems(ch,custom=[],options={}){return skillAdvancementReport(ch,custom,options).blocking.map(i=>i.message+(i.detail?' '+i.detail:''));}
export function validateSkillRankPurchase(ch,request,custom=[]){
 const gap=skillRankHistoryGap(ch,allClasses(custom));
 if(gap)return {valid:false,reason:gap.reason,levelIndex:request.levelIndex,skillId:request.skillId};
 if(unverifiedSkillLevels(ch).includes(request.levelIndex+1))return {valid:false,reason:'Allocation timing at this level is unverified; supply known history before adding ranks.',levelIndex:request.levelIndex,skillId:request.skillId};
 return validateSkillPurchase(ch,request,advancementAPI(ch,custom));
}
export function skillBudget(ch,idx,custom=[]){return skillLevelLedger(ch,idx,advancementAPI(ch,custom))?.earned||0;}
export function skillCost(ch,classId,skillId,custom=[]){return classSkillFor(ch,classId,skillId,custom)||hasFeat(ch,'Able Learner')?1:2;}
export function skillSpent(ch,idx,custom=[]){const l=ch.levels[idx];return Object.entries(l.skills||{}).reduce((n,[k,v])=>n+v*skillCost(ch,l.classId,k,custom),0)+(ch.skillTricks||[]).filter(t=>t.levelBought===idx).length*2;}
export function skillSummary(ch,custom=[]){return skillAdvancementReport(ch,custom);}
export function canBuySkill(ch,idx,skillId,custom=[]){return validateSkillRankPurchase(ch,{levelIndex:idx,skillId},custom).valid;}
export function skillPurchaseReport(ch,skillId,idx=null,custom=[]){
 if(idx!==null)return validateSkillRankPurchase(ch,{levelIndex:idx,skillId},custom);
 const level=skillPurchaseLevel(ch,skillId,custom);
 if(level>=0)return validateSkillRankPurchase(ch,{levelIndex:level,skillId},custom);
 const last=validateSkillRankPurchase(ch,{levelIndex:ch.levels.length-1,skillId},custom);
 return {...last,reason:'No eligible level. '+last.reason};
}
export function skillPurchaseLevel(ch,skillId,custom=[]){
 // Prefer full ranks, then the earliest level with an available point.
 return ch.levels.map((l,i)=>i).filter(i=>canBuySkill(ch,i,skillId,custom))
  .sort((a,b)=>skillCost(ch,ch.levels[a].classId,skillId,custom)-skillCost(ch,ch.levels[b].classId,skillId,custom)||a-b)[0]??-1;
}
export function adjustSkillPurchase(ch,skillId,direction,idx=null,custom=[]){
 if(idx===null)idx=direction>0?skillPurchaseLevel(ch,skillId,custom):ch.levels.findLastIndex(l=>(l.skills?.[skillId]||0)>0);
 const l=ch.levels[idx];
 if(!l||(direction>0&&!canBuySkill(ch,idx,skillId,custom))||(direction<0&&!(l.skills?.[skillId]>0)))return ch;
 const ranks=Math.max(0,(l.skills?.[skillId]||0)+(direction>0?1:-1)/skillCost(ch,l.classId,skillId,custom));
 return {...ch,levels:ch.levels.map((v,i)=>i===idx?{...v,skills:{...v.skills,[skillId]:ranks}}:v)};
}
export function distributeSkillPoints(ch,idx=null,custom=[]){
 let next=ch;
 const indices=idx===null?ch.levels.map((_,i)=>i):[idx];
 for(const i of indices){
  const skills=SKILLS.filter(s=>classSkillFor(next,next.levels[i].classId,s.id,custom));
  for(let round=0;round<250;round++){
   let changed=false;
   for(const s of skills){const updated=adjustSkillPurchase(next,s.id,1,i,custom);if(updated!==next){next=updated;changed=true;}}
   if(!changed)break;
  }
 }
 return next;
}
// Experience points (PHB pp. 22, 58, 60; DMG pp. 172, 206). ECL is class
// levels plus level adjustment, the same value derive() reports.
export function effectiveCharacterLevel(ch){return (ch.levels||[]).length+(raceOf(ch).levelAdjustment||0);}
export function experienceReport(ch,custom=[]){
 const ecl=effectiveCharacterLevel(ch),status=experienceStatus(isTracked(ch)?ch.experience:null,ecl);
 if(!status.tracked)return status;
 const levels=classLevels(ch),kinds=Object.fromEntries(Object.keys(levels).map(id=>{const c=getClass(id,custom);return [id,penaltyClassKind(c.unknown?null:{...c,id,custom:custom.some(e=>e.kind==='class'&&e.id===id)})];}));
 return {...status,penalty:multiclassXpPenalty(levels,kinds,raceOf(ch).id),classKinds:kinds};
}
export function classLevelLimit(id,custom=[]){const c=getClass(id,custom);return CORE_CLASSES.includes(id)?50:c.maxLevel||c.rows?.length||20;}
export function featNames(ch){return (ch.feats||[]).map(f=>f.name.toLowerCase());}
// Legacy name-based feats from supplement classes. They predate the reviewed
// grant data and are unverified: hasFeat keeps honouring them for existing
// calculations, while structured checks see them only as 'review' facts.
const LEGACY_VIRTUAL_FEATS=[['Weapon Finesse',['swashbuckler']],['Wild Talent',['divine-mind','soulknife']],['Dragontouched',['dragonfire-adept']]];
export function legacyVirtualFeats(ch){const cls=classLevels(ch);return LEGACY_VIRTUAL_FEATS.filter(([,classes])=>classes.some(k=>cls[k]>0)).map(([name,classes])=>({id:'legacy-virtual:'+slug(name),name,choice:'',origin:'legacy-virtual',classIds:classes.filter(k=>cls[k]>0)}));}
export const hasFeat=(ch,name)=>featNames(ch).includes(name.toLowerCase())||hasGrantedFeat(classLevels(ch),name)||legacyVirtualFeats(ch).some(f=>f.name===name);
export function featSlots(ch,custom=[]){
 const lv=ch.levels.length,cls=classLevels(ch),f=cls.fighter||0,w=cls.wizard||0,m=cls.monk||0;
 const classChoices=Object.entries(cls).filter(([k])=>!CORE_CLASSES.includes(k)&&k!=='scout').reduce((n,[k,v])=>n+(getClass(k,custom).rows||[]).slice(0,v).filter(r=>/bonus (?:metamagic |psionic )?feat/i.test(r.special)).length,0);
 return {general:1+Math.floor(lv/3)+(ch.raceId==='human'?1:0),fighter:(f?1:0)+Math.floor(f/2),wizard:Math.floor(w/5),monk:(m>=1?1:0)+(m>=2?1:0)+(m>=6?1:0),scout:Math.floor((cls.scout||0)/4),...(Object.entries(cls).some(([k,v])=>!CORE_CLASSES.includes(k)&&k!=='scout')?{class:classChoices}:{} )};
}
export const equipCatalog=equipment;
export function defaultCharacter(){
 return {id:uid(),name:'',raceId:'human',alignment:'True neutral',baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},levels:[{classId:'fighter',hpRoll:10,intAtLevel:10,skills:{}}],feats:[],inventory:[],spells:[],slotUsed:{},hp:10,tempHp:0,conditions:[],effects:[],notes:'',appearance:'',portrait:0,gold:0,trackers:[],createdAt:Date.now(),updatedAt:Date.now()};
}
// Bonuses of the same type use the largest bonus. Dodge, circumstance and
// untyped bonuses stack; different penalties stack. Each effect has a unique ID.
export function stackBonuses(items){
 let total=0;const typed={};
 for(const x of items){const v=Number(x.value)||0,t=x.type||'untyped';
  if(v<0 || ['untyped','dodge','circumstance'].includes(t))total+=v;
  else typed[t]=Math.max(typed[t]||0,v);
 }
 return total+Object.values(typed).reduce((a,b)=>a+b,0);
}
function allBonuses(ch){return [...(ch.effects||[]).filter(e=>e.active!==false).flatMap(e=>e.bonuses||[]),...(ch.inventory||[]).filter(i=>i.equipped).flatMap(i=>i.bonuses||[])];}
function bonus(ch,stat,extra=[]){const stats=Array.isArray(stat)?stat:[stat];return stackBonuses([...allBonuses(ch).filter(b=>stats.includes(b.stat)),...extra]);}
export function derive(ch,custom=[]){
 const cls=classLevels(ch),level=ch.levels.length,race=raceOf(ch),uncannyDodge=(cls.barbarian||0)>=2||(cls.rogue||0)>=4,conditionEffects=evaluateConditions((ch.conditions||[]).filter(c=>race.id!=='warforged'||!['fatigued','exhausted','sickened','nauseated'].includes(c)),{uncannyDodge}),cond=new Set(conditionEffects.active),fear=['shaken','frightened','panicked'].some(c=>cond.has(c)),sick=cond.has('sickened');
 const abilityEvaluation=evaluateAbilities(ch,{racial:race.adjust,conditions:[...cond]}),abilities=abilityEvaluation.scores,mods=abilityEvaluation.mods;
 const ordinary=classLevels({...ch,levels:ch.levels.slice(0,20)}),epicAttack=Math.ceil(Math.max(0,level-20)/2),epicSave=Math.floor(Math.max(0,level-20)/2);
 const bab=Object.entries(ordinary).reduce((n,[k,v])=>n+(classRow(k,v,custom).bab||0),0);
 const worn=(ch.inventory||[]).find(i=>i.kind==='armor'&&i.equipped),body=race.id==='warforged'?(hasFeat(ch,'Adamantine Body')?{armor:8,maxDex:1,acp:-5,asf:35,category:'heavy'}:hasFeat(ch,'Mithral Body')?{armor:5,maxDex:5,acp:-2,asf:15,category:'light'}:hasFeat(ch,'Unarmored Body')?null:{armor:2,maxDex:null,acp:0,asf:5,category:'light'}):null;
 const armor=body||worn,shield=(ch.inventory||[]).find(i=>i.kind==='shield'&&i.equipped);
 // Encumbrance by weight (PHB 161-162): the worse of armor and load applies per category.
 const encumbrance=evaluateEncumbrance({strength:abilities.str,size:race.size,quadruped:race.quadruped===true,items:ch.inventory,gold:ch.gold,settings:ch.encumbrance});
 const armorCategory=armor?(['light','medium','heavy'].includes(armor.category)?armor.category:'light'):'none',restricted=effectiveArmorCategory(armorCategory,encumbrance.applied);
 const armorDexCap=Math.min(armor?.maxDex??Infinity,shield?.maxDex??Infinity),dexCap=Math.min(armorDexCap,encumbrance.maxDex??Infinity),acDex=Math.min(mods.dex,dexCap),loseDex=cond.has('blinded')||cond.has('stunned')||conditionEffects.loseDex.length>0||!!conditionEffects.dexForAc||encumbrance.deniedDex;
 const size={Fine:8,Diminutive:4,Tiny:2,Small:1,Medium:0,Large:-1,Huge:-2,Gargantuan:-4,Colossal:-8}[race.size]||0;
 const natural=(cls['dragonfire-adept']||0)>=2?cls['dragonfire-adept']>=18?5:cls['dragonfire-adept']>=13?4:cls['dragonfire-adept']>=8?3:2:0;
 const monk=cls.monk||0,ninja=cls.ninja||0,monkAC=!armor&&!shield&&restricted==='none'&&(monk||ninja)?Math.max(...[monk?Math.max(0,mods.wis)+Math.floor(monk/5):null,ninja?Math.max(0,mods.wis)+Math.floor(ninja/5):null].filter(n=>n!==null)):0;
 const acModifiers=[];
 for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(b.stat==='ac')acModifiers.push({...b,source:(typeof b.source==='string'&&b.source)||item.name||kind,sourceId:(typeof b.sourceId==='string'?b.sourceId.trim().toLowerCase():'')||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false});
 for(const [item,type] of [[armor,'armor'],[shield,'shield']])if(item)acModifiers.push({source:item.name||'Warforged body',sourceId:type,type,value:(item.armor||0)+(item.enhancement||0)});
 if(natural)acModifiers.push({source:'Dragonfire adept natural armor',sourceId:'class:natural',type:'natural',value:natural});
 // Combat options declared for the round (PHB 92, 98, 140-143, 155, 160).
 const combat=evaluateCombatOptions(ch.combatOptions,{bab,hasFeat:name=>hasFeat(ch,name),tumbleRanks:Math.floor(ranksOf(ch).tumble||0),monkLevel:monk,unarmored:!armor&&!shield&&restricted==='none',weapons:(ch.inventory||[]).filter(i=>i.kind==='weapon'&&i.equipped),cannotCharge:conditionEffects.noCharge.length?conditionEffects.noCharge.join(', ')+': cannot charge (PHB 308).':'',singleAction:conditionEffects.actions?.level==='single'?conditionEffects.actions.reason:'',noTwoWeapon:conditionEffects.grapple?'You cannot attack with two weapons while grappling (PHB 156).':''});
 for(const row of combat.acRows)acModifiers.push(row);
 if(monkAC)acModifiers.push({source:'Unarmored class AC bonus',sourceId:'class:ac',type:'untyped',value:monkAC,requiresMobility:monk>0&&ninja===0});
 for(const c of ['blinded','stunned'])if(cond.has(c))acModifiers.push({source:c,sourceId:'condition:'+c,type:'untyped',value:-2});
 for(const row of conditionEffects.acRows)acModifiers.push(row);
 const uncanny=uncannyDodge;
 const acEvaluation={modifiers:acModifiers,options:{dexterity:mods.dex,maxDex:dexCap,maxDexSource:dexCap<armorDexCap?encumbrance.applied:'armor',size,deniedDex:loseDex,deniedDexSource:encumbrance.deniedDex&&!cond.has('blinded')&&!cond.has('stunned')&&!conditionEffects.loseDex.length&&!conditionEffects.dexForAc?'overloaded':'',...(conditionEffects.dexForAc?{dexterityOverride:conditionEffects.dexForAc}:{}),uncanny,conditions:[...cond]}};
 const acTrace=calculateArmorClass(acEvaluation.modifiers,acEvaluation.options);
 const ac=acTrace.normal.total,touch=acTrace.touch.total,flat=acTrace.flat.total;
 const penalty=(fear?-2:0)+(sick?-2:0);
 const negativeLevels=evaluateNegativeLevels(ch.negativeLevels,{level});
 const initiativeEvaluation=createInitiativeEvaluation(ch,{dexterity:mods.dex,abilityScore:abilities.dex,conditions:[...cond],improvedInitiative:hasFeat(ch,IMPROVED_INITIATIVE.name)});
 initiativeEvaluation.modifiers.push(...conditionEffects.initiativeRows,...negativeLevels.initiativeRows);
 const initiativeTrace=evaluateInitiative(initiativeEvaluation);
 const intrinsic={};for(const [save,a,feat] of [['fort','con','Great Fortitude'],['ref','dex','Lightning Reflexes'],['will','wis','Iron Will']]){
  const sw=swashbucklerLevel(ch,cls,hasFeat),grace=save==='ref'&&sw>=2&&!['medium','heavy'].includes(restricted)?sw>=20?3:sw>=11?2:1:0;
  const row=(source,sourceId,value,type='untyped',extra={})=>({source,sourceId,value,type,...extra});
  intrinsic[save]=Object.entries(ordinary).map(([k,v])=>row(getClass(k,custom).name+' '+v+' base save','class:'+k,classRow(k,v,custom)[save]||0,'untyped',{component:'baseSave'}));
  intrinsic[save].push(row(a.toUpperCase()+' ability modifier','ability:'+a,mods[a], 'untyped',{component:'ability',sourceRef:{bookId:'player-s-handbook',pdfPage:136}}));
  if(epicSave)intrinsic[save].push(row('Epic save progression','epic:save',epicSave,'untyped',{component:'baseSave'}));
  if(race.id==='halfling')intrinsic[save].push(row('Halfling racial saves','race:halfling:saves',1,'racial'),row('Halfling courage (PHB p. 20)','race:halfling:fear',2,'morale',{saveAgainst:'fear'}));
  if(hasFeat(ch,feat))intrinsic[save].push(row(feat,'feat:'+feat,2));
  if((cls.paladin||0)>=2||(cls['divine-mind']||0)>=4)intrinsic[save].push(row('Divine Grace','class:divine-grace',Math.max(0,mods.cha)));
  if(grace)intrinsic[save].push(row('Swashbuckler grace','class:swashbuckler:grace',grace,'competence'));
  if(fear)intrinsic[save].push(row('Fear condition','condition:fear',-2));
  if(sick)intrinsic[save].push(row('Sickened','condition:sickened',-2));
  intrinsic[save].push(...negativeLevels.saveRows);
 }
 const saveEvaluation={immunities:immunityCandidates(cls),intrinsic,modifiers:collectSaveModifiers(ch),conditions:[...cond]};
 const saveTrace=evaluateSavingThrows(saveEvaluation),saves=Object.fromEntries(Object.entries(saveTrace).map(([k,t])=>[k,t.total]));
 const counted=knownClassLevels(ch,custom),hpMax=counted.reduce((n,l)=>n+Math.max(1,(Number(l.hpRoll)||1)+mods.con),0)+(ch.feats||[]).filter(f=>f.name.toLowerCase()==='toughness').length*3+(hasFeat(ch,'Improved Toughness')?level:0)+bonus(ch,'hp')+negativeLevels.hitPoints;
 let speed=race.speed+bonus(ch,'speed')+(cls.barbarian&&restricted!=='heavy'?10:0)+(monk&&restricted==='none'?Math.floor(monk/3)*10:0);
 const speedExempt=speedExemptRace(race.id),slowedBy=[['medium','heavy'].includes(armorCategory)&&'armor',encumbrance.reducesSpeed&&'load'].filter(Boolean),speedReduced=slowedBy.length>0&&!speedExempt,speedBase=speed;
 let speedReview='';
 if(speedReduced){const r=reducedSpeed(speed);speed=r.speed;if(!r.fromTable)speedReview='Reduced speed for a base speed of '+speedBase+' ft. is not listed in the sources; two thirds rounded up to 5 ft. was used. DM review.';}
 if(cls.scout&&!['medium','heavy'].includes(restricted))speed+=(cls.scout>=11?20:cls.scout>=3?10:0);
 if(cond.has('exhausted')||cond.has('entangled')||cond.has('blinded')||conditionEffects.speedHalf.length)speed=Math.floor(speed/2);
 if(encumbrance.overloadedSpeed!==null)speed=Math.min(speed,encumbrance.overloadedSpeed);
 const canRun=!cond.has('fatigued')&&!cond.has('exhausted')&&encumbrance.overloadedSpeed===null,run=canRun?runMultiplier(restricted,{runFeat:hasFeat(ch,'Run')}):null;
 const acp=(armor?.acp||0)+(shield?.acp||0);
 const ranks=ranksOf(ch),skills={},skillEvaluation={};
 for(const skill of SKILLS){
  const evaluation=createSkillEvaluation(ch,{skill,ranks,ability:mods[skill.ability],abilityScore:abilities[skill.ability],race,speed,armor,shield,load:{category:encumbrance.applied,checkPenalty:encumbrance.checkPenalty},speedReduced,slowedBy,conditions:[...cond],hasFeat:name=>hasFeat(ch,name)});
  evaluation.modifiers.push(...(conditionEffects.skillRows[skill.id]||[]),...negativeLevels.skillRows.map(r=>({...r,stat:'skill:'+skill.id})));
  skillEvaluation[skill.id]=evaluation;
  const trace=evaluateSkill(evaluation);
  skills[skill.id]={...trace,ranks:ranks[skill.id]||0,ability:mods[skill.ability],misc:trace.total-Math.floor(ranks[skill.id]||0)-mods[skill.ability]-trace.armor};
 }
 const casterLevels={};for(const k of Object.keys(cls))if(CASTER[k])casterLevels[k]=cls[k];
 for(const l of counted)for(const target of (Array.isArray(l.advance)?l.advance:l.advance?[l.advance]:[]))if(CASTER[target])casterLevels[target]=(casterLevels[target]||0)+1;
 return {unknownClassLevels:unknownClassLevels(ch,custom).flatMap(u=>u.levels).sort((a,b)=>a-b),level,ecl:level+(race.levelAdjustment||0),epicAttack,epicSave,cls,race,abilities,mods,abilityEvaluation,bab,ac,touch,flat,acTrace,acEvaluation,saves,saveTrace,saveEvaluation,hpMax,speed,acp,asf:(armor?.asf||0)+(shield?.asf||0),initiative:initiativeTrace.total,initiativeTrace,initiativeEvaluation,skills,skillEvaluation,ranks,attackPenalty:penalty+(cond.has('entangled')?-2:0),conditionEffects,resources:evaluateClassResources({classLevels:cls,level,mods,abilities,domains:Array.isArray(ch.clericDomains)?ch.clericDomains:[],featCount:name=>Math.max((ch.feats||[]).filter(f=>String(f.name).toLowerCase()===name.toLowerCase()).length,hasFeat(ch,name)?1:0)}),damagePenalty:sick?-2:0,checkPenalty:penalty+negativeLevels.abilityCheck,negativeLevels,size,casterLevels,combat,weight:encumbrance.weight,encumbrance:{...encumbrance,armorCategory,restricted,speedReduced,slowedBy,speedExempt,speedBase,speedReview,run,runSpeed:run?speed*run:null,armorDexCap,dexCap,loadLimitsDex:dexCap<armorDexCap}};
}
export function spellSlots(ch,classId,custom=[]){
 const d=derive(ch,custom),caster=CASTER[classId],lv=d.casterLevels[classId]||0;
 if(!caster||!lv)return [];
 const row=classRow(classId,Math.min(lv,20),custom),slots=row.slots||[],a=d.abilities[caster.ability],m=mod(d.abilityEvaluation.spellScores[caster.ability]),dcMod=d.mods[caster.dcAbility||caster.ability],offset=caster.offset??(caster.zero?0:1);
 return slots.map((base,i)=>{const sl=i+offset;const available=base!==null&&a>=10+sl;const extra=sl>0&&m>=sl?1+Math.floor((m-sl)/4):0;return {level:sl,max:available?base+extra:0,base:base??0,available,dc:10+sl+dcMod,domain:classId==='cleric'&&sl>0&&available?1:0,specialist:classId==='wizard'&&ch.school&&available?1:0};});
}
export function casterLevel(ch,classId,custom=[]){const d=derive(ch,custom),lv=d.casterLevels[classId]||0,base=['paladin','ranger'].includes(classId)||CASTER[classId]?.half?(lv>=4?Math.floor(lv/2):0):lv;return lv&&ch.feats.some(f=>f.name==='Practiced Spellcaster'&&f.choice===classId)?Math.min(d.level,base+4):base;}
export function invokerStats(ch,classId='warlock',custom=[]){
 const d=derive(ch,custom);let level=d.cls[classId]||0;
 for(const l of knownClassLevels(ch,custom))if((l.advance||[]).includes(classId))level++;
 const i=Math.min(20,level)-1,adept=classId==='dragonfire-adept';
 return {level,known:level?(adept?ADEPT_KNOWN:WARLOCK_KNOWN)[i]||0:0,grade:level>=16?'Dark':level>=11?'Greater':level>=6?'Lesser':'Least',damage:(WARLOCK_BLAST[i]||0)+'d6',attack:d.bab+d.epicAttack+d.mods.dex+d.size+d.attackPenalty+bonus(ch,'attacks'),breathDC:10+Math.floor(level/2)+d.mods.con,ability:d.mods.cha};
}
export function psionicStats(ch,classId,custom=[]){
 const d=derive(ch,custom),c=getClass(classId,custom);let level=d.cls[classId]||0;
 for(const l of knownClassLevels(ch,custom))if((l.advance||[]).includes(classId))level++;
 const baseML=classId==='divine-mind'?Math.max(0,level-4):level,ml=baseML&&ch.feats.some(f=>f.name==='Practiced Manifester'&&f.choice===classId)?Math.min(d.level,baseML+4):baseML,ability=c.psionic?.ability||'wis';
 const base=c.rows?.[Math.min(20,level)-1]?.powerPoints??(classId==='divine-mind'?PP_TABLES.divineMind:PP_TABLES[classId])?.[Math.min(20,level)-1]??0;
 const permanentMod=mod(ch.baseAbilities[ability]+(raceOf(ch).adjust[ability]||0));
 const bonusPoints=Math.floor(Math.max(0,permanentMod)*baseML/2);
 const maxLevel=c.rows?.[Math.min(20,level)-1]?.maxPowerLevel??Math.min(classId==='lurk'?6:9,classId==='lurk'?Math.ceil(level/3):Math.ceil(ml/2));
 return {level,manifesterLevel:ml,ability,base,bonus:bonusPoints,total:base+bonusPoints+(classId==='divine-mind'?2:0),maxLevel,known:c.rows?.[Math.min(20,level)-1]?.powersKnown??(classId==='ardent'?level+1:level)};
}
export function advancementChoices(ch,classId,row,slot=0,custom=[]){
 const d=derive(ch,custom),all=[...Object.keys(d.casterLevels),...powerPointPool(ch,custom).classes,...['warlock','dragonfire-adept'].filter(k=>invokerStats(ch,k,custom).level)],arcane=k=>CASTER[k]?.arcane||['wizard','sorcerer','bard','assassin'].includes(k);
 // A class that names the classes it advances (for example ranger only) offers just those.
 if(row.advanceClasses)return all.filter(k=>row.advanceClasses.includes(k));
 if(row.advanceKind==='arcaneDual')return all.filter(k=>CASTER[k]&&arcane(k)&&CASTER[k].mode===(slot?'spontaneous':'prepared'));
 if(['arcaneInvoker','divineInvoker'].includes(row.advanceKind))return all.filter(k=>slot?['warlock','dragonfire-adept'].includes(k):CASTER[k]&&(row.advanceKind==='arcaneInvoker'?arcane(k):!arcane(k)));
 if(row.advanceKind==='manifesting')return all.filter(k=>getClass(k,custom).psionic);
 if(row.advanceKind==='invoker')return all.filter(k=>['warlock','dragonfire-adept'].includes(k));
 if(row.advanceKind==='psionicDual')return all.filter(k=>slot?getClass(k,custom).psionic:CASTER[k]&&arcane(k));
 if(row.dualAdvance)return all.filter(k=>CASTER[k]&&(slot?!arcane(k):arcane(k)));
 if(classId==='ultimate-magus'){const eligible=all.filter(k=>CASTER[k]&&arcane(k)),lowest=Math.min(...eligible.map(k=>casterLevel(ch,k,custom)));return eligible.filter(k=>casterLevel(ch,k,custom)===lowest);}
 return all;
}
// Label of the level-up choice, with the tradition the class text asks for.
export function advancementLabel(row,slot=0){
 if(slot===0&&row.dualAdvance)return 'Advance an arcane spellcasting class';
 return {divine:'Advance an existing divine spellcasting class',arcane:'Advance an existing arcane spellcasting class','arcane-spontaneous':'Advance an existing spontaneous arcane spellcasting class'}[row.advanceTradition]||'Advance an existing spellcasting class';
}
export function powerPointPool(ch,custom=[]){
 const cls=classLevels(ch),classes=Object.keys(cls).filter(k=>getClass(k,custom).psionic),talents=ch.feats.filter(f=>f.name==='Psionic Talent').length,calculated=classes.reduce((n,k)=>n+psionicStats(ch,k,custom).total,0)+(ch.raceId==='kalashtar'?ch.levels.length:0)+(hasFeat(ch,'Wild Talent')&&!cls['divine-mind']?2:0)+talents*(talents+3)/2;
 return {classes,calculated,max:ch.powerPointMax??calculated,used:ch.powerPointsUsed||0,remaining:Math.max(0,(ch.powerPointMax??calculated)-(ch.powerPointsUsed||0))};
}
export function precisionDamage(ch,custom=[]){
 const cls=classLevels(ch),rogue=(cls.rogue||0)+(hasFeat(ch,'Daring Outlaw')?(cls.swashbuckler||0):0),scout=(cls.scout||0)+(hasFeat(ch,'Swift Hunter')?(cls.ranger||0):0)+(hasFeat(ch,'Swift Ambusher')?(cls.rogue||0):0);
 return {sneak:rogue?Math.ceil(rogue/2):0,sudden:cls.ninja?Math.ceil(cls.ninja/2):0,skirmish:scout?Math.ceil(scout/4):0,skirmishAC:scout>=3?Math.floor((scout+1)/4):0};
}
export function arcaneFailure(ch,classId,custom=[]){
 const d=derive(ch,custom),armor=ch.inventory.find(i=>i.equipped&&i.kind==='armor'),shield=ch.inventory.find(i=>i.equipped&&i.kind==='shield'),lv=d.cls[classId]||0;
 const ignoresArmor=['bard','beguiler','spellthief','warmage','duskblade'].includes(classId)&&(!armor||armor.category==='light'||classId==='warmage'&&lv>=8&&armor.category==='medium'||classId==='duskblade'&&lv>=4&&armor.category==='medium');
 const ignoresShield=classId==='warmage'&&(!shield||shield.name.toLowerCase().includes('light'))||classId==='duskblade'&&(!shield||shield.name.toLowerCase().includes('light')||lv>=7&&!shield.name.toLowerCase().includes('tower'));
 if(ch.raceId==='warforged')return d.asf;
 return (ignoresArmor?0:armor?.asf||0)+(ignoresShield?0:shield?.asf||0);
}
export function weaponProficient(ch,w,custom=[]){
 const cls=classLevels(ch),name=w.name.toLowerCase();
 if(w.proficient===true)return true;
 if(cls.monk&&/^(kama|nunchaku|sai|shuriken|siangham)$/.test(name))return true;
 const familiar=(ch.raceId==='dwarf'&&/^(waraxe, dwarven|urgrosh, dwarven)$/.test(name))||(ch.raceId==='gnome'&&name==='hammer, gnome hooked');
 if(w.proficiency==='exotic'&&!familiar)return ch.feats.some(f=>f.name==='Exotic Weapon Proficiency'&&f.choice===w.id);
 if(['fighter','barbarian','paladin','ranger'].some(k=>cls[k]))return true;
 if(Object.keys(cls).some(k=>getClass(k,custom).proficiencies==='martial' || w.proficiency==='simple'&&getClass(k,custom).proficiencies==='simple'))return true;
 if(w.proficiency==='simple'&&(['cleric','sorcerer','bard','rogue'].some(k=>cls[k])||hasFeat(ch,'Simple Weapon Proficiency')))return true;
 if(cls.wizard&&/^(club|dagger|crossbow, (heavy|light)|quarterstaff)$/.test(name))return true;
 if(cls.druid&&/^(club|dagger|dart|quarterstaff|scimitar|sickle|shortspear|sling|spear)$/.test(name))return true;
 if(cls.monk&&/^(club|crossbow, (heavy|light)|dagger|handaxe|javelin|kama|nunchaku|quarterstaff|sai|shuriken|siangham|sling)$/.test(name))return true;
 if(cls.rogue&&/^(crossbow, hand|rapier|sap|shortbow|sword, short)$/.test(name))return true;
 if(cls.bard&&/^(longsword|rapier|sap|shortbow|sword, short|whip)$/.test(name))return true;
 if(ch.raceId==='elf'&&/^(longsword|rapier|longbow|shortbow)/.test(name))return true;
 return ch.feats.some(f=>f.name==='Martial Weapon Proficiency'&&f.choice===w.id)||w.proficient===true;
}
export function weaponStats(ch,w,custom=[]){
 const d=derive(ch,custom),ranged=w.handed==='ranged',thrown=ranged&&!/bow|crossbow|sling/.test(w.name.toLowerCase()),finesse=!ranged&&(hasFeat(ch,'Weapon Finesse')||d.cls.swashbuckler)&&(w.handed==='light'||/rapier|whip|chain, spiked/i.test(w.name));
 const focus=new Set(ch.feats.filter(f=>['Weapon Focus','Greater Weapon Focus'].includes(f.name)&&f.choice===w.id).map(f=>f.name)).size;
 const spec=ch.feats.filter(f=>['Weapon Specialization','Greater Weapon Specialization'].includes(f.name)&&f.choice===w.id).length*2;
 const natural=w.natural===true,proficient=natural||weaponProficient(ch,w,custom);
 const row=(source,sourceId,value,type='untyped',component)=>({stat:'attacks',source,sourceId,value,type,component});
 const modifiers=[row('Base attack bonus','attack:bab',d.bab,'untyped','bab'),row(ranged?'Dexterity':finesse?'Dexterity (Weapon Finesse)':'Strength','attack:ability',ranged||finesse?d.mods.dex:d.mods.str,'untyped','ability'),row('Size','attack:size',d.size,'size','size'),...collectAttackModifiers(ch)];
 if(ch.raceId==='halfling'&&ranged&&(thrown||/sling/i.test(w.name)))modifiers.push(row('Halfling thrown/sling bonus (PHB 20)','race:halfling:ranged',1,'racial'));
 if(d.epicAttack)modifiers.push(row('Epic attack progression','attack:epic',d.epicAttack));
 if(w.enhancement)modifiers.push(row(w.name+' enhancement','weapon:enhancement',w.enhancement,'enhancement'));
 if(w.masterwork)modifiers.push(row(w.name+' masterwork','weapon:masterwork',1,'enhancement'));
 if(focus)modifiers.push(row('Weapon Focus / Greater Weapon Focus','feat:weapon-focus',focus));
 if(d.attackPenalty)modifiers.push(row('Active attack condition penalties','condition:attack',d.attackPenalty));
 modifiers.push(...d.negativeLevels.attackRows);
 if(!proficient)modifiers.push(row('Nonproficient weapon','weapon:nonproficient',-4));
 if(natural)modifiers.push(...w.rows);
 if(d.conditionEffects.active.includes('prone')&&!ranged)modifiers.push(row('Prone melee penalty (PHB 151)','condition:prone',-4));
 const shield=ch.inventory.find(i=>i.equipped&&i.kind==='shield');
 if(finesse&&shield?.acp)modifiers.push(row('Weapon Finesse shield penalty (PHB 102)','finesse:shield',shield.acp));
 const combat=combatWeaponEffects(d.combat,w),limits=conditionWeaponEffects(d.conditionEffects,w);modifiers.push(...combat.rows,...limits.rows);
 const baseSequence=Array.from({length:Math.max(1,Math.min(4,Math.ceil(d.bab/5)))},(_,i)=>-i*5),sequence=natural?w.sequence:limits.singleAttack?[0]:combat.sequence,unavailable=limits.unavailable||combat.unavailable;
 const attackEvaluation={bab:d.bab,ranged,modifiers,conditions:[...d.conditionEffects.active],...(sequence?{sequence}:{})};
 const attackTrace=evaluateAttack(attackEvaluation),attack=attackTrace.total;
 let strength=natural?naturalStrengthDamage(d.mods.str,w.strength):ranged?(thrown?d.mods.str:/crossbow/.test(w.name.toLowerCase())?0:/sling/.test(w.name.toLowerCase())?d.mods.str:Math.min(d.mods.str,0)):w.handed==='two-handed'&&d.mods.str>0?Math.floor(d.mods.str*1.5):d.mods.str;
 const insightful=!ch.precisionSuppressed&&!ranged&&(d.cls.swashbuckler||0)>=3&&(w.handed==='light'||/rapier|whip|chain, spiked/i.test(w.name))&&!ch.inventory.some(i=>i.equipped&&i.kind==='armor'&&['medium','heavy'].includes(i.category))?Math.max(0,d.mods.int):0;
 if(!natural&&combat.strengthMultiplier!==null&&strength>0)strength=Math.floor(strength*combat.strengthMultiplier);
 const dmgMod=strength+(w.enhancement||0)+spec+bonus(ch,'damage')+d.damagePenalty+insightful+combat.damage;
 const damage=String(d.race.size==='Small'?w.damageSmall||w.damage:w.damage||'1d3').split('/')[0];
 return {attack,attackEvaluation,attackTrace,iterative:(sequence||baseSequence).map(adj=>attack+adj),damage:damage+(dmgMod?signed(dmgMod):''),damageMod:dmgMod,insightful,proficient,ranged,offHand:combat.offHand,unavailable,powerAttackDamage:combat.damage};
}
// Melee and ranged touch attacks for spells (Rules Compendium p. 16, PHB pp. 141,
// 175): the attack roll rules without a weapon's feats, enhancement or options.
export function spellTouchAttacks(ch,custom=[]){
 const d=derive(ch,custom),c=d.conditionEffects||{};
 const facts={bab:d.bab,mods:d.mods,size:d.size,epicAttack:d.epicAttack,collected:collectAttackModifiers(ch),attackPenalty:d.attackPenalty,negativeRows:d.negativeLevels.attackRows,conditionRows:c.attackRows||[],conditions:c.active||[]};
 const notice=c.actions&&c.actions.level!=='single'?c.actions.reason:c.grapple?'Grappling: casting and touch attacks in a grapple follow the grapple rules; resolve with the DM.':'';
 const one=kind=>{const evaluation=spellTouchAttackEvaluation(kind,facts),trace=evaluateAttack(evaluation);return {evaluation,trace,total:trace.total};};
 return {melee:one('melee'),ranged:one('ranged'),notice};
}
// Natural weapons as attack rows (Rules Compendium pp. 100-101): one attack per
// natural weapon, no iterative attacks; see engine/natural-attacks.js.
export function naturalAttackStats(ch,custom=[]){
 const d=derive(ch,custom),feats=(ch.feats||[]).map(f=>({name:f.name}));
 const manufactured=(ch.inventory||[]).some(i=>i.kind==='weapon'&&i.equipped);
 const plan=evaluateNaturalAttacks(ch.naturalAttacks,{feats,manufactured});
 const notes=[...plan.notes];
 if(plan.withWeapons&&!manufactured)notes.push('No manufactured weapon is equipped, so the natural weapons attack on their own.');
 if(d.combat?.state?.charge||d.conditionEffects.actions?.level==='single'||d.conditionEffects.grapple)notes.push(d.conditionEffects.grapple?'Grappling: attack with only one natural weapon (RC 101).':'Single attack this round: roll only one natural attack.');
 const attacks=plan.weapons.map(n=>({weapon:n,stats:weaponStats(ch,{...n,id:'natural:'+n.id,instanceId:'natural:'+n.id,natural:true,handed:'light',damageType:n.type},custom)}));
 return {...plan,notes,attacks};
}
export function rollDice(expression,rng=Math.random){
 const normalized=String(expression).replace(/\s/g,'').toLowerCase();
 if(!/^[-+]?(?:\d{0,2}d\d{1,4}|\d{1,5})(?:[-+](?:\d{0,2}d\d{1,4}|\d{1,5}))*$/.test(normalized))throw new Error('Use dice such as 1d20+5 or 2d6+3.');
 const terms=normalized.match(/[-+]?[^+-]+/g)||[];let total=0;const detail=[];let diceCount=0;
 for(let term of terms){const sign=term.startsWith('-')?-1:1;term=term.replace(/^[-+]/,'');if(term.includes('d')){const [ns,ds]=term.split('d'),n=Number(ns||1),s=Number(ds);if(n<1||s<2||s>1000||(diceCount+=n)>100)throw new Error('Use 1–100 dice with 2–1000 sides.');const rolls=Array.from({length:n},()=>Math.floor(rng()*s)+1);total+=sign*rolls.reduce((a,b)=>a+b,0);detail.push({sign,rolls,sides:s});}else{const value=Number(term);total+=sign*value;detail.push({sign,value});}}
 return {expression:normalized,total,detail};
}
// Unconditional core-class bonus feats (Version 22B feat facts layer).
export function classGrantedFeats(ch){return grantedFeats(classLevels(ch));}
export function featPrerequisiteReport(ch,entry,custom=[]){
 const d=derive(ch,custom);
 return evaluateFeatRule(entry,{abilities:d.abilities,bab:d.bab,feats:featFacts(ch,classLevels(ch)).all});
}
// Prestige class entry (DMG p. 176): requirements are checked against the
// character before the new level, so `ch` must not yet contain that level.
// Returns null when the class needs no entry check at this point.
// `catalog` is the loaded rules catalog (compendium, book options and custom
// entries). Without it, requirements that count spells by school need review.
export function classEntryReport(ch,classId,custom=[],catalog=null){
 const cls=getClass(classId,custom),before=classLevels(ch)[classId]||0;
 if(!allClasses(custom)[classId]||!needsEntryCheck(cls,before))return null;
 const d=derive(ch,custom),feats=featFacts(ch,classLevels(ch)).all;
 const legacy=legacyVirtualFeats(ch).filter(v=>!feats.some(f=>f.name.toLowerCase()===v.name.toLowerCase()));
 const spellcasting=spellcastingFacts(ch,custom),race=RACES.find(r=>r.id===ch.raceId);
 const martialWeapons=martialWeaponFact(classLevels(ch),id=>getClass(id,custom),feats);
 const spellAccess=Object.fromEntries(Object.keys(classLevels(ch)).map(id=>[id,spellAccessFor(id,getClass(id,custom))]).filter(([,a])=>a));
 const withAccess=a=>Object.keys(spellAccess).filter(id=>spellAccess[id]===a);
 // Domain spells only for the PHB cleric, from recorded domains that are known.
 const domainClass=classLevels(ch).cleric&&domainGrantsApply('cleric',getClass('cleric',custom))?'cleric':null;
 const domains=Array.isArray(ch.clericDomains)?[...new Set(ch.clericDomains)].filter(id=>domainRecord(id)):[];
 const spellKnowledge=catalog?buildSpellKnowledge({spells:ch.spells||[],casting:spellcasting,catalog,wholeList:withAccess('whole-list'),cantrips:withAccess('cantrips-unless-prohibited'),domainClass,domains,domainsComplete:domains.length>=clericDomainRules.selection.count}):null;
 return {...evaluateClassEntry(classId,cls,{abilities:d.abilities,bab:d.bab,ranks:ranksOf(ch),feats:[...feats,...legacy],spellcasting,martialWeapons,alignment:ch.alignment,featTypes:featTypeFacts([...feats,...legacy]),sneakAttack:sneakAttackFacts(classLevels(ch),id=>getClass(id,custom)),spells:ch.spells||[],spellAccess,spellKnowledge,race:race?{id:race.id,name:race.name,bookId:race.bookId||null}:null}),classId,characterLevel:ch.levels.length};
}
// One fact per spellcasting class (including levels added by prestige class
// spellcasting advancement): the highest spell level it can cast now, from
// the same spell slot table the Spells tab uses, and its tradition when that
// is reviewed data (src/rules-data/spellcasting-traditions.json).
export function spellcastingFacts(ch,custom=[]){
 const d=derive(ch,custom);
 return Object.keys(d.casterLevels).filter(k=>d.casterLevels[k]>0).map(k=>{const cls=getClass(k,custom),fact=spellcastingFact(k,cls,spellSlots(ch,k,custom));return {...fact,spontaneousArcane:spontaneousArcaneClass(k,cls)?true:fact.verified?false:null};});
}
export function featProblems(ch,entry,custom=[]){
 if(ruleForFeat(entry))return unmetRequirements(featPrerequisiteReport(ch,entry,custom).trace);
 const text=entry.meta?.Prerequisite||entry.meta?.Prerequisites||'',d=derive(ch,custom),problems=[];
 const abbr={Str:'str',Dex:'dex',Con:'con',Int:'int',Wis:'wis',Cha:'cha'};
 for(const [,a,v] of text.matchAll(/\b(Str|Dex|Con|Int|Wis|Cha)\s+(\d+)/g))if(d.abilities[abbr[a]]<Number(v))problems.push(a+' '+v);
 const bab=text.match(/base attack bonus\s*\+(\d+)/i);if(bab&&d.bab<Number(bab[1]))problems.push('BAB +'+bab[1]);
 const cl=text.match(/caster level\s+(\d+)/i);if(cl&&Math.max(0,...Object.keys(d.casterLevels).map(k=>casterLevel(ch,k,custom)))<Number(cl[1]))problems.push('Caster level '+cl[1]);
 const required={'Cleave':['Power Attack'],'Great Cleave':['Power Attack','Cleave'],'Improved Bull Rush':['Power Attack'],'Improved Overrun':['Power Attack'],'Improved Sunder':['Power Attack'],'Improved Disarm':['Combat Expertise'],'Improved Feint':['Combat Expertise'],'Improved Trip':['Combat Expertise'],'Mobility':['Dodge'],'Spring Attack':['Dodge','Mobility'],'Rapid Shot':['Point Blank Shot'],'Precise Shot':['Point Blank Shot'],'Manyshot':['Point Blank Shot','Rapid Shot'],'Shot on the Run':['Point Blank Shot','Dodge','Mobility'],'Improved Two-Weapon Fighting':['Two-Weapon Fighting'],'Greater Two-Weapon Fighting':['Two-Weapon Fighting','Improved Two-Weapon Fighting'],'Augment Summoning':['Spell Focus'],'Whirlwind Attack':['Combat Expertise','Dodge','Mobility','Spring Attack']};
 for(const name of required[entry.name]||[])if(!hasFeat(ch,name))problems.push(name);
 return problems;
}
export function validation(ch,custom=[]){
 const warnings=[];
 for(const u of unknownClassLevels(ch,custom))warnings.push(`Character level${u.levels.length===1?'':'s'} ${u.levels.join(', ')}: class "${u.classId}" is not in the class catalog (a deleted custom class or a changed sourcebook catalog). ${u.levels.length===1?'It adds':'They add'} no base attack, saves, hit points, skill points, class skills, bonus feats or class features until the class is restored or the DM corrects the class history; the saved levels and hit die rolls are kept.`);
 const exceeded=new Set();
 for(let i=0;i<ch.levels.length;i++){const free=skillBudget(ch,i,custom)-skillSpent(ch,i,custom);if(free>0)warnings.push(`Level ${i+1}: ${free} unspent skill points.`);if(free<0)warnings.push(`Level ${i+1}: ${-free} skill points over budget.`);for(const [s,n] of Object.entries(ranksOf({...ch,levels:ch.levels.slice(0,i+1)})))if(n>maxRankAtLevel(ch,s,i,custom)&&!exceeded.has(s)){warnings.push(`Level ${i+1}: ${SKILLS.find(x=>x.id===s)?.name||s} ranks exceed maximum.`);exceeded.add(s);}}
 for(const i of skillAdvancementReport(ch,custom).issues)if(!warnings.includes(i.message))warnings.push(i.message+(i.detail?' '+i.detail:''));
 const slots=featSlots(ch,custom);for(const [type,count] of Object.entries(slots)){const have=ch.feats.filter(f=>(f.bonusFrom||'general')===type).length;if(have<count)warnings.push(`${count-have} ${type} feat choice${count-have===1?'':'s'} remaining.`);if(have>count)warnings.push(`${have-count} additional ${type} feat${have-count===1?'':'s'}; confirm with your DM.`);}
 const al=ch.alignment.toLowerCase(),cl=classLevels(ch);
 for(const [id,count] of Object.entries(cl))if(count>classLevelLimit(id,custom))warnings.push(`${getClass(id,custom).name} exceeds its available class progression.`);
 for(let i=0;i<ch.levels.length;i++){
  const l=ch.levels[i],before={...ch,levels:ch.levels.slice(0,i)},classLevel=(classLevels(before)[l.classId]||0)+1,row=classRow(l.classId,classLevel,custom);
  if(row.advance)for(let slot=0;slot<(row.dualAdvance?2:1);slot++)if(!advancementChoices(before,l.classId,row,slot,custom).includes(l.advance?.[slot]))warnings.push(`Level ${i+1}: choose an eligible class for casting or manifesting advancement.`);
 }
 for(const i of clericDomainReport(ch,custom).issues)warnings.push(i.message);
 if(cl.paladin&&al!=='lawful good')warnings.push('Paladin requires lawful good alignment.');
 if(cl.monk&&!al.startsWith('lawful'))warnings.push('Monk requires lawful alignment.');
 if((cl.barbarian||cl.bard)&&al.startsWith('lawful'))warnings.push('Bard and barbarian require nonlawful alignment.');
 if(cl.druid&&!al.includes('neutral'))warnings.push('Druid alignment must include a neutral component.');
 if((ch.skillTricks||[]).length>Math.floor(ch.levels.length/2)+(hasFeat(ch,'Cool Headed')?2:0)+(hasFeat(ch,'Freerunner')?2:0)+(hasFeat(ch,'Sweet Talker')?2:0))warnings.push('Skill trick count exceeds half your character level; review bonus tricks with your DM.');
 if(raceOf(ch).levelAdjustment)warnings.push(`Race has level adjustment +${raceOf(ch).levelAdjustment}: effective character level ${ch.levels.length+raceOf(ch).levelAdjustment}.`);
 for(const k of Object.keys(cl))if(getClass(k,custom).edition==='3.0')warnings.push(`${getClass(k,custom).name} uses a 3.0 source; review conversion rules.`);
 return warnings;
}
export function validateImport(data,custom=[]){
 if(!data||typeof data!=='object'||!Array.isArray(data.levels)||data.levels.length<1||data.levels.length>50)throw new Error('This is not an Arcanum 3.5 character file.');
 if(typeof data.name!=='string'||data.name.length>120||!data.baseAbilities||ABILITIES.some(k=>!Number.isFinite(data.baseAbilities[k])||data.baseAbilities[k]<1||data.baseAbilities[k]>100))throw new Error('Invalid character attributes.');
 const classes=allClasses(custom),skillIds=new Set(SKILLS.map(s=>s.id));
 for(const l of data.levels){if(!l||typeof l.classId!=='string'||!Object.hasOwn(classes,l.classId)||!Number.isFinite(l.hpRoll)||l.hpRoll<1||l.hpRoll>100)throw new Error('Invalid or unavailable class level. Import its custom class definition too.');if(l.skills&&(typeof l.skills!=='object'||Array.isArray(l.skills)))throw new Error('Invalid skill data.');for(const [k,v] of Object.entries(l.skills||{}))if(!skillIds.has(k)||!Number.isFinite(v)||v<0||v>100)throw new Error('Invalid skill ranks.');if(l.advance&&(!Array.isArray(l.advance)||l.advance.some(k=>!CASTER[k]&&!classes[k]?.psionic&&!['warlock','dragonfire-adept'].includes(k))))throw new Error('Invalid casting or manifesting advancement.');}
 for(const k of ['feats','inventory','spells','powers','conditions','effects','trackers','bookFeatures','skillTricks'])if(data[k]&&(!Array.isArray(data[k])||data[k].length>2000||data[k].some(v=>!v)))throw new Error('Invalid '+k+' data.');
 if(clericDomainImportErrors(data.clericDomains).length)throw new Error('Invalid cleric domain data.');
 if(combatOptionImportErrors(data.combatOptions).length)throw new Error('Invalid combat options.');
 if(resourceUseImportErrors(data.resourceUses).length)throw new Error('Invalid resource uses.');
 if(negativeLevelImportErrors(data.negativeLevels).length)throw new Error('Invalid negative levels.');
 if(domainSlotImportErrors(data.domainSlots).length)throw new Error('Invalid domain spell slots.');
 if(metamagicImportErrors(data.metamagicPrepared).length)throw new Error('Invalid prepared metamagic spells.');
 if(specialistSlotImportErrors(data.specialistSlots).length)throw new Error('Invalid specialist slots.');
 if(spontaneousEnergyImportErrors(data.spontaneousEnergy).length)throw new Error('Invalid spontaneous casting choice.');
 if(prohibitedSchoolImportErrors(data.prohibitedSchools).length)throw new Error('Invalid prohibited schools.');
 if(naturalAttackImportErrors(data.naturalAttacks).length)throw new Error('Invalid natural attacks.');
 if(data.encumbrance!==undefined&&(!data.encumbrance||typeof data.encumbrance!=='object'||Array.isArray(data.encumbrance)||Object.keys(data.encumbrance).some(k=>!['mode','countCoins'].includes(k))||data.encumbrance.mode!==undefined&&!ENCUMBRANCE_MODES.includes(data.encumbrance.mode)||data.encumbrance.countCoins!==undefined&&typeof data.encumbrance.countCoins!=='boolean'))throw new Error('Invalid encumbrance settings.');
 if(experienceImportErrors(data.experience).length)throw new Error('Invalid experience point data.');
 const safe={...defaultCharacter(),...data};
 if(safe.abilityLosses!==undefined&&(!Array.isArray(safe.abilityLosses)||safe.abilityLosses.length>2000||safe.abilityLosses.some(l=>abilityLossErrors(l).length)))throw new Error('Invalid ability loss data.');
 for(const item of [...safe.effects,...safe.inventory])for(const b of item.bonuses||[])if((ABILITIES.includes(b?.stat)||b?.stat==='initiative'||b?.stat==='skills'||b?.stat?.startsWith('skill:')||b?.stat?.startsWith('skill-group:')||b?.abilityRuleId||b?.initiativeRuleId)&&(modifierInputErrors(b,CONDITIONS.map(c=>c.id)).length||(b.when!==undefined&&(!b.when||typeof b.when!=='object'||Array.isArray(b.when)||Object.values(b.when).some(v=>!['string','boolean','number'].includes(typeof v))))))throw new Error('Invalid ability modifier data.');
 if(safe.feats.some(f=>typeof f.name!=='string'||typeof f.id!=='string')||safe.inventory.some(i=>typeof i.name!=='string'||typeof i.kind!=='string'||!Number.isFinite(i.quantity)||i.quantity<0||i.carried!==undefined&&typeof i.carried!=='boolean')||safe.spells.some(s=>typeof s.id!=='string'||!CASTER[s.classId]||!Number.isInteger(s.level)||s.level<0||s.level>9)||safe.conditions.some(c=>typeof c!=='string')||safe.effects.some(e=>typeof e.name!=='string'||!Array.isArray(e.bonuses)||e.bonuses.some(b=>!b||typeof b.stat!=='string'||!Number.isFinite(b.value)||(['ac','saves','fort','ref','will','attacks'].includes(b.stat)&&(['source','sourceId','circumstanceId','condition','acAttack','acTouch','acFlat','saveAgainst','attackApplies','attackDuring'].some(k=>b[k]!==undefined&&(typeof b[k]!=='string'||b[k].length>120))||(b.active!==undefined&&typeof b.active!=='boolean')))))||safe.trackers.some(t=>typeof t.name!=='string'||!Number.isFinite(t.max)||!Number.isFinite(t.used)))throw new Error('Invalid character content.');
 if(typeof safe.alignment!=='string'||typeof safe.notes!=='string'||typeof safe.appearance!=='string'||!Number.isFinite(safe.hp)||!Number.isFinite(safe.tempHp)||!Number.isFinite(safe.gold)||!safe.slotUsed||typeof safe.slotUsed!=='object'||Array.isArray(safe.slotUsed))throw new Error('Invalid character sheet values.');
 if(safe.powers?.some(p=>typeof p.id!=='string'||typeof p.classId!=='string'||!Number.isFinite(p.level)||p.level<0||p.level>9)||safe.powerPointsUsed!==undefined&&(!Number.isFinite(safe.powerPointsUsed)||safe.powerPointsUsed<0)||safe.powerPointMax!==undefined&&safe.powerPointMax!==null&&(!Number.isFinite(safe.powerPointMax)||safe.powerPointMax<0))throw new Error('Invalid psionic content.');
 if(safe.skillTricks?.some(t=>typeof t.id!=='string'||typeof t.name!=='string'||!Number.isInteger(t.levelBought)||t.levelBought<0||t.levelBought>=safe.levels.length)||safe.bookFeatures?.some(t=>typeof t.id!=='string'||typeof t.name!=='string'))throw new Error('Invalid sourcebook options.');
 return {...safe,id:uid(),updatedAt:Date.now()};
}

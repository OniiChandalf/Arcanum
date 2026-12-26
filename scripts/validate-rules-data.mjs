import {validateImportCatalog} from './rule-import/io.mjs';
import {verifyFeatRuntimeView} from './rule-import/runtime-bindings.mjs';
validateImportCatalog();
verifyFeatRuntimeView();
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {featPrerequisiteRules,validateFeatRules} from '../src/engine/feat-rules.js';
const errors=validateFeatRules(featPrerequisiteRules);
for(const rule of featPrerequisiteRules){
 const book=JSON.parse(await readFile(new URL('../public/books/'+rule.source.bookId+'.json',import.meta.url)));
 const text=book.pages[rule.source.pdfPage-1]?.text;
 if(!text||createHash('sha256').update(text).digest('hex')!==rule.source.extractedPageSha256)errors.push('Source changed; review required: '+rule.id);
}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log('Validated '+featPrerequisiteRules.length+' prerequisite records and source fingerprints.');
// Version 22B: class feat grants and quoted prerequisite records must still
// match the exact extracted sourcebook pages they cite.
import {classFeatGrants,validateClassFeatGrants} from '../src/engine/feat-facts.js';
const pageCache=new Map();
async function pageText(bookId,pdfPage){
 if(!pageCache.has(bookId))pageCache.set(bookId,JSON.parse(await readFile(new URL('../public/books/'+bookId+'.json',import.meta.url))));
 return pageCache.get(bookId).pages[pdfPage-1]?.text;
}
const squash=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
const quoteErrors=[...validateClassFeatGrants(classFeatGrants)];
const quoted=[...classFeatGrants.grants.flatMap(g=>g.sources.map(s=>[g.id,s])),...classFeatGrants.conflicts.flatMap(c=>c.sources.map(s=>[c.id,s])),...featPrerequisiteRules.filter(r=>r.sourceQuote).map(r=>[r.id,{bookId:r.source.bookId,pdfPage:r.source.pdfPage,extractedPageSha256:r.source.extractedPageSha256,quote:r.sourceQuote}])];
for(const [id,s] of quoted){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)quoteErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))quoteErrors.push('Quoted rule text not found on cited page: '+id);
}
if(quoteErrors.length){console.error(quoteErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+classFeatGrants.grants.length+' class feat grants and '+quoted.length+' quoted source passages.');
// Prestige class entry records: schema plus every quoted passage must still
// appear on the exact extracted sourcebook page it cites.
import {classEntryRequirements,validateClassEntryRequirements} from '../src/engine/class-entry.js';
const entryErrors=[...validateClassEntryRequirements(classEntryRequirements)];
const entryQuotes=[...classEntryRequirements.timing.sources.map(s=>['entry-timing',s]),...classEntryRequirements.records.flatMap(r=>r.sources.map(s=>[r.id,s]))];
for(const [id,s] of entryQuotes){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)entryErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))entryErrors.push('Quoted rule text not found on cited page: '+id);
}
if(entryErrors.length){console.error(entryErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+classEntryRequirements.records.length+' class entry records and '+entryQuotes.length+' quoted source passages.');
// Cleric domains: schema, quoted granted powers on their fingerprinted PHB
// pages, and each quote must be the complete granted-power section (the
// page continues with that domain's spell list right after it).
import {clericDomainRules,validateClericDomainRules} from '../src/engine/cleric-domains.js';
import {SKILLS} from '../src/rules.js';
const domainErrors=[...validateClericDomainRules(clericDomainRules,new Set(SKILLS.map(s=>s.id)))];
const domainQuotes=[...clericDomainRules.selection.sources.map(s=>['domain-selection',s,null]),...clericDomainRules.classSkillRule.sources.map(s=>['domain-class-skills',s,null]),...clericDomainRules.domains.flatMap(d=>d.sources.map(s=>[d.id,s,d.name+' Domain Spells']))];
for(const [id,s,next] of domainQuotes){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256){domainErrors.push('Source page changed; review required: '+id);continue;}
 const page=squash(text),quote=squash(s.quote),at=page.indexOf(quote);
 if(at<0)domainErrors.push('Quoted rule text not found on cited page: '+id);
 else if(next&&!page.slice(at+quote.length).trimStart().startsWith(next))domainErrors.push('Quote is not the complete granted-power section: '+id);
}
if(domainErrors.length){console.error(domainErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+clericDomainRules.domains.length+' cleric domain records and '+domainQuotes.length+' quoted source passages.');
// Supplement class skill lists (DATA-005): schema, fingerprinted source page and
// the quoted Class Skills paragraph on that page.
import {BOOKS as classSkillBooks,validateBookClassSkills,recordSources} from '../src/engine/book-class-skills.js';
const classSkillErrors=[];let classSkillCount=0;
for(const book of classSkillBooks){
 classSkillErrors.push(...validateBookClassSkills(book,new Set(SKILLS.map(s=>s.id))));
 for(const r of book.records){
  classSkillCount++;
  for(const part of recordSources(r)){
   const text=await pageText(book.bookId,part.pdfPage);
   if(!text||createHash('sha256').update(text).digest('hex')!==part.extractedPageSha256)classSkillErrors.push('Source page changed; review required: '+book.bookId+' '+r.classId+' p'+part.pdfPage);
   else if(!squash(text).includes(squash(part.quote)))classSkillErrors.push('Quoted class skills not found on cited page: '+book.bookId+' '+r.classId+' p'+part.pdfPage);
  }
 }
}
if(classSkillErrors.length){console.error(classSkillErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+classSkillCount+' supplement class skill lists from '+classSkillBooks.length+' book(s).');

// Spellcasting traditions (arcane/divine) and the able-to-cast rule used by
// prestige class spellcasting requirements: schema plus quoted passages on
// their fingerprinted pages.
import {spellcastingTraditions,validateSpellcastingTraditions} from '../src/engine/spellcasting.js';
const traditionErrors=[...validateSpellcastingTraditions(spellcastingTraditions)];
const traditionQuotes=[...spellcastingTraditions.ableToCast.sources.map(s=>['able-to-cast',s]),...spellcastingTraditions.classes.flatMap(c=>c.sources.map(s=>['tradition-'+c.classId,s]))];
for(const [id,s] of traditionQuotes){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)traditionErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))traditionErrors.push('Quoted rule text not found on cited page: '+id);
}
if(traditionErrors.length){console.error(traditionErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+spellcastingTraditions.classes.length+' spellcasting traditions and '+traditionQuotes.length+' quoted source passages.');
// Martial weapon proficiency grants (eldritch knight requirement): schema plus
// quoted class proficiency lines on their fingerprinted pages.
import {martialWeaponProficiency,validateMartialWeaponProficiency} from '../src/engine/weapon-proficiency.js';
const proficiencyErrors=[...validateMartialWeaponProficiency(martialWeaponProficiency)];
const proficiencyQuotes=[...martialWeaponProficiency.rule.sources.map(s=>['martial-rule',s]),...[...martialWeaponProficiency.allMartial,...martialWeaponProficiency.notAllMartial].flatMap(c=>c.sources.map(s=>['proficiency-'+c.classId,s]))];
for(const [id,s] of proficiencyQuotes){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)proficiencyErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))proficiencyErrors.push('Quoted rule text not found on cited page: '+id);
}
if(proficiencyErrors.length){console.error(proficiencyErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+(martialWeaponProficiency.allMartial.length+martialWeaponProficiency.notAllMartial.length)+' martial weapon proficiency records and '+proficiencyQuotes.length+' quoted source passages.');

// Encumbrance: schema, every quoted passage on its fingerprinted page, and
// every carrying capacity row present on PHB p. 162 and Rules Compendium p. 47.
import {encumbranceRules,validateEncumbranceRules,encumbranceQuotes} from '../src/engine/encumbrance.js';
const encumbranceErrors=[...validateEncumbranceRules(encumbranceRules)];
const encumbranceSources=encumbranceQuotes(encumbranceRules);
for(const [id,s] of encumbranceSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)encumbranceErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))encumbranceErrors.push('Quoted rule text not found on cited page: '+id);
}
const phbCapacity=squash(await pageText('player-s-handbook',162)),rcCapacity=squash(await pageText('rules-compendium',48));
for(const [str,l,m,h] of encumbranceRules.carryingCapacity.rows){
 const heavy=h.toLocaleString('en-US');
 if(!phbCapacity.includes(`${str} ${l} lb. or less ${l+1}–${m} lb. ${m+1}–${heavy} lb.`))encumbranceErrors.push('Carrying capacity row not found on PHB p. 162: Strength '+str);
 if(!rcCapacity.includes(`${str} up to ${l} lb. ${l+1}–${m} lb. ${m+1}–${heavy} lb.`))encumbranceErrors.push('Carrying capacity row not found on Rules Compendium p. 47: Strength '+str);
}
if(encumbranceErrors.length){console.error(encumbranceErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+encumbranceRules.carryingCapacity.rows.length+' carrying capacity rows and '+encumbranceSources.length+' quoted encumbrance passages.');

// Version 22H: experience points. Schema, quoted passages on their
// fingerprinted pages, and every threshold row must appear in its table on
// the cited PHB or DMG page and agree with the beyond-table formula.
import {experienceRules,validateExperienceRules,xpForLevel} from '../src/engine/experience.js';
const xpErrors=[...validateExperienceRules(experienceRules)];
const xpQuotes=[...['thresholds','effectiveLevel','advancement','spending','multiclassPenalty'].flatMap(k=>experienceRules[k].sources.map(s=>['xp-'+k,s])),...experienceRules.favoredClasses.flatMap(f=>f.sources.map(s=>['favored-'+f.raceId,s]))];
for(const [id,s] of xpQuotes){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)xpErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))xpErrors.push('Quoted rule text not found on cited page: '+id);
}
const ordinal=n=>n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]||'th');
for(const [key,s] of Object.entries(experienceRules.thresholds.tableSources)){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256){xpErrors.push('Threshold table page changed; review required: '+key);continue;}
 const page=squash(text),table=page.slice(page.lastIndexOf(s.table));
 if(!page.includes(s.table))xpErrors.push('Threshold table title not found: '+key);
 for(const row of experienceRules.thresholds.table.filter(r=>r.source===key))if(!table.includes(ordinal(row.level)+' '+row.xp.toLocaleString('en-US')+' '))xpErrors.push('Threshold row not found in '+s.table+': level '+row.level);
}
// Beyond the table: DMG p. 206 example (31st level needs 465,000 XP).
if(xpForLevel(31)!==465000)xpErrors.push('Beyond-table XP formula disagrees with the DMG p. 206 example.');
if(xpErrors.length){console.error(xpErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+experienceRules.thresholds.table.length+' XP thresholds, '+experienceRules.favoredClasses.length+' favored classes and '+xpQuotes.length+' quoted source passages.');

// Combat options: schema and every quoted passage on its fingerprinted page.
import {combatOptionRules,validateCombatOptionRules,combatOptionQuotes} from '../src/engine/combat-options.js';
const combatErrors=[...validateCombatOptionRules(combatOptionRules)];
const combatSources=combatOptionQuotes(combatOptionRules);
for(const [id,s] of combatSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)combatErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))combatErrors.push('Quoted rule text not found on cited page: '+id);
}
if(combatErrors.length){console.error(combatErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+Object.keys(combatOptionRules.options).length+' combat options and '+combatSources.length+' quoted source passages.');

// Conditions: schema and every quoted passage on its fingerprinted page.
import {conditionRules,validateConditionRules,conditionQuotes} from '../src/engine/conditions.js';
const conditionErrors=[...validateConditionRules(conditionRules)];
const conditionSources=conditionQuotes(conditionRules);
for(const [id,s] of conditionSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)conditionErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))conditionErrors.push('Quoted rule text not found on cited page: '+id);
}
if(conditionErrors.length){console.error(conditionErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+conditionRules.conditions.length+' condition entries and '+conditionSources.length+' quoted source passages.');

// Natural attacks: schema and every quoted passage on its fingerprinted page.
import {naturalAttackRules,validateNaturalAttackRules,naturalAttackQuotes} from '../src/engine/natural-attacks.js';
const naturalErrors=[...validateNaturalAttackRules(naturalAttackRules)];
const naturalSources=naturalAttackQuotes(naturalAttackRules);
for(const [id,s] of naturalSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)naturalErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))naturalErrors.push('Quoted rule text not found on cited page: '+id);
}
if(naturalErrors.length){console.error(naturalErrors.join('\n'));process.exitCode=1;}else console.log('Validated natural attack rules and '+naturalSources.length+' quoted source passages.');
// Official errata on supplement catalog classes: valid records, matching
// catalog classes, and an unchanged page for extraction fixes.
import {classErrata,validateClassErrata} from '../src/engine/class-errata.js';
const catalogClasses=JSON.parse(await readFile(new URL('../src/book-classes.json',import.meta.url)));
const classErrataErrors=validateClassErrata(classErrata,catalogClasses);
for(const c of classErrata.corrections.filter(c=>c.bookSource)){
 const text=await pageText(c.bookId,c.bookSource.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==c.bookSource.extractedPageSha256)classErrataErrors.push('Source page changed; review required: '+c.id);
}
if(classErrataErrors.length){console.error(classErrataErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+classErrata.corrections.length+' class errata corrections.');


// Prestige entry facts (feat types, sneak attack, spontaneous arcane casting,
// spell access): schema and every quoted passage on its fingerprinted page.
import {prestigeEntryFacts,validatePrestigeEntryFacts,prestigeEntryFactQuotes} from '../src/engine/prestige-entry-facts.js';
const entryFactErrors=[...validatePrestigeEntryFacts(prestigeEntryFacts)];
const entryFactSources=prestigeEntryFactQuotes(prestigeEntryFacts);
for(const [id,s] of entryFactSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)entryFactErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))entryFactErrors.push('Quoted rule text not found on cited page: '+id);
}
if(entryFactErrors.length){console.error(entryFactErrors.join('\n'));process.exitCode=1;}else console.log('Validated prestige entry facts and '+entryFactSources.length+' quoted source passages.');
// Supplement prestige class spellcasting advancement (DATA-008): schema plus
// every quoted table heading and spellcasting paragraph on its fingerprinted page.
import {prestigeSpellcastingAdvancement,validatePrestigeSpellcastingAdvancement,prestigeAdvancementQuotes} from '../src/engine/spellcasting-advancement.js';
const advancementErrors=[...validatePrestigeSpellcastingAdvancement(prestigeSpellcastingAdvancement)];
const advancementSources=prestigeAdvancementQuotes(prestigeSpellcastingAdvancement);
for(const [id,s] of advancementSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)advancementErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))advancementErrors.push('Quoted rule text not found on cited page: '+id);
}
if(advancementErrors.length){console.error(advancementErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+prestigeSpellcastingAdvancement.records.length+' prestige spellcasting advancement records and '+advancementSources.length+' quoted source passages.');
// Class feature uses: schema and every quoted passage on its fingerprinted page.
import {classResourceRules,validateClassResourceRules,classResourceQuotes} from '../src/engine/class-resources.js';
const resourceErrors=[...validateClassResourceRules(classResourceRules)];
const resourceSources=classResourceQuotes(classResourceRules);
for(const [id,s] of resourceSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)resourceErrors.push('Source page changed; review required: '+id);
 else if(!squash(text).includes(squash(s.quote)))resourceErrors.push('Quoted rule text not found on cited page: '+id);
}
if(resourceErrors.length){console.error(resourceErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+classResourceRules.resources.length+' class feature uses and '+resourceSources.length+' quoted source passages.');

// Negative levels: schema and every quoted passage on its fingerprinted page.
import {negativeLevelRules,validateNegativeLevelRules,negativeLevelQuotes} from '../src/engine/negative-levels.js';
const negativeErrors=[...validateNegativeLevelRules(negativeLevelRules)];
const negativeSources=negativeLevelQuotes(negativeLevelRules);
for(const [id,s] of negativeSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)negativeErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))negativeErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(negativeErrors.length){console.error(negativeErrors.join('\n'));process.exitCode=1;}else console.log('Validated negative level penalties and '+negativeSources.length+' quoted source passages.');

// Spell save DCs: schema and every quoted passage on its fingerprinted page.
import {spellSaveDcRules,validateSpellSaveDcRules,spellSaveDcQuotes} from '../src/engine/spell-dc.js';
const spellDcErrors=[...validateSpellSaveDcRules(spellSaveDcRules)];
const spellDcSources=spellSaveDcQuotes(spellSaveDcRules);
for(const [id,s] of spellDcSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)spellDcErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))spellDcErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(spellDcErrors.length){console.error(spellDcErrors.join('\n'));process.exitCode=1;}else console.log('Validated spell save DC rules and '+spellDcSources.length+' quoted source passages.');

// Domain spells: schema, compendium links and every quoted passage on its fingerprinted page.
import {domainSpellRules,validateDomainSpellRules,domainSpellQuotes} from '../src/engine/domain-spells.js';
import {clericDomainRules as domainSpellClericRules} from '../src/engine/cleric-domains.js';
const domainCompendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url),'utf8'));
const domainSpellErrors=[...validateDomainSpellRules(domainSpellRules,new Set(domainCompendium.filter(e=>e.kind==='spell').map(e=>e.id)))];
for(const d of domainSpellClericRules.domains)if(!domainSpellRules.domains.some(x=>x.domainId===d.domainId))domainSpellErrors.push('Recorded cleric domain without domain spells: '+d.domainId);
const domainSpellSources=domainSpellQuotes(domainSpellRules);
for(const [id,s] of domainSpellSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)domainSpellErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))domainSpellErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(domainSpellErrors.length){console.error(domainSpellErrors.join('\n'));process.exitCode=1;}else console.log('Validated domain spells of '+domainSpellRules.domains.length+' domains and '+domainSpellSources.length+' quoted source passages.');

// Metamagic: schema and every quoted passage on its fingerprinted page.
import {metamagicRules,validateMetamagicRules,metamagicQuotes} from '../src/engine/metamagic.js';
const metamagicErrors=[...validateMetamagicRules(metamagicRules)];
const metamagicSources=metamagicQuotes(metamagicRules);
for(const [id,s] of metamagicSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)metamagicErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))metamagicErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(metamagicErrors.length){console.error(metamagicErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+metamagicRules.feats.length+' metamagic feats and '+metamagicSources.length+' quoted source passages.');

// Caster level checks: schema and every quoted passage on its fingerprinted page.
import {casterLevelCheckRules,validateCasterLevelCheckRules,casterLevelCheckQuotes} from '../src/engine/caster-level-checks.js';
const clcErrors=[...validateCasterLevelCheckRules(casterLevelCheckRules)];
const clcSources=casterLevelCheckQuotes(casterLevelCheckRules);
for(const [id,s] of clcSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)clcErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))clcErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(clcErrors.length){console.error(clcErrors.join('\n'));process.exitCode=1;}else console.log('Validated caster level checks and '+clcSources.length+' quoted source passages.');

// Spell durations: schema and every quoted passage on its fingerprinted page.
import {spellDurationRules,validateSpellDurationRules,spellDurationQuotes} from '../src/engine/spell-durations.js';
const durationErrors=[...validateSpellDurationRules(spellDurationRules)];
const durationSources=spellDurationQuotes(spellDurationRules);
for(const [id,s] of durationSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)durationErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))durationErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(durationErrors.length){console.error(durationErrors.join('\n'));process.exitCode=1;}else console.log('Validated spell duration rules and '+durationSources.length+' quoted source passages.');

// Spell touch attacks: schema and every quoted passage on its fingerprinted page.
import {spellTouchAttackRules,validateSpellTouchAttackRules,spellTouchAttackQuotes} from '../src/engine/spell-touch-attacks.js';
const touchErrors=[...validateSpellTouchAttackRules(spellTouchAttackRules)];
const touchSources=spellTouchAttackQuotes(spellTouchAttackRules);
for(const [id,s] of touchSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)touchErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))touchErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(touchErrors.length){console.error(touchErrors.join('\n'));process.exitCode=1;}else console.log('Validated spell touch attacks and '+touchSources.length+' quoted source passages.');

// Specialist wizard slots: schema and every quoted passage on its fingerprinted page.
import {specialistSlotRules,validateSpecialistSlotRules,specialistSlotQuotes} from '../src/engine/specialist-slots.js';
const specialistErrors=[...validateSpecialistSlotRules(specialistSlotRules)];
const specialistSources=specialistSlotQuotes(specialistSlotRules);
for(const [id,s] of specialistSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)specialistErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))specialistErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(specialistErrors.length){console.error(specialistErrors.join('\n'));process.exitCode=1;}else console.log('Validated specialist wizard slots and '+specialistSources.length+' quoted source passages.');

// Spontaneous casting: schema and every quoted passage on its fingerprinted page.
import {spontaneousCastingRules,validateSpontaneousCastingRules,spontaneousCastingQuotes} from '../src/engine/spontaneous-casting.js';
const spontaneousErrors=[...validateSpontaneousCastingRules(spontaneousCastingRules)];
const spontaneousSources=spontaneousCastingQuotes(spontaneousCastingRules);
for(const [id,s] of spontaneousSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)spontaneousErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))spontaneousErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(spontaneousErrors.length){console.error(spontaneousErrors.join('\n'));process.exitCode=1;}else console.log('Validated spontaneous casting and '+spontaneousSources.length+' quoted source passages.');

// Spell class abbreviations: the PHB Level-line abbreviations on their fingerprinted page.
const abbreviationRules=JSON.parse(await readFile(new URL('../src/rules-data/spell-class-abbreviations.json',import.meta.url),'utf8'));
const abbreviationErrors=[];
if(abbreviationRules.kind!=='spell-class-abbreviations'||abbreviationRules.schemaVersion!==1)abbreviationErrors.push('Unexpected spell class abbreviation schema.');
for(const [cls,abbr] of Object.entries(abbreviationRules.abbreviations))if(!new RegExp('\\b'+cls+' '+abbr+'\\b','i').test(abbreviationRules.sources[0].quote))abbreviationErrors.push('Abbreviation not in the quoted passage: '+cls+' '+abbr);
for(const s of abbreviationRules.sources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)abbreviationErrors.push('Source page changed; review required: spell-class-abbreviations p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))abbreviationErrors.push('Quoted rule text not found on cited page: spell-class-abbreviations p. '+s.pdfPage);
}
for(const c of abbreviationRules.levelCorrections||[]){
 const s=c.source,text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)abbreviationErrors.push('Source page changed; review required: level correction '+c.entryId);
 else if(!squash(text).includes(squash(s.quote)))abbreviationErrors.push('Quoted Level line not found on cited page: '+c.entryId);
 if(typeof c.wrongLevelLine!=='string'||!c.wrongLevelLine)abbreviationErrors.push('Level correction without the wrong Level line it replaces: '+c.entryId);
 const line=s.quote.match(/Level: Sor\/Wiz (\d)$/);
 if(!line||c.levels.sorcerer!==+line[1]||c.levels.wizard!==+line[1])abbreviationErrors.push('Level correction does not match its quoted Level line: '+c.entryId);
}
if(abbreviationErrors.length){console.error(abbreviationErrors.join('\n'));process.exitCode=1;}else console.log('Validated '+Object.keys(abbreviationRules.abbreviations).length+' spell class abbreviations, '+abbreviationRules.levelCorrections.length+' level corrections and '+(abbreviationRules.sources.length+abbreviationRules.levelCorrections.length)+' quoted source passages.');

// Prohibited schools: schema and every quoted passage on its fingerprinted page.
import {prohibitedSchoolRules,validateProhibitedSchoolRules,prohibitedSchoolQuotes} from '../src/engine/prohibited-schools.js';
const prohibitedErrors=[...validateProhibitedSchoolRules(prohibitedSchoolRules)];
const prohibitedSources=prohibitedSchoolQuotes(prohibitedSchoolRules);
for(const [id,s] of prohibitedSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)prohibitedErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))prohibitedErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(prohibitedErrors.length){console.error(prohibitedErrors.join('\n'));process.exitCode=1;}else console.log('Validated prohibited schools and '+prohibitedSources.length+' quoted source passages.');

// Domain caster level bonuses: schema and every quoted passage on its fingerprinted page.
import {domainCasterLevelRules,validateDomainCasterLevelRules,domainCasterLevelQuotes} from '../src/engine/domain-caster-level.js';
const dclErrors=[...validateDomainCasterLevelRules(domainCasterLevelRules)];
const dclSources=domainCasterLevelQuotes(domainCasterLevelRules);
for(const [id,s] of dclSources){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||createHash('sha256').update(text).digest('hex')!==s.extractedPageSha256)dclErrors.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))dclErrors.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
if(dclErrors.length){console.error(dclErrors.join('\n'));process.exitCode=1;}else console.log('Validated domain caster level bonuses and '+dclSources.length+' quoted source passages.');

// Creature data (Monster Manual pilot): check rules (schema, quoted table
// rows, PHB Table 3-1 rows), the import file (schema, every quote on its
// fingerprinted page), the generated creature file (schema, page
// fingerprints, every printed line on its cited page) and regeneration from
// the sources, which must reproduce the committed file exactly.
import {creatureCheckRules,validateCreatureCheckRules,creatureCheckQuotes,creatureTableRowErrors,baseSaveTableRows} from '../src/engine/creature-checks.js';
import {validateCreatureFile,validateCreatureImport,collectQuotes,lineOnPages} from '../src/engine/creatures.js';
import {CREATURE_FORMATS,validateCreatureFormats} from '../src/engine/creature-formats.js';
import {validateSecondReading} from '../src/engine/second-reading.js';
import {buildCreatureFile,listCreatureBooks,loadCreatureInputs,serializeCreatureFile,outputPath,CREATURE_DIR} from './creatures/build-creatures.mjs';
import {CATALOGS} from './build/catalog-ids.mjs';
const creatureErrors=[...validateCreatureCheckRules(creatureCheckRules),...creatureTableRowErrors(creatureCheckRules)];
const sha=t=>createHash('sha256').update(t).digest('hex');
async function checkQuote(id,s,errorList){
 const text=await pageText(s.bookId,s.pdfPage);
 if(!text||sha(text)!==s.extractedPageSha256)errorList.push('Source page changed; review required: '+id+' p. '+s.pdfPage);
 else if(!squash(text).includes(squash(s.quote)))errorList.push('Quoted rule text not found on cited page: '+id+' p. '+s.pdfPage);
}
const creatureRuleQuotes=creatureCheckQuotes(creatureCheckRules);
for(const [id,s] of creatureRuleQuotes)await checkQuote(id,s,creatureErrors);
const phbTable=squash(await pageText('player-s-handbook',22));
for(const row of baseSaveTableRows(creatureCheckRules))if(!row.pattern.test(phbTable))creatureErrors.push('Base save and base attack progression does not match PHB Table 3-1 at level '+row.level);
// Stat block formats: a verified format carries quoted sources (A3).
creatureErrors.push(...validateCreatureFormats().map(e=>'Creature format '+e));
for(const [id,f] of Object.entries(CREATURE_FORMATS))for(const [i,q] of (f.sources||[]).entries())await checkQuote(`creature format ${id} source ${i+1}`,q,creatureErrors);
const registry=JSON.parse(await readFile(new URL('../src/rules-data/sourcebook-registry.json',import.meta.url),'utf8'));
// Every book with an import file (CRE-007, A5). Every creature data file has
// an import file and is a gated catalog, so its creature IDs stay stable.
const creatureBooks=await listCreatureBooks();
{
 const files=(await readdir(new URL('../'+CREATURE_DIR,import.meta.url))).filter(f=>f.endsWith('.json')&&!f.endsWith('-import.json'));
 for(const f of files){
  const bookId=f.slice(0,-'.json'.length);
  if(!creatureBooks.includes(bookId))creatureErrors.push('Creature data file without an import file: '+CREATURE_DIR+f);
  if(!CATALOGS.some(c=>c.file===CREATURE_DIR+f&&c.shape==='creatures'))creatureErrors.push('Creature data file not in the catalog ID gate (scripts/build/catalog-ids.mjs): '+CREATURE_DIR+f);
 }
}
// Second readings (CRE-007, A1): OCR of a registered PDF, one line per
// non-empty reader file line, made from the page text the reader file has.
{
 const dir=new URL('../src/rules-data/second-readings/',import.meta.url);
 const files=await readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
 for(const f of files.filter(f=>f.endsWith('.json'))){
  const reading=JSON.parse(await readFile(new URL(f,dir),'utf8'));
  const bookId=f.slice(0,-'.json'.length),source=registry.sources.find(s=>s.id===bookId);
  if(reading.bookId!==bookId)creatureErrors.push('Second reading file names another book: '+f);
  if(!source||!(source.pdfs||[]).some(p=>p.sha256===reading.source?.sha256&&p.pages===reading.source?.pages))creatureErrors.push('Second reading not made from a registered PDF of the book: '+f);
  const readerBook=JSON.parse(await readFile(new URL('../public/books/'+bookId+'.json',import.meta.url),'utf8').catch(()=>'null'));
  if(!readerBook){creatureErrors.push('Second reading without a reader file: '+f);continue;}
  creatureErrors.push(...validateSecondReading(reading,readerBook).map(e=>f+': '+e));
  for(const p of reading.pages||[])if(sha(readerBook.pages[p.pdfPage-1]?.text??'')!==p.extractedPageSha256)creatureErrors.push('Second reading made from another page text: '+f+' p. '+p.pdfPage);
 }
}
const creatureReports=[];
for(const bookId of creatureBooks){
 const errorsBefore=creatureErrors.length;
 const creatureInputs=await loadCreatureInputs(bookId);
 creatureErrors.push(...validateCreatureImport(creatureInputs.config).map(e=>bookId+' import: '+e));
 // The import file's edition must be the registered edition of the book, so
 // the checks select the right rules (CRE-007, A4).
 const book=registry.sources.find(s=>s.id===bookId);
 if(!book)creatureErrors.push('Creature import book is not registered: '+bookId);
 else if(book.edition!==creatureInputs.config.edition)creatureErrors.push(`Creature import edition ${creatureInputs.config.edition} differs from the registered edition ${book.edition} of ${book.id}.`);
 // An errata document (Monster Manual III) is read from the archive member
 // its book's registry record names (scripts/add-errata.py).
 const doc=creatureInputs.errataDocument;
 if(doc){
  const record=(book?.errata||[]).find(e=>e.id===creatureInputs.config.errataDocument.id);
  const src=doc.build?.source||{};
  if(!record)creatureErrors.push(bookId+' errata document is not an errata record of the book: '+creatureInputs.config.errataDocument.id);
  else if(doc.id!==record.id||doc.kind!=='errata-document'||doc.bookId!==bookId||src.member!==record.member||src.sha256!==record.sha256||src.archiveSha256!==record.archiveSha256||src.pages!==doc.pages?.length)creatureErrors.push(bookId+' errata document does not match its registry record: '+record.id);
 }
 const importQuotes=collectQuotes(creatureInputs.config);
 for(const {path,quote} of importQuotes)await checkQuote(bookId+' creature import '+path,quote,creatureErrors);
 const output=outputPath(bookId);
 const creatureFile=JSON.parse(await readFile(new URL('../'+output,import.meta.url),'utf8'));
 creatureErrors.push(...validateCreatureFile(creatureFile).map(e=>bookId+': '+e));
 let creatureLines=0;
 for(const r of creatureFile.creatures){
  const cited=[r.source,...(r.source.continuedOn||[])];
  let pages='';
  for(const p of cited){
   const text=await pageText(r.source.bookId,p.pdfPage);
   if(!text||sha(text)!==p.extractedPageSha256)creatureErrors.push('Source page changed; review required: '+r.id+' p. '+p.pdfPage);
   pages+=' '+(text||'');
  }
  for(const [label,l] of Object.entries(r.lines)){creatureLines++;if(!lineOnPages(l.text,pages))creatureErrors.push('Printed line not found on cited pages: '+r.id+' '+label);}
  // Removed lines (page furniture, captions) must be on the cited pages too.
  for(const x of r.extraction.removed||[])if(!lineOnPages(x.text,pages))creatureErrors.push('Removed line not found on cited pages: '+r.id+' '+x.text);
  for(const e of r.errata||[])if(e.source){
   const text=await pageText(e.source.bookId,e.source.pdfPage);
   if(!text||sha(text)!==e.source.extractedPageSha256)creatureErrors.push('Errata page changed; review required: '+r.id+' '+e.id);
   else for(const [label,l] of Object.entries(e.lines||{})){creatureLines++;if(!lineOnPages(l.text,text))creatureErrors.push('Errata line not found on cited page: '+r.id+' '+e.id+' '+label);}
  }
 }
 if(serializeCreatureFile(buildCreatureFile(creatureInputs))!==serializeCreatureFile(creatureFile))creatureErrors.push(output+' does not match a fresh build from its sources: run node scripts/creatures/build-creatures.mjs and review the diff.');
 if(creatureErrors.length===errorsBefore)creatureReports.push(`${book?.title||bookId}: ${creatureFile.creatures.length} creature records (${creatureLines} printed lines on fingerprinted pages, regenerated from sources), ${importQuotes.length} quoted errata and adjustment passages, ${(creatureInputs.config.rulings||[]).length} DM rulings, ${(creatureInputs.config.pageReviews||[]).length} page reviews, ${creatureFile.summary.review} creatures awaiting DM review${creatureInputs.secondReading?', second reading: '+Object.entries(creatureFile.summary.verification.secondReading).map(([k,n])=>n+' '+k).join(', '):''}`);
}
if(creatureErrors.length){console.error(creatureErrors.join('\n'));process.exitCode=1;}else console.log('Validated creature check rules with '+creatureRuleQuotes.length+' quoted source passages; '+creatureReports.join('; ')+'.');

import {validateImportCatalog} from './rule-import/io.mjs';
import {verifyFeatRuntimeView} from './rule-import/runtime-bindings.mjs';
validateImportCatalog();
verifyFeatRuntimeView();
import {readFile} from 'node:fs/promises';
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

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

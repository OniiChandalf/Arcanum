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

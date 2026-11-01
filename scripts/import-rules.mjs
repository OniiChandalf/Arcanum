import {pathToFileURL} from 'node:url';
import {assessBatch,preview,reviewBatch} from './rule-import/pipeline.mjs';
import {applyBatch,rollback,productionProjection} from './rule-import/catalog.mjs';
import {loadInputs,readJSON,writeJSON,existingInventory,validateImportCatalog,stagingPath} from './rule-import/io.mjs';
export function main(args){
 const [command,input,output,reviewer,note]=args;
 if(command==='preview'||command==='stage'){
  const batch=assessBatch(loadInputs(input));if(command==='stage'){if(!output)throw Error('Explicit staging output path required');writeJSON(stagingPath(output),batch);}
  return preview(batch);
 }
 if(command==='approve'||command==='reject'){
  const batch=readJSON(input),approval=reviewBatch(batch,{decision:command==='approve'?'APPROVED':'REJECTED',reviewer,note});
  writeJSON(stagingPath(output),approval);return approval;
 }
 if(command==='import'||command==='dry-run'){
  validateImportCatalog();
  const batch=readJSON(input),approval=readJSON(output),catalog=readJSON('rule-import/catalog.json'),registry=readJSON('src/rules-data/sourcebook-registry.json');
  const result=applyBatch(batch,approval,catalog,existingInventory(),registry,{dryRun:command==='dry-run'});
  if(command==='import'&&result.action!=='NOOP'){
   // Projection is written first. An interrupted second write fails the next build
   // closed on the hash comparison, rather than serving an unchecked catalog.
   writeJSON('src/rules-data/imported-rules.json',productionProjection(result.catalog,registry));writeJSON('rule-import/catalog.json',result.catalog);
  }
  return {action:result.action,revision:result.catalog.revision,added:result.added,preserved:result.preserved};
 }
 if(command==='rollback'){
  const catalog=rollback(readJSON('rule-import/catalog.json'),Number(input),{reviewer:output,note:reviewer}),registry=readJSON('src/rules-data/sourcebook-registry.json');
  writeJSON('src/rules-data/imported-rules.json',productionProjection(catalog,registry));writeJSON('rule-import/catalog.json',catalog);return {action:'ROLLED_BACK',revision:catalog.revision};
 }
 if(command==='verify')return validateImportCatalog();
 throw Error('Usage: preview|stage manifest [stage.json]; approve|reject stage.json receipt.json reviewer note; dry-run|import stage.json receipt.json; rollback revision reviewer note; verify');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}

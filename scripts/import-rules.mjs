import {pathToFileURL} from 'node:url';
import {assessBatch,preview} from './rule-import/pipeline.mjs';
import {applyBatch,rollback,recordReview} from './rule-import/catalog.mjs';
import {loadInputs,readJSON,writeJSON,existingInventory,validateImportCatalog,stagingPath,validatePendingInputs,projectCatalog} from './rule-import/io.mjs';
import {digest} from './rule-import/registry.mjs';
import {inventoryWithCatalog,validateHistory} from './rule-import/catalog.mjs';
import {withImportLock,commitTransaction,recoverTransaction} from './rule-import/transaction.mjs';
import {writeFeatRuntimeView,verifyFeatRuntimeView} from './rule-import/runtime-bindings.mjs';
export function main(args){return withImportLock(()=>run(args));}
function writeExports(catalog,projection){
 writeJSON('src/rules-data/imported-rules.json',projection);
 writeJSON('rule-import/catalog.json',catalog);
}
function run(args){
 const [command,input,output,reviewer,note]=args;
 if(command==='preview'||command==='stage'){
  validateImportCatalog();
  const batch=assessBatch(loadInputs(input,{bindManifest:true}));if(command==='stage'){if(!output)throw Error('Explicit staging output path required');writeJSON(stagingPath(output),batch);}
  return preview(batch);
 }
 if(command==='approve'||command==='reject'){
  // Withdrawal can repair a drifted reference. It still requires intact
  // snapshot exports, signed history and source evidence before authorization.
  validateImportCatalog({historicalReferences:command==='reject'});
  const batch=readJSON(input),catalog=readJSON('rule-import/catalog.json'),registry=readJSON('src/rules-data/sourcebook-registry.json');
  if(command==='approve')validatePendingInputs(batch);
  const current=batch.registryHash===digest(registry)&&batch.inventoryHash===digest(inventoryWithCatalog(existingInventory(),catalog));
  const retained=catalog.events.some(e=>e.evidence?.batch.batchHash===batch.batchHash)||(catalog.reviews||[]).some(r=>r.batchHash===batch.batchHash);
  if(!current&&(command==='approve'||!retained))throw Error('Review context changed; restage before approval');
  const result=recordReview(batch,{decision:command==='approve'?'APPROVED':'REJECTED',reviewer,note},catalog);
  // The receipt is a cache, never authority by itself. Write it first so a
  // failed receipt write cannot change the catalog. An interrupted operation
  // before snapshot commit leaves an unusable, unrecorded receipt.
  writeJSON(stagingPath(output),result.approval);
  if(result.action!=='NOOP'){
   const projection=projectCatalog(result.catalog,registry,existingInventory());
   commitTransaction(result.catalog,projection,()=>writeExports(result.catalog,projection));
  }
  validateImportCatalog();return result.approval;
 }
 if(command==='import'||command==='dry-run'){
  validateImportCatalog();
  const batch=readJSON(input),approval=readJSON(output),catalog=readJSON('rule-import/catalog.json'),registry=readJSON('src/rules-data/sourcebook-registry.json');
  validatePendingInputs(batch);
  const result=applyBatch(batch,approval,catalog,existingInventory(),registry,{dryRun:command==='dry-run'});
  if(command==='import'&&result.action!=='NOOP'){
   // Retain the exact supplied artifacts with the event. Authenticating their
   // semantics is the separate 21B gate.
   result.catalog.events.at(-1).evidence={batch,approval};
   const projection=projectCatalog(result.catalog,registry,existingInventory());
   commitTransaction(result.catalog,projection,()=>writeExports(result.catalog,projection));
   validateImportCatalog();
  }
  return {action:result.action,revision:result.catalog.revision,added:result.added,preserved:result.preserved};
 }
 if(command==='recover'){
  const revision=recoverTransaction(s=>{
   validateHistory(s.catalog);
   const projected=projectCatalog(s.catalog,readJSON('src/rules-data/sourcebook-registry.json'),existingInventory());
   if(digest(projected)!==digest(s.projection))throw Error('Recovery projection lacks authorized provenance');
   writeExports(s.catalog,s.projection);
  });
  validateImportCatalog();return {action:'RECOVERED',revision};
 }
 if(command==='rollback'){
  validateImportCatalog();
  const catalog=rollback(readJSON('rule-import/catalog.json'),Number(input),{reviewer:output,note:reviewer}),registry=readJSON('src/rules-data/sourcebook-registry.json');
  const projection=projectCatalog(catalog,registry,existingInventory());
  commitTransaction(catalog,projection,()=>writeExports(catalog,projection));
  validateImportCatalog();return {action:'ROLLED_BACK',revision:catalog.revision};
 }
 if(command==='verify')return validateImportCatalog();
 // Derived read-only runtime view (Version 22A). Never signs or imports.
 if(command==='bindings')return writeFeatRuntimeView();
 if(command==='verify-bindings')return verifyFeatRuntimeView();
 throw Error('Usage: preview|stage manifest [stage.json]; approve|reject stage.json receipt.json reviewer note; dry-run|import stage.json receipt.json; rollback revision reviewer note; recover; verify; bindings; verify-bindings');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}

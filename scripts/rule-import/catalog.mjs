import {validateRule} from './schemas.mjs';
import legacy from './legacy-pilot-catalog.json' with {type:'json'};
import {authorize,verifyAuthorization} from './authority.mjs';
import {validateCurrentSource} from './source-evidence.mjs';
import {digest,stable,text,filesOf} from './registry.mjs';
import {checkBatch,publicationErrors,semanticDefinition} from './pipeline.mjs';
export const emptyCatalog=()=>({schemaVersion:1,revision:0,rules:[],events:[]});
export function inventoryWithCatalog(existing,catalog){return [...existing,...catalog.rules.map(r=>({id:r.id,name:r.name,category:r.category,source:r.source,...(r.identity?{identity:r.identity}: {}),definition:semanticDefinition(r)}))];}
export function applyBatch(batch,approval,catalog,existing,registry,options={}){
 validateHistory(catalog);
 return applyReviewed(batch,approval,catalog,existing,registry,options);
}
function applyReviewed(batch,approval,catalog,existing,registry,{dryRun=true}={}){
 const authorization=verifyAuthorization(approval);
 if(authorization.schemaVersion!==2||authorization.catalogSchemaVersion!==1||authorization.action!=='RULE_BATCH_REVIEW')throw Error('Invalid approval lifecycle/version');

 checkBatch(batch);
 if(batch.registryHash!==digest(registry))throw Error('Source registry changed since preview; restage and review');
 if(approval?.batchHash!==batch.batchHash||approval.decision!=='APPROVED'||!text(approval.reviewer)||!text(approval.note))throw Error('Matching explicit approval required');
 if(catalog.events.some(e=>e.batchHash===batch.batchHash&&e.kind==='IMPORT'&&!catalog.events.some(r=>r.kind==='ROLLBACK'&&r.targetRevision===e.revision)))return {action:'NOOP',catalog,added:[],preserved:batch.entries.map(e=>e.record.id)};
 if(approval.catalogHash!==digest(catalog))throw Error('Approval belongs to a different catalog history; review again');
 if(digest(inventoryWithCatalog(existing,catalog))!==batch.inventoryHash)throw Error('Catalog changed since preview; restage and review');
 const added=[],preserved=[];
 for(const e of batch.entries){
  (e.action==='NOOP'?preserved:added).push(e.record.id);
 }
 const next=structuredClone(catalog),before=structuredClone(catalog.rules);
 for(const e of batch.entries.filter(e=>e.action==='ADD'))next.rules.push({...structuredClone(e.record),importState:'IMPORTED',sourceStatus:'SOURCE_VERIFIED',approval:structuredClone(approval),engineStatus:'NOT_INTEGRATED'});
 next.revision++;
 next.events.push({kind:'IMPORT',revision:next.revision,batchHash:batch.batchHash,approval:structuredClone(approval),evidence:{batch:structuredClone(batch),approval:structuredClone(approval)},added,preserved,stageResults:batch.entries.map(e=>({id:e.record.id,state:e.action==='NOOP'?'EXISTING_PRESERVED':'IMPORTED',steps:[...e.steps.slice(0,8),{stage:'REVIEW',status:'PASSED',errors:[]},{stage:'APPROVED_IMPORT',status:'PASSED',errors:[]}]})),beforeRules:before});
 return {action:dryRun?'DRY_RUN':'IMPORTED',catalog:dryRun?catalog:next,proposedCatalog:next,added,preserved};
}
export function rollback(catalog,targetRevision,{reviewer,note}){
 validateHistory(catalog);
 if(!text(reviewer)||!text(note))throw Error('Rollback requires reviewer and reason');
 const last=catalog.events.at(-1);
 if(last?.kind!=='IMPORT'||last.revision!==targetRevision)throw Error('Only the latest import can be rolled back; later changes require review');
 const event=authorize({schemaVersion:2,kind:'ROLLBACK',revision:catalog.revision+1,targetRevision,reviewer,note,catalogHash:digest(catalog)});
 return {...structuredClone(catalog),revision:catalog.revision+1,rules:structuredClone(last.beforeRules),events:[...structuredClone(catalog.events),event]};
}
export function validateHistory(catalog){
 if(catalog?.schemaVersion!==1||!Array.isArray(catalog.rules)||!Array.isArray(catalog.events)||!Number.isInteger(catalog.revision))throw Error('Invalid catalog schema/version');
 let current=emptyCatalog(),offset=0;
 // The reviewed, no-addition historical pilot is a pinned checkpoint, not a
 // signing grant for legacy receipts or arbitrary earlier catalogs.
 if(catalog.events.length&&stable(catalog.events[0])===stable(legacy.events[0])){
  current=structuredClone(legacy);offset=legacy.events.length;
 }
 for(const event of catalog.events.slice(offset)){
  if(event.kind==='IMPORT'){
   const {batch,approval}=event.evidence||{};
   if(!batch||stable(approval)!==stable(event.approval))throw Error('Missing or mismatched retained approval evidence');
   const inventory=batch.evidence?.inventory;
   if(!Array.isArray(inventory))throw Error('Missing historical inventory');
   const existing=inventory.slice(0,inventory.length-current.rules.length);
   const expected=applyReviewed(batch,approval,current,existing,batch.evidence.registry,{dryRun:false});
   if(expected.action!=='IMPORTED'||stable(expected.catalog.events.at(-1))!==stable(event))throw Error('Import event does not match authorized transition');
   current=expected.catalog;
  }else if(event.kind==='ROLLBACK'){
   verifyAuthorization(event);
   const last=current.events.at(-1);
   const {authorization,authorizationContext,...body}=event;
   const expected={schemaVersion:2,kind:'ROLLBACK',revision:current.revision+1,targetRevision:last?.revision,reviewer:event.reviewer,note:event.note,catalogHash:digest(current)};
   if(last?.kind!=='IMPORT'||stable(body)!==stable(expected)||!text(event.reviewer)||!text(event.note))throw Error('Invalid rollback history');
   current={...current,revision:event.revision,rules:structuredClone(last.beforeRules),events:[...current.events,structuredClone(event)]};
  }else throw Error('Unsupported catalog event');
 }
 if(stable(current)!==stable(catalog))throw Error('Catalog differs from authorized event reconstruction');
 return current;
}
export function productionProjection(catalog,registry){
 validateHistory(catalog);
 const rules=[];
 for(const r of catalog.rules){
  const {importState,sourceStatus,approval,engineStatus,...record}=r;
  validateCurrentSource(record,registry,filesOf);
  if(validateRule(record).length)throw Error('Invalid approved catalog schema');
  if(r.importState!=='IMPORTED'||r.sourceStatus!=='SOURCE_VERIFIED'||r.approval?.decision!=='APPROVED')throw Error('Unapproved/unpublishable catalog record');
  // Mechanical approval does not establish rights to put a record into a web bundle.
  // Held records remain in the local approved catalog, never in this projection.
  const origin=catalog.events.find(e=>e.kind==='IMPORT'&&e.added.includes(r.id));
  if(!origin?.evidence?.batch)throw Error('Projected rule has no authorized source history');
  if(publicationErrors(r,registry).length||publicationErrors(r,origin.evidence.batch.evidence.registry).length)continue;
  // Source text, extraction documents, private reviews and proposed scripts never ship.
  const {identityEvidence,...publicSource}=r.source;
  rules.push({id:r.id,name:r.name,category:r.category,ruleSet:r.ruleSet,source:publicSource,mechanics:r.mechanics,dependencies:r.dependencies,prerequisites:r.prerequisites,exceptions:r.exceptions,relatedRules:r.relatedRules,errataRefs:r.errataRefs,sourceStatus:'SOURCE_VERIFIED',implementation:{status:'NOT_INTEGRATED',adapters:[]},licensing:r.licensing});
 }
 return {schemaVersion:1,revision:catalog.revision,rules};
}
export function sameProjection(a,b){return stable(a)===stable(b);}

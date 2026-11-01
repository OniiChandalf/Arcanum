import {validateRule} from './schemas.mjs';
import {digest,stable,text} from './registry.mjs';
import {checkBatch,publicationErrors,semanticDefinition} from './pipeline.mjs';
export const emptyCatalog=()=>({schemaVersion:1,revision:0,rules:[],events:[]});
export function inventoryWithCatalog(existing,catalog){return [...existing,...catalog.rules.map(r=>({id:r.id,definition:semanticDefinition(r)}))];}
export function applyBatch(batch,approval,catalog,existing,registry,{dryRun=true}={}){
 checkBatch(batch);
 if(batch.registryHash!==digest(registry))throw Error('Source registry changed since preview; restage and review');
 if(approval?.batchHash!==batch.batchHash||approval.decision!=='APPROVED'||!text(approval.reviewer)||!text(approval.note))throw Error('Matching explicit approval required');
 if(catalog.events.some(e=>e.batchHash===batch.batchHash&&e.kind==='IMPORT'&&!catalog.events.some(r=>r.kind==='ROLLBACK'&&r.targetRevision===e.revision)))return {action:'NOOP',catalog,added:[],preserved:batch.entries.map(e=>e.record.id)};
 if(digest(inventoryWithCatalog(existing,catalog))!==batch.inventoryHash)throw Error('Catalog changed since preview; restage and review');
 const added=[],preserved=[];
 for(const e of batch.entries){
  (e.action==='NOOP'?preserved:added).push(e.record.id);
 }
 const next=structuredClone(catalog),before=structuredClone(catalog.rules);
 for(const e of batch.entries.filter(e=>e.action==='ADD'))next.rules.push({...structuredClone(e.record),importState:'IMPORTED',sourceStatus:'SOURCE_VERIFIED',approval:structuredClone(approval),engineStatus:'NOT_INTEGRATED'});
 next.revision++;
 next.events.push({kind:'IMPORT',revision:next.revision,batchHash:batch.batchHash,approval:structuredClone(approval),added,preserved,stageResults:batch.entries.map(e=>({id:e.record.id,state:e.action==='NOOP'?'EXISTING_PRESERVED':'IMPORTED',steps:[...e.steps.slice(0,8),{stage:'REVIEW',status:'PASSED',errors:[]},{stage:'APPROVED_IMPORT',status:'PASSED',errors:[]}]})),beforeRules:before});
 return {action:dryRun?'DRY_RUN':'IMPORTED',catalog:dryRun?catalog:next,proposedCatalog:next,added,preserved};
}
export function rollback(catalog,targetRevision,{reviewer,note}){
 if(!text(reviewer)||!text(note))throw Error('Rollback requires reviewer and reason');
 const last=catalog.events.at(-1);
 if(last?.kind!=='IMPORT'||last.revision!==targetRevision)throw Error('Only the latest import can be rolled back; later changes require review');
 return {...structuredClone(catalog),revision:catalog.revision+1,rules:structuredClone(last.beforeRules),events:[...structuredClone(catalog.events),{kind:'ROLLBACK',revision:catalog.revision+1,targetRevision,reviewer,note}]};
}
export function productionProjection(catalog,registry){
 const rules=[];
 for(const r of catalog.rules){
  const {importState,sourceStatus,approval,engineStatus,...record}=r;
  if(validateRule(record).length)throw Error('Invalid approved catalog schema');
  if(r.importState!=='IMPORTED'||r.sourceStatus!=='SOURCE_VERIFIED'||r.approval?.decision!=='APPROVED')throw Error('Unapproved/unpublishable catalog record');
  // Mechanical approval does not establish rights to put a record into a web bundle.
  // Held records remain in the local approved catalog, never in this projection.
  if(publicationErrors(r,registry).length)continue;
  // Source text, extraction documents, private reviews and proposed scripts never ship.
  rules.push({id:r.id,name:r.name,category:r.category,ruleSet:r.ruleSet,source:r.source,mechanics:r.mechanics,dependencies:r.dependencies,prerequisites:r.prerequisites,exceptions:r.exceptions,relatedRules:r.relatedRules,errataRefs:r.errataRefs,sourceStatus:'SOURCE_VERIFIED',implementation:{status:'NOT_INTEGRATED',adapters:[]},licensing:r.licensing});
 }
 return {schemaVersion:1,revision:catalog.revision,rules};
}
export function sameProjection(a,b){return stable(a)===stable(b);}

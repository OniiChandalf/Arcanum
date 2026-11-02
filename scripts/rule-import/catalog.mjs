import {validateRule} from './schemas.mjs';
import legacy from './legacy-pilot-catalog.json' with {type:'json'};
import {authorize,verifyAuthorization} from './authority.mjs';
import {validateCurrentSource,sourceLineage} from './source-evidence.mjs';
import {digest,stable,text,filesOf,validateRegistry} from './registry.mjs';
import {checkBatch,publicationErrors,semanticDefinition} from './pipeline.mjs';
import {createIdentityIndex,identityOf,acquisitionErrors,assertIdentityOwnership} from './identity.mjs';
import {currentReferenceBindings} from './current-references.mjs';
import {recordKey,bindingOf,sameBinding,generationHash,createReview,verifyReviewTransition,assertApprovalLifecycle,importWithdrawn} from './review-history.mjs';
export const emptyCatalog=()=>({schemaVersion:1,revision:0,rules:[],events:[]});
export function inventoryWithCatalog(existing,catalog){return [...existing,...catalog.rules.map(r=>({id:r.id,name:r.name,category:r.category,source:r.source,...(r.identity?{identity:r.identity}: {}),definition:semanticDefinition(r)}))];}
export function applyBatch(batch,approval,catalog,existing,registry,options={}){
 if(batch?.schemaVersion!==3)throw Error('Legacy stage needs manifest-bound restaging and review');
 validateCurrentReferences(catalog,existing);
 const result=applyReviewed(batch,approval,catalog,existing,registry,options);
 if(result.proposedCatalog)validateCurrentReferences(result.proposedCatalog,existing);
 return result;
}
function applyReviewed(batch,approval,catalog,existing,registry,{dryRun=true}={}){
 const authorization=verifyAuthorization(approval);
 if(![2,3].includes(authorization.schemaVersion)||authorization.catalogSchemaVersion!==1||authorization.action!=='RULE_BATCH_REVIEW')throw Error('Invalid approval lifecycle/version');

 checkBatch(batch);
 if(batch.registryHash!==digest(registry))throw Error('Source registry changed since preview; restage and review');
 if(approval?.batchHash!==batch.batchHash||approval.decision!=='APPROVED'||!text(approval.reviewer)||!text(approval.note))throw Error('Matching explicit approval required');
 assertApprovalLifecycle(batch,approval,catalog);
 const active=catalog.events.some(e=>e.batchHash===batch.batchHash&&e.kind==='IMPORT'&&!importWithdrawn(e,catalog.reviews||[])&&!catalog.events.some(r=>r.kind==='ROLLBACK'&&r.targetRevision===e.revision)&&e.added.every(id=>catalog.rules.some(r=>r.id===id&&stable(r.approval)===stable(e.approval))));
 if(active)return {action:'NOOP',catalog,added:[],preserved:batch.entries.map(e=>e.record.id)};
 if((approval.schemaVersion===3?approval.generationHash:approval.catalogHash)!==generationHash(catalog))throw Error('Approval belongs to a different catalog history; review again');
 if(digest(inventoryWithCatalog(existing,catalog))!==batch.inventoryHash)throw Error('Catalog changed since preview; restage and review');
 const added=[],preserved=[];
 for(const e of batch.entries){
  (e.action==='NOOP'?preserved:added).push(e.record.id);
 }
 const next=structuredClone(catalog),before=structuredClone(catalog.rules);
 for(const e of batch.entries.filter(e=>e.action==='ADD'))next.rules.push({...structuredClone(e.record),importState:'IMPORTED',sourceStatus:'SOURCE_VERIFIED',approval:structuredClone(approval),engineStatus:'NOT_INTEGRATED'});
 assertIdentityOwnership(next.rules,existing);
 next.revision++;
 next.events.push({kind:'IMPORT',revision:next.revision,batchHash:batch.batchHash,approval:structuredClone(approval),evidence:{batch:structuredClone(batch),approval:structuredClone(approval)},added,preserved,stageResults:batch.entries.map(e=>({id:e.record.id,state:e.action==='NOOP'?'EXISTING_PRESERVED':'IMPORTED',steps:[...e.steps.slice(0,8),{stage:'REVIEW',status:'PASSED',errors:[]},{stage:'APPROVED_IMPORT',status:'PASSED',errors:[]}]})),beforeRules:before});
 return {action:dryRun?'DRY_RUN':'IMPORTED',catalog:dryRun?catalog:next,proposedCatalog:next,added,preserved};
}
export function rollback(catalog,targetRevision,{reviewer,note}){
 const state=replayHistory(catalog);
 if(!text(reviewer)||!text(note))throw Error('Rollback requires reviewer and reason');
 const last=catalog.events.at(-1);
 if(last?.kind!=='IMPORT'||last.revision!==targetRevision)throw Error('Only the latest import can be rolled back; later changes require review');
 const event=authorize({schemaVersion:2,kind:'ROLLBACK',revision:catalog.revision+1,targetRevision,reviewer,note,catalogHash:digest(catalog)});
 applyRollback(state,event);return state.catalog;
}
// A review is an ordered signed decision in the same authoritative snapshot.
// Import/rollback revisions retain their existing meaning and numbering.
export function recordReview(batch,details,catalog){
 const state=replayHistory(catalog);
 if(details.decision==='APPROVED'){
  const inventory=batch.evidence?.inventory;
  if(!Array.isArray(inventory)||inventory.length<catalog.rules.length||digest(inventoryWithCatalog(inventory.slice(0,inventory.length-catalog.rules.length),catalog))!==batch.inventoryHash)throw Error('Review inventory changed; restage before approval');
 }
 const approval=createReview(batch,details,catalog);
 if(stable(catalog.reviews?.at(-1))===stable(approval))return {catalog,approval,action:'NOOP'};
 applyReview(state,approval);
 return {catalog:state.catalog,approval,action:'REVIEWED'};
}
const originToken=(event,key)=>event.revision+'\0'+key;
function removeWithdrawn(state){
 state.catalog.rules=state.catalog.rules.filter(rule=>{
  const key=recordKey(rule),origin=state.origins.get(key);
  if(!origin)throw Error('Active record has no introducing import generation');
  if(!state.withdrawn.has(originToken(origin,key)))return true;
  state.origins.delete(key);return false;
 });
}
function applyReview(state,review){
 verifyReviewTransition(review,state.catalog);
 if(review.decision==='REJECTED'){
  // Withdraw every earlier generation of the exact reviewed payload, including
  // rolled-back generations, without touching a different definition of its ID.
  for(const event of state.catalog.events.filter(e=>e.kind==='IMPORT'))for(const entry of event.evidence?.batch.entries||[]){
   const key=recordKey(entry.record);
   const binding=bindingOf(entry.record);
   if(event.added.includes(entry.record.id)&&review.bindings.some(b=>sameBinding(b,binding)))state.withdrawn.add(originToken(event,key));
  }
 }
 state.catalog={...state.catalog,reviews:[...state.catalog.reviews||[],structuredClone(review)]};
 removeWithdrawn(state);
}
function applyRollback(state,event){
 verifyAuthorization(event);
 const current=state.catalog,last=current.events.at(-1);
 const {authorization,authorizationContext,...body}=event;
 const expected={schemaVersion:2,kind:'ROLLBACK',revision:current.revision+1,targetRevision:last?.revision,reviewer:event.reviewer,note:event.note,catalogHash:digest(current)};
 if(last?.kind!=='IMPORT'||stable(body)!==stable(expected)||!text(event.reviewer)||!text(event.note))throw Error('Invalid rollback history');
 const origins=state.beforeOrigins.get(last.revision);
 if(!origins)throw Error('Missing rollback generation');
 state.origins=new Map(origins);
 state.catalog={...current,revision:event.revision,rules:structuredClone(last.beforeRules),events:[...current.events,structuredClone(event)]};
 removeWithdrawn(state);
}
function dependencyKeys(record,index){
 const keys=new Set();
 function visit(node){
  if(!node)return;
  if(node.op==='all'||node.op==='any'){node.children.forEach(visit);return;}
  if(node.op==='feat')keys.add(recordKey(index.resolve(node.ids[0],'feat',node.name).entry));
  if(node.op==='reference')keys.add(recordKey(index.resolve(node.ref).entry));
 }
 visit(record.prerequisites);
 for(const ref of record.dependencies||[])if(typeof ref!=='object'||ref.kind!=='advisory')keys.add(recordKey(index.resolve(ref).entry));
 return keys;
}
function replayHistory(catalog){
 if(catalog?.schemaVersion!==1||!Array.isArray(catalog.rules)||!Array.isArray(catalog.events)||!Number.isInteger(catalog.revision))throw Error('Invalid catalog schema/version');
 if(catalog.reviews!==undefined&&!Array.isArray(catalog.reviews))throw Error('Invalid review history');
 let current=emptyCatalog(),offset=0;
 // The reviewed, no-addition historical pilot is a pinned checkpoint, not a
 // signing grant for legacy receipts or arbitrary earlier catalogs.
 if(catalog.events.length&&stable(catalog.events[0])===stable(legacy.events[0])){
  current=structuredClone(legacy);offset=legacy.events.length;
 }
 const state={catalog:current,origins:new Map(),beforeOrigins:new Map(),withdrawn:new Set(),dependencies:new Map()};
 // The pinned legacy import added no records; its preceding origin map is
 // exactly empty, but remains a valid latest-import rollback target.
 if(offset)state.beforeOrigins.set(legacy.revision,new Map());
 const reviews=catalog.reviews||[];let reviewIndex=0;
 function replayReviews(){
  while(reviewIndex<reviews.length&&reviews[reviewIndex]?.catalogRevision===state.catalog.revision)applyReview(state,reviews[reviewIndex++]);
  if(reviewIndex<reviews.length&&(!Number.isInteger(reviews[reviewIndex]?.catalogRevision)||reviews[reviewIndex].catalogRevision<state.catalog.revision))throw Error('Review history has invalid generation order');
 }
 for(const event of catalog.events.slice(offset)){
  replayReviews();current=state.catalog;
  if(event.kind==='IMPORT'){
   const {batch,approval}=event.evidence||{};
   if(!batch||stable(approval)!==stable(event.approval))throw Error('Missing or mismatched retained approval evidence');
   const inventory=batch.evidence?.inventory;
   if(!Array.isArray(inventory))throw Error('Missing historical inventory');
   const existing=inventory.slice(0,inventory.length-current.rules.length);
   const expected=applyReviewed(batch,approval,current,existing,batch.evidence.registry,{dryRun:false});
   if(expected.action!=='IMPORTED'||stable(expected.catalog.events.at(-1))!==stable(event))throw Error('Import event does not match authorized transition');
   state.beforeOrigins.set(event.revision,new Map(state.origins));
   const index=createIdentityIndex(inventory,batch.entries.map(e=>e.record));
   for(const entry of batch.entries.filter(e=>event.added.includes(e.record.id)))state.origins.set(recordKey(entry.record),event);
   for(const entry of batch.entries.filter(e=>event.added.includes(e.record.id))){
    const token=originToken(event,recordKey(entry.record));
    state.dependencies.set(token,new Set([...dependencyKeys(entry.record,index)].filter(key=>state.origins.has(key)).map(key=>originToken(state.origins.get(key),key))));
   }
   state.catalog=expected.catalog;
  }else if(event.kind==='ROLLBACK'){
   applyRollback(state,event);
  }else throw Error('Unsupported catalog event');
 }
 replayReviews();
 if(reviewIndex!==reviews.length)throw Error('Review history refers to an unavailable catalog generation');
 if(stable(state.catalog)!==stable(catalog))throw Error('Catalog differs from authorized event reconstruction');
 return state;
}
export function validateHistory(catalog){return replayHistory(catalog).catalog;}
export function validateCurrentReferences(catalog,existing){
 const state=replayHistory(catalog),held=new Set(state.withdrawn);
 // A retained dependent of a withdrawn generation stays held. A newly
 // approved replacement does not silently rebind the dependent's evidence.
 let changed=true;
 while(changed){changed=false;for(const [token,deps] of state.dependencies)if(!held.has(token)&&[...deps].some(dep=>held.has(dep))){held.add(token);changed=true;}}
 if(existing===undefined){
  const last=catalog.events.findLast(e=>e.kind==='IMPORT'&&e.evidence?.batch);
  const inventory=last?.evidence.batch.evidence.inventory||[];
  existing=inventory.slice(0,inventory.length-(last?.beforeRules.length||0));
 }
 assertIdentityOwnership(catalog.rules,existing);
 const current=createIdentityIndex(inventoryWithCatalog(existing,catalog));
 const active=catalog.rules.filter(r=>!held.has(originToken(state.origins.get(recordKey(r)),recordKey(r))));
 const cycles=acquisitionErrors(active,current);
 const bindings=new Map();
 for(const rule of active){
  if(cycles.has(rule.id))throw Error(cycles.get(rule.id).join('; '));
  bindings.set(recordKey(rule),currentReferenceBindings(rule,state.origins.get(recordKey(rule)),current,state.origins));
 }
 return {...state,held,bindings};
}
export function productionProjection(catalog,registry,existing,{verifySourceFiles}={}){
 const registryErrors=validateRegistry(registry);if(registryErrors.length)throw Error(registryErrors.join('; '));
 const state=validateCurrentReferences(catalog,existing),held=state.held;
 const rules=[];
 for(const r of catalog.rules){
  const {importState,sourceStatus,approval,engineStatus,...record}=r;
  if(validateRule(record).length)throw Error('Invalid approved catalog schema');
  if(r.importState!=='IMPORTED'||r.sourceStatus!=='SOURCE_VERIFIED'||r.approval?.decision!=='APPROVED')throw Error('Unapproved/unpublishable catalog record');
  // Mechanical approval does not establish rights to put a record into a web bundle.
  // Held records remain in the local approved catalog, never in this projection.
  const origin=state.origins.get(recordKey(r));
  if(!origin?.evidence?.batch)throw Error('Projected rule has no authorized source history');
  validateCurrentSource(record,registry,filesOf,origin.evidence.batch.evidence.registry);
  verifySourceFiles?.(record,origin.evidence.batch);
  if(held.has(originToken(origin,recordKey(r))))continue;
  if(publicationErrors(r,registry).length||publicationErrors(r,origin.evidence.batch.evidence.registry).length)continue;
  // Source text, extraction documents, private reviews and proposed scripts never ship.
  const {identityEvidence,...publicSource}=r.source;
  const {category,...canonical}=identityOf(r);
  const identity=r.identity||{...canonical,aliases:[],names:[]};
  const manifest=origin.evidence.batch.evidence.manifest;
  const lineage=sourceLineage(record,origin.evidence.batch.evidence.registry,filesOf);
  const sourceEvidence={lineage,artifacts:lineage.documents.map(d=>({fileId:d.fileId,format:origin.evidence.batch.evidence.documents[d.fileId]?.format??null,verification:'RETAINED_APPROVAL_BYTES'})),currentExternalBytes:'NOT_ATTESTED_BY_PROJECTION',extraction:{method:r.extraction.method,toolVersion:r.extraction.toolVersion??null},manifest:manifest?{schemaVersion:manifest.schemaVersion,generation:origin.evidence.batch.manifestHash}: {schemaVersion:null,generation:null,status:'LEGACY_UNRECORDED'}};
  rules.push({id:r.id,name:r.name,category:r.category,ruleSet:r.ruleSet,identity:structuredClone(identity),provenance:{importRevision:origin.revision,batchHash:origin.batchHash,approvalHash:digest(origin.approval),recordHash:bindingOf(record).ruleHash,sourceEvidence},references:state.bindings.get(recordKey(r)),source:publicSource,mechanics:r.mechanics,dependencies:r.dependencies,prerequisites:r.prerequisites,exceptions:r.exceptions,relatedRules:r.relatedRules,errataRefs:r.errataRefs,sourceStatus:'SOURCE_VERIFIED',implementation:{status:'NOT_INTEGRATED',adapters:[]},licensing:r.licensing});
 }
 // Approval-only commits and withdrawals can change state without an import
 // revision. Consumers must identify the generation by this complete pair.
 return {schemaVersion:1,revision:catalog.revision,...(catalog.reviews?{reviewSequence:catalog.reviews.length}:{}),rules};
}
export function sameProjection(a,b){return stable(a)===stable(b);}

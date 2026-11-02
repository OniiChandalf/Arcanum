import {createIdentityIndex,identityLabelErrors,referenceDefinition,identityOf} from './identity.mjs';
import {digest} from './registry.mjs';

// Historical replay authenticates what was approved. This second check binds
// that decision to the catalog definitions actually available for delivery.
export function currentReferenceBindings(record,origin,currentIndex,origins){
 const batch=origin.evidence.batch;
 const historical=createIdentityIndex(batch.evidence.inventory,batch.entries.map(e=>e.record));
 const bindings=new Map();
 function check(ref,category,name){
  const before=historical.resolve(ref,category,name);
  const now=currentIndex.resolve(ref,category,name);
  const beforeHash=digest(referenceDefinition(before.entry));
  const currentHash=digest(referenceDefinition(now.entry));
  if(before.key!==now.key||beforeHash!==currentHash)throw Error('Referenced definition changed since approval: '+record.id+' -> '+(typeof ref==='string'?ref:ref.id));
  const targetOrigin=origins.get(now.entry.category+'\0'+now.entry.id);
  bindings.set(now.key,{id:now.entry.id,identity:identityOf(now.entry),definitionHash:currentHash,...(targetOrigin?{importRevision:targetOrigin.revision,approvalHash:digest(targetOrigin.approval)}:{})});
 }
 function visit(node){
  if(!node)return;
  if(node.op==='all'||node.op==='any'){node.children.forEach(visit);return;}
  if(node.op==='feat')for(const id of node.ids)check(id,'feat',node.name);
  if(node.op==='reference')check(node.ref);
 }
 const collisions=identityLabelErrors(record,currentIndex.entries);
 if(collisions.length)throw Error(collisions.join('; '));
 visit(record.prerequisites);
 for(const ref of record.dependencies||[])if(typeof ref!=='object'||ref.kind!=='advisory')check(ref);
 return [...bindings.values()].sort((a,b)=>JSON.stringify(a.identity).localeCompare(JSON.stringify(b.identity)));
}

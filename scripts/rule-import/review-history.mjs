import {authorize,verifyAuthorization} from './authority.mjs';
import {digest,stable,text,isHash} from './registry.mjs';
import {checkBatch,ruleHash,sourceFingerprint} from './pipeline.mjs';
import {ruleCategories} from './identity.mjs';

export const recordKey=record=>record.category+'\0'+record.id;
export const bindingOf=record=>({id:record.id,category:record.category,ruleHash:ruleHash(record),sourceFingerprint:sourceFingerprint(record)});
export const sameBinding=(a,b)=>recordKey(a)===recordKey(b)&&a.ruleHash===b.ruleHash&&a.sourceFingerprint===b.sourceFingerprint;
// Reviews do not change the catalog generation. Disjoint decisions therefore
// need not invalidate each other, while each signature still binds the full
// preceding catalog and review chain separately.
export function generationHash(catalog){const {reviews,...generation}=catalog;return digest(generation);}
export function batchBindings(batch){
 const {batchHash,...body}=batch||{};
 if(![2,3].includes(batch?.schemaVersion)||!isHash(batchHash)||digest(body)!==batchHash||!Array.isArray(batch.entries)||!batch.entries.length)throw Error('Invalid staged review evidence');
 return batch.entries.map(({record})=>{
  if(!text(record?.id)||!ruleCategories.includes(record?.category)||!record.source)throw Error('Review needs exact typed rule identities and sources');
  return bindingOf(record);
 });
}
function reviewBody(catalog,{batchHash,bindings,decision,reviewer,note}){
 if(!isHash(batchHash)||!['APPROVED','REJECTED'].includes(decision)||!text(reviewer)||!text(note)||!Array.isArray(bindings)||!bindings.length)throw Error('Incomplete authorized review action');
 for(const b of bindings)if(!b||Object.keys(b).sort().join(',')!=='category,id,ruleHash,sourceFingerprint'||!text(b.id)||!ruleCategories.includes(b.category)||!isHash(b.ruleHash)||!isHash(b.sourceFingerprint))throw Error('Invalid review rule/source bindings');
 const reviews=catalog.reviews||[];
 return {schemaVersion:3,action:'RULE_BATCH_REVIEW',catalogSchemaVersion:1,catalogHash:digest(catalog),generationHash:generationHash(catalog),catalogRevision:catalog.revision,reviewSequence:reviews.length+1,previousReviewHash:reviews.length?digest(reviews.at(-1)):null,batchHash,bindings,decision,reviewer,note};
}
export function createReview(batch,details,catalog){
 const bindings=batchBindings(batch);
 if(details.decision==='APPROVED')checkBatch(batch,{requireManifest:true});
 const last=catalog.reviews?.at(-1);
 // Retry an acknowledged or recovered identical decision without a new action.
 if(last&&last.catalogRevision===catalog.revision&&last.batchHash===batch.batchHash&&last.decision===details.decision&&last.reviewer===details.reviewer&&last.note===details.note&&stable(last.bindings)===stable(bindings))return last;
 return authorize(reviewBody(catalog,{...details,batchHash:batch.batchHash,bindings}));
}
export function verifyReviewTransition(review,catalog){
 const {authorizationContext,...body}=verifyAuthorization(review);
 const expected=reviewBody(catalog,review);
 if(stable(body)!==stable(expected))throw Error('Review history is missing, reordered or belongs to another catalog generation');
}
export function assertApprovalLifecycle(batch,approval,catalog){
 const reviews=catalog.reviews||[],bindings=batchBindings(batch);
 if(approval.schemaVersion===3){
  if(!Number.isInteger(approval.reviewSequence)||stable(reviews[approval.reviewSequence-1])!==stable(approval)||stable(bindings)!==stable(approval.bindings))throw Error('Approval action is not retained in authorized review history');
 }else if(approval.schemaVersion!==2)throw Error('Invalid approval lifecycle/version');
 for(const binding of bindings){
  // Rejection invalidates earlier admission authority for the typed ID;
  // approval supersession is payload-specific. Withdrawal of already
  // committed content is separately limited to the exact signed binding.
  const last=reviews.findLast(r=>r.bindings.some(b=>recordKey(b)===recordKey(binding)&&(r.decision==='REJECTED'||sameBinding(b,binding))));
  if(last&&(last.decision!=='APPROVED'||stable(last)!==stable(approval)))throw Error('Approval was rejected, revoked or superseded; an explicit new recorded review is required');
 }
}
export function importWithdrawn(event,reviews){
 return reviews.some(review=>review.decision==='REJECTED'&&review.catalogRevision>=event.revision&&event.evidence?.batch.entries.some(e=>review.bindings.some(b=>sameBinding(b,bindingOf(e.record)))));
}

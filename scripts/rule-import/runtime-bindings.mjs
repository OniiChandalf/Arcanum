// Version 22A · offline derivation of the read-only feat runtime view.
//
// Operator-side only (Node, signed history, source bytes). The resulting view
// is sanitized: no source text, reviewer notes, signatures, keys or private
// evidence. It grants nothing by itself; the build re-derives it from the
// authorized catalog and refuses a committed view that differs.
//
// A binding requires, per exact allowlisted ID:
// 1. a retained, schema-3, file-bound IMPORT event that preserved the ID as a
//    verified NOOP comparison and has not been rolled back;
// 2. that event's signed approval is still the latest recorded decision for
//    the typed ID (no later rejection, supersession or withdrawal);
// 3. the reviewed record matches the allowlisted operation/stat/value/type/
//    owner exactly, with a verified null prerequisite and no exceptions;
// 4. today's legacy owner is the unique typed entry, its definition equals
//    the reviewed record and its full catalog entry is byte-identical to the
//    one in the reviewed inventory;
// 5. source identity, lineage, retained source bytes and publication rights
//    are still valid against today's registry.
// Anything else is held with a reason. The pinned legacy checkpoint alone is
// never binding authority.
import {validateCurrentReferences} from './catalog.mjs';
import {generationHash,recordKey,bindingOf,sameBinding,importWithdrawn} from './review-history.mjs';
import {publicationErrors,ruleHash} from './pipeline.mjs';
import {validateCurrentSource} from './source-evidence.mjs';
import fs from 'node:fs';
import {digest,stable,filesOf,sha256} from './registry.mjs';
import {readJSON,writeJSON,localPath,existingInventory,validateImportCatalog,verifyManifestSourcePaths} from './io.mjs';
import {withImportLock} from './transaction.mjs';
import {FEAT_RUNTIME_ALLOWLIST,FEAT_RUNTIME_VIEW_KIND,FEAT_RUNTIME_VIEW_SCHEMA,FEAT_RUNTIME_VERIFICATION,validateFeatRuntimeView} from '../../src/engine/feat-runtime.js';

export const FEAT_RUNTIME_VIEW_PATH='src/rules-data/feat-runtime-bindings.json';

class Hold extends Error{constructor(code,reason){super(reason);this.code=code;}}
const hold=(code,reason)=>{throw new Hold(code,reason);};

function expectedMechanics(a){return {featType:a.featType,fighterBonus:a.fighterBonus,benefits:[{kind:'modifier',operation:'add',stat:a.stat,value:a.value,type:a.type,sourceId:a.ownerId}]};}

function checkShape(record,allowed){
 const extra=Object.keys(record.mechanics||{}).filter(k=>!['featType','fighterBonus','benefits'].includes(k));
 if(record.category!=='feat'||record.ruleSet!=='dnd-3.5'||record.name!==allowed.name)hold('UNSUPPORTED_MECHANICS','Reviewed record identity differs from the allowlisted feat.');
 if(record.prerequisites!==null)hold('UNSUPPORTED_MECHANICS','Only a verified null prerequisite is supported by this adapter.');
 if(!Array.isArray(record.exceptions)||record.exceptions.length||!Array.isArray(record.dependencies)||record.dependencies.length||(record.errataRefs||[]).length||(record.relatedRules||[]).length)hold('UNSUPPORTED_MECHANICS','Exceptions, dependencies, errata or related rules are outside the supported scope.');
 if(extra.length||stable(record.mechanics)!==stable(expectedMechanics(allowed)))hold('UNSUPPORTED_MECHANICS','Reviewed mechanics differ from the exact allowlisted effect owner.');
}

function checkOwner(record,existing,reviewedInventory){
 const owners=existing.filter(e=>e.id===record.id);
 if(owners.length!==1)hold('OWNER_DRIFT','The current inventory has '+owners.length+' owners for this ID.');
 const owner=owners[0],def=owner.definition;
 if(owner.category!=='feat'||!def)hold('OWNER_DRIFT','The current owner is not a comparable typed feat definition.');
 for(const k of ['name','category','ruleSet','mechanics','prerequisites','exceptions'])if(stable(def[k])!==stable(record[k]))hold('OWNER_DRIFT','Current legacy definition differs from the reviewed record ('+k+').');
 const reviewed=(reviewedInventory||[]).filter(e=>e.id===record.id);
 if(reviewed.length!==1||reviewed[0].referenceHash!==owner.referenceHash)hold('OWNER_DRIFT','The current catalog entry changed since review; a new review is required.');
 return owner;
}

function deriveOne(allowed,catalog,registry,existing,options){
 const reviews=catalog.reviews||[];
 const rolledBack=new Set(catalog.events.filter(e=>e.kind==='ROLLBACK').map(e=>e.targetRevision));
 const candidates=catalog.events.filter(e=>e.kind==='IMPORT'&&(e.preserved||[]).includes(allowed.id)&&!rolledBack.has(e.revision));
 if(!candidates.length)hold('NO_PRESERVED_COMPARISON','No current import generation preserves this ID as a reviewed comparison.');
 const modern=candidates.filter(e=>e.approval?.schemaVersion===3&&e.evidence?.batch?.schemaVersion===3);
 if(!modern.length)hold('LEGACY_CHECKPOINT','Only the pinned historical checkpoint covers this ID; it confers no runtime authority.');
 const event=modern.at(-1),batch=event.evidence.batch;
 const entries=batch.entries.filter(x=>x.record?.id===allowed.id);
 if(entries.length!==1||event.added.includes(allowed.id))hold('AMBIGUOUS_EVIDENCE','The retained batch does not contain exactly one preserved comparison.');
 const entry=entries[0],record=entry.record,binding=bindingOf(record);
 if(modern.some(e=>e!==event&&e.evidence.batch.entries.some(x=>x.record?.id===allowed.id&&!sameBinding(bindingOf(x.record),binding))))hold('AMBIGUOUS_EVIDENCE','Different reviewed definitions of this ID remain in current history.');
 if(batch.evidence?.manifest?.input?.kind!=='file')hold('NOT_FILE_BOUND','The retained review is not bound to a file manifest.');
 if(entry.action!=='NOOP'||entry.state!=='SOURCE_VERIFIED'||entry.sourceStatus!=='SOURCE_VERIFIED')hold('AMBIGUOUS_EVIDENCE','The retained entry is not a verified NOOP comparison.');
 // Currency: the same rule assertApprovalLifecycle applies to admission.
 const last=reviews.findLast(r=>r.bindings.some(b=>recordKey(b)===recordKey(binding)&&(r.decision==='REJECTED'||sameBinding(b,binding))));
 if(event.approval.decision!=='APPROVED'||!last||stable(last)!==stable(event.approval)||importWithdrawn(event,reviews))hold('NOT_CURRENTLY_APPROVED','The approval was rejected, withdrawn or superseded by a later recorded review.');
 checkShape(record,allowed);
 const owner=checkOwner(record,existing,batch.evidence.inventory);
 try{
  validateCurrentSource(record,registry,filesOf,batch.evidence.registry);
  options.verifySourceFiles?.(record,batch);
 }catch(error){hold('SOURCE_DRIFT',error.message);}
 if(publicationErrors(record,registry).length||publicationErrors(record,batch.evidence.registry).length)hold('RIGHTS_UNRESOLVED','Publication rights for this source are unresolved.');
 const source=registry.sources.find(s=>s.id===record.source.bookId);
 const review=(batch.evidence.reviews||[]).find(r=>r.ruleHash===ruleHash(record));
 const cross=review?.crossCheck;
 // A sourcebook page is cited only when its retained fingerprint still
 // matches the extracted page today. Otherwise only the SRD section is cited.
 const crossCheck=cross&&options.verifyCrossCheck?.(cross)===true?{bookId:cross.bookId,pdfPage:cross.pdfPage,pageSha256:cross.pageSha256}:null;
 return {
  id:record.id,name:record.name,category:'feat',ruleSet:'dnd-3.5',
  effect:{consumer:allowed.consumer,stat:allowed.stat,operation:'add',value:allowed.value,type:allowed.type,ownerId:allowed.ownerId},
  selection:{featType:allowed.featType,fighterBonus:allowed.fighterBonus,prerequisites:'VERIFIED_NONE'},
  citation:{bookId:record.source.bookId,sourceTitle:source.title,section:record.source.section,anchor:record.source.anchor,sectionSha256:record.source.sectionSha256,crossCheck},
  verification:{status:FEAT_RUNTIME_VERIFICATION,pending:['sourcebook','errata']},
  provenance:{importRevision:event.revision,reviewSequence:event.approval.reviewSequence,batchHash:batch.batchHash,approvalHash:digest(event.approval),recordHash:binding.ruleHash,sourceFingerprint:binding.sourceFingerprint,manifestGeneration:batch.manifestHash,ownerReferenceHash:owner.referenceHash}
 };
}

// Pure apart from the optional verifier callbacks. Throws if history,
// signatures or global identity ownership are invalid (no view at all).
export function deriveFeatRuntimeView(catalog,registry,existing,options={}){
 validateCurrentReferences(catalog,existing);
 const bindings=[],held=[];
 for(const allowed of FEAT_RUNTIME_ALLOWLIST){
  try{bindings.push(deriveOne(allowed,catalog,registry,existing,options));}
  catch(error){if(!(error instanceof Hold))throw error;held.push({id:allowed.id,code:error.code,reason:error.message});}
 }
 const view={schemaVersion:FEAT_RUNTIME_VIEW_SCHEMA,kind:FEAT_RUNTIME_VIEW_KIND,generation:{catalogRevision:catalog.revision,reviewSequence:(catalog.reviews||[]).length,generationHash:generationHash(catalog),registryHash:digest(registry)},bindings,held};
 const errors=validateFeatRuntimeView(view);
 if(errors.length)throw Error('Derived feat runtime view is invalid: '+errors.join('; '));
 return view;
}

// File-system wrappers for the CLI and build preflight. Both run under the
// import lock against intact snapshot exports (validateImportCatalog first).
export function verifyRetainedCrossCheck(cross){
 if(!/^[a-z0-9-]+$/.test(cross?.bookId||'')||!Number.isInteger(cross.pdfPage)||cross.pdfPage<1)return false;
 const file=localPath('public/books/'+cross.bookId+'.json');
 if(!fs.existsSync(file))return false;
 const text=JSON.parse(fs.readFileSync(file,'utf8')).pages?.[cross.pdfPage-1]?.text;
 return typeof text==='string'&&sha256(text)===cross.pageSha256;
}
function deriveCurrent(){
 validateImportCatalog();
 return deriveFeatRuntimeView(readJSON('rule-import/catalog.json'),readJSON('src/rules-data/sourcebook-registry.json'),existingInventory(),{verifySourceFiles:(_record,batch)=>verifyManifestSourcePaths(batch),verifyCrossCheck:verifyRetainedCrossCheck});
}
export function writeFeatRuntimeView(){return withImportLock(()=>{const view=deriveCurrent();writeJSON(FEAT_RUNTIME_VIEW_PATH,view);return summary(view);});}
export function verifyFeatRuntimeView(){
 return withImportLock(()=>{
  const view=deriveCurrent();
  let committed;
  try{committed=readJSON(FEAT_RUNTIME_VIEW_PATH);}catch{throw Error('Missing feat runtime view; run: node scripts/import-rules.mjs bindings');}
  if(stable(committed)!==stable(view))throw Error('Feat runtime view is stale or altered; regenerate with: node scripts/import-rules.mjs bindings');
  return summary(view);
 });
}
const summary=view=>({generation:view.generation,bound:view.bindings.map(b=>b.id),held:view.held.map(h=>h.id+': '+h.code)});

// Version 22A · read-only feat runtime adapter.
//
// Consumes a sanitized binding view that the offline operator step
// (scripts/rule-import/runtime-bindings.mjs) derives from the authorized import
// history. The runtime never verifies signatures, reads files, parses rule
// text or evaluates imported code. It only answers, by typed ID, whether an
// approved imported comparison may be attached to an EXISTING effect owner.
//
// Fail closed: a disabled flag, a malformed view, a stale generation, an
// unknown ID or any shape outside the exact allowlist yields `unavailable`.
// An eligible binding never adds a modifier; the existing engine owner named
// by `effect.ownerId` remains the single numeric contribution.

export const FEAT_RUNTIME_VIEW_KIND='feat-runtime-bindings';
export const FEAT_RUNTIME_VIEW_SCHEMA=1;
// Rollback switch. Legacy-only mode needs no character migration because
// saved feats keep their own IDs and the legacy owners keep their mechanics.
export const FEAT_RUNTIME_DEFAULT_ENABLED=false;
export const FEAT_RUNTIME_VERIFICATION='SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK';

// The only combinations this adapter may ever bind. Each entry names the
// existing engine owner that already applies the benefit:
// - initiative: src/rules-data/initiative.json `feat.sourceId`
// - saves: the intrinsic save row `'feat:'+name` in src/rules.js
// A new feat needs a reviewed allowlist entry, an existing or new verified
// engine owner and tests; it is never inferred from imported data.
export const FEAT_RUNTIME_ALLOWLIST=Object.freeze([
 {id:'feat-improved-initiative',name:'Improved Initiative',consumer:'initiative',stat:'initiative',value:4,type:'untyped',ownerId:'feat:improved-initiative',featType:'General',fighterBonus:true},
 {id:'feat-great-fortitude',name:'Great Fortitude',consumer:'saving-throws',stat:'fort',value:2,type:'untyped',ownerId:'feat:Great Fortitude',featType:'General',fighterBonus:false},
 {id:'feat-iron-will',name:'Iron Will',consumer:'saving-throws',stat:'will',value:2,type:'untyped',ownerId:'feat:Iron Will',featType:'General',fighterBonus:false}
].map(e=>Object.freeze(e)));

export const HOLD_CODES=Object.freeze(['NO_PRESERVED_COMPARISON','LEGACY_CHECKPOINT','NOT_FILE_BOUND','AMBIGUOUS_EVIDENCE','NOT_CURRENTLY_APPROVED','UNSUPPORTED_MECHANICS','OWNER_DRIFT','SOURCE_DRIFT','RIGHTS_UNRESOLVED']);

const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keysAre=(o,keys)=>plain(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const posInt=v=>Number.isInteger(v)&&v>=0;

export function allowlistEntry(id){return FEAT_RUNTIME_ALLOWLIST.find(e=>e.id===id)||null;}
export function generationKey(generation){
 if(!plain(generation))return null;
 return [generation.catalogRevision,generation.reviewSequence,generation.generationHash,generation.registryHash].join(':');
}

function bindingErrors(b){
 const errors=[],at='binding '+(plain(b)&&str(b.id)?b.id:'?')+': ';
 if(!keysAre(b,['id','name','category','ruleSet','effect','selection','citation','verification','provenance']))return [at+'unexpected or missing fields'];
 const allowed=allowlistEntry(b.id);
 if(!allowed)return [at+'not in the runtime allowlist'];
 if(b.category!=='feat'||b.ruleSet!=='dnd-3.5'||b.name!==allowed.name)errors.push(at+'identity mismatch');
 const e=b.effect;
 if(!keysAre(e,['consumer','stat','operation','value','type','ownerId'])||e.consumer!==allowed.consumer||e.stat!==allowed.stat||e.operation!=='add'||e.value!==allowed.value||e.type!==allowed.type||e.ownerId!==allowed.ownerId)errors.push(at+'effect differs from the allowlisted owner');
 const s=b.selection;
 if(!keysAre(s,['featType','fighterBonus','prerequisites'])||s.featType!==allowed.featType||s.fighterBonus!==allowed.fighterBonus||s.prerequisites!=='VERIFIED_NONE')errors.push(at+'selection facts differ from the allowlist');
 const c=b.citation;
 if(!keysAre(c,['bookId','sourceTitle','section','anchor','sectionSha256','crossCheck'])||!str(c.bookId)||!str(c.sourceTitle)||!str(c.section)||!str(c.anchor)||!hash(c.sectionSha256))errors.push(at+'invalid citation');
 else if(c.crossCheck!==null&&(!keysAre(c.crossCheck,['bookId','pdfPage','pageSha256'])||!str(c.crossCheck.bookId)||!Number.isInteger(c.crossCheck.pdfPage)||c.crossCheck.pdfPage<1||!hash(c.crossCheck.pageSha256)))errors.push(at+'invalid cross-check citation');
 if(!keysAre(b.verification,['status','pending'])||b.verification.status!==FEAT_RUNTIME_VERIFICATION||!Array.isArray(b.verification.pending)||b.verification.pending.join(',')!=='sourcebook,errata')errors.push(at+'invalid verification status');
 const p=b.provenance;
 if(!keysAre(p,['importRevision','reviewSequence','batchHash','approvalHash','recordHash','sourceFingerprint','manifestGeneration','ownerReferenceHash'])||!Number.isInteger(p.importRevision)||p.importRevision<1||!Number.isInteger(p.reviewSequence)||p.reviewSequence<1||!['batchHash','approvalHash','recordHash','sourceFingerprint','manifestGeneration','ownerReferenceHash'].every(k=>hash(p[k])))errors.push(at+'invalid provenance');
 return errors;
}

export function validateFeatRuntimeView(view){
 if(!keysAre(view,['schemaVersion','kind','generation','bindings','held']))return ['Feat runtime view has unexpected or missing fields.'];
 const errors=[];
 if(view.schemaVersion!==FEAT_RUNTIME_VIEW_SCHEMA||view.kind!==FEAT_RUNTIME_VIEW_KIND)errors.push('Unsupported feat runtime view schema.');
 const g=view.generation;
 if(!keysAre(g,['catalogRevision','reviewSequence','generationHash','registryHash'])||!posInt(g.catalogRevision)||!posInt(g.reviewSequence)||!hash(g.generationHash)||!hash(g.registryHash))errors.push('Invalid feat runtime generation.');
 if(!Array.isArray(view.bindings)||!Array.isArray(view.held))return [...errors,'Bindings and held lists are required.'];
 const seen=new Set();
 for(const b of view.bindings){errors.push(...bindingErrors(b));if(plain(b)){if(seen.has(b.id))errors.push('Duplicate binding: '+b.id);seen.add(b.id);}}
 for(const h of view.held){
  if(!keysAre(h,['id','code','reason'])||!allowlistEntry(h.id)||!HOLD_CODES.includes(h.code)||!str(h.reason)){errors.push('Invalid held entry.');continue;}
  if(seen.has(h.id))errors.push('ID is both bound and held: '+h.id);seen.add(h.id);
 }
 return errors;
}

const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const unavailable=(category,id,reason,code='UNAVAILABLE')=>({status:'unavailable',category,id,code,reason});

// lookup(category,id,{expectedGeneration}) -> eligible binding | unavailable.
// `expectedGeneration` lets an already-open editor detect a refreshed view.
export function createFeatRuntime(view,{enabled=FEAT_RUNTIME_DEFAULT_ENABLED}={}){
 if(!enabled)return {status:'disabled',generation:null,generationKey:null,errors:[],lookup:(category,id)=>unavailable(category,id,'Imported feat bindings are disabled; legacy mechanics apply unchanged.','DISABLED')};
 let errors;
 try{errors=validateFeatRuntimeView(view);}catch{errors=['Feat runtime view could not be read.'];}
 if(errors.length)return {status:'invalid',generation:null,generationKey:null,errors,lookup:(category,id)=>unavailable(category,id,'The feat runtime view failed validation; no imported binding is used.','INVALID_VIEW')};
 const snapshot=freeze(structuredClone(view)),key=generationKey(snapshot.generation);
 const bound=new Map(snapshot.bindings.map(b=>[b.id,b])),held=new Map(snapshot.held.map(h=>[h.id,h]));
 return {status:'ready',generation:snapshot.generation,generationKey:key,errors:[],lookup(category,id,{expectedGeneration}={}){
  if(category!=='feat'||typeof id!=='string')return unavailable(category,id,'Only typed feat IDs are supported.','UNSUPPORTED_CATEGORY');
  if(expectedGeneration!==undefined&&expectedGeneration!==key)return unavailable(category,id,'The binding view changed since this editor loaded it; refresh before use.','STALE_GENERATION');
  // Exact ID only. A same-named PHB, custom or other-source row is never
  // treated as equivalent to an approved binding.
  if(bound.has(id))return {status:'eligible',category,...bound.get(id)};
  if(held.has(id)){const h=held.get(id);return unavailable(category,id,h.reason,h.code);}
  return unavailable(category,id,'No approved imported binding exists for this exact ID.','NOT_BOUND');
 }};
}

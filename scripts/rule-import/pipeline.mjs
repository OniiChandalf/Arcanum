import {JSDOM} from 'jsdom';
import {authorize} from './authority.mjs';
import {sha256,digest,stable,object,text,isHash,filesOf,validateRegistry} from './registry.mjs';
import {validateRule} from './schemas.mjs';
import {createIdentityIndex,identityConflicts,acquisitionErrors,canonicalDefinition} from './identity.mjs';
import {extractPageEvidence,sourceAssociationErrors} from './source-evidence.mjs';
import {manifestEvidence,manifestDocumentErrors} from './manifest.mjs';
export const stages=['SOURCE_DOCUMENT','SECTION_EXTRACTION','RULE_IDENTIFICATION','STRUCTURED_DATA','SCHEMA_VALIDATION','SOURCE_VERIFICATION','CONFLICT_DETECTION','STAGING','REVIEW','APPROVED_IMPORT'];
const result=(stage,errors=[],status=errors.length?'FAILED':'PASSED')=>({stage,status,errors});
const clean=s=>s.replace(/\s+/g,' ').trim();
export function extractSection(bytes,format,reference){
 if(format==='html'){
  const dom=new JSDOM(bytes.toString('utf8')),d=dom.window.document;
  const headings=[...d.querySelectorAll('[id]')].filter(n=>n.id===reference.anchor);
  if(headings.length!==1)throw Error('Section anchor must resolve exactly once');
  const h=headings[0];if(!/^H[1-6]$/.test(h.tagName))throw Error('Anchor is not a section heading');
  const nodes=[h];let next=h.nextElementSibling;
  while(next&&!(/^H[1-6]$/.test(next.tagName)&&Number(next.tagName[1])<=Number(h.tagName[1]))){nodes.push(next);next=next.nextElementSibling;}
  const answer={heading:clean(h.textContent),text:clean(nodes.map(n=>n.textContent).join(' '))};dom.window.close();return answer;
 }
 if(format==='page-json')return extractPageEvidence(bytes,reference);
 throw Error('Unsupported extraction format: '+format+'; use existing offline PDF/OCR extraction first');
}
export function sourceFingerprint(record){return digest(record.source);}
export function ruleHash(record){return digest(record);}
export function semanticDefinition(record){return {name:record.name,category:record.category,ruleSet:record.ruleSet,mechanics:record.mechanics,prerequisites:record.prerequisites,exceptions:record.exceptions,dependencies:record.dependencies||[],relatedRules:record.relatedRules||[],...(record.identity?{identity:record.identity}: {})};}
function verifySource(record,source,section,receipt){
 const errors=[];
 if(sha256(section.text)!==record.source.sectionSha256)errors.push('Section fingerprint mismatch');
 if(!clean(section.text).includes(clean(record.sourceFacts.benefit))||(record.sourceFacts.special&&!clean(section.text).includes(clean(record.sourceFacts.special))))errors.push('Declared source facts do not occur in section');
 if(!receipt||receipt.ruleHash!==ruleHash(record)||receipt.sourceFingerprint!==sourceFingerprint(record)||!text(receipt.reviewer)||!text(receipt.reviewedOn)||!text(receipt.note))errors.push('Missing/stale explicit source-review receipt; fingerprints alone do not verify semantics');
 for(const id of record.errataRefs){
  const e=source.errata.find(e=>e.id===id),check=receipt?.errataChecks?.find(e=>e.id===id);
  if(!e||!check||!isHash(e.sha256)||e.sha256!==check.sha256||check.status!=='verified')errors.push('Unverified errata override: '+id);
 }
 return errors;
}
export function assessBatch(inputs){return assessVersion(inputs,3);}
function assessVersion({records,registry,documents={},reviews=[],inventory=[],manifest},version){
 if(!Array.isArray(records)||!records.length)throw Error('Import batch needs at least one rule record');
 const manifestProof=version===3?manifestEvidence({records,registry,documents,reviews,manifest}):null;
 const registryErrors=validateRegistry(registry),duplicateIds=new Set(),seen=new Set();
 for(const r of records){if(seen.has(r?.id))duplicateIds.add(r?.id);seen.add(r?.id);}
 const validRecords=records.filter(r=>!validateRule(r).length);
 const index=createIdentityIndex(inventory,validRecords),cycles=acquisitionErrors(validRecords,index);
 const entries=records.map(record=>{
  const steps=[];let failed=false,source,section;
  function run(stage,fn){if(failed){steps.push(result(stage,['Previous stage failed'],'BLOCKED'));return;}try{const errors=fn()||[];steps.push(result(stage,errors));if(errors.length)failed=true;}catch(e){steps.push(result(stage,[e.message]));failed=true;}}
  run('SOURCE_DOCUMENT',()=>{
   if(registryErrors.length)return registryErrors;
   const manifestErrors=manifestProof?manifestDocumentErrors(manifestProof,documents,registry):[];
   if(manifestErrors.length)return manifestErrors;
   source=registry.sources.find(s=>s.id===record?.source?.bookId);
   if(!source)return ['Missing registered source'];
   const file=filesOf(source).find(f=>f.id===record.source.fileId),doc=documents[record.source.fileId];
   if(!file||!doc)return ['Missing source file/reference'];
   if(record.ruleSet!=='dnd-3.5'||source.edition!=='3.5'||source.editionStatus!=='VERIFIED'||source.system!=='Dungeons & Dragons')return ['Edition mismatch; no automatic conversion'];
   if(sha256(doc.bytes)!==file.sha256||file.sha256!==record.source.fileSha256)return ['Source file hash mismatch'];
   return sourceAssociationErrors(record,source,documents,filesOf(source));
  });
  run('SECTION_EXTRACTION',()=>{const doc=documents[record.source.fileId];section=extractSection(doc.bytes,doc.format,record.source);return [];});
  run('RULE_IDENTIFICATION',()=>clean(section.heading).toLowerCase()===clean(record.source.section).toLowerCase()&&[record.name,...record.identity?.names||[]].some(name=>clean(section.heading.replace(/\s*\[[^\]]+\]$/,'')).toLowerCase()===String(name).trim().toLowerCase())?[]:[section.identityStatus==='REVIEW_REQUIRED'?'Source identity needs explicit verified spans or layout review':'Rule name/section identity mismatch']);
  run('STRUCTURED_DATA',()=>object(record.mechanics)&&object(record.sourceFacts)?[]:['Structured proposal is missing; extraction is not executable rules data']);
  run('SCHEMA_VALIDATION',()=>validateRule(record));
  run('SOURCE_VERIFICATION',()=>verifySource(record,source,section,reviews.find(r=>r.ruleHash===ruleHash(record))));
  let action='ADD',conflicts=[];
  run('CONFLICT_DETECTION',()=>{
   if(duplicateIds.has(record.id))conflicts.push('Duplicate stable ID in batch: '+record.id);
   // Resolve categories and aliases before equivalence or cycle decisions.
   try{
   const proposed=canonicalDefinition(record,index);
   const old=inventory.filter(r=>r.id===record.id);
   if(old.length>1)conflicts.push('Conflicting existing identity: '+record.id);
   if(old.length===1){
    if(old[0].definition&&stable(canonicalDefinition(old[0].definition,index))===stable(proposed))action='NOOP';
    else conflicts.push('Existing definition differs; replacement is forbidden: '+record.id);
   }
   conflicts.push(...identityConflicts(record,index,{checkNames:action!=='NOOP'}),...cycles.get(record.id)||[]);
   }catch(error){conflicts.push(error.message);}
   return conflicts;
  });
  run('STAGING',()=>[]);
  steps.push(result('REVIEW',[],failed?'BLOCKED':'PENDING'),result('APPROVED_IMPORT',[],failed?'BLOCKED':'PENDING'));
  return {record:structuredClone(record),ruleHash:ruleHash(record),state:conflicts.length?'CONFLICT_REVIEW':failed?'REJECTED':'SOURCE_VERIFIED',schemaStatus:steps.find(s=>s.stage==='SCHEMA_VALIDATION').status==='PASSED'?'SCHEMA_VALID':'INVALID_OR_UNCHECKED',sourceStatus:steps.find(s=>s.stage==='SOURCE_VERIFICATION').status==='PASSED'?'SOURCE_VERIFIED':'UNVERIFIED',engineStatus:'NOT_INTEGRATED',testStatus:'UNVERIFIED',declaredTestStatus:record?.tests?.status||'UNTESTED',action,steps};
 });
 const evidence={registry:structuredClone(registry),reviews:structuredClone(reviews),inventory:structuredClone(inventory),documents:Object.fromEntries(Object.entries(documents).map(([id,doc])=>[id,{format:doc.format,base64:Buffer.from(doc.bytes).toString('base64')}]))};
 if(manifestProof)evidence.manifest=manifestProof;
 const batch={schemaVersion:version,registryHash:digest(registry),inventoryHash:digest(inventory),entries,evidence,...(manifestProof?{manifestHash:digest(manifestProof)}:{})};batch.batchHash=digest(batch);return batch;
}
export function checkBatch(batch,{requireManifest=false}={}){
 const {batchHash,...body}=batch||{};
 if(![2,3].includes(batch?.schemaVersion)||!batchHash||digest(body)!==batchHash)throw Error('Staged batch changed or legacy stage lacks evidence; restage and review');
 if(requireManifest&&batch.schemaVersion!==3)throw Error('Legacy stage needs manifest-bound restaging and review');
 if(!body.entries?.length||!body.evidence)throw Error('Missing retained verification evidence');
 const e=body.evidence;
 if(batch.schemaVersion===3&&(!e.manifest||batch.manifestHash!==digest(e.manifest)))throw Error('Missing or changed manifest generation');
 const documents=Object.fromEntries(Object.entries(e.documents||{}).map(([id,doc])=>[id,{format:doc.format,bytes:Buffer.from(doc.base64,'base64')}]));
 const rebuilt=assessVersion({records:body.entries.map(e=>e.record),registry:e.registry,reviews:e.reviews,inventory:e.inventory,documents,manifest:e.manifest?.input},batch.schemaVersion);
 if(stable(rebuilt)!==stable(batch))throw Error('Staged outcomes do not match independent evidence assessment');
 if(body.entries.some(e=>e.state!=='SOURCE_VERIFIED'||e.sourceStatus!=='SOURCE_VERIFIED'||e.schemaStatus!=='SCHEMA_VALID'))throw Error('Batch has unresolved or unverified records');
}
export function reviewBatch(batch,{decision,reviewer,note,catalogHash=digest({schemaVersion:1,revision:0,rules:[],events:[]})}){
 const {batchHash,...body}=batch||{};
 if(![2,3].includes(batch?.schemaVersion)||digest(body)!==batchHash)throw Error('Staged batch changed; restage and review');
 if(decision==='APPROVED')checkBatch(batch,{requireManifest:true});
 if(!['APPROVED','REJECTED'].includes(decision)||!text(reviewer)||!text(note))throw Error('Explicit decision, reviewer and review note required');
 return authorize({schemaVersion:2,action:'RULE_BATCH_REVIEW',catalogSchemaVersion:1,catalogHash,batchHash,decision,reviewer,note});
}
export function preview(batch){return {batchHash:batch.batchHash,...(batch.evidence?.manifest?{manifest:{schemaVersion:batch.evidence.manifest.schemaVersion,generation:batch.manifestHash,inputFormat:batch.evidence.manifest.input.inputFormat||batch.evidence.manifest.input.kind}}:{}),ready:batch.entries.every(e=>e.state==='SOURCE_VERIFIED'),entries:batch.entries.map(e=>({id:e.record?.id??null,name:e.record?.name??null,state:e.state,action:e.action,sourceStatus:e.sourceStatus,engineStatus:e.engineStatus,testStatus:e.testStatus,failures:e.steps.filter(s=>s.errors.length)}))};}
export function publicationErrors(record,registry){
 const source=registry.sources.find(s=>s.id===record.source.bookId);
 return record.licensing.status==='OGL-1.0a'&&record.licensing.publication==='reviewed-open-content'&&source?.licensing.status==='OGL-1.0a'&&source.licensing.publication==='reviewed-open-content'?[]:['Web export rights unresolved; retain in protected development catalog'];
}

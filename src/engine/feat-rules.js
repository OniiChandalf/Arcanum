import records from '../rules-data/core-feat-prerequisites.json' with {type:'json'};
import {evaluatePrerequisite,validateRequirement} from './prerequisites.js';
export const featPrerequisiteRules=records;
export function ruleForFeat(entry){
 if(!entry||entry.kind!=='feat'||entry.custom||entry.source==='Custom content')return null;
 if(entry.bookId&&entry.bookId!=='player-s-handbook')return null;
 if(!entry.bookId&&entry.source!=='Revised 3.5 SRD')return null;
 return records.find(r=>r.entryIds.includes(entry.id)&&r.name===entry.name)||null;
}
export function evaluateFeatRule(entry,facts,{phase='selection'}={}){
 const rule=ruleForFeat(entry);
 if(!rule)return {status:'review',rule:null,phase,trace:{status:'review',label:'Source review required',reason:'This option has no verified structured prerequisite record.'}};
 if(!rule.phases.includes(phase))return {status:'review',rule,phase,trace:{status:'review',label:'Source review required',reason:'This record does not evaluate continued use or historical qualification.'}};
 const trace=evaluatePrerequisite(rule.requirements,facts);return {status:trace.status,rule,phase,trace};
}
export function validateFeatRules(data){
 const errors=[],ids=new Set(),entries=new Set();
 for(const r of data){
  if(r.schemaVersion!==1||r.kind!=='feat-prerequisites'||r.scope!=='prerequisites-only'||typeof r.id!=='string'||!r.name)errors.push('Invalid feat prerequisite schema.');
  if(ids.has(r.id))errors.push('Duplicate rule ID: '+r.id);ids.add(r.id);
  for(const id of r.entryIds||[]){if(entries.has(id))errors.push('Duplicate entry binding: '+id);entries.add(id);}
  if(!r.entryIds?.length||r.ruleSet!=='dnd-3.5'||!r.phases?.includes('selection'))errors.push('Missing rule identity or phase: '+r.id);
  if(!r.source?.bookId||!r.source?.section||!Number.isInteger(r.source?.pdfPage)||r.source.pdfPage<1||!/^[a-f0-9]{64}$/.test(r.source?.pdfSha256||'')||!/^[a-f0-9]{64}$/.test(r.source?.extractedPageSha256||''))errors.push('Invalid source: '+r.id);
  for(const key of ['extracted','structurallyValidated','sourceVerified','mechanicallyImplemented','automaticallyTested','integrated'])if(typeof r.verification?.[key]!=='boolean')errors.push('Missing verification stage: '+r.id+' / '+key);
  if(!r.tests?.length||!Array.isArray(r.dependencies)||!Array.isArray(r.exceptions)||!Array.isArray(r.effects))errors.push('Missing rule metadata: '+r.id);
  errors.push(...validateRequirement(r.requirements).map(e=>r.id+': '+e));
 }
 return errors;
}

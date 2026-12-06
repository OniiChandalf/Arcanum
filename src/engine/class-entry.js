// Prestige class entry qualification (re-implemented after the lost
// Versions 22A–27).
//
// Records in src/rules-data/class-entry-requirements.json are reviewed data:
// one record per class, with a requirement tree in the shared prerequisite
// format (src/engine/prerequisites.js) and the quoted sourcebook passage it
// was taken from. Nothing here reads class prose. A class without a record
// has no automatic check and is reported as needing review.
import data from '../rules-data/class-entry-requirements.json' with {type:'json'};
import {evaluatePrerequisite,validateRequirement} from './prerequisites.js';

export const classEntryRequirements=data;
const VERIFICATION=['SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK','SOURCEBOOK_VERIFIED_PENDING_ERRATA','VERIFIED'];

function validSource(s){
 return !!s&&typeof s.bookId==='string'&&s.bookId&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&!!s.quote.trim();
}

export function validateClassEntryRequirements(value){
 if(value?.schemaVersion!==1||value.kind!=='class-entry-requirements'||value.ruleSet!=='dnd-3.5'||!Array.isArray(value.records))return ['Invalid class entry requirement schema.'];
 const errors=[],ids=new Set(),classes=new Set();
 if(!Array.isArray(value.timing?.sources)||!value.timing.sources.length||!value.timing.sources.every(validSource))errors.push('Entry timing rule needs a quoted source.');
 for(const r of value.records){
  const at='Entry record '+(r?.id||'?')+': ';
  if(typeof r?.id!=='string'||!r.id||ids.has(r.id))errors.push(at+'missing or duplicate ID');ids.add(r?.id);
  if(typeof r?.classId!=='string'||!r.classId||classes.has(r.classId))errors.push(at+'missing or duplicate class');classes.add(r?.classId);
  if(typeof r?.classReferenceId!=='string'||!r.classReferenceId||typeof r?.name!=='string'||!r.name)errors.push(at+'missing class identity');
  if(!Array.isArray(r?.sources)||!r.sources.length||!r.sources.every(validSource))errors.push(at+'invalid source quote');
  if(!VERIFICATION.includes(r?.verification?.status)||!['PENDING_OWNER_CHECK','CHECKED'].includes(r?.verification?.errata))errors.push(at+'missing verification status');
  if(!Array.isArray(r?.limitations))errors.push(at+'missing limitations');
  errors.push(...validateRequirement(r?.requirements).map(e=>at+e));
 }
 return errors;
}

// A record applies only to the exact class it was reviewed for: same ID and
// same reference entry. A custom or differently sourced class that happens to
// share a name or ID gets no automatic credit or block.
export function entryRuleForClass(classId,classData,records=data.records){
 if(!classData||classData.custom)return null;
 const rule=records.find(r=>r.classId===classId)||null;
 if(!rule||classData.id!==classId||classData.referenceId!==rule.classReferenceId)return null;
 return rule;
}

// Base classes have no prestige entry requirements. Their alignment and other
// restrictions are a separate rule and are not evaluated here.
// NPC classes (DMG ch. 4) have no entry requirements either; this list
// matches the one the class picker uses to separate them from prestige classes.
export const NPC_CLASS_IDS=['adept','aristocrat','commoner','expert','warrior'];
export function needsEntryCheck(classData,classLevelBefore){
 return !!classData&&!classData.core&&!classData.custom&&!NPC_CLASS_IDS.includes(classData.id)&&(classLevelBefore||0)===0;
}

// `facts` describe the character before the new level: {bab, abilities,
// ranks, feats}. Returns {status, rule, trace}. Status is 'met', 'unmet' or
// 'review'; 'review' means the app cannot decide and the DM must.
export function evaluateClassEntry(classId,classData,facts){
 const rule=entryRuleForClass(classId,classData);
 if(!rule)return {status:'review',rule:null,trace:{status:'review',label:'Entry requirements need review',reason:'This class has no verified structured entry record yet.'}};
 const trace=evaluatePrerequisite(rule.requirements,facts);
 return {status:trace.status,rule,trace};
}

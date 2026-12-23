// Reconciliation is an assessment of supplied records, never an allocation solver.
// DM confirmations are local/imported declarations, not authentication or waivers.
const labels={verified:'Verified recorded history',partial:'Partially verified history',missing:'Missing historical information',conflicting:'Conflicting historical information','dm-confirmed':'DM-confirmed history (recorded declaration)'};
export function skillHistoryMetadataErrors(ch){
 const r=ch.skillHistoryReview;if(r===undefined)return [];
 const errors=[];
 if(!r||typeof r!=='object'||Array.isArray(r)||r.version!==1)return ['Unsupported skill-history review metadata; original data is preserved.'];
 if(r.unverifiedLevels!==undefined&&(!Array.isArray(r.unverifiedLevels)||r.unverifiedLevels.some(n=>!Number.isInteger(n)||n<1||n>ch.levels.length)||new Set(r.unverifiedLevels).size!==r.unverifiedLevels.length))errors.push('Unverified history levels must identify existing character levels.');
 const d=r.dmConfirmation;
 if(d!==undefined&&(!d||typeof d!=='object'||Array.isArray(d)||typeof d.by!=='string'||!d.by.trim()||d.by.length>120||typeof d.note!=='string'||!d.note.trim()||d.note.length>500||typeof d.basis!=='string'||d.basis.length>100000))errors.push('Invalid DM confirmation metadata; no confirmation is assumed.');
 return errors;
}
export function unverifiedSkillLevels(ch){return Array.isArray(ch.skillHistoryReview?.unverifiedLevels)?[...new Set(ch.skillHistoryReview.unverifiedLevels.filter(n=>Number.isInteger(n)&&n>=1&&n<=ch.levels.length))]:[];}
export function skillRankHistoryGap(ch,classes){
 const index=ch.levels.findIndex(l=>!classes[l.classId]||!l.skills||typeof l.skills!=='object'||Array.isArray(l.skills)||Object.values(l.skills).some(v=>!Number.isFinite(v)||v<0));
 return index<0?null:{level:index+1,reason:`Level ${index+1}: class or purchase records are incomplete or invalid; complete rank totals and caps cannot be proven. Supply original records before adding ranks. Existing records and checks are preserved.`};
}
export function skillTimingIssues(ch){return unverifiedSkillLevels(ch).map(level=>({level,code:'timing-history',message:`Level ${level}: allocation timing is explicitly unverified; original purchases and totals are preserved.`}));}
export function skillHistoryBasis(ch,audit){
 // Canonical data comparison, not a signature or proof of DM identity.
 const sorted=o=>Object.entries(o||{}).sort(([a],[b])=>a.localeCompare(b));
 return JSON.stringify({raceId:ch.raceId,levels:ch.levels.map(l=>({classId:l.classId,intAtLevel:l.intAtLevel??null,hasLedger:!!l.skills&&typeof l.skills==='object'&&!Array.isArray(l.skills),skills:l.skills===undefined?null:sorted(l.skills)})),costExceptions:(ch.feats||[]).filter(f=>f.name.toLowerCase()==='able learner').map(f=>f.name.toLowerCase()).sort(),tricks:(ch.skillTricks||[]).map(t=>[t.id,t.levelBought]).sort(),
  // Domain class skills change purchase costs. Added only when recorded, so
  // confirmations of characters without domains keep their basis.
  ...(Array.isArray(ch.clericDomains)&&ch.clericDomains.length?{clericDomains:[...ch.clericDomains].sort()}:{}),unverifiedLevels:unverifiedSkillLevels(ch),budgets:audit.levels.map(l=>[l.earned,l.spent,l.classVerification])});
}
export function classifySkillHistory(ch,audit,totals){
 const unknown=unverifiedSkillLevels(ch),metadataErrors=skillHistoryMetadataErrors(ch);
 const certainThrough=level=>audit.levels.slice(0,level).every(l=>l.hasLedger&&l.allowance&&!l.issues.some(i=>i.code==='rank-data'))&&!unknown.some(n=>n<=level);
 const conflicts=audit.issues.filter(i=>{
  if(i.code==='rank-data')return true;
  if(i.code==='rank-cap')return certainThrough(i.level);
  if(i.code==='purchase-cost')return !unknown.includes(i.level)&&audit.levels[i.level-1]?.hasLedger;
  if(i.code==='budget'){const l=audit.levels[i.level-1];return l?.recordedIntelligence&&l.hasLedger&&l.allowance&&!unknown.includes(i.level);}
  return false;
 });
 const levels=audit.levels.map(l=>({...l,verified:l.recordedIntelligence&&l.hasLedger&&!!l.classSource&&certainThrough(l.level)&&!l.issues.length,unknownTiming:unknown.includes(l.level)}));
 const verifiedLevels=levels.filter(l=>l.verified).map(l=>l.level);
 const missing=audit.issues.filter(i=>['int-history','rank-history','class-data','timing-history'].includes(i.code));
 let ruleStatus=conflicts.length||metadataErrors.length?'conflicting':missing.length?(verifiedLevels.length?'partial':'missing'):verifiedLevels.length!==levels.length||audit.limitations.length?'partial':'verified';
 const explainedIssues=audit.issues.map(i=>{
  const l=levels[i.level-1];
  if(['budget','purchase-cost','rank-cap'].includes(i.code)&&!conflicts.includes(i))return {...i,message:'Unresolved historical check: '+i.message+' This depends on missing or unverified information.'};
  if(i.code==='unspent'&&(!l.recordedIntelligence||!l.hasLedger||l.unknownTiming))return {...i,message:`Level ${i.level}: unallocated points cannot be verified until missing Intelligence and purchase history are supplied.`};
  return i;
 });
 const supplied=ch.skillHistoryReview?.dmConfirmation,basis=skillHistoryBasis(ch,audit);
 const confirmation=metadataErrors.length===0&&supplied&&supplied.basis===basis?{by:supplied.by,note:supplied.note}:null;
 return {status:confirmation?'dm-confirmed':ruleStatus,ruleStatus,label:labels[confirmation?'dm-confirmed':ruleStatus],levels,verifiedLevels,totals:{...totals},issues:explainedIssues,conflicts,metadataErrors,confirmation,staleConfirmation:!!supplied&&!confirmation,limitations:audit.limitations,scope:'Validation checks recorded per-level costs, budgets and chronological caps. It does not authenticate past decisions, reconstruct missing data, or grant DM permissions.',requiresInput:ruleStatus!=='verified'};
}
export function recordDMHistoryConfirmation(ch,audit,{by,note}){
 if(typeof by!=='string'||!by.trim()||by.length>120||typeof note!=='string'||!note.trim()||note.length>500)throw Error('Supply the DM name/reference and their confirmation note.');
 if(skillHistoryMetadataErrors(ch).length)throw Error('Review invalid existing history metadata before recording a confirmation.');
 return {...ch,skillHistoryReview:{...ch.skillHistoryReview,version:1,dmConfirmation:{by:by.trim(),note:note.trim(),basis:skillHistoryBasis(ch,audit)}}};
}

// Proficiency with all martial weapons, as a fact for prestige class
// requirements such as the eldritch knight's (DMG p. 188).
//
// src/rules-data/martial-weapon-proficiency.json lists reviewed classes that
// grant it (allMartial) and reviewed classes that do not (notAllMartial),
// each with its quoted "Weapon and Armor Proficiency" line. Classes are
// matched by exact class ID and reference entry. A class in neither list, or
// a Martial Weapon Proficiency feat (one weapon per feat), makes the answer
// 'review' unless a listed class already grants it.
import data from '../rules-data/martial-weapon-proficiency.json' with {type:'json'};

export const martialWeaponProficiency=data;
const VERIFICATION=['SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK','SOURCEBOOK_VERIFIED_PENDING_ERRATA','VERIFIED'];
const MWP_IDS=['feat-martial-weapon-proficiency','player-s-handbook-feat-martial-weapon-proficiency'];

function validSource(s){
 return !!s&&typeof s.bookId==='string'&&s.bookId&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&!!s.quote.trim();
}

export function validateMartialWeaponProficiency(value){
 if(value?.schemaVersion!==1||value.kind!=='martial-weapon-proficiency'||value.ruleSet!=='dnd-3.5'||!Array.isArray(value.allMartial)||!Array.isArray(value.notAllMartial))return ['Invalid martial weapon proficiency schema.'];
 const errors=[],ids=new Set();
 if(!Array.isArray(value.rule?.sources)||!value.rule.sources.length||!value.rule.sources.every(validSource))errors.push('The proficiency rule needs a quoted source.');
 for(const c of [...value.allMartial,...value.notAllMartial]){
  const at='Proficiency '+(c?.classId||'?')+': ';
  if(typeof c?.classId!=='string'||!c.classId||ids.has(c.classId))errors.push(at+'missing or duplicate class');ids.add(c?.classId);
  if(typeof c?.classReferenceId!=='string'||!c.classReferenceId||typeof c?.name!=='string'||!c.name)errors.push(at+'missing class identity');
  if(!Array.isArray(c?.sources)||!c.sources.length||!c.sources.every(validSource))errors.push(at+'invalid source quote');
 }
 if(!VERIFICATION.includes(value.verification?.status)||!['PENDING_OWNER_CHECK','CHECKED'].includes(value.verification?.errata))errors.push('Missing verification status.');
 if(!Array.isArray(value.limitations))errors.push('Missing limitations.');
 return errors;
}

const matches=(record,classId,classData)=>!!record&&!!classData&&!classData.custom&&classData.id===classId&&classData.referenceId===record.classReferenceId;

// `classLevels` is {classId: levels}; `getClass(id)` returns class data;
// `feats` is the feat fact list. Returns {status, reason, classId?}.
export function martialWeaponFact(classLevels,getClass,feats=[],value=data){
 const held=Object.keys(classLevels||{}).filter(id=>(classLevels[id]||0)>0);
 const unknown=[];
 for(const id of held){
  const cls=getClass(id);
  const grant=value.allMartial.find(r=>r.classId===id);
  if(matches(grant,id,cls))return {status:'met',classId:id,reason:grant.name+' grants proficiency with all simple and martial weapons.'};
  if(!matches(value.notAllMartial.find(r=>r.classId===id),id,cls))unknown.push(cls?.name||id);
 }
 const mwp=(feats||[]).filter(f=>f&&(MWP_IDS.includes(f.id)||String(f.name||'').trim().toLowerCase()==='martial weapon proficiency'));
 if(unknown.length||mwp.length){
  const parts=[];
  if(unknown.length)parts.push('The weapon proficiencies of '+unknown.join(', ')+' are not reviewed yet.');
  if(mwp.length)parts.push('Martial Weapon Proficiency covers one weapon per feat ('+mwp.length+' selected).');
  return {status:'review',reason:parts.join(' ')};
 }
 return {status:'unmet',reason:held.length?'None of your classes grants proficiency with all martial weapons.':'No class levels.'};
}

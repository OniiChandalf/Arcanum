// Spellcasting facts for requirements such as "Able to cast 2nd-level arcane
// spells" (DMG prestige classes).
//
// src/rules-data/spellcasting-traditions.json is reviewed data: it says which
// classes cast arcane and which cast divine spells, each with a quoted source.
// Only a class listed there, with the same class ID and reference entry, is
// credited automatically. Any other spellcasting class still reports the
// spell levels it can cast, but without a tradition, so requirements that
// depend on it need DM review instead of a silent pass or fail.
import data from '../rules-data/spellcasting-traditions.json' with {type:'json'};

export const spellcastingTraditions=data;
export const TRADITIONS=['arcane','divine'];
const VERIFICATION=['SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK','SOURCEBOOK_VERIFIED_PENDING_ERRATA','VERIFIED'];

function validSource(s){
 return !!s&&typeof s.bookId==='string'&&s.bookId&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&!!s.quote.trim();
}

export function validateSpellcastingTraditions(value){
 if(value?.schemaVersion!==1||value.kind!=='spellcasting-traditions'||value.ruleSet!=='dnd-3.5'||!Array.isArray(value.classes))return ['Invalid spellcasting tradition schema.'];
 const errors=[],ids=new Set();
 if(typeof value.ableToCast?.rule!=='string'||!Array.isArray(value.ableToCast?.sources)||!value.ableToCast.sources.length||!value.ableToCast.sources.every(validSource))errors.push('The able-to-cast rule needs a quoted source.');
 for(const c of value.classes){
  const at='Tradition '+(c?.classId||'?')+': ';
  if(typeof c?.classId!=='string'||!c.classId||ids.has(c.classId))errors.push(at+'missing or duplicate class');ids.add(c?.classId);
  if(typeof c?.classReferenceId!=='string'||!c.classReferenceId||typeof c?.name!=='string'||!c.name)errors.push(at+'missing class identity');
  if(!TRADITIONS.includes(c?.tradition))errors.push(at+'tradition must be arcane or divine');
  if(!Array.isArray(c?.sources)||!c.sources.length||!c.sources.every(validSource))errors.push(at+'invalid source quote');
 }
 if(!VERIFICATION.includes(value.verification?.status)||!['PENDING_OWNER_CHECK','CHECKED'].includes(value.verification?.errata))errors.push('Missing verification status.');
 if(!Array.isArray(value.limitations))errors.push('Missing limitations.');
 return errors;
}

// Same identity rule as prestige entry records: exact class ID and reference
// entry; custom classes never get automatic credit.
export function traditionForClass(classId,classData,classes=data.classes){
 if(!classData||classData.custom||classData.id!==classId)return null;
 const record=classes.find(c=>c.classId===classId);
 return record&&classData.referenceId===record.classReferenceId?record:null;
}

// `slots` is the character sheet's spell slot list for this class
// (src/rules.js spellSlots): one row per spell level with `max` (base plus
// bonus spells, 0 when the ability score is too low or the entry is 0 without
// a bonus spell) and the extra `domain`/`specialist` slot. Returns the
// highest spell level the class can cast now, or -1 if none.
export function highestCastableLevel(slots){
 let highest=-1;
 for(const s of Array.isArray(slots)?slots:[]){
  if(!s||!Number.isInteger(s.level))continue;
  if((Number(s.max)||0)+(Number(s.domain)||0)+(Number(s.specialist)||0)>0&&s.level>highest)highest=s.level;
 }
 return highest;
}

export function spellcastingFact(classId,classData,slots){
 const record=traditionForClass(classId,classData);
 return {classId,name:classData?.name||classId,tradition:record?.tradition||null,highestLevel:highestCastableLevel(slots),verified:!!record};
}

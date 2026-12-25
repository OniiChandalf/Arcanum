import data from '../rules-data/prestige-entry-facts.json' with {type:'json'};

// Reviewed facts for prestige class entry requirements that go beyond
// abilities, skills and feats (src/rules-data/prestige-entry-facts.json).
// Pure: callers pass the character's class levels, feats and class data.
export const prestigeEntryFacts=data;
const normalized=s=>String(s??'').trim().toLowerCase();

// Core feats (SRD and PHB IDs) are fully covered by the reviewed list: the
// PHB marks every metamagic and item creation feat in its heading.
const CORE_FEAT_ID=/^(?:feat-|player-s-handbook-feat-)/;
// Counts selected and granted feats by reviewed type. A feat outside the
// reviewed list may still be of the type (supplement metamagic feats, for
// example); such feats are listed as unknown so the check can ask the DM.
export function featTypeFacts(feats,records=data.featTypes){
 const counts={},unknown=[],seen=new Set();
 for(const f of feats||[]){
  if(!f||typeof f.name!=='string')continue;
  const key=normalized(f.name)+'|'+normalized(f.choice);
  if(seen.has(key))continue;seen.add(key);
  const record=records.find(r=>r.ids.includes(f.id)&&normalized(r.name)===normalized(f.name));
  if(record)counts[record.type]=(counts[record.type]||0)+1;
  else if(!records.some(r=>r.ids.includes(f.id))&&!CORE_FEAT_ID.test(String(f.id||'')))unknown.push(f.name);
 }
 return {counts,unknown};
}

const dice=(level,{firstLevel,every,offset=0})=>level>=firstLevel?1+Math.floor((level-firstLevel+offset)/every):0;
// Sneak attack dice from reviewed classes (they stack, DMG pp. 180, 182).
// `alternative` is the total under a second reading where a source's text and
// table disagree and no precedence rule settles it (review); `secondary` is a
// reading that a precedence rule set aside (shown for information only). Classes outside the reviewed list whose level table mentions
// sneak attack are listed as unknown.
export function sneakAttackFacts(classLevels,classData){
 let total=0,alternative=0,secondary=0;const unknown=[],detail=[];
 for(const [classId,level] of Object.entries(classLevels||{})){
  if(!(level>0))continue;
  const cls=classData(classId),record=data.sneakAttack.classes.find(r=>r.classId===classId);
  if(record&&cls&&!cls.custom&&cls.referenceId===record.classReferenceId){
   const d=dice(level,record),alt=record.alternative?dice(level,record.alternative):d,sec=record.secondary?dice(level,record.secondary):d;
   total+=d;alternative+=alt;secondary+=sec;if(d||alt||sec)detail.push({classId,name:cls.name,level,dice:d,alternativeDice:alt,secondaryDice:sec});
  }else if((cls?.rows||[]).slice(0,level).some(r=>/sneak attack/i.test(r?.special||'')))unknown.push(cls.name||classId);
 }
 return {dice:total,alternativeDice:alternative,secondaryDice:secondary,detail,unknown};
}

export const spontaneousArcaneClass=(classId,cls)=>data.spontaneousArcane.some(r=>r.classId===classId&&cls&&!cls.custom&&cls.referenceId===r.classReferenceId);
export function spellAccessFor(classId,cls){
 const r=data.spellAccess.find(x=>x.classId===classId);
 return r&&cls&&!cls.custom&&cls.referenceId===r.classReferenceId?r.access:null;
}

export function validatePrestigeEntryFacts(value=data){
 const errors=[];
 if(value?.schemaVersion!==1||value.kind!=='prestige-entry-facts')return ['Invalid prestige entry facts schema.'];
 const ok=s=>s&&typeof s.bookId==='string'&&Number.isInteger(s.pdfPage)&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&s.quote.trim();
 for(const f of value.featTypes||[])if(!['metamagic','item-creation'].includes(f.type)||!f.name||!Array.isArray(f.ids)||!f.ids.length||!f.sources?.every(ok))errors.push('Invalid feat type record: '+f?.name);
 for(const c of value.sneakAttack?.classes||[])if(!c.classId||!c.classReferenceId||!(c.firstLevel>=1)||!(c.every>=1)||!c.sources?.every(ok))errors.push('Invalid sneak attack record: '+c?.classId);
 for(const c of [...(value.spontaneousArcane||[]),...(value.spellAccess||[])])if(!c.classId||!c.classReferenceId||!c.sources?.length||!c.sources.every(ok))errors.push('Invalid class record: '+c?.classId);
 return errors;
}
export function prestigeEntryFactQuotes(value=data){
 return [...value.featTypes.flatMap(f=>f.sources.map(s=>['feat type '+f.name,s])),...(value.sneakAttack.stacking||[]).map(s=>['sneak attack stacking',s]),...value.sneakAttack.classes.flatMap(c=>c.sources.map(s=>['sneak attack '+c.classId,s])),...value.spontaneousArcane.flatMap(c=>c.sources.map(s=>['spontaneous '+c.classId,s])),...value.spellAccess.flatMap(c=>c.sources.map(s=>['spell access '+c.classId,s]))];
}

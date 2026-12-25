// Spellcasting advancement of supplement prestige classes (DATA-008).
// src/book-classes.json comes from the catalog import, which set `advance`
// only when a table row named spellcasting, arcane or divine. Many supplement
// tables carry that word in the column header and print "+1 level of existing
// class" in the rows, so those levels offered nothing to advance. The reviewed
// records in src/rules-data/prestige-spellcasting-advancement.json set the
// levels from the book table and are applied on top of the import.
import data from '../rules-data/prestige-spellcasting-advancement.json' with {type:'json'};

export const prestigeSpellcastingAdvancement=data;
const TRADITIONS=['any','arcane','divine','arcane-spontaneous'];

export function validatePrestigeSpellcastingAdvancement(value=data){
 if(value?.schemaVersion!==1||value.kind!=='prestige-spellcasting-advancement'||!Array.isArray(value.records))return ['Invalid prestige spellcasting advancement schema.'];
 const errors=[],seen=new Set();
 const source=s=>s&&typeof s.bookId==='string'&&Number.isInteger(s.pdfPage)&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&s.quote.trim();
 for(const r of value.records){
  const levels=Array.isArray(r?.levels)?r.levels:[];
  if(!r?.classId||seen.has(r.classId))errors.push('Missing or duplicate class: '+r?.classId);
  seen.add(r?.classId);
  if(!levels.length||!levels.every((n,i)=>Number.isInteger(n)&&n>=1&&(i===0||n>levels[i-1])))errors.push('Invalid levels: '+r?.classId);
  if(!TRADITIONS.includes(r?.tradition))errors.push('Invalid tradition: '+r?.classId);
  if(r?.classes!==undefined&&!(Array.isArray(r.classes)&&r.classes.length&&r.classes.every(c=>typeof c==='string'&&c)))errors.push('Invalid class list: '+r?.classId);
  if((r?.reviewLevels||[]).some(n=>levels.includes(n)))errors.push('A review level is also applied: '+r?.classId);
  if(!Array.isArray(r?.sources)||r.sources.length<2||!r.sources.every(source)||r.sources.some(s=>s.bookId!==r.bookId))errors.push('Invalid sources: '+r?.classId);
 }
 return errors;
}

export function prestigeAdvancementQuotes(value=data){
 return value.records.flatMap(r=>r.sources.map(s=>[r.classId,s]));
}

// Returns a copy of the class catalog with the reviewed levels applied. A record
// only applies to the class of the same book; rows outside the record keep
// their imported values.
export function applySpellcastingAdvancement(classes,value=data){
 const out={...classes};
 for(const r of value.records){
  const cls=classes[r.classId];
  if(!cls||cls.bookId!==r.bookId)continue;
  const rows=(cls.rows||[]).map(row=>{
   if(!r.levels.includes(row.level))return row;
   return {...row,advance:true,advanceTradition:r.tradition,...(r.classes?{advanceClasses:r.classes}:{}),advanceSource:r.classId};
  });
  out[r.classId]={...cls,rows,castingAdvance:true};
 }
 return out;
}

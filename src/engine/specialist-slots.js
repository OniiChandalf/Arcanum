import rules from '../rules-data/specialist-slots.json' with {type:'json'};
import {spellSchools} from './spell-dc.js';

// The specialist wizard's extra slot of the specialty school at each spell
// level (PHB p. 57). Pure: the caller passes the specialty, the wizard's slot
// rows, the known spells with their School lines and the stored choices.
export const specialistSlotRules=rules;
const LEVELS=['0','1','2','3','4','5','6','7','8','9'];

// known: [{spellId, level, school (School line), name}]
export function specialistSlotOptions({school,known=[],slotLevel}){
 const id=String(school||'').trim().toLowerCase();
 if(!id)return [];
 return (Array.isArray(known)?known:[]).filter(s=>Number.isInteger(s.level)&&s.level<=slotLevel&&spellSchools(s.school).includes(id))
  .sort((a,b)=>b.level-a.level||String(a.name).localeCompare(String(b.name)));
}
const validEntry=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.spellId==='string'&&v.spellId&&(v.spent===undefined||typeof v.spent==='boolean');
export function normalizeSpecialistSlots(raw){
 const out={};
 if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const k of LEVELS)if(validEntry(raw[k]))out[k]={spellId:raw[k].spellId,spent:raw[k].spent===true};
 return out;
}
export function specialistSlotImportErrors(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['Specialist slots must be an object.'];
 return Object.entries(raw).flatMap(([k,v])=>!LEVELS.includes(k)?['Specialist slot level must be 0 to 9: '+k]:validEntry(v)?[]:['Invalid specialist slot at level '+k+'.']);
}
// slots: rows from spellSlots(); a specialist slot exists where row.specialist > 0.
export function evaluateSpecialistSlots({school,slots=[],known=[],raw}={}){
 const stored=normalizeSpecialistSlots(raw);
 return slots.filter(s=>s.specialist>0).map(s=>{
  const options=specialistSlotOptions({school,known,slotLevel:s.level}),entry=stored[String(s.level)];
  const chosen=entry?options.find(o=>o.spellId===entry.spellId)||null:null;
  return {level:s.level,options,chosen,spent:!!(chosen&&entry.spent),problem:entry&&!chosen?'The prepared spell is not a known '+school+' spell of this level or lower.':null};
 });
}
export function prepareSpecialistSlot(raw,level,option){
 const next=normalizeSpecialistSlots(raw);
 if(option)next[String(level)]={spellId:option.spellId,spent:false};else delete next[String(level)];
 return Object.keys(next).length?next:undefined;
}
export function spendSpecialistSlot(raw,level){
 const next=normalizeSpecialistSlots(raw),k=String(level);
 if(!next[k]||next[k].spent)return null;
 next[k]={...next[k],spent:true};
 return next;
}
export function refreshSpecialistSlots(raw){
 const next=normalizeSpecialistSlots(raw);
 for(const k of Object.keys(next))next[k]={...next[k],spent:false};
 return Object.keys(next).length?next:undefined;
}
export function validateSpecialistSlotRules(r=rules){
 const errors=[];
 if(r?.kind!=='specialist-slots'||r.schemaVersion!==1)errors.push('Unexpected specialist slot schema.');
 if(r?.classId!=='wizard')errors.push('Specialist slots belong to the wizard.');
 if(!Array.isArray(r?.sources)||!r.sources.length)errors.push('Missing specialist slot sources.');
 return errors;
}
export function specialistSlotQuotes(r=rules){return r.sources.map(s=>['specialist-slots',s]);}

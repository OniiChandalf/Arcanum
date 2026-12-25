import rules from '../rules-data/domain-spells.json' with {type:'json'};

// Domain spells of the 22 PHB cleric domains (PHB pp. 185-189) and the
// cleric's daily domain spell slot per spell level (PHB pp. 32, 180).
// Pure: the caller passes the recorded domains, the regular slot rows and the
// stored domain slot choices.
export const domainSpellRules=rules;
const LEVELS=['1','2','3','4','5','6','7','8','9'];

export function domainSpellList(domainId,r=rules){return r.domains.find(d=>d.domainId===domainId)?.spells||[];}
// Domain spells that fit a domain slot of this level: that level or lower (PHB p. 180).
export function domainSpellOptions(domainIds,slotLevel,r=rules){
 const out=[];
 for(const id of Array.isArray(domainIds)?domainIds:[]){
  const domain=r.domains.find(d=>d.domainId===id);if(!domain)continue;
  for(const s of domain.spells)if(s.level<=slotLevel)out.push({...s,domainId:domain.domainId,domainName:domain.name});
 }
 return out.sort((a,b)=>b.level-a.level||a.domainName.localeCompare(b.domainName));
}
const validEntry=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.spellId==='string'&&v.spellId&&typeof v.domainId==='string'&&v.domainId&&(v.spent===undefined||typeof v.spent==='boolean');
export function normalizeDomainSlots(raw){
 const out={};
 if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const k of LEVELS)if(validEntry(raw[k]))out[k]={spellId:raw[k].spellId,domainId:raw[k].domainId,spent:raw[k].spent===true};
 return out;
}
export function domainSlotImportErrors(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['Domain spell slots must be an object.'];
 const errors=[];
 for(const [k,v] of Object.entries(raw)){
  if(!LEVELS.includes(k))errors.push('Domain spell slot level must be 1 to 9: '+k);
  else if(!validEntry(v))errors.push('Invalid domain spell slot at level '+k+'.');
 }
 return errors;
}
// slots: rows from spellSlots(); a domain slot exists where row.domain > 0.
export function evaluateDomainSlots({domainIds=[],slots=[],raw}={},r=rules){
 const stored=normalizeDomainSlots(raw);
 return slots.filter(s=>s.domain>0&&s.level>=1&&s.level<=9).map(s=>{
  const options=domainSpellOptions(domainIds,s.level,r),entry=stored[String(s.level)];
  const chosen=entry?options.find(o=>o.spellId===entry.spellId&&o.domainId===entry.domainId)||null:null;
  return {level:s.level,options,chosen,spent:!!(chosen&&entry.spent),problem:entry&&!chosen?'The prepared domain spell is not from a recorded domain at this level or lower.':null};
 });
}
// Choose (or clear with null) the spell in the domain slot of one level.
export function prepareDomainSlot(raw,level,option){
 const next=normalizeDomainSlots(raw);
 if(option)next[String(level)]={spellId:option.spellId,domainId:option.domainId,spent:false};else delete next[String(level)];
 return Object.keys(next).length?next:undefined;
}
export function spendDomainSlot(raw,level){
 const next=normalizeDomainSlots(raw),k=String(level);
 if(!next[k]||next[k].spent)return null;
 next[k]={...next[k],spent:true};
 return next;
}
// Refreshing spells keeps the prepared domain spells and makes them castable again.
export function refreshDomainSlots(raw){
 const next=normalizeDomainSlots(raw);
 for(const k of Object.keys(next))next[k]={...next[k],spent:false};
 return Object.keys(next).length?next:undefined;
}
export function validateDomainSpellRules(r=rules,spellIds=null){
 const errors=[];
 if(r?.kind!=='domain-spells'||r.schemaVersion!==1)errors.push('Unexpected domain spells schema.');
 if(!Array.isArray(r?.slotSources)||!r.slotSources.length)errors.push('Missing domain slot sources.');
 const seen=new Set();
 for(const d of r?.domains||[]){
  if(seen.has(d.domainId))errors.push('Duplicate domain: '+d.domainId);seen.add(d.domainId);
  const levels=(d.spells||[]).map(s=>s.level).join(',');
  if(levels!=='1,2,3,4,5,6,7,8,9')errors.push('Domain '+d.domainId+' must list one spell for each level 1 to 9.');
  for(const s of d.spells||[]){
   if(!s.name||!s.spellId)errors.push('Incomplete domain spell in '+d.domainId+'.');
   else if(spellIds&&!spellIds.has(s.spellId))errors.push('Unknown compendium spell '+s.spellId+' in '+d.domainId+'.');
  }
  if(!d.sources?.length)errors.push('Missing sources for '+d.domainId+'.');
 }
 return errors;
}
export function domainSpellQuotes(r=rules){
 return [...r.slotSources.map(s=>['domain-slots',s]),...r.domains.flatMap(d=>d.sources.map(s=>['domain-spells:'+d.domainId,s]))];
}

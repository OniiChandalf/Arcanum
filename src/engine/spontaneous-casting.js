import rules from '../rules-data/spontaneous-casting.json' with {type:'json'};

// Spontaneous casting (PHB pp. 32, 33, 35): a cleric loses a prepared spell to
// cast a cure or inflict spell, a druid to cast summon nature's ally, of the
// same level or lower. Pure.
export const spontaneousCastingRules=rules;
const short={'player-s-handbook':'PHB'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);
const norm=s=>String(s||'').toLowerCase().replace(/\u2019/g,"'");

// Which conversion a character's class allows. energy: 'positive' | 'negative' (recorded choice).
export function spontaneousKind({classId,alignment,energy}){
 const c=rules.classes[classId];
 if(!c)return {kind:null,needsChoice:false,source:''};
 const source=c.sources.map(cite).join(', ');
 if(classId==='druid')return {kind:'summon',needsChoice:false,source};
 const a=norm(alignment);
 if(/\bgood\b/.test(a))return {kind:'cure',needsChoice:false,source};
 if(/\bevil\b/.test(a))return {kind:'inflict',needsChoice:false,source};
 if(energy==='positive')return {kind:'cure',needsChoice:false,source};
 if(energy==='negative')return {kind:'inflict',needsChoice:false,source};
 return {kind:null,needsChoice:true,source};
}
// candidates: [{spellId, name, level}] from the class spell list.
export function conversionOptions({classId,kind,candidates=[],maxLevel}){
 const k=rules.classes[classId]?.kinds?.[kind];
 if(!k)return [];
 return (Array.isArray(candidates)?candidates:[]).filter(s=>Number.isInteger(s.level)&&s.level<=maxLevel&&(k.nameWord?new RegExp('\\b'+k.nameWord+'\\b').test(norm(s.name)):norm(s.name).startsWith(k.nameStartsWith)))
  .sort((a,b)=>b.level-a.level||String(a.name).localeCompare(String(b.name)));
}
export function spontaneousEnergyImportErrors(raw){return raw===undefined||raw==='positive'||raw==='negative'?[]:['Spontaneous casting energy must be positive or negative.'];}
export function validateSpontaneousCastingRules(r=rules){
 const errors=[];
 if(r?.kind!=='spontaneous-casting'||r.schemaVersion!==1)errors.push('Unexpected spontaneous casting schema.');
 for(const id of ['cleric','druid'])if(!r?.classes?.[id]?.sources?.length||!Object.keys(r.classes[id].kinds||{}).length)errors.push('Incomplete spontaneous casting class: '+id);
 return errors;
}
export function spontaneousCastingQuotes(r=rules){return Object.entries(r.classes).flatMap(([id,c])=>c.sources.map(s=>['spontaneous-casting:'+id,s]));}

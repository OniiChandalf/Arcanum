import rules from '../rules-data/negative-levels.json' with {type:'json'};

// Negative levels from energy drain (DMG p. 293; Rules Compendium p. 49).
// Pure: the count comes from the character, the rows go to the other engines.
export const negativeLevelRules=rules;
const ref={bookId:rules.sources[0].bookId,pdfPage:rules.sources[0].pdfPage};
const source='Negative levels (RC 49, DMG 293)';

export function normalizeNegativeLevels(raw){return Number.isInteger(raw)&&raw>0?raw:0;}
export function negativeLevelImportErrors(raw){
 if(raw===undefined)return [];
 return Number.isInteger(raw)&&raw>=0&&raw<=100?[]:['Negative levels must be a whole number from 0 to 100.'];
}
// facts: {level}
export function evaluateNegativeLevels(raw,{level=0}={}){
 const count=normalizeNegativeLevels(raw),p=rules.perLevel;
 const row=(stat,value)=>({stat,source,sourceId:'condition:negative-levels',type:'untyped',value,sourceRef:ref});
 if(!count)return {count:0,attackRows:[],saveRows:[],skillRows:[],initiativeRows:[],abilityCheck:0,hitPoints:0,effectiveLevel:0,slain:false,notes:[]};
 return {count,
  attackRows:[row('attacks',p.attacks*count)],
  saveRows:[row('saves',p.saves*count)],
  skillRows:[row('skills',p.skills*count)],
  initiativeRows:[row('initiative',p.abilityChecks*count)],
  abilityCheck:p.abilityChecks*count,hitPoints:p.hitPoints*count,effectiveLevel:p.effectiveLevel*count,
  slain:level>0&&count>=level,
  notes:['Spellcasters lose one available spell of the highest level they can cast and prepare or regain one fewer slot of that level.','Reduce any other level-based number (turning level, class feature uses, save DCs) by '+count+'.','After 24 hours: a Fortitude save per negative level; a failed save removes it and costs one level.']};
}
export function validateNegativeLevelRules(r=rules){
 const errors=[];
 if(r?.kind!=='negative-levels'||r.schemaVersion!==1)errors.push('Unexpected negative levels schema.');
 for(const k of ['attacks','saves','skills','abilityChecks','hitPoints','effectiveLevel'])if(!Number.isInteger(r?.perLevel?.[k]))errors.push('Missing per-level value: '+k);
 if(!Array.isArray(r?.sources)||!r.sources.length)errors.push('Missing sources.');
 return errors;
}
export function negativeLevelQuotes(r=rules){return r.sources.map(s=>['negative-levels',s]);}

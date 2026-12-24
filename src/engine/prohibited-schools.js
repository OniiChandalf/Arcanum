import rules from '../rules-data/prohibited-schools.json' with {type:'json'};
import {spellSchools} from './spell-dc.js';

// Prohibited schools of a specialist wizard (PHB p. 57; Rules Compendium
// p. 123 for dual-school spells). Pure: the caller passes the specialty,
// the recorded prohibited schools and a spell's School line.
export const prohibitedSchoolRules=rules;
const short={'player-s-handbook':'PHB','rules-compendium':'RC'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);
export const prohibitedSchoolSource=[...new Set(rules.sources.map(cite))].join(', ');

const known=new Set(rules.schools);
export function prohibitedSchoolCount(school){return known.has(school)?rules.count[school]??rules.count.default:0;}
// The schools a specialist may give up: never the specialty or divination.
export function prohibitedSchoolChoices(school){return known.has(school)?rules.schools.filter(s=>s!==school&&!rules.neverProhibited.includes(s)):[];}
export function normalizeProhibitedSchools(raw){return [...new Set((Array.isArray(raw)?raw:[]).filter(s=>known.has(s)))].sort((a,b)=>rules.schools.indexOf(a)-rules.schools.indexOf(b));}
// Problems with the recorded choice; an empty list means it is complete and valid.
export function prohibitedSchoolProblems(school,raw){
 const count=prohibitedSchoolCount(school);if(!count)return [];
 const chosen=normalizeProhibitedSchools(raw),allowed=new Set(prohibitedSchoolChoices(school)),problems=[];
 for(const s of chosen)if(!allowed.has(s))problems.push(s===school?'The specialty school cannot also be prohibited.':s+' can never be a prohibited school ('+cite(rules.sources[1])+').');
 if(chosen.length!==count)problems.push((/^[aeiou]/i.test(school)?'An ':'A ')+school.toLowerCase()+' specialist gives up '+(count===1?'one other school':'two other schools')+' ('+cite(rules.sources[0])+').');
 return problems;
}
// The prohibited schools a spell belongs to (lower case); a dual-school spell is ruled out by either school.
export function spellProhibitedSchools(schoolLine,raw){
 const prohibited=new Set(normalizeProhibitedSchools(raw).map(s=>s.toLowerCase()));
 return spellSchools(schoolLine).filter(s=>prohibited.has(s));
}
export function prohibitedSchoolImportErrors(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>2||raw.some(s=>!known.has(s))||new Set(raw).size!==raw.length||raw.some(s=>rules.neverProhibited.includes(s)))return ['Prohibited schools must be up to two different schools other than divination.'];
 return [];
}
export function validateProhibitedSchoolRules(r=rules){
 const errors=[];
 if(r?.kind!=='prohibited-schools'||r.schemaVersion!==1)errors.push('Unexpected prohibited school schema.');
 if(!Array.isArray(r?.schools)||r.schools.length!==8)errors.push('The eight schools of arcane magic are required.');
 if(r?.count?.default!==2||r?.count?.Divination!==1)errors.push('Prohibited school counts do not match PHB p. 57.');
 if(!r?.sources?.length)errors.push('Missing prohibited school sources.');
 return errors;
}
export function prohibitedSchoolQuotes(r=rules){return r.sources.map(s=>['prohibited-schools',s]);}

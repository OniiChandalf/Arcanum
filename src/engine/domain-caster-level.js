import rules from '../rules-data/domain-caster-level.json' with {type:'json'};
import {spellSchools} from './spell-dc.js';

// Cleric domains that cast a kind of spell at +1 caster level (PHB pp.
// 186-187). Pure: the caller passes the recorded domains and the spell's
// School line, for example "Abjuration [Good]" or "Conjuration (Healing)".
export const domainCasterLevelRules=rules;
const cite=s=>(s.bookId==='player-s-handbook'?'PHB ':s.bookId+' ')+(s.printedPage??s.pdfPage);
const inside=(line,open,close)=>[...String(line||'').matchAll(new RegExp('\\'+open+'([^\\'+close+']*)\\'+close,'g'))].flatMap(m=>m[1].split(',')).map(s=>s.trim().toLowerCase()).filter(Boolean);
export function spellDescriptors(schoolLine){return inside(schoolLine,'[',']');}
export function spellSubschools(schoolLine){return inside(schoolLine,'(',')');}
function matches(m,schoolLine){
 if(m.descriptor)return spellDescriptors(schoolLine).includes(m.descriptor);
 if(m.subschool)return spellSubschools(schoolLine).includes(m.subschool);
 if(m.school)return spellSchools(schoolLine).includes(m.school);
 return false;
}
export function domainCasterLevelBonus({domains=[],schoolLine=''}={}){
 const chosen=new Set(Array.isArray(domains)?domains:[]);
 const rows=rules.domains.filter(d=>chosen.has(d.domainId)&&matches(d.match,schoolLine)).map(d=>({label:d.name,value:1,source:cite(d.source)}));
 return {bonus:rows.reduce((t,r)=>t+r.value,0),rows};
}
export function domainCasterLevelExplanation(r){return r.rows.map(x=>'+'+x.value+' '+x.label+' ('+x.source+')').join(', ');}
export function validateDomainCasterLevelRules(r=rules){
 const errors=[];
 if(r?.kind!=='domain-caster-level'||r.schemaVersion!==1)errors.push('Unexpected domain caster level schema.');
 for(const d of r?.domains||[])if(!d.domainId||!d.source||!d.match||Object.keys(d.match).length!==1)errors.push('Incomplete domain caster level entry: '+d.domainId);
 if((r?.domains||[]).length!==6)errors.push('Six PHB domains raise caster level.');
 return errors;
}
export function domainCasterLevelQuotes(r=rules){return [...r.domains.map(d=>['domain-caster-level:'+d.domainId,d.source]),...r.sources.map(s=>['domain-caster-level',s])];}

import rules from '../rules-data/caster-level-checks.json' with {type:'json'};

// Caster level checks (Rules Compendium p. 31; PHB p. 177) and the Spell
// Penetration feats against spell resistance (PHB pp. 95, 100). Pure.
export const casterLevelCheckRules=rules;
const short={'player-s-handbook':'PHB','rules-compendium':'RC'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);

export function evaluateCasterLevelChecks({casterLevel=0,feats=[]}={}){
 const cl=Number.isInteger(casterLevel)&&casterLevel>0?casterLevel:0,names=new Set((Array.isArray(feats)?feats:[]).map(f=>f?.name));
 const base=[{label:'Caster level',value:cl,source:cite(rules.sources[0])}];
 const sr=[...base];
 for(const f of rules.spellResistanceFeats)if(names.has(f.name))sr.push({label:f.name,value:f.bonus,source:cite(f.sources[0])});
 const total=rows=>rows.reduce((t,r)=>t+r.value,0);
 return {general:{bonus:total(base),rows:base},spellResistance:{bonus:total(sr),rows:sr}};
}
export function casterLevelCheckExplanation(check){return check.rows.map(r=>'+'+r.value+' '+r.label+' ('+r.source+')').join(', ');}
export function validateCasterLevelCheckRules(r=rules){
 const errors=[];
 if(r?.kind!=='caster-level-checks'||r.schemaVersion!==1)errors.push('Unexpected caster level check schema.');
 if(r?.die!=='1d20')errors.push('Caster level checks use 1d20.');
 if(!Array.isArray(r?.sources)||!r.sources.length)errors.push('Missing caster level check sources.');
 for(const f of r?.spellResistanceFeats||[])if(!f.name||!Number.isInteger(f.bonus)||!f.sources?.length)errors.push('Incomplete feat entry: '+f.name);
 return errors;
}
export function casterLevelCheckQuotes(r=rules){return [...r.sources,...r.spellResistanceFeats.flatMap(f=>f.sources)].map(s=>['caster-level-checks',s]);}

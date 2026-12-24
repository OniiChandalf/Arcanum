import rules from '../rules-data/spell-save-dc.json' with {type:'json'};

// Save DC of one spell (Rules Compendium p. 113; PHB p. 177), with the
// recorded school feats (PHB pp. 94, 100) and the gnome illusion trait
// (PHB p. 17). Pure: the caller passes the spell level for the casting class
// and the ability modifier that class uses for save DCs.
export const spellSaveDcRules=rules;
const ref=s=>({bookId:s.bookId,pdfPage:s.pdfPage});
const short={'player-s-handbook':'PHB','rules-compendium':'RC'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);

// First word of a School line: "Conjuration (Creation) [Acid]" -> "conjuration".
export function spellSchool(schoolLine){return spellSchools(schoolLine)[0]||'';}
// Every school of a School line; a dual-school spell ("Evocation/Transmutation
// [Cold]") belongs to both schools (Rules Compendium p. 123).
export function spellSchools(schoolLine){
 return [...new Set(String(schoolLine||'').split('/').map(part=>/^\s*([A-Za-z]+)/.exec(part)?.[1]?.toLowerCase()).filter(Boolean))];
}
// facts: {spellLevel, abilityMod, abilityName, school (School line), feats [{name, choice}], raceId}
export function evaluateSpellSaveDc({spellLevel=0,abilityMod=0,abilityName='ability',school='',feats=[],raceId=''}={}){
 const level=Number.isInteger(spellLevel)&&spellLevel>=0?spellLevel:0,mod=Number.isFinite(abilityMod)?abilityMod:0,schools=spellSchools(school),schoolId=schools[0]||'';
 const base=rules.formulaSources[0];
 const rows=[
  {label:'Base',value:rules.base,source:cite(base),sourceRef:ref(base)},
  {label:'Spell level',value:level,source:cite(base),sourceRef:ref(base)},
  {label:abilityName+' modifier',value:mod,source:cite(base),sourceRef:ref(base)}];
 if(schoolId){
  for(const f of rules.feats){
   // Taking the feat again for the same school does not stack (PHB pp. 94, 100),
   // nor does a feat for both schools of a dual-school spell (RC p. 123).
   const match=schools.find(id=>(feats||[]).some(x=>x&&x.name===f.name&&String(x.choice||'').trim().toLowerCase()===id));
   if(match)rows.push({extra:true,label:f.name+' ('+match[0].toUpperCase()+match.slice(1)+')',value:f.bonus,source:cite(f.sources[0]),sourceRef:ref(f.sources[0])});
  }
  for(const r of rules.racial)if(r.raceId===raceId&&schools.includes(r.school.toLowerCase()))rows.push({extra:true,label:r.name+' '+r.school.toLowerCase()+' spells',value:r.bonus,source:cite(r.sources[0]),sourceRef:ref(r.sources[0])});
 }
 return {dc:rows.reduce((t,r)=>t+r.value,0),school:schoolId,schools,rows};
}
// A spell whose Saving Throw line is just "None" allows no save, so no DC is shown.
export function spellAllowsNoSave(savingThrowLine){return /^\s*none\.?\s*$/i.test(String(savingThrowLine??''));}
export function spellDcExplanation(result){
 return result.rows.map(r=>(r.value<0?'−'+Math.abs(r.value):(r.label==='Base'?'':'+')+r.value)+' '+r.label+' ('+r.source+')').join(', ')+' = DC '+result.dc;
}
export function validateSpellSaveDcRules(r=rules){
 const errors=[];
 if(r?.kind!=='spell-save-dc'||r.schemaVersion!==1)errors.push('Unexpected spell save DC schema.');
 if(r?.base!==10)errors.push('Spell save DC base must be 10.');
 if(!Array.isArray(r?.formulaSources)||!r.formulaSources.length)errors.push('Missing formula sources.');
 for(const f of r?.feats||[])if(!f.name||!Number.isInteger(f.bonus)||!f.sources?.length)errors.push('Incomplete feat entry: '+f.name);
 for(const x of r?.racial||[])if(!x.raceId||!x.school||!Number.isInteger(x.bonus)||!x.sources?.length)errors.push('Incomplete racial entry: '+x.raceId);
 return errors;
}
export function spellSaveDcQuotes(r=rules){
 return [...r.formulaSources,...(r.dualSchoolSources||[]),...r.feats.flatMap(f=>f.sources),...r.racial.flatMap(x=>x.sources)].map(s=>['spell-save-dc',s]);
}

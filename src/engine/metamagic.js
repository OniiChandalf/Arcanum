import rules from '../rules-data/metamagic.json' with {type:'json'};

// The nine PHB metamagic feats (PHB pp. 93-102) and the Rules Compendium
// rules for preparing and casting metamagic spells (RC pp. 125, 129, 136,
// 139). Pure: the caller passes the spell, the chosen feats and the caster's
// slot rows; the result is the slot level, the effective level for the save
// DC, the casting time and any problems.
export const metamagicRules=rules;
const byName=new Map(rules.feats.map(f=>[f.name,f]));
const short={'player-s-handbook':'PHB','rules-compendium':'RC'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);

export function metamagicFeatNames(feats){
 const names=new Set((Array.isArray(feats)?feats:[]).map(f=>f?.name));
 return rules.feats.map(f=>f.name).filter(n=>names.has(n));
}
const longCasting=t=>/\b(round|rounds|minute|minutes|hour|hours|day|days)\b/i.test(t)&&!/full-round action/i.test(t);
// facts: {spellLevel, classId, mode ('prepared'|'spontaneous'), feats (chosen names), heightenTo,
//         knownFeats (names the character has), castingTime (the spell's line), slots (spellSlots rows)}
export function evaluateMetamagic({spellLevel=0,classId='',mode='prepared',feats=[],heightenTo=null,knownFeats=[],castingTime='',slots=[]}={}){
 const chosen=[...new Set((Array.isArray(feats)?feats:[]).filter(n=>byName.has(n)))].sort((a,b)=>rules.feats.findIndex(f=>f.name===a)-rules.feats.findIndex(f=>f.name===b));
 const problems=[],reviews=[],rows=[],known=new Set(knownFeats);
 const level=Number.isInteger(spellLevel)&&spellLevel>=0?spellLevel:0;
 let slotLevel=level,effectiveLevel=level;
 for(const name of chosen){
  const f=byName.get(name),src=f.sources[0];
  if(!known.has(name))problems.push('The character does not have '+name+'.');
  if(f.adjustment==='heighten'){
   const to=Number(heightenTo);
   if(!Number.isInteger(to)||to<=level||to>f.maxLevel){problems.push('Heighten Spell needs a target level above '+level+' and at most '+f.maxLevel+' ('+cite(src)+').');continue;}
   rows.push({name,levels:to-level,source:cite(src)});slotLevel+=to-level;effectiveLevel=to;
  }else{rows.push({name,levels:f.adjustment,source:cite(src)});slotLevel+=f.adjustment;}
  if(f.notSpontaneous&&mode==='spontaneous')problems.push(name+' cannot be applied to a spell cast spontaneously ('+cite(f.sources[1]||src)+').');
  if(f.name==='Quicken Spell'&&/^\s*1 round\s*$/i.test(castingTime))reviews.push('Casting time 1 round: PHB p. 174 calls it a full-round action, so it can be quickened ('+cite(src)+'), but '+cite(rules.rules[6])+' separates a full-round action from a casting time of 1 full round. DM review (MM-002).');
  else if(f.name==='Quicken Spell'&&longCasting(castingTime))problems.push('A spell whose casting time is more than 1 full-round action cannot be quickened ('+cite(src)+').');
  if((f.notClasses||[]).includes(classId))problems.push(name+' cannot enhance '+classId+' spells ('+cite(src)+').');
 }
 const available=(Array.isArray(slots)?slots:[]).filter(s=>s.available&&s.max>0).map(s=>s.level);
 if(chosen.length&&slotLevel>9)problems.push('A metamagic spell cannot use a slot above 9th level.');
 else if(chosen.length&&!available.includes(slotLevel))problems.push('No level '+slotLevel+' spell slot is available for this spell.');
 // Casting time (RC pp. 125, 139; PHB p. 98).
 const base=String(castingTime||'').trim();let time=base,timeNote='';
 if(chosen.includes('Quicken Spell')&&mode!=='spontaneous'){time='1 swift action';timeNote='Quickened: swift action, no attack of opportunity ('+cite(rules.rules[4])+').';}
 else if(chosen.length&&mode==='spontaneous'){
  if(/^1 standard action$/i.test(base)){time='1 full-round action';timeNote='Spontaneous metamagic: a standard action spell becomes a full-round action ('+cite(rules.rules[2])+').';}
  else if(/full-round action/i.test(base)||longCasting(base)){time=base+' + 1 full-round action';timeNote='Spontaneous metamagic: a longer casting time takes an extra full-round action ('+cite(rules.rules[3])+').';}
  else if(base){timeNote='The casting time change for this spell with spontaneous metamagic needs a DM ruling.';}
 }
 return {feats:chosen,rows,spellLevel:level,slotLevel,effectiveLevel,heightenTo:chosen.includes('Heighten Spell')?effectiveLevel:null,castingTime:time,timeNote,problems,reviews};
}
export function metamagicLabel(feats,heightenTo){
 return (feats||[]).map(n=>n==='Heighten Spell'&&heightenTo?'Heightened to '+heightenTo:n.replace(/ Spell$/,'').replace(/^(Empower|Enlarge|Extend|Maximize|Quicken|Silent|Still|Widen)$/,m=>({Empower:'Empowered',Enlarge:'Enlarged',Extend:'Extended',Maximize:'Maximized',Quicken:'Quickened',Silent:'Silent',Still:'Stilled',Widen:'Widened'})[m])).join(', ');
}
// Prepared metamagic spells are stored in ch.metamagicPrepared:
// [{id, spellId, classId, spellLevel, feats, heightenTo?, slotLevel, spent}]
const validEntry=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.id==='string'&&v.id&&typeof v.spellId==='string'&&v.spellId&&typeof v.classId==='string'&&v.classId
 &&Number.isInteger(v.spellLevel)&&v.spellLevel>=0&&v.spellLevel<=9&&Number.isInteger(v.slotLevel)&&v.slotLevel>=0&&v.slotLevel<=9
 &&Array.isArray(v.feats)&&v.feats.length>0&&v.feats.every(n=>typeof n==='string')&&(v.heightenTo===undefined||v.heightenTo===null||Number.isInteger(v.heightenTo)&&v.heightenTo>=1&&v.heightenTo<=9)&&(v.spent===undefined||typeof v.spent==='boolean');
export function normalizeMetamagicPrepared(raw){return (Array.isArray(raw)?raw:[]).filter(validEntry).map(v=>({...v,spent:v.spent===true}));}
export function metamagicImportErrors(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw))return ['Prepared metamagic spells must be a list.'];
 return raw.flatMap((v,i)=>validEntry(v)?[]:['Invalid prepared metamagic spell at position '+(i+1)+'.']);
}
export function metamagicSlotUse(raw,classId,slotLevel){
 const list=normalizeMetamagicPrepared(raw).filter(v=>v.classId===classId&&v.slotLevel===slotLevel);
 return {prepared:list.length,spent:list.filter(v=>v.spent).length};
}
export function refreshMetamagic(raw,classId=null){
 const list=normalizeMetamagicPrepared(raw).map(v=>classId&&v.classId!==classId?v:{...v,spent:false});
 return list.length?list:undefined;
}
export function validateMetamagicRules(r=rules){
 const errors=[];
 if(r?.kind!=='metamagic'||r.schemaVersion!==1)errors.push('Unexpected metamagic schema.');
 if(!Array.isArray(r?.rules)||r.rules.length<7)errors.push('Missing metamagic rule sources.');
 for(const f of r?.feats||[]){
  if(!f.name||!(Number.isInteger(f.adjustment)&&f.adjustment>0||f.adjustment==='heighten'))errors.push('Invalid metamagic feat: '+f.name);
  if(!f.sources?.length)errors.push('Missing sources for '+f.name);
 }
 return errors;
}
export function metamagicQuotes(r=rules){return [...r.rules.map(s=>['metamagic',s]),...r.feats.flatMap(f=>f.sources.map(s=>['metamagic:'+f.name,s]))];}

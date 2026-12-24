// Pure evaluation of an explicitly supplied advancement snapshot. No text
// parsing, implicit history reconstruction, I/O or imported-code execution.
const abilities=['str','dex','con','int','wis','cha'];
const normalized=s=>String(s??'').trim().toLowerCase();
// The nine alignments as stored on characters (src/rules.js ALIGNMENTS).
const ALIGNMENT_NAMES=['Lawful good','Neutral good','Chaotic good','Lawful neutral','True neutral','Chaotic neutral','Lawful evil','Neutral evil','Chaotic evil'];
export function validateRequirement(root){
 const errors=[];let nodes=0;
 function visit(node,depth=0){
  if(++nodes>128||depth>12){errors.push('Requirement tree exceeds supported limits.');return;}
  if(!node||typeof node!=='object'||Array.isArray(node)){errors.push('Requirement must be an object.');return;}
  const fields={all:['op','children'],any:['op','children'],ability:['op','ability','minimum'],bab:['op','minimum'],feat:['op','name','ids','choice','choiceLabel','reviewChoices'],race:['op','name','ids','reviewNames'],skill:['op','skill','name','minimum'],spellcasting:['op','tradition','minimumLevel'],martialWeapons:['op'],alignment:['op','name','allowed'],special:['op','text']};
  const keys=Object.hasOwn(fields,node.op)?fields[node.op]:null;
  if(keys&&Object.keys(node).some(k=>!keys.includes(k)))errors.push('Unsupported requirement field.');
  if(['all','any'].includes(node.op)){
   if(!Array.isArray(node.children)||!node.children.length||node.children.length>64){errors.push('Logical requirements need 1–64 children.');return;}
   for(const child of node.children)visit(child,depth+1);
  }else if(node.op==='ability'||node.op==='bab'){
   if(node.op==='ability'&&!abilities.includes(node.ability))errors.push('Unknown ability.');
   if(!Number.isFinite(node.minimum)||!Number.isInteger(node.minimum)||node.minimum<0)errors.push('Minimum must be a nonnegative integer.');
  }else if(node.op==='skill'){
   if(typeof node.skill!=='string'||!/^[a-z0-9-]+$/.test(node.skill)||typeof node.name!=='string'||!node.name.trim())errors.push('Skill identity is incomplete.');
   if(!Number.isFinite(node.minimum)||!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Skill rank minimum must be a positive integer.');
  }else if(node.op==='spellcasting'){
   if(!['arcane','divine'].includes(node.tradition))errors.push('Spellcasting tradition must be arcane or divine.');
   if(!Number.isInteger(node.minimumLevel)||node.minimumLevel<0||node.minimumLevel>9)errors.push('Spell level must be an integer from 0 to 9.');
  }else if(node.op==='martialWeapons'){
   // No parameters: proficiency with all martial weapons.
  }else if(node.op==='alignment'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.allowed)||!node.allowed.length||node.allowed.some(a=>!ALIGNMENT_NAMES.includes(a))||new Set(node.allowed).size!==node.allowed.length)errors.push('Alignment requirement needs a name and known, distinct alignments.');
  }else if(node.op==='special'){
   if(typeof node.text!=='string'||!node.text.trim())errors.push('Special requirement needs its text.');
  }else if(node.op==='feat'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id))errors.push('Feat identity is incomplete.');
   if(node.choice!==undefined&&(typeof node.choice!=='string'||!node.choice.trim()))errors.push('Feat choice is invalid.');
   if(node.choiceLabel!==undefined&&(node.choice===undefined||typeof node.choiceLabel!=='string'||!node.choiceLabel.trim()))errors.push('Feat choice label is invalid.');
   if(node.reviewChoices!==undefined&&(node.choice===undefined||!Array.isArray(node.reviewChoices)||!node.reviewChoices.length||node.reviewChoices.some(c=>typeof c!=='string'||!c.trim())))errors.push('Feat review choices are invalid.');
  }else if(node.op==='race'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id))errors.push('Race identity is incomplete.');
   if(node.reviewNames!==undefined&&(!Array.isArray(node.reviewNames)||!node.reviewNames.length||node.reviewNames.some(n=>typeof n!=='string'||!n.trim())))errors.push('Race review names are invalid.');
  }else errors.push('Unsupported requirement operation: '+String(node.op));
 }
 visit(root);return errors;
}

export function evaluatePrerequisite(requirement,facts={}){
 const errors=validateRequirement(requirement);
 if(errors.length)return {status:'review',label:'Rule requires review',reason:errors.join(' '),children:[]};
 function evaluate(node){
  if(['all','any'].includes(node.op)){
   const children=node.children.map(evaluate),statuses=children.map(c=>c.status);
   const status=node.op==='all'?(statuses.includes('unmet')?'unmet':statuses.includes('review')?'review':'met'):(statuses.includes('met')?'met':statuses.includes('review')?'review':'unmet');
   return {op:node.op,status,label:node.op==='all'?'All requirements':'At least one requirement',children};
  }
  if(node.op==='ability'||node.op==='bab'){
   const actual=node.op==='ability'?facts.abilities?.[node.ability]:facts.bab;
   const label=node.op==='ability'?node.ability.toUpperCase()+' '+node.minimum:'BAB +'+node.minimum;
   return {op:node.op,label,required:node.minimum,actual:Number.isFinite(actual)?actual:null,status:!Number.isFinite(actual)?'review':actual>=node.minimum?'met':'unmet',reason:!Number.isFinite(actual)?'This snapshot has no usable value.':'Current value: '+actual};
  }
  if(node.op==='skill'){
   // Ranks, not modifiers: cross-class half ranks count as halves (PHB 62).
   const label=node.name+' '+node.minimum+' ranks';
   if(!facts.ranks||typeof facts.ranks!=='object')return {op:node.op,label,required:node.minimum,actual:null,status:'review',reason:'The snapshot has no skill ranks.'};
   const actual=Number(facts.ranks[node.skill]??0);
   if(!Number.isFinite(actual)||actual<0)return {op:node.op,label,required:node.minimum,actual:null,status:'review',reason:'The recorded ranks are not a valid number.'};
   return {op:node.op,label,required:node.minimum,actual,status:actual>=node.minimum?'met':'unmet',reason:'Current ranks: '+actual};
  }
  if(node.op==='spellcasting')return evaluateSpellcasting(node,facts);
  if(node.op==='race'){
   // facts.race: {id, name, bookId}. Only the listed IDs of the core race
   // list (no bookId) are credited; a race whose name contains one of
   // reviewNames as a whole word (for example "Wood Elf") needs DM review.
   const race=facts.race;
   if(!race||typeof race.id!=='string')return {op:node.op,label:node.name,status:'review',reason:'The race is unknown or not in the race list.'};
   if(node.ids.includes(race.id)&&!race.bookId)return {op:node.op,label:node.name,status:'met',actual:race.name,reason:'Race: '+race.name+'.'};
   const words=normalized(race.name).split(/[^a-z]+/).filter(Boolean);
   const lookalike=(node.reviewNames||[]).some(n=>words.includes(normalized(n)));
   return {op:node.op,label:node.name,status:lookalike?'review':'unmet',actual:race.name,reason:lookalike?'Race: '+race.name+'. Whether it counts is a DM decision.':'Race: '+race.name+'.'};
  }
  if(node.op==='alignment'){
   // The record lists the allowed alignments explicitly (for example
   // "Any evil" = lawful evil, neutral evil, chaotic evil); nothing is parsed.
   const actual=ALIGNMENT_NAMES.find(a=>normalized(a)===normalized(facts.alignment));
   if(!actual)return {op:node.op,label:'Alignment: '+node.name,status:'review',reason:'The character has no recognised alignment.'};
   return {op:node.op,label:'Alignment: '+node.name,actual,status:node.allowed.includes(actual)?'met':'unmet',reason:'Current alignment: '+actual+'.'};
  }
  // A requirement that depends on events in play (for example the assassin's
  // kill) can never be checked from the sheet: always the DM's decision.
  if(node.op==='special')return {op:node.op,label:'Special: '+node.text,status:'review',reason:'This cannot be checked from the character sheet. Your DM decides.'};
  if(node.op==='martialWeapons'){
   // facts.martialWeapons: {status, reason} from src/engine/weapon-proficiency.js.
   const fact=facts.martialWeapons,label='Proficient with all martial weapons';
   if(!fact||!['met','unmet','review'].includes(fact.status))return {op:node.op,label,status:'review',reason:'The snapshot has no weapon proficiency information.'};
   return {op:node.op,label,status:fact.status,reason:String(fact.reason||'')};
  }
  const label=node.name+(node.choice?' ('+(node.choiceLabel||node.choice)+')':'');
  if(!Array.isArray(facts.feats))return {op:node.op,label,status:'review',reason:'The snapshot has no feat list.'};
  const matches=facts.feats.filter(f=>f&&node.ids.includes(f.id)&&normalized(f.name)===normalized(node.name));
  const qualified=matches.find(f=>!node.choice||normalized(f.choice)===normalized(node.choice));
  if(qualified)return {op:node.op,label,status:'met',reason:'Selected feat'+(node.choice?' choice matches.':'.'),actual:qualified.choice||qualified.name};
  const reviewChoice=node.reviewChoices?matches.find(f=>node.reviewChoices.some(c=>normalized(c)===normalized(f.choice))):null;
  if(reviewChoice)return {op:node.op,label,status:'review',reason:'The selected choice may count for this requirement; DM decision.',actual:reviewChoice.choice};
  const uncertain=matches.some(f=>node.choice&&!f.choice)||facts.feats.some(f=>f&&normalized(f.name)===normalized(node.name)&&!node.ids.includes(f.id));
  return {op:node.op,label,status:uncertain?'review':'unmet',reason:uncertain?'A matching feat has an unverified source or missing choice.':'Required feat'+(node.choice?' and choice':'')+' not selected.',actual:matches.map(f=>f.choice||f.name).join(', ')||null};
 }
 return evaluate(requirement);
}

const ordinal=n=>n===0?'0-level':n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th')+'-level';
// "Able to cast Nth-level arcane/divine spells". `facts.spellcasting` lists
// each spellcasting class: {classId, name, tradition (null when not
// reviewed), highestLevel (-1 when it cannot cast yet)}. Only a reviewed
// tradition earns credit; an unreviewed class that casts spells of the level
// makes the result 'review'.
function evaluateSpellcasting(node,facts){
 const label='Able to cast '+ordinal(node.minimumLevel)+' '+node.tradition+' spells';
 const base={op:node.op,label,required:node.minimumLevel};
 if(!Array.isArray(facts.spellcasting))return {...base,actual:null,status:'review',reason:'The snapshot has no spellcasting information.'};
 const entries=facts.spellcasting.filter(e=>e&&typeof e.classId==='string'&&Number.isInteger(e.highestLevel));
 const same=entries.filter(e=>e.tradition===node.tradition).sort((a,b)=>b.highestLevel-a.highestLevel);
 const met=same.find(e=>e.highestLevel>=node.minimumLevel);
 if(met)return {...base,actual:met.highestLevel,status:'met',reason:met.name+' can cast '+ordinal(met.highestLevel)+' '+node.tradition+' spells'+(met.highestLevel>0?' (highest level it can cast now).':'.')};
 const unknown=entries.filter(e=>!e.tradition&&e.highestLevel>=node.minimumLevel);
 if(unknown.length)return {...base,actual:null,status:'review',reason:unknown.map(e=>e.name).join(', ')+' can cast spells of this level, but whether '+(unknown.length===1?'it casts':'they cast')+' arcane or divine spells is not verified yet.'};
 const best=same[0];
 return {...base,actual:best&&best.highestLevel>=0?best.highestLevel:null,status:'unmet',reason:best?(best.highestLevel>=0?'Highest '+node.tradition+' spell level you can cast: '+best.highestLevel+' ('+best.name+').':best.name+' cannot cast '+node.tradition+' spells yet.'):'No class that casts '+node.tradition+' spells.'};
}

export function unmetRequirements(trace){
 if(trace.status==='met')return [];
 if(trace.op==='all')return trace.children.flatMap(unmetRequirements);
 if(trace.op==='any')return ['One of: '+trace.children.map(c=>c.label).join('; ')];
 return [trace.label+(trace.status==='review'?' — needs review':'')];
}

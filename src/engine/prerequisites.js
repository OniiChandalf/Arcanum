// Pure evaluation of an explicitly supplied advancement snapshot. No text
// parsing, implicit history reconstruction, I/O or imported-code execution.
const abilities=['str','dex','con','int','wis','cha'];
const normalized=s=>String(s??'').trim().toLowerCase();
export function validateRequirement(root){
 const errors=[];let nodes=0;
 function visit(node,depth=0){
  if(++nodes>128||depth>12){errors.push('Requirement tree exceeds supported limits.');return;}
  if(!node||typeof node!=='object'||Array.isArray(node)){errors.push('Requirement must be an object.');return;}
  const fields={all:['op','children'],any:['op','children'],ability:['op','ability','minimum'],bab:['op','minimum'],feat:['op','name','ids','choice'],skill:['op','skill','name','minimum'],spellcasting:['op','tradition','minimumLevel']};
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
  }else if(node.op==='feat'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id))errors.push('Feat identity is incomplete.');
   if(node.choice!==undefined&&(typeof node.choice!=='string'||!node.choice.trim()))errors.push('Feat choice is invalid.');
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
  const label=node.name+(node.choice?' ('+node.choice+')':'');
  if(!Array.isArray(facts.feats))return {op:node.op,label,status:'review',reason:'The snapshot has no feat list.'};
  const matches=facts.feats.filter(f=>f&&node.ids.includes(f.id)&&normalized(f.name)===normalized(node.name));
  const qualified=matches.find(f=>!node.choice||normalized(f.choice)===normalized(node.choice));
  if(qualified)return {op:node.op,label,status:'met',reason:'Selected feat'+(node.choice?' choice matches.':'.'),actual:qualified.choice||qualified.name};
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

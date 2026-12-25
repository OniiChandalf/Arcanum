// Pure evaluation of an explicitly supplied advancement snapshot. No text
// parsing, implicit history reconstruction, I/O or imported-code execution.
const abilities=['str','dex','con','int','wis','cha'];
const normalized=s=>String(s??'').trim().toLowerCase();
// The nine alignments as stored on characters (src/rules.js ALIGNMENTS).
const SCHOOLS=['Abjuration','Conjuration','Divination','Enchantment','Evocation','Illusion','Necromancy','Transmutation','Universal'];
const ALIGNMENT_NAMES=['Lawful good','Neutral good','Chaotic good','Lawful neutral','True neutral','Chaotic neutral','Lawful evil','Neutral evil','Chaotic evil'];
export function validateRequirement(root){
 const errors=[];let nodes=0;
 function visit(node,depth=0){
  if(++nodes>128||depth>12){errors.push('Requirement tree exceeds supported limits.');return;}
  if(!node||typeof node!=='object'||Array.isArray(node)){errors.push('Requirement must be an object.');return;}
  const fields={all:['op','children'],any:['op','children'],ability:['op','ability','minimum'],bab:['op','minimum'],feat:['op','name','ids','choice','choiceLabel','reviewChoices'],race:['op','name','ids','reviewNames'],skill:['op','skill','name','minimum'],spellcasting:['op','tradition','minimumLevel'],martialWeapons:['op'],alignment:['op','name','allowed'],special:['op','text'],featType:['op','name','type','types','minimum'],featChoices:['op','name','featName','ids','minimum'],skillAny:['op','name','skills','count','minimum'],spellSchools:['op','name','minimumLevel','schools'],schoolSpells:['op','name','school','count','highLevel'],sneakAttack:['op','minimumDice'],castSpell:['op','name','ids','classLevels'],spontaneousArcane:['op'],skillCategory:['op','skill','category','name','minimum']};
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
  }else if(node.op==='featType'){
   const types=node.types??[node.type];
   if((node.type!==undefined)===(node.types!==undefined)||!Array.isArray(types)||!types.length||types.some(t=>!['metamagic','item-creation'].includes(t))||new Set(types).size!==types.length||typeof node.name!=='string'||!node.name.trim()||!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Feat type requirement needs one known type (or a list of types), a name and a positive minimum.');
  }else if(node.op==='featChoices'){
   if(typeof node.name!=='string'||!node.name.trim()||typeof node.featName!=='string'||!node.featName.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id)||!Number.isInteger(node.minimum)||node.minimum<2)errors.push('Feat choice count needs a feat name, IDs and a minimum of at least 2.');
  }else if(node.op==='skillAny'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.skills)||node.skills.length<2||node.skills.some(k=>typeof k!=='string'||!/^[a-z0-9-]+$/.test(k))||!Number.isInteger(node.count)||node.count<1||node.count>node.skills.length||!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Skill group requirement needs skills, a count and a positive minimum.');
  }else if(node.op==='spellSchools'){
   if(typeof node.name!=='string'||!node.name.trim()||!Number.isInteger(node.minimumLevel)||node.minimumLevel<0||node.minimumLevel>9||!Number.isInteger(node.schools)||node.schools<1||node.schools>8)errors.push('Spell school requirement needs a spell level and a number of schools.');
  }else if(node.op==='schoolSpells'){
   if(typeof node.name!=='string'||!node.name.trim()||!SCHOOLS.includes(node.school)||!Number.isInteger(node.count)||node.count<1||node.highLevel!==undefined&&(!Number.isInteger(node.highLevel)||node.highLevel<0||node.highLevel>9))errors.push('School spell requirement needs a school, a count and an optional spell level.');
  }else if(node.op==='sneakAttack'){
   if(!Number.isInteger(node.minimumDice)||node.minimumDice<1)errors.push('Sneak attack minimum must be a positive integer.');
  }else if(node.op==='castSpell'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id)||!node.classLevels||typeof node.classLevels!=='object'||Array.isArray(node.classLevels)||!Object.keys(node.classLevels).length||Object.values(node.classLevels).some(l=>!Number.isInteger(l)||l<0||l>9))errors.push('Spell requirement needs a name, spell IDs and class spell levels.');
  }else if(node.op==='spontaneousArcane'){
   // No parameters: able to cast arcane spells without preparation.
  }else if(node.op==='skillCategory'){
   if(typeof node.skill!=='string'||!/^[a-z0-9-]+$/.test(node.skill)||typeof node.category!=='string'||!node.category.trim()||typeof node.name!=='string'||!node.name.trim())errors.push('Skill category identity is incomplete.');
   if(!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Skill rank minimum must be a positive integer.');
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
  if(node.op==='featType'){
   // facts.featTypes: {counts: {metamagic: n}, unknown: [feat names]} from
   // reviewed feat type data; an unreviewed feat might be of the type.
   const label=node.name,f=facts.featTypes,types=node.types||[node.type],kind=types.map(t=>t.replace('-',' ')).join(' or ');
   if(!f||typeof f!=='object')return {op:node.op,label,status:'review',reason:'The snapshot has no feat types.'};
   const actual=types.reduce((n,t)=>n+Number(f.counts?.[t]||0),0);
   if(actual>=node.minimum)return {op:node.op,label,required:node.minimum,actual,status:'met',reason:'Reviewed '+kind+' feats: '+actual+'.'};
   const unknown=Array.isArray(f.unknown)?f.unknown:[];
   return {op:node.op,label,required:node.minimum,actual,status:unknown.length?'review':'unmet',reason:'Reviewed '+kind+' feats: '+actual+'.'+(unknown.length?' Feats whose type is not reviewed yet: '+unknown.join(', ')+'. Your DM decides whether they count.':'')};
  }
  if(node.op==='sneakAttack'){
   // facts.sneakAttack: {dice, alternativeDice, unknown}. alternativeDice is
   // the total under a second reading where a source's table and text differ.
   const label='Sneak attack +'+node.minimumDice+'d6',f=facts.sneakAttack;
   if(!f||!Number.isInteger(f.dice))return {op:node.op,label,status:'review',reason:'The snapshot has no sneak attack information.'};
   const alt=Number.isInteger(f.alternativeDice)?f.alternativeDice:f.dice,low=Math.min(f.dice,alt),high=Math.max(f.dice,alt),unknown=Array.isArray(f.unknown)?f.unknown:[];
   const reason='Sneak attack +'+f.dice+'d6'+(alt!==f.dice?' (+'+alt+'d6 by the other reading of the source)':'')+(Number.isInteger(f.secondaryDice)&&f.secondaryDice!==f.dice?' (a class table gives +'+f.secondaryDice+'d6; its text takes precedence)':'')+'.';
   if(low>=node.minimumDice)return {op:node.op,label,required:node.minimumDice,actual:f.dice,status:'met',reason};
   if(high>=node.minimumDice)return {op:node.op,label,required:node.minimumDice,actual:f.dice,status:'review',reason:reason+' The two readings of the source disagree here; your DM decides.'};
   return {op:node.op,label,required:node.minimumDice,actual:f.dice,status:unknown.length?'review':'unmet',reason:reason+(unknown.length?' Not reviewed yet: sneak attack from '+unknown.join(', ')+'.':'')};
  }
  if(node.op==='castSpell')return evaluateCastSpell(node,facts);
  if(node.op==='featChoices'){
   // The same feat taken for different choices (Spell Focus in two schools).
   const label=node.name;
   if(!Array.isArray(facts.feats))return {op:node.op,label,status:'review',reason:'The snapshot has no feat list.'};
   const own=facts.feats.filter(f=>f&&node.ids.includes(f.id)&&normalized(f.name)===normalized(node.featName));
   const choices=[...new Set(own.map(f=>normalized(f.choice)).filter(Boolean))];
   if(choices.length>=node.minimum)return {op:node.op,label,required:node.minimum,actual:choices.length,status:'met',reason:'Chosen: '+own.filter(f=>f.choice).map(f=>f.choice).filter((c,i,a)=>a.findIndex(x=>normalized(x)===normalized(c))===i).join(', ')+'.'};
   const uncertain=own.some(f=>!f.choice)||facts.feats.some(f=>f&&!node.ids.includes(f.id)&&normalized(f.name)===normalized(node.featName));
   return {op:node.op,label,required:node.minimum,actual:choices.length,status:uncertain?'review':'unmet',reason:'Different choices recorded: '+choices.length+'.'};
  }
  if(node.op==='skillAny'){
   const label=node.name;
   if(!facts.ranks||typeof facts.ranks!=='object')return {op:node.op,label,status:'review',reason:'The snapshot has no skill ranks.'};
   const qualifying=node.skills.filter(k=>Number(facts.ranks[k]??0)>=node.minimum);
   return {op:node.op,label,required:node.count,actual:qualifying.length,status:qualifying.length>=node.count?'met':'unmet',reason:qualifying.length?'Skills with '+node.minimum+' or more ranks: '+qualifying.length+'.':'No skill of the group has '+node.minimum+' ranks.'};
  }
  if(node.op==='spellSchools')return evaluateSpellSchools(node,facts);
  if(node.op==='schoolSpells')return evaluateSchoolSpells(node,facts);
  if(node.op==='spontaneousArcane'){
   // facts.spellcasting entries carry spontaneousArcane: true (reviewed class),
   // false (reviewed or prepared) or null (not reviewed).
   const label='Able to cast arcane spells without preparation';
   if(!Array.isArray(facts.spellcasting))return {op:node.op,label,status:'review',reason:'The snapshot has no spellcasting information.'};
   const casting=facts.spellcasting.filter(e=>e&&Number.isInteger(e.highestLevel)&&e.highestLevel>=0);
   const met=casting.find(e=>e.spontaneousArcane===true);
   if(met)return {op:node.op,label,status:'met',reason:met.name+' casts arcane spells without preparing them.'};
   const unknown=casting.filter(e=>e.spontaneousArcane===null);
   if(unknown.length)return {op:node.op,label,status:'review',reason:'Not reviewed yet: '+unknown.map(e=>e.name).join(', ')+'.'};
   return {op:node.op,label,status:'unmet',reason:casting.length?'No class that casts arcane spells without preparation.':'No class that can cast spells yet.'};
  }
  if(node.op==='skillCategory'){
   // The sheet stores one rank total per skill, not per category (for
   // example Perform without the kind of performance): enough ranks need review.
   const label=node.name+' '+node.minimum+' ranks';
   if(!facts.ranks||typeof facts.ranks!=='object')return {op:node.op,label,required:node.minimum,actual:null,status:'review',reason:'The snapshot has no skill ranks.'};
   const actual=Number(facts.ranks[node.skill]??0);
   if(!Number.isFinite(actual)||actual<0)return {op:node.op,label,required:node.minimum,actual:null,status:'review',reason:'The recorded ranks are not a valid number.'};
   return {op:node.op,label,required:node.minimum,actual,status:actual>=node.minimum?'review':'unmet',reason:'Current ranks: '+actual+(actual>=node.minimum?'. The sheet does not record whether they are in '+node.category+'; your DM decides.':'')};
  }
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

// "Able to cast <spell>": the spell is on the character's spell list for a
// class that can cast spells of its level, or the class has access without a
// list (facts.spellAccess: 'whole-list' for clerics and druids, PHB pp. 32,
// 35; 'cantrips-unless-prohibited' for wizards, PHB p. 57).
function evaluateCastSpell(node,facts){
 const label='Able to cast '+node.name;
 if(!Array.isArray(facts.spellcasting))return {op:node.op,label,status:'review',reason:'The snapshot has no spellcasting information.'};
 const castable=classId=>facts.spellcasting.find(e=>e&&e.classId===classId&&Number.isInteger(e.highestLevel)&&e.highestLevel>=node.classLevels[classId]);
 const recorded=(facts.spells||[]).find(s=>s&&node.ids.includes(s.id)&&Object.hasOwn(node.classLevels,s.classId)&&castable(s.classId));
 if(recorded)return {op:node.op,label,status:'met',reason:castable(recorded.classId).name+' has '+node.name+' on its spell list.'};
 const access=facts.spellAccess||{};
 for(const classId of Object.keys(node.classLevels)){
  const caster=castable(classId);
  if(!caster)continue;
  if(access[classId]==='whole-list')return {op:node.op,label,status:'met',reason:caster.name+' can prepare any spell on its class list, including '+node.name+'.'};
  if(access[classId]==='cantrips-unless-prohibited'&&node.classLevels[classId]===0)return {op:node.op,label,status:'review',reason:'A wizard\'s spellbook holds every 0-level wizard spell except those of prohibited schools (PHB p. 57). Add '+node.name+' to the spell list, or your DM decides.'};
 }
 const anyCaster=Object.keys(node.classLevels).find(id=>facts.spellcasting.some(e=>e&&e.classId===id));
 return {op:node.op,label,status:'unmet',reason:anyCaster?node.name+' is not on the spell list of a class that can cast it now.':'No class with '+node.name+' on its spell list.'};
}

// Spell facts come from the loaded catalog: facts.knownSpells lists the
// recorded spells [{name, level, schools, castable}]; facts.castableSpells
// adds whole-list access (clerics, druids). null means no catalog was loaded.
const ord=n=>n===0?'0-level':n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th')+'-level';
function maxSchools(spells){
 // Each spell counts for one school; dual-school spells take whichever school
 // gives the most distinct schools (bipartite matching).
 const owner={};
 const tryAssign=(i,seen)=>{for(const school of spells[i].schools){if(seen.has(school))continue;seen.add(school);if(owner[school]===undefined||tryAssign(owner[school],seen)){owner[school]=i;return true;}}return false;};
 spells.forEach((_,i)=>tryAssign(i,new Set()));
 return Object.keys(owner);
}
function evaluateSpellSchools(node,facts){
 const label=node.name,known=facts.knownSpells;
 if(!Array.isArray(known))return {op:node.op,label,status:'review',reason:'The spell catalog is not loaded, so spell schools cannot be checked.'};
 // Universal is "not a school, but a category" (PHB p. 57), so it never counts.
 const real=s=>(Array.isArray(s.schools)?s.schools:[]).filter(n=>n!=='Universal');
 const high=known.filter(s=>Number.isInteger(s.level)&&s.level>=node.minimumLevel&&real(s).length).map(s=>({...s,schools:real(s)}));
 const schools=maxSchools(high);
 if(schools.length>=node.schools)return {op:node.op,label,required:node.schools,actual:schools.length,status:'met',reason:'Schools of recorded '+ord(node.minimumLevel)+' or higher spells: '+schools.sort().join(', ')+'.'};
 const unknown=known.filter(s=>Number.isInteger(s.level)&&s.level>=node.minimumLevel&&!(s.schools||[]).length);// Universal-only spells are known and simply do not count.
 return {op:node.op,label,required:node.schools,actual:schools.length,status:unknown.length?'review':'unmet',reason:'Schools of recorded '+ord(node.minimumLevel)+' or higher spells: '+(schools.length?schools.sort().join(', '):'none')+'.'+(unknown.length?' Spells without a known school: '+unknown.map(s=>s.name).join(', ')+'.':'')};
}
function evaluateSchoolSpells(node,facts){
 const label=node.name,castable=facts.castableSpells;
 if(!Array.isArray(castable))return {op:node.op,label,status:'review',reason:'The spell catalog is not loaded, so spell schools cannot be checked.'};
 const names=new Map();
 for(const s of castable)if((s.schools||[]).includes(node.school)){const k=normalized(s.name);names.set(k,Math.max(names.get(k)??-1,s.level));}
 const count=names.size,high=node.highLevel===undefined||[...names.values()].some(l=>l>=node.highLevel);
 const reason='Different '+node.school.toLowerCase()+' spells you can cast: '+count+(node.highLevel!==undefined?'; '+(high?'at least one':'none')+' of '+ord(node.highLevel)+' or higher':'')+'.';
 return {op:node.op,label,required:node.count,actual:count,status:count>=node.count&&high?'met':'unmet',reason};
}

export function unmetRequirements(trace){
 if(trace.status==='met')return [];
 if(trace.op==='all')return trace.children.flatMap(unmetRequirements);
 if(trace.op==='any')return ['One of: '+trace.children.map(c=>c.label).join('; ')];
 return [trace.label+(trace.status==='review'?' — needs review':'')];
}

// Pure evaluation of an explicitly supplied advancement snapshot. No text
// parsing, implicit history reconstruction, I/O or imported-code execution.
const abilities=['str','dex','con','int','wis','cha'];
const normalized=s=>String(s??'').trim().toLowerCase();
// The nine alignments as stored on characters (src/rules.js ALIGNMENTS).
// The eight schools of magic (PHB p. 172); universal is not a school.
const SCHOOLS=['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'];
const ALIGNMENT_NAMES=['Lawful good','Neutral good','Chaotic good','Lawful neutral','True neutral','Chaotic neutral','Lawful evil','Neutral evil','Chaotic evil'];
export function validateRequirement(root){
 const errors=[];let nodes=0;
 function visit(node,depth=0){
  if(++nodes>128||depth>12){errors.push('Requirement tree exceeds supported limits.');return;}
  if(!node||typeof node!=='object'||Array.isArray(node)){errors.push('Requirement must be an object.');return;}
  const fields={all:['op','children'],any:['op','children'],ability:['op','ability','minimum'],bab:['op','minimum'],feat:['op','name','ids','choice','choices','choiceLabel','reviewChoices'],race:['op','name','ids','reviewNames'],skill:['op','skill','name','minimum'],spellcasting:['op','tradition','minimumLevel'],martialWeapons:['op'],alignment:['op','name','allowed'],special:['op','text'],featType:['op','name','type','minimum'],sneakAttack:['op','minimumDice'],castSpell:['op','name','ids','classLevels'],spontaneousArcane:['op'],skillCategory:['op','skill','category','name','minimum'],skillCount:['op','name','skills','reviewSkills','minimum','count'],featChoices:['op','name','feat','ids','choices','minimum'],spellSchools:['op','name','minimumLevel','minimumSchools','classListKnowledge'],schoolSpells:['op','name','school','minimum','highLevel']};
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
   // type: one type or a list of types whose feats count together.
   const types=Array.isArray(node.type)?node.type:[node.type];
   if(!types.length||types.some(t=>!['metamagic','item-creation'].includes(t))||new Set(types).size!==types.length||typeof node.name!=='string'||!node.name.trim()||!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Feat type requirement needs a known type, a name and a positive minimum.');
  }else if(node.op==='sneakAttack'){
   if(!Number.isInteger(node.minimumDice)||node.minimumDice<1)errors.push('Sneak attack minimum must be a positive integer.');
  }else if(node.op==='castSpell'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id)||!node.classLevels||typeof node.classLevels!=='object'||Array.isArray(node.classLevels)||!Object.keys(node.classLevels).length||Object.values(node.classLevels).some(l=>!Number.isInteger(l)||l<0||l>9))errors.push('Spell requirement needs a name, spell IDs and class spell levels.');
  }else if(node.op==='spontaneousArcane'){
   // No parameters: able to cast arcane spells without preparation.
  }else if(node.op==='skillCategory'){
   if(typeof node.skill!=='string'||!/^[a-z0-9-]+$/.test(node.skill)||typeof node.category!=='string'||!node.category.trim()||typeof node.name!=='string'||!node.name.trim())errors.push('Skill category identity is incomplete.');
   if(!Number.isInteger(node.minimum)||node.minimum<1)errors.push('Skill rank minimum must be a positive integer.');
  }else if(node.op==='skillCount'){
   const ids=[...(node.skills||[]),...(node.reviewSkills||[])];
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.skills)||!node.skills.length||(node.reviewSkills!==undefined&&!Array.isArray(node.reviewSkills))||ids.some(id=>typeof id!=='string'||!/^[a-z0-9-]+$/.test(id))||new Set(ids).size!==ids.length)errors.push('Skill count requirement needs a name and distinct skill IDs.');
   if(!Number.isInteger(node.minimum)||node.minimum<1||!Number.isInteger(node.count)||node.count<1||node.count>node.skills.length+(node.reviewSkills||[]).length)errors.push('Skill count requirement needs a positive rank minimum and a count the skills can reach.');
  }else if(node.op==='featChoices'){
   if(typeof node.name!=='string'||!node.name.trim()||typeof node.feat!=='string'||!node.feat.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id)||!Array.isArray(node.choices)||!node.choices.length||node.choices.some(c=>typeof c!=='string'||!c.trim())||!Number.isInteger(node.minimum)||node.minimum<1||node.minimum>node.choices.length)errors.push('Feat choice count requirement needs a name, feat identity, allowed choices and a reachable minimum.');
  }else if(node.op==='spellSchools'){
   if(typeof node.name!=='string'||!node.name.trim()||!Number.isInteger(node.minimumLevel)||node.minimumLevel<0||node.minimumLevel>9||!Number.isInteger(node.minimumSchools)||node.minimumSchools<1||node.minimumSchools>SCHOOLS.length)errors.push('Spell school requirement needs a name, a spell level and 1–8 schools.');
   const r=node.classListKnowledge;
   if(r!==undefined&&!(r&&typeof r==='object'&&r.basis==='campaign-ruling'&&r.decidedBy==='owner'&&/^\d{4}-\d{2}-\d{2}$/.test(r.decided||'')&&typeof r.issue==='string'&&r.issue&&typeof r.rule==='string'&&r.rule.trim()&&Array.isArray(r.classes)&&r.classes.length&&r.classes.every(c=>typeof c==='string'&&c)&&Object.keys(r).every(k=>['basis','decidedBy','decided','issue','rule','classes'].includes(k))))errors.push('A class list knowledge ruling needs basis, owner, date, issue, rule text and classes.');
  }else if(node.op==='schoolSpells'){
   if(typeof node.name!=='string'||!node.name.trim()||!SCHOOLS.includes(node.school)||!Number.isInteger(node.minimum)||node.minimum<1||(node.highLevel!==undefined&&(!Number.isInteger(node.highLevel)||node.highLevel<0||node.highLevel>9)))errors.push('School spell requirement needs a name, a school, a positive count and a valid spell level.');
  }else if(node.op==='special'){
   if(typeof node.text!=='string'||!node.text.trim())errors.push('Special requirement needs its text.');
  }else if(node.op==='feat'){
   if(typeof node.name!=='string'||!node.name.trim()||!Array.isArray(node.ids)||!node.ids.length||node.ids.some(id=>typeof id!=='string'||!id))errors.push('Feat identity is incomplete.');
   if(node.choice!==undefined&&(typeof node.choice!=='string'||!node.choice.trim()))errors.push('Feat choice is invalid.');
   // choices: any one of several choices qualifies (for example Skill Focus
   // in any individual Knowledge skill); it needs a label and excludes choice.
   if(node.choices!==undefined&&(node.choice!==undefined||!Array.isArray(node.choices)||!node.choices.length||node.choices.some(c=>typeof c!=='string'||!c.trim())||node.choiceLabel===undefined))errors.push('Feat choices are invalid.');
   const chosen=node.choice!==undefined||node.choices!==undefined;
   if(node.choiceLabel!==undefined&&(!chosen||typeof node.choiceLabel!=='string'||!node.choiceLabel.trim()))errors.push('Feat choice label is invalid.');
   if(node.reviewChoices!==undefined&&(!chosen||!Array.isArray(node.reviewChoices)||!node.reviewChoices.length||node.reviewChoices.some(c=>typeof c!=='string'||!c.trim())))errors.push('Feat review choices are invalid.');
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
   const label=node.name,f=facts.featTypes,types=Array.isArray(node.type)?node.type:[node.type],kind=types.map(t=>t.replace('-',' ')).join(' or ');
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
  if(node.op==='skillCount')return evaluateSkillCount(node,facts);
  if(node.op==='featChoices')return evaluateFeatChoices(node,facts);
  if(node.op==='spellSchools')return evaluateSpellSchools(node,facts);
  if(node.op==='schoolSpells')return evaluateSchoolSpells(node,facts);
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
  const label=node.name+(node.choice||node.choices?' ('+(node.choiceLabel||node.choice)+')':'');
  if(!Array.isArray(facts.feats))return {op:node.op,label,status:'review',reason:'The snapshot has no feat list.'};
  const matches=facts.feats.filter(f=>f&&node.ids.includes(f.id)&&normalized(f.name)===normalized(node.name));
  const qualified=matches.find(f=>node.choices?node.choices.some(c=>normalized(c)===normalized(f.choice)):!node.choice||normalized(f.choice)===normalized(node.choice));
  if(qualified)return {op:node.op,label,status:'met',reason:'Selected feat'+(node.choice||node.choices?' choice matches.':'.'),actual:qualified.choice||qualified.name};
  const reviewChoice=node.reviewChoices?matches.find(f=>node.reviewChoices.some(c=>normalized(c)===normalized(f.choice))):null;
  if(reviewChoice)return {op:node.op,label,status:'review',reason:'The selected choice may count for this requirement; DM decision.',actual:reviewChoice.choice};
  const uncertain=matches.some(f=>(node.choice||node.choices)&&!f.choice)||facts.feats.some(f=>f&&normalized(f.name)===normalized(node.name)&&!node.ids.includes(f.id));
  return {op:node.op,label,status:uncertain?'review':'unmet',reason:uncertain?'A matching feat has an unverified source or missing choice.':'Required feat'+(node.choice||node.choices?' and choice':'')+' not selected.',actual:matches.map(f=>f.choice||f.name).join(', ')||null};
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

// "<count> of these skills with <minimum> ranks each" (loremaster: Knowledge
// (any two) 10 ranks in each). reviewSkills may count, but only a DM can say
// (for example Knowledge (psionics), a supplement skill).
function evaluateSkillCount(node,facts){
 const label=node.name,base={op:node.op,label,required:node.count};
 if(!facts.ranks||typeof facts.ranks!=='object')return {...base,actual:null,status:'review',reason:'The snapshot has no skill ranks.'};
 const ranks=id=>{const n=Number(facts.ranks[id]??0);return Number.isFinite(n)?n:0;};
 const met=node.skills.filter(id=>ranks(id)>=node.minimum),maybe=(node.reviewSkills||[]).filter(id=>ranks(id)>=node.minimum);
 const listed=met.length?' Skills with '+node.minimum+' or more ranks: '+met.join(', ')+'.':'';
 if(met.length>=node.count)return {...base,actual:met.length,status:'met',reason:listed.trim()};
 if(met.length+maybe.length>=node.count)return {...base,actual:met.length,status:'review',reason:(listed+' Whether '+maybe.join(', ')+' counts is a DM decision.').trim()};
 return {...base,actual:met.length,status:'unmet',reason:'Skills with '+node.minimum+' or more ranks: '+met.length+' of '+node.count+'.'};
}

// The same feat taken for <minimum> different allowed choices (archmage:
// Spell Focus in two schools of magic).
function evaluateFeatChoices(node,facts){
 const label=node.name,base={op:node.op,label,required:node.minimum};
 if(!Array.isArray(facts.feats))return {...base,status:'review',reason:'The snapshot has no feat list.'};
 const named=facts.feats.filter(f=>f&&normalized(f.name)===normalized(node.feat));
 const allowed=c=>node.choices.find(x=>normalized(x)===normalized(c));
 const chosen=[...new Set(named.filter(f=>node.ids.includes(f.id)).map(f=>allowed(f.choice)).filter(Boolean))];
 const reason=chosen.length?node.feat+': '+chosen.join(', ')+'.':'No '+node.feat+' feat with a recorded choice.';
 if(chosen.length>=node.minimum)return {...base,actual:chosen.length,status:'met',reason};
 const uncertain=named.filter(f=>!node.ids.includes(f.id)||!f.choice);
 return {...base,actual:chosen.length,status:uncertain.length?'review':'unmet',reason:reason+(uncertain.length?' A matching feat has an unverified source or missing choice; your DM decides.':'')};
}

// facts.spellKnowledge (src/engine/spell-knowledge.js): {spells: [{key, name,
// level, schools (null when unknown), verified, via, castable}], wholeList,
// domainsUnknown}. Only spells whose school is verified earn credit; other
// spells that could close the gap lead to review.
const noSpellDetails=base=>({...base,status:'review',reason:'Spell details are not loaded, so spell schools cannot be checked. Your DM decides.'});
// "Knowledge of <level>th-level or higher spells from at least <n> schools":
// the spells recorded on the sheet (spellbook or spells known). A node may
// carry classListKnowledge, an owner's campaign ruling that the whole class
// list of the named classes (cleric, druid) counts as knowledge too; the
// books leave this open (ENTRY-008).
function evaluateSpellSchools(node,facts){
 const label=node.name,base={op:node.op,label,required:node.minimumSchools},f=facts.spellKnowledge;
 if(!f||!Array.isArray(f.spells))return noSpellDetails(base);
 const ruling=node.classListKnowledge,byRuling=s=>!!ruling&&s.via==='class-list'&&ruling.classes.includes(s.classId);
 const known=f.spells.filter(s=>s&&(s.via==='recorded'||byRuling(s))&&Number.isInteger(s.level)&&s.level>=node.minimumLevel);
 const rulingNote=known.some(byRuling)?' Includes the '+[...new Set(known.filter(byRuling).map(s=>s.classId))].join(' and ')+' class list by DM ruling ('+ruling.issue+').':'';
 // A spell with an unknown school could add at most one school.
 const verified=new Set(),possible=new Set(),unverified=new Set();let unknownSchools=0;
 for(const s of known){
  if(!Array.isArray(s.schools)){unverified.add(s.name);unknownSchools++;continue;}
  for(const school of s.schools){possible.add(school);if(s.verified)verified.add(school);}
  if(!s.verified&&s.schools.length)unverified.add(s.name);
 }
 const names=[...verified].sort(),reason=(names.length?'Schools with known spells of level '+node.minimumLevel+' or higher: '+names.join(', '):'No known spells of level '+node.minimumLevel+' or higher with a verified school')+'.'+rulingNote;
 if(verified.size>=node.minimumSchools)return {...base,actual:verified.size,status:'met',reason};
 if(possible.size+unknownSchools>=node.minimumSchools)return {...base,actual:verified.size,status:'review',reason:reason+' Schools not verified yet: '+[...unverified].join(', ')+'. Your DM decides.'};
 const listCasters=(f.wholeList||[]).filter(c=>c.highestLevel>=node.minimumLevel&&!ruling?.classes.includes(c.classId));
 if(listCasters.length)return {...base,actual:verified.size,status:'review',reason:reason+' '+listCasters.map(c=>c.name).join(', ')+' can cast any spell of its class list without recording it; whether that counts as knowledge of those spells is a DM decision.'};
 return {...base,actual:verified.size,status:'unmet',reason};
}
// "Able to cast <minimum> different <school> spells, one of which must be
// <highLevel> level or higher": spells the character can cast now (recorded
// spells of a level the class can cast, whole class lists, cleric domains).
function evaluateSchoolSpells(node,facts){
 const label=node.name,base={op:node.op,label,required:node.minimum},f=facts.spellKnowledge,high=node.highLevel??0;
 if(!f||!Array.isArray(f.spells))return noSpellDetails(base);
 const confirmed=new Map(),possible=new Map(),keep=(map,s)=>map.set(s.key,Math.max(map.get(s.key)??-1,s.level));
 for(const s of f.spells){
  if(!s||!s.castable||!Number.isInteger(s.level))continue;
  if(Array.isArray(s.schools)&&!s.schools.includes(node.school))continue;
  keep(possible,s);
  if(s.verified&&Array.isArray(s.schools)&&s.via!=='unconfirmed')keep(confirmed,s);
 }
 const ok=map=>map.size>=node.minimum&&[...map.values()].some(l=>l>=high);
 const highNote=n=>' Highest: '+(n.size?Math.max(...n.values()):'none')+'.';
 const reason='Different '+node.school+' spells you can cast: '+confirmed.size+'.'+highNote(confirmed);
 if(ok(confirmed))return {...base,actual:confirmed.size,status:'met',reason};
 if(ok(possible))return {...base,actual:confirmed.size,status:'review',reason:reason+' Counting spells whose school or access is not verified yet: '+possible.size+'.'+highNote(possible)+' Your DM decides.'};
 if((f.domainsUnknown||[]).length)return {...base,actual:confirmed.size,status:'review',reason:reason+' The cleric domains are not recorded, so domain spells cannot be counted. Your DM decides.'};
 return {...base,actual:confirmed.size,status:'unmet',reason};
}

export function unmetRequirements(trace){
 if(trace.status==='met')return [];
 if(trace.op==='all')return trace.children.flatMap(unmetRequirements);
 if(trace.op==='any')return ['One of: '+trace.children.map(c=>c.label).join('; ')];
 return [trace.label+(trace.status==='review'?' — needs review':'')];
}

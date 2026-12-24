import rules from '../rules-data/conditions.json' with {type:'json'};

// Additional condition effects (PHB pp. 151-157, 306-314; DMG p. 300;
// Rules Compendium pp. 34-35). Pure: callers pass the active condition ids and
// receive plain rows and restrictions. Legacy entries add only the effects
// listed in the data; their older numeric effects live in the other engines.
export const conditionRules=rules;
const byId=new Map(rules.conditions.map(c=>[c.id,c]));
const ref=c=>({bookId:c.sources[0].bookId,pdfPage:c.sources[0].pdfPage});
const cite=c=>{const s=c.sources[0];return (s.bookId==='player-s-handbook'?'PHB ':s.bookId==='dungeon-master-s-guide'?'DMG ':'RC ')+(s.printedPage??s.pdfPage);};
const ACTION_ORDER=['single','no-attacks','none'];

// Conditions shown on the sheet that are new in this data set.
export const addedConditions=rules.conditions.filter(c=>!c.legacy).map(c=>({id:c.id,name:c.name,description:c.description}));

export function expandConditions(ids){
 const out=[],seen=new Set();
 const visit=id=>{if(seen.has(id))return;seen.add(id);out.push(id);for(const next of byId.get(id)?.implies||[])visit(next);};
 for(const id of ids||[])if(typeof id==='string')visit(id);
 return out;
}

// facts: {uncannyDodge}
export function evaluateConditions(ids,facts={}){
 const active=expandConditions(ids),implied=active.filter(id=>!(ids||[]).includes(id));
 const result={active,implied,attackRows:[],acRows:[],loseDex:[],dexForAc:null,initiativeRows:[],skillRows:{},speedHalf:[],actions:null,rangedOnly:null,grapple:null,noCharge:[],noAttackPenalty:[],notes:[]};
 for(const id of active){
  const c=byId.get(id);if(!c)continue;
  const e=c.effects,label=c.name+' ('+cite(c)+')',sourceId='condition:'+c.id,sourceRef=ref(c);
  if(e.attacks)result.attackRows.push({stat:'attacks',source:label+(e.attackNote?', '+e.attackNote:''),sourceId,value:e.attacks,type:'untyped',sourceRef});
  if(e.ac)result.acRows.push({source:label,sourceId,value:e.ac,type:'untyped',sourceRef});
  if(e.loseDex===true||(e.loseDex==='unless-uncanny-dodge'&&!facts.uncannyDodge))result.loseDex.push(c.name);
  if(Number.isFinite(e.dexForAc)&&!result.dexForAc)result.dexForAc={value:e.dexForAc,reason:c.name+': Dexterity treated as 0 for AC ('+cite(c)+')'};
  if(e.initiative)result.initiativeRows.push({stat:'initiative',source:label,sourceId,value:e.initiative,type:'untyped',sourceRef});
  for(const [skill,value] of Object.entries(e.skills||{}))(result.skillRows[skill]??=[]).push({stat:'skill:'+skill,source:label,sourceId,value,type:'untyped',sourceRef});
  if(e.speedHalf)result.speedHalf.push(c.name);
  if(e.actions&&(!result.actions||ACTION_ORDER.indexOf(e.actions)>ACTION_ORDER.indexOf(result.actions.level)))result.actions={level:e.actions,condition:c.name,source:cite(c),...(e.actionsReason?{text:e.actionsReason}:{})};
  if(e.rangedOnly)result.rangedOnly={allowed:e.rangedOnly,condition:c.name,source:cite(c)};
  if(e.grapple)result.grapple={attack:e.grapple.attack,source:cite(c),sourceRef};
  if(e.noCharge)result.noCharge.push(c.name);
  if(e.noAttackPenalty)result.noAttackPenalty.push(c.id);
  for(const text of e.notes||[])result.notes.push({condition:c.name,text});
 }
 if(result.actions)result.actions.reason=result.actions.level==='single'?result.actions.condition+': a single move or standard action, no full attack ('+result.actions.source+').':result.actions.condition+': '+(result.actions.text||(result.actions.level==='no-attacks'?'unable to attack':'no actions'))+' ('+result.actions.source+').';
 return result;
}

const lower=s=>String(s||'').toLowerCase();
// Which attacks a weapon can make under the active conditions.
export function conditionWeaponEffects(conditions,w){
 const c=conditions||{},rows=[...(c.attackRows||[])],ranged=w.handed==='ranged';
 if(c.actions&&c.actions.level!=='single')return {rows,unavailable:c.actions.reason,singleAttack:false};
 if(c.rangedOnly&&ranged&&!c.rangedOnly.allowed.some(n=>lower(w.name).includes(n)))return {rows,unavailable:c.rangedOnly.condition+': only a crossbow or shuriken can be used ('+c.rangedOnly.source+').',singleAttack:false};
 if(c.grapple){
  if(ranged||!(w.handed==='light'||lower(w.name)==='unarmed strike'))return {rows,unavailable:'Grappling: attack only with an unarmed strike, a natural weapon or a light weapon ('+c.grapple.source+').',singleAttack:false};
  rows.push({stat:'attacks',source:'Grappling ('+c.grapple.source+')',sourceId:'condition:grappling',value:c.grapple.attack,type:'untyped',sourceRef:c.grapple.sourceRef});
 }
 return {rows,unavailable:'',singleAttack:c.actions?.level==='single'};
}

export function validateConditionRules(r=rules){
 const errors=[];
 if(r?.kind!=='conditions'||r.schemaVersion!==1)errors.push('Unexpected conditions schema.');
 const ids=new Set();
 for(const c of r?.conditions||[]){
  if(!c.id||ids.has(c.id))errors.push('Duplicate or missing condition id: '+c.id);ids.add(c.id);
  if(!Array.isArray(c.sources)||!c.sources.length)errors.push('Missing sources: '+c.id);
  if(!c.legacy&&!c.description)errors.push('Missing description: '+c.id);
  if(c.effects?.actions&&!ACTION_ORDER.includes(c.effects.actions))errors.push('Unknown action restriction: '+c.id);
 }
 for(const c of r?.conditions||[])for(const next of c.implies||[])if(!ids.has(next))errors.push('Unknown implied condition: '+c.id+' → '+next);
 return errors;
}
export function conditionQuotes(r=rules){return r.conditions.flatMap(c=>c.sources.map(s=>[c.id,s]));}

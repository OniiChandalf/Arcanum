import {skillTasks,skillTaskRules,skillTaskModifierErrors,normalizeSkillContext,compareSkillResult} from './skill-tasks.js';
export {skillTasks} from './skill-tasks.js';
import {evaluateModifiers} from './modifiers.js';
import rules from '../rules-data/skills.json' with {type:'json'};
export const SKILL_GROUPS=rules.groups;
export const isSkillStat=stat=>typeof stat==='string'&&(stat==='skills'||stat.startsWith('skill:')||stat.startsWith('skill-group:'));
const ref=pdfPage=>({bookId:'player-s-handbook',pdfPage});
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
export function skillModifierErrors(m){
 if(m.stat?.startsWith('skill-group:')&&!Object.hasOwn(SKILL_GROUPS,m.stat.slice(12)))return ['Choose a supported skill group.'];
 return isSkillStat(m.stat)?skillTaskModifierErrors(m):[];
}
function collectSkillModifiers(ch,skill){
 const rows=[];
 for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(isSkillStat(b.stat)){
  const group=b.stat.startsWith('skill-group:')?SKILL_GROUPS[b.stat.slice(12)]:null;
  const targets=b.stat==='skills'||b.stat==='skill:'+skill.id||group?.skills.includes(skill.id);
  // Retain off-target entries in the inspector, but never apply them.
  rows.push({...b,stat:'skill:'+skill.id,target:b.stat,invalidTarget:targets?skillTaskModifierErrors(b).join(' '):skillModifierErrors(b)[0]||'Targets a different skill or group',source:typeof b.source==='string'&&b.source||item.name||kind,sourceId:typeof b.sourceId==='string'&&b.sourceId.trim().toLowerCase()||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false});
 }
 return rows;
}
export function createSkillEvaluation(ch,{skill,ranks,ability,abilityScore,race,speed,armor,shield,load,speedReduced,slowedBy,conditions=[],hasFeat}){
 const rows=[],row=(source,sourceId,value,type='untyped',extra={})=>rows.push({source,sourceId,value,type,stat:'skill:'+skill.id,...extra});
 row('Purchased ranks','skill:ranks',Math.floor(ranks[skill.id]||0),'untyped',{component:'ranks',sourceRef:ref(62)});
 row('Effective '+skill.ability.toUpperCase(),'skill:ability',ability,'untyped',{component:'ability',sourceRef:ref(63)});
 for(const feat of rules.feats)if(feat.skills.includes(skill.id)&&hasFeat(feat.name))row(feat.name,'feat:'+feat.name,feat.value,'untyped',{sourceRef:feat.sourceRef});
 if((ch.feats||[]).some(f=>f.name.toLowerCase()==='skill focus'&&f.choice===skill.id))row('Skill Focus','feat:skill-focus:'+skill.id,rules.skillFocus.value,'untyped',{sourceRef:rules.skillFocus.sourceRef});
 for(const r of rules.racial)if(r.race===race.id&&r.skills.includes(skill.id))row(race.name+' racial skill bonus','race:'+race.id+':skill',r.value,'racial',{sourceRef:r.sourceRef});
 // Preserve the existing supplemental catalog without claiming new PHB verification.
 if(race.skills?.[skill.id])row(race.name+' catalog skill bonus','race:'+race.id+':catalog',race.skills[skill.id],'racial');
 if(skill.id==='hide'&&rules.hideSize[race.size])row('Size modifier to Hide','skill:hide:size',rules.hideSize[race.size]||0,'size',{sourceRef:ref(76)});
 if(skill.id==='jump'){const value=speed>30?Math.floor((speed-30)/10)*4:speed<30?-Math.ceil((30-speed)/10)*6:0;if(value)row('Speed modifier to Jump','skill:jump:speed',value,'untyped',{sourceRef:ref(77)});}
 for(const s of rules.synergies)if(s.skill===skill.id)row(s.requires+' synergy (5 ranks)','synergy:'+s.requires,s.value,'untyped',{requiresRanks:s.ranks,actualRanks:ranks[s.requires]||0,requiredSkill:s.requires,sourceRef:s.sourceRef});
 for(const s of skillTaskRules.conditionalSynergies)if(s.skill===skill.id)row(s.requires+' conditional synergy (5 ranks)','synergy:'+s.requires,s.value,s.type,{requiresRanks:s.ranks,actualRanks:ranks[s.requires]||0,requiredSkill:s.requires,when:s.when,whenReasons:s.whenReasons,sourceRef:s.sourceRef});
 for(const c of rules.conditions)if(c.ids.some(id=>conditions.includes(id)))row(c.source,c.sourceId,c.value,c.type,{sourceRef:c.sourceRef});
 rows.push(...collectSkillModifiers(ch,skill));
 return {skill,modifiers:rows,ranks:ranks[skill.id]||0,ability,abilityScore,conditions:[...conditions],equipment:[['armor',armor],['shield',shield]].filter(([,i])=>i).map(([kind,i])=>({kind,name:i.name||'Racial body armor',acp:i.acp||0,proficient:i.proficient})),load:load&&['medium','heavy','overloaded','beyond-lift'].includes(load.category)&&Number.isFinite(load.checkPenalty)&&load.checkPenalty<0?{category:load.category,checkPenalty:load.checkPenalty}:null,armorSlows:typeof speedReduced==='boolean'?speedReduced:!!armor&&['medium','heavy'].includes(armor.category)&&!['dwarf','dream-dwarf'].includes(race.id),slowedBy:Array.isArray(slowedBy)?[...slowedBy]:armor&&['medium','heavy'].includes(armor.category)?['armor']:[]};
}
export function evaluateSkill(evaluation,request={}){
 const e=evaluation,s=e.skill,normalized=normalizeSkillContext(e,request),{context,facts,definition:selected,resolution,opposition,dcSource}=normalized,task=context.task;
 const armorRows=e.equipment.map(i=>({stat:'skill:'+s.id,source:i.name+' armor check penalty',sourceId:'skill:acp:'+i.kind,type:'untyped',component:'armor',value:(s.id==='swim'?2:1)*i.acp,active:s.armor||selected.armor===true||i.proficient===false&&['str','dex'].includes(s.ability),sourceRef:ref(122)}));
 // Load check penalty works like an armor check penalty; only the worse of
 // armor (with shield) and load applies (PHB 161-162).
 const loadApplies=!!e.load&&(s.armor||selected.armor===true),loadValue=e.load?(s.id==='swim'?2:1)*e.load.checkPenalty:0;
 const armorTotal=armorRows.filter(r=>r.active).reduce((n,r)=>n+r.value,0),loadWins=loadApplies&&loadValue<armorTotal;
 const loadRows=e.load?[{stat:'skill:'+s.id,source:title(e.load.category)+' load check penalty',sourceId:'skill:load',type:'untyped',component:'armor',value:loadValue,active:loadApplies,sourceRef:ref(162)}]:[];
 const taskRows=skillTaskRules.modifiers.filter(m=>m.skill===s.id).map(m=>({...m,stat:'skill:'+s.id}));
 const nonstacking=m=>e.load&&loadApplies&&m.active!==false&&(m.sourceId==='skill:load'?!loadWins&&'Armor check penalty is equal or worse; armor and load penalties do not stack (PHB 161)':m.component==='armor'&&m.sourceId?.startsWith('skill:acp:')&&loadWins&&'Load check penalty is worse; armor and load penalties do not stack (PHB 161)')||'';
 const trace=evaluateModifiers([...e.modifiers,...armorRows,...loadRows,...taskRows],{stat:'skill:'+s.id,conditions:e.conditions,context:facts,applicability:m=>nonstacking(m)||m.invalidTarget||(m.skillTask&&m.skillTask!=='any'&&m.skillTask!==task?'Task requirement not met: '+m.skillTask:'')||(m.requiresRanks&&m.actualRanks<m.requiresRanks?'Requires '+m.requiresRanks+' actual ranks in '+m.requiredSkill+' (has '+m.actualRanks+')':'')});
 for(const m of trace.modifiers)if(!m.applied&&m.whenReasons){const key=Object.keys(m.whenReasons).find(k=>m.reason.startsWith('Context requirement not met: '+k+' = '));if(key)m.reason=m.whenReasons[key];}
 const restriction=s.trained&&e.ranks<1?'Requires at least 1 actual skill rank; bonuses do not grant training.':s.id==='tumble'&&e.armorSlows?(e.slowedBy?.includes('load')&&!e.slowedBy.includes('armor')?'Tumble unavailable while load reduces speed (PHB 84).':e.slowedBy?.includes('load')?'Tumble unavailable while armor and load reduce speed (PHB 84).':'Tumble unavailable while armor reduces speed (PHB 84).'):'';
 const limitation=e.ranks<1&&(s.id.startsWith('knowledge-')||s.id==='sleight-of-hand')?'Limited untrained uses exist (Knowledge DC ≤10; Sleight of Hand DC ≤10 or hiding an object). Use manual dice with DM adjudication for those exceptions.':'';
 return {...trace,armor:trace.modifiers.filter(m=>m.applied&&m.component==='armor').reduce((n,m)=>n+m.value,0),canRoll:!restriction,restriction,limitation,task,context,resolution,opposition,dcSource,taskNotes:selected.notes||'',taskSource:selected.sourceRef||null};
}
export function skillRoll(evaluation,request,dice){
 const trace=evaluateSkill(evaluation,request),d20=dice.detail?.[0]?.rolls?.[0];
 if(!trace.canRoll)throw Error(trace.restriction);
 if(!Number.isInteger(d20)||d20<1||d20>20||dice.total!==d20+trace.total)throw Error('Skill roll does not match the evaluated modifier.');
 const e=evaluation,comparison=compareSkillResult(trace,dice.total);
 return {skill:e.skill.id,name:e.skill.name,d20,ranks:e.ranks,rankContribution:Math.floor(e.ranks),ability:e.ability,abilityScore:e.abilityScore,keyAbility:e.skill.ability,otherModifiers:trace.total-Math.floor(e.ranks)-e.ability,modifier:trace.total,total:dice.total,trace,context:trace.context,conditions:[...e.conditions],comparison,outcome:comparison.outcome};
}

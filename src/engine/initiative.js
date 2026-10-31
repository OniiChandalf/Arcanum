import {evaluateModifiers} from './modifiers.js';
import rules from '../rules-data/initiative.json' with {type:'json'};
export const IMPROVED_INITIATIVE=rules.feat;
export function initiativeRuleErrors(m){
 if(!m.initiativeRuleId)return [];
 if(m.initiativeRuleId!==rules.feat.ruleId||m.stat!=='initiative')return ['Unknown or inapplicable initiative source rule.'];
 if(Number(m.value)!==rules.feat.value)return ['Improved Initiative grants exactly +4.'];
 return [];
}
export function collectInitiativeModifiers(ch){
 const rows=[];
 for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(b.stat==='initiative'){
  let row={...b,source:typeof b.source==='string'&&b.source||item.name||kind,sourceId:typeof b.sourceId==='string'&&b.sourceId.trim().toLowerCase()||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false};
  if(b.initiativeRuleId){const errors=initiativeRuleErrors(b);row=errors.length?{...row,invalidRule:errors.join(' ')}:{...row,value:rules.feat.value,type:rules.feat.type,sourceId:rules.feat.sourceId,stackingId:rules.feat.sourceId,circumstanceId:undefined,sourceRef:rules.feat.sourceRef};}
  rows.push(row);
 }
 return rows;
}
export function createInitiativeEvaluation(ch,{dexterity,abilityScore,conditions=[],improvedInitiative=false}){
 const modifiers=[{stat:'initiative',source:'Effective Dexterity',sourceId:'initiative:dex',type:'untyped',value:dexterity,component:'ability',sourceRef:{bookId:'player-s-handbook',pdfPage:136}},...collectInitiativeModifiers(ch)];
 if(improvedInitiative)modifiers.push({...rules.feat,source:rules.feat.name});
 for(const c of rules.conditions)if(c.ids.some(id=>conditions.includes(id)))modifiers.push({...c,stat:'initiative'});
 return {modifiers,conditions:[...conditions],abilityScore};
}
export function evaluateInitiative(evaluation){return evaluateModifiers(evaluation.modifiers,{stat:'initiative',conditions:evaluation.conditions,context:rules.context,applicability:m=>m.invalidRule||''});}
export function initiativeRoll(evaluation,dice){
 const trace=evaluateInitiative(evaluation),d20=dice.detail?.[0]?.rolls?.[0];
 if(!Number.isInteger(d20)||d20<1||d20>20||dice.total!==d20+trace.total)throw Error('Initiative roll does not match the evaluated modifier.');
 const dexterity=trace.modifiers.filter(m=>m.applied&&m.component==='ability').reduce((n,m)=>n+m.value,0);
 return {d20,dexterity,abilityScore:evaluation.abilityScore,otherModifiers:trace.total-dexterity,modifier:trace.total,total:dice.total,trace,conditions:[...evaluation.conditions],context:{...rules.context}};
}

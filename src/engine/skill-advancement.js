import rules from '../rules-data/skill-advancement.json' with {type:'json'};
import {evaluateAbilities} from './abilities.js';
export const skillAdvancementRules=rules;
const sourceRef={bookId:'player-s-handbook',pdfPage:58};
const scoreValid=n=>Number.isInteger(n)&&n>=1&&n<=100;
export function skillPointIntelligence(ch,racial={}){
 const permanent=items=>(items||[]).map(i=>({...i,bonuses:(i.bonuses||[]).filter(b=>b.stat==='int'&&b.type==='inherent')}));
 const result=evaluateAbilities({...ch,effects:permanent(ch.effects),inventory:permanent(ch.inventory),abilityLosses:(ch.abilityLosses||[]).filter(l=>l.ability==='int'&&l.kind==='drain')},{racial});
 return {score:result.scores.int,trace:result.traces.int,sourceRef,excluded:'Temporary enhancement bonuses, ability damage and other non-permanent effects do not grant skill points.'};
}
export function skillPointAllowance(classPoints,intelligence,human,first){
 if(!Number.isInteger(classPoints)||classPoints<0||!Number.isFinite(intelligence))return null;
 const abilityModifier=Math.floor((intelligence-10)/2),classAllowance=Math.max(rules.minimumPerLevel,classPoints+abilityModifier),multiplier=first?rules.firstMultiplier:1,racialBonus=human?(first?rules.human.first:rules.human.later):0;
 return {total:classAllowance*multiplier+racialBonus,classPoints,abilityModifier,classAllowance,multiplier,racialBonus,sourceRef};
}
// The adapter supplies the established class/race, cost, budget and cap functions.
// No new stacking, class progression or rank redistribution is performed here.
export function skillLevelLedger(ch,index,api){
 const l=ch.levels[index],cls=api.classes[l?.classId];
 if(!l)return null;
 const recorded=scoreValid(l.intAtLevel),intelligence=recorded?l.intAtLevel:ch.baseAbilities.int+(api.race.adjust.int||0),allowance=skillPointAllowance(cls?.skillPoints,intelligence,ch.raceId==='human',index===0);
 const issues=[],issue=(code,message,detail)=>issues.push({level:index+1,code,message,detail,sourceRef});
 if(!recorded)issue('int-history',`Level ${index+1}: permanent Intelligence was not recorded or is invalid; its skill-point budget is an estimate, not verified history.`);
 const hasLedger=!!l.skills&&typeof l.skills==='object'&&!Array.isArray(l.skills);
 if(!hasLedger)issue('rank-history',`Level ${index+1}: skill purchase history is missing; past allocations cannot be reconstructed.`);
 if(!allowance)issue('class-data',`Level ${index+1}: skill-point data for ${l.classId} is unavailable; review required.`);
 let spent=(ch.skillTricks||[]).filter(t=>t.levelBought===index).length*2;
 for(const [id,value] of Object.entries(hasLedger?l.skills:{})){
  const skill=api.skills.find(s=>s.id===id);
  if(!skill||!Number.isFinite(value)||value<0){issue('rank-data',`Level ${index+1}: invalid rank data for ${id}; record preserved for review.`);continue;}
  const cost=api.cost(ch,l.classId,id),points=value*cost;spent+=points;
  if(!Number.isInteger(points))issue('purchase-cost',`Level ${index+1}: ${skill.name} purchase does not use whole skill points.`,`${value} ranks at ${cost} points per rank costs ${points}.`);
 }
 const earned=allowance?.total??0;
 if(spent>earned)issue('budget',`Level ${index+1}: ${spent-earned} skill points over budget.`);
 return {level:index+1,classId:l.classId,intelligence,recordedIntelligence:recorded,hasLedger,allowance,earned,spent,remaining:earned-spent,issues,classSource:api.customIds.includes(l.classId)?null:rules.coreClasses[l.classId]?.sourceRef||null,classVerification:rules.coreClasses[l.classId]&&!api.customIds.includes(l.classId)?'PHB core catalog':'Existing catalog / custom data; not newly verified',sourceRef};
}
export function auditSkillAdvancement(ch,api,{fromLevel=0,requireSpent=false}={}){
 const levels=ch.levels.map((_,i)=>skillLevelLedger(ch,i,api)),totals={},issues=[];
 for(const [i,l] of levels.entries()){
  const rowIssues=[...l.issues];
  for(const [id,value] of Object.entries(ch.levels[i].skills||{}))if(Number.isFinite(value)&&value>=0)totals[id]=(totals[id]||0)+value;
  for(const [id,value] of Object.entries(totals)){const max=api.maximum(ch,id,i);if(value>max)rowIssues.push({level:i+1,code:'rank-cap',message:`Level ${i+1}: ${api.skills.find(s=>s.id===id)?.name||id} ranks exceed maximum.`,detail:`${value} ranks; maximum ${max} at that character level.`,sourceRef:{bookId:'player-s-handbook',pdfPage:59}});}
  if(requireSpent&&l.remaining>0)rowIssues.push({level:i+1,code:'unspent',message:`Level ${i+1}: spend the remaining ${l.remaining} skill points before completing advancement.`,sourceRef:{bookId:'player-s-handbook',pdfPage:62}});
  l.issues=rowIssues;issues.push(...rowIssues);
 }
 const scoped=issues.filter(i=>i.level-1>=fromLevel);
 const earned=levels.reduce((n,l)=>n+l.earned,0),spent=levels.reduce((n,l)=>n+l.spent,0);
 return {levels,earned,spent,remaining:earned-spent,issues,blocking:scoped,valid:scoped.length===0,historyComplete:!issues.some(i=>['int-history','rank-history','class-data'].includes(i.code)),limitations:ch.feats?.some(f=>f.name.toLowerCase()==='able learner')?['Able Learner uses the existing cost exception; feat acquisition timing is not recorded and cannot be historically certified.']:[]};
}
export function validateSkillPurchase(ch,request,api){
 const {levelIndex:index,skillId:id,points=1,ranks:claimedRanks,claimedClassSkill,claimedCost}=request,l=ch.levels[index],skill=api.skills.find(s=>s.id===id);
 const fail=reason=>({valid:false,reason,levelIndex:index,skillId:id,sourceRef});
 if(!Number.isInteger(index)||!l||!skill)return fail('Choose an existing character level and skill.');
 if(!Number.isInteger(points)||points<1)return fail('Spend a positive whole number of skill points.');
 const ledger=skillLevelLedger(ch,index,api);
 if(!ledger.recordedIntelligence||!ledger.hasLedger||!ledger.allowance)return fail('Historical data requires review: '+ledger.issues[0].message);
 const classSkill=api.classSkill(l.classId,id,ch),cost=api.cost(ch,l.classId,id),rankGain=points/cost;
 if(claimedClassSkill!==undefined&&claimedClassSkill!==classSkill)return fail(`Level ${index+1}: ${skill.name} is ${classSkill?'a class':'a cross-class'} skill for ${l.classId}; purchase cost uses the class advanced at this level.`);
 if(claimedCost!==undefined&&claimedCost!==cost||claimedRanks!==undefined&&claimedRanks!==rankGain)return fail(`Level ${index+1}: incorrect purchase cost. ${points} point${points===1?'':'s'} buys ${rankGain} ${skill.name} rank${rankGain===1?'':'s'} (${cost} points per rank).`);
 if(ledger.issues.some(i=>['rank-data','purchase-cost'].includes(i.code)))return fail(`Level ${index+1}: existing purchase data requires review before adding ranks.`);
 if(ledger.spent+points>ledger.earned)return fail(`Level ${index+1}: insufficient skill points; ${ledger.remaining} available, ${points} required.`);
 // Earlier edits must remain legal at every following advancement step.
 for(let i=index;i<ch.levels.length;i++){
  const ranks=api.ranks({...ch,levels:ch.levels.slice(0,i+1)})[id]||0,max=api.maximum(ch,id,i);
  if(ranks+rankGain>max)return fail(`Level ${i+1}: ${skill.name} would have ${ranks+rankGain} ranks; maximum ${max}. Purchase cost and multiclass rank limits are separate.`);
 }
 return {valid:true,reason:`Spend ${points} point${points===1?'':'s'} at level ${index+1} (${l.classId}) for ${rankGain} ${skill.name} rank${rankGain===1?'':'s'}; ${classSkill?'class':'cross-class'} purchase, ${cost} points per rank.`,levelIndex:index,skillId:id,points,rankGain,cost,classSkill,maximum:api.maximum(ch,id,index),sourceRef};
}

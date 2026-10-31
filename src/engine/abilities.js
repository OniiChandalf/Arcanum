import {resolveFloorModifier,floorModifierErrors,applyAbilityFloors} from './ability-floors.js';
import {evaluateModifiers} from './modifiers.js';
export const ABILITY_KEYS=['str','dex','con','int','wis','cha'];
const zeroDescriptions={str:'Cannot move; helpless',dex:'Cannot move; helpless',con:'Dead',int:'Unconscious and helpless',wis:'Unconscious and helpless',cha:'Unconscious and helpless'};
export function abilityLossErrors(loss){
 const errors=[];
 if(!loss||!ABILITY_KEYS.includes(loss.ability)||!['damage','drain'].includes(loss.kind))errors.push('Choose an ability and damage or drain.');
 if(!loss||!Number.isInteger(loss.amount)||loss.amount<1||loss.amount>100)errors.push('Loss must be a whole number from 1 to 100.');
 if(!loss||typeof loss.source!=='string'||!loss.source.trim()||loss.source.length>120)errors.push('Enter a loss source (at most 120 characters).');
 return errors;
}
export function actualAbilityLoss(loss,currentScore){
 if(abilityLossErrors(loss).length||!Number.isFinite(currentScore)||currentScore<=0)throw Error('Invalid ability loss or no ability points left to lose.');
 return {...loss,amount:Math.min(loss.amount,currentScore)};
}
export function collectAbilityModifiers(ch){
 const rows=[];
 for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(ABILITY_KEYS.includes(b.stat))rows.push({...b,source:typeof b.source==='string'&&b.source||item.name||kind,sourceId:typeof b.sourceId==='string'&&b.sourceId.trim().toLowerCase()||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false});
 return rows;
}
// Ability bonuses/penalties stack; actual damage and drain are cumulative loss,
// never typed bonuses and never cleared by switching off a source effect.
export function evaluateAbilities(ch,{racial={},conditions=[],context={}}={}){
 const rows=collectAbilityModifiers(ch),scores={},mods={},traces={},spellScores={},zeroStates=[];
 for(const a of ABILITY_KEYS){
  const intrinsic=[];
  if(['str','dex'].includes(a)){
   const tired=conditions.includes('exhausted')?'exhausted':conditions.includes('fatigued')?'fatigued':null;
   if(tired)intrinsic.push({stat:a,type:'untyped',source:tired,sourceId:'condition:'+tired,value:tired==='exhausted'?-6:-2,sourceRef:{bookId:'player-s-handbook',pdfPage:308}});
   if(a==='dex'&&conditions.includes('entangled'))intrinsic.push({stat:a,type:'untyped',source:'Entangled',sourceId:'condition:entangled',value:-4,sourceRef:{bookId:'player-s-handbook',pdfPage:308}});
  }
  const modifiers=[...intrinsic,...rows.filter(m=>m.stat===a)].map(m=>m.abilityRuleId?(floorModifierErrors(m).length?{...m,invalidFloor:floorModifierErrors(m).join(' ')}:resolveFloorModifier(m)):m).map(m=>m.type==='inherent'&&m.value>5?{...m,value:5,enteredValue:m.value,reason:'Inherent bonus limited to +5 (PHB 10)'}:m);
  const base=Number(ch.baseAbilities[a])+(racial[a]||0);
  const evaluate=list=>evaluateModifiers(list,{base,stat:a,conditions,context,applicability:m=>m.invalidFloor?m.invalidFloor:m.abilityChange&&m.abilityChange!=='modifier'?'Unsupported loss metadata; record actual damage/drain in the loss ledger':''});
  const initial=evaluate(modifiers),losses=(ch.abilityLosses||[]).filter(l=>l?.ability===a).map((l,i)=>({id:'loss:'+i,source:l.source,type:l.kind,value:-l.amount,applied:!abilityLossErrors(l).length,reason:abilityLossErrors(l).length?'Invalid loss; review required':l.kind==='damage'?'Cumulative ability damage; recover manually (DMG 289)':'Cumulative ability drain; magical restoration required (DMG 289)',sourceRef:{bookId:'dungeon-master-s-guide',pdfPage:289}}));
  const loss=losses.filter(l=>l.applied).reduce((n,l)=>n+l.value,0),trace=applyAbilityFloors(initial,loss,losses),rawScore=trace.total+loss;
  scores[a]=Math.max(0,rawScore);mods[a]=Math.floor((scores[a]-10)/2);
  spellScores[a]=Math.max(0,applyAbilityFloors(evaluate(modifiers.filter(m=>!(m.value>0&&m.bonusSpells===false))),loss,losses).total+loss);
  traces[a]={...trace,total:scores[a],rawScore,modifierSubtotal:trace.total,loss:loss===0?0:-loss,abilityModifier:mods[a],modifiers:[...trace.modifiers,...losses],racial:racial[a]||0,permanentBase:Number(ch.baseAbilities[a])};
  if(scores[a]===0)zeroStates.push({ability:a,description:zeroDescriptions[a],sourceRef:{bookId:'dungeon-master-s-guide',pdfPage:a==='str'||a==='dex'||a==='con'?289:290}});
 }
 return {scores,mods,traces,spellScores,zeroStates,floorReviews:Object.values(traces).flatMap(t=>[...t.floorReviews,...t.modifiers.filter(m=>m.invalidFloor).map(m=>m.invalidFloor)])};
}

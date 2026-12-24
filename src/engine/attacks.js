import {evaluateModifiers} from './modifiers.js';
export function collectAttackModifiers(ch){
 const rows=[];for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(b.stat==='attacks')rows.push({...b,source:typeof b.source==='string'&&b.source||item.name||kind,sourceId:typeof b.sourceId==='string'&&b.sourceId.trim().toLowerCase()||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false});return rows;
}
export function evaluateAttack(evaluation,{index=0,context={},rangePenalty=0}={}){
 // A full-attack sequence (two-weapon off hand, flurry, Rapid Shot, charge) may
 // replace the iterative adjustments derived from BAB.
 const sequence=Array.isArray(evaluation.sequence)&&evaluation.sequence.length?evaluation.sequence:Array.from({length:Math.max(1,Math.min(4,Math.ceil(evaluation.bab/5)))},(_,i)=>-i*5),count=sequence.length,opportunity=context.opportunity===true;
 if(!Number.isInteger(index)||index<0||index>=count||opportunity&&index!==0)throw Error('Unsupported iterative attack index.');
 if(opportunity&&evaluation.ranged)throw Error('Attacks of opportunity require a melee weapon.');
 if(!Number.isInteger(rangePenalty)||rangePenalty>0||rangePenalty< -40)throw Error('Range penalty must be a whole number from −40 to 0.');
 const facts={attackKind:evaluation.ranged?'ranged':'melee',opportunity};
 const trace=evaluateModifiers([...evaluation.modifiers,...(evaluation.ranged&&rangePenalty?[{stat:'attacks',source:'Manual range penalty (PHB 134)',sourceId:'context:range',type:'untyped',value:rangePenalty}]:[])],{base:sequence[index],stat:'attacks',conditions:evaluation.conditions,context:facts,applicability:m=>m.attackApplies&&m.attackApplies!=='any'&&m.attackApplies!==facts.attackKind?'Requires '+m.attackApplies+' attack':m.attackDuring&&m.attackDuring!=='any'&&(m.attackDuring!=='opportunity'||!opportunity)?'Requires attack of opportunity':''});
 return {...trace,index,context:facts,rangePenalty:evaluation.ranged?rangePenalty:0,iterativeAdjustment:sequence[index]};
}
export function attackRoll(evaluation,request={},dice){
 const trace=evaluateAttack(evaluation,request),d20=dice.detail?.[0]?.rolls?.[0],targetAC=request.targetAC??null;
 if(targetAC!==null&&(!Number.isInteger(targetAC)||targetAC< -100||targetAC>1000))throw Error('Enter a whole-number target AC from −100 to 1000, or leave blank.');
 if(!Number.isInteger(d20)||d20<1||d20>20||dice.total!==d20+trace.total)throw Error('Attack roll does not match evaluation.');
 const applied=trace.modifiers.filter(m=>m.applied),sum=component=>applied.filter(m=>m.component===component).reduce((n,m)=>n+m.value,0);
 return {d20,total:dice.total,modifier:trace.total,bab:sum('bab'),ability:sum('ability'),size:sum('size'),other:trace.total-trace.base-sum('bab')-sum('ability')-sum('size'),trace,targetAC,context:trace.context,conditions:[...evaluation.conditions],outcome:d20===1?'miss':d20===20?'hit':targetAC===null?'unresolved':dice.total>=targetAC?'hit':'miss',criticalThreat:d20===20,note:d20===20?'Natural 20: automatic hit and possible critical threat; confirmation and damage not resolved.':d20===1?'Natural 1: automatic miss.':'Concealment and other hit restrictions are not resolved.'};
}

import {evaluateModifiers} from './modifiers.js';
export const SAVE_STATS=['saves','fort','ref','will'];
export const SAVE_CONTEXTS=['fear','poison','spells'];
// Use the same explicit false defaults in sheet totals, previews and rolls.
export function normalizeSaveContext(context={}){return {...context,...Object.fromEntries([...SAVE_CONTEXTS,'featuresActive','conscious','supernaturalSuppressed'].map(k=>[k,context[k]===true]))};}
export function collectSaveModifiers(ch){
 const rows=[];
 for(const [kind,items] of [['effect',ch.effects||[]],['item',(ch.inventory||[]).filter(i=>i.equipped)]])for(const [i,item] of items.entries())for(const b of item.bonuses||[])if(SAVE_STATS.includes(b.stat))rows.push({...b,source:typeof b.source==='string'&&b.source||item.name||kind,sourceId:typeof b.sourceId==='string'&&b.sourceId.trim().toLowerCase()||item.ruleId||kind+':'+(item.name||item.id||i),active:item.active!==false&&b.active!==false});
 return rows;
}
export function evaluateSavingThrows(evaluation,context={}){
 context=normalizeSaveContext(context);
 return Object.fromEntries(['fort','ref','will'].map(save=>[save,evaluateModifiers([...evaluation.intrinsic[save],...evaluation.modifiers.filter(m=>m.stat==='saves'||m.stat===save)].map(m=>({...m,targetStat:m.stat,stat:save})),{stat:save,conditions:evaluation.conditions,context,applicability:m=>m.saveAgainst&&m.saveAgainst!=='any'&&context[m.saveAgainst]!==true?'Requires saving throw context: '+m.saveAgainst:''})]));
}

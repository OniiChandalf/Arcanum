import {evaluateSavingThrows,SAVE_CONTEXTS} from './saving-throws.js';
import immunityRules from '../rules-data/save-immunities.json' with {type:'json'};
export function immunityCandidates(classes){return immunityRules.rules.filter(r=>(classes[r.classId]||0)>=r.minimumLevel);}
export function normalizeSaveContext(context={}){return Object.fromEntries([...SAVE_CONTEXTS,'featuresActive','conscious','supernaturalSuppressed'].map(k=>[k,context[k]===true]));}
export function reportImmunities(evaluation,context={}){
 const c=normalizeSaveContext(context);
 return (evaluation.immunities||[]).filter(r=>c[r.effect]).map(r=>({...r,status:!c.featuresActive?'review':r.supernatural&&c.supernaturalSuppressed?'inactive':r.conscious&&!c.conscious?'review':'applicable',explanation:!c.featuresActive?'Confirm this class feature is currently available.':r.supernatural&&c.supernaturalSuppressed?'Supernatural feature suppressed.':r.conscious&&!c.conscious?'Consciousness must be confirmed.':'Immune to the '+r.effect+' component only; other effect components require review.'}));
}
// The caller supplies the result from the existing bounded dice roller.
export function savingThrowRoll(evaluation,save,{context={},dc=null,saveMode='unknown'}={},dice){
 if(!['fort','ref','will'].includes(save))throw Error('Unknown saving throw.');
 if(!['unknown','allowed','negates','none'].includes(saveMode))throw Error('Unknown saving throw applicability.');
 if(dc!==null&&(!Number.isInteger(dc)||dc<0||dc>1000))throw Error('Enter a whole-number DC from 0 to 1000, or leave it blank.');
 if(saveMode==='none')throw Error('This effect allows no saving throw.');
 const normalized=normalizeSaveContext(context),trace=evaluateSavingThrows(evaluation,normalized)[save];
 const d20=dice.detail?.[0]?.rolls?.[0];if(!Number.isInteger(d20)||d20<1||d20>20||dice.total!==d20+trace.total)throw Error('Save roll does not match the evaluated modifier.');
 const immunities=reportImmunities(evaluation,normalized),naturalRule=d20===1?'Natural 1: saving throws normally fail.':d20===20?'Natural 20: saving throws normally succeed.':'';
 let outcome='unresolved';
 if(dc!==null&&saveMode!=='unknown'&&!immunities.some(r=>r.status!=='inactive'))outcome=d20===1?'failure':d20===20?'success':dice.total>=dc?'success':'failure';
 const applied=trace.modifiers.filter(m=>m.applied),baseSavingThrow=applied.filter(m=>m.component==='baseSave').reduce((n,m)=>n+m.value,0),abilityModifier=applied.filter(m=>m.component==='ability').reduce((n,m)=>n+m.value,0);
 return {save,d20,context:normalized,conditions:[...evaluation.conditions],dc,saveMode,trace,modifier:trace.total,baseSavingThrow,abilityModifier,otherModifiers:trace.total-baseSavingThrow-abilityModifier,total:dice.total,naturalRule,outcome,immunities,effectResult:outcome==='success'&&saveMode==='negates'?'Selected effect negated by successful save.':'Effect outcome not otherwise adjudicated.'};
}

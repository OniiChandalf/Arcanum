import catalog from '../rules-data/ability-floors.json' with {type:'json'};
export const FLOOR_ORDERS=catalog.interactionPolicy.choices;
export const abilityFloorRules=catalog.rules;
const ruleFor=id=>typeof id==='string'&&Object.hasOwn(catalog.rules,id)?catalog.rules[id]:null;
const integerInput=(v,min,max)=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
export function floorModifierErrors(m){
 if(!m.abilityRuleId)return [];
 const r=ruleFor(m.abilityRuleId);if(!r)return ['Unknown source-specific ability rule.'];
 const errors=[];
 if(m.stat!==r.ability)errors.push('This rule applies only to '+r.ability+'.');
 if(m.floorOrder!==undefined&&m.floorOrder!==''&&!FLOOR_ORDERS.includes(m.floorOrder))errors.push('Choose a supported floor interaction order.');
 if(m.floorOrderBasis!==undefined&&(typeof m.floorOrderBasis!=='string'||m.floorOrderBasis.length>20000))errors.push('Invalid floor order confirmation.');
 if(m.penaltyInput!==undefined&&!['resolved','rolled'].includes(m.penaltyInput))errors.push('Choose resolved penalty or confirmed dice inputs.');
 if(m.penaltyInput==='rolled'){
  if(!integerInput(m.casterLevel,1,1000))errors.push('Enter caster level 1–1000.');
  if(!integerInput(m.penaltyDie,1,r.penalty.dieSides))errors.push('Enter the confirmed d6 result, 1–6.');
 }else if(!integerInput(m.value,-r.penalty.maximumResolved,-1))errors.push('Enter the resolved negative penalty, −1 through −11.');
 return errors;
}
export function resolveFloorModifier(m){
 const errors=floorModifierErrors(m);if(errors.length)throw Error(errors.join(' '));
 if(!m.abilityRuleId)return m;
 const r=ruleFor(m.abilityRuleId),p=r.penalty;
 const value=m.penaltyInput==='rolled'?-(Number(m.penaltyDie)+Math.min(p.maximumLevelContribution,Math.floor(Number(m.casterLevel)/p.casterLevelDivisor))):Number(m.value);
 return {...m,value,originalValue:value,source:m.source||r.name,sourceId:r.sourceId,stackingId:r.sourceId,circumstanceId:undefined,type:r.modifierType,sourceRef:r.sourceRef,scoreRestriction:r.restriction};
}
// Shared stacking selects original requested penalties first. This adapter only
// limits a selected source; it never clamps the final score to the source's floor.
export function applyAbilityFloors(trace,loss=0,lossRows=[]){
 const floorContext=JSON.stringify({penalties:trace.modifiers.filter(m=>m.applied&&m.value<0&&!ruleFor(m.abilityRuleId)).map(m=>[m.sourceId||m.source,m.type,m.value]).sort(),losses:lossRows.filter(m=>m.applied).map(m=>[m.source,m.type,m.value]).sort()});
 const rows=trace.modifiers.map(m=>({...m})),floors=rows.filter(m=>m.applied&&ruleFor(m.abilityRuleId)&&m.scoreRestriction),reviews=[];
 if(floors.length>1){for(const m of floors){reviews.push('Multiple independent floor sources require DM review.');m.applied=false;m.reason=reviews.at(-1);}}
 else for(const m of floors){
  const other=rows.filter(x=>x.applied&&x!==m),negative=other.filter(x=>x.value<0).reduce((n,x)=>n+x.value,0),positive=other.filter(x=>x.value>=0).reduce((n,x)=>n+x.value,0),mixed=negative<0||loss<0;
  if(mixed&&(!FLOOR_ORDERS.includes(m.floorOrder)||m.floorOrderBasis!==floorContext)){
   m.applied=false;m.reason='Floor interaction order unresolved: confirm current reductions with DM before using this score';reviews.push(m.reason);continue;
  }
  const before=trace.base+positive+(m.floorOrder==='floor-after-independent-reductions'?negative+loss:0),minimum=ruleFor(m.abilityRuleId).restriction.minimumScore;
  m.originalValue=m.value;m.value=Math.max(m.value,-Math.max(0,before-minimum));if(m.value===0)m.value=0;
  m.floorBasis=before;m.effectiveValue=m.value;
  m.reason='Original penalty '+m.originalValue+'; effective '+m.value+' at source minimum '+minimum+' (PHB '+m.sourceRef.pdfPage+'); basis '+before+(mixed?'; DM-confirmed order: '+(m.floorOrder===FLOOR_ORDERS[0]?'this source before independent reductions':'independent reductions before this source'):'; no independent reductions');
 }
 return {...trace,total:trace.base+rows.filter(m=>m.applied).reduce((n,m)=>n+m.value,0),modifiers:rows,floorReviews:reviews,floorContext};
}

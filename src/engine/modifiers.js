import policy from '../rules-data/modifier-stacking.json' with {type:'json'};

// One statistic per call. Adapters supply canonical modifiers and any specific
// exclusions. Missing operations mean addition for legacy compatibility.
// Base replacement, multiplication and arbitrary expressions are not executed.
export function evaluateModifiers(modifiers,{base=0,stat,conditions=[],context={},applicability}={}){
 if(!Number.isFinite(base))throw new TypeError('Modifier base must be finite.');
 const rows=modifiers.map((input,id)=>{
  const m=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
  return {...m,id,type:m.type||'untyped',applied:true,reason:m.reason||'Applies'};
 });
 for(const m of rows){
  let reason='';
  if(!Number.isFinite(m.value))reason='Invalid modifier; review required';
  else if((m.operation??'add')!=='add')reason='Unsupported modifier operation: '+String(m.operation)+'; review required';
  else if(stat&&m.stat&&m.stat!==stat)reason='Different statistic: '+m.stat;
  else if(m.active===false)reason='Inactive source';
  else if(m.condition&&!conditions.includes(m.condition))reason='Condition not active: '+m.condition;
  else if(m.when!==undefined){
   if(!m.when||typeof m.when!=='object'||Array.isArray(m.when)||Object.values(m.when).some(v=>!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v)))reason='Invalid context requirements; review required';
   else{const missing=Object.entries(m.when).find(([k,v])=>!Object.hasOwn(context,k)||context[k]!==v);if(missing)reason='Context requirement not met: '+missing[0]+' = '+missing[1];}
  }
  if(!reason&&applicability)reason=applicability(m)||'';
  if(reason){m.applied=false;m.reason=reason;}
 }
 const groups=new Map(),groupKeys=new Map();
 for(const m of rows.filter(m=>m.applied)){
  const stacks=policy.independentSourceTypes.includes(m.type);
  const identity=m.stackingId??m.circumstanceId;
  const key=(m.value<0?'penalty:':'bonus:')+m.type+':'+(stacks?((typeof identity==='string'?identity.trim().toLowerCase():'')||(typeof m.sourceId==='string'?m.sourceId.trim().toLowerCase():'')||'row:'+m.id):'typed');
  groupKeys.set(m,key);
  const old=groups.get(key);
  if(!old){groups.set(key,m);continue;}
  const winner=m.value<0?(m.value<old.value?m:old):(m.value>old.value?m:old),loser=winner===m?old:m;
  loser.applied=false;loser.reason='Does not stack with '+winner.source+' ('+winner.value+')';groups.set(key,winner);
 }
 // Explain suppression against the final winner, even after several replacements.
 for(const [m,key] of groupKeys)if(!m.applied){const winner=groups.get(key);m.reason='Does not stack with '+winner.source+' ('+winner.value+')';}
 return {total:base+rows.filter(m=>m.applied).reduce((n,m)=>n+m.value,0),base,modifiers:rows};
}

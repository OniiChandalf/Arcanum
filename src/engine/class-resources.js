import rules from '../rules-data/class-resources.json' with {type:'json'};

// Daily and weekly uses of class features (PHB pp. 25, 29, 33, 35-37, 42, 44,
// 94, 101; Rules Compendium p. 146). Pure: callers pass class levels, ability
// scores and modifiers and a feat lookup; the result is plain data.
export const classResourceRules=rules;
const cite=s=>(s.bookId==='player-s-handbook'?'PHB ':s.bookId==='rules-compendium'?'RC ':s.bookId+' ')+(s.printedPage??s.pdfPage);

function stepValue(steps,level){let value=0;for(const [from,v] of steps)if(level>=from)value=v;return value;}

// facts: {classLevels:{classId:level}, level, mods, abilities, featCount(name), domains:[domainId]}
export function evaluateClassResources(facts){
 const cls=facts.classLevels||{},mods=facts.mods||{},abilities=facts.abilities||{},featCount=facts.featCount||(()=>0),level=Number(facts.level)||0,domains=Array.isArray(facts.domains)?facts.domains:[];
 const out=[];
 for(const r of rules.resources){
  const f=r.formula;let max=0,detail='';
  if(f.kind==='steps'){const lv=cls[f.classId]||0;max=stepValue(f.steps,lv);detail=f.classId+' level '+lv;}
  else if(f.kind==='classLevel'){const lv=cls[f.classId]||0;if(lv>=(f.minLevel||1)){max=lv*(f.multiplier||1);detail=(f.multiplier>1?f.multiplier+' × ':'')+f.classId+' level '+lv;}}
  else if(f.kind==='classLevelTimesAbility'){const lv=cls[f.classId]||0,score=abilities[f.ability]||0,mod=mods[f.ability]||0;if(lv>=f.minLevel&&score>=f.minScore&&mod>0){max=lv*mod;detail=f.classId+' level '+lv+' × '+f.ability.toUpperCase()+' bonus '+mod;}}
  else if(f.kind==='turning'){
   const from=f.classes.filter(c=>(cls[c.classId]||0)>=c.minLevel);
   if(from.length){const feats=featCount(f.feat),mod=mods[f.ability]||0;max=Math.max(0,f.base+mod+feats*f.perFeat);detail=f.base+' + '+f.ability.toUpperCase()+' modifier '+(mod>=0?'+':'')+mod+(feats?' + '+feats+' × '+f.perFeat+' ('+f.feat+')':'');}
  }
  else if(f.kind==='stunningFist'){
   if(featCount(f.feat)){const monk=cls[f.classId]||0;max=monk?monk+Math.floor((level-monk)/f.levelsPerUse):Math.floor(level/f.levelsPerUse);detail=monk?'monk level '+monk+' + 1 per '+f.levelsPerUse+' other levels':'1 per '+f.levelsPerUse+' character levels';}
  }
  else if(f.kind==='domain'){
   // Cleric domain granted powers (PHB pp. 185-189) for the recorded domains.
   const lv=cls.cleric||0;
   if(lv>=1&&domains.includes(f.domainId)){
    if(f.perClassLevel){max=lv;detail='1 round per cleric level ('+lv+')';}
    else if(f.ability){const feats=featCount(f.feat),mod=mods[f.ability]||0;max=Math.max(0,f.base+mod+feats*f.perFeat);detail=f.base+' + '+f.ability.toUpperCase()+' modifier '+(mod>=0?'+':'')+mod+(feats?' + '+feats+' × '+f.perFeat+' ('+f.feat+')':'');}
    else{max=f.base;detail='once per day';}
   }
  }
  if(max>0||((f.kind==='turning'||f.kind==='domain'&&f.ability)&&detail))out.push({id:r.id,name:r.name,unit:r.unit,period:r.period,max,detail,summary:r.summary,source:r.sources.map(cite).filter((v,i,a)=>a.indexOf(v)===i).join(', '),sourceRef:{bookId:r.sources[0].bookId,pdfPage:r.sources[0].pdfPage}});
 }
 return out;
}

// Stored uses: {resourceId: spent}. Returns a clean copy limited to known ids.
export function normalizeResourceUses(raw){
 const o=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={};
 for(const [k,v] of Object.entries(o))if(rules.resources.some(r=>r.id===k)&&Number.isInteger(v)&&v>0)out[k]=v;
 return out;
}
export function resourceUseImportErrors(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['Resource uses must be an object.'];
 return Object.entries(raw).filter(([k,v])=>typeof k!=='string'||k.length>80||!Number.isInteger(v)||v<0||v>100000).map(([k])=>'Invalid resource use: '+k);
}
// Restores every resource of the given period (day or week); weekly uses are
// kept by a daily rest.
export function restoreResources(raw,period){
 const uses=normalizeResourceUses(raw),out={};
 for(const [k,v] of Object.entries(uses)){const r=rules.resources.find(x=>x.id===k);if(r.period!==period)out[k]=v;}
 return Object.keys(out).length?out:undefined;
}

export function validateClassResourceRules(r=rules){
 const errors=[];
 if(r?.kind!=='class-resources'||r.schemaVersion!==1)errors.push('Unexpected class resources schema.');
 const ids=new Set();
 for(const x of r?.resources||[]){
  if(!x.id||ids.has(x.id))errors.push('Duplicate or missing resource id: '+x.id);ids.add(x.id);
  if(!['uses','points','rounds'].includes(x.unit))errors.push('Unknown unit: '+x.id);
  if(!['day','week'].includes(x.period))errors.push('Unknown period: '+x.id);
  if(!['steps','classLevel','classLevelTimesAbility','turning','stunningFist','domain'].includes(x.formula?.kind))errors.push('Unknown formula: '+x.id);
  if(!Array.isArray(x.sources)||!x.sources.length)errors.push('Missing sources: '+x.id);
 }
 return errors;
}
export function classResourceQuotes(r=rules){return r.resources.flatMap(x=>x.sources.map(s=>[x.id,s]));}

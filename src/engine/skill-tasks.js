import registry from '../rules-data/skill-tasks.json' with {type:'json'};
import skillRules from '../rules-data/skills.json' with {type:'json'};
export const skillTaskRules=registry;
export function skillTasks(skill){return [{id:'ordinary',label:'Ordinary check'},...(registry.tasks[skill.id]||[])];}
export function skillTaskOptions(stat){
 let ids=stat.startsWith('skill:')?[stat.slice(6)]:stat.startsWith('skill-group:')?skillRules.groups[stat.slice(12)]?.skills||[]:Object.keys(registry.tasks);
 const unique=new Map([['ordinary',{id:'ordinary',label:'Ordinary check'}]]);
 for(const id of ids)for(const task of registry.tasks[id]||[])unique.set(task.id,{...task,label:id+' — '+task.label});
 return [...unique.values()];
}
export function skillTaskModifierErrors(m){return m.skillTask!==undefined&&(typeof m.skillTask!=='string'||m.skillTask!=='any'&&!skillTaskOptions(m.stat).some(t=>t.id===m.skillTask))?['Choose a supported skill task applicability.']:[];}
export function skillContextFields(skill,task){return registry.fields.filter(f=>f.skill===skill.id&&(!f.tasks||f.tasks.includes(task)));}
function notes(value,label){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['description'].includes(k))||Object.hasOwn(value,'description')&&(typeof value.description!=='string'||value.description.length>160))throw Error('Invalid '+label+' note.');
 return Object.hasOwn(value,'description')?{description:value.description}:{};
}
export function normalizeSkillContext(e,request={}){
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('Invalid skill context.');
 if(Object.keys(request).some(k=>!['check','skill','task','dc','conditions','circumstances','environment','target'].includes(k)))throw Error('Unsupported skill context field.');
 if(request.check!==undefined&&request.check!=='skill'||request.skill!==undefined&&request.skill!==e.skill.id)throw Error('Skill context belongs to a different check.');
 if(request.conditions!==undefined&&(!Array.isArray(request.conditions)||JSON.stringify(request.conditions)!==JSON.stringify(e.conditions)))throw Error('Stale character conditions; refresh the skill context.');
 const task=request.task??'ordinary',definition=skillTasks(e.skill).find(t=>t.id===task);
 if(!definition)throw Error('Unsupported skill task.');
 const circumstances=request.circumstances??{},fields=skillContextFields(e.skill,task);
 if(!circumstances||typeof circumstances!=='object'||Array.isArray(circumstances)||Object.entries(circumstances).some(([key,value])=>typeof value!=='boolean'||!fields.some(f=>f.key===key)))throw Error('Unsupported task circumstances.');
 let dc=request.dc??definition.dc??null;
 if(dc!==null&&(!Number.isInteger(dc)||Math.abs(dc)>1000))throw Error('Enter a whole-number DC from −1000 to 1000, or leave it unknown.');
 const resolution=definition.resolution||'fixed';
 if(resolution==='opposed'&&dc!==null)throw Error('This is an opposed check; a fixed DC cannot replace missing opposition details.');
 const context={check:'skill',skill:e.skill.id,task,conditions:[...e.conditions],circumstances:{...circumstances},environment:notes(request.environment,'environment'),target:notes(request.target,'target'),dc};
 const facts={check:'skill',skill:e.skill.id,task};
 for(const [group,values] of [['task',definition.facts||{}],['circumstances',context.circumstances],['environment',context.environment],['target',context.target]])for(const [key,value] of Object.entries(values))facts[group+'.'+key]=value;
 return {context,facts,definition,resolution,opposition:definition.opposition?{...definition.opposition}:null,dcSource:dc===null?'Unknown':dc===definition.dc?definition.sourceRef:'DM supplied'};
}
export function compareSkillResult(trace,total){
 if(trace.resolution==='opposed')return {kind:'opposed',dc:null,meets:null,outcome:'Opposed check unresolved; opposition results and PHB 64 tie rules require DM adjudication.'};
 if(trace.context.dc===null)return {kind:'unknown',dc:null,meets:null,outcome:'No automatic success or failure; DC and task adjudication required.'};
 const meets=total>=trace.context.dc;
 return {kind:'dc',dc:trace.context.dc,meets,outcome:(meets?'Meets':'Below')+' DC '+trace.context.dc+'. This is a numeric comparison; task eligibility and consequences require DM adjudication.'};
}

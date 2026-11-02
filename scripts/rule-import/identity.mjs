import {stable,text,object} from './registry.mjs';
import {validateRequirement} from '../../src/engine/prerequisites.js';

export const ruleCategories=['feat','spell','race','base-class','prestige-class','class-feature','skill','equipment','magic-item','monster','condition'];
export const normalizedName=value=>String(value??'').normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();
const uniqueSorted=values=>[...new Map(values.map(v=>[stable(v),v])).entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
const only=(value,keys)=>object(value)&&Object.keys(value).every(k=>keys.includes(k));
export function identityOf(rule){
 const declared=rule.identity||{};
 return {namespace:declared.namespace||rule.ruleSet||rule.definition?.ruleSet||'dnd-3.5',
  category:rule.category||rule.definition?.category,canonicalId:declared.canonicalId||rule.id,
  edition:declared.edition||rule.edition||rule.definition?.edition||(rule.ruleSet==='dnd-3.0'?'3.0':'3.5'),version:declared.version??null};
}
export const identityKey=rule=>stable(identityOf(rule));
// These are separate owners, not the candidate/index views used during staging.
// In particular, a legacy row is never the imported owner merely because its ID
// or definition matches. Reconciliation requires an explicit reviewed operation.
export function assertIdentityOwnership(imported, existing){
 const publicIds=new Map(), canonicalOwners=new Map(), labels=new Map();
 for(const entry of [...existing,...imported]){
  const record={...entry,identity:entry.identity||entry.definition?.identity};
  if(!text(record.id))throw Error('Identity owner has no public ID');
  const key=identityKey(record);
  if(publicIds.has(record.id))throw Error('Public identity ownership collision: '+record.id);
  if(canonicalOwners.has(key))throw Error('Canonical identity ownership collision: '+record.id+' with '+canonicalOwners.get(key));
  publicIds.set(record.id,record);
  canonicalOwners.set(key,record.id);
  const roles=new Map([[record.identity?.canonicalId||record.id,'canonical'],[record.id,'public']]);
  for(const alias of record.identity?.aliases||[])roles.set(alias,'alias');
  for(const [label,role] of roles){
   const prior=labels.get(label)||[];
   for(const owner of prior){
    // Distinct canonical versions/types may share a qualified canonical label.
    // A public ID or approved alias must have exactly one owner across types.
    if(role!=='canonical'||owner.role!=='canonical')throw Error('Identity label ownership collision: '+label+' between '+owner.id+' and '+record.id);
   }
   labels.set(label,[...prior,{id:record.id,role}]);
  }
 }
}
export function validateIdentity(rule){
 if(rule.identity===undefined)return [];
 const i=rule.identity,errors=[];
 if(!only(i,['namespace','canonicalId','edition','version','aliases','names','relationship'])||
 !text(i.namespace)||!/^dnd-3\.5(?:[.-][a-z0-9-]+)*$/.test(i.namespace)||!text(i.canonicalId)||!/^[-a-z0-9.]+$/.test(i.canonicalId)||i.edition!=='3.5'||
 !(i.version===null||text(i.version)))return ['Invalid typed canonical identity'];
 for(const key of ['aliases','names'])if(!Array.isArray(i[key])||i[key].some(x=>!text(x))||new Set(i[key]).size!==i[key].length)errors.push('Invalid identity '+key);
 const aliases=Array.isArray(i.aliases)?i.aliases:[];
 if(aliases.some(a=>!/^[-a-z0-9.]+$/.test(a)))errors.push('Aliases must use stable ID syntax');
 if(aliases.includes(rule.id)||aliases.includes(i.canonicalId))errors.push('An identity alias cannot equal its primary ID');
 if(i.relationship!==undefined){
  const r=i.relationship;
  if(!only(r,['kind','target','reason'])||!['variant-of','supersedes','distinct-from'].includes(r.kind)||!validReference(r.target)||!text(r.reason))errors.push('Invalid explicit identity relationship');
 }
 return errors;
}
export function validReference(ref){
 return typeof ref==='string'?text(ref):
 only(ref,['id','category','namespace','version','source','kind'])&&text(ref.id)&&ruleCategories.includes(ref.category)&&
 (ref.namespace===undefined||text(ref.namespace))&&(ref.version===undefined||ref.version===null||text(ref.version))&&(ref.kind===undefined||['support','acquisition','advisory'].includes(ref.kind))&&
 (ref.source===undefined||only(ref.source,['bookId','fileId'])&&text(ref.source.bookId)&&text(ref.source.fileId));
}
export function validateImportPrerequisite(root){
 const errors=[];let count=0;
 function visit(node,depth){
  if(++count>128||depth>12){errors.push('Prerequisite tree exceeds supported limits');return;}
  if(!object(node)){errors.push('Prerequisite must be an object');return;}
  if(['all','any'].includes(node.op)){
   if(!only(node,['op','children'])||!Array.isArray(node.children)||!node.children.length||node.children.length>64){errors.push('Invalid logical prerequisite');return;}
   node.children.forEach(n=>visit(n,depth+1));
  }else if(node.op==='reference'){
   if(!only(node,['op','ref','minimum'])||typeof node.ref==='string'||!validReference(node.ref)||
    (node.minimum!==undefined&&(!Number.isFinite(node.minimum)||node.minimum<0)))errors.push('Invalid typed prerequisite reference/threshold');
  }else errors.push(...validateRequirement(node));
 }
 visit(root,0);return errors;
}
export function createIdentityIndex(inventory,records=[]){
 const entries=[...inventory.map(e=>({...e,identity:e.identity||e.definition?.identity})),
 ...records.map(r=>({id:r.id,name:r.name,category:r.category,ruleSet:r.ruleSet,identity:r.identity,source:r.source,definition:r,candidate:true}))];
 const byId=new Map(),byKey=new Map();
 for(const entry of entries){
  const key=identityKey(entry);
  if(!byKey.has(key))byKey.set(key,[]);
  byKey.get(key).push(entry);
  // Candidate aliases are reserved, but acquire resolution authority only
  // after the containing definition is imported with signed evidence.
  const ids=[entry.id,entry.identity?.canonicalId,...(!entry.candidate?entry.identity?.aliases||[]:[])].filter(Boolean);
  for(const id of new Set(ids)){
   if(!byId.has(id))byId.set(id,[]);
   byId.get(id).push(entry);
  }
 }
 function resolve(ref,expectedCategory,name){
  if(!validReference(ref))throw Error('Invalid rule reference');
  if(expectedCategory&&typeof ref==='object'&&ref.category!==expectedCategory)throw Error('Declared reference category disagrees with required category: '+ref.id);
  const id=typeof ref==='string'?ref:ref.id,expected=expectedCategory||(typeof ref==='object'?ref.category:undefined);
  const allMatches=byId.get(id)||[];
  if(!allMatches.length)throw Error('Unresolved reference: '+id);
  let matches=expected?allMatches.filter(e=>identityOf(e).category===expected):allMatches;
  if(typeof ref==='object'&&ref.namespace)matches=matches.filter(e=>identityOf(e).namespace===ref.namespace);
  if(typeof ref==='object'&&ref.version!==undefined)matches=matches.filter(e=>identityOf(e).version===ref.version);
  if(!matches.length)throw Error('Reference type/namespace/version mismatch: '+id+' requires '+expected);
  const keys=new Set(matches.map(identityKey));
  if(keys.size!==1)throw Error('Ambiguous canonical reference: '+id);
  const entry=matches[0];
  const approved=matches.filter(e=>!e.candidate);
  if(new Set(approved.map(e=>stable(referenceDefinition(e)))).size>1)throw Error('Conflicting definitions for reference: '+id);
  if(identityOf(entry).edition!=='3.5'||!identityOf(entry).namespace.startsWith('dnd-3.5'))throw Error('Reference edition is not verified D&D 3.5: '+id);
  if(expected&&identityOf(entry).category!==expected)throw Error('Reference '+id+' requires '+expected+', found '+identityOf(entry).category);
  if(typeof ref==='object'){
   if(ref.namespace&&identityOf(entry).namespace!==ref.namespace)throw Error('Reference namespace mismatch: '+id);
   if(ref.source&&(entry.source?.bookId!==ref.source.bookId||entry.source?.fileId!==ref.source.fileId))throw Error('Unverified source association for reference: '+id);
  }
  if(name&&![entry.name,...entry.identity?.names||[]].some(n=>normalizedName(n)===normalizedName(name)))throw Error('Reference name is not an approved identity name: '+id);
  return {key:identityKey(entry),entry,identity:identityOf(entry)};
 }
 return {entries,byKey,resolve};
}
export function canonicalPrerequisite(node,index){
 if(node===null||node===undefined)return null;
 if(['all','any'].includes(node.op)){
  const children=uniqueSorted(node.children.map(n=>canonicalPrerequisite(n,index)).flatMap(n=>n.op===node.op?n.children:[n]));
  return children.length===1?children[0]:{op:node.op,children};
 }
 if(node.op==='feat'){
  const refs=node.ids.map(id=>index.resolve(id,'feat',node.name));
  if(new Set(refs.map(r=>r.key)).size!==1)throw Error('Feat identity aliases are not proven equivalent: '+node.name);
  return {op:'reference',identity:refs[0].identity,...(node.choice?{choice:node.choice}: {})};
 }
 if(node.op==='reference')return {op:'reference',identity:index.resolve(node.ref).identity,...(node.minimum!==undefined?{minimum:node.minimum}: {})};
 return structuredClone(node);
}
export function canonicalDependencies(refs,index,defaultKind='support'){
 return uniqueSorted((refs||[]).map(ref=>({identity:index.resolve(ref).identity,kind:typeof ref==='object'?ref.kind||defaultKind:defaultKind})));
}
export function canonicalDefinition(rule,index){
 return {name:normalizedName(rule.name),category:rule.category,ruleSet:rule.ruleSet,
 mechanics:rule.mechanics,prerequisites:canonicalPrerequisite(rule.prerequisites,index),
 dependencies:canonicalDependencies(rule.dependencies,index),relatedRules:canonicalDependencies(rule.relatedRules,index,'advisory'),
 exceptions:rule.exceptions||[],...(rule.identity?{identity:rule.identity}: {})};
}
function references(node){
 if(!node)return [];
 if(['all','any'].includes(node.op))return node.children.flatMap(references);
 return node.op==='reference'?[stable(node.identity)]:[];
}
function possible(node,available){
 if(!node)return true;
 if(node.op==='all')return node.children.every(n=>possible(n,available));
 if(node.op==='any')return node.children.some(n=>possible(n,available));
 return node.op==='reference'?available.has(stable(node.identity)):true;
}
export function acquisitionErrors(records,index){
 const nodes=new Map(),errors=new Map();
 for(const entry of index.entries){
  if(nodes.has(identityKey(entry)))continue;
  const r=entry.definition;
  // Existing reference-only catalogs lack executable acquisition facts.
  if(!r){continue;}
  try{
   const prerequisite=canonicalPrerequisite(r.prerequisites,index);
   const required=canonicalDependencies(r.dependencies,index).filter(d=>d.kind==='acquisition').map(d=>stable(d.identity));
   nodes.set(identityKey(entry),{prerequisite,required});
  }catch{/* Reference errors are reported with the proposing record. */}
 }
 const available=new Set(index.entries.map(identityKey).filter(key=>!nodes.has(key)));
 let progress=true;
 while(progress){
  progress=false;
  for(const [key,node] of nodes)if(!available.has(key)&&possible(node.prerequisite,available)&&node.required.every(r=>available.has(r))){available.add(key);progress=true;}
 }
 for(const r of records){
  const key=identityKey(r),node=nodes.get(key);
  if(!node)continue;
  if([...references(node.prerequisite),...node.required].includes(key))errors.set(r.id,['Direct self-prerequisite/acquisition dependency: '+r.id]);
  else if(!available.has(key))errors.set(r.id,['Acquisition is blocked by an impossible prerequisite cycle: '+r.id]);
 }
 return errors;
}
export function identityConflicts(record,index,{checkNames=true}={}){
 const errors=identityLabelErrors(record,index.entries),key=identityKey(record);
 const proposedNames=new Set([record.name,...record.identity?.names||[]].map(normalizedName));
 const names=index.entries.filter(e=>(e.category||e.definition?.category)===record.category&&e.id!==record.id&&[e.name||e.definition?.name,...e.identity?.names||[]].some(n=>proposedNames.has(normalizedName(n))));
 if(checkNames)for(const entry of index.entries){
  const source=entry.source||entry.definition?.source;
  if(entry.id!==record.id&&(entry.category||entry.definition?.category)===record.category&&source?.fileSha256===record.source?.fileSha256&&source?.sectionSha256===record.source?.sectionSha256)errors.push('Another identity claims the same source evidence: '+entry.id);
 }
 const own=index.entries.filter(e=>e.id!==record.id&&identityKey(e)===key);
 if(own.length)errors.push('Canonical identity already uses another stable ID: '+own[0].id);
 // Aliases cannot shadow any existing identity or another proposal.
 for(const alias of record.identity?.aliases||[])if(index.entries.some(e=>e.id!==record.id&&(e.id===alias||e.identity?.aliases?.includes(alias))))errors.push('Alias collides with an existing identity: '+alias);
 for(const other of checkNames?names:[]){
  const relationship=record.identity?.relationship,reverse=other.identity?.relationship;
  const differs=other.definition&&stable({mechanics:record.mechanics,prerequisites:canonicalPrerequisite(record.prerequisites,index)})!==stable({mechanics:other.definition.mechanics,prerequisites:canonicalPrerequisite(other.definition.prerequisites,index)});
  if(!(relationship&&index.resolve(relationship.target,record.category).key===identityKey(other)||reverse&&index.resolve(reverse.target,record.category).key===identityKey(record))||!differs)errors.push('Same-name definition requires explicit distinct/variant/revision review: '+other.id);
 }
 if(record.identity?.relationship&&index.resolve(record.identity.relationship.target,record.category).key===key)errors.push('A definition cannot be its own variant/supersession target');
 return errors;
}

export function referenceDefinition(entry){
 const definition=entry.definition;
 const mechanics=definition?{name:definition.name,category:definition.category,ruleSet:definition.ruleSet,mechanics:definition.mechanics,prerequisites:definition.prerequisites??null,exceptions:definition.exceptions||[],dependencies:definition.dependencies||[],relatedRules:definition.relatedRules||[],identity:definition.identity??null}:null;
 return {id:entry.id,name:entry.name,identity:identityOf(entry),source:entry.source??null,referenceHash:entry.referenceHash??null,definition:mechanics};
}

export function identityLabelErrors(record,entries){
 const errors=[];
 const labels=entry=>new Set([entry.id,entry.identity?.canonicalId,...entry.identity?.aliases||[]].filter(Boolean));
 const mine=labels(record);
 for(const other of entries){
  if(other.id===record.id)continue;
  if(identityKey(other)===identityKey(record))errors.push('Canonical identity is claimed by another record: '+other.id);
  const shared=[...labels(other)].filter(label=>mine.has(label));
  for(const label of shared){
   // Canonical labels may be shared by explicitly qualified types/versions.
   // Public IDs and aliases must never shadow another resolution label.
   if(label===record.id||label===other.id||record.identity?.aliases?.includes(label)||other.identity?.aliases?.includes(label))errors.push('Identity label collision: '+label+' with '+other.id);
  }
 }
 return errors;
}

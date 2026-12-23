// Cleric domains as a recorded character choice, and the class skills a
// chosen domain adds to the cleric class skill list (PHB pp. 31, 185-189).
//
// The character stores its domains in `clericDomains` (array of domain IDs,
// for example ['knowledge','travel']). A character without the field has no
// recorded domains and gets no domain class skills; nothing is inferred from
// free-text book options or notes.
//
// Timing: domains are chosen with the first cleric level (PHB p. 32), so every
// cleric level of the character already has them. The grant therefore applies
// to every level whose class is the PHB cleric and to no other class. Purchase
// cost and multiclass maximum follow from that in the existing skill rules.
import data from '../rules-data/cleric-domains.json' with {type:'json'};

export const clericDomainRules=data;
const VERIFICATION=['SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK','SOURCEBOOK_VERIFIED_PENDING_ERRATA','VERIFIED'];
const ID=/^[a-z][a-z0-9-]*$/;

function validSource(s){
 return !!s&&typeof s.bookId==='string'&&!!s.bookId&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&!!s.quote.trim();
}

export function validateClericDomainRules(value,skillIds=null){
 if(value?.schemaVersion!==1||value.kind!=='cleric-domains'||value.ruleSet!=='dnd-3.5'||!Array.isArray(value.domains))return ['Invalid cleric domain schema.'];
 const errors=[],ids=new Set(),domainIds=new Set(),known=id=>!skillIds||skillIds.has(id);
 if(value.classId!=='cleric'||value.classReferenceId!=='class-cleric')errors.push('Cleric domains must name the PHB cleric class.');
 if(value.selection?.count!==2||!Array.isArray(value.selection?.sources)||!value.selection.sources.length||!value.selection.sources.every(validSource))errors.push('Domain selection rule needs a count of 2 and a quoted source.');
 if(!Array.isArray(value.classSkillRule?.sources)||!value.classSkillRule.sources.length||!value.classSkillRule.sources.every(validSource))errors.push('Domain class-skill rule needs a quoted source.');
 if(!VERIFICATION.includes(value.verification?.status)||!['PENDING_OWNER_CHECK','CHECKED'].includes(value.verification?.errata))errors.push('Missing verification status.');
 if(!Array.isArray(value.limitations))errors.push('Missing limitations.');
 for(const [id,g] of Object.entries(value.skillGroups||{}))if(!Array.isArray(g?.skills)||!g.skills.length||g.skills.some(s=>typeof s!=='string'||!known(s)))errors.push('Skill group '+id+' lists an unknown skill.');
 for(const d of value.domains){
  const at='Domain '+(d?.id||'?')+': ';
  if(typeof d?.id!=='string'||!d.id||ids.has(d.id))errors.push(at+'missing or duplicate ID');ids.add(d?.id);
  if(typeof d?.domainId!=='string'||!ID.test(d.domainId)||domainIds.has(d.domainId))errors.push(at+'missing or duplicate domain ID');domainIds.add(d?.domainId);
  if(typeof d?.name!=='string'||!d.name)errors.push(at+'missing name');
  if(!Array.isArray(d?.referenceIds))errors.push(at+'missing reference IDs');
  if(d?.alignment!==undefined&&!['lawful','chaotic','good','evil'].includes(d.alignment))errors.push(at+'invalid alignment restriction');
  const c=d?.classSkills;
  if(Array.isArray(c)){if(c.some(s=>typeof s!=='string'||!known(s))||new Set(c).size!==c.length)errors.push(at+'invalid class skill');}
  else if(!c||typeof c!=='object'||!Object.hasOwn(value.skillGroups||{},c.group))errors.push(at+'invalid class skill group');
  if(!Array.isArray(d?.sources)||!d.sources.length||!d.sources.every(validSource))errors.push(at+'invalid source quote');
  // The quoted granted-power text must agree with the recorded grant.
  const mentions=(d?.sources||[]).some(s=>/class skills/i.test(s.quote||''));
  if(mentions!==(domainSkillIds(d,value).length>0))errors.push(at+'class skill grant does not match its quoted granted power');
 }
 return errors;
}

export function domainSkillIds(domain,rules=data){
 const c=domain?.classSkills;
 if(Array.isArray(c))return [...c];
 return [...(rules.skillGroups?.[c?.group]?.skills||[])];
}

export function domainRecord(id,rules=data){return rules.domains.find(d=>d.domainId===id)||null;}

export function recordedDomains(ch){return Array.isArray(ch?.clericDomains)?ch.clericDomains:[];}

// A grant applies only to the exact PHB cleric: same ID and same reference
// entry. A custom class or a differently sourced class that shares the ID
// gets no domain class skills.
export function domainGrantsApply(classId,classData,rules=data){
 return classId===rules.classId&&!!classData&&!classData.custom&&classData.id===rules.classId&&classData.referenceId===rules.classReferenceId;
}

// Every recorded, known domain that adds `skillId` to the cleric list, with
// the source used for the explanation. Unknown IDs never grant anything.
export function domainClassSkillGrants(ch,classId,classData,skillId,rules=data){
 if(!domainGrantsApply(classId,classData,rules))return [];
 const seen=new Set(),out=[];
 for(const id of recordedDomains(ch)){
  if(seen.has(id))continue;seen.add(id);
  const d=domainRecord(id,rules);
  if(d&&domainSkillIds(d,rules).includes(skillId))out.push({domainId:d.domainId,name:d.name+' domain',ruleId:d.id,classId,sourceRef:{bookId:d.sources[0].bookId,pdfPage:d.sources[0].pdfPage}});
 }
 return out;
}

const alignmentHas=(alignment,part)=>{
 const a=String(alignment||'').toLowerCase();
 return part==='lawful'||part==='chaotic'?a.startsWith(part):a.endsWith(part);
};

// Problems with the recorded choice. These are warnings for the player and
// DM; they never change stored data.
export function clericDomainIssues(ch,clericLevels,rules=data){
 const ids=recordedDomains(ch),issues=[],ref=rules.selection.sources[0];
 const add=(code,message)=>issues.push({code,message,sourceRef:{bookId:ref.bookId,pdfPage:ref.pdfPage}});
 if(ch?.clericDomains!==undefined&&!Array.isArray(ch.clericDomains)){add('domain-data','Cleric domain data is invalid; no domain class skills are applied.');return issues;}
 if(clericLevels>0&&ids.length<rules.selection.count)add('domain-count',`Cleric: ${ids.length?'choose your second domain':'choose your two domains'} (Edit character) so that domain class skills are applied.`);
 if(ids.length>rules.selection.count)add('domain-count',`Cleric: ${ids.length} domains are recorded; a cleric chooses ${rules.selection.count}. All recorded domains are applied until this is corrected or your DM confirms it.`);
 if(new Set(ids).size!==ids.length)add('domain-duplicate','Cleric: the same domain is recorded twice.');
 for(const id of new Set(ids)){
  const d=domainRecord(id,rules);
  if(!d){add('domain-unknown',`Cleric: domain "${id}" has no reviewed record; it grants no class skills here. Ask your DM.`);continue;}
  if(d.alignment&&!alignmentHas(ch.alignment,d.alignment))add('domain-alignment',`Cleric: the ${d.name} domain requires a ${d.alignment} alignment (current: ${ch.alignment}).`);
 }
 if(!clericLevels&&ids.length)add('domain-no-cleric','Cleric domains are recorded, but the character has no cleric levels; they grant nothing.');
 return issues;
}

export function clericDomainImportErrors(value){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>20||value.some(v=>typeof v!=='string'||!ID.test(v)||v.length>80))return ['Invalid cleric domain data.'];
 return [];
}

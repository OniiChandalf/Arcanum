// Version 22B · feat facts layer.
//
// One place that answers "which feats does this character have, and why".
// Facts come from two origins:
// - `selected`: the character's saved feat list, unchanged (IDs, names,
//   choices and bonus slots are never rewritten);
// - `class-grant`: unconditional bonus feats that a core class has at a
//   given class level (src/rules-data/class-feat-grants.json). Each grant is
//   quoted from the PHB extracted text and agrees with the Revised 3.5 SRD;
//   official errata remain to be checked by the owner.
// Conditional or choice-dependent grants (ranger combat style, War domain,
// Duelist Deflect Arrows) and non-core classes are deliberately absent. They
// must be added as reviewed data, never inferred from class prose.
import data from '../rules-data/class-feat-grants.json' with {type:'json'};

export const classFeatGrants=data;
const normalized=s=>String(s??'').trim().toLowerCase();

export function validateClassFeatGrants(value){
 const errors=[],ids=new Set(),pairs=new Set();
 if(value?.schemaVersion!==1||value.kind!=='class-feat-grants'||value.ruleSet!=='dnd-3.5'||!Array.isArray(value.grants))return ['Invalid class feat grant schema.'];
 for(const g of value.grants){
  const at='Grant '+(g?.id||'?')+': ';
  if(typeof g?.id!=='string'||ids.has(g.id))errors.push(at+'missing or duplicate ID');ids.add(g?.id);
  if(typeof g?.classId!=='string'||!g.classId||!Number.isInteger(g.level)||g.level<1||g.level>20)errors.push(at+'invalid class or level');
  if(typeof g?.feat?.name!=='string'||!g.feat.name||!Array.isArray(g.feat.ids)||!g.feat.ids.length||g.feat.ids[0]!==g.feat.id)errors.push(at+'invalid feat identity');
  const pair=g?.classId+'\0'+normalized(g?.feat?.name);if(pairs.has(pair))errors.push(at+'duplicate class/feat grant');pairs.add(pair);
  if(!Array.isArray(g?.sources)||!g.sources.length||g.sources.some(s=>!s?.bookId||!Number.isInteger(s.pdfPage)||!/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')||typeof s.quote!=='string'||!s.quote.trim()))errors.push(at+'invalid source quote');
  if(g?.verification?.errata!=='PENDING_OWNER_CHECK'&&g?.verification?.errata!=='CHECKED')errors.push(at+'missing errata status');
 }
 return errors;
}

// Grants are keyed by class ID and class level. `classLevels` is the same
// {classId: levels} map that src/rules.js derives from the saved levels.
export function grantedFeats(classLevels={},grants=data.grants){
 const out=[];
 for(const g of grants){
  if((classLevels[g.classId]||0)<g.level)continue;
  if(out.some(f=>normalized(f.name)===normalized(g.feat.name)))continue; // one fact per feat; first grant explains it
  out.push({id:g.feat.id,name:g.feat.name,choice:'',origin:'class-grant',grantId:g.id,classId:g.classId,level:g.level,ids:[...g.feat.ids],sources:g.sources.map(s=>({bookId:s.bookId,pdfPage:s.pdfPage}))});
 }
 return out;
}

export function featFacts(ch,classLevels){
 const selected=(ch?.feats||[]).filter(f=>f&&typeof f.name==='string').map(f=>({...f,origin:'selected'}));
 const granted=grantedFeats(classLevels);
 return {selected,granted,all:[...selected,...granted]};
}

export function hasGrantedFeat(classLevels,name){return grantedFeats(classLevels).some(f=>normalized(f.name)===normalized(name));}

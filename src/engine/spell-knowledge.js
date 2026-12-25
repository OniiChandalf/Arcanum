// Spell schools and levels of the spells a character knows or can cast, for
// prestige class entry requirements that count spells by school (archmage,
// DMG p. 178; loremaster, DMG p. 191). Pure: callers pass the recorded spells,
// the spellcasting facts and the loaded spell catalog.
//
// A spell's school counts as verified when it comes from the bundled Revised
// 3.5 SRD entry, or from a Player's Handbook entry whose school agrees with the
// SRD entry of the same spell (the two sources agree for every core spell; see
// src/rules-data/prestige-entry-facts.json, spellSchools). Schools of other
// books are extracted text that nobody has reviewed yet: such spells can only
// lead to a DM review, never to automatic credit.
export const SPELL_SCHOOLS=['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'];
const SRD_SOURCE='Revised 3.5 SRD';

// One key per spell across sources: the SRD drops the wizard names of the PHB
// ("Melf's acid arrow" is "acid arrow", "Mordenkainen's disjunction" is
// "mage's disjunction"), so those names are ignored. Only the PHB names are
// listed, so that other spells with a possessive keep their own key.
const PHB_WIZARD_NAMES=/^(?:bigby|drawmij|evard|leomund|mage|melf|mordenkainen|nystul|otiluke|otto|rary|tasha|tenser)'s /;
export const spellKey=name=>String(name??'').toLowerCase().replace(/[’‘`]/g,"'").replace(/\s+/g,' ').trim().replace(PHB_WIZARD_NAMES,'');

// "Conjuration (Creation) [Acid]" -> ['conjuration']; "Universal" -> [] (not a
// school, PHB p. 172); two schools ("Conjuration/Necromancy") -> both; anything
// else -> null (unknown).
export function parseSchools(text){
 const head=String(text??'').split(/[([]/)[0].replace(/\s*\/\s*/g,'/').trim().split(/\s+/)[0]||'';
 if(!head)return null;
 const parts=head.toLowerCase().split('/').filter(Boolean);
 if(parts.length===1&&parts[0]==='universal')return [];
 return parts.length&&parts.every(p=>SPELL_SCHOOLS.includes(p))?parts:null;
}

export const isSrdSpell=e=>!!e&&!e.custom&&e.kind==='spell'&&e.source===SRD_SOURCE&&/^spell-/.test(String(e.id));
const sameSchools=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every(x=>b.includes(x));

const indexes=new WeakMap();
export function spellIndex(catalog){
 if(indexes.has(catalog))return indexes.get(catalog);
 const byId=new Map(),srd=[],srdByKey=new Map();
 for(const e of catalog||[]){
  if(!e||e.kind!=='spell')continue;
  byId.set(e.id,e);
  if(isSrdSpell(e)){srd.push(e);srdByKey.set(spellKey(e.name),e);}
 }
 const index={byId,srd,srdByKey};
 if(catalog&&typeof catalog==='object')indexes.set(catalog,index);
 return index;
}

export function spellSchoolOf(entry,index){
 const schools=parseSchools(entry?.meta?.School);
 if(!entry||!schools)return {schools,verified:false};
 if(isSrdSpell(entry))return {schools,verified:true};
 const srd=entry.bookId==='player-s-handbook'&&!entry.custom?index.srdByKey.get(spellKey(entry.name)):null;
 return {schools,verified:!!srd&&sameSchools(parseSchools(srd.meta?.School),schools)};
}

// spells: the character's recorded spells ({id, classId, level}).
// casting: spellcasting facts ({classId, name, highestLevel}).
// wholeList: classes that may cast any spell of their class list (PHB pp. 32,
// 35); cantrips: classes whose spellbook holds every 0-level spell of the list
// unless prohibited (wizard, PHB p. 57; prohibited schools are not recorded,
// so these spells are 'unconfirmed'); domainClass/domains: the cleric and its
// recorded, known domains (domain spells, PHB p. 32); domainsComplete is false
// when fewer domains are recorded than the cleric has.
// Returns null when the catalog has no SRD spells (not loaded yet).
export function buildSpellKnowledge({spells=[],casting=[],catalog,wholeList=[],cantrips=[],domainClass=null,domains=[],domainsComplete=true}){
 const index=spellIndex(catalog);
 if(!index.srd.length)return null;
 const classes=new Map((casting||[]).filter(c=>c&&typeof c.classId==='string'&&Number.isInteger(c.highestLevel)).map(c=>[c.classId,c]));
 const out=[];
 for(const s of spells||[]){
  if(!s)continue;
  const e=index.byId.get(s.id),level=Number.isInteger(s.level)?s.level:null,c=classes.get(s.classId),school=spellSchoolOf(e,index);
  out.push({key:spellKey(e?.name||s.id),name:e?.name||String(s.id),classId:s.classId,level,schools:school.schools,verified:school.verified,via:'recorded',castable:!!c&&level!==null&&c.highestLevel>=level});
 }
 const fromList=(classId,listKey,via,max)=>{
  for(const e of index.srd){
   const level=e.meta?.levels?.[listKey];
   if(!Number.isInteger(level)||level>max)continue;
   const school=spellSchoolOf(e,index);
   out.push({key:spellKey(e.name),name:e.name,classId,level,schools:school.schools,verified:school.verified,via,castable:true});
  }
 };
 const listed=[];
 for(const id of wholeList){const c=classes.get(id);if(c&&c.highestLevel>=0){fromList(id,id,'class-list',c.highestLevel);listed.push({classId:id,name:c.name,highestLevel:c.highestLevel});}}
 for(const id of cantrips){const c=classes.get(id);if(c&&c.highestLevel>=0)fromList(id,id,'unconfirmed',0);}
 const domainsUnknown=[];
 const cleric=domainClass?classes.get(domainClass):null;
 if(cleric&&cleric.highestLevel>=1){
  for(const d of domains||[])fromList(domainClass,d,'domain',cleric.highestLevel);
  if(!domainsComplete)domainsUnknown.push(cleric.name);
 }
 return {spells:out,wholeList:listed,domainsUnknown};
}

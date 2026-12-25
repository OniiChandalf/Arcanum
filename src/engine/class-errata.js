// Official errata applied to supplement catalog classes (src/book-classes.json).
// The catalog keeps the extracted book text; each correction names the class
// and its reference entry and changes only that catalog class. Custom classes
// with the same ID are never touched.
import classErrata from '../rules-data/class-errata.json' with {type:'json'};
export {classErrata};

const OPS={
 addClassSkill:c=>typeof c.skill==='string'&&/^[a-z0-9-]+$/.test(c.skill),
 setSpellSlots:c=>Number.isInteger(c.level)&&c.level>=1&&c.level<=20&&Number.isInteger(c.spellLevel)&&c.spellLevel>=0&&c.spellLevel<=9&&Number.isInteger(c.value)&&c.value>=0,
 shiftSpellColumns:c=>Array.isArray(c.spellLevels)&&c.spellLevels.length&&c.spellLevels.every(l=>Number.isInteger(l)&&l>=0&&l<=9)&&Number.isInteger(c.levels)&&c.levels>=1,
};
export function validateClassErrata(data,catalog){
 const errors=[];
 if(data?.schemaVersion!==1||data?.kind!=='class-errata'||!Array.isArray(data.corrections))return ['Unsupported class errata file.'];
 const ids=new Set();
 for(const [i,c] of data.corrections.entries()){
  const at='Correction '+(c?.id||i)+': ';
  if(!c?.id||ids.has(c.id))errors.push(at+'missing or duplicate id');ids.add(c?.id);
  const cls=catalog?.[c?.classId];
  if(!cls)errors.push(at+'unknown catalog class');
  else if(cls.referenceId!==c.referenceId||cls.bookId!==c.bookId)errors.push(at+'reference entry or book does not match the catalog class');
  if(!Number.isInteger(c?.printedPage))errors.push(at+'missing page');
  // Either an official errata entry or, for an extraction fix, the book page.
  const e=c?.errata,b=c?.bookSource;
  if((e===undefined)===(b===undefined))errors.push(at+'needs exactly one of errata or bookSource');
  if(e!==undefined&&(![e.document,e.member,e.heading,e.quote].every(s=>typeof s==='string'&&s.trim())||!/^[a-f0-9]{64}$/.test(e.sha256||'')))errors.push(at+'incomplete errata source');
  if(b!==undefined&&(!Number.isInteger(b.pdfPage)||!/^[a-f0-9]{64}$/.test(b.extractedPageSha256||'')||typeof b.row!=='string'||!b.row.trim()||typeof b.note!=='string'||!b.note.trim()))errors.push(at+'incomplete book source');
  if(!OPS[c?.change?.op]?.(c.change))errors.push(at+'unsupported or invalid change');
  if(['shiftSpellColumns','setSpellSlots'].includes(c?.change?.op)&&cls&&!(cls.rows||[]).length)errors.push(at+'class has no spell table');
 }
 return errors;
}
function apply(cls,change){
 if(change.op==='addClassSkill'){
  const skills=[...new Set([...(cls.errataClassSkills||[]),change.skill])];
  return {...cls,errataClassSkills:skills};
 }
 if(change.op==='setSpellSlots'){
  const rows=cls.rows.map(r=>{if(r.level!==change.level)return r;const slots=[...(r.slots||[])];while(slots.length<=change.spellLevel)slots.push(null);slots[change.spellLevel]=change.value;return {...r,slots};});
  return {...cls,rows};
 }
 if(change.op==='shiftSpellColumns'){
  // Each listed spell level column moves down: the value of level L is the
  // book value of level L - shift; the first levels get no spells of it.
  const book=cls.rows.map(r=>r.slots||[]);
  const rows=cls.rows.map((r,i)=>{
   const slots=[...(r.slots||[])];
   for(const l of change.spellLevels){const from=book[i-change.levels]?.[l];while(slots.length<=l)slots.push(null);slots[l]=i-change.levels>=0&&from!==undefined?from:null;}
   return {...r,slots};
  });
  return {...cls,rows};
 }
 return cls;
}
// Returns a new catalog with the corrections applied, plus the applied list.
export function applyClassErrata(catalog,data=classErrata){
 if(validateClassErrata(data,catalog).length)return {classes:catalog,applied:[]};
 const classes={...catalog},applied=[];
 for(const c of data.corrections){classes[c.classId]={...apply(classes[c.classId],c.change),errata:[...(classes[c.classId].errata||[]),c.id]};applied.push(c.id);}
 return {classes,applied};
}

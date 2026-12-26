// Catalog ID stability (IMP-005, IMP-003).
//
// Saved characters refer to catalog content by ID: spells, feats, items, book
// options, skill tricks, powers, classes and races. Structured creature
// records (src/rules-data/creatures/) are recorded too, before any consumer
// (combat tracker, companions) stores creature references (CRE-007, A6). A regenerated catalog that
// loses or re-types an ID silently breaks those references (a lost spell ID
// drops its school, a lost class ID becomes an unknown class). This module
// compares the current catalogs with a reviewed, recorded list of IDs.
//
// Rules:
// - Every recorded ID must still exist with the same kind and book, unless a
//   reviewed `retired` record names it (with a reason and the review date).
// - New IDs must be recorded before a build passes, so the list stays complete.
// - An ID may appear only once within a catalog and only once across the
//   catalogs that share the compendium lookup (book options and SRD).
// - Duplicates that the book builder collapsed (`collapsedDuplicates` in
//   src/book-manifest.json) must be acknowledged by a reviewed record.

export const CATALOGS=[
 {file:'public/book-options.json',shape:'list'},
 {file:'public/compendium.json',shape:'list'},
 {file:'src/book-classes.json',shape:'classes'},
 {file:'src/srd-classes.json',shape:'classes'},
 {file:'src/psionic-classes.json',shape:'classes'},
 {file:'src/book-races.json',shape:'races'},
 {file:'src/rules-data/creatures/monster-manual.json',shape:'creatures'},
 {file:'src/rules-data/creatures/monster-manual-iii.json',shape:'creatures'}
];
// Catalogs whose entries are looked up together by ID in the app.
export const SHARED_LOOKUP=[['public/book-options.json','public/compendium.json']];

const text=v=>typeof v==='string'?v:'';
const groupKey=(kind,bookId)=>`${kind}|${bookId}`;

// Rows {id, kind, bookId} for one catalog, plus problems found while reading.
export function catalogRows(shape,data){
 const rows=[],problems=[];
 if(shape==='list'||shape==='races'){
  if(!Array.isArray(data))return {rows,problems:['Catalog is not a list.']};
  data.forEach((e,i)=>{
   if(!e||typeof e.id!=='string'||!e.id){problems.push(`Entry ${i} has no ID.`);return;}
   rows.push({id:e.id,kind:shape==='races'?'race':text(e.kind),bookId:text(e.bookId)});
  });
 }else if(shape==='classes'){
  if(!data||typeof data!=='object'||Array.isArray(data))return {rows,problems:['Class catalog is not an object.']};
  for(const [id,c] of Object.entries(data)){
   if(c&&typeof c.id==='string'&&c.id!==id)problems.push(`Class key ${id} holds a record with ID ${c.id}.`);
   rows.push({id,kind:'class',bookId:text(c?.bookId)});
  }
 }else if(shape==='creatures'){
  if(data?.kind!=='creature-data'||!Array.isArray(data.creatures))return {rows,problems:['Creature file is not creature data.']};
  data.creatures.forEach((c,i)=>{
   if(!c||typeof c.id!=='string'||!c.id){problems.push(`Creature ${i} has no ID.`);return;}
   rows.push({id:c.id,kind:'creature',bookId:text(data.bookId)});
  });
 }else problems.push('Unknown catalog shape: '+shape);
 return {rows,problems};
}

// Recorded form: {"kind|bookId": [sorted IDs]} with sorted group keys.
export function recordRows(rows){
 const groups={};
 for(const r of rows)(groups[groupKey(r.kind,r.bookId)]??=[]).push(r.id);
 return Object.fromEntries(Object.keys(groups).sort().map(k=>[k,[...new Set(groups[k])].sort()]));
}

function recordedIndex(recorded){
 const index=new Map(),problems=[];
 for(const [key,ids] of Object.entries(recorded||{})){
  const cut=key.indexOf('|');
  if(cut<0||!Array.isArray(ids)){problems.push('Malformed recorded group: '+key);continue;}
  const kind=key.slice(0,cut),bookId=key.slice(cut+1);
  for(const id of ids){if(index.has(id))problems.push('ID recorded twice: '+id);index.set(id,{kind,bookId});}
 }
 return {index,problems};
}

const validRetired=r=>r&&typeof r.catalog==='string'&&typeof r.id==='string'&&typeof r.reason==='string'&&r.reason.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedOn||'')&&(r.replacement===null||typeof r.replacement==='string');
const validAck=r=>r&&typeof r.bookId==='string'&&typeof r.id==='string'&&typeof r.reason==='string'&&r.reason.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedOn||'');

// Compares current catalogs ({file: data}) and the manifest with the record.
// Returns {errors, added, removed, changed, collisions}.
export function checkCatalogIds(current,record,manifest=[]){
 const errors=[],added={},removed=[],changed=[],collisions=[];
 if(!record||record.schemaVersion!==1||!record.catalogs||typeof record.catalogs!=='object')return {errors:['Catalog ID record is missing or has an unknown schema.'],added,removed,changed,collisions};
 const retired=Array.isArray(record.retired)?record.retired:[],acks=Array.isArray(record.acknowledgedCollisions)?record.acknowledgedCollisions:[];
 retired.forEach((r,i)=>{if(!validRetired(r))errors.push(`Retired record ${i} needs catalog, id, reason, reviewedOn (YYYY-MM-DD) and replacement (ID or null).`);});
 acks.forEach((r,i)=>{if(!validAck(r))errors.push(`Acknowledged collision ${i} needs bookId, id, reason and reviewedOn (YYYY-MM-DD).`);});
 const retiredSet=new Set(retired.filter(validRetired).map(r=>r.catalog+'\u0000'+r.id));
 const seen={};
 for(const {file,shape} of CATALOGS){
  if(!Object.hasOwn(current,file)){errors.push('Catalog not loaded: '+file);continue;}
  const {rows,problems}=catalogRows(shape,current[file]);
  errors.push(...problems.map(p=>file+': '+p));
  const now=new Map();
  for(const r of rows){if(now.has(r.id))errors.push(`${file}: duplicate ID ${r.id}`);else now.set(r.id,r);}
  seen[file]=now;
  if(!Object.hasOwn(record.catalogs,file))errors.push('No recorded IDs for '+file+'; record them after review.');
  const {index,problems:recordProblems}=recordedIndex(record.catalogs[file]);
  errors.push(...recordProblems.map(p=>file+': '+p));
  for(const [id,was] of index){
   const is=now.get(id),isRetired=retiredSet.has(file+'\u0000'+id);
   if(!is){if(!isRetired)removed.push({file,id,was});continue;}
   if(is.kind!==was.kind||is.bookId!==was.bookId)changed.push({file,id,was,is});
  }
  const fresh=[...now.values()].filter(r=>!index.has(r.id));
  if(fresh.length)added[file]=fresh;
 }
 for(const group of SHARED_LOOKUP){
  const owner=new Map();
  for(const file of group)for(const id of (seen[file]?.keys()||[])){if(owner.has(id))errors.push(`ID ${id} appears in both ${owner.get(id)} and ${file}; the app would resolve only one.`);else owner.set(id,file);}
 }
 for(const r of removed)errors.push(`${r.file}: recorded ID ${r.id} (${r.was.kind}, ${r.was.bookId||'no book'}) is missing. Saved characters may refer to it; restore it or add a reviewed retired record.`);
 for(const r of changed)errors.push(`${r.file}: ID ${r.id} changed from ${r.was.kind}/${r.was.bookId||'no book'} to ${r.is.kind}/${r.is.bookId||'no book'}. An ID must keep its kind and book.`);
 const addedCount=Object.values(added).reduce((n,a)=>n+a.length,0);
 if(addedCount)errors.push(`${addedCount} new catalog ID${addedCount===1?' is':'s are'} not recorded yet (${Object.entries(added).map(([f,a])=>f+': '+a.length).join(', ')}). Review them, then run: node scripts/check-catalog-ids.mjs --record`);
 const ackSet=new Set(acks.filter(validAck).map(r=>r.bookId+'\u0000'+r.id));
 for(const book of Array.isArray(manifest)?manifest:[]){
  for(const c of Array.isArray(book?.collapsedDuplicates)?book.collapsedDuplicates:[]){
   collisions.push({bookId:book.id,...c});
   const n=(c.dropped||[]).length;
   if(!ackSet.has(book.id+'\u0000'+c.id))errors.push(`${book.id}: ${n} entr${n===1?'y':'ies'} with ID ${c.id} ${n===1?'was':'were'} dropped when the book was built (kept: ${c.kept?.name||'?'}, PDF p. ${c.kept?.pdfPage??'?'}). Give them distinct IDs or acknowledge the collision in the catalog ID record.`);
  }
 }
 return {errors,added,removed,changed,collisions};
}

// New record from the current catalogs. Refuses to drop recorded IDs that are
// neither present nor retired, so recording can only add IDs.
export function updatedRecord(current,record){
 const base=record&&record.schemaVersion===1?record:{schemaVersion:1,catalogs:{},retired:[],acknowledgedCollisions:[]};
 const result=checkCatalogIds(current,{...base,catalogs:base.catalogs||{}},[]);
 if(result.removed.length||result.changed.length)return {error:'Recording refused: '+(result.removed.length+result.changed.length)+' recorded IDs are missing or changed. Add reviewed retired records first.',result};
 const catalogs={};
 for(const {file,shape} of CATALOGS)catalogs[file]=recordRows(catalogRows(shape,current[file]).rows);
 return {record:{schemaVersion:1,note:base.note||'Reviewed catalog IDs that saved characters may refer to. Maintained by scripts/check-catalog-ids.mjs; see ARCANUM_RULES_ISSUES.md IMP-005.',catalogs,retired:base.retired||[],acknowledgedCollisions:base.acknowledgedCollisions||[]},result};
}

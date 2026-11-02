import {createHash} from 'node:crypto';
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
export const text=value=>typeof value==='string'&&!!value.trim();
export const stable=value=>JSON.stringify(value,(_,v)=>object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const digest=value=>sha256(stable(value));
export const filesOf=source=>[...(Array.isArray(source?.documents)?source.documents:[]),...(Array.isArray(source?.pdfs)?source.pdfs:[])];
export function validateSource(source){
 const errors=[];
 if(!object(source))return ['Source must be an object'];
 for(const field of ['id','title','system','edition','editionVerification','sourceKind'])if(!text(source[field]))errors.push('Missing source '+field);
 if(!['3.0','3.5','5e','5.5','Pathfinder-1','Pathfinder-2','index','unknown'].includes(source.edition))errors.push('Unknown source edition');
 if(!['DECLARED','VERIFIED','UNRESOLVED'].includes(source.editionStatus))errors.push('Missing edition verification status');
 if(source.printing!==null&&!text(source.printing))errors.push('Printing must be known text or null');
 if(!Array.isArray(source.chapters)||source.chapters.some(c=>!object(c)||!text(c.title)))errors.push('Invalid chapter references');
 if(!Array.isArray(source.pageRanges)||source.pageRanges.some(p=>!object(p)||!text(p.fileId)||!Number.isInteger(p.first)||p.first<1||!Number.isInteger(p.last)||p.last<p.first))errors.push('Invalid page ranges');
 if(!object(source.processing))errors.push('Missing processing status');
 if(!Array.isArray(source.errata))errors.push('Missing errata inventory');
 if(!object(source.licensing)||!['OGL-1.0a','proprietary','unknown'].includes(source.licensing.status)||!['hold','reviewed-open-content'].includes(source.licensing.publication)||!text(source.licensing.note))errors.push('Missing licensing/publication status');
 if(source.licensing?.publication==='reviewed-open-content'&&(!text(source.licensing.legalFile)||!isHash(source.licensing.legalSha256)||!text(source.licensing.legalURL)))errors.push('Open-content publication needs license evidence and fingerprint');
 if(source.documents!==undefined&&!Array.isArray(source.documents)||source.pdfs!==undefined&&!Array.isArray(source.pdfs))errors.push('Source document lists must be arrays');
 const files=filesOf(source),ids=new Set();
 if(!Array.isArray(files)||!files.length)return [...errors,'Missing source files'];
 for(const f of files){
  if(f?.bookId&&f.bookId!==source.id)errors.push('Contradictory document source association');
  if(f?.edition&&f.edition!==source.edition)errors.push('Contradictory document edition');
  if(f?.version!==undefined&&!text(f.version))errors.push('Document version must be explicit text');
  if(f?.format!==undefined&&!['pdf','html','page-json'].includes(f.format))errors.push('Unsupported source document format');
  if(f?.supersedes&&(!text(f.version)||f.supersedes===f.id))errors.push('Document replacement needs a distinct identity and explicit version');
  if(!object(f)||!text(f.id)||!isHash(f.sha256))errors.push('Invalid source file ID/hash');else if(ids.has(f.id))errors.push('Duplicate source file ID');ids.add(f?.id);}
 return errors;
}
function cycleErrors(edges,label){
 const errors=[];
 for(const id of edges.keys()){
  const seen=new Set();let current=id;
  while(edges.has(current)){
   if(seen.has(current)){errors.push(label+' cycle: '+id);break;}
   seen.add(current);current=edges.get(current);
  }
 }
 return errors;
}
export function validateRegistry(registry){
 if(!object(registry)||registry.schemaVersion!==1||!Array.isArray(registry.sources))return ['Invalid source registry'];
 const ids=new Set(),fileIds=new Set(),errors=[];
 for(const s of registry.sources){if(ids.has(s?.id))errors.push('Duplicate source ID: '+s?.id);ids.add(s?.id);errors.push(...validateSource(s).map(e=>s?.id+': '+e));for(const f of filesOf(s)||[]){if(fileIds.has(f?.id))errors.push('Duplicate registry file ID: '+f?.id);fileIds.add(f?.id);}}
 const allFiles=registry.sources.flatMap(filesOf);
 for(const s of registry.sources){
  if(!object(s))continue;
  if(s.supersedes&&(!registry.sources.some(old=>old?.id===s.supersedes)||s.supersedes===s.id||!text(s.printing)))errors.push('Source supersession needs a known earlier source and explicit printing');
  for(const f of filesOf(s)){
   if(!object(f))continue;
   if(f.supersedes&&!allFiles.some(old=>old?.id===f.supersedes&&old.id!==f.id))errors.push('Unknown superseded document: '+f.supersedes);
   if(f.derivedFrom&&(!filesOf(s).some(old=>old?.id===f.derivedFrom.fileId&&old.id!==f.id&&old.sha256===f.derivedFrom.sha256)||!text(f.derivedFrom.method)))errors.push('Invalid derived-document lineage: '+f.id);
   if(f.derivedFrom?.toolVersion!==undefined&&!text(f.derivedFrom.toolVersion))errors.push('Invalid extraction tool version: '+f.id);
  }
 }
 const sourceEdges=new Map(registry.sources.filter(s=>s?.supersedes).map(s=>[s.id,s.supersedes]));
 errors.push(...cycleErrors(sourceEdges,'Source supersession'));
 const edges=new Map(allFiles.filter(f=>f?.supersedes).map(f=>[f.id,f.supersedes]));
 errors.push(...cycleErrors(edges,'Document supersession'));
 const lineage=new Map(allFiles.filter(f=>f?.derivedFrom).map(f=>[f.id,f.derivedFrom.fileId]));
 errors.push(...cycleErrors(lineage,'Extraction lineage'));
 return errors;
}
export function registerSource(registry,source){
 const errors=validateRegistry({...registry,sources:[...registry.sources.filter(s=>s.id!==source?.id),source]});if(errors.length)return {ok:false,errors,registry};
 const old=registry.sources.find(s=>s.id===source.id);
 if(old)return stable(old)===stable(source)?{ok:true,action:'NOOP',registry}:{ok:false,errors:['Source conflict; explicit version review required'],registry};
 return {ok:true,action:'ADD',registry:{...registry,sources:[...registry.sources,structuredClone(source)]}};
}

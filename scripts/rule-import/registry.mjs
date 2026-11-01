import {createHash} from 'node:crypto';
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
export const text=value=>typeof value==='string'&&!!value.trim();
export const stable=value=>JSON.stringify(value,(_,v)=>object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const digest=value=>sha256(stable(value));
export const filesOf=source=>source?.documents??source?.pdfs??[];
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
 const files=filesOf(source),ids=new Set();
 if(!Array.isArray(files)||!files.length)return [...errors,'Missing source files'];
 for(const f of files){if(!object(f)||!text(f.id)||!isHash(f.sha256))errors.push('Invalid source file ID/hash');else if(ids.has(f.id))errors.push('Duplicate source file ID');ids.add(f?.id);}
 return errors;
}
export function validateRegistry(registry){
 if(!object(registry)||registry.schemaVersion!==1||!Array.isArray(registry.sources))return ['Invalid source registry'];
 const ids=new Set(),fileIds=new Set(),errors=[];
 for(const s of registry.sources){if(ids.has(s?.id))errors.push('Duplicate source ID: '+s?.id);ids.add(s?.id);errors.push(...validateSource(s).map(e=>s?.id+': '+e));for(const f of filesOf(s)||[]){if(fileIds.has(f?.id))errors.push('Duplicate registry file ID: '+f?.id);fileIds.add(f?.id);}}
 return errors;
}
export function registerSource(registry,source){
 const errors=validateSource(source);if(errors.length)return {ok:false,errors,registry};
 const old=registry.sources.find(s=>s.id===source.id);
 if(old)return stable(old)===stable(source)?{ok:true,action:'NOOP',registry}:{ok:false,errors:['Source conflict; explicit version review required'],registry};
 return {ok:true,action:'ADD',registry:{...registry,sources:[...registry.sources,structuredClone(source)]}};
}

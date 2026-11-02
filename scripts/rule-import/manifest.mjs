import path from 'node:path';
import {object,text,digest,sha256,filesOf} from './registry.mjs';
const only=(v,keys)=>object(v)&&Object.keys(v).every(k=>keys.includes(k));
const relative=v=>text(v)&&!v.includes('\0')&&!path.isAbsolute(v)&&!v.split(/[\\/]/).includes('..');
export function manifestInput(raw,file){
 if(!only(raw,['schemaVersion','documents','records','reviews'])||(Object.hasOwn(raw,'schemaVersion')&&raw.schemaVersion!==1))throw Error('Unsupported import manifest schema/version');
 if(!relative(file)||!relative(raw.records)||(raw.reviews!==undefined&&!relative(raw.reviews))||!Array.isArray(raw.documents)||!raw.documents.length)throw Error('Invalid manifest paths or documents');
 const ids=new Set();
 for(const d of raw.documents){
  if(!only(d,['fileId','path','format','processing'])||!text(d.fileId)||ids.has(d.fileId)||!relative(d.path)||!['html','page-json','pdf'].includes(d.format))throw Error('Invalid or duplicate manifest document');
  ids.add(d.fileId);
  if(d.processing!==undefined&&(!only(d.processing,['tool','version'])||!text(d.processing.tool)||!text(d.processing.version)))throw Error('Extraction processing needs tool and version');
 }
 return {schemaVersion:1,kind:'file',path:file,inputFormat:Object.hasOwn(raw,'schemaVersion')?'v1':'legacy-unversioned',definition:{...structuredClone(raw),schemaVersion:1}};
}
export function manifestEvidence({manifest,records,reviews,registry,documents}){
 const input=manifest??{schemaVersion:1,kind:'structured-input'};
 if(input.kind==='file'){
  const raw=structuredClone(input.definition);
  if(input.inputFormat==='legacy-unversioned')delete raw.schemaVersion;
  if(digest(manifestInput(raw,input.path))!==digest(input))throw Error('Invalid manifest declaration');
 }else if(digest(input)!==digest({schemaVersion:1,kind:'structured-input'}))throw Error('Unsupported manifest evidence input');
 return {schemaVersion:1,input:structuredClone(input),registryHash:digest(registry),recordsHash:digest(records),reviewsHash:digest(reviews),documents:Object.entries(documents).map(([fileId,d])=>({fileId,format:d.format,sha256:sha256(d.bytes)})).sort((a,b)=>a.fileId.localeCompare(b.fileId))};
}
export function manifestDocumentErrors(manifest,documents,registry){
 if(manifest.input.kind!=='file')return [];
 const declared=manifest.input.definition.documents;
 const errors=digest(declared.map(d=>d.fileId).sort())!==digest(Object.keys(documents).sort())||declared.some(d=>documents[d.fileId]?.format!==d.format)?['Manifest document bindings differ from supplied evidence']:[];
 for(const d of declared){
  const file=registry.sources.flatMap(filesOf).find(f=>f.id===d.fileId);
  if(d.processing&&file?.derivedFrom?.toolVersion&&d.processing.version!==file.derivedFrom.toolVersion)errors.push('Contradictory extraction processing version: '+d.fileId);
 }
 return errors;
}

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {durableJSON,withImportLock,assertTransactionMatches} from './transaction.mjs';
import {digest,validateRegistry,sha256,filesOf} from './registry.mjs';
import {manifestInput} from './manifest.mjs';
import {inventoryWithCatalog,productionProjection,sameProjection} from './catalog.mjs';
export const root=fileURLToPath(new URL('../../',import.meta.url));
export const readJSON=file=>JSON.parse(fs.readFileSync(localPath(file),'utf8'));
export function localPath(file){
 if(typeof file!=='string'||!file||path.isAbsolute(file))throw Error('Use a project-relative path');
 const resolved=path.resolve(root,file);
 if(!resolved.startsWith(root))throw Error('Use a project-relative path');
 let parent=root;
 for(const segment of path.relative(root,resolved).split(path.sep)){
  parent=path.join(parent,segment);
  if(fs.lstatSync(parent,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Import paths must not traverse symbolic links');
 }
 return resolved;
}
export function stagingPath(file){const dest=localPath(file);if(!dest.startsWith(path.resolve(root,'rule-import/staging')+path.sep))throw Error('Review artifacts must stay inside rule-import/staging');return file;}
export function writeJSON(file,value){
 durableJSON(localPath(file),value);
}
export function existingInventory(){
 const compendium=readJSON('public/compendium.json'),initiative=readJSON('src/rules-data/initiative.json');
 const stats={'Fortitude':'fort','Reflex':'ref','Will':'will'};
 const inventory=[...compendium,...readJSON('public/book-options.json')].map(e=>{
  // Comparison adapter for existing simple benefits, not a new runtime calculator.
  const benefit=e.meta?.Benefit||'',save=benefit.match(/^You get a \+([0-9]+) bonus on all (Fortitude|Reflex|Will) saving throws\.$/),init=benefit.match(/^You get a \+([0-9]+) bonus on initiative checks\.$/);
  let definition=null;
  if(e.kind==='feat'&&e.source==='Revised 3.5 SRD'&&!e.meta?.Prerequisite&&!e.meta?.Prerequisites&&(save||init)){
   const stat=save?stats[save[2]]:'initiative',value=Number((save||init)[1]);
   if(init&&(initiative.feat.id!==e.id||initiative.feat.value!==value))throw Error('Existing initiative data changed; update comparison adapter after review');
   definition={name:e.name,category:'feat',ruleSet:'dnd-3.5',mechanics:{featType:e.meta.Type,fighterBonus:e.meta.FighterBonus,benefits:[{kind:'modifier',operation:'add',stat,value,type:'untyped',sourceId:init?initiative.feat.sourceId:'feat:'+e.name}]},prerequisites:null,exceptions:[]};
  }
  return {id:e.id,name:e.name,category:e.kind,edition:e.edition||(e.source==='Revised 3.5 SRD'?'3.5':'unknown'),ruleSet:e.edition==='3.0'?'dnd-3.0':'dnd-3.5',referenceHash:digest(e),definition};
 });
 const known=new Set(inventory.map(e=>e.id));
 for(const file of fs.readdirSync(path.join(root,'src/rules-data')).filter(f=>f.endsWith('.json'))){
  const data=readJSON('src/rules-data/'+file);
  for(const r of Array.isArray(data)?data:[data])if(r.id&&!known.has(r.id)){inventory.push({id:r.id,name:r.name||r.id,category:r.kind||'engine-catalog',referenceHash:digest(r),definition:null});known.add(r.id);}
 }
 return inventory;
}
export function loadInputs(manifestPath,{bindManifest=false}={}){
 const manifest=readJSON(manifestPath),input=manifestInput(manifest,manifestPath),registry=readJSON('src/rules-data/sourcebook-registry.json');
 const documents=Object.fromEntries(manifest.documents.map(f=>[f.fileId,{format:f.format,bytes:fs.readFileSync(localPath(f.path))}]));
 const catalog=readJSON('rule-import/catalog.json');
 // Direct callers may construct a new in-memory proposal from these records;
 // only the file-ingestion CLI retains claims about these exact input paths.
 return {...(bindManifest?{manifest:input}:{}),records:readJSON(manifest.records),reviews:manifest.reviews?readJSON(manifest.reviews):[],registry,documents,inventory:inventoryWithCatalog(existingInventory(),catalog)};
}
export function verifyManifestSourcePaths(batch){
 const proof=batch.evidence.manifest;
 if(proof?.input.kind!=='file')return;
 for(const file of proof.input.definition.documents){
  const binding=proof.documents.find(d=>d.fileId===file.fileId);
  if(!binding||binding.format!==file.format||sha256(fs.readFileSync(localPath(file.path)))!==binding.sha256)throw Error('Retained manifest source bytes missing or changed: '+file.fileId);
 }
}
export function validatePendingInputs(batch){
 const proof=batch.evidence?.manifest,input=proof?.input;
 if(batch.schemaVersion!==3||input?.kind!=='file')throw Error('CLI approval/import needs a manifest-bound file stage; restage and review');
 if(digest(manifestInput(readJSON(input.path),input.path))!==digest(input))throw Error('Manifest changed since staging; restage and review');
 if(digest(readJSON(input.definition.records))!==proof.recordsHash||digest(input.definition.reviews?readJSON(input.definition.reviews):[])!==proof.reviewsHash)throw Error('Manifest record/review inputs changed since staging');
 verifyManifestSourcePaths(batch);
}
export function projectCatalog(catalog,registry,existing){
 const errors=validateRegistry(registry);if(errors.length)throw Error(errors.join('; '));
 for(const source of registry.sources)for(const file of filesOf(source))if(file.path&&sha256(fs.readFileSync(localPath(file.path)))!==file.sha256)throw Error('Registered file hash changed: '+file.id);
 for(const source of registry.sources)if(source.licensing.legalFile&&sha256(fs.readFileSync(localPath(source.licensing.legalFile)))!==source.licensing.legalSha256)throw Error('Source license fingerprint changed: '+source.id);
 const checked=new Set();
 return productionProjection(catalog,registry,existing,{verifySourceFiles:(_record,batch)=>{if(!checked.has(batch.batchHash)){verifyManifestSourcePaths(batch);checked.add(batch.batchHash);}}});
}
export function validateImportCatalog(options={}){return withImportLock(()=>validateUnlockedCatalog(options));}
function validateUnlockedCatalog({historicalReferences=false}){
 const catalog=readJSON('rule-import/catalog.json'),registry=readJSON('src/rules-data/sourcebook-registry.json'),actual=readJSON('src/rules-data/imported-rules.json');
 assertTransactionMatches(catalog,actual);
 if(!sameProjection(projectCatalog(catalog,registry,historicalReferences?undefined:existingInventory()),actual))throw Error('Approved catalog projection mismatch; regenerate through import CLI');
 return {revision:catalog.revision,rules:catalog.rules.length,hash:digest(actual)};
}

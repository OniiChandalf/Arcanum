// Build gate: catalog IDs that saved characters may refer to stay stable
// (IMP-005) and collapsed duplicates are never dropped silently (IMP-003).
//
//   node scripts/check-catalog-ids.mjs           check (part of npm run build)
//   node scripts/check-catalog-ids.mjs --record  add reviewed new IDs to the record
//
// Recording only adds IDs. A removed or re-typed ID needs a reviewed entry in
// `retired` of scripts/build/catalog-ids.json; a collapsed duplicate reported
// in src/book-manifest.json needs an entry in `acknowledgedCollisions`.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {CATALOGS,checkCatalogIds,updatedRecord} from './build/catalog-ids.mjs';

const root=new URL('../',import.meta.url);
const recordUrl=new URL('scripts/build/catalog-ids.json',root);
const readJson=async url=>JSON.parse(await readFile(url,'utf8'));

const current={};
for(const {file} of CATALOGS)current[file]=await readJson(new URL(file,root));
const manifest=await readJson(new URL('src/book-manifest.json',root));
let record=null;
try{record=await readJson(recordUrl);}catch(e){if(e.code!=='ENOENT')throw e;}

if(process.argv.includes('--record')){
 const {record:next,error,result}=updatedRecord(current,record);
 if(error){console.error(error);for(const e of result.errors)console.error(e);process.exit(1);}
 const added=Object.values(result.added).reduce((n,a)=>n+a.length,0);
 const temporary=new URL('scripts/build/catalog-ids.json.tmp',root);
 await writeFile(temporary,JSON.stringify(next,null,1)+'\n');
 await rename(temporary,recordUrl);
 console.log(`Recorded catalog IDs: ${added} added, ${Object.values(next.catalogs).reduce((n,g)=>n+Object.values(g).reduce((m,ids)=>m+ids.length,0),0)} in total.`);
}else{
 const {errors,collisions}=checkCatalogIds(current,record,manifest);
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
 else console.log(`Catalog IDs stable: ${Object.values(record.catalogs).reduce((n,g)=>n+Object.values(g).reduce((m,ids)=>m+ids.length,0),0)} recorded IDs present${collisions.length?`, ${collisions.length} acknowledged collapsed duplicates`:''}.`);
}

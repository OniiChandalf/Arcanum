import {readFile,readdir,mkdir,rm,writeFile,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';

const output=path.resolve('dist'),embedded={},assets={};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8'};
async function collect(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory())await collect(file);
  else{
   const name='/'+path.relative(output,file).split(path.sep).join('/'),bytes=await readFile(file),contentType=types[path.extname(file)];
   if(!contentType)throw Error('Unexpected build file: '+name);
   if(name.startsWith('/assets/')||name==='/index.html')embedded[name]={text:bytes.toString('utf8'),contentType};
   else assets[name]={size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),contentType};
  }
 }
}
await collect(output);embedded['/']=embedded['/index.html'];
// Save reproducible reference bytes locally for the authorized private import.
await mkdir('.qa/reference-upload',{recursive:true});
for(const name of Object.keys(assets)){const dest=path.join('.qa/reference-upload',name.slice(1));await mkdir(path.dirname(dest),{recursive:true});await copyFile(path.join(output,name.slice(1)),dest);}
await writeFile('.qa/reference-upload/manifest.json',JSON.stringify(assets));
await rm(output,{recursive:true,force:true});
await mkdir(path.join(output,'server'),{recursive:true});
await mkdir(path.join(output,'.openai'),{recursive:true});
await copyFile('.openai/hosting.json',path.join(output,'.openai/hosting.json'));
await build({entryPoints:['worker/index.js'],outfile:path.join(output,'server/index.js'),bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,define:{__DATA_ASSETS__:JSON.stringify(assets),__EMBEDDED_ASSETS__:JSON.stringify(embedded)}});
console.log(`Worker built with ${Object.keys(assets).length} reference files and ${Object.keys(embedded).length} embedded frontend resources.`);

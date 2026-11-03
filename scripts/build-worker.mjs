import {mkdir,rm,writeFile,rename,mkdtemp,realpath} from 'node:fs/promises';
import path from 'node:path';
import {build as bundleWorker} from 'esbuild';
import {build as compileFrontend} from 'vite';
import {requiredFile,referenceInputs,frontendInputs,requireFrontendReferences,verifyBuildOutput} from './build/inputs.mjs';

const root = process.cwd();
const references = await referenceInputs(root);
await requireFrontendReferences(root, references.assets);
await requiredFile(root, 'index.html');
await requiredFile(root, 'worker/index.js');
const hosting = await requiredFile(root, '.openai/hosting.json');
JSON.parse(hosting.toString('utf8'));
// Production inputs are the reviewed module graph and pinned references.
// Compiler output is consumed directly; no generated directory is discovered.
const dependencyRoot = await realpath(path.join(root, 'node_modules'));
const frontend = await compileFrontend({
 configFile:false, root, publicDir:false, envDir:false, envPrefix:[],
 plugins:[{name:'arcanum-build-input-boundary',enforce:'pre',async load(id) {
  if (!path.isAbsolute(id)) return;
  const file = id.split('?')[0], actual = await realpath(file);
  if (actual === path.join(root,'index.html') || actual.startsWith(path.join(root,'src') + path.sep) ||
      actual.startsWith(dependencyRoot + path.sep)) return;
  throw Error('Unauthorized frontend module input: ' + path.relative(root,file));
 }}],
 build:{write:false, sourcemap:false}
});
if (Array.isArray(frontend)) throw Error('Multiple frontend builds require explicit packaging policy');
const embedded = frontendInputs(frontend.output);
const worker = await bundleWorker({
 entryPoints:['worker/index.js'],write:false,bundle:true,format:'esm',platform:'browser',
 target:'es2022',minify:true,
 plugins:[{name:'arcanum-worker-input-boundary',setup(builder) {
  builder.onLoad({filter:/.*/},async ({path:file}) => {
   const actual = await realpath(file);
   const workerSource = actual.startsWith(path.join(root,'worker') + path.sep) && actual.endsWith('.js');
   if (workerSource || actual === path.join(root,'src/book-pdfs.json') || actual.startsWith(dependencyRoot + path.sep)) return;
   throw Error('Unauthorized Worker module input: ' + path.relative(root,file));
  });
 }}],
 define:{
  __DATA_ASSETS__:JSON.stringify(references.assets),__EMBEDDED_ASSETS__:JSON.stringify(embedded)
 }
});
if (worker.outputFiles.length !== 1) throw Error('Expected exactly one Worker bundle');
// Assemble complete outputs privately. Publish only after compilation succeeds.
// Builds and reference uploads must be serialized by the operator workflow.
await mkdir('.qa',{recursive:true});
const stage = await mkdtemp(path.join(root,'.qa/build-'));
try {
 for (const [name,content] of references.bytes) {
  const destination = path.join(stage,'reference',name);
  await mkdir(path.dirname(destination),{recursive:true});
  await writeFile(destination,content);
 }
 await writeFile(path.join(stage,'reference/manifest.json'),JSON.stringify(references.assets));
 await mkdir(path.join(stage,'dist/server'),{recursive:true});
 await mkdir(path.join(stage,'dist/.openai'),{recursive:true});
 await writeFile(path.join(stage,'dist/server/index.js'),worker.outputFiles[0].contents);
 await writeFile(path.join(stage,'dist/.openai/hosting.json'),hosting);
 await rm('.qa/reference-upload',{recursive:true,force:true});
 await rename(path.join(stage,'reference'),'.qa/reference-upload');
 await rm('dist',{recursive:true,force:true});
 await rename(path.join(stage,'dist'),'dist');
 await verifyBuildOutput(root,new Map([['server/index.js',worker.outputFiles[0].contents],['.openai/hosting.json',hosting]]));
} finally { await rm(stage,{recursive:true,force:true}); }
console.log(`Worker built with ${Object.keys(references.assets).length} reference files and ${Object.keys(embedded).length} embedded frontend resources.`);

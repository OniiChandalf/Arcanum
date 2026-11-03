import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {referenceInputs,frontendInputs,requireFrontendReferences,verifyBuildOutput,sha256} from '../scripts/build/inputs.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
async function fixture(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'arcanum-build-test-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.mkdir(path.join(dir,'scripts/build'),{recursive:true});
 await fs.mkdir(path.join(dir,'public'),{recursive:true});
 const content=Buffer.from('[]');
 await fs.writeFile(path.join(dir,'public/compendium.json'),content);
 const declaration={schemaVersion:1,files:[{path:'compendium.json',sha256:sha256(content),size:content.length,contentType:'application/json; charset=utf-8'}]};
 const save=()=>fs.writeFile(path.join(dir,'scripts/build/reference-inputs.json'),JSON.stringify(declaration));
 await save();
 return {dir,content,declaration,save};
}
test('persistent private and temporary files are never reference inputs',async t=>{
 const f=await fixture(t);
 for(const name of ['.rsync-tmp/stale.json','staging/rejected.json','private.pdf','signing.key','backup.json','secrets.env','new-book.json']){
  const dest=path.join(f.dir,'public',name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,'PRIVATE_TEST_MARKER');
 }
 const r=await referenceInputs(f.dir);
 assert.deepEqual(Object.keys(r.assets),['/compendium.json']);
 assert.deepEqual(r.bytes.get('compendium.json'),f.content);
});
test('a disappeared unrelated temporary JSON has no effect',async t=>{
 const f=await fixture(t),temp=path.join(f.dir,'public/temporary.json');
 await fs.writeFile(temp,'{}');await fs.unlink(temp);
 assert.deepEqual(Object.keys((await referenceInputs(f.dir)).assets),['/compendium.json']);
});
test('missing required reference fails clearly',async t=>{
 const f=await fixture(t);await fs.unlink(path.join(f.dir,'public/compendium.json'));
 await assert.rejects(referenceInputs(f.dir),/Missing required build input.*compendium/);
});
test('changed reference fails its pinned fingerprint',async t=>{
 const f=await fixture(t);await fs.writeFile(path.join(f.dir,'public/compendium.json'),'{}');
 await assert.rejects(referenceInputs(f.dir),/Required build reference changed/);
});
test('authorized path with invalid JSON still fails validation',async t=>{
 const f=await fixture(t),content=Buffer.from('invalid');
 await fs.writeFile(path.join(f.dir,'public/compendium.json'),content);
 Object.assign(f.declaration.files[0],{sha256:sha256(content),size:content.length});await f.save();
 await assert.rejects(referenceInputs(f.dir),SyntaxError);
});
test('allowlist cannot authorize staging, traversal, PDFs, keys, or hidden paths',async t=>{
 const f=await fixture(t);
 for(const name of ['../secret.json','.rsync-tmp/private.json','books/private.pdf','signing.key','staging/rejected.json']){
  f.declaration.files[0].path=name;await f.save();
  await assert.rejects(referenceInputs(f.dir),/Invalid build reference declaration/);
 }
});
test('reference symlinks cannot escape the selected input set',async t=>{
 const f=await fixture(t);await fs.rename(path.join(f.dir,'public/compendium.json'),path.join(f.dir,'secret'));
 await fs.symlink(path.join(f.dir,'secret'),path.join(f.dir,'public/compendium.json'));
 await assert.rejects(referenceInputs(f.dir),/symlink/);
});
test('captured bytes and manifest remain consistent after source mutation',async t=>{
 const f=await fixture(t),r=await referenceInputs(f.dir);
 await fs.unlink(path.join(f.dir,'public/compendium.json'));
 assert.equal(sha256(r.bytes.get('compendium.json')),r.assets['/compendium.json'].sha256);
 assert.deepEqual(r.bytes.get('compendium.json'),f.content);
});
test('allowlist ordering cannot change serialized manifests',async t=>{
 const f=await fixture(t);await fs.mkdir(path.join(f.dir,'public/books'));
 await fs.writeFile(path.join(f.dir,'public/books/fixture.json'),f.content);
 f.declaration.files.push({...f.declaration.files[0],path:'books/fixture.json'});await f.save();
 const a=JSON.stringify((await referenceInputs(f.dir)).assets);
 f.declaration.files.reverse();await f.save();
 assert.equal(JSON.stringify((await referenceInputs(f.dir)).assets),a);
});
test('compiler outputs are explicit, complete and independent of emission order',()=>{
 const outputs=[{type:'chunk',fileName:'assets/app.js',code:'export {}'},{type:'asset',fileName:'index.html',source:'fixture'}];
 assert.deepEqual(frontendInputs(outputs),frontendInputs([...outputs].reverse()));
 assert.throws(()=>frontendInputs(outputs.slice(0,1)),/Required frontend/);
 assert.throws(()=>frontendInputs([...outputs,{type:'asset',fileName:'.rsync-tmp/secret.json',source:'secret'}]),/Unauthorized/);
});
test('normal production packager excludes dist interference and builds reproducibly',async t=>{
 const f=await fixture(t);
 for(const dir of ['worker','src','.openai','dist/.rsync-tmp'])await fs.mkdir(path.join(f.dir,dir),{recursive:true});
 await fs.symlink(path.join(root,'node_modules'),path.join(f.dir,'node_modules'),'dir');
 await fs.writeFile(path.join(f.dir,'src/book-manifest.json'),'[]');
 for (const name of ['book-options.json','OPEN-GAME-LICENSE.txt']) {
  await fs.writeFile(path.join(f.dir,'public',name),f.content);
  f.declaration.files.push({...f.declaration.files[0],path:name,contentType:name.endsWith('.txt')?'text/plain; charset=utf-8':'application/json; charset=utf-8'});
 }
 await f.save();
 await fs.writeFile(path.join(f.dir,'index.html'),'<html><script type="module" src="/src/main.js"></script></html>');
 await fs.writeFile(path.join(f.dir,'src/main.js'),'console.log("fixture",import.meta.env)');
 await fs.writeFile(path.join(f.dir,'.env'),'VITE_SHOULD_NOT_SHIP=PRIVATE_TEST_MARKER');
 await fs.writeFile(path.join(f.dir,'worker/index.js'),'export default {assets:__DATA_ASSETS__,embedded:__EMBEDDED_ASSETS__};');
 await fs.writeFile(path.join(f.dir,'.openai/hosting.json'),'{}');
 await fs.writeFile(path.join(f.dir,'dist/.rsync-tmp/secret.json'),'PRIVATE_TEST_MARKER');
 // If directory discovery reappears, this deterministic hook both detects the
 // forbidden read and removes the file before its second read/copy.
 const hook=path.join(f.dir,'hook.cjs');
 await fs.writeFile(hook,`const fs=require('node:fs/promises'),read=fs.readFile;fs.readFile=async function(p,...a){if(String(p).includes('.rsync-tmp')){await fs.rm(p,{force:true});throw Error('Forbidden temporary input was read');}return read(p,...a)};require('node:module').syncBuiltinESMExports();`);
 const builder=path.join(root,'scripts/build-worker.mjs');
 function run(){const r=spawnSync(process.execPath,['--require',hook,builder],{cwd:f.dir,encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);}
 run();
 const first=await fs.readFile(path.join(f.dir,'dist/server/index.js'));
 const manifest=await fs.readFile(path.join(f.dir,'.qa/reference-upload/manifest.json'));
 assert.ok(!first.includes('PRIVATE_TEST_MARKER'));
 assert.deepEqual(Object.keys(JSON.parse(manifest)),['/OPEN-GAME-LICENSE.txt','/book-options.json','/compendium.json']);
 await fs.mkdir(path.join(f.dir,'dist/.rsync-tmp'),{recursive:true});
 await fs.writeFile(path.join(f.dir,'dist/.rsync-tmp/persistent.json'),'PRIVATE_TEST_MARKER');
 run();
 assert.deepEqual(await fs.readFile(path.join(f.dir,'dist/server/index.js')),first);
 assert.deepEqual(await fs.readFile(path.join(f.dir,'.qa/reference-upload/manifest.json')),manifest);
 assert.equal((await fs.readFile(path.join(f.dir,'.qa/reference-upload/compendium.json'))).toString(),f.content.toString());
 await fs.writeFile(path.join(f.dir,'secret.json'),'{"secret":"PRIVATE_TEST_MARKER"}');
 await fs.writeFile(path.join(f.dir,'src/main.js'),'import secret from "../secret.json";console.log(secret)');
 const forbidden=spawnSync(process.execPath,[builder],{cwd:f.dir,encoding:'utf8',timeout:30000});
 assert.equal(forbidden.status,1);assert.match(forbidden.stderr,/Unauthorized frontend module input/);
 assert.deepEqual(await fs.readFile(path.join(f.dir,'dist/server/index.js')),first);
 await fs.writeFile(path.join(f.dir,'src/main.js'),'console.log("fixture")');
 await fs.writeFile(path.join(f.dir,'worker/index.js'),'import secret from "../secret.json";export default secret;');
 const workerForbidden=spawnSync(process.execPath,[builder],{cwd:f.dir,encoding:'utf8',timeout:30000});
 assert.equal(workerForbidden.status,1);assert.match(workerForbidden.stderr,/Unauthorized Worker module input/);
 assert.deepEqual(await fs.readFile(path.join(f.dir,'dist/server/index.js')),first);


});

test('required frontend routes cannot disappear through an allowlist edit',async t=>{
 const f=await fixture(t);await fs.mkdir(path.join(f.dir,'src'));
 await fs.writeFile(path.join(f.dir,'src/book-manifest.json'),JSON.stringify([{id:'fixture'}]));
 const core={'/OPEN-GAME-LICENSE.txt':{},'/compendium.json':{},'/book-options.json':{}};
 await assert.rejects(requireFrontendReferences(f.dir,core),/not authorized.*books\/fixture/);
 await assert.doesNotReject(requireFrontendReferences(f.dir,{...core,'/books/fixture.json':{}}));
});
test('duplicate entries and unsupported allowlist versions fail closed',async t=>{
 const f=await fixture(t);f.declaration.files.push({...f.declaration.files[0]});await f.save();
 await assert.rejects(referenceInputs(f.dir),/Duplicate build reference/);
 f.declaration.schemaVersion=999;await f.save();
 await assert.rejects(referenceInputs(f.dir),/Unsupported build reference allowlist/);
});

test('completed handoff rejects unrelated files and changed authorized output bytes',async t=>{
 const f=await fixture(t);
 for (const dir of ['dist/server','dist/.openai'])await fs.mkdir(path.join(f.dir,dir),{recursive:true});
 const expected=new Map([['server/index.js',Buffer.from('worker')],['.openai/hosting.json',Buffer.from('{}')]]);
 for (const [name,bytes] of expected)await fs.writeFile(path.join(f.dir,'dist',name),bytes);
 await verifyBuildOutput(f.dir,expected);
 await fs.writeFile(path.join(f.dir,'dist/temporary.json'),'{}');
 await assert.rejects(verifyBuildOutput(f.dir,expected),/Unexpected production output/);
 await fs.unlink(path.join(f.dir,'dist/temporary.json'));
 await fs.writeFile(path.join(f.dir,'dist/server/index.js'),'wrong');
 await assert.rejects(verifyBuildOutput(f.dir,expected),/changed during handoff/);
});

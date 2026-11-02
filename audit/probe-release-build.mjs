// Diagnostic only. Both runs use private temporary directories and synthetic assets.
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const builder = fileURLToPath(new URL('../scripts/build-worker.mjs', import.meta.url));
for (const disappears of [false, true]) {
  const dir = mkdtempSync(path.join(tmpdir(), 'arcanum-h-build-'));
  try {
    for (const name of ['dist/.rsync-tmp','worker','.openai']) mkdirSync(path.join(dir,name),{recursive:true});
    writeFileSync(path.join(dir,'dist/index.html'), 'Fixture');
    writeFileSync(path.join(dir,'dist/.rsync-tmp/synthetic.json'), '{}');
    writeFileSync(path.join(dir,'worker/index.js'), 'export default {};');
    writeFileSync(path.join(dir,'.openai/hosting.json'), '{}');
    // Remove the synthetic file immediately after collection, before reference copying.
    const preload = path.join(dir,'vanish.cjs');
    writeFileSync(preload, `const fs=require('node:fs/promises'),read=fs.readFile;
fs.readFile=async function(file,...args){const bytes=await read(file,...args);
if(String(file).endsWith('/.rsync-tmp/synthetic.json'))await fs.unlink(file);return bytes;};
require('node:module').syncBuiltinESMExports();`);
    const args = disappears ? ['--require',preload,builder] : [builder];
    const result = spawnSync(process.execPath,args,{cwd:dir,timeout:20000,encoding:'utf8'});
    const copied = result.status===0 && Object.hasOwn(JSON.parse(readFileSync(path.join(dir,'.qa/reference-upload/manifest.json'))),'/.rsync-tmp/synthetic.json');
    console.log(JSON.stringify({disappears,status:result.status,signal:result.signal,enoent:/ENOENT/.test(result.stderr),transientListed:copied}));
    if (disappears ? !(result.status===1 && /ENOENT/.test(result.stderr)) : !copied) process.exitCode=1;
  } finally { rmSync(dir,{recursive:true,force:true}); }
}

// An isolated authorized operator for tests. No production signing material.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-test-authority-'));
const pair=generateKeyPairSync('ed25519');
const privateFile=path.join(dir,'private.pem'),publicFile=path.join(dir,'public.pem');
fs.writeFileSync(privateFile,pair.privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600});
fs.writeFileSync(publicFile,pair.publicKey.export({format:'pem',type:'spki'}));
process.env.ARCANUM_IMPORT_PRIVATE_KEY=privateFile;
process.env.ARCANUM_IMPORT_PUBLIC_KEY=publicFile;
process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {digest,stable} from './registry.mjs';

const checkout=fileURLToPath(new URL('../../',import.meta.url));
function publicKey(){
 // Environment is trusted operator launch configuration, never import JSON.
 const file=process.env.ARCANUM_IMPORT_PUBLIC_KEY;
 return createPublicKey(fs.readFileSync(file||new URL('./approval-public.pem',import.meta.url)));
}
function identity(key){return digest(key.export({type:'spki',format:'pem'}));}
export function authorize(payload){
 const file=process.env.ARCANUM_IMPORT_PRIVATE_KEY||path.join(os.homedir(),'.config/arcanum/import-approval.pem');
 if(!path.isAbsolute(file)||fs.realpathSync(file).startsWith(checkout))throw Error('Approval signing key must be outside the source checkout');
 const info=fs.lstatSync(file);
 if(!info.isFile()||info.isSymbolicLink()||(info.mode&0o077)||info.uid!==process.getuid())throw Error('Approval key must be an owner-only regular file');
 const privateKey=createPrivateKey(fs.readFileSync(file));
 const keyId=identity(publicKey());
 if(identity(createPublicKey(privateKey))!==keyId)throw Error('Approval key is not an authorized operator');
 const body={...payload,authorizationContext:{kind:'local-operator-key',keyId}};
 return {...body,authorization:{algorithm:'Ed25519',keyId,signature:sign(null,Buffer.from(stable(body)),privateKey).toString('base64')}};
}
export function verifyAuthorization(receipt){
 const {authorization,...body}=receipt||{};
 const key=publicKey(),keyId=identity(key);
 if(!authorization||Object.keys(authorization).sort().join(',')!=='algorithm,keyId,signature'||authorization?.algorithm!=='Ed25519'||authorization.keyId!==keyId||body.authorizationContext?.kind!=='local-operator-key'||body.authorizationContext.keyId!==keyId||typeof authorization.signature!=='string'||Buffer.from(authorization.signature,'base64').toString('base64')!==authorization.signature||!verify(null,Buffer.from(stable(body)),key,Buffer.from(authorization.signature,'base64')))throw Error('Missing or invalid authorized operator signature');
 return body;
}

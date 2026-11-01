import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {digest} from './registry.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const transactionFile=path.join(root,'rule-import/transaction.json');
const lockFile=path.join(root,'rule-import/.transaction.lock');
let lockDepth=0;

// flock(2) attaches the lock to the inherited open file description. The
// parent retains that description until close, including after flock exits.
export function withImportLock(operation){
 if(lockDepth)return operation();
 if(process.platform!=='linux')throw Error('Import transactions require Linux flock on a local filesystem');
 if(fs.lstatSync(lockFile,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Invalid import lock path');
 const fd=fs.openSync(lockFile,'a+',0o600);
 try{
  const lock=spawnSync('flock',['--exclusive','--nonblock','3'],{stdio:['ignore','pipe','pipe',fd]});
  if(lock.error||lock.status!==0)throw Error('Import store busy or flock unavailable; retry after the current operation');
  lockDepth++;
  try{return operation();}finally{lockDepth--;}
 }finally{fs.closeSync(fd);}
}
function syncDirectory(dir){
 const fd=fs.openSync(dir,'r');
 try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
}
export function durableJSON(dest,value){
 const parent=path.dirname(dest);
 fs.mkdirSync(parent,{recursive:true});
 const tempDir=fs.mkdtempSync(path.join(parent,'.import-write-'));
 try{
  const tmp=path.join(tempDir,'record'),fd=fs.openSync(tmp,'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  // Persist the temporary entry before moving it to the destination directory.
  syncDirectory(tempDir);
  fs.renameSync(tmp,dest);
  syncDirectory(parent);
 }finally{fs.rmSync(tempDir,{recursive:true,force:true});}
}
export function retainedTransaction(){
 if(!fs.existsSync(transactionFile))return null;
 if(fs.lstatSync(transactionFile).isSymbolicLink())throw Error('Invalid transaction snapshot path');
 const state=JSON.parse(fs.readFileSync(transactionFile,'utf8'));
 const {hash,...body}=state;
 if(state.schemaVersion!==1||hash!==digest(body)||!state.catalog||!state.projection||state.catalog.revision!==state.projection.revision)throw Error('Invalid transaction snapshot; restore a complete reviewed backup');
 return state;
}
export function assertTransactionMatches(catalog,projection){
 const state=retainedTransaction();
 if(state&&(digest(state.catalog)!==digest(catalog)||digest(state.projection)!==digest(projection)))throw Error('Committed transaction export mismatch; run import CLI recover');
}
export function commitTransaction(catalog,projection,writeExports){
 if(!lockDepth)throw Error('Import commit requires the store lock');
 const previous=retainedTransaction();
 const body={schemaVersion:1,parentHash:previous?.hash??null,catalog,projection};
 // One atomic, fsynced snapshot is the logical commit. Exports are caches.
 try{
  durableJSON(transactionFile,{...body,hash:digest(body)});
  writeExports();
 }catch(error){
  throw Error('Commit did not acknowledge success; durable outcome may be committed. Run recover, then retry the same request. '+error.message);
 }
}
export function recoverTransaction(writeExports){
 if(!lockDepth)throw Error('Import recovery requires the store lock');
 const state=retainedTransaction();
 if(!state)throw Error('No committed transaction snapshot; restore the reviewed legacy pair from Git');
 durableJSON(transactionFile,state);
 writeExports(state);
 return state.catalog.revision;
}

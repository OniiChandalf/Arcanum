import {spawnSync} from 'node:child_process';
export function runSubprocess(command,args,options){
 const start=performance.now(),result=spawnSync(command,args,options);
 result.diagnostics={elapsedMs:Math.round(performance.now()-start),timeoutMs:options?.timeout??null,status:result.status,signal:result.signal,errorCode:result.error?.code??null};
 return result;
}
export function processFailure(result){
 return JSON.stringify(result.diagnostics||{status:result.status,signal:result.signal,errorCode:result.error?.code??null})+'\n'+(result.stderr||result.stdout||'');
}

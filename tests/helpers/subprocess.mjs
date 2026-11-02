import {spawnSync} from 'node:child_process';
// Infrastructure budget for offline CLI fixtures, not an importer SLA or a
// lock-wait deadline. Measured valid history replay exceeds 20 s (21G-V).
// SIGKILL bounds even a child which catches SIGTERM. Functional deadline tests
// still supply their own options to runSubprocess, without this policy.
export const importProcessWatchdog=Object.freeze({timeout:60000,killSignal:'SIGKILL'});
export function runSubprocess(command,args,options){
 const start=performance.now(),result=spawnSync(command,args,options);
 result.diagnostics={elapsedMs:Math.round(performance.now()-start),timeoutMs:options?.timeout??null,status:result.status,signal:result.signal,errorCode:result.error?.code??null};
 return result;
}
export function processFailure(result){
 return JSON.stringify(result.diagnostics||{status:result.status,signal:result.signal,errorCode:result.error?.code??null})+'\n'+(result.stderr||result.stdout||'');
}

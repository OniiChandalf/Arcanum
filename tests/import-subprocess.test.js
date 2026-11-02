import test from 'node:test';
import assert from 'node:assert/strict';
import {runSubprocess,processFailure} from './helpers/subprocess.mjs';
test('subprocess diagnostics distinguish deadline termination, explicit signals and application failures',()=>{
 const timed=runSubprocess(process.execPath,['-e','setInterval(()=>{},1000)'],{timeout:200,encoding:'utf8'});
 assert.equal(timed.status,null);assert.equal(timed.error.code,'ETIMEDOUT');assert.equal(timed.signal,'SIGTERM');assert.equal(timed.diagnostics.timeoutMs,200);
 assert.match(processFailure(timed),/ETIMEDOUT/);
 const killed=runSubprocess(process.execPath,['-e',"process.kill(process.pid,'SIGKILL')"],{timeout:20000,encoding:'utf8'});
 assert.equal(killed.status,null);assert.equal(killed.signal,'SIGKILL');assert.equal(killed.diagnostics.errorCode,null);
 const failed=runSubprocess(process.execPath,['-e',"console.error('synthetic failure');process.exit(7)"],{timeout:20000,encoding:'utf8'});
 assert.equal(failed.status,7);assert.equal(failed.signal,null);assert.match(processFailure(failed),/synthetic failure/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {runSubprocess,processFailure,importProcessWatchdog} from './helpers/subprocess.mjs';
test('subprocess diagnostics distinguish deadline termination, explicit signals and application failures',()=>{
 const timed=runSubprocess(process.execPath,['-e','setInterval(()=>{},1000)'],{timeout:200,encoding:'utf8'});
 assert.equal(timed.status,null);assert.equal(timed.error.code,'ETIMEDOUT');assert.equal(timed.signal,'SIGTERM');assert.equal(timed.diagnostics.timeoutMs,200);
 assert.match(processFailure(timed),/ETIMEDOUT/);
 const killed=runSubprocess(process.execPath,['-e',"process.kill(process.pid,'SIGKILL')"],{timeout:20000,encoding:'utf8'});
 assert.equal(killed.status,null);assert.equal(killed.signal,'SIGKILL');assert.equal(killed.diagnostics.errorCode,null);
 const failed=runSubprocess(process.execPath,['-e',"console.error('synthetic failure');process.exit(7)"],{timeout:20000,encoding:'utf8'});
 assert.equal(failed.status,7);assert.equal(failed.signal,null);assert.match(processFailure(failed),/synthetic failure/);
});

test('fixture infrastructure watchdog retains successful output and never converts an application failure into success',()=>{
 const ok=runSubprocess(process.execPath,['-e',"console.log('completed')"],{encoding:'utf8',...importProcessWatchdog});
 assert.equal(ok.status,0);assert.equal(ok.stdout.trim(),'completed');
 assert.equal(ok.diagnostics.timeoutMs,importProcessWatchdog.timeout);
 const failed=runSubprocess(process.execPath,['-e',"console.log('single attempt');console.error('failure');process.exit(9)"],{encoding:'utf8',...importProcessWatchdog});
 assert.equal(failed.status,9);assert.equal(failed.stdout.trim(),'single attempt');
 assert.match(processFailure(failed),/failure/);
});

test('infrastructure watchdog terminates a stalled child even when SIGTERM is caught',()=>{
 // Exercise the actual policy's signal at a short diagnostic deadline rather
 // than making the suite wait for its full offline-import budget.
 const hung=runSubprocess(process.execPath,['-e',"process.on('SIGTERM',()=>{});console.log('ready');setInterval(()=>{},1000)"],{encoding:'utf8',...importProcessWatchdog,timeout:500});
 assert.match(hung.stdout,/ready/);assert.equal(hung.status,null);
 assert.equal(hung.signal,'SIGKILL');assert.equal(hung.error.code,'ETIMEDOUT');
 assert.equal(hung.diagnostics.timeoutMs,500);
});

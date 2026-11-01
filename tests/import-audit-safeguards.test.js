import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadInputs,root,stagingPath,writeJSON} from '../scripts/rule-import/io.mjs';
import {digest} from '../scripts/rule-import/registry.mjs';
import {assessBatch,sourceFingerprint} from '../scripts/rule-import/pipeline.mjs';
import {validateRule} from '../scripts/rule-import/schemas.mjs';
const manifest='rule-import/pilot/manifest.json';

test('Missing fingerprints on both sides cannot verify an errata override',()=>{
 const x=loadInputs(manifest);
 const r=x.records[0];x.records=[r];r.errataRefs=['fixture'];
 x.registry.sources.find(s=>s.id===r.source.bookId).errata=[{id:'fixture'}];
 x.reviews=[{ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-01',note:'No fingerprint',errataChecks:[{id:'fixture',status:'verified'}]}];
 const entry=assessBatch(x).entries[0];
 assert.equal(entry.sourceStatus,'UNVERIFIED');
});
test('Publication metadata rejects undeclared nested private content',()=>{
 const r=loadInputs(manifest).records[0];r.licensing.privateNote='synthetic canary';
 assert.ok(validateRule(r).length);
});
test('Staging links and pre-existing temp-file links cannot redirect a write',t=>{
 const folder=fs.mkdtempSync(path.join(root,'rule-import/staging/audit-'));
 t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
 const relative=p=>path.relative(root,path.join(folder,p));
 fs.symlinkSync(path.join(root,'public'),path.join(folder,'link'));
 assert.throws(()=>stagingPath(relative('link/output.json')));
 const canary=path.join(folder,'existing.txt');fs.writeFileSync(canary,'untouched');
 fs.symlinkSync(canary,path.join(folder,'output.json.tmp'));
 writeJSON(stagingPath(relative('output.json')),{safe:true});
 assert.equal(fs.readFileSync(canary,'utf8'),'untouched');
 assert.equal(JSON.parse(fs.readFileSync(path.join(folder,'output.json'))).safe,true);
});

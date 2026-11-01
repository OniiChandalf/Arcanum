import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,assertSuccess} from './helpers/import-store.mjs';
test('signed aliases and typed prerequisites survive actual CLI import, replay and reload',t=>{
 const f=fixture(t);
 const r=f.read('rule-import/a-records.json')[0];
 r.identity={namespace:'dnd-3.5',canonicalId:r.id,edition:'3.5',version:null,aliases:['fixture-alias-a'],names:[]};
 f.json('rule-import/a-records.json',[r]);
 function receipt(label){
  const code="import fs from 'node:fs';import {digest} from './scripts/rule-import/registry.mjs';const r=JSON.parse(fs.readFileSync('rule-import/"+label+"-records.json'))[0];const v=JSON.parse(fs.readFileSync('rule-import/"+label+"-reviews.json'));v[0].ruleHash=digest(r);fs.writeFileSync('rule-import/"+label+"-reviews.json',JSON.stringify(v));";
  assertSuccess(f.run('--input-type=module','-e',code));
 }
 receipt('a');f.prepare('a');assertSuccess(f.imp('a'));
 const b=f.read('rule-import/b-records.json')[0];
 b.prerequisites={op:'feat',name:'Fixture a',ids:['fixture-alias-a']};
 f.json('rule-import/b-records.json',[b]);receipt('b');f.prepare('b');assertSuccess(f.imp('b'));
 assertSuccess(f.cli('verify'));assertSuccess(f.imp('b'));
 const catalog=f.read('rule-import/catalog.json');
 assert.equal(catalog.rules.length,2);
 assert.deepEqual(catalog.events[0].preserved,['feat-improved-initiative','feat-great-fortitude','feat-iron-will']);
 assert.equal(catalog.rules[1].prerequisites.ids[0],'fixture-alias-a');
 // The stored payload keeps its approved alias; canonicalization is a validation view.
 const approved=f.read(f.stage('c'));approved.entries[0].record.identity={...r.identity,canonicalId:'tampered'};
 f.json(f.stage('c'),approved);assert.notEqual(f.imp('c').status,0);
 assertSuccess(f.cli('recover'));assertSuccess(f.cli('verify'));
});

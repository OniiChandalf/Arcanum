// 21H acceptance gates. Synthetic rules and disposable keys/stores only.
import '../tests/helpers/approval-authority.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates, reviewed} from '../tests/helpers/identity-candidates.mjs';
import {fixture, assertSuccess} from '../tests/helpers/import-store.mjs';
import {emptyCatalog, recordReview, applyBatch, productionProjection, inventoryWithCatalog, rollback} from '../scripts/rule-import/catalog.mjs';
import {digest} from '../scripts/rule-import/registry.mjs';

test('H01 a legacy definition added after approval cannot take the same saved-character ID', () => {
  const x = candidates(), batch = reviewed(x);
  const {approval, catalog} = recordReview(batch, {
    decision: 'APPROVED', reviewer: 'Synthetic operator', note: 'Review this exact fixture'
  }, emptyCatalog());
  const committed = applyBatch(batch, approval, catalog, [], x.registry, {dryRun:false}).catalog;
  const id = x.records[0].id;
  const legacy = {id:'different-id', name:'Different definition', category:'feat', ruleSet:'dnd-3.5'};
  assert.equal(productionProjection(committed, x.registry, [legacy]).rules[0].id, id);
  // Same rule type and public ID, different definition and acquisition meaning.
  assert.throws(() => productionProjection(committed, x.registry, [{...legacy, id}]));
});

test('H02 build preflight and recovery must reject a published feat whose ID now belongs to a legacy spell', t => {
  const f = fixture(t);
  const registry = f.read('src/rules-data/sourcebook-registry.json');
  const source = registry.sources.find(s => s.id === 'fixture-book-a');
  source.licensing = structuredClone(registry.sources.find(s => s.licensing.publication === 'reviewed-open-content').licensing);
  f.json('src/rules-data/sourcebook-registry.json', registry);
  const records = f.read('rule-import/a-records.json');
  records[0].licensing = {status:'OGL-1.0a', publication:'reviewed-open-content'};
  f.json('rule-import/a-records.json', records);
  const reviews = f.read('rule-import/a-reviews.json');
  reviews[0].ruleHash = digest(records[0]);
  f.json('rule-import/a-reviews.json', reviews);
  f.prepare('a');
  assertSuccess(f.imp('a'));
  assert.equal(f.read('src/rules-data/imported-rules.json').rules[0].id, records[0].id);
  const entries = f.read('public/compendium.json');
  entries.push({id:records[0].id, name:'Separate synthetic spell', kind:'spell', source:'Revised 3.5 SRD'});
  f.json('public/compendium.json', entries);
  const outcomes = [f.cli('verify'), f.cli('recover')].map(result => result.status);
  assert.deepEqual(outcomes, [1,1], 'Both processes must reject the ambiguous export');
});

test('H03 withdrawal followed by rollback preserves the revocation across replay', () => {
  const x = candidates(['Synthetic parent','Synthetic dependent']);
  const parent = x.records[0], dependent = x.records[1];
  parent.identity = {namespace:'dnd-3.5', canonicalId:parent.id, edition:'3.5',
    version:null, names:[], aliases:['h-parent-alias']};
  dependent.prerequisites = {op:'reference',ref:{category:'feat',id:'h-parent-alias'}};
  function add(record, before) {
    const batch = reviewed({...x,records:[record],inventory:inventoryWithCatalog([],before)});
    const review = recordReview(batch,{decision:'APPROVED',reviewer:'Fixture',note:'Exact fixture'},before);
    return {batch,catalog:applyBatch(batch,review.approval,review.catalog,[],x.registry,{dryRun:false}).catalog};
  }
  const a = add(parent, emptyCatalog()), b = add(dependent, a.catalog);
  assert.equal(productionProjection(b.catalog,x.registry).rules[1].references[0].id,parent.id);
  const withdrawn = recordReview(a.batch,{decision:'REJECTED',reviewer:'Fixture',note:'Withdraw parent'},b.catalog);
  assert.deepEqual(productionProjection(withdrawn.catalog,x.registry).rules,[]);
  const undone = rollback(withdrawn.catalog,2,{reviewer:'Fixture',note:'Undo dependent'});
  assert.deepEqual(productionProjection(JSON.parse(JSON.stringify(undone)),x.registry).rules,[]);
  assert.equal(undone.events.length,3);
});

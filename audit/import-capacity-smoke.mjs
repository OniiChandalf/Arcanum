// Bounded synthetic measurement, no store writes or real imports.
import '../tests/helpers/approval-authority.mjs';
import {performance} from 'node:perf_hooks';
import {candidates,reviewed} from '../tests/helpers/identity-candidates.mjs';
import {existingInventory} from '../scripts/rule-import/io.mjs';
import {reviewBatch} from '../scripts/rule-import/pipeline.mjs';
import {emptyCatalog,applyBatch,inventoryWithCatalog,productionProjection} from '../scripts/rule-import/catalog.mjs';
import {digest} from '../scripts/rule-import/registry.mjs';

const x=candidates(Array.from({length:8},(_,i)=>'Capacity Fixture '+i)),existing=existingInventory();
let catalog=emptyCatalog();
for(let i=0;i<x.records.length;i++){
 const start=performance.now();
 const batch=reviewed({...x,records:[x.records[i]],inventory:inventoryWithCatalog(existing,catalog)});
 const approval=reviewBatch(batch,{decision:'APPROVED',reviewer:'Synthetic capacity fixture',note:'In-memory measurement only',catalogHash:digest(catalog)});
 catalog=applyBatch(batch,approval,catalog,existing,x.registry,{dryRun:false}).catalog;
 const commitMs=performance.now()-start;
 if([1,4,8].includes(i+1)){
  const replay=performance.now();productionProjection(catalog,x.registry);
  console.log(JSON.stringify({events:i+1,rules:catalog.rules.length,legacyInventory:existing.length,batchBytes:Buffer.byteLength(JSON.stringify(batch)),catalogBytes:Buffer.byteLength(JSON.stringify(catalog)),assessmentApprovalApplyMs:Math.round(commitMs),projectionReplayMs:Math.round(performance.now()-replay),rssBytes:process.memoryUsage().rss}));
 }
}

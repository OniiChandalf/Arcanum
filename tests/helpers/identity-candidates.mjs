import {loadInputs} from '../../scripts/rule-import/io.mjs';
import {sha256,digest} from '../../scripts/rule-import/registry.mjs';
import {assessBatch,sourceFingerprint,reviewBatch} from '../../scripts/rule-import/pipeline.mjs';
export function candidates(names=['Alpha']){
 const pilot=loadInputs('rule-import/pilot/manifest.json');
 const source=structuredClone(pilot.registry.sources.at(-1));
 source.id='identity-fixture';source.documents=[];source.pageRanges=[];source.errata=[];
 const documents={},records=names.map((name,i)=>{
  const r=structuredClone(pilot.records[0]),id='identity-'+i;
  const bytes=Buffer.from('<h2 id="heading">'+name+'</h2><p>Synthetic benefit.</p>');
  r.id=id;r.name=name;
  r.source={bookId:source.id,fileId:id+'-file',anchor:'heading',section:name,fileSha256:sha256(bytes),sectionSha256:sha256(name+' Synthetic benefit.')};
  r.sourceFacts={benefit:'Synthetic benefit.',special:null};
  source.documents.push({id:r.source.fileId,sha256:sha256(bytes)});
  documents[r.source.fileId]={format:'html',bytes};return r;
 });
 return {records,registry:{schemaVersion:1,sources:[source]},documents,reviews:[],inventory:[]};
}
export function reviewed(inputs){
 inputs.reviews=inputs.records.map(r=>({ruleHash:digest(r),sourceFingerprint:sourceFingerprint(r),reviewer:'Fixture',reviewedOn:'2026-11-01',note:'Explicit synthetic evidence review'}));
 return assessBatch(inputs);
}
export const approve=batch=>reviewBatch(batch,{decision:'APPROVED',reviewer:'Fixture',note:'Review exact identity fixture'});
export const identity=(id,aliases=[])=>({namespace:'dnd-3.5',canonicalId:id,edition:'3.5',version:null,aliases,names:[]});

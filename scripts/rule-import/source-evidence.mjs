import {sha256,text,object,isHash} from './registry.mjs';
const clean=s=>s.replace(/\s+/g,' ').trim();
const name=s=>clean(s).replace(/\s*\[[^\]]+\]$/,'').toLowerCase();
export function extractPageEvidence(bytes,reference){
 const doc=JSON.parse(bytes.toString('utf8')),first=reference.pdfPage,last=reference.pdfPageEnd??first;
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last-first>30)throw Error('Invalid bounded page range');
 const pages=[];
 for(let number=first;number<=last;number++){
  const page=doc.pages?.[number-1];
  if(!text(page?.text))throw Error('Missing extracted page: '+number);
  if(page.pdfPage!==undefined&&page.pdfPage!==number)throw Error('Extracted page mapping contradicts the cited PDF page: '+number);
  pages.push(page.text);
 }
 const fullText=pages.join('\n'),evidence=reference.identityEvidence;
 if(!evidence){
  // Page text remains available for review, but unannotated page existence
  // never establishes the rule-to-content association.
  return {heading:'',text:fullText,identityStatus:'REVIEW_REQUIRED'};
 }
 if(!object(evidence)||!['heading','table','layout-exception'].includes(evidence.kind)||!text(evidence.label)||!Array.isArray(evidence.segments)||!evidence.segments.length)throw Error('Incomplete explicit source identity evidence; review required');
 if(evidence.kind!=='heading'&&!text(evidence.note))throw Error('A table/layout exception requires an explicit review explanation');
 const pieces=[];
 for(const segment of evidence.segments){
  if(!object(segment)||!Number.isInteger(segment.pdfPage)||segment.pdfPage<first||segment.pdfPage>last||!Number.isInteger(segment.start)||!Number.isInteger(segment.end)||segment.start<0||segment.end<=segment.start||!['heading','body','table','footnote'].includes(segment.role)||!isHash(segment.sha256))throw Error('Invalid source evidence segment');
  const page=doc.pages?.[segment.pdfPage-1]?.text;
  if(!page||segment.end>page.length)throw Error('Source span is outside the recorded page');
  const piece=page.slice(segment.start,segment.end);
  if(sha256(piece)!==segment.sha256)throw Error('Source evidence span fingerprint mismatch');
  pieces.push(piece);
 }
 const headings=evidence.segments.map((s,i)=>({role:s.role,text:pieces[i]})).filter(s=>s.role==='heading'||s.role==='table');
 if(!headings.some(h=>name(h.text)===name(evidence.label)))throw Error('Recorded identity label does not occur in an identified heading/table span; review required');
 return {heading:evidence.label,text:pieces.join('\n'),identityStatus:evidence.kind==='heading'?'IDENTIFIED':'EXPLICIT_REVIEW'};
}
export function sourceAssociationErrors(record,source,documents,files,{verifyOriginalBytes=true}={}){
 const errors=[],ref=record.source,file=files.find(f=>f.id===ref.fileId),doc=documents[ref.fileId];
 if(file?.bookId&&file.bookId!==source.id)errors.push('Document metadata names another sourcebook');
 if(file?.edition&&file.edition!==source.edition)errors.push('Document edition contradicts its sourcebook');
 if(ref.edition&&ref.edition!==source.edition)errors.push('Rule citation edition mismatch');
 if(record.identity?.version!==undefined&&record.identity.version!==null&&record.identity.version!==(file?.version??source.printing))errors.push('Canonical identity version lacks matching source printing/version evidence');
 if(ref.version!==undefined&&ref.version!==(file?.version??source.printing))errors.push('Rule citation version mismatch');
 if(file?.format&&file.format!==doc?.format)errors.push('Document extraction format mismatch');
 if(file?.derivedFrom){
  const parent=files.find(f=>f.id===file.derivedFrom.fileId);
  if(!parent||parent.sha256!==file.derivedFrom.sha256||!text(file.derivedFrom.method))errors.push('Missing or contradictory original-document lineage');
  if(verifyOriginalBytes&&(!documents[parent?.id]?.bytes||sha256(documents[parent.id].bytes)!==parent.sha256))errors.push('Original document bytes are missing or changed');
  if(ref.originalFileId!==parent?.id||ref.originalFileSha256!==parent?.sha256)errors.push('Derived citation must identify the registered original document');
 }
 return errors;
}
export function validateCurrentSource(record,registry,filesOf){
 const source=registry.sources.find(s=>s.id===record.source.bookId);
 const file=filesOf(source).find(f=>f.id===record.source.fileId);
 if(!source||source.edition!=='3.5'||source.editionStatus!=='VERIFIED'||source.system!=='Dungeons & Dragons'||file?.sha256!==record.source.fileSha256)throw Error('Approved source identity was removed, changed or substituted: '+record.id);
 const errors=sourceAssociationErrors(record,source,{[file.id]:{format:file.format}},filesOf(source),{verifyOriginalBytes:false});
 if(errors.length)throw Error(errors.join('; '));
}

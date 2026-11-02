import {sha256,digest,text,object,isHash} from './registry.mjs';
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
 if(source.pdfs?.length&&!source.pdfs.some(p=>p.id===file?.id)&&!file?.derivedFrom)errors.push('A derivative of a registered PDF needs explicit original-document lineage');
 if((ref.originalFileId!==undefined||ref.originalFileSha256!==undefined)&&!file?.derivedFrom)errors.push('Declared original document has lost its extraction lineage');
 if(file?.derivedFrom){
  const parent=files.find(f=>f.id===file.derivedFrom.fileId);
  if(!parent||parent.sha256!==file.derivedFrom.sha256||!text(file.derivedFrom.method))errors.push('Missing or contradictory original-document lineage');
  if(verifyOriginalBytes){
   const seen=new Set();let ancestor=parent;
   while(ancestor){
    if(seen.has(ancestor.id)){errors.push('Original-document lineage cycle');break;}
    seen.add(ancestor.id);
    if(!documents[ancestor.id]?.bytes||sha256(documents[ancestor.id].bytes)!==ancestor.sha256)errors.push('Original document bytes are missing or changed: '+ancestor.id);
    if(!['pdf','html','page-json'].includes(documents[ancestor.id]?.format))errors.push('Unsupported original document format: '+ancestor.id);
    const format=ancestor.format||(source.pdfs?.some(p=>p.id===ancestor.id)?'pdf':null);
    if(format&&documents[ancestor.id]?.format!==format)errors.push('Original document format is contradictory: '+ancestor.id);
    if(!ancestor.derivedFrom)break;
    const next=files.find(f=>f.id===ancestor.derivedFrom.fileId);
    if(!next||next.sha256!==ancestor.derivedFrom.sha256){errors.push('Original-document ancestry is missing or changed');break;}
    ancestor=next;
   }
  }
  if(ref.originalFileId!==parent?.id||ref.originalFileSha256!==parent?.sha256)errors.push('Derived citation must identify the registered original document');
 }
 return errors;
}
export function sourceLineage(record,registry,filesOf){
 const sources=registry.sources.filter(s=>s.id===record.source.bookId);
 if(sources.length!==1)throw Error('Missing or ambiguous approved sourcebook');
 const source=sources[0],files=filesOf(source),chain=[],seen=new Set();
 let id=record.source.fileId;
 while(id){
  if(seen.has(id))throw Error('Source lineage cycle');seen.add(id);
  const matches=files.filter(f=>f.id===id);
  if(matches.length!==1)throw Error('Missing or ambiguous source document: '+id);
  const f=matches[0],parent=f.derivedFrom;
  chain.push({fileId:f.id,sha256:f.sha256,format:f.format??null,version:f.version??source.printing,edition:f.edition??source.edition,bookId:f.bookId??source.id,supersedes:f.supersedes??null,derivedFrom:parent?{fileId:parent.fileId,sha256:parent.sha256,method:parent.method,toolVersion:parent.toolVersion??null,metadataHash:digest(parent)}:null});
  if(parent&&files.find(p=>p.id===parent.fileId)?.sha256!==parent.sha256)throw Error('Source ancestry fingerprint mismatch');
  id=parent?.fileId;
 }
 const errata=record.errataRefs.map(id=>{const e=source.errata.find(e=>e.id===id);if(!e||!isHash(e.sha256))throw Error('Missing approved erratum: '+id);return {id,sha256:e.sha256,metadataHash:digest(e)};});
 return {bookId:source.id,system:source.system,edition:source.edition,printing:source.printing,supersedes:source.supersedes??null,documents:chain,errata};
}
export function validateCurrentSource(record,registry,filesOf,approvedRegistry){
 const source=registry.sources.find(s=>s.id===record.source.bookId);
 const file=filesOf(source).find(f=>f.id===record.source.fileId);
 if(!source||source.edition!=='3.5'||source.editionStatus!=='VERIFIED'||source.system!=='Dungeons & Dragons'||file?.sha256!==record.source.fileSha256)throw Error('Approved source identity was removed, changed or substituted: '+record.id);
 const errors=sourceAssociationErrors(record,source,{[file.id]:{format:file.format}},filesOf(source),{verifyOriginalBytes:false});
 if(errors.length)throw Error(errors.join('; '));
 if(!approvedRegistry||digest(sourceLineage(record,registry,filesOf))!==digest(sourceLineage(record,approvedRegistry,filesOf)))throw Error('Approved source lineage/version changed; restore evidence or review a new generation: '+record.id);
}

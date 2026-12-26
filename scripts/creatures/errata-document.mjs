// Official errata published as a document of their own (Monster Manual III:
// MM3_Errata07122006.pdf from the official collected errata archive). The
// page text is read by scripts/add-errata.py into
// public/books/<errata id>.json, so quotes cite it like a book page.
//
// Two kinds of erratum come from such a document, both applied to the text
// the statistics are read from, before parsing (the cited printed lines stay
// as printed):
//  - statBlockChanges: "Changes to the stat block for the <creature>:"
//    followed by "Label: value" lines. The import file quotes the passage;
//    the lines are read from the quoted page lines, so no value is typed by
//    hand. A Skills or Abilities line listed in `entries` replaces only the
//    entries it names (the errata print "Abilities: Dex 12" for one score).
//  - entryChanges: an erratum in prose ("The astral stalker should have the
//    extraplanar subtype", "Remove “Survival +17” from the Skills line")
//    with the edits it makes spelled out in the import file, beside the
//    quote: remove or add an entry of a list line, or add a subtype.
import {createHash} from 'node:crypto';
import {CLASSIC_LABELS,joinLines} from '../../src/engine/creature-statblock.js';
import {squashText} from '../../src/engine/creatures.js';

const sha=s=>createHash('sha256').update(s).digest('hex');
// Label forms the errata print for a stat block line ("Base Attack: +23/+51"
// for the plague brush).
export const ERRATA_LABEL_ALIASES={'Base Attack':'Base Attack/Grapple'};
export const STAT_BLOCK_INTRO=/^(Changes|Additions) to the stat block for (.+):$/;
const INTRO_START=/(?:Changes|Additions) to the stat block for /g;
const pageLines=text=>text.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);

function page(doc,source,id){
 if(source.bookId!==doc.id)throw Error('Erratum quote cites another document than the errata document: '+id);
 const p=doc.pages[source.pdfPage-1];
 if(!p||sha(p.text)!==source.extractedPageSha256)throw Error('Errata document page changed; review required: '+id+' p. '+source.pdfPage);
 return p;
}

// The page lines a quote spans. The quote must begin at the start of a page
// line and end at the end of one, and occur once.
export function quotedLines(doc,source,id){
 const lines=pageLines(page(doc,source,id).text),want=squashText(source.quote),found=[];
 for(let i=0;i<lines.length;i++){
  let acc='';
  for(let j=i;j<lines.length;j++){
   acc=squashText(acc+' '+lines[j]);
   if(acc===want){found.push(lines.slice(i,j+1));break;}
   if(!want.startsWith(acc+' '))break;
  }
 }
 if(found.length!==1)throw Error(`Erratum quote ${found.length?'occurs '+found.length+' times':'does not span whole page lines'}: ${id} p. ${source.pdfPage}`);
 return found[0];
}

const labelOf=line=>{
 const l=CLASSIC_LABELS.find(x=>line.startsWith(x+':'));
 if(l)return {label:l,printed:l};
 const a=Object.keys(ERRATA_LABEL_ALIASES).find(x=>line.startsWith(x+':'));
 return a?{label:ERRATA_LABEL_ALIASES[a],printed:a}:null;
};

// The lines of a "Changes to the stat block" passage: its introduction
// (which names the creature) and each "Label: value" line, joined like a
// printed stat block field. A passage that crosses a page has one quote per
// page; only the first carries the introduction.
export function statBlockChangeLines(doc,e){
 const lines=e.sources.flatMap(s=>quotedLines(doc,s,e.id));
 let at=0,intro='';
 while(at<lines.length&&!intro.endsWith(':'))intro=(intro+' '+lines[at++]).trim();
 const m=STAT_BLOCK_INTRO.exec(intro);
 if(!m)throw Error('Erratum quote does not start with "Changes to the stat block for": '+e.id);
 const fields=[];
 for(;at<lines.length;at++){
  const found=labelOf(lines[at]);
  if(found){
   if(fields.some(f=>f.line===found.label))throw Error('Erratum changes a line twice: '+e.id+' '+found.label);
   fields.push({line:found.label,printed:found.printed,raw:[lines[at]]});
  }else if(!fields.length)throw Error('Erratum text before the first stat block line: '+e.id);
  else fields[fields.length-1].raw.push(lines[at]);
 }
 if(!fields.length)throw Error('Erratum changes no stat block line: '+e.id);
 return {kind:m[1]==='Additions'?'additions':'changes',name:m[2],fields:fields.map(f=>({line:f.line,...(f.printed!==f.line?{printedLabel:f.printed}:{}),text:joinLines(f.raw).slice(f.printed.length+1).trim()}))};
}

// Entries of a list line, split at commas outside parentheses.
export function splitEntries(text){
 const out=[];let depth=0,cur='';
 for(const ch of text){
  if(ch==='('||ch==='[')depth++;
  if(ch===')'||ch===']')depth--;
  if(ch===','&&depth===0){out.push(cur.trim());cur='';continue;}
  cur+=ch;
 }
 if(cur.trim())out.push(cur.trim());
 return out;
}
// What names an entry: a skill's name before its bonus, an ability's
// abbreviation, otherwise the whole entry without a bonus feat mark.
const ENTRY_KEY={
 'Skills':e=>(/^(.*?)\s+[+–-]\d/.exec(e)?.[1]??e).toLowerCase(),
 'Abilities':e=>(/^(Str|Dex|Con|Int|Wis|Cha)\b/.exec(e)?.[1]??e).toLowerCase()
};
const keyOf=(line,e)=>(ENTRY_KEY[line]||(x=>x.replace(/B$/,'').toLowerCase()))(e);
const sortedLines=new Set(['Skills','Feats']);

function updateEntries(line,before,text,id){
 const entries=splitEntries(before);
 for(const n of splitEntries(text)){
  const at=entries.findIndex(x=>keyOf(line,x)===keyOf(line,n));
  if(at<0)throw Error(`Erratum names an entry the ${line} line does not have: ${id} ${n}`);
  entries[at]=n;
 }
 return entries.join(', ');
}

function editEntries(line,before,edit,id){
 let entries=before==='—'?[]:splitEntries(before);
 let removedAt=-1;
 if(edit.remove!==undefined){
  // The entry as printed, a bonus feat with its mark ("CleaveB") included.
  const at=entries.findIndex(x=>x===edit.remove||(line==='Feats'&&x===edit.remove+'B'));
  if(at>=0){entries.splice(at,1);removedAt=at;}
  else{
   // A misprinted line can hold the entry without its comma (night twist:
   // "Survival +17 Survival +9 (+11 aboveground)"); the quoted text is then
   // removed where it occurs once, not followed by a digit.
   const hits=entries.flatMap((x,i)=>{const parts=x.split(edit.remove);return parts.slice(1).map(rest=>({i,rest}));});
   if(hits.length!==1||/^\d/.test(hits[0].rest))throw Error(`Erratum removes an entry the ${line} line does not have once: ${id} ${edit.remove}`);
   const i=hits[0].i;
   entries[i]=entries[i].replace(edit.remove,'').replace(/\s+/g,' ').trim();
   if(!entries[i])entries.splice(i,1);
  }
 }
 if(edit.add!==undefined){
  if(entries.some(x=>keyOf(line,x)===keyOf(line,edit.add)))throw Error(`Erratum adds an entry the ${line} line already has: ${id} ${edit.add}`);
  // Skills and feats are printed in alphabetical order; a new entry takes
  // its place there. In other lists an entry that replaces a removed one
  // takes its place ("Blindsight" becomes "Blindsight 120 ft."), a new one
  // goes at the end.
  if(sortedLines.has(line)){
   const at=entries.findIndex(x=>keyOf(line,x)>keyOf(line,edit.add));
   entries.splice(at<0?entries.length:at,0,edit.add);
  }else if(removedAt>=0)entries.splice(removedAt,0,edit.add);
  else entries.push(edit.add);
 }
 return entries.length?entries.join(', '):'—';
}

function addSubtype(typeLine,subtype,id){
 const m=/^(.*?)(?: \(([^()]*)\))?$/.exec(typeLine);
 const subtypes=m[2]?m[2].split(',').map(s=>s.trim()):[];
 if(subtypes.some(s=>s.toLowerCase()===subtype.toLowerCase()))throw Error('Erratum adds a subtype the creature already has: '+id+' '+subtype);
 subtypes.push(subtype);subtypes.sort();
 return `${m[1]} (${subtypes.join(', ')})`;
}

// Applies the document errata of one creature to the texts the statistics
// are read from. Returns the new texts and one record entry per erratum.
export function applyDocumentErrata(texts,typeLine,errata,doc,labels){
 const out={...texts};let type=typeLine;const entries=[];
 const get=l=>l==='Size and Type'?type:out[l];
 const set=(l,v)=>{if(l==='Size and Type')type=v;else out[l]=v;};
 for(const e of errata){
  const changes=[];
  const change=(line,after,how)=>{
   const before=get(line);
   if(before===after)throw Error('Erratum does not change the line: '+e.id+' '+line);
   set(line,after);changes.push({line,before:before??null,after,...(how?{how}:{})});
  };
  if(e.op==='statBlockChanges'){
   const read=statBlockChangeLines(doc,e);
   const partial=new Set(e.entries||[]);
   for(const p of partial)if(!read.fields.some(f=>f.line===p))throw Error('Erratum entries name a line it does not change: '+e.id+' '+p);
   for(const f of read.fields){
    if(!labels.includes(f.line))throw Error('Erratum line is not a line of this format: '+e.id+' '+f.line);
    const before=get(f.line);
    if(before===undefined){
     if(read.kind!=='additions')throw Error('Erratum changes a line the stat block does not have: '+e.id+' '+f.line);
     change(f.line,f.text,'added');
    }else if(read.kind==='additions')throw Error('Erratum adds a line the stat block already has: '+e.id+' '+f.line);
    else if(partial.has(f.line))change(f.line,updateEntries(f.line,before,f.text,e.id),'entries');
    else change(f.line,f.text);
   }
  }else if(e.op==='entryChanges'){
   for(const edit of e.edits){
    const before=get(edit.line);
    if(before===undefined)throw Error('Erratum edits a line the stat block does not have: '+e.id+' '+edit.line);
    if(edit.addSubtype!==undefined){
     if(edit.line!=='Size and Type')throw Error('A subtype belongs to the size and type line: '+e.id);
     change(edit.line,addSubtype(before,edit.addSubtype,e.id));
    }else change(edit.line,editEntries(edit.line,before,edit,e.id));
   }
  }else throw Error('Not an errata document operation: '+e.op);
  entries.push({id:e.id,op:e.op,changes,sources:e.sources.map(({bookId,pdfPage,printedPage,extractedPageSha256})=>({bookId,pdfPage,printedPage,extractedPageSha256}))});
 }
 return {texts:out,typeLine:type,entries};
}

// Completeness of the errata document index: every heading ("Page 9: Arcane
// Ooze") is listed in errataHeadings with its handling, and every "Changes
// to the stat block" passage is either a statBlockChanges erratum or listed
// as not applied with a reason. Counted per page, as for errata pages.
export function checkErrataDocument(doc,config){
 const d=config.errataDocument;
 const heading=new RegExp(d.headingPattern);
 const notApplied=d.statBlocksNotApplied||[];
 for(const p of doc.pages){
  const lines=pageLines(p.text);
  const printed=lines.filter(l=>heading.test(l)).length;
  const listed=(config.errataHeadings||[]).filter(h=>h.sources[0].bookId===doc.id&&h.sources[0].pdfPage===p.pdfPage).length;
  if(printed!==listed)throw Error(`Errata document page ${p.pdfPage} has ${printed} headings, errataHeadings lists ${listed}`);
  const passages=(squashText(p.text).match(INTRO_START)||[]).length;
  const covered=(config.errata||[]).filter(e=>e.op==='statBlockChanges'&&e.sources[0].pdfPage===p.pdfPage).length+notApplied.filter(n=>n.sources[0].pdfPage===p.pdfPage).length;
  if(passages!==covered)throw Error(`Errata document page ${p.pdfPage} has ${passages} stat block passages; errata and statBlocksNotApplied cover ${covered}`);
 }
 for(const n of notApplied){
  if(!n.reason)throw Error('Stat block erratum not applied without a reason: '+n.sources[0].quote);
  const lines=quotedLines(doc,n.sources[0],'statBlocksNotApplied');
  if(!/^(?:Changes|Additions) to the stat block for /.test(lines[0]))throw Error('statBlocksNotApplied quote does not start a stat block passage: '+n.sources[0].quote);
 }
}

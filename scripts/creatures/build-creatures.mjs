// Structured creature data from a book's extracted page text (architecture
// review items 10-13; generalized for several books, CRE-007 item A5).
// Every src/rules-data/creatures/<bookId>-import.json is one book's reviewed
// import decisions; the build writes src/rules-data/creatures/<bookId>.json.
// Deterministic: the same book file, second source and import file always
// give the same output, which the build preflight regenerates and compares
// with the committed file.
//
//   node scripts/creatures/build-creatures.mjs                 write every book
//   node scripts/creatures/build-creatures.mjs --book <id>     write one book
//   node scripts/creatures/build-creatures.mjs --check         compare only
import {createHash} from 'node:crypto';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extractClassicStatBlocks} from './extract-classic.mjs';
import {srdStatBlockTables} from './srd-statblocks.mjs';
import {CLASSIC_LABELS,joinLines,citationText,parseStatBlock,parseQualities} from '../../src/engine/creature-statblock.js';
import {runCreatureChecks,checkSummary,checkModeFor,creatureCheckRules} from '../../src/engine/creature-checks.js';
import {DIFFERENCE_KINDS,CORRECTING_KINDS,IMPLEMENTED_PRECEDENCE,DOCUMENT_ERRATA_OPS,CREATURE_SCHEMA_VERSION} from '../../src/engine/creatures.js';
import {applyDocumentErrata,checkErrataDocument} from './errata-document.mjs';
import {formatLabels} from '../../src/engine/creature-formats.js';
import {roundTripMismatches} from '../../src/engine/creature-roundtrip.js';
import {compareReading,validateSecondReading} from '../../src/engine/second-reading.js';

export const CREATURE_DIR='src/rules-data/creatures/';
export const importPath=bookId=>CREATURE_DIR+bookId+'-import.json';
export const secondReadingPath=bookId=>'src/rules-data/second-readings/'+bookId+'.json';
export const errataDocumentPath=id=>'public/books/'+id+'.json';
export const outputPath=bookId=>CREATURE_DIR+bookId+'.json';
// One stat block reader per verified format (src/engine/creature-formats.js).
export const EXTRACTORS={'classic-3.5':extractClassicStatBlocks};
const sha=s=>createHash('sha256').update(s).digest('hex');
const slug=s=>s.toLowerCase().replace(/[’']/g,'').replace(/\(.*?\)/g,' ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// Name comparison ignores case, punctuation, parenthetical alternate names
// and word order ("Dire Ape" = "Ape, Dire").
export const nameKey=s=>String(s||'').toLowerCase().replace(/[’']/g,'').replace(/\(.*?\)/g,' ').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
// Line comparison ignores whitespace, letter case, the kind of apostrophe,
// the dash used as a minus sign, hyphens inside words (low-light, short-bow:
// the SRD drops many of them), the multiplication sign of a critical
// multiplier (the SRD writes x3, sometimes 3) and a doubled full stop. A
// missing line counts as "—".
export const lineKey=s=>String(s??'—').toLowerCase().replace(/\s+/g,'').replace(/[’‘]/g,"'").replace(/[–−]/g,'-').replace(/([a-z])-([a-z])/g,'$1$2').replace(/\/[×x\uf0d7]?(\d)/g,'/$1').replace(/\.{2,}/g,'.');
const titleCase=s=>s.toLowerCase().replace(/(^|[\s,(/-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
const CLASS_LEVELS=/\d+(?:st|nd|rd|th)-Level/i;
// The stat block line an unparsed entry belongs to ("Skills: Search 23",
// "Armor Class", "round-trip: Speed").
const LINE_LABELS=formatLabels('classic-3.5');
const unparsedLine=u=>{const l=u.replace(/^round-trip: /,'').split(':')[0];return LINE_LABELS.includes(l)?l:'other';};

// The creature's name: the line above the size and type line. A column
// heading broken over two lines ("Tiefling, 1st-Level" / "Warrior") is joined,
// and so is a heading with its other name below it ("WARBOUND IMPALER" /
// "(LESSER BATTLEBRIAR)"). Where the page number stands above the size and
// type line, the block has no heading of its own and the running head above
// the page number names it (Monster Manual III, ambush drake: "Ambush drake"
// / "8").
export function blockName(nameLines){
 const last=nameLines[nameLines.length-1]||'',prev=nameLines[nameLines.length-2]||'';
 if(/(?:,|-Level|-Level [A-Z][a-z-]+)$/.test(prev)&&/^[A-Z]/.test(last)&&last.length<30)return {name:prev+' '+last,heading:prev+' '+last};
 if(/^\([^()]+\)$/.test(last)&&/^[A-Z][A-Z ,’'-]+$/.test(prev))return {name:prev+' '+last,heading:prev+' '+last};
 if(/^\d+$/.test(last)&&prev)return {name:titleCase(prev),heading:prev};
 return {name:last,heading:last};
}
// A name printed in capitals is given in title case ("NIGHT TWIST": "Night
// Twist"); the printed heading is kept beside it.
const displayName=n=>/[a-z]/.test(n)?n:titleCase(n);

function lineRecord(field,label,defaultPage){
 const r={text:citationText(field.raw)};
 if(field.pdfPage!==defaultPage)r.pdfPage=field.pdfPage;
 if(field.printedLabel)r.printedLabel=field.printedLabel;
 return r;
}
const textsOf=block=>Object.fromEntries(Object.entries(block.fields).map(([k,v])=>[k,joinLines(v.raw)]));

function compareWithSrd(texts,typeLine,srd){
 const differences=[];
 const pairs=[['Size and Type',typeLine,srd.typeLine],...CLASSIC_LABELS.map(l=>[l,texts[l],srd.lines[l]])];
 for(const [line,mm,s] of pairs){
  if(mm===undefined&&s===undefined)continue;
  if(lineKey(mm)!==lineKey(s))differences.push({line,printed:mm??null,secondSource:s??null});
 }
 return differences;
}

// Classify one SRD difference: a reviewed entry for this creature and line,
// or the editorial rules (SRD product identity wording). Returns null when
// the difference is not explained.
const CORRECTING=new Set(CORRECTING_KINDS);
function removeSubtypes(text,names){
 return text.replace(/\s*\(([^()]*)\)\s*$/,(m,inner)=>{
  const kept=inner.split(',').map(x=>x.trim()).filter(x=>!names.includes(x));
  return kept.length?` (${kept.join(', ')})`:'';
 });
}
function classifyDifference(d,id,cmp,used){
 const reviewed=cmp.reviewed.filter(r=>r.target===id&&r.line===d.line);
 if(reviewed.length>1)throw Error('Several reviewed entries for one line: '+id+' '+d.line);
 if(reviewed.length){
  const r=reviewed[0];used.add(r);
  if(!DIFFERENCE_KINDS.includes(r.kind))throw Error('Unknown difference kind: '+r.kind);
  if(CORRECTING.has(r.kind)!==(r.corrected!==undefined))throw Error('A text-layer or printing entry needs the corrected text, other kinds none: '+id+' '+d.line);
  if(r.corrected!==undefined&&lineKey(r.corrected)!==lineKey(d.secondSource))throw Error('Corrected text does not equal the SRD line: '+id+' '+d.line);
  return {kind:r.kind,note:r.note,...(r.corrected!==undefined?{corrected:r.corrected}:{})};
 }
 let text=d.printed??'';const rules=[];
 for(const r of cmp.editorial){
  if(r.line!==d.line&&!r.lines?.includes(d.line))continue;
  if(r.monsterManual){
   if(r.monsterManual.includes(text.trim())&&new RegExp(r.srdPattern).test(String(d.secondSource??'').trim()))return {kind:'srd-editorial',rules:[r.id]};
   continue;
  }
  let t=text;
  if(r.removeSubtypes)t=removeSubtypes(t,r.removeSubtypes);
  for(const [from,to] of r.replace||[])t=t.split(from).join(to);
  if(t!==text){text=t;rules.push(r.id);}
 }
 if(rules.length&&lineKey(text)===lineKey(d.secondSource))return {kind:'srd-editorial',rules};
 return null;
}

// Errata printed as text entries that change a stat block line.
function applyTextChange(stats,ch,id){
 const changes=[],alreadyListed=[];
 const has=(list,v)=>list.some(x=>x.toLowerCase()===v.toLowerCase());
 if(ch.op==='addSpecialQuality'){
  const before=[...stats.specialQualities];
  if(has(before,ch.value))throw Error('Special quality already listed: '+id+' '+ch.value);
  stats.specialQualities=[...before,ch.value];
  changes.push({field:'specialQualities',before,after:stats.specialQualities});
 }else if(ch.op==='replaceSpecialAttack'){
  const before=[...stats.specialAttacks];
  if(!has(before,ch.remove))throw Error('Special attack to replace not listed: '+id+' '+ch.remove);
  let after=before.filter(x=>x.toLowerCase()!==ch.remove.toLowerCase());
  for(const v of ch.add){if(has(after,v))alreadyListed.push(v);else after=[...after,v];}
  stats.specialAttacks=after;
  changes.push({field:'specialAttacks',before,after});
 }else throw Error('Unknown text errata operation: '+ch.op);
 return {changes,alreadyListed};
}

// Every errata heading on the errata pages (for the Monster Manual
// "<name> Monster Manual, page N", the import file's errataHeadingPattern)
// must be listed in errataHeadings, so that no erratum is overlooked.
function checkErrataHeadings(book,config){
 if(!config.errataPages)return;
 const squash=t=>String(t).replace(/\s+/g,' ');
 const ERRATA_HEADING=new RegExp(config.errataHeadingPattern,'g');
 for(let p=config.errataPages.first;p<=config.errataPages.last;p++){
  const printed=(squash(book.pages[p-1].text).match(ERRATA_HEADING)||[]).length;
  const listed=(config.errataHeadings||[]).filter(h=>h.sources[0].bookId===config.bookId&&h.sources[0].pdfPage===p).length;
  if(printed!==listed)throw Error(`Errata page ${p} has ${printed} headings, errataHeadings lists ${listed}`);
 }
 for(const h of config.errataHeadings||[])if(h.handling==='out-of-scope'&&!h.reason)throw Error('Out-of-scope errata heading without a reason: '+h.heading);
}

// Errata operations on parsed statistics. Each returns a list of changes
// {field, before, after} or throws when the target does not look as expected.
function applyErratum(stats,e,errataBlocks,book){
 const changes=[];
 if(e.op==='replaceStatBlock'){
  const b=errataBlocks.find(x=>x.pdfPage===e.errataPdfPage&&x.nameLines.includes(e.heading));
  if(!b)throw Error('Errata stat block not found: '+e.id);
  const {creature,unparsed}=parseStatBlock(textsOf(b),joinLines(b.typeLine.raw));
  if(unparsed.length)throw Error('Errata stat block not fully read: '+e.id+': '+unparsed.join('; '));
  for(const k of Object.keys(creature))if(JSON.stringify(creature[k])!==JSON.stringify(stats[k])){changes.push({field:k,before:stats[k]??null,after:creature[k]});stats[k]=creature[k];}
  const lines={'Size and Type':{text:citationText(b.typeLine.raw),pdfPage:b.pdfPage}};
  for(const [label,f] of Object.entries(b.fields))lines[label]={text:citationText(f.raw),pdfPage:f.pdfPage};
  return {changes,lines,sourcePage:{bookId:book.id??e.sources[0].bookId,pdfPage:b.pdfPage,printedPage:book.pages[b.pdfPage-1].printedPage,extractedPageSha256:sha(book.pages[b.pdfPage-1].text)}};
 }
 if(e.op==='weaponFinesseBonusFeat'){
  const feats=stats.feats||[];
  const wf=feats.find(f=>f.name==='Weapon Finesse');
  if(!wf)throw Error('Weapon Finesse not listed: '+e.id);
  const before=feats.map(f=>({...f}));
  const after=feats.map(f=>f.name==='Weapon Finesse'?{...f,bonus:true}:{...f});
  if(!after.some(f=>f.name===e.addFeat))after.push({name:e.addFeat,bonus:false});
  after.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  stats.feats=after;changes.push({field:'feats',before,after});
  const notListed=[];
  if(e.skills){
   const skillsBefore=(stats.skills||[]).map(s=>({...s}));
   const skillsAfter=skillsBefore.map(s=>e.skills.includes(s.name)?{...s,bonus:s.bonus+e.bonus}:{...s});
   for(const s of e.skills)if(!skillsBefore.some(x=>x.name===s))notListed.push(s);
   stats.skills=skillsAfter;changes.push({field:'skills',before:skillsBefore,after:skillsAfter});
  }
  return {changes,notListed};
 }
 if(e.op==='weaponDamageImmunity'){
  const before=[...stats.specialQualities];
  let after=before.filter(q=>!(e.replaces&&q.toLowerCase()===e.replaces));
  if(e.replaces&&after.length===before.length)throw Error('Replaced special quality not found: '+e.id);
  if(!after.some(q=>/immune to weapon damage/i.test(q)))after=[...after,'immune to weapon damage'];
  stats.specialQualities=after;changes.push({field:'specialQualities',before,after});
  return {changes};
 }
 if(e.op==='flyManeuverability'){
  const before=stats.speed.modes.map(m=>({...m}));
  const fly=stats.speed.modes.find(m=>m.mode==='fly');
  if(!fly)throw Error('No fly speed: '+e.id);
  fly.maneuverability=e.maneuverability;
  changes.push({field:'speed',before,after:stats.speed.modes.map(m=>({...m}))});
  return {changes};
 }
 throw Error('Unknown errata operation: '+e.op);
}

// The second reading (review item A1): OCR of the page image, per page
// line, from src/rules-data/second-readings/<bookId>.json. Returns, for a
// block, the comparison of each of its page lines (type line and fields,
// not the removed lines), or null when a page of the block was not read.
function secondReadingLines(book,config,file){
 if(!file)return ()=>null;
 const errors=validateSecondReading(file,book);
 if(file.bookId!==config.bookId)errors.push('second reading of another book: '+file.bookId);
 if(errors.length)throw Error('Second reading: '+errors.join('; '));
 const pages=new Map(file.pages.map(p=>[p.pdfPage,p]));
 for(const p of file.pages)if(p.extractedPageSha256!==sha(book.pages[p.pdfPage-1].text))throw Error('Second reading of PDF page '+p.pdfPage+' was made from another page text; run scripts/second-reading.py again.');
 const texts=new Map();
 const textLines=n=>{if(!texts.has(n))texts.set(n,book.pages[n-1].text.split('\n').map(l=>l.trim()).filter(Boolean));return texts.get(n);};
 return block=>{
  const groups=[['Size and Type',block.typeLine.refs],...block.order.map(l=>[l,block.fields[l].refs])];
  if(groups.some(([,refs])=>refs.some(r=>!pages.has(r.pdfPage))))return null;
  let lines=0,notRead=0;const differs=[];
  for(const [label,refs] of groups)for(const r of refs)for(const at of r.at){
   const text=textLines(r.pdfPage)[at],got=pages.get(r.pdfPage).lines[at];
   lines++;
   const c=compareReading(text,got?got.read:null);
   if(c.result==='not-read')notRead++;
   else if(c.result==='differs')differs.push({line:label,pdfPage:r.pdfPage,text,read:got.read,kind:c.kind});
  }
  return {lines,...(notRead?{notRead}:{}),...(differs.length?{differs}:{})};
 };
}

export function buildCreatureFile({book,compendium,config,secondReading=null,errataDocument=null}){
 if(config?.kind!=='creature-import'||config.schemaVersion!==1)throw Error('Unsupported creature import file.');
 // Only a verified stat block format can be read (src/engine/creature-formats.js).
 const extract=EXTRACTORS[config.format];
 if(!extract||!formatLabels(config.format))throw Error('No stat block reader for this format (verified formats with a reader: '+Object.keys(EXTRACTORS).join(', ')+'): '+config.format);
 // The second source is optional (schema version 2). With "required" a
 // creature without one is excluded, as in the Monster Manual pilot; without
 // it the creature is kept and goes to review until another verification
 // path exists (review item A1).
 const second=config.secondSource??null;
 if(second&&second.kind!=='srd')throw Error('Unknown second source: '+second.kind);
 if(second&&!compendium)throw Error('The SRD second source needs public/compendium.json.');
 // The book's precedence rule (CRE-002): statistics-block (Monster Manual)
 // or rules-text (Monster Manual III), never assumed.
 if(!IMPLEMENTED_PRECEDENCE.includes(config.precedence?.rule))throw Error('Precedence rule not implemented (CRE-002): '+config.precedence?.rule);
 // Check rules are selected by the book's edition (CRE-007, A4).
 const checkMode=checkModeFor(config.edition);
 if(!checkMode)throw Error('Unknown edition: '+config.edition);
 if(config.format==='classic-3.5'&&config.edition!=='3.5')throw Error('The classic 3.5 stat block format belongs to a 3.5 book: '+config.edition);
 const {blocks,skipped}=extract(book,config.creaturePages);
 const errataBlocks=config.errataPages?extract(book,config.errataPages).blocks:[];
 const {blocks:srd,problems:srdProblems}=second?srdStatBlockTables(compendium):{blocks:[],problems:[]};
 checkErrataHeadings(book,config);
 // Errata published as a document of their own (Monster Manual III).
 if(config.errataDocument){
  const d=errataDocument;
  if(d?.kind!=='errata-document'||d.id!==config.errataDocument.id||d.bookId!==config.bookId)throw Error('The import file names errata document '+config.errataDocument.id+'; load '+errataDocumentPath(config.errataDocument.id)+' of this book.');
  checkErrataDocument(d,config);
 }else if((config.errata||[]).some(e=>DOCUMENT_ERRATA_OPS.includes(e.op)))throw Error('Errata document operations without an errata document.');
 // Under the rules-text precedence a printed value kept against a check flag
 // needs the exception that keeps it (CRE-002).
 const rulesText=config.precedence.rule==='rules-text';
 for(const r of config.rulings||[]){
  const onFlag=r.reasons.some(x=>x.startsWith('check flag ('));
  if(rulesText&&r.decision==='printed-stands'&&onFlag&&!r.exception)throw Error('Under the rules-text precedence a printed-stands ruling on a check flag names its exception: '+r.id);
  if(!rulesText&&r.exception)throw Error('An exception belongs to the rules-text precedence: '+r.id);
 }
 const reading=secondReadingLines(book,config,secondReading);
 const aliases=new Map((config.nameAliases||[]).map(a=>[a.name,a.srdName]));
 const creatures=[],excluded=[],ids=new Set(),usedReviewed=new Set(),usedRulings=new Set(),usedReviews=new Set();
 for(const s of skipped)excluded.push({name:null,pdfPage:s.pdfPage,reason:s.reason,context:s.context});
 for(const block of blocks){
  const {name:printedName,heading}=blockName(block.nameLines);
  const lookup=aliases.get(printedName)??printedName;
  const matches=second?srd.filter(s=>s.name&&nameKey(s.name)===nameKey(lookup)):[];
  if(matches.length>1){excluded.push({name:printedName,pdfPage:block.pdfPage,reason:'several SRD stat blocks with this name'});continue;}
  if(second?.required&&!matches.length){excluded.push({name:printedName,pdfPage:block.pdfPage,reason:'no SRD stat block with this name (no second source)'});continue;}
  const s=matches[0]??null;
  // The SRD name where there is one (Monster Manual IDs), else the printed name.
  const name=s?s.name:displayName(printedName);
  const id=config.bookId+'.'+slug(name);
  if(ids.has(id))throw Error('Duplicate creature id: '+id);
  ids.add(id);
  const page=book.pages[block.pdfPage-1];
  const texts=textsOf(block),typeLine=joinLines(block.typeLine.raw);
  const lines={'Size and Type':{text:citationText(block.typeLine.raw)}};
  for(const label of block.order)lines[label]=lineRecord(block.fields[label],label,block.pdfPage);
  const differences=s?compareWithSrd(texts,typeLine,s):[];
  // Reviewed corrections (text layer, misprints) change only the text the
  // statistics are read from; the cited lines stay as extracted.
  let statTexts={...texts};let statTypeLine=typeLine;
  for(const d of differences){
   const c=classifyDifference(d,id,config.srdComparison,usedReviewed);
   if(c)d.classification=c;
   if(c?.corrected!==undefined){if(d.line==='Size and Type')statTypeLine=c.corrected;else statTexts[d.line]=c.corrected;}
  }
  // Errata from the errata document change the lines the statistics are
  // read from, before parsing; rulings correct the lines as errata leave them.
  const docErrata=(config.errata||[]).filter(e=>e.target===id&&DOCUMENT_ERRATA_OPS.includes(e.op));
  let documentErrata=[];
  if(docErrata.length){
   const applied=applyDocumentErrata(statTexts,statTypeLine,docErrata,errataDocument,LINE_LABELS);
   statTexts=applied.texts;statTypeLine=applied.typeLine;documentErrata=applied.entries;
  }
  const classLevels=CLASS_LEVELS.test(name);
  const unexplained=differences.filter(d=>!d.classification);
  const read=reading(block);
  const reviews=(config.pageReviews||[]).filter(r=>r.creatures.includes(id));
  for(const r of reviews)usedReviews.add(r.id+' '+id);
  // Statistics, errata, checks and review reasons, from the texts the
  // statistics are read from. Run again when a DM ruling corrects a line.
  const evaluate=(statTexts,statTypeLine)=>{
   const {creature:stats,unparsed}=parseStatBlock(statTexts,statTypeLine);
   // Round-trip invariant: a parsed line that does not render back to its
   // text lost or changed part of a value.
   for(const m of roundTripMismatches(stats,statTexts))unparsed.push('round-trip: '+m.label);
   // Official errata on top of the printed (and SRD-compared) lines.
   const reasons=new Set();
   const errata=[];
   for(const e of (config.errata||[]).filter(x=>x.target===id&&!DOCUMENT_ERRATA_OPS.includes(x.op))){
    const applied=applyErratum(stats,e,errataBlocks,book);
    const entry={id:e.id,op:e.op,changes:applied.changes};
    if(applied.lines){entry.lines=applied.lines;entry.source=applied.sourcePage;}
    if(applied.notListed?.length){entry.skillsNotListed=applied.notListed;reasons.add(`errata skill not listed (${e.id})`);}
    if(e.interpretation){entry.interpretation=e.interpretation;reasons.add(`errata interpretation (${e.id})`);}
    errata.push(entry);
   }
   // Errata printed as text entries: their stat block parts (an added special
   // quality, a replaced special attack) are applied; the rest is noted.
   for(const t of (config.textErrata||[]).filter(x=>x.targets.includes(id)&&x.changes)){
    for(const ch of t.changes){
     const applied=applyTextChange(stats,ch,t.id);
     errata.push({id:t.id,op:ch.op,changes:applied.changes,...(applied.alreadyListed.length?{alreadyListed:applied.alreadyListed}:{})});
    }
   }
   // Senses and defenses follow the special qualities as errata leave them.
   if(errata.length){
    const again=[];
    Object.assign(stats,parseQualities(stats.specialQualities,again));
    for(const u of again)if(!unparsed.includes(u))unparsed.push(u);
   }
   const adjustments=(config.adjustments||[]).filter(a=>a.targets.includes(id));
   for(const a of adjustments)if(a.interpretation)reasons.add(`adjustment interpretation (${a.id})`);
   const checks=runCreatureChecks(stats,{classLevels,adjustments,edition:config.edition});
   const checkRecord={summary:checkSummary(checks),pass:checks.filter(c=>c.result==='pass').map(c=>c.id),flags:checks.filter(c=>c.result==='flag').map(({id,expected,actual,detail,adjustments})=>({id,expected,actual,detail,...(adjustments?{adjustments}:{})})),...(checkMode==='conversion-hints'?{hints:checks.filter(c=>c.result==='hint').map(({id,expected,actual,detail})=>({id,expected,actual,detail}))}:{}),skipped:checks.filter(c=>c.result==='skip').map(({id,detail})=>({id,detail}))};
   const adjusted=checks.filter(c=>c.adjustments).flatMap(c=>c.adjustments.map(a=>({check:c.id,adjustment:a.id,value:a.value})));
   if(adjusted.length)checkRecord.adjusted=adjusted;
   for(const d of unexplained)reasons.add(`SRD difference (${d.line})`);
   // Without a second source the printed text is verified by the second
   // reading, where it read every line of the block (A1; calibrated on
   // Monster Manual I, ARCANUM_CREATURE_DATA.md, Second reading). A line
   // that reads differently is a review reason of its own.
   if(!s){
    if(!read||read.notRead)reasons.add('no second source');
    // Without a second source, text cut after a caption is not covered.
    if(block.removed.some(r=>r.reason==='after a caption inside a field'))reasons.add('lines removed after a caption');
    // Where OCR of the page image read a line differently, the text layer
    // is in doubt.
    for(const d of read?.differs||[])reasons.add(`second reading differs (${d.line})`);
   }
   // What a page review found on the printed page is open until a ruling.
   for(const r of reviews)for(const f of r.findings||[])if(f.target===id)reasons.add(`page review finding (${f.line})`);
   for(const u of unparsed)reasons.add(`unparsed text (${unparsedLine(u)})`);
   for(const f of checkRecord.flags)reasons.add(`check flag (${f.id})`);
   // Without check rules for its edition a creature is not consistent.
   if(checkMode!=='rules')reasons.add(`no check rules for edition ${config.edition}`);
   return {stats,unparsed,errata,checks:checkRecord,reasons};
  };
  let ev=evaluate(statTexts,statTypeLine);
  // DM rulings on review reasons (campaign rulings): a ruling names the
  // review reasons it settles. "printed-stands" keeps the printed values;
  // "corrected" replaces lines of the text the statistics are read from, and
  // everything is evaluated again. A ruling that names a reason the build no
  // longer produces fails the build, so a ruling never outlives its question.
  const rulings=(config.rulings||[]).filter(r=>r.target===id);
  const settled=new Set();
  if(rulings.length){
   const first=ev.reasons;
   for(const r of rulings){
    usedRulings.add(r.id);
    for(const reason of r.reasons){
     if(!first.has(reason))throw Error('Ruling names a review reason that does not occur: '+r.id+' '+reason);
     if(settled.has(reason))throw Error('Review reason settled by two rulings: '+id+' '+reason);
     settled.add(reason);
    }
   }
   const corrected=rulings.filter(r=>r.decision==='corrected');
   if(corrected.length){
    const texts2={...statTexts};let typeLine2=statTypeLine;const seen=new Set();
    for(const r of corrected)for(const c of r.corrections){
     if(seen.has(c.line))throw Error('Line corrected twice by rulings: '+id+' '+c.line);
     seen.add(c.line);
     const current=c.line==='Size and Type'?typeLine2:texts2[c.line];
     if(current===undefined)throw Error('Ruling corrects a line the stat block does not have: '+r.id+' '+c.line);
     if(current===c.text)throw Error('Ruling correction does not change the line: '+r.id+' '+c.line);
     if(c.line==='Size and Type')typeLine2=c.text;else texts2[c.line]=c.text;
    }
    ev=evaluate(texts2,typeLine2);
    for(const r of corrected)for(const reason of r.reasons)if(ev.reasons.has(reason))throw Error('Ruling correction does not settle its review reason: '+r.id+' '+reason);
    for(const r of rulings.filter(x=>x.decision==='printed-stands'))for(const reason of r.reasons)if(!ev.reasons.has(reason))throw Error('Ruling names a review reason that a correction removed: '+r.id+' '+reason);
   }
  }
  const {stats,unparsed,errata}=ev;
  const record={
   id,name,heading,
   source:{bookId:config.bookId,pdfPage:block.pdfPage,printedPage:page.printedPage,extractedPageSha256:sha(page.text)},
   lines,
   // Completeness accounting (review item A1): the lines the block spans
   // and every removed line with its reason.
   extraction:{lines:block.lines,...(block.removed.length?{removed:block.removed.map(({text,pdfPage,reason})=>({text,pdfPage,reason}))}:{})}
  };
  if(read)record.secondReading=read;
  const extraPages=[...new Set(Object.values(lines).map(l=>l.pdfPage).filter(Boolean))];
  if(extraPages.length)record.source.continuedOn=extraPages.map(p=>({pdfPage:p,printedPage:book.pages[p-1].printedPage,extractedPageSha256:sha(book.pages[p-1].text)}));
  if(classLevels)record.classLevels=true;
  if(s){
   record.secondSource={kind:'srd',entryId:s.entryId,name:s.name,agreement:!differences.length?'match':unexplained.length?'differs':'explained'};
   if(differences.length)record.secondSource.differences=differences;
  }
  if(documentErrata.length||errata.length)record.errata=[...documentErrata,...errata];
  const textErrata=(config.textErrata||[]).filter(t=>t.targets.includes(id)).map(t=>t.heading);
  if(textErrata.length)record.textErrata=textErrata;
  record.statistics=stats;
  if(unparsed.length)record.unparsed=unparsed;
  record.checks=ev.checks;
  if(reviews.length)record.pageReviews=reviews.map(r=>{const findings=(r.findings||[]).filter(f=>f.target===id).map(({line,note})=>({line,note}));return {id:r.id,reviewedBy:r.reviewedBy,reviewed:r.reviewed,method:r.method,...(findings.length?{findings}:{})};});
  if(rulings.length)record.rulings=rulings.map(r=>({id:r.id,decision:r.decision,reasons:[...r.reasons].sort(),...(r.corrections?{corrections:r.corrections}:{}),...(r.exception?{exception:r.exception}:{}),decidedBy:r.decidedBy,...(r.recommendedBy?{recommendedBy:r.recommendedBy}:{}),decided:r.decided,issue:r.issue,rule:r.rule}));
  // Reasons a correction removed are gone from ev.reasons; reasons a
  // correction introduced are not settled and stay open.
  const open=[...ev.reasons].filter(x=>!settled.has(x));
  record.status=open.length?'review':rulings.length?'ruled':'consistent';
  if(open.length)record.reviewReasons=open.sort();
  // Verification facets (review item A1): what each kind of evidence says,
  // beside the single status.
  record.verification={
   extraction:block.removed.some(r=>r.reason==='after a caption inside a field')?'lines-removed-after-caption':'complete',
   parse:unparsed.length?'unparsed':'complete',
   roundTrip:unparsed.some(u=>u.startsWith('round-trip: '))?'fail':'pass',
   checks:ev.checks.flags.length?'flag':ev.checks.hints?'hints':'pass',
   secondSource:s?record.secondSource.agreement:'none',
   secondReading:!read?'none':read.differs?'differs':read.notRead?'partial':'agree',
   pageReview:!reviews.length?'none':record.pageReviews.some(x=>x.findings)?'findings':'reviewed',
   rulings:!rulings.length?'none':open.length?'some':'all'
  };
  creatures.push(record);
 }
 // Every errata target must be a pilot creature or be listed as out of
 // scope with a reason; an unknown target fails the build.
 const outOfScope=new Map((config.outOfScope||[]).map(o=>[o.target,o.reason]));
 const usedOutOfScope=new Set();
 const target=(t,what)=>{
  if(ids.has(t)){if(outOfScope.has(t))throw Error('Out-of-scope target is a pilot creature: '+t);return true;}
  if(!outOfScope.has(t))throw Error('Unknown '+what+' target (not a pilot creature and not listed as out of scope): '+t);
  usedOutOfScope.add(t);return false;
 };
 for(const e of config.errata||[])if(!target(e.target,'errata'))excluded.push({name:e.target,pdfPage:null,reason:'errata target out of scope ('+e.id+'): '+outOfScope.get(e.target)});
 for(const t of config.textErrata||[])for(const x of t.targets)if(!target(x,'text errata'))excluded.push({name:x,pdfPage:null,reason:'text errata target out of scope ('+t.heading+'): '+outOfScope.get(x)});
 for(const o of config.outOfScope||[])if(!usedOutOfScope.has(o.target))throw Error('Out-of-scope entry that no erratum targets: '+o.target);
 for(const p of srdProblems)excluded.push({name:p.heading,pdfPage:null,reason:'SRD table not read as a stat block ('+p.entryId+'): '+p.reason});
 for(const a of config.adjustments||[])for(const target of a.targets)if(!ids.has(target))throw Error('Adjustment target outside the pilot: '+a.id+' '+target);
 for(const r of config.srdComparison?.reviewed||[])if(!usedReviewed.has(r))throw Error('Reviewed SRD difference that no longer occurs: '+r.target+' '+r.line);
 for(const r of config.pageReviews||[])for(const c of r.creatures)if(!usedReviews.has(r.id+' '+c))throw Error('Page review names a creature that is not in the book file: '+r.id+' '+c);
 for(const r of config.rulings||[])if(!usedRulings.has(r.id))throw Error('Ruling target outside the pilot: '+r.id+' '+r.target);
 creatures.sort((a,b)=>a.source.pdfPage-b.source.pdfPage||(a.id<b.id?-1:1));
 const count=f=>creatures.filter(f).length;
 const summary={
  statBlocksFound:blocks.length+skipped.length,
  singleColumnRead:blocks.length,
  skipped:Object.fromEntries([...new Set(skipped.map(s=>s.reason))].sort().map(r=>[r,skipped.filter(s=>s.reason===r).length])),
  creatures:creatures.length,
  noSecondSource:excluded.filter(e=>/no SRD stat block/.test(e.reason)).length+count(c=>!c.secondSource),
  secondSourceMatch:count(c=>c.secondSource?.agreement==='match'),
  secondSourceExplained:count(c=>c.secondSource?.agreement==='explained'),
  secondSourceDiffers:count(c=>c.secondSource?.agreement==='differs'),
  errataApplied:count(c=>c.errata),
  textErrataNoted:count(c=>c.textErrata),
  consistent:count(c=>c.status==='consistent'),
  review:count(c=>c.status==='review'),
  ruled:count(c=>c.status==='ruled'),
  verification:Object.fromEntries(Object.keys(creatures[0]?.verification||{}).map(k=>[k,Object.fromEntries([...new Set(creatures.map(c=>c.verification[k]))].sort().map(v=>[v,count(c=>c.verification[k]===v)]))])),
  checks:{pass:creatures.reduce((s,c)=>s+c.checks.summary.pass,0),flag:creatures.reduce((s,c)=>s+c.checks.summary.flag,0),skip:creatures.reduce((s,c)=>s+c.checks.summary.skip,0)}
 };
 return {
  schemaVersion:CREATURE_SCHEMA_VERSION,kind:'creature-data',bookId:config.bookId,edition:config.edition,format:config.format,
  generatedBy:'scripts/creatures/build-creatures.mjs',
  inputs:{import:importPath(config.bookId),book:'public/books/'+config.bookId+'.json',...(config.errataDocument?{errataDocument:errataDocumentPath(config.errataDocument.id)}:{}),...(second?{secondSource:'public/compendium.json (Revised 3.5 SRD)'}:{}),checkRules:'src/rules-data/creature-checks.json'},
  precedence:config.precedence.rule,
  checkRules:{ruleSet:creatureCheckRules.ruleSet,mode:checkMode},
  summary,creatures,excluded
 };
}

// Every book with an import file, in a stable order.
export async function listCreatureBooks(root=new URL('../../',import.meta.url)){
 const files=await readdir(new URL(CREATURE_DIR,root));
 return files.filter(f=>f.endsWith('-import.json')).map(f=>f.slice(0,-'-import.json'.length)).sort();
}
export async function loadCreatureInputs(bookId,root=new URL('../../',import.meta.url)){
 const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
 const config=await read(importPath(bookId));
 if(config.bookId!==bookId)throw Error(`Import file ${importPath(bookId)} names book ${config.bookId}.`);
 // The second reading is optional: a book without one gets facet none.
 const secondReading=await read(secondReadingPath(bookId)).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 const errataDocument=config.errataDocument?await read(errataDocumentPath(config.errataDocument.id)):null;
 return {config,book:await read('public/books/'+bookId+'.json'),compendium:config.secondSource?await read('public/compendium.json'):null,secondReading,errataDocument};
}
export const serializeCreatureFile=data=>JSON.stringify(data,null,1)+'\n';

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const root=new URL('../../',import.meta.url);
 const at=process.argv.indexOf('--book');
 const books=at>0?[process.argv[at+1]]:await listCreatureBooks(root);
 for(const bookId of books){
  const data=buildCreatureFile(await loadCreatureInputs(bookId,root));
  const text=serializeCreatureFile(data),out=outputPath(bookId);
  if(process.argv.includes('--check')){
   const current=await readFile(new URL(out,root),'utf8').catch(()=>null);
   if(current!==text){console.error(out+' is out of date: run node scripts/creatures/build-creatures.mjs and review the diff.');process.exitCode=1;}
   else console.log(out+' matches its sources: '+data.summary.creatures+' creatures.');
  }else{
   await writeFile(new URL(out,root),text);
   console.log(out+': '+JSON.stringify(data.summary));
  }
 }
}

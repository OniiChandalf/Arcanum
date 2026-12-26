// Calibration of the second reading on a book with an SRD second source
// (review item A1 of CRE-007): the SRD comparison is the ground truth for
// what the text layer got right, so it shows how often OCR reads a correct
// line differently (noise) and whether OCR finds the lines where the text
// layer is known to be wrong (reviewed "text-layer" differences).
//
//   node scripts/creatures/calibrate-second-reading.mjs [--book monster-manual]
//
// Needs src/rules-data/second-readings/<bookId>.json (scripts/second-reading.py).
// Prints a report; writes nothing. A second build keeps the creatures without
// an SRD stat block, to try the no-second-source path on the same book.
import {buildCreatureFile,loadCreatureInputs,EXTRACTORS} from './build-creatures.mjs';
import {citationText} from '../../src/engine/creature-statblock.js';
import {compareReading} from '../../src/engine/second-reading.js';

const at=process.argv.indexOf('--book');
const bookId=at>0?process.argv[at+1]:'monster-manual';
const inputs=await loadCreatureInputs(bookId);
if(!inputs.secondReading)throw Error('No second reading for '+bookId+': run scripts/second-reading.py first.');
if(!inputs.config.secondSource)throw Error('Calibration needs a book with a second source.');

const data=buildCreatureFile(inputs);
const pct=(n,d)=>d?(100*n/d).toFixed(2)+' %':'–';
const out=[];
const facet=k=>Object.entries(data.summary.verification[k]).map(([v,n])=>v+' '+n).join(', ');
out.push(`# Second reading calibration: ${bookId}`,'',`Creatures: ${data.creatures.length}; second reading facet: ${facet('secondReading')}.`,'');

// Page lines per field, from the reader (the record keeps only the total).
const {blocks}=EXTRACTORS[inputs.config.format](inputs.book,inputs.config.creaturePages);
const blockKey=(pdfPage,typeLine)=>pdfPage+'|'+typeLine;
const linesPerField=new Map(blocks.map(b=>[blockKey(b.pdfPage,citationText(b.typeLine.raw)),Object.fromEntries([['Size and Type',b.typeLine.refs],...b.order.map(l=>[l,b.fields[l].refs])].map(([l,refs])=>[l,refs.reduce((n,r)=>n+r.at.length,0)]))]));

// 1. Noise: page lines of fields the SRD confirms (no SRD difference on the field).
let confirmed=0,noise=0,noiseNumbers=0;const examples=[];
for(const c of data.creatures){
 if(!c.secondReading)continue;
 const srdDiffers=new Set((c.secondSource?.differences||[]).map(d=>d.line));
 const perField=linesPerField.get(blockKey(c.source.pdfPage,c.lines['Size and Type'].text));
 if(!perField)throw Error('No block for '+c.id);
 for(const [label,n] of Object.entries(perField))if(!srdDiffers.has(label))confirmed+=n;
 for(const d of c.secondReading.differs||[])if(!srdDiffers.has(d.line)){noise++;if(d.kind==='numbers')noiseNumbers++;if(examples.length<40)examples.push(`${c.id} · ${d.line} · p. ${d.pdfPage}: "${d.text}" read "${d.read}" (${d.kind})`);}
}
out.push('## OCR differences on lines the SRD confirms','',`${noise} of ${confirmed} page lines (${pct(noise,confirmed)}); ${noiseNumbers} of them in digits, signs or slashes (${pct(noiseNumbers,confirmed)}).`,'');
for(const e of examples)out.push('- '+e);
if(noise>examples.length)out.push(`- … ${noise-examples.length} more`);
out.push('');

// 2. Detection: SRD differences by their reviewed kind; did OCR read the line differently?
out.push('## SRD differences: did the second reading differ on the same line?','','| Kind | Lines | OCR differs |','|---|---|---|');
const byKind={};const detail=[];
for(const c of data.creatures)for(const d of c.secondSource?.differences||[]){
 const kind=d.classification?.kind||(d.classification?'editorial':'unexplained');
 const hit=(c.secondReading?.differs||[]).filter(x=>x.line===d.line);
 (byKind[kind]??={n:0,hit:0}).n++;
 if(hit.length)byKind[kind].hit++;
 if(['text-layer','printing'].includes(kind))detail.push(`${c.id} · ${d.line} (${kind}): text layer "${d.printed}"; OCR ${hit.length?hit.map(h=>'"'+h.read+'"').join(', '):'agrees with the text layer'}`);
}
for(const [k,v] of Object.entries(byKind).sort())out.push(`| ${k} | ${v.n} | ${v.hit} |`);
out.push('');
for(const d of detail)out.push('- '+d);
out.push('');

// 3. Sensitivity: invented text layer errors on the lines the SRD confirms.
// Each digit of such a line is replaced in turn by every other digit, and
// each sign by the other sign or dropped; the changed line is compared with
// what OCR read. A change the comparison does not notice would be a text
// layer error the second reading cannot find (it can only happen where OCR
// misread that very character the same way).
{
 const pages=new Map(inputs.secondReading.pages.map(p=>[p.pdfPage,p]));
 const textLines=n=>inputs.book.pages[n-1].text.split('\n').map(l=>l.trim()).filter(Boolean);
 const creatures=new Map(data.creatures.map(c=>[blockKey(c.source.pdfPage,c.lines['Size and Type'].text),c]));
 let digits=0,digitsMissed=0,signs=0,signsMissed=0;const missed=new Map();
 for(const b of blocks){
  const c=creatures.get(blockKey(b.pdfPage,citationText(b.typeLine.raw)));
  if(!c)continue;
  const srdDiffers=new Set((c.secondSource?.differences||[]).map(d=>d.line));
  if(!c.secondSource)continue;
  for(const [label,refs] of [['Size and Type',b.typeLine.refs],...b.order.map(l=>[l,b.fields[l].refs])]){
   if(srdDiffers.has(label))continue;
   for(const r of refs)for(const at of r.at){
    const text=textLines(r.pdfPage)[at],got=pages.get(r.pdfPage)?.lines[at];
    if(!got||compareReading(text,got.read).result!=='agree')continue;
    for(let i=0;i<text.length;i++){
     const ch=text[i];
     const variants=/[0-9]/.test(ch)?[...'0123456789'].filter(d=>d!==ch):ch==='+'?['–','']:/[–-]/.test(ch)&&/[0-9]/.test(text[i+1]||'')?['+','']:[];
     for(const v of variants){
      const changed=text.slice(0,i)+v+text.slice(i+1);
      const found=compareReading(changed,got.read).result==='differs';
      if(/[0-9]/.test(ch)){digits++;if(!found)digitsMissed++;}else{signs++;if(!found)signsMissed++;}
      if(!found){const k=`"${ch}" as "${v}"`;const m=missed.get(k)||{n:0,lines:new Set()};m.n++;if(m.lines.size<3)m.lines.add(`${c.id} · ${label} · p. ${r.pdfPage}: "${text}" read ${got.read.map(t=>'"'+t+'"').join(' and ')}`);missed.set(k,m);}
     }
    }
   }
  }
 }
 out.push('## Invented text layer errors on lines the SRD confirms','',`Digit changes: ${digits-digitsMissed} of ${digits} found (${pct(digits-digitsMissed,digits)}); sign changes: ${signs-signsMissed} of ${signs} found (${pct(signs-signsMissed,signs)}).`,'');
 for(const [k,m] of [...missed].sort((a,b)=>b[1].n-a[1].n)){out.push(`- not found: ${k}, ${m.n} times; for example:`);for(const l of m.lines)out.push('  - '+l);}
 out.push('');
}

// 4. The no-second-source path on the same book.
const loose=buildCreatureFile({...inputs,config:{...inputs.config,secondSource:{kind:inputs.config.secondSource.kind}}});
const without=loose.creatures.filter(c=>!c.secondSource);
const counts={};for(const c of without)counts[c.verification.secondReading]=(counts[c.verification.secondReading]||0)+1;
const statuses={};for(const c of without)statuses[c.status]=(statuses[c.status]||0)+1;
out.push('## Creatures without an SRD stat block','',`${without.length} creatures; second reading: ${Object.entries(counts).map(([k,n])=>k+' '+n).join(', ')||'none'}; status: ${Object.entries(statuses).map(([k,n])=>k+' '+n).join(', ')}.`,'');
for(const c of without.filter(c=>c.reviewReasons))out.push(`- ${c.id}: ${c.reviewReasons.join('; ')}`);
for(const c of without)for(const d of c.secondReading?.differs||[])out.push(`- ${c.id} · ${d.line} · p. ${d.pdfPage}: "${d.text}" read "${d.read}" (${d.kind})`);
console.log(out.join('\n'));

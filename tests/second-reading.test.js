import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {normalizeReading,ocrFigures,compareReading,validateSecondReading} from '../src/engine/second-reading.js';
import {buildCreatureFile,loadCreatureInputs} from '../scripts/creatures/build-creatures.mjs';
import {validateCreatureFile,validateCreatureRecord} from '../src/engine/creatures.js';

// Second reading (review item A1 of CRE-007): OCR of the page image,
// compared line by line with the text layer.
const repo=fileURLToPath(new URL('..',import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
const inputs=await loadCreatureInputs('monster-manual');
const pageLines=n=>inputs.book.pages[n-1].text.split('\n').map(l=>l.trim()).filter(Boolean);
const HEX='0'.repeat(64);
// A second reading whose two passes read every line of the given pages as the text layer has it.
function reading(pages,change=()=>{}){
 const file={schemaVersion:2,kind:'second-reading',bookId:'monster-manual',generatedBy:'test',
  method:{renderer:'test',dpi:[300,400],ocr:'test',language:'eng',languageDataSha256:HEX,pageSegmentation:'3'},
  source:{sha256:HEX,pages:334},
  pages:pages.map(n=>({pdfPage:n,extractedPageSha256:sha(inputs.book.pages[n-1].text),lines:pageLines(n).map(t=>({read:[t,t],conf:[90,90]}))}))};
 change(file);
 return file;
}
const config={schemaVersion:1,kind:'creature-import',bookId:'monster-manual',edition:'3.5',format:'classic-3.5',scope:'test',creaturePages:{first:9,last:11},precedence:inputs.config.precedence,rulings:[]};

test('typesetting is not a difference; digits and signs are', ()=>{
 assert.equal(normalizeReading('18 (–1 size), flat‑footed — ½ ×2 ’'),"18 (-1 size), flat-footed - 1⁄2 x2 '");
 assert.deepEqual(compareReading('Level Adjustment: —',['Level Adjustment: -']),{result:'agree'});
 assert.deepEqual(compareReading('Base Attack/Grapple: +3/+12',['Base Attack/ Grapple: +3/ +12']),{result:'agree'});
 assert.deepEqual(compareReading('Hit Dice: 3d10+12 (28 hp)',['Hit Dice: 3d10+12 (23 hp)']),{result:'differs',kind:'numbers'});
 assert.deepEqual(compareReading('Initiative: –1',['Initiative: +1']),{result:'differs',kind:'numbers'});
 assert.deepEqual(compareReading('Feats: Alertness',['Feats: Alertncss']),{result:'differs',kind:'text'});
 assert.deepEqual(compareReading('Feats: Alertness',null),{result:'not-read'});
});

test('what the calibration showed is not a difference: figures, labels, marks, bonus feats', ()=>{
 // Old-style figures read as letters (Monster Manual calibration, 26 Dec 2026).
 assert.equal(ocrFigures('Hit Dice: 1dé (3 hp), 1dé6, 1d6é, 2ds'),'Hit Dice: 1d6 (3 hp), 1d6, 1d6, 2d8');
 assert.equal(ocrFigures('3rd-Sth level, 6th-sth, 2-1/2 ft./o ft.'),'3rd-5th level, 6th-8th, 2-1/2 ft./0 ft.');
 assert.deepEqual(compareReading('Hit Dice: 1d6 (3 hp)',['Hit Dice: 1dé (3 hp)']),{result:'agree'});
 // A different digit still differs.
 assert.deepEqual(compareReading('Hit Dice: 1d6 (3 hp)',['Hit Dice: 1ds (3 hp)']),{result:'differs',kind:'numbers'});
 // A label whose first letter OCR lost or lowercased.
 assert.deepEqual(compareReading('Saves: Fort +8, Ref +2, Will +4',['aves: Fort +8, Ref +2, Will +4']),{result:'agree'});
 assert.deepEqual(compareReading('Saves: Fort +8, Ref +2, Will +4',['saves: Fort +8, Ref +2, Will +4']),{result:'agree'});
 assert.deepEqual(compareReading('Saves: Fort +8, Ref +2, Will +4',['aves: Fort +8, Ref +2, Will +1']),{result:'differs',kind:'numbers'});
 // Marks at the line ends; the hyphen of a broken word; but a leading minus sign counts.
 assert.deepEqual(compareReading('Armor Class: 17 (+1 size, +3 natu-',['Armor Class: 17 (+1 size, +3 natu- _ |']),{result:'agree'});
 assert.deepEqual(compareReading('Armor Class: 17 (+1 size, +3 natu-',['Armor Class: 17 (+1 size, +3 natu']),{result:'agree'});
 // A rule read as dashes after the line is not stripped: a dash may be a value.
 assert.equal(compareReading('Armor Class: 17 (+1 size, +3 natu-',['Armor Class: 17 (+1 size, +3 natu- ——_—']).result,'differs');
 assert.deepEqual(compareReading('–1 melee (1d4)',['1 melee (1d4)']),{result:'differs',kind:'numbers'});
 // A dash at the line end can be a value: kept.
 assert.deepEqual(compareReading('Base Attack/Grapple: +0/—',['Base Attack/Grapple: +0/']),{result:'differs',kind:'numbers'});
 assert.deepEqual(compareReading('Level Adjustment:',['Level Adjustment: —']),{result:'differs',kind:'numbers'});
 // The bonus feat superscript B; quotes read as asterisks; an asterisk lost is text.
 assert.deepEqual(compareReading('Feats: Power AttackB, Cleave',['Feats: Power Attack®, Cleave']),{result:'agree'});
 assert.deepEqual(compareReading('Hide +6*',['Hide +6"']),{result:'agree'});
 assert.deepEqual(compareReading('Hide +6*',['Hide +6']),{result:'differs',kind:'text'});
});

test('passes: one agreeing pass is enough; numbers differ only when every pass differs in them', ()=>{
 assert.deepEqual(compareReading('Will +1',['Will +4','Will +1']),{result:'agree'});
 assert.deepEqual(compareReading('Will +1',['Will +4','Will +4']),{result:'differs',kind:'numbers'});
 assert.deepEqual(compareReading('Will +1',['Will +4','Wil +1']),{result:'differs',kind:'text'});
 assert.deepEqual(compareReading('Will +1',[]),{result:'differs',kind:'numbers'});
});

test('the second reading file is validated against the reader file', ()=>{
 assert.deepEqual(validateSecondReading(reading([9,10]),inputs.book),[]);
 assert.ok(validateSecondReading(reading([9],f=>f.pages[0].lines.pop()),inputs.book).some(e=>/lines, the reader file page has/.test(e)));
 assert.ok(validateSecondReading(reading([9],f=>{f.pages[0].lines[0]={ocr:1};}),inputs.book).some(e=>/: lines/.test(e)));
 // Every line has one reading and one confidence per pass.
 assert.ok(validateSecondReading(reading([9],f=>{f.pages[0].lines[0]={read:['x'],conf:[90]};}),inputs.book).some(e=>/: lines/.test(e)));
 assert.ok(validateSecondReading(reading([9],f=>{f.pages[0].lines[0].extra=1;}),inputs.book).some(e=>/: lines/.test(e)));
 assert.ok(validateSecondReading(reading([9],f=>{f.method.dpi=[300,300];}),inputs.book).includes('second reading: method'));
 assert.deepEqual(validateSecondReading(reading([9],f=>{f.schemaVersion=1;}),inputs.book),['second reading: schema']);
 assert.ok(validateSecondReading(reading([9],f=>{f.pages.push(f.pages[0]);}),inputs.book).some(e=>/page 9/.test(e)));
 assert.ok(validateSecondReading(reading([9],f=>{delete f.method.dpi;}),inputs.book).includes('second reading: method'));
 assert.deepEqual(validateSecondReading({kind:'x'}),['second reading: schema']);
});

test('the build compares every stat block line with the second reading', ()=>{
 const plain=buildCreatureFile({book:inputs.book,compendium:null,config});
 assert.ok(plain.creatures.every(c=>c.verification.secondReading==='none'&&c.secondReading===undefined));
 // Read as printed: every line agrees.
 const same=buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([9,10,11,12])});
 assert.deepEqual(validateCreatureFile(same),[]);
 for(const c of same.creatures){
  assert.equal(c.verification.secondReading,'agree');
  assert.equal(c.secondReading.lines,c.extraction.lines-(c.extraction.removed||[]).length);
  assert.ok(!(c.reviewReasons||[]).some(r=>r.startsWith('second reading')));
  // Every line read and agreeing: the second reading stands in for the
  // missing second source.
  assert.ok(!(c.reviewReasons||[]).includes('no second source'),c.id);
  assert.equal(c.verification.secondSource,'none');
 }
 assert.ok(plain.creatures.every(c=>c.reviewReasons.includes('no second source')));
 // One digit read differently: the line is listed, with a review reason.
 const first=same.creatures[0],page=first.source.pdfPage;
 const hd=pageLines(page).findIndex(l=>l.startsWith('Hit Dice:')&&l.includes(first.lines['Hit Dice'].text));
 const changed=buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([9,10,11,12],f=>{
  const p=f.pages.find(x=>x.pdfPage===page);const t=p.lines[hd].read[0].replace(/\d(?=\D*$)/,d=>String((+d+1)%10));p.lines[hd]={read:[t,t],conf:[60,60]};})});
 assert.deepEqual(validateCreatureFile(changed),[]);
 const c=changed.creatures.find(x=>x.id===first.id);
 assert.equal(c.verification.secondReading,'differs');
 assert.deepEqual(c.secondReading.differs.map(d=>[d.line,d.kind]),[['Hit Dice','numbers']]);
 assert.equal(c.secondReading.differs[0].read.length,2);
 assert.ok(c.reviewReasons.includes('second reading differs (Hit Dice)'));
 assert.ok(!c.reviewReasons.includes('no second source'));
 // A line without a text layer match is not read: partial.
 const partial=buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([9,10,11,12],f=>{f.pages.find(x=>x.pdfPage===page).lines[hd]=null;})});
 const p=partial.creatures.find(x=>x.id===first.id);
 assert.equal(p.verification.secondReading,'partial');assert.equal(p.secondReading.notRead,1);
 assert.ok(p.reviewReasons.includes('no second source'),'a line not read leaves the text unverified');
 // A page the reading does not cover: none for its creatures.
 const some=buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([page])});
 assert.ok(some.creatures.some(x=>x.verification.secondReading==='none'));
 // Facet and record must agree; a reading made from other page text stops the build.
 const wrong=structuredClone(c);wrong.verification.secondReading='agree';
 assert.ok(validateCreatureRecord(wrong,'monster-manual').some(e=>/facet secondReading/.test(e)));
 assert.throws(()=>buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([9],f=>{f.pages[0].extractedPageSha256='1'.repeat(64);})}),/another page text/);
 assert.throws(()=>buildCreatureFile({book:inputs.book,compendium:null,config,secondReading:reading([9],f=>{f.bookId='monster-manual-iii';})}),/another book/);
});

test('with an SRD second source, a second reading difference is recorded but not a review reason', ()=>{
 const pages=Array.from({length:inputs.config.creaturePages.last-inputs.config.creaturePages.first+2},(_,k)=>inputs.config.creaturePages.first+k);
 const data=buildCreatureFile({...inputs,secondReading:reading(pages,f=>{
  for(const p of f.pages)p.lines=p.lines.map(l=>({...l,read:l.read.map(t=>t.replace(/hp\)/,'hq)'))}));})}).creatures;
 assert.equal(data.length,269);
 for(const c of data.filter(c=>c.lines['Hit Dice'].text.includes('hp)'))){
  assert.equal(c.verification.secondReading,'differs');
  assert.ok(!(c.reviewReasons||[]).some(r=>r.startsWith('second reading')));
 }
});

// scripts/second-reading.py on an invented page. Needs the pinned book
// toolchain (PyMuPDF, Tesseract with English data); skipped without it.
const pin=JSON.parse(fs.readFileSync(path.join(repo,'scripts/build/book-toolchain.json'),'utf8'));
const probe=spawnSync('python3',['-I','-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('a',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\nprint(json.dumps(m.installed_toolchain()))`,path.join(repo,'scripts/add-book.py')],{encoding:'utf8'});
const installed=probe.status===0?JSON.parse(probe.stdout):null;
const skip=!installed||['pymupdf','mupdf','tesseract'].some(k=>installed[k]!==pin[k])||installed.tesseractData.eng!==pin.tesseractData.eng?'the pinned book toolchain is not installed (see scripts/build/book-toolchain.json)':false;

test('OCR of a rendered page lands on the text layer lines it belongs to', {skip}, ()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-reading-')),pdf=path.join(dir,'page.pdf');
 try{
  let run=spawnSync('python3',['-I',path.join(repo,'tests/helpers/make-statblock-page.py'),pdf],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  const script=`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('s',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\nimport pymupdf\nd=pymupdf.open(sys.argv[2]);text=m.clean(d[0].get_text('text'));d.close()\nprint(json.dumps({'text':text,'page':m.read_page(sys.argv[2],1,text)}))`;
  run=spawnSync('python3',['-I','-c',script,path.join(repo,'scripts/second-reading.py'),pdf],{encoding:'utf8',timeout:120000});
  assert.equal(run.status,0,run.stderr);
  const {text,page}=JSON.parse(run.stdout);
  const lines=text.split('\n').map(l=>l.trim()).filter(Boolean);
  assert.equal(page.lines.length,lines.length);
  assert.equal(page.linesWithoutLayerMatch,undefined);
  // Every line, in both columns, is read at its own place.
  const results=lines.map((l,i)=>compareReading(l,page.lines[i]?.read).result);
  // Each pass on its own reads every line too.
  for(const k of [0,1])assert.deepEqual(lines.filter((l,i)=>compareReading(l,[page.lines[i].read[k]]).result!=='agree'),[],'pass '+k);
  assert.deepEqual(results.filter(r=>r!=='agree'),[],JSON.stringify(page.lines));
  assert.equal(page.extractedPageSha256,sha(text));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('every stat block line keeps its place on the page', async()=>{
 const {extractClassicStatBlocks}=await import('../scripts/creatures/extract-classic.mjs');
 const {blocks}=extractClassicStatBlocks(inputs.book,inputs.config.creaturePages);
 let joined=0;
 for(const b of blocks){
  const refs=[...b.typeLine.refs,...b.order.flatMap(l=>b.fields[l].refs)];
  assert.equal(refs.length+b.removed.length,b.lines,'page '+b.pdfPage);
  const seen=new Set();
  for(const r of [...refs,...b.removed]){
   for(const at of r.at){
    const key=r.pdfPage+':'+at;
    assert.ok(!seen.has(key),key);seen.add(key);
    assert.ok(at<pageLines(r.pdfPage).length);
   }
   if(r.at.length===2)joined++;
  }
  // The first page line of each field starts with its printed label.
  for(const l of b.order)assert.ok(pageLines(b.fields[l].refs[0].pdfPage)[b.fields[l].refs[0].at[0]].startsWith((b.fields[l].printedLabel||l).split(' ')[0]),b.pdfPage+' '+l);
  for(const x of b.removed)assert.equal(pageLines(x.pdfPage)[x.at[0]],x.text);
 }
 assert.ok(joined>0);
});

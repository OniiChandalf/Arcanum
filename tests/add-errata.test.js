import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// scripts/add-errata.py reads the page text of a registered official errata
// document (a member of the collected errata archive) into
// public/books/<errata id>.json, and the line reading of scripts/extract-books.py
// drops space glyphs that take no room on the page (SRC-009, SRC-010). The
// tests run on an invented archive in a scratch repository layout and need the
// pinned toolchain; they are skipped, with the reason, where it is missing.
const repo=fileURLToPath(new URL('..',import.meta.url));
const addErrata=path.join(repo,'scripts/add-errata.py');
const extractBooks=path.join(repo,'scripts/extract-books.py');
const pin=JSON.parse(fs.readFileSync(path.join(repo,'scripts/build/book-toolchain.json'),'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

function installedToolchain(){
 const probe=`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('add_book',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\nprint(json.dumps(m.installed_toolchain()))`;
 const run=spawnSync('python3',['-I','-c',probe,path.join(repo,'scripts/add-book.py')],{encoding:'utf8'});
 return run.status===0?JSON.parse(run.stdout):null;
}
const installed=installedToolchain();
const skip=!installed?'python3 is not available':
 ['python','pymupdf','mupdf','tesseract'].some(k=>installed[k]!==pin[k])||installed.tesseractData.eng!==pin.tesseractData.eng?
 'the pinned book toolchain is not installed (see scripts/build/book-toolchain.json)':false;

function archive(dir,name,...flags){
 const file=path.join(dir,name);
 const run=spawnSync('python3',['-I',path.join(repo,'tests/helpers/make-synthetic-errata.py'),file,'T_Errata.pdf',...flags],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return file;
}
// The member's bytes, read from the stored or deflated zip entry.
function member(file){
 const zip=fs.readFileSync(file);
 for(let at=0;at<zip.length-4;at++){
  if(zip.readUInt32LE(at)!==0x04034b50)continue;
  const method=zip.readUInt16LE(at+8),size=zip.readUInt32LE(at+18),nameLength=zip.readUInt16LE(at+26),extra=zip.readUInt16LE(at+28);
  const name=zip.toString('utf8',at+30,at+30+nameLength),start=at+30+nameLength+extra,data=zip.subarray(start,start+size);
  if(name.endsWith('T_Errata.pdf'))return method===8?zlib.inflateRawSync(data):data;
 }
 throw Error('member not found');
}

function scratch(t,{record={}}={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-add-errata-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const zip=archive(root,'errata.zip');
 const write=(file,text)=>{fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),text);};
 write('scripts/build/book-toolchain.json',JSON.stringify(pin,null,2));
 const errata={id:'synthetic-errata',title:'Synthetic errata',sha256:sha(member(zip)),archiveSha256:sha(fs.readFileSync(zip)),member:'T_Errata.pdf',...record};
 write('src/rules-data/sourcebook-registry.json',JSON.stringify({schemaVersion:1,sources:[{id:'synthetic-bestiary',title:'Synthetic Bestiary',system:'Dungeons & Dragons',edition:'3.5',sourceKind:'rulebook-or-supplement',pdfs:[],errata:[errata]}]},null,2));
 const run=(archivePath=zip)=>spawnSync('python3',['-I',addErrata,'--root',root,'--book','synthetic-bestiary','--errata','synthetic-errata','--archive',archivePath],{encoding:'utf8',timeout:120000});
 const target=path.join(root,'public/books/synthetic-errata.json');
 return {root,zip,run,target,read:()=>fs.readFileSync(target,'utf8')};
}

test('a registered errata document is read into page text with its provenance; a rerun changes nothing',{skip},t=>{
 const s=scratch(t),run=s.run();
 assert.equal(run.status,0,run.stderr);
 assert.match(run.stdout,/ADD public\/books\/synthetic-errata.json: 2 pages/);
 const doc=JSON.parse(s.read());
 assert.deepEqual([doc.id,doc.kind,doc.bookId,doc.pages.length],['synthetic-errata','errata-document','synthetic-bestiary',2]);
 assert.match(doc.pages[0].text,/Changes to the stat block for the gray testling:\nInitiative: \+3/);
 assert.deepEqual(doc.pages.map(p=>[p.pdfPage,p.printedPage]),[[1,1],[2,2]]);
 assert.equal(doc.build.source.member,'T_Errata.pdf');
 assert.equal(doc.build.source.archiveSha256,sha(fs.readFileSync(s.zip)));
 assert.deepEqual(Object.keys(doc.build.code),['scripts/add-errata.py','scripts/add-book.py','scripts/extract-books.py']);
 const before=s.read(),again=s.run();
 assert.equal(again.status,0,again.stderr);
 assert.match(again.stdout,/NOOP/);
 assert.equal(s.read(),before);
 // Other page text is never written over the file.
 const changed=JSON.parse(before);changed.pages[1].text='edited';
 fs.writeFileSync(s.target,JSON.stringify(changed));
 const refused=s.run();
 assert.equal(refused.status,2);
 assert.match(refused.stderr,/exists with different content/);
});

test('an archive or member that does not match the errata record is refused before extraction',{skip},t=>{
 const other=scratch(t,{record:{archiveSha256:'0'.repeat(64)}}).run();
 assert.equal(other.status,2);assert.match(other.stderr,/is not the registered archive/);
 const wrongMember=scratch(t,{record:{sha256:'0'.repeat(64)}}).run();
 assert.equal(wrongMember.status,2);assert.match(wrongMember.stderr,/differs from the errata record/);
 const s=scratch(t,{record:{member:'Missing.pdf'}}),missing=s.run();
 assert.equal(missing.status,2);assert.match(missing.stderr,/0 members named Missing.pdf/);
 assert.equal(fs.existsSync(s.target),false);
 const t2=scratch(t),unknown=spawnSync('python3',['-I',addErrata,'--root',t2.root,'--book','synthetic-bestiary','--errata','nope','--archive',t2.zip],{encoding:'utf8'});
 assert.equal(unknown.status,2);assert.match(unknown.stderr,/not an errata record/);
});

test('an errata page without a text layer is refused',{skip},t=>{
 const s=scratch(t);
 const empty=archive(s.root,'empty.zip','--empty-page');
 const registry=path.join(s.root,'src/rules-data/sourcebook-registry.json');
 const r=JSON.parse(fs.readFileSync(registry,'utf8'));
 Object.assign(r.sources[0].errata[0],{sha256:sha(member(empty)),archiveSha256:sha(fs.readFileSync(empty))});
 fs.writeFileSync(registry,JSON.stringify(r));
 const run=s.run(empty);
 assert.equal(run.status,2);assert.match(run.stderr,/almost no text layer/);
});

// line_chars on invented character boxes: x0 and x1 of each glyph.
function lineText(glyphs,dir=[1,0]){
 const line={dir,spans:[{chars:glyphs.map(([c,x0,x1])=>({c,bbox:[x0,0,x1,10]}))}]};
 const probe=`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('extract_books',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\nprint(json.dumps(''.join(c['c'] for c in m.line_chars(json.loads(sys.argv[2])))))`;
 const run=spawnSync('python3',['-I','-c',probe,extractBooks,JSON.stringify(line)],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}

test('space glyphs that take no room are dropped; real word breaks stay',{skip},()=>{
 // "Im proved": the space starts where the next letter starts (SRC-010).
 assert.equal(lineText([['I',0,3],['m',3,10],[' ',10,12],['p',10,15],['r',15,18]]),'Impr');
 // A real space: the next letter starts after it.
 assert.equal(lineText([['I',0,3],['m',3,10],[' ',10,12.5],['p',12.5,17]]),'Im p');
 // A space inside a ligature box (SRC-009): "modiﬁ er".
 assert.equal(lineText([['d',0,5],['i',5,7],['ﬁ',7,13],[' ',11,13],['e',13,18]]),'diﬁe');
 // Between a letter and a digit, or on a vertical line, the space stays.
 assert.equal(lineText([['t',0,3],[' ',3,5],['6',3,8]]),'t 6');
 assert.equal(lineText([['b',0,5],[' ',5,7],['y',5,10]],[0,-1]),'b y');
});

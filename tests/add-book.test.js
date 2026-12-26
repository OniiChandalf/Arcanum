import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// scripts/add-book.py adds one book without rebuilding the others (IMP-004).
// These tests run it on an invented five-page PDF in a scratch repository
// layout. They need the pinned toolchain (scripts/build/book-toolchain.json:
// PyMuPDF, Tesseract with English data) and are skipped, with the reason,
// where it is not installed.
const repo=fileURLToPath(new URL('..',import.meta.url));
const addBook=path.join(repo,'scripts/add-book.py');
const pin=JSON.parse(fs.readFileSync(path.join(repo,'scripts/build/book-toolchain.json'),'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const compact=value=>JSON.stringify(value);

function installedToolchain(){
 const probe=`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('add_book',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\nprint(json.dumps(m.installed_toolchain()))`;
 const run=spawnSync('python3',['-I','-c',probe,addBook],{encoding:'utf8'});
 return run.status===0?JSON.parse(run.stdout):null;
}
const installed=installedToolchain();
const skip=!installed?'python3 is not available':
 ['python','pymupdf','mupdf','tesseract'].some(k=>installed[k]!==pin[k])||installed.tesseractData.eng!==pin.tesseractData.eng?
 'the pinned book toolchain is not installed (see scripts/build/book-toolchain.json)':false;

let pdfBytes;
function syntheticPdf(){
 if(!pdfBytes){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-pdf-')),file=path.join(dir,'book.pdf');
  const run=spawnSync('python3',['-I',path.join(repo,'tests/helpers/make-synthetic-book.py'),file],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  pdfBytes=fs.readFileSync(file);fs.rmSync(dir,{recursive:true,force:true});
 }
 return pdfBytes;
}

const olderOptions=[{id:'older-book-feat-old',name:'Old',kind:'feat',bookId:'older-book',text:'x'}];
const olderManifest=[{id:'older-book',title:'Older Book',code:'OB',edition:'3.5',toc:[],pdfPages:1,duplicates:[],pageOffset:0,counts:{feat:1},ocrPages:0,automation:{}}];
function scratch(t,{bookId='synthetic-bestiary',title='Synthetic Bestiary',edition='3.5',pinned=pin,register=true}={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-add-book-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(file,text)=>{fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),text);};
 const bytes=syntheticPdf();write('upload/book.pdf',bytes);
 write('scripts/build/book-toolchain.json',JSON.stringify(pinned,null,2));
 const pdf={id:bookId,sha256:sha(bytes),size:bytes.length,pages:5};
 write('src/rules-data/sourcebook-registry.json',JSON.stringify({schemaVersion:1,sources:register?[{id:bookId,title,system:'Dungeons & Dragons',edition,sourceKind:'rulebook-or-supplement',pdfs:[pdf]}]:[]},null,2));
 write('public/book-options.json',compact(olderOptions));
 write('src/book-manifest.json',compact(olderManifest));
 write('public/books/older-book.json',compact({id:'older-book',pages:[],entries:{}}));
 write('public/compendium.json',compact([{id:'spell-x',name:'X',kind:'spell'}]));
 write('src/equipment.json','[]');
 write('src/book-classes.json','{"older-class":{"id":"older-class"}}');
 const read=file=>fs.readFileSync(path.join(root,file),'utf8');
 const snapshot=()=>Object.fromEntries(['public/book-options.json','src/book-manifest.json','public/books/older-book.json','src/book-classes.json'].map(f=>[f,read(f)]));
 const run=(...extra)=>spawnSync('python3',['-I',addBook,'--root',root,'--book',bookId,'--code','SB','--pdf',path.join(root,'upload/book.pdf'),'--workers','2',...extra],{encoding:'utf8',timeout:300000});
 return {root,read,snapshot,run,exists:file=>fs.existsSync(path.join(root,file)),pdf};
}

test('a new book is added append-only with its source and toolchain recorded',{skip},t=>{
 const s=scratch(t),before=s.snapshot(),run=s.run();
 assert.equal(run.status,0,run.stderr);
 const book=JSON.parse(s.read('public/books/synthetic-bestiary.json'));
 assert.deepEqual(Object.keys(book),['id','pages','entries','build']);
 assert.deepEqual(book.build.source,{registryId:'synthetic-bestiary',sha256:s.pdf.sha256,size:s.pdf.size,pages:5});
 assert.deepEqual(book.build.toolchain,{python:pin.python,pymupdf:pin.pymupdf,mupdf:pin.mupdf,tesseract:pin.tesseract,tesseractData:pin.tesseractData});
 for(const [file,hash] of Object.entries(book.build.code))assert.equal(hash,sha(fs.readFileSync(path.join(repo,file))),file);
 // Pages: printed numbers from the footers, the image page read by OCR with its confidence.
 assert.equal(book.pages.length,5);
 assert.deepEqual(book.pages.map(p=>p.printedPage),[3,4,5,6,7]);
 assert.deepEqual(book.pages.map(p=>p.ocr),[false,false,false,true,false]);
 assert.ok(book.pages[3].confidence>50&&/IMAGE ONLY PAGE/.test(book.pages[3].text),'OCR text and confidence are kept');
 assert.ok(!('confidence' in book.pages[0]));
 // Catalogs: the new book's entries come after every earlier byte, which is unchanged.
 const options=s.read('public/book-options.json'),manifest=s.read('src/book-manifest.json');
 assert.ok(options.startsWith(before['public/book-options.json'].slice(0,-1)));
 assert.ok(manifest.startsWith(before['src/book-manifest.json'].slice(0,-1)));
 const added=JSON.parse(options).filter(e=>e.bookId==='synthetic-bestiary');
 const monster=added.find(e=>e.id==='synthetic-bestiary-monster-gray-testling');
 assert.equal(monster.kind,'monster');assert.equal(monster.page,4);assert.equal(monster.edition,'3.5');
 assert.equal(added.find(e=>e.id==='synthetic-bestiary-feat-testing-focus').kind,'feat');
 const record=JSON.parse(manifest).at(-1);
 assert.equal(record.id,'synthetic-bestiary');assert.equal(record.code,'SB');assert.equal(record.ocrPages,1);
 assert.deepEqual(record.build,book.build);
 assert.equal(record.collapsedDuplicates[0].id,'synthetic-bestiary-rules-combat');
 // Other books' files and the class catalog are never written.
 assert.equal(s.read('public/books/older-book.json'),before['public/books/older-book.json']);
 assert.equal(s.read('src/book-classes.json'),before['src/book-classes.json']);
 // The report lists what changed with the hashes the reference allowlist needs.
 const report=JSON.parse(s.read('.qa/book-build/synthetic-bestiary/report.json'));
 assert.deepEqual(report.files.map(f=>[f.action,f.path]),[['ADD','public/books/synthetic-bestiary.json'],['APPEND','public/book-options.json'],['APPEND','src/book-manifest.json']]);
 for(const f of report.files){const bytes=fs.readFileSync(path.join(s.root,f.path));assert.equal(f.sha256,sha(bytes));assert.equal(f.size,bytes.length);}
 assert.deepEqual(report.newIds.sort(),added.map(e=>e.id).sort());
 assert.equal(report.ocrConfidence[0].pdfPage,4);
});

test('a reader-only build writes the reader file alone; a later full build adds the catalogs',{skip},t=>{
 const s=scratch(t),before=s.snapshot(),run=s.run('--reader-only');
 assert.equal(run.status,0,run.stderr);
 // The page text for the structured data builds; the app does not see the book.
 const book=s.read('public/books/synthetic-bestiary.json');
 assert.equal(JSON.parse(book).pages.length,5);
 assert.deepEqual(s.snapshot(),before);
 const report=JSON.parse(s.read('.qa/book-build/synthetic-bestiary/report.json'));
 assert.equal(report.readerOnly,true);
 assert.deepEqual(report.files.map(f=>[f.action,f.path]),[['ADD','public/books/synthetic-bestiary.json']]);
 // The full build later: the same reader file, the entries and the record appended.
 const full=s.run();
 assert.equal(full.status,0,full.stderr);
 assert.equal(s.read('public/books/synthetic-bestiary.json'),book);
 assert.deepEqual(JSON.parse(s.read('.qa/book-build/synthetic-bestiary/report.json')).files.map(f=>f.action),['NOOP','APPEND','APPEND']);
 const both=s.run('--reader-only','--dry-run');
 assert.equal(both.status,2);assert.match(both.stderr,/exclude each other/);
});

test('running the same build again changes nothing',{skip},t=>{
 const s=scratch(t);
 assert.equal(s.run().status,0);
 const after=s.snapshot(),book=s.read('public/books/synthetic-bestiary.json'),again=s.run();
 assert.equal(again.status,0,again.stderr);
 assert.deepEqual(s.snapshot(),after);
 assert.equal(s.read('public/books/synthetic-bestiary.json'),book);
 assert.deepEqual(JSON.parse(s.read('.qa/book-build/synthetic-bestiary/report.json')).files.map(f=>f.action),['NOOP','NOOP','NOOP']);
});

test('two builds of the same PDF give byte-identical files',{skip},t=>{
 const a=scratch(t),b=scratch(t);
 assert.equal(a.run().status,0);assert.equal(b.run().status,0);
 for(const file of ['public/books/synthetic-bestiary.json','public/book-options.json','src/book-manifest.json'])assert.equal(a.read(file),b.read(file),file);
});

test('an added book is not rebuilt in place with different content',{skip},t=>{
 const s=scratch(t);
 assert.equal(s.run().status,0);
 const after=s.snapshot(),book=s.read('public/books/synthetic-bestiary.json');
 const changed=spawnSync('python3',['-I',addBook,'--root',s.root,'--book','synthetic-bestiary','--code','XX','--pdf',path.join(s.root,'upload/book.pdf')],{encoding:'utf8'});
 assert.equal(changed.status,2);assert.match(changed.stderr,/with different content; an added book is not rebuilt in place/);
 assert.deepEqual(s.snapshot(),after);assert.equal(s.read('public/books/synthetic-bestiary.json'),book);
});

test('a PDF that does not match its registry record is refused before extraction',{skip},t=>{
 const s=scratch(t),before=s.snapshot();
 const registry=JSON.parse(s.read('src/rules-data/sourcebook-registry.json'));
 registry.sources[0].pdfs[0].sha256='0'.repeat(64);
 fs.writeFileSync(path.join(s.root,'src/rules-data/sourcebook-registry.json'),JSON.stringify(registry));
 const run=s.run();
 assert.equal(run.status,2);assert.match(run.stderr,/is not a registered file of synthetic-bestiary/);
 registry.sources[0].pdfs[0].sha256=s.pdf.sha256;registry.sources[0].pdfs[0].pages=6;
 fs.writeFileSync(path.join(s.root,'src/rules-data/sourcebook-registry.json'),JSON.stringify(registry));
 const pages=s.run();
 assert.equal(pages.status,2);assert.match(pages.stderr,/pages 5 differs from the registry record/);
 assert.deepEqual(s.snapshot(),before);assert.equal(s.exists('public/books/synthetic-bestiary.json'),false);
 assert.equal(s.exists('.qa/book-build/synthetic-bestiary'),false);
});

test('an unregistered book is refused',{skip},t=>{
 const s=scratch(t,{register:false}),run=s.run();
 assert.equal(run.status,2);assert.match(run.stderr,/not in src\/rules-data\/sourcebook-registry.json/);
});

test('a toolchain that differs from the pin is refused',{skip},t=>{
 const s=scratch(t,{pinned:{...pin,pymupdf:'0.0',tesseract:'0.0'}}),before=s.snapshot(),run=s.run();
 assert.equal(run.status,2);
 assert.match(run.stderr,/pymupdf: pinned '0.0', installed/);assert.match(run.stderr,/tesseract: pinned '0.0', installed/);
 assert.deepEqual(s.snapshot(),before);assert.equal(s.exists('public/books/synthetic-bestiary.json'),false);
});

test('a legacy book is never rebuilt; a dry run only writes its report',{skip},t=>{
 const s=scratch(t,{bookId:'monster-manual',title:'Monster Manual'}),before=s.snapshot();
 const run=s.run();
 assert.equal(run.status,2);assert.match(run.stderr,/legacy all-books builder/);
 const dry=s.run('--dry-run');
 assert.equal(dry.status,0,dry.stderr);
 assert.deepEqual(s.snapshot(),before);assert.equal(s.exists('public/books/monster-manual.json'),false);
 for(const file of ['book.json','options.json','manifest.json'])assert.ok(s.exists('.qa/book-build/monster-manual/dry-run/'+file),file);
 const report=JSON.parse(s.read('.qa/book-build/monster-manual/report.json'));
 assert.equal(report.dryRun,true);assert.deepEqual(report.files,[]);assert.equal(report.comparison,null);
});

test('a dry run compares a fresh extraction with the shipped reader file',{skip},t=>{
 const s=scratch(t);
 assert.equal(s.run().status,0);
 const dry=s.run('--dry-run');
 assert.equal(dry.status,0,dry.stderr);
 const {comparison}=JSON.parse(s.read('.qa/book-build/synthetic-bestiary/report.json'));
 assert.equal(comparison.pagesIdentical,5);assert.deepEqual(comparison.pagesDiffering,[]);
 assert.deepEqual(comparison.entriesOnlyShipped,[]);assert.deepEqual(comparison.entriesOnlyBuilt,[]);
});

test('the legacy all-books build refuses to run without an explicit flag',{skip},t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcanum-legacy-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const run=spawnSync('python3',['-I',path.join(repo,'scripts/build-books.py')],{cwd:dir,encoding:'utf8'});
 assert.notEqual(run.status,0);assert.match(run.stderr,/Add a new book with scripts\/add-book.py instead/);
 assert.deepEqual(fs.readdirSync(dir),[],'nothing is written');
});

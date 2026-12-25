import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// scripts/book_append.py appends a new book to the shared catalogs (IMP-004).
// It is pure Python without PyMuPDF, so it runs wherever python3 is installed.
const script=fileURLToPath(new URL('../scripts/book_append.py',import.meta.url));
const python=spawnSync('python3',['--version'],{encoding:'utf8'});
const skip=python.status!==0&&'python3 is not available';
const compact=value=>JSON.stringify(value);
function append(existing,items,bookId,key='bookId'){
 const run=spawnSync('python3',['-I',script],{input:JSON.stringify({existing,items,bookId,key}),encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}
const older=[{id:'older-book-feat-alpha',name:'Älpha',kind:'feat',bookId:'older-book',text:'x'},{id:'older-book-rules-beta',name:'Beta',kind:'rules',bookId:'older-book',text:'y'}];
const added=[{id:'new-book-monster-gamma',name:'Gamma',kind:'monster',bookId:'new-book',text:'z'}];

test('a new book is appended and every earlier byte stays unchanged',{skip},()=>{
 const existing=compact(older),result=append(existing,added,'new-book');
 assert.equal(result.action,'APPEND');
 assert.ok(result.text.startsWith(existing.slice(0,-1)),'old content minus its closing bracket must be a prefix');
 assert.deepEqual(JSON.parse(result.text),[...older,...added]);
 assert.equal(result.text,compact([...older,...added]),'same compact serialization as the builders');
});

test('appending the same book again is a no-op',{skip},()=>{
 const once=append(compact(older),added,'new-book').text,again=append(once,added,'new-book');
 assert.equal(again.action,'NOOP');
 assert.equal(again.text,once);
});

test('different content for a book already in the catalog is refused',{skip},()=>{
 const once=append(compact(older),added,'new-book').text;
 const changed=append(once,[{...added[0],text:'changed'}],'new-book');
 assert.match(changed.error,/already in this catalog with different content/);
 // An existing book can never be appended a second time under the same ID either.
 assert.match(append(compact(older),[{...added[0],bookId:'older-book'}],'older-book').error,/already in this catalog/);
});

test('a catalog not in the builders compact form is refused instead of rewritten',{skip},()=>{
 assert.match(append(JSON.stringify(older,null,1),added,'new-book').error,/compact form/);
 assert.match(append('{"not":"an array"}',added,'new-book').error,/not a JSON array/);
 assert.match(append('[broken',added,'new-book').error,/not valid JSON/);
});

test('items of another book and empty additions are refused',{skip},()=>{
 assert.match(append(compact(older),[{...added[0],bookId:'other'}],'new-book').error,/does not belong/);
 assert.match(append(compact(older),[],'new-book').error,/Nothing to append/);
});

test('manifest records are matched by their own id',{skip},()=>{
 const manifest=[{id:'older-book',title:'Older Book',counts:{feat:1}}];
 const result=append(compact(manifest),[{id:'new-book',title:'New Book',counts:{monster:1}}],'new-book','id');
 assert.equal(result.action,'APPEND');
 assert.deepEqual(JSON.parse(result.text).map(b=>b.id),['older-book','new-book']);
});

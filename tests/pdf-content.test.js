import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContentHandler,byteRange} from '../worker/content.js';

const bytes=Buffer.from('%PDF-1.4\noriginal book bytes\n%%EOF'),sha256=createHash('sha256').update(bytes).digest('hex');
const pdf={id:'test-book',filename:'Test Book.pdf',size:bytes.length,sha256};
function setup(){
 const saved=new Map([['pdfs/test-book.pdf',bytes]]),writes=[];
 const BOOKS={
  async head(key){return saved.has(key)?{size:saved.get(key).length,httpEtag:'"original"',customMetadata:{sha256}}:null;},
  async get(key,options){const data=saved.get(key);if(!data)return null;const r=options?.range;return {body:r?data.subarray(r.offset,r.offset+r.length):data};},
  async put(key,body,options){const data=Buffer.from(await new Response(body).arrayBuffer());assert.equal(createHash('sha256').update(data).digest('hex'),options.sha256);writes.push(key);saved.set(key,data);return {size:data.length};}
 };
 const handler=createContentHandler({pdfs:[pdf],assets:{},embedded:{'/':{text:'Character companion',contentType:'text/html'}}}),env={BOOKS,BOOK_IMPORT_TOKEN:'test-secret'};
 return {writes,saved,fetch:(path,options)=>handler.fetch(new Request('https://test.invalid'+path,options),env)};
}
test('PDF responses preserve bytes, content type, original filenames and byte-range reads',async()=>{
 const s=setup(),r=await s.fetch('/api/pdfs/test-book.pdf');
 assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 const range=await s.fetch('/api/pdfs/test-book.pdf',{headers:{range:'bytes=0-4'}});
 assert.equal(range.status,206);assert.equal(await range.text(),'%PDF-');assert.equal(range.headers.get('content-range'),`bytes 0-4/${bytes.length}`);
 const download=await s.fetch('/api/pdfs/test-book.pdf?download=1',{method:'HEAD'});assert.match(download.headers.get('content-disposition'),/^attachment; filename="Test Book.pdf"/);assert.equal(await download.text(),'');
});
test('out-of-range reads, suffix reads, conditional reads and stale If-Range requests follow HTTP semantics',async()=>{
 const s=setup();assert.equal((await s.fetch('/api/pdfs/test-book.pdf',{headers:{range:'bytes=999-'}})).status,416);
 assert.equal(await (await s.fetch('/api/pdfs/test-book.pdf',{headers:{range:'bytes=-5'}})).text(),'%%EOF');
 assert.equal((await s.fetch('/api/pdfs/test-book.pdf',{headers:{'if-none-match':'"original"'}})).status,304);
 assert.equal((await s.fetch('/api/pdfs/test-book.pdf',{headers:{range:'bytes=0-4','if-range':'"old"'}})).status,200);
 assert.equal(byteRange('bytes=0-1,4-5',bytes.length),false);
});
test('file imports reject unauthorized writes, unknown files and wrong sizes, then checksum-check the authorized original',async()=>{
 const s=setup(),url='/api/content-import?file=test-book';
 assert.equal((await s.fetch(url,{method:'PUT',body:bytes})).status,403);
 const headers={'x-book-import-token':'test-secret','content-length':String(bytes.length)};
 assert.equal((await s.fetch('/api/content-import?file=unknown',{method:'PUT',headers,body:bytes})).status,404);
 assert.equal((await s.fetch(url,{method:'PUT',headers:{...headers,'content-length':'1'},body:bytes})).status,400);
 const r=await s.fetch(url,{method:'PUT',headers,body:bytes});assert.equal(r.status,200);assert.deepEqual(s.writes,['pdfs/test-book.pdf']);assert.deepEqual(s.saved.get('pdfs/test-book.pdf'),bytes);
});
test('all 37 original PDFs have distinct asset IDs and every indexed source has a PDF',()=>{
 const pdfs=JSON.parse(readFileSync(new URL('../src/book-pdfs.json',import.meta.url))),books=JSON.parse(readFileSync(new URL('../src/book-manifest.json',import.meta.url)));
 assert.equal(pdfs.length,37);assert.equal(new Set(pdfs.map(p=>p.id)).size,37);
 for(const b of books)assert.ok(pdfs.some(p=>p.bookId===b.id&&p.pages===b.pdfPages),b.title);
 for(const p of pdfs){assert.match(p.sha256,/^[a-f0-9]{64}$/);assert.ok(p.size>0);}
});

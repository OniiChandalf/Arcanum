import test from 'node:test';
import assert from 'node:assert/strict';
import {protectWithPassword} from '../worker/access.js';
import {createContentHandler} from '../worker/content.js';

const origin='https://test.invalid';
const bytes=new TextEncoder().encode('%PDF-1.4\noriginal rulebook');
function setup(){
 let now=Date.UTC(2026,9,1);const storageReads=[];
 const env={SITE_ACCESS_PASSWORD:'only-for-tests-long-random-password',SITE_SESSION_KEY:'only-for-tests-random-signing-key',BOOK_IMPORT_TOKEN:'separate-admin-secret',BOOKS:{
  async head(key){storageReads.push(key);return {size:bytes.length,httpEtag:'"original"',customMetadata:{sha256:'original-checksum'}};},
  async get(key,options){storageReads.push(key);const r=options?.range;return {body:r?bytes.slice(r.offset,r.offset+r.length):bytes};}
 }};
 const content=createContentHandler({pdfs:[{id:'test-book',filename:'Test Book.pdf',size:bytes.length}],assets:{'/books/test-book.json':{size:bytes.length,contentType:'application/json'},'/compendium.json':{size:bytes.length,contentType:'application/json'}},embedded:{'/':{text:'private application',contentType:'text/html'},'/index.html':{text:'private application',contentType:'text/html'},'/assets/app.js':{text:'private bundle',contentType:'text/javascript'}}});
 const handler=protectWithPassword(content,{clock:()=>now});
 const fetch=(path,options={})=>handler.fetch(new Request(origin+path,options),env);
 const login=(password=env.SITE_ACCESS_PASSWORD,next='/')=>fetch('/access',{method:'POST',headers:{origin},body:new URLSearchParams({password,next})});
 return {env,storageReads,fetch,login,advance:seconds=>{now+=seconds*1000;}};
}
const cookie=response=>response.headers.get('set-cookie').split(';')[0];
test('anonymous app, bundle, reference and original PDF requests are gated before any storage read',async()=>{
 const s=setup();
 for(const path of ['/','/index.html','/assets/app.js','/compendium.json','/books/test-book.json','/api/pdfs/test-book.pdf','/api/pdfs/test-book.pdf?download=1'])for(const method of ['GET','HEAD']){
  const r=await s.fetch(path,{method,headers:{range:'bytes=0-4','if-none-match':'"original"'}});
  assert.equal(r.status,303,path+' '+method);assert.match(r.headers.get('location'),/^\/access\?next=/);assert.equal(await r.text(),'');assert.match(r.headers.get('cache-control'),/no-store/);
 }
 assert.deepEqual(s.storageReads,[]);
});
test('the password screen contains no app data and rejects incorrect passwords and cross-origin submissions',async()=>{
 const s=setup(),page=await s.fetch('/access');assert.equal(page.status,200);const html=await page.text();assert.match(html,/type="password"/);assert.doesNotMatch(html,/private application|private bundle|original rulebook/);
 assert.match(page.headers.get('content-security-policy'),/form-action 'self'/);
 const wrong=await s.login('incorrect');assert.equal(wrong.status,401);assert.equal(wrong.headers.get('set-cookie'),null);assert.match(await wrong.text(),/incorrect/);
 for(const requestOrigin of ['https://other.invalid','null'])assert.equal((await s.fetch('/access',{method:'POST',headers:{origin:requestOrigin},body:new URLSearchParams({password:s.env.SITE_ACCESS_PASSWORD})})).status,403);
 assert.equal((await s.fetch('/access',{method:'POST',body:new URLSearchParams({password:s.env.SITE_ACCESS_PASSWORD})})).status,403);
});
test('a correct password creates a host-only secure session and preserves authenticated PDF bytes, ranges and downloads',async()=>{
 const s=setup(),r=await s.login();assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/');
 assert.match(r.headers.get('set-cookie'),/^__Host-arcanum-access=/);assert.match(r.headers.get('set-cookie'),/Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Lax/);assert.doesNotMatch(r.headers.get('set-cookie'),/Domain=/);
 const headers={cookie:cookie(r)};assert.equal(await (await s.fetch('/',{headers})).text(),'private application');
 const pdf=await s.fetch('/api/pdfs/test-book.pdf',{headers});assert.equal(pdf.status,200);assert.deepEqual(new Uint8Array(await pdf.arrayBuffer()),bytes);assert.match(pdf.headers.get('cache-control'),/no-store/);
 const range=await s.fetch('/api/pdfs/test-book.pdf',{headers:{...headers,range:'bytes=0-4'}});assert.equal(range.status,206);assert.equal(await range.text(),'%PDF-');
 const download=await s.fetch('/api/pdfs/test-book.pdf?download=1',{method:'HEAD',headers});assert.equal(download.status,200);assert.match(download.headers.get('content-disposition'),/^attachment;/);assert.equal(await download.text(),'');
});
test('forged, modified, expired and password-rotated sessions cannot read protected content',async()=>{
 const s=setup(),valid=cookie(await s.login());
 for(const bad of ['__Host-arcanum-access=forged',valid.replace(/\.(.)/,(m,c)=>'.'+(c==='A'?'B':'A')),valid.slice(0,-43)+(valid.at(-43)==='A'?'B':'A')+valid.slice(-42)])assert.equal((await s.fetch('/',{headers:{cookie:bad}})).status,303);
 s.advance(604800);assert.equal((await s.fetch('/',{headers:{cookie:valid}})).status,303);
 const fresh=cookie(await s.login());s.env.SITE_ACCESS_PASSWORD='a-new-table-password';assert.equal((await s.fetch('/',{headers:{cookie:fresh}})).status,303);
 const fresh2=cookie(await s.login());s.env.SITE_SESSION_KEY='a-new-signing-key';assert.equal((await s.fetch('/',{headers:{cookie:fresh2}})).status,303);
});
test('return destinations stay on this site and logout only accepts a same-origin POST',async()=>{
 const s=setup();
 for(const next of ['https://other.invalid/','//other.invalid/','/\\other.invalid/','/access','/access/logout','/api/content-import?file=test-book','/\r\nunsafe'])assert.equal((await s.login(undefined,next)).headers.get('location'),'/');
 const pdf='/api/pdfs/test-book.pdf?download=1';assert.equal((await s.login(undefined,pdf)).headers.get('location'),pdf);
 const loggedIn=cookie(await s.login());assert.equal((await s.fetch('/access',{headers:{cookie:loggedIn}})).headers.get('location'),'/');
 assert.equal((await s.fetch('/access/logout')).status,405);
 assert.equal((await s.fetch('/access/logout',{method:'POST',headers:{origin:'https://other.invalid',cookie:loggedIn}})).status,403);
 const logout=await s.fetch('/access/logout',{method:'POST',headers:{origin,cookie:loggedIn}});assert.equal(logout.status,303);assert.match(logout.headers.get('set-cookie'),/Max-Age=0; Secure; HttpOnly; SameSite=Lax/);
 assert.equal((await s.fetch('/',{headers:{cookie:cookie(logout)}})).status,303);
});
test('missing runtime secrets fail closed even for previously valid sessions',async()=>{
 const s=setup(),headers={cookie:cookie(await s.login())};
 for(const key of ['SITE_ACCESS_PASSWORD','SITE_SESSION_KEY']){const value=s.env[key];delete s.env[key];for(const path of ['/','/access','/api/pdfs/test-book.pdf'])assert.equal((await s.fetch(path,{headers})).status,503);s.env[key]=value;}
});
test('the player password cannot authorize content imports or public writes',async()=>{
 const s=setup(),headers={cookie:cookie(await s.login())};
 assert.equal((await s.fetch('/api/content-import?file=test-book',{method:'PUT',headers,body:bytes})).status,403);
 assert.equal((await s.fetch('/api/content-import?file=test-book',{method:'PUT',headers:{...headers,'x-book-import-token':s.env.SITE_ACCESS_PASSWORD},body:bytes})).status,403);
 assert.equal((await s.fetch('/api/content-import',{method:'GET'})).status,405);
 assert.equal((await s.fetch('/unexpected',{method:'POST',body:'write'})).status,401);
});
test('oversized, missing and unsupported password payloads are rejected',async()=>{
 const s=setup();assert.equal((await s.login('')).status,400);
 assert.equal((await s.login('x'.repeat(5000))).status,400);
 assert.equal((await s.fetch('/access',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({password:s.env.SITE_ACCESS_PASSWORD})})).status,400);
});

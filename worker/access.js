const COOKIE='__Host-arcanum-access';
const SESSION_SECONDS=7*24*60*60;
const encoder=new TextEncoder();
const secureHeaders={'cache-control':'private, no-store, no-transform','x-content-type-options':'nosniff','referrer-policy':'same-origin','x-robots-tag':'noindex, nofollow','vary':'Cookie'};
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function base64url(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decodeSignature(value){return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));}
async function accessKey(env){
 return crypto.subtle.importKey('raw',encoder.encode(env.SITE_SESSION_KEY+'\0'+env.SITE_ACCESS_PASSWORD),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
function safeNext(value,origin){
 if(!value||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return '/';
 const url=new URL(value,origin);
 return url.origin===origin&&!url.pathname.startsWith('/access')&&url.pathname!=='/api/content-import'?url.pathname+url.search:'/';
}
function redirect(location,extra={}){return new Response(null,{status:303,headers:{...secureHeaders,location,...extra}});}
function accessPage(next,error='',status=200,head=false){
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Enter your table · Arcanum 3.5</title><style>
 *{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#172c3d;color:#263e4e;font-family:system-ui,sans-serif;font-size:16px;line-height:1.5}main{width:min(100%,440px);background:#fff;border:1px solid #d9e2e5;border-radius:16px;padding:36px;box-shadow:0 24px 80px #07152260}.brand{color:#4d745e;font-size:14px;font-weight:700;letter-spacing:2px}.brand span{letter-spacing:0;color:#617484}h1{font:normal 30px/1.2 Georgia,serif;margin:22px 0 12px}p{color:#5a6f7e;margin:0 0 24px}label{display:block;font-size:14px;font-weight:600;margin-bottom:8px}input,button{width:100%;font:inherit;border-radius:8px;padding:12px 14px}input{border:1px solid #adbac1;color:inherit;background:#fff}input:focus-visible,button:focus-visible{outline:3px solid #72aa8b;outline-offset:3px}button{border:0;color:#fff;background:#395d4b;font-weight:600;margin-top:18px;cursor:pointer}button:hover{background:#2c4c3b}.error{color:#923725;background:#fff2ed;border:1px solid #e8b6a7;padding:12px;border-radius:8px;font-size:14px;margin:0 0 20px}@media(max-width:480px){body{padding:16px}main{padding:28px 24px}h1{font-size:28px}}
 </style></head><body><main><div class="brand">ARCANUM <span>3.5</span></div><h1>Enter your table</h1><p>Use the shared password from your DM.</p>${error?`<p class="error" role="alert">${escapeHtml(error)}</p>`:''}<form method="post" action="/access"><input type="hidden" name="next" value="${escapeHtml(next)}"><label for="password">Table password</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="1024" autofocus><button type="submit">Enter Arcanum</button></form></main></body></html>`;
 return new Response(head?null:html,{status,headers:{...secureHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'"}});
}
async function limitedForm(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded'))return null;
 if(Number(request.headers.get('content-length'))>4096)return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks=[];let size=0;
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null;}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return new URLSearchParams(new TextDecoder().decode(bytes));
}
async function sessionValid(request,key,now){
 const value=request.headers.get('cookie')?.split(';').map(p=>p.trim()).find(p=>p.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 const match=/^(\d{10,13})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(value||'');
 if(!match||Number(match[1])<=now||Number(match[1])>now+SESSION_SECONDS)return false;
 const signature=decodeSignature(match[3]);if(base64url(signature)!==match[3])return false;
 return crypto.subtle.verify('HMAC',key,signature,encoder.encode(match[1]+'.'+match[2]));
}

// The public Sites dispatcher forwards anonymous requests to this Worker.
// This gate authorizes every read, including bundles, JSON, PDF downloads,
// HEAD and byte-range requests. It does not create public user accounts.
export function protectWithPassword(handler,{clock=()=>Date.now()}={}){
 return {async fetch(request,env,ctx){
  const url=new URL(request.url),path=url.pathname;
  if(!env.SITE_ACCESS_PASSWORD||!env.SITE_SESSION_KEY)return new Response('Table access is temporarily unavailable. Please try again later.',{status:503,headers:secureHeaders});
  // Imports retain their independent administrative secret; knowing the
  // shared table password never grants permission to replace a rulebook.
  if(path==='/api/content-import')return handler.fetch(request,env,ctx);
  try{
   const key=await accessKey(env),now=Math.floor(clock()/1000);
   if(path==='/access/logout'){
    if(request.method!=='POST')return new Response('Method not allowed.',{status:405,headers:{...secureHeaders,allow:'POST'}});
    if(request.headers.get('origin')!==url.origin)return new Response('Forbidden.',{status:403,headers:secureHeaders});
    return redirect('/access',{'set-cookie':`${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`});
   }
   if(path==='/access'){
    if(request.method==='GET'||request.method==='HEAD'){
     const next=safeNext(url.searchParams.get('next'),url.origin);
     return await sessionValid(request,key,now)?redirect(next):accessPage(next,'',200,request.method==='HEAD');
    }
    if(request.method!=='POST')return new Response('Method not allowed.',{status:405,headers:{...secureHeaders,allow:'GET, HEAD, POST'}});
    if(request.headers.get('origin')!==url.origin)return new Response('Forbidden.',{status:403,headers:secureHeaders});
    const form=await limitedForm(request);if(!form)return accessPage('/','Please enter the table password.',400);
    const next=safeNext(form.get('next'),url.origin),password=form.get('password')||'';
    if(!password||password.length>1024)return accessPage(next,'Please enter the table password.',400);
    const expected=await crypto.subtle.sign('HMAC',key,encoder.encode('password:'+env.SITE_ACCESS_PASSWORD));
    if(!await crypto.subtle.verify('HMAC',key,expected,encoder.encode('password:'+password)))return accessPage(next,'That password is incorrect. Please try again.',401);
    const payload=(now+SESSION_SECONDS)+'.'+base64url(crypto.getRandomValues(new Uint8Array(16)));
    const signature=base64url(await crypto.subtle.sign('HMAC',key,encoder.encode(payload)));
    return redirect(next,{'set-cookie':`${COOKIE}=${payload}.${signature}; Path=/; Max-Age=${SESSION_SECONDS}; Secure; HttpOnly; SameSite=Lax`});
   }
   if(!await sessionValid(request,key,now)){
    if(request.method==='GET'||request.method==='HEAD')return redirect('/access?next='+encodeURIComponent(path+url.search));
    return new Response('Enter the table password first.',{status:401,headers:secureHeaders});
   }
   const response=await handler.fetch(request,env,ctx),headers=new Headers(response.headers);
   for(const [name,value]of Object.entries(secureHeaders))headers.set(name,value);
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }catch{return new Response('Table access is temporarily unavailable. Please try again later.',{status:503,headers:secureHeaders});}
 }};
}

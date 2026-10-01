const plain = (message, status, extra={}) => new Response(message, {status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'private, no-store',...extra}});

export function byteRange(value,size){
 if(!value)return null;
 const match=/^bytes=(\d*)-(\d*)$/.exec(value);
 if(!match||(!match[1]&&!match[2]))return false;
 let start,end;
 if(!match[1]){const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return false;start=Math.max(0,size-suffix);end=size-1;}
 else{start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),size-1):size-1;}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return false;
 return {offset:start,length:end-start+1};
}

export function createContentHandler({pdfs=[],assets={},embedded={}}){
 const pdfById=Object.fromEntries(pdfs.map(p=>[p.id,p]));
 const uploads={...Object.fromEntries(pdfs.map(p=>[p.id,{...p,key:'pdfs/'+p.id+'.pdf',contentType:'application/pdf'}])),...Object.fromEntries(Object.entries(assets).map(([path,asset])=>[path,{...asset,key:'reference'+path}]))};
 async function stored(request,env,record,download=false){
  if(!env.BOOKS)return plain('Rulebook storage is temporarily unavailable.',503);
  const info=await env.BOOKS.head(record.key);
  if(!info)return plain('This file is temporarily unavailable. Please try again.',404);
  const headers=new Headers({'content-type':record.contentType,'content-length':String(info.size),'accept-ranges':'bytes','etag':info.httpEtag,'cache-control':record.contentType==='application/pdf'?'private, max-age=3600, no-transform':'private, no-cache, no-transform','x-content-type-options':'nosniff','x-content-sha256':info.customMetadata?.sha256||''});
  if(record.filename){const name=record.filename.replace(/[^a-zA-Z0-9 ._-]/g,'_');const encoded=encodeURIComponent(record.filename).replace(/'/g,'%27');headers.set('content-disposition',`${download?'attachment':'inline'}; filename="${name}"; filename*=UTF-8''${encoded}`);}
  if(request.headers.get('if-none-match')?.split(',').map(s=>s.trim()).some(v=>v==='*'||v===info.httpEtag))return new Response(null,{status:304,headers});
  const requested=request.headers.get('range'),ifRange=request.headers.get('if-range');
  const range=byteRange(ifRange&&ifRange!==info.httpEtag?null:requested,info.size);
  if(range===false)return plain('Requested range is outside this file.',416,{'content-range':`bytes */${info.size}`});
  if(range){headers.set('content-range',`bytes ${range.offset}-${range.offset+range.length-1}/${info.size}`);headers.set('content-length',String(range.length));}
  if(request.method==='HEAD')return new Response(null,{status:range?206:200,headers});
  const object=await env.BOOKS.get(record.key,range?{range}:undefined);
  if(!object)return plain('This file is temporarily unavailable. Please try again.',404);
  return new Response(object.body,{status:range?206:200,headers});
 }
 return {
  async fetch(request,env){
   const url=new URL(request.url),path=url.pathname;
   try{
    // File imports always require their separate administrative secret.
    // The shared table password authorizes reads, never file replacement.
    if(path==='/api/content-import'){
     if(request.method!=='PUT')return plain('Method not allowed.',405,{allow:'PUT'});
     if(!env.BOOK_IMPORT_TOKEN||request.headers.get('x-book-import-token')!==env.BOOK_IMPORT_TOKEN)return plain('Forbidden.',403);
     const record=uploads[url.searchParams.get('file')];
     if(!record)return plain('Unknown file.',404);
     if(!env.BOOKS)return plain('Rulebook storage is temporarily unavailable.',503);
     if(Number(request.headers.get('content-length'))!==record.size)return plain('File size does not match the original.',400);
     const object=await env.BOOKS.put(record.key,request.body,{sha256:record.sha256,httpMetadata:{contentType:record.contentType},customMetadata:{sha256:record.sha256}});
     return Response.json({uploaded:true,size:object.size,sha256:record.sha256});
    }
    if(!['GET','HEAD'].includes(request.method))return plain('Method not allowed.',405,{allow:'GET, HEAD'});
    const pdfMatch=/^\/api\/pdfs\/([a-z0-9-]+)\.pdf$/.exec(path);
    if(pdfMatch){const record=pdfById[pdfMatch[1]];return record?await stored(request,env,uploads[record.id],url.searchParams.get('download')==='1'):plain('Unknown rulebook.',404);}
    if(Object.hasOwn(assets,path))return await stored(request,env,uploads[path]);
    if(Object.hasOwn(embedded,path)){const asset=embedded[path];return new Response(request.method==='HEAD'?null:asset.text,{headers:{'content-type':asset.contentType,'cache-control':'private, no-cache','x-content-type-options':'nosniff'}});}
    return plain('Not found.',404);
   }catch(error){console.error('Rulebook content request failed:',error?.message||'Storage error');return plain('Rulebook storage is temporarily unavailable. Please try again.',503);}
  }
 };
}

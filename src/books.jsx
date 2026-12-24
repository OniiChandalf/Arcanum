import React, {createContext, useContext, useEffect, useState} from 'react';
import {BookOpen, Search, ChevronLeft, ChevronRight, X, ArrowUpRight, Check, AlertCircle, Download, FileText} from 'lucide-react';
import indexedBooks from './book-manifest.json';
import pdfs from './book-pdfs.json';
import {bookHidden} from './rules.js';

export {pdfs};
export const allBooks=[...indexedBooks,...pdfs.filter((p,i)=>!indexedBooks.some(b=>b.id===p.bookId)&&pdfs.findIndex(v=>v.bookId===p.bookId)===i).map(p=>({id:p.bookId,title:p.title,code:p.bookId==='miniatures-handbook'?'MH':'KQ1',edition:'3.5',toc:[],pdfPages:p.pages,counts:{},pdfOnly:true}))];
// Library list without the books the owner hid; the reader still opens them
// so source links of content a character already has keep working.
export const books=allBooks.filter(b=>!bookHidden(b.id));
const visiblePdfs=pdfs.filter(p=>!bookHidden(p.bookId));
export const pdfUrl=(id,download=false)=>'/api/pdfs/'+id+'.pdf'+(download?'?download=1':'');
export const SourceContext=createContext({enabled:books.map(b=>b.id)});
export const useSources=()=>useContext(SourceContext);
const bookCache=new Map();
const bookSortOptions=[['title-asc','Title: A–Z'],['title-desc','Title: Z–A'],['edition','Edition: 3.5 first'],['pages-asc','Pages: fewest first'],['pages-desc','Pages: most first'],['enabled','Enabled books first']];
const bookSortStorage='arcanum35-sourcebook-sort';
const titleOrder=(a,b)=>a.title.localeCompare(b.title,'en',{numeric:true,sensitivity:'base'});
export function loadBook(id){
 if(!bookCache.has(id))bookCache.set(id,fetch('/books/'+id+'.json').then(r=>{if(!r.ok)throw Error('This source could not be loaded.');return r.json();}).catch(e=>{bookCache.delete(id);throw e;}));
 return bookCache.get(id);
}
export function SourceLink({entry,onOpen}){
 if(!entry.bookId)return null;
 return <button className="text-link source-link" onClick={()=>onOpen(entry.bookId,entry.pdfPage)}><BookOpen size={14}/> Open source page <ArrowUpRight size={13}/></button>;
}
export function BookRuleText({entry}){
 const [text,setText]=useState(entry.text),[error,setError]=useState('');
 useEffect(()=>{let live=true;setText(entry.text);setError('');loadBook(entry.bookId).then(b=>{if(live)setText(b.entries[entry.id]||b.pages[entry.pdfPage-1]?.text||entry.text);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[entry.id]);
 return <>{error&&<div className="notice warning">{error}</div>}<div className="rule-body book-rule-text">{paragraphs(text).map((p,i)=><p key={i}>{p}</p>)}</div></>;
}
function paragraphs(text){
 const lines=String(text||'').split('\n');const out=[];let part=[];
 const flush=()=>{if(part.length)out.push(part.join(' ').replace(/\s+/g,' '));part=[];};
 for(const l of lines){const s=l.trim();if(!s){flush();continue;}if(/^[•—]|^[A-Z][A-Z\s'–-]{3,}$|^[A-Z][\w\s()]+:|^[+\d]|^(?:Prerequisite|Benefit|Normal|Special|Class Features|Class Skills)\b/.test(s)){flush();out.push(s);}else part.push(s);}
 flush();return out;
}

export function BooksView({enabled,toggle,onOpen}){
 const [query,setQuery]=useState(''),[bookId,setBookId]=useState('all'),[results,setResults]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[searched,setSearched]=useState(false);
 const [sort,setSort]=useState(()=>{try{const saved=localStorage.getItem(bookSortStorage);return bookSortOptions.some(([id])=>id===saved)?saved:'title-asc';}catch{return 'title-asc';}});
 useEffect(()=>{try{localStorage.setItem(bookSortStorage,sort);}catch{}},[sort]);
 const sortedBooks=[...books].sort((a,b)=>{
  if(sort==='title-desc')return titleOrder(b,a);
  if(sort==='edition'){const order={'3.5':0,'3.0':1,index:2};return (order[a.edition]??3)-(order[b.edition]??3)||titleOrder(a,b);}
  if(sort==='pages-asc'||sort==='pages-desc')return (a.pdfPages-b.pdfPages)*(sort==='pages-desc'?-1:1)||titleOrder(a,b);
  if(sort==='enabled')return Number(enabled.includes(b.id)&&!b.pdfOnly)-Number(enabled.includes(a.id)&&!a.pdfOnly)||titleOrder(a,b);
  return titleOrder(a,b);
 });
 const bookOrder=new Map(sortedBooks.map((b,i)=>[b.id,i]));
 const sortedResults=[...results].sort((a,b)=>bookOrder.get(a.book.id)-bookOrder.get(b.book.id)||a.page.pdfPage-b.page.pdfPage);
 async function search(e){e.preventDefault();if(query.trim().length<3)return;setBusy(true);setError('');setSearched(true);try{
  const selected=books.filter(b=>!b.pdfOnly&&(bookId==='all'||b.id===bookId)),loaded=await Promise.all(selected.map(async b=>({b,data:await loadBook(b.id)})));
  const needle=query.toLowerCase();const found=[];
  for(const {b,data} of loaded)for(const p of data.pages){const i=p.text.toLowerCase().indexOf(needle);if(i>=0)found.push({book:b,page:p,excerpt:p.text.slice(Math.max(0,i-100),i+250).replace(/\s+/g,' ')});}
  setResults(found);
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 return <><div className="breadcrumbs">MY COLLECTION <ChevronRight size={13}/> SOURCEBOOKS</div><div className="page-heading"><div><h1>Your sourcebooks</h1><p>Choose the books your table uses. Follow every option back to its page.</p></div><span className="badge teal">{books.length} SOURCES · {visiblePdfs.length} PDFS</span></div>
  <form className="book-search-form" onSubmit={search}><div className="search"><Search size={19}/><input aria-label="Search sourcebook text" placeholder="Search every page of your books…" value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label="Search in book" value={bookId} onChange={e=>setBookId(e.target.value)}><option value="all">All sourcebooks</option>{sortedBooks.filter(b=>!b.pdfOnly).map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select><button className="button primary" disabled={busy||query.trim().length<3}>{busy?'Searching…':'Search pages'}</button></form>
  <div className="book-sort-toolbar"><label htmlFor="book-sort">Sort sourcebooks</label><select id="book-sort" aria-label="Sort sourcebooks" value={sort} onChange={e=>setSort(e.target.value)}>{bookSortOptions.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  {error&&<div className="notice warning">{error}</div>}{searched&&<section className="panel book-search-results"><div className="panel-heading"><h2>{results.length} matching pages</h2><button className="text-link" onClick={()=>setSearched(false)}>Back to books</button></div>{sortedResults.slice(0,100).map(r=><button key={r.book.id+r.page.pdfPage} onClick={()=>onOpen(r.book.id,r.page.pdfPage,query)}><strong>{r.book.title} <span>p. {r.page.printedPage||'PDF '+r.page.pdfPage}</span></strong><p>{r.excerpt}</p><ChevronRight size={15}/></button>)}{results.length>100&&<p className="result-limit">Showing 100 pages. Choose a book or refine your search.</p>}{!results.length&&!busy&&<p className="result-limit">No pages found. Try a shorter phrase or another spelling.</p>}</section>}
  {!searched&&<><div className="notice slim"><BookOpen size={17}/><span>Read the original PDFs, including their tables and artwork. Enabled indexed books supply builder options. Miniatures Handbook and Kobold Quarterly 1 are PDF references; their options are not yet indexed.</span></div><div className="book-grid">{sortedBooks.map(b=><article className="book-card" key={b.id}><button className="book-cover" style={{'--book-color':['#374b60','#696047','#684c55','#42645c'][books.indexOf(b)%4]}} onClick={()=>onOpen(b.id,Math.max(1,(b.toc.find(t=>/contents/i.test(t.name))?.pdfPage||3)))}><span>{b.code}</span><BookOpen size={33} strokeWidth={1.2}/><strong>{b.title}</strong><small>{b.edition==='index'?'REFERENCE INDEX':b.edition+' EDITION'}</small></button><div className="book-card-body"><div className="book-edition"><span>{b.pdfPages} pages</span>{b.edition==='3.0'&&<span className="badge gold">CONVERSION REVIEW</span>}</div><p>{Object.entries(b.counts).filter(([k,n])=>k!=='rules'&&n).map(([k,n])=>`${n} ${n===1?k:k==='class'?'classes':k==='race'?'races':k+'s'}`).join(' · ')||(b.pdfOnly?'Original PDF reference':'Searchable rules and chapter references')}</p><div className="book-card-actions">{!b.pdfOnly&&<label className="checkbox-label"><input type="checkbox" checked={enabled.includes(b.id)} onChange={()=>toggle(b.id)}/> Enabled</label>}<button className="text-link" onClick={()=>onOpen(b.id,1)}>Read PDF <ArrowUpRight size={13}/></button>{pdfs.filter(p=>p.bookId===b.id).map((p,i)=><a className="text-link" key={p.id} href={pdfUrl(p.id,true)} download={p.filename}>Download PDF{i>0?" (alternate copy)":""} <Download size={13}/></a>)}</div></div></article>)}</div></>}
 </>;
}

export function BookReader({bookId,initialPage=1,query='',onClose}){
 const book=allBooks.find(b=>b.id===bookId),[data,setData]=useState(null),[page,setPage]=useState(initialPage),[pageInput,setPageInput]=useState(''),[error,setError]=useState(''),[contents,setContents]=useState(false),[mode,setMode]=useState('pdf'),[pdfError,setPdfError]=useState('');
 const pdf=pdfs.find(p=>p.bookId===bookId);
 useEffect(()=>{let live=true;setPdfError('');if(pdf)fetch(pdfUrl(pdf.id),{method:'HEAD'}).then(r=>{if(!r.ok)throw Error('The PDF is temporarily unavailable. Please try opening it again.');}).catch(e=>{if(live)setPdfError(e.message);});return()=>{live=false;};},[bookId]);
 useEffect(()=>{let live=true;setData(null);setError('');setPage(initialPage);setMode('pdf');if(book?.pdfOnly)return;loadBook(bookId).then(v=>{if(live)setData(v);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[bookId,initialPage]);
 useEffect(()=>{const handler=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();onClose();}};document.addEventListener('keydown',handler,true);const before=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',handler,true);document.body.style.overflow=before;};},[]);
 const p=data?.pages[page-1];
 function go(e){e.preventDefault();const n=Number(pageInput),match=data?.pages.find(p=>p.printedPage===n);if(mode==='pdf'&&Number.isInteger(n)&&n>=1&&n<=book.pdfPages){setPage(n);setPageInput('');}else if(match){setPage(match.pdfPage);setPageInput('');}}
 function highlighted(text){if(!query)return text;const pieces=text.split(new RegExp('('+query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi'));return pieces.map((s,i)=>s.toLowerCase()===query.toLowerCase()?<mark key={i}>{s}</mark>:s);}
 return <div className="book-reader-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="book-reader" role="dialog" aria-modal="true" aria-label={book?.title||'Sourcebook'}><header><div><BookOpen size={22}/><h2>{book?.title}</h2><span className="badge">{book?.edition==='index'?'INDEX':book?.edition}</span></div><button className="icon-button" aria-label="Close sourcebook" onClick={onClose}><X size={21}/></button></header><nav className="book-reader-controls"><div className="book-view-switch"><button className={`button compact ${mode==='pdf'?'active':''}`} onClick={()=>setMode('pdf')}>Original PDF</button><button className={`button compact ${mode==='text'?'active':''}`} disabled={book?.pdfOnly} onClick={()=>setMode('text')}>Searchable text</button></div><button className="button compact" onClick={()=>setContents(!contents)}>Contents</button><div className="book-pagination"><button className="icon-button" aria-label="Previous book page" disabled={page<=1} onClick={()=>setPage(page-1)}><ChevronLeft size={19}/></button><span>{p?.printedPage?'Printed p. '+p.printedPage:'PDF p. '+page}<small>PDF {page} / {book?.pdfPages}</small></span><button className="icon-button" aria-label="Next book page" disabled={page>=book?.pdfPages} onClick={()=>setPage(page+1)}><ChevronRight size={19}/></button></div><form onSubmit={go}><input aria-label={mode==='pdf'?'Go to PDF page':'Go to printed page'} type="number" min="1" value={pageInput} placeholder="Page" onChange={e=>setPageInput(e.target.value)}/><button className="button compact">Go</button></form></nav>
 {book?.edition==='3.0'&&<div className="notice warning"><AlertCircle size={16}/><span>This book predates the 3.5 revision. Its original rules are preserved; review conversions with your DM before using an option.</span></div>}
 {pdf&&<div className="book-pdf-actions"><span>{pdf.pages} pages · {(pdf.size/1024/1024).toFixed(1)} MB</span><a className="text-link" href={pdfUrl(pdf.id)+'#page='+page} target="_blank" rel="noreferrer">Open PDF in a new tab <ArrowUpRight size={13}/></a><a className="text-link" href={pdfUrl(pdf.id,true)} download={pdf.filename}>Download original PDF <Download size={13}/></a></div>}
 <div className={`book-reader-body ${mode==='pdf'?'pdf-mode':''}`}>{contents&&<aside className="book-contents"><h3>Contents</h3>{book.toc.filter(t=>t.depth<=3).map((t,i)=><button key={i} style={{paddingLeft:12+(t.depth-1)*10}} onClick={()=>{setPage(t.pdfPage);setContents(false);}}>{t.name}<span>{t.pdfPage+(book.pageOffset||0)}</span></button>)}{!book.toc.length&&<p>This copy has no bookmarks. Use page navigation or search the book.</p>}</aside>}<article key={page}>{mode==='pdf'?(pdfError?<div className="book-pdf-error notice warning">{pdfError}</div>:<iframe className="book-pdf-frame" title={`${book?.title} original PDF`} src={pdfUrl(pdf.id)+'#page='+page+'&view=FitH'}/>):<><span className="book-page-label">{book?.title} · {p?.printedPage?'p. '+p.printedPage:'PDF p. '+page}</span>{error?<p className="notice warning">{error}</p>:!data?<p>Loading source…</p>:<div className="book-page-text">{highlighted(p?.text||'This page contains artwork or no readable text.')}</div>}{p?.ocr&&<p className="book-text-note">Text recognized from the scanned page. Check the original PDF if a number or table looks ambiguous.</p>}</>}</article></div></section></div>;
}

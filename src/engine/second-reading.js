// Second reading of book pages (review item A1 of CRE-007): what OCR read
// where the text layer has a line. scripts/second-reading.py writes one file
// per book (src/rules-data/second-readings/<id>.json); the creature build
// compares the lines of each stat block with it. Pure and deterministic: the
// committed file is the only input, OCR is never run by the build.
export const SECOND_READING_SCHEMA_VERSION=1;
export const SECOND_READING_RESULTS=['agree','differs','not-read'];

// Differences that are typesetting, not content: dashes and the minus sign,
// quotes, the multiplication sign, compatibility forms (ligatures, ½) and
// spacing. OCR reads every dash as a hyphen, so the text layer's en dash
// ("–1 size") and em dash ("Level Adjustment: —") compare as one.
export function normalizeReading(s){
 return String(s).normalize('NFKC')
  .replace(/[\u2010-\u2015\u2212]/g,'-')
  .replace(/[\u2018\u2019\u201a\u201b\u2032`]/g,"'")
  .replace(/[\u201c\u201d\u201e\u2033]/g,'"')
  .replace(/\u00d7/g,'x')
  .replace(/\s+/g,' ').trim();
}
// The parts of a line that carry numbers: digits, signs, slashes. A
// difference there can change a statistic; any other difference is text.
const numbers=s=>s.replace(/[^0-9+\-/]/g,'');

// printed: the reader file's line; read: the OCR text for the same place
// (null when the line had no text layer match).
export function compareReading(printed,read){
 if(read===null||read===undefined)return {result:'not-read'};
 const a=normalizeReading(printed),b=normalizeReading(read);
 // OCR splits and joins words ("flat- footed", "+3/ +12"); spacing alone is
 // not a difference.
 if(a===b||a.replace(/ /g,'')===b.replace(/ /g,''))return {result:'agree'};
 return {result:'differs',kind:numbers(a)===numbers(b)?'text':'numbers'};
}

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const isInt=v=>Number.isInteger(v)&&v>0;
const HEX=/^[0-9a-f]{64}$/;
export function validateSecondReading(file,book){
 const errors=[];
 if(!isObj(file)||file.schemaVersion!==SECOND_READING_SCHEMA_VERSION||file.kind!=='second-reading')return ['second reading: schema'];
 if(typeof file.bookId!=='string'||!file.bookId)errors.push('second reading: bookId');
 const m=file.method;
 if(!isObj(m)||!['renderer','dpi','ocr','language','languageDataSha256','pageSegmentation'].every(k=>m[k]!==undefined)||!HEX.test(m.languageDataSha256||''))errors.push('second reading: method');
 if(!isObj(file.source)||!HEX.test(file.source.sha256||'')||!isInt(file.source.pages))errors.push('second reading: source');
 if(!Array.isArray(file.pages)||!file.pages.length)return [...errors,'second reading: pages'];
 const seen=new Set();
 for(const p of file.pages){
  const where='second reading page '+p?.pdfPage;
  if(!isObj(p)||!isInt(p.pdfPage)||seen.has(p.pdfPage)||!HEX.test(p.extractedPageSha256||'')||!Array.isArray(p.lines)){errors.push(where);continue;}
  seen.add(p.pdfPage);
  if(!p.lines.every(l=>l===null||isObj(l)&&typeof l.ocr==='string'&&typeof l.conf==='number'))errors.push(where+': lines');
  if(book){
   const page=book.pages[p.pdfPage-1];
   const count=page?page.text.split('\n').filter(l=>l.trim()).length:-1;
   if(count!==p.lines.length)errors.push(where+': '+p.lines.length+' lines, the reader file page has '+count);
  }
 }
 return errors;
}

// Second reading of book pages (review item A1 of CRE-007): what OCR read
// where the text layer has a line. scripts/second-reading.py writes one file
// per book (src/rules-data/second-readings/<id>.json); the creature build
// compares the lines of each stat block with it. Pure and deterministic: the
// committed file is the only input, OCR is never run by the build.
//
// Schema version 2: every page is read in several passes (the page rendered
// at each resolution of method.dpi); a line keeps what each pass read. A line
// agrees when one pass reads it as the text layer has it; it differs only
// when every pass reads it differently. The calibration on the Monster Manual
// (ARCANUM_CREATURE_DATA.md, Second reading) showed that the two passes err on
// different lines, so the passes cut the noise without hiding a line that both
// read differently.
export const SECOND_READING_SCHEMA_VERSION=2;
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
  // Runs of dashes and the tilde OCR gives for a dash.
  .replace(/~/g,'-').replace(/-{2,}/g,'-')
  // The bonus feat superscript B (text layer "AlertnessB,") is read as ®, ’
  // or ?, or not at all; and a double quote is read as an asterisk and the
  // other way round. Neither carries a statistic.
  .replace(/([a-z)]) ?[B\u00ae'?](?=[,\s]|$)/g,'$1')
  .replace(/"/g,'*')
  .replace(/\s+/g,' ').trim();
}

// What OCR reads for the old-style figures of a book font where the text has
// a digit: "1dé" or "1dé6" for 1d6, "1ds" for 1d8, "Sth" for 5th, "sth" for
// 8th, "o ft." for 0 ft. Applied to the OCR side only. Each maps a letter that
// cannot be part of the printed text in that place to the digit it looks
// like; a different digit still differs.
export function ocrFigures(s){
 return s
  .replace(/(\d)d(?:\u00e96?|6\u00e9)/g,'$1d6')
  .replace(/(\d)ds\b/g,'$1d8')
  .replace(/(^|[\s(\-])S(?=th\b)/g,'$15')
  .replace(/(^|[\s(\-])s(?=th\b)/g,'$18')
  .replace(/(^|[\s/])[oO](?= ?ft\b)/g,'$10');
}
// Marks at the ends of a line: rules, frame edges and specks of the page
// image the line box takes in, and the hyphen of a word broken at the line
// end (after a letter). Stripped on both sides. Any other dash is kept: at
// the start of a line it can be a minus sign, at the end a value ("+0/—",
// "Level Adjustment: —").
const ends=s=>s.replace(/^[\s_=|*'«»]+/,'').replace(/[\s_=|'«»]+$/,'').replace(/(?<=[A-Za-z])-$/,'');
// A line that starts with a stat block label ("Saves: ..."): OCR often loses
// or lowercases the label's first letter, which the reader would not accept
// anyway. The label is compared without its first letter, case aside.
const LABEL=/^([A-Z])([A-Za-z/ ]{1,24}):/;
function label(a,b){
 const m=a.match(LABEL);
 if(!m)return [a,b];
 const rest=m[2]+':';
 const at=b.toLowerCase().indexOf(rest.toLowerCase());
 return at>=0&&at<=1?[a.slice(m[0].length),b.slice(at+rest.length)]:[a,b];
}
// The parts of a line that carry numbers: digits, signs, slashes. A
// difference there can change a statistic; any other difference is text.
const numbers=s=>s.replace(/[^0-9+\-/]/g,'');

// One pass: agree, or differs with the kind of the difference.
function comparePass(printed,read){
 let a=ends(normalizeReading(printed)),b=ends(ocrFigures(normalizeReading(read)));
 [a,b]=label(a,b);
 // OCR splits and joins words ("flat- footed", "+3/ +12"); spacing alone is
 // not a difference.
 a=a.trim();b=b.trim();
 if(a===b||a.replace(/ /g,'')===b.replace(/ /g,''))return {result:'agree'};
 return {result:'differs',kind:numbers(a)===numbers(b)?'text':'numbers'};
}
// printed: the reader file's line; reads: what each pass read in the same
// place (null when the line had no text layer match). A line differs in
// numbers only when every pass differs in numbers.
export function compareReading(printed,reads){
 if(reads===null||reads===undefined)return {result:'not-read'};
 const passes=(Array.isArray(reads)?reads:[reads]).map(r=>comparePass(printed,r));
 if(passes.some(p=>p.result==='agree'))return {result:'agree'};
 return {result:'differs',kind:passes.every(p=>p.kind==='numbers')?'numbers':'text'};
}

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const isInt=v=>Number.isInteger(v)&&v>0;
const HEX=/^[0-9a-f]{64}$/;
export function validateSecondReading(file,book){
 const errors=[];
 if(!isObj(file)||file.schemaVersion!==SECOND_READING_SCHEMA_VERSION||file.kind!=='second-reading')return ['second reading: schema'];
 if(typeof file.bookId!=='string'||!file.bookId)errors.push('second reading: bookId');
 const m=file.method;
 if(!isObj(m)||!['renderer','dpi','ocr','language','languageDataSha256','pageSegmentation'].every(k=>m[k]!==undefined)||!HEX.test(m.languageDataSha256||'')||!Array.isArray(m.dpi)||!m.dpi.length||!m.dpi.every(isInt)||new Set(m.dpi).size!==m.dpi.length)errors.push('second reading: method');
 const passes=Array.isArray(m?.dpi)?m.dpi.length:0;
 if(!isObj(file.source)||!HEX.test(file.source.sha256||'')||!isInt(file.source.pages))errors.push('second reading: source');
 if(!Array.isArray(file.pages)||!file.pages.length)return [...errors,'second reading: pages'];
 const seen=new Set();
 for(const p of file.pages){
  const where='second reading page '+p?.pdfPage;
  if(!isObj(p)||!isInt(p.pdfPage)||seen.has(p.pdfPage)||!HEX.test(p.extractedPageSha256||'')||!Array.isArray(p.lines)){errors.push(where);continue;}
  seen.add(p.pdfPage);
  if(!p.lines.every(l=>l===null||isObj(l)&&Object.keys(l).sort().join()==='conf,read'&&Array.isArray(l.read)&&l.read.length===passes&&l.read.every(t=>typeof t==='string')&&Array.isArray(l.conf)&&l.conf.length===passes&&l.conf.every(c=>typeof c==='number')))errors.push(where+': lines');
  if(book){
   const page=book.pages[p.pdfPage-1];
   const count=page?page.text.split('\n').filter(l=>l.trim()).length:-1;
   if(count!==p.lines.length)errors.push(where+': '+p.lines.length+' lines, the reader file page has '+count);
  }
 }
 return errors;
}

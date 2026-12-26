// Classic 3.5 stat blocks (Monster Manual, Monster Manual III) from the
// extracted page text of a reader file (public/books/<id>.json). Pure: the
// caller passes the parsed reader file. Only single-column stat blocks are
// read: a "Hit Dice:" line that carries its own value. Multi-column blocks
// (label lines without a value, values on the following lines) are reported
// as skipped, never guessed.
import {CLASSIC_LABELS,SIZES} from '../../src/engine/creature-statblock.js';

const startsLabel=(line,label)=>line.startsWith(label+':');
// Misprinted labels seen inside Monster Manual stat blocks (Pit Fiend "AC:",
// Phase Spider "Special Qualitiy:"). They are read only inside a block, and
// the printed label is kept with the field for its citation.
export const LABEL_ALIASES={'AC':'Armor Class','Special Qualitiy':'Special Qualities'};
const labelAt=line=>CLASSIC_LABELS.find(l=>startsLabel(line,l));
const printedLabelAt=line=>{
 const label=labelAt(line);
 if(label)return {label,printed:label};
 const alias=Object.keys(LABEL_ALIASES).find(a=>startsLabel(line,a));
 return alias?{label:LABEL_ALIASES[alias],printed:alias}:null;
};
const sizeLine=line=>SIZES.some(s=>line.startsWith(s+' '));
const balanced=s=>(s.match(/\(/g)||[]).length<=(s.match(/\)/g)||[]).length;
const DICE_VALUE=/^(?:\d+|1\/[248])\s?d\d+/;
// Running feet and illustration captions that the text layer places after
// the last stat block line of a page: the page number, and before it lines in
// capitals ("SHOCKER", "LIZARD") or short captions ("Purple worm").
const pageNumberLine=(text,page)=>text===String(page.printedPage)||text===String(page.pdfPage);
const footerLine=text=>/^[A-Z][A-Z ,’'()-]+$/.test(text)||/^[A-Z][a-z’'-]+(?: [A-Za-z’'-]+){0,2}$/.test(text);
// Inside a field, a line in capitals ("ELADRIN", "WINTER WOLF") or an
// artist credit ("Illus. by ...") is a heading or caption the text layer put
// between two stat block lines; it and the rest of that field's lines are not
// part of the value. The first part (the text after the label) is never cut.
const captionLine=text=>/^[A-Z][A-Z ’'-]*[A-Z]$/.test(text)&&/[A-Z]{3}/.test(text)||/\bIllus\. by\b/.test(text);
// Both strip functions record every line they remove, with the reason, so
// that each block accounts for all page lines it spans (review item A1).
// A field keeps its page lines (refs: page and line index) next to its
// parts, so that a second reading can be compared line by line.
function stripCaptions(f,removed){
 const at=f.parts.findIndex((p,i)=>i>0&&captionLine(p));
 if(at<0)return;
 removed.push({text:f.parts[at],pdfPage:f.refs[at].pdfPage,at:f.refs[at].at,reason:'caption inside a field'});
 for(let k=at+1;k<f.parts.length;k++)removed.push({text:f.parts[k],pdfPage:f.refs[k].pdfPage,at:f.refs[k].at,reason:'after a caption inside a field'});
 f.parts=f.parts.slice(0,at);f.refs=f.refs.slice(0,at);
}
function stripFooter(f,page,removed){
 const parts=f.parts;
 if(parts.length<2||!pageNumberLine(parts[parts.length-1],page))return;
 let end=parts.length-1;
 while(end>1&&footerLine(parts[end-1]))end--;
 for(let k=end;k<parts.length;k++)removed.push({text:parts[k],pdfPage:f.refs[k].pdfPage,at:f.refs[k].at,reason:k===parts.length-1?'page number':'running foot or caption before the page number'});
 f.parts=parts.slice(0,end);f.refs=f.refs.slice(0,end);
}
const ref=l=>({pdfPage:l.pdfPage,at:l.at});

// Lines of a page with their page number; a block may continue on the next
// page, so the walker can step across one page boundary.
// A label broken across two lines ("Challenge" / "Rating: 7") is joined
// into one line; the citation text is unchanged because line breaks count as
// spaces there.
// Each line keeps at: its index among the page's non-empty lines (two
// indexes for a joined label).
function pageLines(book,pdfPage){
 const page=book.pages[pdfPage-1];
 const lines=page?page.text.split('\n').map(text=>text.trim()).filter(Boolean).map((text,k)=>({text,pdfPage,at:[k]})):[];
 const out=[];
 for(let i=0;i<lines.length;i++){
  const next=lines[i+1];
  const split=next&&CLASSIC_LABELS.find(l=>l.includes(' ')&&l.startsWith(lines[i].text+' ')&&next.text.startsWith(l.slice(lines[i].text.length+1)+':'));
  if(split){out.push({text:lines[i].text+' '+next.text,pdfPage,at:[...lines[i].at,...next.at]});i++;}
  else out.push(lines[i]);
 }
 return out;
}

// range: {first, last} PDF pages to search (a block may run one page past last).
export function extractClassicStatBlocks(book,range={first:1,last:book.pages.length}){
 const blocks=[],skipped=[];
 for(const page of book.pages.slice(range.first-1,range.last)){
  const lines=pageLines(book,page.pdfPage);
  lines.forEach((line,i)=>{
   if(!startsLabel(line.text,'Hit Dice'))return;
   const value=line.text.slice('Hit Dice:'.length).trim();
   const before=lines.slice(Math.max(0,i-4),i).map(l=>l.text);
   if(!value){skipped.push({pdfPage:page.pdfPage,reason:'multi-column stat block',context:before.slice(-2)});return;}
   if(!DICE_VALUE.test(value)){skipped.push({pdfPage:page.pdfPage,reason:'not a creature stat block (template or rules text)',context:before.slice(-2)});return;}
   // Size and type: walk back to the line that starts with a size word.
   let t=i-1,typeLine=null;
   while(t>=0&&i-t<=3){
    const joined=lines.slice(t,i).map(l=>l.text).join(' ');
    if(sizeLine(lines[t].text)&&balanced(joined)){typeLine={text:joined,pdfPage:page.pdfPage,firstLine:t};break;}
    t--;
   }
   if(!typeLine){skipped.push({pdfPage:page.pdfPage,reason:'no size and type line before Hit Dice',context:before.slice(-2)});return;}
   const nameLines=lines.slice(Math.max(0,typeLine.firstLine-2),typeLine.firstLine).map(l=>l.text);
   // Field values: from each label to the next label, in printed order. The
   // walk may continue on the next page when the block is split.
   const fields={},order=[],removed=[];
   // Completeness accounting: every line the walk passes is either part of
   // a field or recorded as removed with a reason.
   let walked=0;
   let current=null,j=i,pageNo=page.pdfPage,stream=lines,crossed=false,done=false,interleaved=false;
   while(!done){
    if(j>=stream.length){
     if(crossed)break;
     if(current)stripFooter(fields[current],book.pages[pageNo-1],removed);
     crossed=true;pageNo++;stream=pageLines(book,pageNo);j=0;
     // Lines before the next label are running heads and page numbers,
     // except when the field broke off mid-line ("cold iron, dark-" /
     // "vision 60 ft., …"): then the prose lines continue it.
     const head=[];
     while(j<stream.length&&!labelAt(stream[j].text))head.push(stream[j++]);
     walked+=head.length;
     const last=current?fields[current].parts.at(-1)||'':'';
     const continues=current&&/[-,]$/.test(last.trim());
     for(const x of head){
      const skip=pageNumberLine(x.text,book.pages[pageNo-1])||footerLine(x.text);
      if(continues&&!skip){fields[current].parts.push(x.text);fields[current].refs.push(ref(x));}
      else removed.push({text:x.text,pdfPage:pageNo,at:x.at,reason:continues?'running head or page number on the next page':'running head on the next page'});
     }
     continue;
    }
    const l=stream[j],found=printedLabelAt(l.text),label=found?.label;
    walked++;
    if(label&&!fields[label]&&(!current||CLASSIC_LABELS.indexOf(label)>CLASSIC_LABELS.indexOf(current))){
     current=label;order.push(label);
     fields[label]={parts:[l.text.slice(found.printed.length+1).trim()],refs:[ref(l)],pdfPage:l.pdfPage,printed:found.printed};
     if(label==='Level Adjustment'){
      // A value the text layer puts on a line of its own (Monster Manual
      // III, warbound impaler: "Level Adjustment:" / "—").
      if(!fields[label].parts[0]&&j+1<stream.length&&/^(?:—|[+–-]?\d+)$/.test(stream[j+1].text.trim())){fields[label].parts.push(stream[++j].text);fields[label].refs.push(ref(stream[j]));walked++;}
      // The value can wrap ("+3" / "(cohort)"); the description follows.
      while(j+1<stream.length&&(/^\(/.test(stream[j+1].text.trim())||!balanced(fields[label].parts.join(' ')))){fields[label].parts.push(stream[++j].text);fields[label].refs.push(ref(stream[j]));walked++;}
      done=true;
     }
    }else if(current){
     // A bare label line ("Hit Dice:") or a label out of order means the
     // text layer has run into another stat block: do not read this one.
     if(label||CLASSIC_LABELS.some(x=>l.text===x+':')){interleaved=true;break;}
     fields[current].parts.push(l.text);fields[current].refs.push(ref(l));
    }
    j++;
   }
   if(interleaved){skipped.push({pdfPage:page.pdfPage,reason:'stat block interleaved with another stat block in the text layer',context:[...nameLines,typeLine.text]});return;}
   if(!fields['Level Adjustment']){skipped.push({pdfPage:page.pdfPage,reason:'stat block end (Level Adjustment) not found',context:[...nameLines,typeLine.text]});return;}
   const out={};
   let consumed=0;
   for(const label of order){
    const f=fields[label];
    stripCaptions(f,removed);
    consumed+=f.parts.length;
    out[label]={raw:f.parts.filter(Boolean),pdfPage:f.pdfPage,refs:f.refs};
    if(f.printed!==label)out[label].printedLabel=f.printed;
   }
   // From Hit Dice to the end of Level Adjustment, every line walked is a
   // field line or a removed line; a mismatch is a reader error.
   if(consumed+removed.length!==walked)throw Error(`Stat block line accounting failed on PDF page ${page.pdfPage}: ${walked} lines walked, ${consumed} in fields, ${removed.length} removed`);
   blocks.push({pdfPage:page.pdfPage,nameLines,typeLine:{raw:lines.slice(typeLine.firstLine,i).map(l=>l.text),pdfPage:page.pdfPage,refs:lines.slice(typeLine.firstLine,i).map(ref)},fields:out,order,lines:walked+(i-typeLine.firstLine),removed});
  });
 }
 return {blocks,skipped};
}

// Stat blocks of the bundled Revised 3.5 SRD (public/compendium.json) as a
// second source for the Monster Manual pilot. Pure: the caller passes the
// parsed compendium. Every SRD table column becomes one block with the same
// raw "label -> text" shape the Monster Manual extractor produces.
const LABEL=/^([A-Z][A-Za-z/ ]+?)\s*:$/;
// A few SRD tables write "Hit Dice :" or use td cells for the labels.
const isHitDice=cell=>/^Hit Dice\s*:$/.test(cell?.text||'');
// The SRD keeps the same misprinted labels as the book in a few tables.
const LABEL_ALIASES={'AC':'Armor Class','Special Qualitiy':'Special Qualities'};
const strip=html=>String(html)
 .replace(/<sup>\s*B\s*<\/sup>/g,'B')
 .replace(/<br\s*\/?>/g,' ')
 .replace(/<[^>]+>/g,'')
 .replace(/\s+/g,' ').trim();

function tableRows(table){
 return [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/<(td|th)>([\s\S]*?)<\/\1>/g)].map(c=>({tag:c[1],text:strip(c[2])})));
}

// Returns [{entryId, entryName, name, column, columns, typeLine, lines:{label:text}}].
export function srdStatBlocks(compendium){
 return srdStatBlockTables(compendium).blocks;
}
// Also returns the SRD tables with a Hit Dice row that could not be read.
export function srdStatBlockTables(compendium){
 const blocks=[],problems=[];
 for(const entry of compendium){
  if(entry.kind!=='monster'||typeof entry.html!=='string')continue;
  // Walk headings and tables in document order: a table without a header
  // row of names belongs to the closest heading before it.
  let heading=null;
  for(const m of entry.html.matchAll(/<h[2-4]>([\s\S]*?)<\/h[2-4]>|<table>([\s\S]*?)<\/table>/g)){
   if(m[1]!==undefined){heading=strip(m[1]);continue;}
   const rows=tableRows(m[2]);
   const hd=rows.findIndex(r=>isHitDice(r[0]));
   if(hd<0){if(/Hit Dice/.test(m[2]))problems.push({entryId:entry.id,heading,reason:'Hit Dice row not recognised'});continue;}
   if(hd<1){problems.push({entryId:entry.id,heading,reason:'no size and type row above Hit Dice'});continue;}
   const typeRow=rows[hd-1],nameRow=hd>=2?rows[hd-2]:null;
   const columns=typeRow.length-1;
   if(columns<1){problems.push({entryId:entry.id,heading,reason:'no stat block columns'});continue;}
   for(let col=1;col<=columns;col++){
    const lines={};
    for(const r of rows.slice(hd)){
     const label=r[0]&&LABEL.exec(r[0].text);
     if(!label)continue;
     const key=LABEL_ALIASES[label[1]]||label[1];
     // A row with fewer cells than columns spans them (rare); use its last cell.
     const cell=r[col]||r[r.length-1];
     lines[key]=cell?cell.text:'';
    }
    const name=nameRow&&nameRow.length===typeRow.length?nameRow[col].text:(columns===1?(heading||entry.name):null);
    blocks.push({entryId:entry.id,entryName:entry.name,url:entry.url,name,column:col,columns,typeLine:typeRow[col].text,lines});
   }
  }
 }
 return {blocks,problems};
}

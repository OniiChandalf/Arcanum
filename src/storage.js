// Browser save of characters, custom content, rolls and settings (SAVE-001).
//
// Saved data this version cannot read (damaged JSON, or a store written by a
// newer or unknown Arcanum version) must never be silently replaced by an
// empty store. Before this module, readStore returned an empty store in those
// cases and the next save overwrote the original, deleting every character.
//
// Policy:
// - Current version: used as before.
// - Nothing stored: an empty store, saved normally.
// - Damaged or unknown-version data: the original text is first copied to a
//   backup key. Only if that copy succeeded does the session save normally.
// - Data from a newer version (for example after a rollback of the app): the
//   original is left alone and nothing is saved in this session, so the newer
//   version still finds its data. The text is still offered for download.
// A failed backup also blocks saving. The UI shows a notice in every such case.

export const STORE_VERSION=1;
export const STORE_KEY='arcanum35-v1';
export const STORE_BACKUP_KEY='arcanum35-v1-unreadable-backup';

export const emptyStore=()=>({version:STORE_VERSION,characters:[],custom:[],rolls:[],favorites:[]});

// Pure: classify the raw text found under STORE_KEY.
export function classifyStoredData(raw){
 if(raw===null||raw===undefined)return {status:'empty'};
 let value;
 try{value=JSON.parse(raw);}catch{return {status:'unreadable',reason:'damaged'};}
 // The previous reader treated a stored JSON null like a missing store.
 if(value===null)return {status:'empty'};
 if(typeof value!=='object'||Array.isArray(value))return {status:'unreadable',reason:'damaged'};
 if(value.version===STORE_VERSION)return {status:'ok',store:value};
 if(Number.isInteger(value.version)&&value.version>STORE_VERSION)return {status:'unreadable',reason:'newer',version:value.version};
 return {status:'unreadable',reason:'unknown-version'};
}

// Opens the store through a Storage-like object ({getItem,setItem}).
// Returns {store, problem}. problem is null when nothing went wrong; otherwise
// {reason, raw, backupKey|null, saveBlocked}.
export function openStore(storage){
 let raw;
 try{raw=storage.getItem(STORE_KEY);}
 catch{return {store:emptyStore(),problem:null};}
 const found=classifyStoredData(raw);
 if(found.status==='ok')return {store:found.store,problem:null};
 if(found.status==='empty')return {store:emptyStore(),problem:null};
 if(found.reason==='newer')return {store:emptyStore(),problem:{reason:'newer',version:found.version,raw,backupKey:null,saveBlocked:true}};
 const backupKey=preserve(storage,raw);
 return {store:emptyStore(),problem:{reason:found.reason,raw,backupKey,saveBlocked:!backupKey}};
}

// Copies raw to a backup key without overwriting a different earlier backup.
// Returns the key that holds the copy, or null if it could not be written.
function preserve(storage,raw){
 const keys=[STORE_BACKUP_KEY,STORE_BACKUP_KEY+'-'+Date.now()];
 for(const key of keys){
  let existing;
  try{existing=storage.getItem(key);}catch{return null;}
  if(existing===raw)return key;
  if(existing!==null)continue;
  try{storage.setItem(key,raw);}catch{return null;}
  try{if(storage.getItem(key)===raw)return key;}catch{}
  return null;
 }
 return null;
}

// What the recovery export should contain: the stored data as it is, parsed
// when it is JSON, otherwise the raw text. Never a substituted empty store.
export function recoveryData(storage){
 let raw=null;
 try{raw=storage.getItem(STORE_KEY);}catch{}
 if(raw===null)return emptyStore();
 try{const value=JSON.parse(raw);if(value!==null)return value;}catch{}
 return {unreadableText:raw};
}

export function storeProblemMessage(problem){
 if(!problem)return '';
 if(problem.reason==='newer')return 'This browser\'s Arcanum data was saved by a newer version of Arcanum (data version '+problem.version+'). It has been left untouched and nothing is saved in this session. Reload the page to get the current version, or download the data to keep a copy.';
 const what=problem.reason==='damaged'?'could not be read (the saved data is damaged)':'was saved in a format this version does not know';
 if(problem.backupKey)return 'Your saved Arcanum data '+what+'. The original has been kept unchanged in this browser as a backup ('+problem.backupKey+'); download it to keep a copy. Arcanum started with an empty collection.';
 return 'Your saved Arcanum data '+what+' and no backup copy could be written. It has been left untouched and nothing is saved in this session. Download the data to keep a copy.';
}

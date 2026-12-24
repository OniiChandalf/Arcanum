// Quoted class skill lists for supplement classes whose catalog entry in
// src/book-classes.json has no class skills (issue DATA-005). Without a list,
// `classSkill` in src/rules.js treats every skill as cross-class for such a
// class. A record applies only to the catalog class it names: same class ID
// and same reference entry, and only while that catalog entry still has no
// list of its own. A custom class with the same ID gets nothing.
//
// One file per book in src/rules-data/class-skills/. Add a new book by
// importing its file and adding it to BOOKS.
import bookOfExaltedDeeds from '../rules-data/class-skills/book-of-exalted-deeds.json' with {type:'json'};
import completeDivine from '../rules-data/class-skills/complete-divine.json' with {type:'json'};
import completeAdventurer from '../rules-data/class-skills/complete-adventurer.json' with {type:'json'};
import eberronCampaignSetting from '../rules-data/class-skills/eberron-campaign-setting.json' with {type:'json'};
import completeArcane from '../rules-data/class-skills/complete-arcane.json' with {type:'json'};
import savageSpecies from '../rules-data/class-skills/savage-species.json' with {type:'json'};

export const BOOKS=[bookOfExaltedDeeds,completeDivine,completeAdventurer,eberronCampaignSetting,completeArcane,savageSpecies];
const ID=/^[a-z0-9][a-z0-9-]*$/;
const STATUS=['SOURCE_VERIFIED'];
// "The X's class skills (and the key ability for each skill) are",
// "The class skills of a X (and the key ability for each skill) are" and
// "All skills are class skills for a X".
const PARAGRAPH=/class skills[^()]{0,60}\(and the key ability for each skill\)|^all skills are class skills for /i;
// Psionic skills are out of scope (owner decision, DOM-001).
const PSIONIC=['knowledge-psionics','psicraft','use-psionic-device'];
// Squashed text with line-break hyphens removed ("abil- ity").
const paragraphText=q=>q.replace(/\s+/g,' ').replace(/(\w)- (\w)/g,'$1$2');
const validPage=p=>Number.isInteger(p?.pdfPage)&&p.pdfPage>=1&&/^[a-f0-9]{64}$/.test(p?.extractedPageSha256||'');

// The source parts of a record: its page, then the page the paragraph continues
// on when a table or page break splits it.
export function recordSources(r){return [{pdfPage:r.pdfPage,printedPage:r.printedPage,extractedPageSha256:r.extractedPageSha256,quote:r.quote},...(r.continuation?[r.continuation]:[])];}

export function validateBookClassSkills(book,skillIds=null){
 if(book?.schemaVersion!==1||book.kind!=='book-class-skills'||book.ruleSet!=='dnd-3.5'||!Array.isArray(book.records))return ['Invalid book class skill schema.'];
 const errors=[],ids=new Set(),known=id=>!skillIds||skillIds.has(id),at0='Book '+(book.bookId||'?')+': ';
 if(typeof book.bookId!=='string'||!ID.test(book.bookId))errors.push(at0+'missing book ID');
 if(!/^[a-f0-9]{64}$/.test(book.pdfSha256||''))errors.push(at0+'missing PDF fingerprint');
 if(!Array.isArray(book.limitations))errors.push(at0+'missing limitations');
 // Classes of the book that deliberately get no record (for example psionic ones).
 const excluded=book.excludedClasses??[];
 if(!Array.isArray(excluded)||excluded.some(e=>typeof e?.classId!=='string'||!ID.test(e.classId)||typeof e.reason!=='string'||!e.reason.trim()))errors.push(at0+'invalid excluded classes');
 else for(const e of excluded)if(book.records.some(r=>r?.classId===e.classId))errors.push(at0+e.classId+': excluded class must not have a record');
 for(const r of book.records){
  const at=at0+(r?.classId||'?')+': ';
  if(typeof r?.classId!=='string'||!ID.test(r.classId)||ids.has(r.classId))errors.push(at+'missing or duplicate class ID');ids.add(r?.classId);
  if(r?.referenceId!==book.bookId+'-class-'+r?.classId)errors.push(at+'reference ID must be the catalog entry of this book');
  if(!validPage(r))errors.push(at+'invalid source page');
  if(typeof r?.quote!=='string'||!PARAGRAPH.test(paragraphText(r.quote)))errors.push(at+'quote is not a Class Skills paragraph');
  if(r?.continuation!==undefined&&(!validPage(r.continuation)||r.continuation.pdfPage!==r.pdfPage+1||typeof r.continuation.quote!=='string'||!r.continuation.quote.trim()))errors.push(at+'invalid continuation');
  if(!Array.isArray(r?.skills)||!r.skills.length||new Set(r.skills).size!==r.skills.length||r.skills.some(s=>typeof s!=='string'||!known(s)))errors.push(at+'invalid skill list');
  if(r?.skills?.some?.(s=>PSIONIC.includes(s)))errors.push(at+'psionic skills are out of scope (DOM-001)');
  if(r?.unrepresented!==undefined&&(!Array.isArray(r.unrepresented)||r.unrepresented.some(s=>typeof s!=='string'||!s)))errors.push(at+'invalid unrepresented list');
  if(r?.notes!==undefined&&(!Array.isArray(r.notes)||r.notes.some(s=>typeof s!=='string'||!s)))errors.push(at+'invalid notes');
  if(!STATUS.includes(r?.verification?.status))errors.push(at+'missing verification status');
 }
 return errors;
}

const byClass=new Map(BOOKS.flatMap(b=>b.records.map(r=>[r.classId,{...r,bookId:b.bookId}])));

// The record for a resolved catalog class, or null. `cls` is the class object
// returned by getClass/allClasses.
export function bookClassSkillRecord(classId,cls){
 const r=byClass.get(classId);
 if(!r||!cls||cls.custom||cls.referenceId!==r.referenceId||cls.bookId!==r.bookId)return null;
 if(Array.isArray(cls.classSkills)||String(cls.classSkillsText||'').trim())return null;
 return r;
}

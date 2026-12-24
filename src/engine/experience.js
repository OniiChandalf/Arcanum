// Experience points: level thresholds, awards, spending and the multiclass
// XP penalty (PHB pp. 22, 58, 60, 88, 140; DMG pp. 172, 206).
//
// A character stores its XP as a ledger in `experience.entries`. A character
// without the field does not track XP (for example a group that levels by
// milestones) and nothing on the sheet changes for it. The total is the sum
// of the applied amounts; every entry records how its amount was reached so
// the sheet can explain it.
//
// Entry kinds:
//  start   first entry: the XP total when tracking began
//  award   XP earned, after the multiclass penalty and the one-level limit
//  spend   XP spent on a spell's XP component or on creating an item
//  adjust  DM correction (level loss, story award, mistakes), may be negative
//
// All functions are pure. They take the character's effective character
// level (ECL: class levels plus level adjustment) from the caller, which owns
// race data, so this module does not depend on the rest of the rules code.
import data from '../rules-data/experience.json' with {type:'json'};

export const experienceRules=data;
export const ENTRY_KINDS=['start','award','spend','adjust'];
export const MAX_ENTRIES=5000;
export const MAX_XP=1e9;
const MAX_NOTE=500;
const VERIFICATION=['SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK','SOURCEBOOK_VERIFIED_PENDING_ERRATA','VERIFIED'];
const TABLE=new Map(data.thresholds.table.map(r=>[r.level,r.xp]));
const LAST_TABLE_LEVEL=Math.max(...TABLE.keys());
const NPC_CLASSES=['adept','aristocrat','commoner','expert','warrior'];

function validSource(s){
 return !!s&&typeof s.bookId==='string'&&!!s.bookId&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')&&typeof s.quote==='string'&&!!s.quote.trim();
}
const sourced=rule=>Array.isArray(rule?.sources)&&rule.sources.length>0&&rule.sources.every(validSource);

export function validateExperienceRules(value){
 if(value?.schemaVersion!==1||value.kind!=='experience'||value.ruleSet!=='dnd-3.5')return ['Invalid experience rule schema.'];
 const errors=[],table=value.thresholds?.table;
 if(!Array.isArray(table)||!table.length)return ['Experience thresholds need a table.'];
 table.forEach((r,i)=>{
  if(r?.level!==i+1||!Number.isInteger(r.xp)||r.xp<0)errors.push('Threshold row '+(i+1)+' is out of order or invalid.');
  if(i===0&&r?.xp!==0)errors.push('1st level must need 0 XP.');
  if(i>0&&!(r?.xp>table[i-1].xp))errors.push('Threshold for level '+(i+1)+' does not increase.');
  if(!value.thresholds.tableSources?.[r?.source])errors.push('Threshold row '+(i+1)+' has no table source.');
 });
 for(const s of Object.values(value.thresholds.tableSources||{}))if(!s?.bookId||!Number.isInteger(s.pdfPage)||!/^[a-f0-9]{64}$/.test(s.extractedPageSha256||'')||!s.table)errors.push('Invalid threshold table source.');
 if(value.thresholds.beyondTable?.fromLevel!==table.length+1||value.thresholds.beyondTable?.perCurrentLevel!==1000)errors.push('Thresholds beyond the table must continue from the last row at 1,000 XP times the current level.');
 for(const key of ['thresholds','effectiveLevel','advancement','spending','multiclassPenalty'])if(!sourced(value[key]))errors.push('Rule '+key+' needs a quoted source.');
 if(value.multiclassPenalty?.percentPerClass!==20)errors.push('Multiclass penalty must be 20% per class.');
 const prestige=value.multiclassPenalty?.prestigeClasses;
 if(prestige!==undefined&&(typeof prestige?.count!=='boolean'||prestige.basis!=='campaign-ruling'||typeof prestige.decided!=='string'||typeof prestige.rule!=='string'))errors.push('Prestige class treatment must be a dated campaign ruling with a boolean count.');
 const races=new Set();
 for(const f of value.favoredClasses||[]){
  if(typeof f?.raceId!=='string'||races.has(f.raceId))errors.push('Favored class: missing or duplicate race '+f?.raceId);races.add(f?.raceId);
  if(f?.favored!=='any'&&typeof f?.favored?.classId!=='string')errors.push('Favored class of '+f?.raceId+' must be "any" or name a class.');
  if(!sourced(f))errors.push('Favored class of '+f?.raceId+' needs a quoted source.');
 }
 if(!VERIFICATION.includes(value.verification?.status)||!['PENDING_OWNER_CHECK','CHECKED'].includes(value.verification?.errata))errors.push('Missing verification status.');
 if(!Array.isArray(value.limitations)||!value.limitations.length)errors.push('Missing limitations.');
 return errors;
}

// Minimum XP to attain `level` (character level, or ECL for races with a
// level adjustment). PHB Table 3-2, DMG Table 6-19, then the DMG p. 206 rule.
export function xpForLevel(level){
 if(!Number.isInteger(level)||level<1)throw new RangeError('Level must be a whole number of at least 1.');
 if(TABLE.has(level))return TABLE.get(level);
 let xp=TABLE.get(LAST_TABLE_LEVEL);
 for(let current=LAST_TABLE_LEVEL;current<level;current++)xp+=current*data.thresholds.beyondTable.perCurrentLevel;
 return xp;
}

// Highest level whose threshold the XP total reaches.
export function levelForXp(xp){
 const total=Math.max(0,Math.floor(Number(xp)||0));
 let level=1;
 while(xpForLevel(level+1)<=total)level++;
 return level;
}

export function isTracked(ch){return !!ch?.experience&&Array.isArray(ch.experience.entries);}
export function experienceTotal(experience){return (experience?.entries||[]).reduce((n,e)=>n+(Number(e?.amount)||0),0);}

function thresholdSource(level){
 const row=data.thresholds.table.find(r=>r.level===level);
 if(row){const s=data.thresholds.tableSources[row.source];return {bookId:s.bookId,pdfPage:s.pdfPage,label:s.table};}
 const s=data.thresholds.sources.find(x=>x.bookId==='dungeon-master-s-guide');
 return {bookId:s.bookId,pdfPage:s.pdfPage,label:'DMG p. '+s.printedPage+' (beyond Table 6–19)'};
}

// XP state of a character at its current ECL.
export function experienceStatus(experience,ecl){
 if(!experience||!Array.isArray(experience.entries))return {tracked:false,ecl};
 const total=experienceTotal(experience),current=xpForLevel(ecl),next=xpForLevel(ecl+1),xpLevel=levelForXp(total);
 const issues=[];
 if(total<current)issues.push({code:'below-current-level',message:`The XP total is below the ${current.toLocaleString('en-US')} XP needed for ECL ${ecl}.`,detail:'Check the history with your DM. After level loss the character keeps fewer levels (PHB p. 171, DMG p. 296); otherwise record a DM correction.'});
 if(xpLevel>ecl+1)issues.push({code:'several-levels-pending',message:`The XP total reaches ECL ${xpLevel}, ${xpLevel-ecl} levels above the current ECL ${ecl}.`,detail:'A character advances one level at a time (PHB p. 58). Take the pending levels one by one.'});
 return {tracked:true,ecl,total,current,next,toNext:Math.max(0,next-total),progress:Math.max(0,Math.min(1,(total-current)/(next-current))),ready:total>=next,xpLevel,levelsAvailable:Math.max(0,xpLevel-ecl),issues,source:thresholdSource(ecl+1)};
}

// Class kind for the multiclass penalty. Base classes (PHB, supplement base
// classes and DMG NPC classes) count. Whether prestige and custom classes
// count is not stated in the available books (issue XP-001); prestige
// classes follow the recorded campaign ruling, custom classes stay uncertain.
export function penaltyClassKind(classData){
 if(!classData)return 'unknown';
 if(classData.custom)return 'custom';
 if(classData.core||NPC_CLASSES.includes(classData.id))return 'base';
 return 'prestige';
}

export function favoredClassFor(raceId){return data.favoredClasses.find(f=>f.raceId===raceId)||null;}

function penaltyFor(levels,excluded){
 const counted=Object.entries(levels).filter(([id,n])=>n>0&&!excluded.has(id));
 if(counted.length<2)return {percent:0,lagging:[]};
 const highest=Math.max(...counted.map(([,n])=>n)),lagging=counted.filter(([,n])=>n<highest-1).map(([id])=>id);
 return {percent:lagging.length*data.multiclassPenalty.percentPerClass,lagging};
}

// Multiclass XP penalty (PHB p. 60) for the class levels the character has
// now. `classLevels` maps class ID to class level, `kinds` maps class ID to
// penaltyClassKind, `raceId` selects the recorded favored class.
//
// Prestige classes follow the campaign ruling in the rule data (XP-001:
// the owner ruled that they do not count). Without a ruling they are
// uncertain. Each uncertain input (unknown favored class, custom class,
// prestige class without a ruling) is tried both ways. If every reading gives the same percentage it is
// certain; otherwise the result lists the possible percentages and needs a
// DM ruling.
export function multiclassXpPenalty(classLevels,kinds,raceId){
 const levels=Object.fromEntries(Object.entries(classLevels||{}).filter(([,n])=>n>0));
 const ids=Object.keys(levels),favored=favoredClassFor(raceId),reasons=[];
 // Favored-class readings for the classes that count: each reading is the
 // class to leave out (or none).
 const favoredOptions=counted=>{
  if(favored?.favored==='any'){
   const highest=Math.max(0,...counted.map(id=>levels[id]));
   // Ties: leaving out any one of the tied classes gives the same result.
   return [counted.find(id=>levels[id]===highest)??null];
  }
  if(favored)return [counted.includes(favored.favored.classId)?favored.favored.classId:null];
  return [null,...counted];
 };
 const prestigeRuling=data.multiclassPenalty.prestigeClasses?.count;
 const kindOf=id=>kinds?.[id]==='prestige'&&typeof prestigeRuling==='boolean'?(prestigeRuling?'base':'excluded'):kinds?.[id];
 const excludedPrestige=ids.filter(id=>kindOf(id)==='excluded');
 const uncertain=ids.filter(id=>!['base','excluded'].includes(kindOf(id)));
 const readings=new Map();
 for(let mask=0;mask<1<<uncertain.length;mask++){
  const dropped=[...excludedPrestige,...uncertain.filter((_,i)=>mask&(1<<i))],counted=ids.filter(id=>!dropped.includes(id));
  for(const fav of favoredOptions(counted)){
   const r=penaltyFor(levels,new Set([...(fav?[fav]:[]),...dropped]));
   if(!readings.has(r.percent))readings.set(r.percent,{...r,favored:fav,uncounted:dropped});
  }
 }
 const options=[...readings.keys()].sort((a,b)=>a-b);
 if(!favored&&ids.length>1)reasons.push('favored-class-unknown');
 const uncertainKinds=[...new Set(uncertain.map(id=>kinds?.[id]||'unknown'))];
 if(uncertain.length&&ids.length>1)reasons.push(...uncertainKinds.map(k=>k+'-class-treatment'));
 const certain=options.length===1;
 const base=readings.get(options[0]);
 return {
  percent:certain?options[0]:null,options,review:!certain,
  reasons:certain?[]:reasons,
  favoredClass:favored?(favored.favored==='any'?'any':favored.favored.classId):null,
  excludedFavored:certain?base.favored:null,
  lagging:certain?base.lagging:[],
  excludedPrestige,
  source:{bookId:data.multiclassPenalty.sources[0].bookId,pdfPage:data.multiclassPenalty.sources[0].pdfPage},
 };
}

// Award `base` XP. `penaltyPercent` is the multiclass penalty that applies
// (certain, or the DM's ruling). Penalty first, rounded down (PHB p. 304),
// then the one-level limit (PHB p. 58): the new total stays at least 1 XP
// short of the level after next. XP the character already has is never
// taken away by the limit.
export function planAward(experience,ecl,base,penaltyPercent=0){
 const amount=Math.floor(Number(base));
 if(!Number.isFinite(amount)||amount<0||amount>MAX_XP)return {valid:false,reason:'Enter a whole number of XP of 0 or more.'};
 if(!Number.isInteger(penaltyPercent)||penaltyPercent<0||penaltyPercent%data.multiclassPenalty.percentPerClass)return {valid:false,reason:'The multiclass penalty must be a multiple of 20%.'};
 const total=experienceTotal(experience),afterPenalty=Math.floor(amount*Math.max(0,100-penaltyPercent)/100);
 const cap=Math.max(total,xpForLevel(ecl+2)-1),newTotal=Math.min(total+afterPenalty,cap);
 return {valid:true,base:amount,penaltyPercent,afterPenalty,applied:newTotal-total,capped:newTotal<total+afterPenalty,lost:total+afterPenalty-newTotal,cap,before:total,after:newTotal};
}

// Spend XP (spell XP component, item creation). The total may not drop
// below the minimum for the current level (PHB pp. 88, 140).
export function planSpend(experience,ecl,amount){
 const n=Math.floor(Number(amount));
 if(!Number.isFinite(n)||n<=0||n>MAX_XP)return {valid:false,reason:'Enter a whole number of XP greater than 0.'};
 const total=experienceTotal(experience),floor=xpForLevel(ecl),spare=Math.max(0,total-floor);
 if(n>spare)return {valid:false,floor,spare,reason:`Only ${spare.toLocaleString('en-US')} XP can be spent: the total may not drop below the ${floor.toLocaleString('en-US')} XP needed for ECL ${ecl} (PHB pp. 88, 140).`};
 return {valid:true,applied:-n,floor,spare,before:total,after:total-n};
}

// DM correction to a new total.
export function planAdjust(experience,newTotal){
 const n=Math.floor(Number(newTotal));
 if(!Number.isFinite(n)||n<0||n>MAX_XP||String(newTotal).trim()==='')return {valid:false,reason:'Enter the corrected XP total as a whole number of 0 or more.'};
 const total=experienceTotal(experience);
 if(n===total)return {valid:false,reason:'The total is unchanged.'};
 return {valid:true,applied:n-total,before:total,after:n};
}

export function startTracking(startXp,{id,at=Date.now(),note='',ecl}={}){
 const n=Math.floor(Number(startXp));
 if(!Number.isFinite(n)||n<0||n>MAX_XP)throw new RangeError('Starting XP must be a whole number of 0 or more.');
 return {entries:[{id,kind:'start',amount:n,at,note:String(note).slice(0,MAX_NOTE),ecl}]};
}

export function appendEntry(experience,entry){
 if(!ENTRY_KINDS.includes(entry?.kind)||entry.kind==='start')throw new Error('Unknown XP entry kind.');
 if(!Number.isInteger(entry.amount))throw new Error('XP entries need a whole-number amount.');
 if((experience?.entries||[]).length>=MAX_ENTRIES)throw new Error('The XP history is full ('+MAX_ENTRIES+' entries).');
 return {...experience,entries:[...(experience?.entries||[]),{...entry,note:String(entry.note||'').slice(0,MAX_NOTE)}]};
}

// Shape check for saved or imported characters. Returns error messages.
export function experienceImportErrors(value){
 if(value===undefined)return [];
 if(!value||typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.entries))return ['XP data must be an object with an entries list.'];
 const e=value.entries,errors=[];
 if(!e.length||e.length>MAX_ENTRIES)return ['XP history must have between 1 and '+MAX_ENTRIES+' entries.'];
 let total=0;
 e.forEach((x,i)=>{
  const at='XP entry '+(i+1)+': ';
  if(!x||typeof x!=='object'){errors.push(at+'invalid');return;}
  if(!ENTRY_KINDS.includes(x.kind)||(x.kind==='start')!==(i===0))errors.push(at+'invalid kind');
  if(!Number.isInteger(x.amount)||Math.abs(x.amount)>MAX_XP)errors.push(at+'invalid amount');
  if(x.kind==='start'&&x.amount<0||x.kind==='award'&&x.amount<0||x.kind==='spend'&&x.amount>0)errors.push(at+'amount has the wrong sign');
  if(x.note!==undefined&&(typeof x.note!=='string'||x.note.length>MAX_NOTE))errors.push(at+'invalid note');
  if(x.id!==undefined&&typeof x.id!=='string')errors.push(at+'invalid ID');
  if(x.at!==undefined&&!Number.isFinite(x.at))errors.push(at+'invalid time');
  if(x.ecl!==undefined&&(!Number.isInteger(x.ecl)||x.ecl<1||x.ecl>200))errors.push(at+'invalid ECL');
  if(x.award!==undefined&&(!x.award||typeof x.award!=='object'||Array.isArray(x.award)||Object.values(x.award).some(v=>!['number','boolean','string'].includes(typeof v)&&v!==null)))errors.push(at+'invalid award details');
  total+=Number(x.amount)||0;
  if(total<0)errors.push(at+'total drops below 0');
 });
 return errors;
}

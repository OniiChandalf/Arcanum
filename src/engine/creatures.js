// Creature data schema ("monsters as data"), version 2.
//
// A creature file (kind "creature-data") is generated from a book's
// extracted page text by an import build (scripts/creatures/) and is
// committed as reviewed data. Each creature record keeps
//  - the printed stat block lines with page citations (lines),
//  - the comparison with a second source, when there is one (secondSource),
//  - official errata applied on top of the printed lines (errata),
//  - the structured statistics read from the lines (statistics),
//  - deterministic consistency checks (checks),
//  - DM rulings on review reasons (rulings) and a status.
// Values are never changed by a check: a flag sends the creature to review.
// See ARCANUM_CREATURE_DATA.md for the field reference and the verification
// path.

import {SIZES,TYPES,ABILITIES,MOVEMENT_MODES,MANEUVERABILITY,AC_COMPONENTS,RANGED_SENSES,PLAIN_SENSES,ENERGY_TYPES} from './creature-statblock.js';
import {CREATURE_EDITIONS,checkModeFor} from './creature-checks.js';
import {formatLabels} from './creature-formats.js';

// Version 2 (26 Dec 2026, review item A3): the second source is optional and
// typed (secondSource), and lines are validated against the file's format
// (src/engine/creature-formats.js).
export const CREATURE_SCHEMA_VERSION=2;
export const SECOND_SOURCE_KINDS=['srd'];
// Verification facets (review item A1) and their values.
export const VERIFICATION_FACETS={
 extraction:['complete','lines-removed-after-caption'],
 parse:['complete','unparsed'],
 roundTrip:['pass','fail'],
 checks:['pass','flag','hints'],
 secondSource:['match','explained','differs','none'],
 secondReading:['none','agree','partial','differs'],
 pageReview:['none','reviewed','findings'],
 rulings:['none','some','all']
};
export const REMOVED_LINE_REASONS=['page number','running foot or caption before the page number','running head on the next page','running head or page number on the next page','caption inside a field','after a caption inside a field'];
// consistent: no review reason; review: at least one review reason without a
// DM ruling; ruled: every review reason settled by a DM ruling.
export const CREATURE_STATUSES=['consistent','review','ruled'];
// printed-stands keeps the printed values; corrected replaces lines of the
// text the statistics are read from.
export const RULING_DECISIONS=['printed-stands','corrected'];
// The precedence rule of a book's errata (CRE-002): statistics-block (MM, MM
// II: the statistics block supersedes the descriptive text) or rules-text
// (MM III: the rules text is correct, the statistics block is not); see
// ARCANUM_CREATURE_DATA.md, Precedence. Under rules-text a check flag's
// expected value is the proposed correction, and a printed-stands ruling on
// a check flag must name the exception that keeps the printed value.
export const PRECEDENCE_RULES=['statistics-block','rules-text'];
export const IMPLEMENTED_PRECEDENCE=['statistics-block','rules-text'];
const DATE=/^\d{4}-\d{2}-\d{2}$/;
export const SRD_AGREEMENTS=['match','explained','differs'];
// srd-editorial, srd-wording and srd-defect keep the printed line;
// text-layer and printing read the statistics from the corrected text.
export const DIFFERENCE_KINDS=['srd-editorial','srd-wording','srd-defect','text-layer','printing'];
export const CORRECTING_KINDS=['text-layer','printing'];
export const ERRATA_OPS=['replaceStatBlock','weaponFinesseBonusFeat','weaponDamageImmunity','flyManeuverability','addSpecialQuality','replaceSpecialAttack','statBlockChanges','entryChanges'];
// Errata from an errata document of their own (Monster Manual III), applied
// to the text the statistics are read from (scripts/creatures/errata-document.mjs).
export const DOCUMENT_ERRATA_OPS=['statBlockChanges','entryChanges'];
export const TEXT_ERRATA_OPS=['addSpecialQuality','replaceSpecialAttack'];
export const ERRATA_HANDLING=['statistics','text','out-of-scope'];
export const HIT_DIE_SIZES=[4,6,8,10,12];

const SHA=/^[0-9a-f]{64}$/;
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isInt=Number.isInteger;
const isStr=x=>typeof x==='string';
const nonEmpty=x=>isStr(x)&&x.trim().length>0;
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const intOrNull=x=>x===null||isInt(x);
const strOrNull=x=>x===null||isStr(x);
const FRACTIONS=[1/8,1/4,1/2];
const positiveCount=x=>(isInt(x)&&x>0)||FRACTIONS.includes(x);
const CR_FRACTIONS=[2,3,4,6,8,10].map(n=>1/n);

function only(obj,keys,where,errors){
 for(const k of Object.keys(obj))if(!keys.includes(k))errors.push(`${where}: unexpected field ${k}`);
}

export function validatePageCitation(s,where,errors=[]){
 if(!isObj(s)){errors.push(where+': citation missing');return errors;}
 if(!SLUG.test(s.bookId||''))errors.push(where+': bookId');
 if(!isInt(s.pdfPage)||s.pdfPage<1)errors.push(where+': pdfPage');
 if(!(isInt(s.printedPage)||s.printedPage===null))errors.push(where+': printedPage');
 if(!SHA.test(s.extractedPageSha256||''))errors.push(where+': extractedPageSha256');
 return errors;
}

// A quote: a page citation plus text that must occur on that page.
export function validateQuote(q,where,errors=[]){
 validatePageCitation(q,where,errors);
 if(!nonEmpty(q?.quote))errors.push(where+': quote');
 if(q?.section!==undefined&&!nonEmpty(q.section))errors.push(where+': section');
 return errors;
}

function validateSources(list,where,errors){
 if(!Array.isArray(list)||!list.length){errors.push(where+': sources missing');return;}
 list.forEach((q,i)=>validateQuote(q,`${where} source ${i+1}`,errors));
}

// Structured attack damage (schema version 2): parts per weapon, each a list
// of components joined by plus or and, the first with an optional critical.
function validateDamageComponent(c,w,errors,first){
 if(!isObj(c)){errors.push(w+': component');return;}
 if(first!==(c.join===undefined)||(c.join!==undefined&&!['plus','and'].includes(c.join)))errors.push(w+': join');
 const kinds=['dice','fixed','effect','alternatives'].filter(k=>c[k]!==undefined);
 if(kinds.length!==1)errors.push(w+': exactly one of dice, fixed, effect, alternatives');
 if(c.dice!==undefined&&!(isObj(c.dice)&&isInt(c.dice.count)&&c.dice.count>0&&isInt(c.dice.die)&&c.dice.die>0&&isInt(c.bonus)))errors.push(w+': dice');
 if(c.fixed!==undefined&&!(isInt(c.fixed)&&c.fixed>=0))errors.push(w+': fixed');
 if(c.effect!==undefined&&!nonEmpty(c.effect))errors.push(w+': effect');
 if(c.type!==undefined&&!nonEmpty(c.type))errors.push(w+': type');
 if(c.alternatives!==undefined){
  if(!Array.isArray(c.alternatives)||c.alternatives.length<2)errors.push(w+': alternatives');
  else for(const x of c.alternatives){if(x?.alternatives||x?.join)errors.push(w+': alternative');else validateDamageComponent({...x,join:'plus'},w,errors,false);}
 }
 only(c,['dice','bonus','fixed','effect','alternatives','type','footnote','join'],w,errors);
}
function validateDamageParts(parts,w,errors,named=false){
 if(!Array.isArray(parts)||!parts.length){errors.push(w+': damageParts');return;}
 for(const p of parts){
  if(!isObj(p)||!Array.isArray(p.components)||!p.components.length){errors.push(w+': damage part');continue;}
  only(p,named?['name','components','critical']:['components','critical','alternative'],w+' damage part',errors);
  // A named alternative use of the attack (Powerful Charge).
  if(named&&!nonEmpty(p.name))errors.push(w+': alternative name');
  if(p.alternative!==undefined){if(!isObj(p.alternative))errors.push(w+': alternative');else validateDamageParts([p.alternative],w+' alternative',errors,true);}
  p.components.forEach((c,i)=>validateDamageComponent(c,w+' damage',errors,i===0));
  if(p.critical!==undefined&&!(isObj(p.critical)&&(p.critical.threat===undefined||(isInt(p.critical.threat)&&p.critical.threat>=2&&p.critical.threat<20))&&(p.critical.multiplier===undefined||(isInt(p.critical.multiplier)&&p.critical.multiplier>=2))&&(p.critical.threat!==undefined||p.critical.multiplier!==undefined)))errors.push(w+': critical');
 }
}
function validateAttackOptions(options,where,errors){
 if(!Array.isArray(options)){errors.push(where+': not a list');return;}
 options.forEach((option,i)=>{
  if(!Array.isArray(option)||!option.length){errors.push(`${where} option ${i+1}: empty`);return;}
  option.forEach((a,j)=>{
   const w=`${where} option ${i+1} attack ${j+1}`;
   if(!isObj(a)){errors.push(w+': not an object');return;}
   if('raw' in a){if(!nonEmpty(a.raw)||Object.keys(a).length!==1)errors.push(w+': raw');return;}
   only(a,['count','weapon','bonuses','kind','damage','damageParts','footnote','upTo'],w,errors);
   if(a.damageParts!==undefined)validateDamageParts(a.damageParts,w,errors);
   if(!isInt(a.count)||a.count<1)errors.push(w+': count');
   if(!nonEmpty(a.weapon))errors.push(w+': weapon');
   if(!Array.isArray(a.bonuses)||!a.bonuses.every(isInt))errors.push(w+': bonuses');
   if(!nonEmpty(a.kind))errors.push(w+': kind');
   if(!strOrNull(a.damage))errors.push(w+': damage');
   if(a.footnote!==undefined&&a.footnote!==true)errors.push(w+': footnote');
   // "up to N crushes (damage)": damage without an attack roll.
   if(a.upTo!==undefined&&!(a.upTo===true&&a.kind==='no attack roll'&&!a.bonuses?.length))errors.push(w+': upTo');
  });
 });
}

export function validateCreatureStatistics(s,where='statistics'){
 const errors=[];
 if(!isObj(s))return [where+': missing'];
 const keys=['size','type','subtypes','augmented','hitDice','initiative','speed','armorClass','baseAttack','grapple','grappleFootnote','grappleNote','attack','fullAttack','spaceReach','specialAttacks','specialQualities','senses','telepathy','defenses','saves','abilities','abilityFootnotes','skills','feats','environment','organization','challengeRating','treasure','alignment','advancement','levelAdjustment'];
 only(s,keys,where,errors);
 if(!SIZES.includes(s.size))errors.push(where+': size');
 if(!TYPES.includes(s.type))errors.push(where+': type');
 if(!Array.isArray(s.subtypes)||!s.subtypes.every(nonEmpty))errors.push(where+': subtypes');
 if(s.augmented!==null&&!TYPES.includes(s.augmented))errors.push(where+': augmented');
 const hd=s.hitDice;
 if(hd!==null){
  if(!isObj(hd)||!Array.isArray(hd.dice)||!hd.dice.length||!hd.dice.every(d=>positiveCount(d.count)&&HIT_DIE_SIZES.includes(d.die))||!isInt(hd.bonus)||!isInt(hd.hp)||hd.hp<1||(hd.plus!==undefined&&!(isInt(hd.plus)&&hd.plus>=0))||Object.keys(hd).some(k=>!['dice','bonus','plus','hp'].includes(k)))errors.push(where+': hitDice');
 }
 if(!intOrNull(s.initiative))errors.push(where+': initiative');
 if(!isObj(s.speed)||!Array.isArray(s.speed.modes)||!Array.isArray(s.speed.notes)||!s.speed.notes.every(isStr))errors.push(where+': speed');
 else if(s.speed.condition!==undefined&&!(nonEmpty(s.speed.condition)&&Array.isArray(s.speed.base)&&s.speed.base.length))errors.push(where+': speed condition needs base speeds');
 else for(const m of [...s.speed.modes,...(s.speed.base||[])]){
  if(!MOVEMENT_MODES.includes(m.mode)||!isInt(m.feet)||m.feet<0)errors.push(where+': speed mode');
  if(m.maneuverability!==undefined&&!MANEUVERABILITY.includes(m.maneuverability))errors.push(where+': maneuverability');
  if(m.note!==undefined&&!nonEmpty(m.note))errors.push(where+': speed note');
 }
 const ac=s.armorClass;
 if(ac!==null){
  if(!isObj(ac)||!isInt(ac.total)||!isInt(ac.touch)||!intOrNull(ac.flatFooted)||!Array.isArray(ac.components))errors.push(where+': armorClass');
  else for(const c of ac.components)if(!AC_COMPONENTS.includes(c.type)||!isInt(c.value)||!nonEmpty(c.label))errors.push(where+': armorClass component');
 }
 if(!intOrNull(s.baseAttack)||!intOrNull(s.grapple))errors.push(where+': baseAttack/grapple');
 if(s.grappleFootnote!==undefined&&s.grappleFootnote!==true)errors.push(where+': grappleFootnote');
 if(s.grappleNote!==undefined&&!nonEmpty(s.grappleNote))errors.push(where+': grappleNote');
 validateAttackOptions(s.attack,where+'.attack',errors);
 validateAttackOptions(s.fullAttack,where+'.fullAttack',errors);
 const sr=s.spaceReach;
 if(sr!==null&&(!isObj(sr)||typeof sr.space!=='number'||typeof sr.reach!=='number'||(sr.note!==undefined&&!nonEmpty(sr.note))))errors.push(where+': spaceReach');
 for(const k of ['specialAttacks','specialQualities'])if(!Array.isArray(s[k])||!s[k].every(nonEmpty))errors.push(where+': '+k);
 // Senses and defenses (schema version 2), structured from the special qualities.
 if(!Array.isArray(s.senses)||!s.senses.every(x=>isObj(x)&&(RANGED_SENSES.includes(x.sense)?isInt(x.range)&&x.range>0:PLAIN_SENSES.includes(x.sense)&&x.range===undefined)))errors.push(where+': senses');
 if(!(s.telepathy===null||(isInt(s.telepathy)&&s.telepathy>0)))errors.push(where+': telepathy');
 const d=s.defenses;
 if(!isObj(d))errors.push(where+': defenses');
 else{
  only(d,['damageReduction','spellResistance','immunities','resistances','vulnerabilities','fastHealing','regeneration','turnResistance'],where+' defenses',errors);
  if(!Array.isArray(d.damageReduction)||!d.damageReduction.every(r=>isInt(r.amount)&&r.amount>0&&Array.isArray(r.bypass)&&r.bypass.every(nonEmpty)&&(r.bypass.length>1?['and','or'].includes(r.combine):r.combine===undefined)))errors.push(where+': damageReduction');
  for(const k of ['spellResistance','fastHealing','regeneration','turnResistance'])if(!(d[k]===null||(isInt(d[k])&&d[k]>0)))errors.push(where+': '+k);
  for(const k of ['immunities','vulnerabilities'])if(!Array.isArray(d[k])||!d[k].every(nonEmpty))errors.push(where+': '+k);
  if(!Array.isArray(d.resistances)||!d.resistances.every(r=>ENERGY_TYPES.includes(r.type)&&isInt(r.amount)&&r.amount>0))errors.push(where+': resistances');
 }
 if(!isObj(s.saves)||!['fort','ref','will'].every(k=>intOrNull(s.saves[k]))||(s.saves.notes!==undefined&&!(Array.isArray(s.saves.notes)&&s.saves.notes.every(nonEmpty))))errors.push(where+': saves');
 if(!isObj(s.abilities)||Object.keys(s.abilities).length!==6||!ABILITIES.every(k=>intOrNull(s.abilities[k])))errors.push(where+': abilities');
 if(s.abilityFootnotes!==undefined&&!(Array.isArray(s.abilityFootnotes)&&s.abilityFootnotes.length&&s.abilityFootnotes.every(k=>ABILITIES.includes(k))))errors.push(where+': abilityFootnotes');
 if(s.skills!==null){
  if(!Array.isArray(s.skills))errors.push(where+': skills');
  else for(const k of s.skills)if(!('raw' in k)&&(!nonEmpty(k.name)||!isInt(k.bonus)))errors.push(where+': skill');
 }
 if(s.feats!==null&&(!Array.isArray(s.feats)||!s.feats.every(f=>nonEmpty(f.name)&&typeof f.bonus==='boolean')))errors.push(where+': feats');
 for(const k of ['environment','organization'])if(!isStr(s[k]))errors.push(where+': '+k);
 for(const k of ['treasure','alignment'])if(!strOrNull(s[k]))errors.push(where+': '+k);
 const cr=s.challengeRating;
 if(cr!==null&&(!isObj(cr)||!(isInt(cr.value)&&cr.value>=0||CR_FRACTIONS.includes(cr.value))||(cr.note!==undefined&&!nonEmpty(cr.note))))errors.push(where+': challengeRating');
 const adv=s.advancement;
 if(!isObj(adv)||!Array.isArray(adv.ranges)||typeof adv.byClass!=='boolean'||!adv.ranges.every(r=>isInt(r.min)&&(r.max===null||(isInt(r.max)&&r.min<=r.max))&&SIZES.includes(r.size)))errors.push(where+': advancement');
 const la=s.levelAdjustment;
 if(la!==null&&(!isObj(la)||!intOrNull(la.value)||(la.note!==undefined&&!nonEmpty(la.note))))errors.push(where+': levelAdjustment');
 return errors;
}

function validateChecks(c,where,errors){
 if(!isObj(c)){errors.push(where+': missing');return;}
 only(c,['summary','pass','flags','hints','skipped','adjusted'],where,errors);
 if(!Array.isArray(c.pass)||!c.pass.every(nonEmpty))errors.push(where+': pass');
 if(!Array.isArray(c.flags)||!c.flags.every(f=>nonEmpty(f.id)&&'expected' in f&&'actual' in f))errors.push(where+': flags');
 if(!Array.isArray(c.skipped)||!c.skipped.every(s=>nonEmpty(s.id)&&nonEmpty(s.detail)))errors.push(where+': skipped');
 if(c.hints!==undefined&&!(Array.isArray(c.hints)&&c.hints.every(f=>nonEmpty(f.id)&&'expected' in f&&'actual' in f)))errors.push(where+': hints');
 if(c.hints!==undefined&&c.flags?.length)errors.push(where+': conversion hints and flags do not mix');
 if(c.adjusted!==undefined&&!(Array.isArray(c.adjusted)&&c.adjusted.length&&c.adjusted.every(a=>nonEmpty(a.check)&&nonEmpty(a.adjustment)&&isInt(a.value))))errors.push(where+': adjusted');
 const sum=c.summary;
 if(!isObj(sum)||sum.pass!==c.pass?.length||sum.flag!==c.flags?.length||sum.skip!==c.skipped?.length||(sum.hint??0)!==(c.hints?.length??0))errors.push(where+': summary does not match the lists');
 const ids=[...(c.pass||[]),...(c.flags||[]).map(f=>f.id),...(c.hints||[]).map(f=>f.id),...(c.skipped||[]).map(s=>s.id)];
 if(new Set(ids).size!==ids.length)errors.push(where+': a check is listed twice');
}

export function validateCreatureRecord(r,bookId,format='classic-3.5'){
 const errors=[];
 const LINE_LABELS=formatLabels(format)||[];
 const where=r?.id||'creature';
 if(!isObj(r))return ['creature: not an object'];
 only(r,['id','name','heading','source','lines','extraction','secondReading','classLevels','secondSource','errata','textErrata','statistics','unparsed','checks','pageReviews','rulings','status','reviewReasons','verification'],where,errors);
 if(!isStr(r.id)||!r.id.startsWith(bookId+'.')||!SLUG.test(r.id.slice(bookId.length+1)))errors.push(where+': id must be <bookId>.<slug>');
 if(!nonEmpty(r.name)||!nonEmpty(r.heading))errors.push(where+': name/heading');
 validatePageCitation(r.source,where+' source',errors);
 if(r.source?.bookId!==bookId)errors.push(where+': source book');
 if(r.source?.continuedOn!==undefined){
  if(!Array.isArray(r.source.continuedOn)||!r.source.continuedOn.length)errors.push(where+': continuedOn');
  else r.source.continuedOn.forEach((p,i)=>validatePageCitation({bookId,...p},`${where} continuedOn ${i+1}`,errors));
 }
 if(!isObj(r.lines)||!nonEmpty(r.lines['Size and Type']?.text))errors.push(where+': lines need Size and Type');
 else{
  const pages=new Set([r.source.pdfPage,...(r.source.continuedOn||[]).map(p=>p.pdfPage)]);
  for(const [label,l] of Object.entries(r.lines)){
   if(!LINE_LABELS.includes(label))errors.push(where+': unknown line '+label);
   if(!nonEmpty(l?.text))errors.push(where+': empty line '+label);
   if(l?.pdfPage!==undefined&&!pages.has(l.pdfPage))errors.push(where+': line page not cited: '+label);
   if(l?.printedLabel!==undefined&&!nonEmpty(l.printedLabel))errors.push(where+': printedLabel '+label);
  }
 }
 if(r.classLevels!==undefined&&r.classLevels!==true)errors.push(where+': classLevels');
 const ex=r.extraction;
 if(!isObj(ex)||!isInt(ex.lines)||ex.lines<1||(ex.removed!==undefined&&!(Array.isArray(ex.removed)&&ex.removed.length&&ex.removed.every(x=>isObj(x)&&nonEmpty(x.text)&&isInt(x.pdfPage)&&REMOVED_LINE_REASONS.includes(x.reason)))))errors.push(where+': extraction');
 const srd=r.secondSource;
 if(srd!==undefined&&(!isObj(srd)||!SECOND_SOURCE_KINDS.includes(srd.kind)||!nonEmpty(srd.entryId)||!nonEmpty(srd.name)||!SRD_AGREEMENTS.includes(srd.agreement)))errors.push(where+': secondSource');
 else if(srd!==undefined){
  const diffs=srd.differences||[];
  if((srd.agreement==='match')!==(srd.differences===undefined))errors.push(where+': second source differences and agreement disagree');
  for(const d of diffs){
   if(!LINE_LABELS.includes(d.line)||!strOrNull(d.printed)||!strOrNull(d.secondSource)||Object.keys(d).some(k=>!['line','printed','secondSource','classification'].includes(k)))errors.push(where+': second source difference');
   const c=d.classification;
   if(c!==undefined){
    if(!DIFFERENCE_KINDS.includes(c.kind))errors.push(where+': difference kind');
    if(CORRECTING_KINDS.includes(c.kind)!==nonEmpty(c.corrected))errors.push(where+': corrected text belongs to text-layer and printing kinds');
    if(!nonEmpty(c.note)&&!(Array.isArray(c.rules)&&c.rules.length))errors.push(where+': classification needs a note or rules');
   }
  }
  const explained=diffs.every(d=>d.classification);
  if(diffs.length&&(srd.agreement==='explained')!==explained)errors.push(where+': second source agreement must be explained exactly when every difference is classified');
 }
 if(r.errata!==undefined){
  if(!Array.isArray(r.errata)||!r.errata.length)errors.push(where+': errata');
  else for(const e of r.errata){
   if(!nonEmpty(e.id)||!ERRATA_OPS.includes(e.op)||!Array.isArray(e.changes)||!e.changes.length)errors.push(where+': erratum');
   if(e.alreadyListed!==undefined&&!(Array.isArray(e.alreadyListed)&&e.alreadyListed.every(nonEmpty)))errors.push(where+': erratum alreadyListed');
   if(e.source!==undefined)validatePageCitation(e.source,where+' erratum source',errors);
   if(DOCUMENT_ERRATA_OPS.includes(e.op)){
    if(!Array.isArray(e.sources)||!e.sources.length)errors.push(where+': erratum sources');
    else e.sources.forEach((s,i)=>validatePageCitation(s,`${where} erratum source ${i+1}`,errors));
    for(const c of e.changes||[])if(!isObj(c)||!nonEmpty(c.line)||!(c.before===null||isStr(c.before))||!nonEmpty(c.after)||(c.how!==undefined&&!['added','entries'].includes(c.how)))errors.push(where+': erratum line change');
   }
  }
 }
 if(r.textErrata!==undefined&&!(Array.isArray(r.textErrata)&&r.textErrata.length&&r.textErrata.every(nonEmpty)))errors.push(where+': textErrata');
 errors.push(...validateCreatureStatistics(r.statistics,where+' statistics'));
 if(r.unparsed!==undefined&&!(Array.isArray(r.unparsed)&&r.unparsed.length&&r.unparsed.every(nonEmpty)))errors.push(where+': unparsed');
 validateChecks(r.checks,where+' checks',errors);
 if(!CREATURE_STATUSES.includes(r.status))errors.push(where+': status');
 const reasons=r.reviewReasons;
 if(r.status==='review'&&!(Array.isArray(reasons)&&reasons.length&&reasons.every(nonEmpty)))errors.push(where+': review needs reasons');
 if(r.pageReviews!==undefined){
  if(!Array.isArray(r.pageReviews)||!r.pageReviews.length)errors.push(where+': pageReviews');
  else for(const x of r.pageReviews)validatePageReview(x,where+' page review '+(x?.id||''),errors,{record:true,format});
 }
 if(r.rulings!==undefined){
  if(!Array.isArray(r.rulings)||!r.rulings.length)errors.push(where+': rulings');
  else for(const x of r.rulings)validateRuling(x,where+' ruling '+(x?.id||''),errors,{record:true,format});
 }
 // Second reading (review item A1): page lines compared with OCR of the page.
 const sr=r.secondReading;
 if(sr!==undefined&&!(isObj(sr)&&isInt(sr.lines)&&sr.lines>0&&(sr.notRead===undefined||isInt(sr.notRead)&&sr.notRead>0&&sr.notRead<=sr.lines)&&(sr.differs===undefined||Array.isArray(sr.differs)&&sr.differs.length&&sr.differs.length<=sr.lines&&sr.differs.every(d=>isObj(d)&&r.lines?.[d.line]!==undefined&&isInt(d.pdfPage)&&nonEmpty(d.text)&&Array.isArray(d.read)&&d.read.length&&d.read.every(t=>typeof t==='string')&&['text','numbers'].includes(d.kind)))))errors.push(where+': secondReading');
 const v=r.verification;
 if(!isObj(v)||Object.keys(v).length!==Object.keys(VERIFICATION_FACETS).length||!Object.entries(VERIFICATION_FACETS).every(([k,vals])=>vals.includes(v[k])))errors.push(where+': verification facets');
 else{
  // Each facet must say what the record shows.
  const cut=(ex?.removed||[]).some(x=>x.reason==='after a caption inside a field');
  const expected={extraction:cut?'lines-removed-after-caption':'complete',parse:r.unparsed?'unparsed':'complete',roundTrip:(r.unparsed||[]).some(u=>u.startsWith('round-trip: '))?'fail':'pass',checks:r.checks?.flags?.length?'flag':r.checks?.hints?'hints':'pass',secondSource:srd?.agreement??'none',secondReading:!r.secondReading?'none':r.secondReading.differs?'differs':r.secondReading.notRead?'partial':'agree',pageReview:!r.pageReviews?'none':r.pageReviews.some(x=>x.findings)?'findings':'reviewed',rulings:!r.rulings?'none':r.status==='ruled'?'all':'some'};
  for(const [k,want] of Object.entries(expected))if(v[k]!==want)errors.push(where+': verification facet '+k+' says '+v[k]+', the record shows '+want);
 }
 if(r.status==='ruled'&&(reasons!==undefined||r.rulings===undefined))errors.push(where+': ruled needs rulings and no open review reasons');
 if(r.status==='consistent'){
  if(reasons!==undefined||r.rulings!==undefined)errors.push(where+': consistent with review reasons or rulings');
  if(r.checks?.flags?.length||r.unparsed||srd?.agreement==='differs')errors.push(where+': consistent despite a flag, unparsed text or an unexplained second source difference');
  // Text fidelity is shown by the second source, or by a second reading that
  // read every line of the block and agreed (review item A1).
  if(srd===undefined&&r.verification?.secondReading!=='agree')errors.push(where+': consistent without a second source or an agreeing second reading');
 }
 return errors;
}

export function validateCreatureFile(file){
 const errors=[];
 if(file?.kind!=='creature-data'||file.schemaVersion!==CREATURE_SCHEMA_VERSION)return ['Unexpected creature data schema.'];
 if(!SLUG.test(file.bookId||''))errors.push('bookId');
 if(!CREATURE_EDITIONS.includes(file.edition))errors.push('edition');
 if(!formatLabels(file.format))errors.push('format: not a verified stat block format');
 const mode=checkModeFor(file.edition);
 if(!nonEmpty(file.checkRules?.ruleSet)||file.checkRules?.mode!==mode)errors.push('checkRules: rule set and the check mode of the edition ('+mode+')');
 if(!Array.isArray(file.creatures)||!file.creatures.length)return [...errors,'No creatures.'];
 for(const r of file.creatures){
  if(mode==='rules'&&r?.checks?.hints!==undefined)errors.push((r.id||'creature')+': conversion hints in a book checked by its own edition rules');
  if(mode==='conversion-hints'&&(r?.checks?.flags?.length||r?.checks?.hints===undefined))errors.push((r.id||'creature')+': a book without check rules for its edition has conversion hints, not flags');
 }
 const ids=new Set();
 for(const r of file.creatures){
  errors.push(...validateCreatureRecord(r,file.bookId,file.format));
  if(ids.has(r.id))errors.push('Duplicate creature id: '+r.id);
  ids.add(r.id);
 }
 const s=file.summary||{};
 const count=f=>file.creatures.filter(f).length;
 if(s.creatures!==file.creatures.length)errors.push('Summary: creature count');
 if(s.consistent!==count(c=>c.status==='consistent')||s.review!==count(c=>c.status==='review')||s.ruled!==count(c=>c.status==='ruled'))errors.push('Summary: status counts');
 for(const [k,vals] of Object.entries(s.verification||{}))for(const [val,n] of Object.entries(vals))if(n!==count(c=>c.verification?.[k]===val))errors.push('Summary: verification '+k+' '+val);
 if(!Array.isArray(file.excluded))errors.push('excluded must be a list');
 else for(const e of file.excluded)if(!nonEmpty(e.reason))errors.push('Excluded entry without reason');
 return errors;
}

// Every object with a quote inside an import file, with its path.
export function collectQuotes(value,path='',out=[]){
 if(Array.isArray(value))value.forEach((v,i)=>collectQuotes(v,`${path}[${i}]`,out));
 else if(isObj(value)){
  if('quote' in value&&'bookId' in value)out.push({path,quote:value});
  else for(const [k,v] of Object.entries(value))collectQuotes(v,path?`${path}.${k}`:k,out);
 }
 return out;
}

// A page review (review item A1): the owner or DM compared the stat block
// lines of the listed creatures with the printed page. Findings name a line
// and what the page shows; each is a review reason until a ruling settles it.
// Recorded only from the reviewer's own words, like rulings.
export const PAGE_REVIEWERS=['owner','dm'];
export function validatePageReview(x,where,errors=[],{record=false,format='classic-3.5'}={}){
 const LINE_LABELS=formatLabels(format)||[];
 if(!isObj(x)){errors.push(where+': not an object');return errors;}
 only(x,record?['id','reviewedBy','reviewed','method','findings']:['id','reviewedBy','reviewed','method','creatures','findings'],where,errors);
 if(!nonEmpty(x.id))errors.push(where+': id');
 if(!PAGE_REVIEWERS.includes(x.reviewedBy))errors.push(where+': reviewedBy');
 if(!DATE.test(x.reviewed||''))errors.push(where+': reviewed');
 if(!nonEmpty(x.method))errors.push(where+': method');
 if(!record&&!(Array.isArray(x.creatures)&&x.creatures.length&&x.creatures.every(nonEmpty)&&new Set(x.creatures).size===x.creatures.length))errors.push(where+': creatures');
 if(x.findings!==undefined){
  if(!Array.isArray(x.findings)||!x.findings.length)errors.push(where+': findings');
  else for(const f of x.findings){
   if(!isObj(f)||!LINE_LABELS.includes(f.line)||!nonEmpty(f.note)||(record?f.target!==undefined:!(x.creatures||[]).includes(f.target))||Object.keys(f).some(k=>!['target','line','note'].includes(k)))errors.push(where+': finding');
  }
 }
 return errors;
}

// Who decided a ruling: the owner in person (owner), or a recommendation
// carried out under the owner's general rule of 26 Dec 2026 ("Wenn du etwas
// ausdrücklich empfiehlst, frag mich nur, wenn du technisch an mich gebunden
// bist. Ansonsten einfach ausführen"): owner-general-rule, with recommendedBy.
// The second kind is not an individual owner decision and is meant to be easy
// to change.
export const RULING_AUTHORITIES=['owner','owner-general-rule'];
// A DM ruling on review reasons of one creature: a dated campaign ruling by
// the owner, in the form the other rules data use for campaign rulings.
export function validateRuling(x,where,errors=[],{record=false,format='classic-3.5'}={}){
 const LINE_LABELS=formatLabels(format)||[];
 if(!isObj(x)){errors.push(where+': not an object');return errors;}
 only(x,record?['id','decision','reasons','corrections','exception','decidedBy','recommendedBy','decided','issue','rule']:['id','target','decision','reasons','corrections','exception','basis','decidedBy','recommendedBy','decided','issue','rule','sources'],where,errors);
 // Under the rules-text precedence (Monster Manual III) a printed value kept
 // against a check flag names its exception (the build checks when).
 if(x.exception!==undefined&&(x.decision!=='printed-stands'||!nonEmpty(x.exception)))errors.push(where+': exception belongs to printed-stands rulings');
 if(!nonEmpty(x.id))errors.push(where+': id');
 if(!RULING_DECISIONS.includes(x.decision))errors.push(where+': decision');
 if(!Array.isArray(x.reasons)||!x.reasons.length||!x.reasons.every(nonEmpty)||new Set(x.reasons).size!==x.reasons.length)errors.push(where+': reasons');
 if((x.decision==='corrected')!==(x.corrections!==undefined))errors.push(where+': corrections belong to corrected rulings');
 if(x.corrections!==undefined){
  if(!Array.isArray(x.corrections)||!x.corrections.length)errors.push(where+': corrections');
  else for(const c of x.corrections){
   if(!isObj(c)||!LINE_LABELS.includes(c.line)||!nonEmpty(c.text)||Object.keys(c).some(k=>k!=='line'&&k!=='text'))errors.push(where+': correction');
  }
 }
 if(!record&&x.basis!=='campaign-ruling')errors.push(where+': basis must be campaign-ruling');
 if(!RULING_AUTHORITIES.includes(x.decidedBy))errors.push(where+': decidedBy');
 // A recommendation carried out under the owner's general rule names who
 // recommended it; an owner decision does not.
 if((x.decidedBy==='owner-general-rule')!==nonEmpty(x.recommendedBy))errors.push(where+': recommendedBy belongs to owner-general-rule rulings');
 if(!DATE.test(x.decided||''))errors.push(where+': decided');
 if(!nonEmpty(x.issue)||!nonEmpty(x.rule))errors.push(where+': issue and rule');
 if(!record&&x.sources!==undefined)validateSources(x.sources,where,errors);
 return errors;
}

const ADJUSTMENT_VALUES=['value','perHitDie','addAbility','replaceAbility','reach'];
export function validateCreatureImport(c){
 const errors=[];
 if(c?.kind!=='creature-import'||c.schemaVersion!==1)return ['Unexpected creature import schema.'];
 const LINE_LABELS=formatLabels(c.format);
 if(!LINE_LABELS)return ['Creature import format is not a verified stat block format: '+c.format];
 if(!SLUG.test(c.bookId||''))errors.push('bookId');
 if(!CREATURE_EDITIONS.includes(c.edition))errors.push('edition: one of '+CREATURE_EDITIONS.join(', '));
 for(const k of ['creaturePages','errataPages'])if((k==='creaturePages'||c[k]!==undefined)&&(!isInt(c[k]?.first)||!isInt(c[k]?.last)||c[k].first>c[k].last))errors.push(k);
 // Errata printed in the book itself need the heading pattern and index.
 if(c.errataPages!==undefined){
  try{if(!nonEmpty(c.errataHeadingPattern))throw 0;new RegExp(c.errataHeadingPattern);}catch{errors.push('errataHeadingPattern');}
 }else if(c.errataHeadingPattern!==undefined)errors.push('errataHeadingPattern without errata pages');
 if(c.errataHeadings!==undefined&&c.errataPages===undefined&&c.errataDocument===undefined)errors.push('errata headings without errata pages or an errata document');
 // Errata published as a document of their own (Monster Manual III).
 const doc=c.errataDocument;
 if(doc!==undefined){
  if(!isObj(doc)||!SLUG.test(doc.id||'')||!nonEmpty(doc.note))errors.push('errataDocument: id and note');
  else{
   only(doc,['id','headingPattern','note','statBlocksNotApplied'],'errataDocument',errors);
   try{if(!nonEmpty(doc.headingPattern))throw 0;new RegExp(doc.headingPattern);}catch{errors.push('errataDocument headingPattern');}
   if(doc.statBlocksNotApplied!==undefined&&!Array.isArray(doc.statBlocksNotApplied))errors.push('statBlocksNotApplied must be a list');
   for(const n of doc.statBlocksNotApplied||[]){
    validateSources(n?.sources,'stat block erratum not applied',errors);
    if(!nonEmpty(n?.reason)||(n.sources||[]).some(q=>q?.bookId!==doc.id))errors.push('stat block erratum not applied: reason and a quote of the errata document');
   }
  }
 }
 // The second source is optional (schema version 2).
 const second=c.secondSource;
 if(second!==undefined&&!(isObj(second)&&SECOND_SOURCE_KINDS.includes(second.kind)&&typeof second.required==='boolean'&&Object.keys(second).every(k=>['kind','required'].includes(k))))errors.push('secondSource: kind and required');
 if((second===undefined)!==(c.srdComparison===undefined))errors.push('srdComparison belongs to an SRD second source');
 if(!PRECEDENCE_RULES.includes(c.precedence?.rule))errors.push('precedence rule: one of '+PRECEDENCE_RULES.join(', '));
 validateSources(c.precedence?.sources,'precedence',errors);
 const target=t=>isStr(t)&&t.startsWith(c.bookId+'.')&&SLUG.test(t.slice(c.bookId.length+1));
 const ids=new Set();
 for(const e of c.errata||[]){
  if(!nonEmpty(e.id)||ids.has(e.id))errors.push('erratum id: '+e.id);
  ids.add(e.id);
  if(!ERRATA_OPS.includes(e.op))errors.push('erratum op: '+e.id);
  if(!target(e.target))errors.push('erratum target: '+e.id);
  validateSources(e.sources,'erratum '+e.id,errors);
  if(DOCUMENT_ERRATA_OPS.includes(e.op)){
   if(!doc||(e.sources||[]).some(q=>q?.bookId!==doc.id))errors.push('erratum '+e.id+': quotes the errata document');
   if(e.op==='statBlockChanges'&&e.entries!==undefined&&!(Array.isArray(e.entries)&&e.entries.length&&e.entries.every(l=>['Skills','Abilities'].includes(l))))errors.push('erratum '+e.id+': entries (Skills, Abilities)');
   if(e.op==='entryChanges'){
    if(!Array.isArray(e.edits)||!e.edits.length)errors.push('erratum '+e.id+': edits');
    else for(const x of e.edits){
     const ok=isObj(x)&&(x.line==='Size and Type'||LINE_LABELS.includes(x.line))&&Object.keys(x).every(k=>['line','remove','add','addSubtype'].includes(k))&&
      (x.addSubtype!==undefined?nonEmpty(x.addSubtype)&&x.line==='Size and Type'&&x.remove===undefined&&x.add===undefined:(x.remove!==undefined||x.add!==undefined)&&[x.remove,x.add].every(v=>v===undefined||nonEmpty(v)));
     if(!ok)errors.push('erratum '+e.id+': edit');
    }
   }
  }else if(e.entries!==undefined||e.edits!==undefined)errors.push('erratum '+e.id+': entries and edits belong to errata document operations');
 }
 for(const t of c.textErrata||[]){
  if(!nonEmpty(t.id)||ids.has(t.id))errors.push('text erratum id: '+t.heading);
  ids.add(t.id);
  if(!Array.isArray(t.targets)||!t.targets.length||!t.targets.every(target))errors.push('text erratum targets: '+t.heading);
  for(const ch of t.changes||[]){
   if(!TEXT_ERRATA_OPS.includes(ch.op))errors.push('text erratum change: '+t.heading);
   if(ch.op==='addSpecialQuality'&&!nonEmpty(ch.value))errors.push('text erratum value: '+t.heading);
   if(ch.op==='replaceSpecialAttack'&&!(nonEmpty(ch.remove)&&Array.isArray(ch.add)&&ch.add.every(nonEmpty)))errors.push('text erratum replacement: '+t.heading);
  }
  validateSources(t.sources,'text erratum '+t.heading,errors);
 }
 for(const o of c.outOfScope||[])if(!target(o.target)||!nonEmpty(o.reason))errors.push('out-of-scope entry: '+o.target);
 if((c.errataPages!==undefined||c.errataDocument!==undefined)&&(!Array.isArray(c.errataHeadings)||!c.errataHeadings.length))errors.push('errataHeadings missing');
 else for(const h of c.errataHeadings||[]){
  if(!nonEmpty(h.heading)||!ERRATA_HANDLING.includes(h.handling))errors.push('errata heading: '+h.heading);
  if(h.handling==='out-of-scope'&&!nonEmpty(h.reason))errors.push('out-of-scope errata heading without reason: '+h.heading);
  validateSources(h.sources,'errata heading '+h.heading,errors);
 }
 for(const a of c.adjustments||[]){
  const w='adjustment '+a.id;
  if(!nonEmpty(a.id)||ids.has(a.id))errors.push(w+': id');
  ids.add(a.id);
  if(!Array.isArray(a.targets)||!a.targets.length||!a.targets.every(target))errors.push(w+': targets');
  if(!Array.isArray(a.checks)||!a.checks.length||!a.checks.every(nonEmpty))errors.push(w+': checks');
  const given=ADJUSTMENT_VALUES.filter(k=>a[k]!==undefined);
  if(given.length!==1)errors.push(w+': exactly one of '+ADJUSTMENT_VALUES.join(', '));
  if(a.value!==undefined&&!isInt(a.value))errors.push(w+': value');
  if(a.perHitDie!==undefined&&!isInt(a.perHitDie))errors.push(w+': perHitDie');
  if(a.addAbility!==undefined&&!ABILITIES.includes(a.addAbility))errors.push(w+': addAbility');
  if(a.replaceAbility!==undefined&&!(ABILITIES.includes(a.replaceAbility.from)&&ABILITIES.includes(a.replaceAbility.to)))errors.push(w+': replaceAbility');
  // A reach in feet replaces the size table's reach on the space-reach check.
  if(a.reach!==undefined&&!(isInt(a.reach)&&a.reach>=0&&a.reach%5===0&&a.checks?.length===1&&a.checks[0]==='space-reach'))errors.push(w+': reach (feet, a multiple of 5, on the space-reach check only)');
  if(!nonEmpty(a.reason))errors.push(w+': reason');
  if(a.interpretation!==undefined&&!nonEmpty(a.interpretation))errors.push(w+': interpretation');
  validateSources(a.sources,w,errors);
 }
 if(c.rulings!==undefined&&!Array.isArray(c.rulings))errors.push('rulings must be a list');
 for(const r of c.rulings||[]){
  const w='ruling '+(r?.id||'');
  validateRuling(r,w,errors,{format:c.format});
  if(ids.has(r?.id))errors.push(w+': id');
  ids.add(r?.id);
  if(!target(r?.target))errors.push(w+': target');
 }
 if(c.pageReviews!==undefined&&!Array.isArray(c.pageReviews))errors.push('pageReviews must be a list');
 for(const r of c.pageReviews||[]){
  const w='page review '+(r?.id||'');
  validatePageReview(r,w,errors,{format:c.format});
  if(ids.has(r?.id))errors.push(w+': id');
  ids.add(r?.id);
  if(!(r?.creatures||[]).every(target))errors.push(w+': creatures');
 }
 const cmp=c.srdComparison;
 if(cmp!==undefined&&(!isObj(cmp)||!Array.isArray(cmp.editorial)||!Array.isArray(cmp.reviewed)))errors.push('srdComparison');
 else if(cmp!==undefined){
  for(const r of cmp.editorial){
   if(!nonEmpty(r.id)||!nonEmpty(r.note))errors.push('editorial rule: '+r.id);
   const lines=r.lines||[r.line];
   if(!lines.every(l=>LINE_LABELS.includes(l)))errors.push('editorial rule line: '+r.id);
   const forms=[r.monsterManual&&r.srdPattern,r.removeSubtypes,r.replace].filter(Boolean);
   if(!forms.length)errors.push('editorial rule without a transformation: '+r.id);
  }
  const seen=new Set();
  for(const r of cmp.reviewed){
   const key=r.target+' '+r.line;
   if(seen.has(key))errors.push('reviewed difference twice: '+key);
   seen.add(key);
   if(!target(r.target)||!LINE_LABELS.includes(r.line)||!DIFFERENCE_KINDS.includes(r.kind)||!nonEmpty(r.note))errors.push('reviewed difference: '+key);
   if(CORRECTING_KINDS.includes(r.kind)!==nonEmpty(r.corrected))errors.push('reviewed difference corrected text: '+key);
  }
 }
 for(const {path,quote} of collectQuotes(c))validateQuote(quote,path,errors);
 return errors;
}

// Printed lines are verified against the cited page text: the line's words
// must appear in order, contiguous except for at most two short gaps where
// a page footer, running head or caption was removed from the field.
export const squashText=s=>String(s).replace(/’/g,"'").replace(/\s+/g,' ').trim();
export function lineOnPages(text,pagesText,{maxGaps=2,maxGap=16}={}){
 const words=squashText(text).split(' '),page=squashText(pagesText).split(' ');
 for(let start=page.indexOf(words[0]);start>=0;start=page.indexOf(words[0],start+1)){
  let at=start,gaps=0,ok=true;
  for(let i=1;i<words.length&&ok;i++){
   if(page[at+1]===words[i]){at++;continue;}
   const next=page.indexOf(words[i],at+2);
   if(next<0||next-at-1>maxGap||++gaps>maxGaps)ok=false;
   else at=next;
  }
  if(ok)return true;
 }
 return false;
}

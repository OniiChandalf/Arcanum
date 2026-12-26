// Stat block formats (creature data schema version 2, review item A3).
//
// Each format names the line labels a stat block of that format prints, in
// printed order, and the edition it belongs to. A creature file declares its
// format; its records may only carry lines of that format. Only a verified
// format can be built: a provisional format records what the 24 Dec 2026
// architecture review saw in the owner's PDFs and must be checked against the
// book's page text (and given quotes) before a build may use it.
import {CLASSIC_LABELS} from './creature-statblock.js';

export const FORMAT_STATUSES=['verified','provisional'];

export const CREATURE_FORMATS={
 'classic-3.5':{
  status:'verified',
  edition:'3.5',
  labels:['Size and Type',...CLASSIC_LABELS],
  evidence:'Monster Manual introduction (p. 5, "Statistics Block") and 290 single-column Monster Manual stat blocks read by the pilot; Monster Manual III prints the same format (review of 24 Dec 2026).',
  sources:[{bookId:'monster-manual',pdfPage:5,printedPage:5,extractedPageSha256:'f5bb41aadf0229113689f98593ad17e322e2f2ec448944a59879dc867312278d',section:'Introduction · Reading the Entries',quote:'Each monster description is organized in the same general format, as outlined below.'}]
 },
 'classic-3.0':{
  status:'provisional',
  edition:'3.0',
  labelsObserved:['Size/Type','Hit Dice','Initiative','Speed','AC','Attacks','Damage','Face/Reach','Special Attacks','Special Qualities','Saves','Abilities','Skills','Feats','Challenge Rating'],
  evidence:'Monster Manual II, seen in the owner\'s PDF by the review of 24 Dec 2026 (no Grapple or Full Attack line). The complete label list and order are not verified.'
 },
 'statblock-3.5':{
  status:'provisional',
  edition:'3.5',
  labelsObserved:['CR','Init','Senses','AC','hp','Fort','Ref','Will','Speed','Melee','Space','Reach','Base Atk','Grp','Atk Options','Abilities','Feats','Skills','Advancement'],
  evidence:'The newer 3.5 stat block of Monster Manual IV (OCR sample) and Monster Manual V, seen by the review of 24 Dec 2026. Lines such as Languages, Immune, Resist, SR, Weakness, Ranged, Special Actions, Combat Gear, Spell-Like Abilities, SQ and Possessions are expected but not verified.'
 }
};

// The line labels of a verified format, or null.
export function formatLabels(format){
 const f=CREATURE_FORMATS[format];
 return f?.status==='verified'?f.labels:null;
}

export function validateCreatureFormats(formats=CREATURE_FORMATS){
 const errors=[];
 for(const [id,f] of Object.entries(formats)){
  if(!FORMAT_STATUSES.includes(f.status))errors.push(id+': status');
  if(!['3.0','3.5'].includes(f.edition))errors.push(id+': edition');
  if(typeof f.evidence!=='string'||!f.evidence.trim())errors.push(id+': evidence');
  if(f.status==='verified'){
   if(!Array.isArray(f.labels)||!f.labels.length||new Set(f.labels).size!==f.labels.length)errors.push(id+': labels');
   if(!Array.isArray(f.sources)||!f.sources.length)errors.push(id+': a verified format needs quoted sources');
   if(f.labelsObserved!==undefined)errors.push(id+': a verified format lists labels, not observed labels');
  }else if(f.labels!==undefined||!Array.isArray(f.labelsObserved))errors.push(id+': a provisional format lists only observed labels');
 }
 return errors;
}

import rules from '../rules-data/encumbrance.json' with {type:'json'};

// Encumbrance by weight (PHB pp. 161-162, Rules Compendium p. 47). Pure
// functions: callers supply the effective Strength score, size, carried items
// and the character's table settings; nothing here reads or writes saves.
export const encumbranceRules=rules;
// Default is 'track' (owner decision, 24 Dec 2026: the group plays without
// encumbrance); 'apply' turns the PHB load effects on per character.
export const ENCUMBRANCE_MODES=['apply','track'];
export const DEFAULT_ENCUMBRANCE_MODE='track';
const RANK={none:0,light:1,medium:2,heavy:3};
const LOAD_RANK={light:0,medium:2,heavy:3,overloaded:3,'beyond-lift':3};
const ref=s=>({bookId:s.bookId,pdfPage:s.pdfPage});

function tableRow(strength){
 const row=rules.carryingCapacity.rows.find(r=>r[0]===strength);
 return row&&{light:row[1],medium:row[2],heavy:row[3]};
}

// Carrying capacity thresholds in pounds. Strength above 29 uses the
// Tremendous Strength rule; non-integer scores are truncated; 0 or less
// carries nothing. Quadrupeds use their own size multipliers.
export function carryingCapacity(strength,{size='Medium',quadruped=false}={}){
 const score=Math.floor(Number(strength));
 const legs=quadruped?'quadruped':'biped',multipliers=rules.sizeMultipliers[legs];
 const multiplier=Object.hasOwn(multipliers,size)?multipliers[size]:null;
 if(!Number.isFinite(score)||score<1)return {strength:Number.isFinite(score)?score:0,light:0,medium:0,heavy:0,multiplier:multiplier??1,factor:1,baseStrength:null,legs,review:multiplier===null?'Unknown size category: '+size:''};
 const {baseFrom,factorPerDecade}=rules.tremendousStrength;
 let baseStrength=score,factor=1;
 if(score>rules.carryingCapacity.rows.length){baseStrength=baseFrom+score%10;factor=factorPerDecade**(Math.floor(score/10)-Math.floor(baseFrom/10));}
 const row=tableRow(baseStrength),m=(multiplier??1)*factor;
 return {strength:score,light:row.light*m,medium:row.medium*m,heavy:row.heavy*m,multiplier:multiplier??1,factor,baseStrength,legs,review:multiplier===null?'Unknown size category: '+size:''};
}

export function loadCategory(weight,capacity){
 const w=Math.max(0,Number(weight)||0);
 if(w<=capacity.light)return 'light';
 if(w<=capacity.medium)return 'medium';
 if(w<=capacity.heavy)return 'heavy';
 return w<=capacity.heavy*rules.overloaded.liftMultiplier?'overloaded':'beyond-lift';
}

// Reduced speed for medium/heavy armor or load. Values outside the source
// tables follow the same pattern but are flagged for review.
export function reducedSpeed(base){
 const speed=Math.max(0,Number(base)||0),table=rules.reducedSpeed.table;
 if(Object.hasOwn(table,String(speed)))return {speed:table[String(speed)],fromTable:true};
 return {speed:Math.ceil(speed*2/3/5)*5,fromTable:false};
}

const itemCounts=i=>i&&(i.equipped||i.carried!==false);
const lineWeight=i=>Math.max(0,Number(i.weight)||0)*Math.max(0,Number(i.quantity)||0);

// The worse of worn armor and load, for features restricted by armor
// ("A medium or heavy load counts as medium or heavy armor", PHB p. 161).
export function effectiveArmorCategory(armorCategory,load){
 const armorRank=RANK[armorCategory]??0,loadRank=LOAD_RANK[load]??0;
 return Object.keys(RANK).find(k=>RANK[k]===Math.max(armorRank,loadRank));
}

export function runMultiplier(category,{runFeat=false}={}){
 const table=runFeat?rules.run.runFeat:rules.run.normal;
 return category==='heavy'?table.heavy:table.light;
}

export function evaluateEncumbrance({strength,size='Medium',quadruped=false,items=[],gold=0,settings={}}={}){
 const mode=ENCUMBRANCE_MODES.includes(settings?.mode)?settings.mode:DEFAULT_ENCUMBRANCE_MODE,countCoins=settings?.countCoins===true;
 const carried=[],stored=[];
 for(const i of Array.isArray(items)?items:[]){if(!i)continue;(itemCounts(i)?carried:stored).push(i);}
 const itemWeight=carried.reduce((n,i)=>n+lineWeight(i),0),storedWeight=stored.reduce((n,i)=>n+lineWeight(i),0);
 const coins=Math.max(0,Number(gold)||0),coinWeight=countCoins?coins/rules.weight.coinsPerPound:0;
 const weight=itemWeight+coinWeight,capacity=carryingCapacity(strength,{size,quadruped}),load=loadCategory(weight,capacity);
 const applied=mode==='apply'?load:'light',figures=rules.loads[applied==='overloaded'||applied==='beyond-lift'?'heavy':applied];
 const reviews=[];
 if(capacity.review)reviews.push(capacity.review);
 if(load==='overloaded')reviews.push('Carried weight exceeds the maximum load. The source allows only lifting up to double the maximum load and staggering 5 feet per round; DM review.');
 if(load==='beyond-lift')reviews.push('Carried weight exceeds double the maximum load, which the character cannot lift; DM review.');
 return {
  mode,countCoins,weight,itemWeight,coinWeight,coins,storedWeight,storedItems:stored.length,capacity,load,applied,
  maxDex:figures.maxDex,checkPenalty:figures.checkPenalty,reducesSpeed:figures.speed==='reduced',
  deniedDex:applied==='overloaded'||applied==='beyond-lift',overloadedSpeed:applied==='overloaded'||applied==='beyond-lift'?rules.overloaded.speed:null,
  reviews,
  sourceRefs:[...rules.carryingCapacity.sources,...rules.loads.sources].map(ref)
 };
}

// Schema check used by the build preflight and tests.
export function validateEncumbranceRules(r=rules){
 const errors=[];
 if(r?.kind!=='encumbrance'||r.schemaVersion!==1)errors.push('Unexpected encumbrance schema.');
 const rows=r?.carryingCapacity?.rows||[];
 if(rows.length!==29)errors.push('Carrying capacity table must cover Strength 1-29.');
 rows.forEach((row,i)=>{if(!Array.isArray(row)||row.length!==4||row[0]!==i+1||!(row[1]<row[2]&&row[2]<row[3]))errors.push('Invalid carrying capacity row for Strength '+(i+1)+'.');if(i&&rows[i-1][3]>=row[3])errors.push('Heavy load must increase with Strength '+(i+1)+'.');});
 for(const legs of ['biped','quadruped'])for(const size of ['Fine','Diminutive','Tiny','Small','Medium','Large','Huge','Gargantuan','Colossal'])if(!(r?.sizeMultipliers?.[legs]?.[size]>0))errors.push('Missing '+legs+' size multiplier: '+size+'.');
 for(const load of ['light','medium','heavy'])if(!r?.loads?.[load])errors.push('Missing load figures: '+load+'.');
 const sections=['carryingCapacity','tremendousStrength','sizeMultipliers','weight','loads','overloaded','reducedSpeed','run'];
 for(const k of sections)if(!Array.isArray(r?.[k]?.sources)||!r[k].sources.length)errors.push('Missing sources: '+k+'.');
 for(const x of [...(r?.speedExemptRaces||[]),...(r?.armorRestrictedFeatures||[])])if(!Array.isArray(x.sources)||!x.sources.length)errors.push('Missing sources: '+(x.raceId||x.id)+'.');
 return errors;
}

// Every quoted source passage in the file, for fingerprint/quote checks.
export function encumbranceQuotes(r=rules){
 const sections=['carryingCapacity','tremendousStrength','sizeMultipliers','weight','loads','overloaded','reducedSpeed','run'];
 return [...sections.flatMap(k=>(r[k]?.sources||[]).map(s=>[k,s])),...(r.speedExemptRaces||[]).flatMap(x=>x.sources.map(s=>['speed-exempt:'+x.raceId,s])),...(r.armorRestrictedFeatures||[]).flatMap(x=>x.sources.map(s=>[x.id,s]))];
}
export const speedExemptRace=raceId=>rules.speedExemptRaces.some(x=>x.raceId===raceId);

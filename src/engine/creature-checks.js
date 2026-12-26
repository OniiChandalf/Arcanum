import rules from '../rules-data/creature-checks.json' with {type:'json'};
import {SIZES,TYPES} from './creature-statblock.js';

// Deterministic consistency checks on a parsed creature (Monster Manual
// architecture review, item 11). Each check recomputes one printed value from
// the other printed values and the quoted general rules in
// src/rules-data/creature-checks.json and reports:
//  pass  the printed value equals the recomputed one;
//  flag  it does not: an extraction error, a printing error or an exception
//        stated in the descriptive text (the general rules do not explain it);
//  skip  the check does not apply or the inputs are missing.
// A check never changes a value. Precedence between a statistics block and
// the descriptive text is a per-book rule (CRE-002) recorded with the data.
export const creatureCheckRules=rules;
// Check rules by edition (CRE-007, review item A4). The quoted rules are the
// D&D 3.5 rules (ruleSet dnd-3.5). A creature of another known edition (the
// Monster Manual II is a D&D 3.0 book) is not checked against them as if they
// applied: its results are conversion hints (what would differ under the 3.5
// rules), never flags.
export const CREATURE_EDITIONS=['3.0','3.5'];
export const CHECK_RULE_SETS={'3.5':rules.ruleSet};
export const CHECK_MODES=['rules','conversion-hints'];
export function checkModeFor(edition){
 if(Object.hasOwn(CHECK_RULE_SETS,edition))return 'rules';
 if(CREATURE_EDITIONS.includes(edition))return 'conversion-hints';
 return null;
}
const sizeRow=size=>rules.sizes.find(s=>s.size===size);
const typeRow=type=>rules.types.find(t=>t.type===type);
export const abilityModifier=score=>score===null||score===undefined?0:Math.floor((score-10)/2);
const featKey=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
// A feat name with a count: "Toughness (3)", "Improved Natural Armor ×3".
export function featCount(feat){
 const m=/\s*(?:\((\d+)\)|×\s*(\d+))\s*$/.exec(feat.name);
 return m?Number(m[1]||m[2]):1;
}
const baseName=feat=>featKey(feat.name.replace(/\s*(?:\((\d+)\)|×\s*(\d+))\s*$/,''));
const ABILITY_DAMAGE=/^(?:Str|Dex|Con|Int|Wis|Cha)\b/;
const hasFeat=(c,name)=>(c.feats||[]).some(f=>baseName(f)===featKey(name));
const featTimes=(c,name)=>(c.feats||[]).filter(f=>baseName(f)===featKey(name)).reduce((s,f)=>s+featCount(f),0);
const totalHitDice=c=>(c.hitDice?.dice||[]).reduce((s,d)=>s+d.count,0);
// Hit Dice counted for feats and the Constitution bonus: a creature with less
// than 1 HD still has its first Hit Die.
const wholeHitDice=c=>Math.max(1,Math.floor(totalHitDice(c)));

export const NATURAL_WEAPONS=['bite','claw','gore','slam','sting','tentacle','talon','talons','hoof','wing','tail slap','tail','rake','pincer','pincers','butt','tusk','ram','crush','foreclaw','arm','head butt','bite '];
const naturalName=w=>{
 const n=String(w||'').toLowerCase().replace(/\s+/g,' ').trim();
 const singular=n.replace(/hooves$/,'hoof').replace(/(claws|slams|stings|tentacles|wings|rakes|tusks|foreclaws|arms|gores|bites|butts|rams|talons|pincers)$/,m=>m.slice(0,-1));
 return NATURAL_WEAPONS.includes(singular)||NATURAL_WEAPONS.includes(n)?singular:null;
};

function result(id,ok,expected,actual,detail,ruleKeys){
 const r={id,result:ok?'pass':'flag',expected,actual,rules:ruleKeys};
 if(detail)r.detail=detail;
 return r;
}
const skip=(id,detail,ruleKeys)=>({id,result:'skip',detail,rules:ruleKeys});

// A reviewed adjustment states a creature-specific modifier that its own
// description says is already included in the statistics block (a racial
// grapple bonus, a profane bonus from an aura). It changes the expected value
// of the named checks only; the printed values are never changed.
const patternRe=p=>new RegExp('^'+p.split('*').map(x=>x.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('[^ ]*')+'$');
export function adjustmentDelta(c,a){
 const mod=k=>abilityModifier(c.abilities?.[k]);
 if(Number.isInteger(a.value))return a.value;
 if(Number.isInteger(a.perHitDie))return a.perHitDie*wholeHitDice(c);
 if(a.addAbility)return mod(a.addAbility);
 if(a.replaceAbility)return mod(a.replaceAbility.to)-mod(a.replaceAbility.from);
 throw Error('Adjustment without a value: '+a.id);
}
function applyAdjustments(c,out,adjustments){
 for(const a of adjustments){
  const res=a.checks.map(patternRe);
  const hits=out.filter(r=>r.result!=='skip'&&res.some(re=>re.test(r.id)));
  if(!hits.length)throw Error('Adjustment matches no check: '+a.id);
  // A reach the creature's own text gives (boneclaw: reaching claws)
  // replaces the reach of the size table; the space is still checked.
  if(a.reach!==undefined){
   for(const r of hits){
    if(r.id!=='space-reach')throw Error('Reach adjustment on another check: '+a.id+' '+r.id);
    r.expected=`${String(r.expected).split('/')[0]}/${a.reach}`;
    r.result=r.expected===r.actual?'pass':'flag';
    (r.adjustments||=[]).push({id:a.id,value:a.reach});
   }
   continue;
  }
  const delta=adjustmentDelta(c,a);
  for(const r of hits){
   if(!Number.isInteger(r.expected)||!Number.isInteger(r.actual))throw Error('Adjustment on a non-numeric check: '+a.id+' '+r.id);
   r.expected+=delta;
   r.result=r.expected===r.actual?'pass':'flag';
   (r.adjustments||=[]).push({id:a.id,value:delta});
  }
 }
}

// context: {classLevels: true when the block includes character class levels,
// adjustments: reviewed creature-specific modifiers (see applyAdjustments)}
export function runCreatureChecks(c,context={}){
 const mode=checkModeFor(context.edition??'3.5');
 if(!mode)throw Error('No creature check rules for edition '+context.edition);
 const out=[];
 const size=sizeRow(c.size),featureType=c.augmented||c.type,tr=typeRow(featureType);
 const ab=c.abilities||{},mod=k=>abilityModifier(ab[k]);
 const hd=totalHitDice(c);
 const classLevels=context.classLevels===true;

 // Hit points: average of the dice, rounded down, plus the listed bonus.
 if(c.hitDice){
  // The "plus N" hit points Monster Manual III prints apart count with the bonus.
  const printedBonus=c.hitDice.bonus+(c.hitDice.plus??0);
  const avg=Math.floor(c.hitDice.dice.reduce((s,d)=>s+d.count*(d.die+1)/2,0)+printedBonus);
  out.push(result('hp-average',avg===c.hitDice.hp,avg,c.hitDice.hp,null,['hitPoints']));
  // Bonus hit points: Constitution modifier per Hit Die, Toughness, Improved
  // Toughness (1 per Hit Die), unholy toughness (Charisma modifier per Hit
  // Die, a quality defined in the creature's own entry), construct size bonus.
  const n=wholeHitDice(c);
  const toughness=featTimes(c,rules.toughness.feat)*rules.toughness.hitPoints;
  const improved=hasFeat(c,rules.improvedToughness.feat)?rules.improvedToughness.hitPointsPerHitDie*n:0;
  const unholy=(c.specialQualities||[]).some(q=>q.toLowerCase()===rules.unholyToughness.quality)?mod(rules.unholyToughness.ability)*n:0;
  // A living construct gets no size bonus (MM III glossary).
  const living=(c.subtypes||[]).includes(rules.livingConstruct.subtype);
  const construct=c.type==='construct'&&!living?rules.constructBonusHitPoints[c.size]??0:0;
  const expected=mod('con')*n+toughness+improved+unholy+construct;
  const parts=[`Con ${mod('con')} × ${n} HD`];
  if(toughness)parts.push(`Toughness +${toughness}`);
  if(improved)parts.push(`Improved Toughness +${improved}`);
  if(unholy)parts.push(`unholy toughness Cha ${mod(rules.unholyToughness.ability)} × ${n} HD`);
  if(construct)parts.push(`construct size +${construct}`);
  if(c.hitDice.plus!==undefined)parts.push(`printed ${c.hitDice.bonus?(c.hitDice.bonus>0?'+':'')+c.hitDice.bonus+' ':''}plus ${c.hitDice.plus}`);
  if(living)parts.push('living construct: no size bonus');
  out.push(result('hp-bonus',expected===printedBonus,expected,printedBonus,parts.join(', '),['hitPoints','toughness',...(improved?['improvedToughness']:[]),...(unholy?['unholyToughness']:[]),'constructs',...(living?['livingConstruct']:[]),'nonabilities']));
  if(classLevels||!tr)out.push(skip('hit-die',classLevels?'class levels':'unknown type',['typeTable']));
  else out.push(result('hit-die',c.hitDice.dice.every(d=>d.die===tr.hitDie),tr.hitDie,c.hitDice.dice.map(d=>d.die).join('+'),featureType,['typeTable']));
 }else out.push(skip('hp-average','Hit Dice not read',['hitPoints']));

 // Base attack bonus by type.
 if(classLevels||!tr||c.baseAttack===null)out.push(skip('base-attack',classLevels?'class levels':!tr?'unknown type':'base attack not read',['typeTable']));
 else{
  const expected=Math.floor(hd*rules.baseAttack[tr.baseAttack]);
  out.push(result('base-attack',expected===c.baseAttack,expected,c.baseAttack,`${featureType}: ${tr.baseAttack} of ${hd} HD`,['typeTable']));
 }
 // Grapple: base attack + Strength + special size modifier.
 if(c.baseAttack===null||c.grapple===null||!size)out.push(skip('grapple',c.grapple===null?'no grapple bonus':'inputs missing',['grapple','sizeTable']));
 else{
  const feat=featTimes(c,rules.improvedGrapple.feat)?rules.improvedGrapple.bonus:0;
  const expected=c.baseAttack+mod('str')+size.grapple+feat;
  out.push(result('grapple',expected===c.grapple,expected,c.grapple,`BAB ${c.baseAttack}, Str ${mod('str')}, size ${size.grapple}${feat?`, Improved Grapple +${feat}`:''}`,['grapple','sizeTable',...(feat?['improvedGrapple']:[])]));
 }

 // Armor Class.
 const ac=c.armorClass;
 if(!ac)out.push(skip('ac-total','Armor Class not read',['armorClass']));
 else{
  const sum=t=>ac.components.filter(x=>t.includes(x.type)).reduce((s,x)=>s+x.value,0);
  const all=ac.components.reduce((s,x)=>s+x.value,0);
  out.push(result('ac-total',10+all===ac.total,10+all,ac.total,'10 + listed modifiers',['armorClass']));
  const sizeComp=ac.components.filter(x=>x.type==='size');
  if(size){
   const listed=sizeComp.reduce((s,x)=>s+x.value,0);
   out.push(result('ac-size',listed===size.acAttack,size.acAttack,listed,c.size,['armorClass','sizeTable']));
  }
  const dexComp=ac.components.filter(x=>x.type==='dex').reduce((s,x)=>s+x.value,0);
  const armored=ac.components.some(x=>x.type==='armor'||x.type==='shield');
  // Armor may cap the Dexterity bonus (PHB p. 122), so with armor only a
  // Dexterity entry larger than the modifier is a flag.
  out.push(result('ac-dex',armored?dexComp<=mod('dex'):dexComp===mod('dex'),mod('dex'),dexComp,armored?'armor can cap the Dexterity bonus':null,['armorClass']));
  const touch=ac.total-sum(['armor','shield','natural']);
  // Components named for a feat (Two-Weapon Defense, Mithral Body) count by
  // the bonus type the feat gives (armorClassComponents).
  const featComponent=ac.components.some(x=>/two-weapon defense|(?:mithral|adamantine) body/i.test(x.label.replace(/- /g,'-')));
  out.push(result('ac-touch',touch===ac.touch,touch,ac.touch,'total without armor, shield and natural armor',['armorClass',...(featComponent?['armorClassComponents']:[])]));
  const flat=ac.total-Math.max(0,dexComp)-sum(['dodge']);
  // Uncanny dodge keeps the Dexterity bonus when flat-footed. Monster Manual
  // III (and its errata) print that value; the Monster Manual prints the
  // value without the bonus (astral deva). Either form passes (CRE-005).
  const uncanny=(c.specialQualities||[]).some(q=>q.toLowerCase()===rules.uncannyDodge.quality);
  if(ac.flatFooted===null)out.push(skip('ac-flat-footed','no flat-footed value printed (see text)',['armorClass']));
  else if(uncanny&&flat!==ac.total)out.push(result('ac-flat-footed',ac.flatFooted===ac.total||ac.flatFooted===flat,`${ac.total} or ${flat}`,ac.flatFooted,'uncanny dodge: total with the Dexterity bonus, or without it as printed in the Monster Manual',['armorClass','uncannyDodge']));
  else out.push(result('ac-flat-footed',flat===ac.flatFooted,flat,ac.flatFooted,'total without a Dexterity bonus and dodge bonuses',['armorClass']));
 }

 // Initiative: Dexterity modifier, +4 for Improved Initiative.
 if(c.initiative===null)out.push(skip('initiative','initiative not read',['initiative']));
 else{
  const ii=hasFeat(c,rules.initiativeFeat.feat)?rules.initiativeFeat.bonus:0;
  out.push(result('initiative',mod('dex')+ii===c.initiative,mod('dex')+ii,c.initiative,`Dex ${mod('dex')}${ii?', Improved Initiative +4':''}`,['initiative']));
 }

 // Saves: good or poor base save by type, ability modifier, save feats.
 const saveAbility={fort:'con',ref:'dex',will:'wis'};
 const base=(good,n)=>good?rules.baseSaves.good.base+Math.floor(n/rules.baseSaves.good.divisor):rules.baseSaves.poor.base+Math.floor(n/rules.baseSaves.poor.divisor);
 if(classLevels||!tr)out.push(skip('saves',classLevels?'class levels':'unknown type',['baseSaves','typeTable']));
 else{
  const n=Math.floor(hd);
  const extra=s=>mod(saveAbility[s])+(hasFeat(c,rules.saveFeats[s])?rules.saveFeats.bonus:0);
  const fits=(s,good)=>c.saves?.[s]===base(good,n)+extra(s);
  let goodOptions;
  if(tr.goodSavesBySubtype){
   // An elemental with several element subtypes may use the good save of
   // any one of its elements (thoqqua, earth and fire: Fort only) or the
   // good saves of all of them (Monster Manual III omnimental, all four
   // elements: Fort and Ref). The type rule names one element; both
   // readings are accepted (CRE-005).
   const subs=Object.keys(tr.goodSavesBySubtype).filter(k=>(c.subtypes||[]).includes(k));
   goodOptions=subs.length?subs.map(k=>tr.goodSavesBySubtype[k]):null;
   if(subs.length>1){
    const all=['fort','ref','will'].filter(x=>goodOptions.some(g=>g.includes(x)));
    if(!goodOptions.some(g=>g.length===all.length))goodOptions.push(all);
   }
  }else if(tr.goodSavesAnyOne)goodOptions=[['fort'],['ref'],['will']];
  else if(tr.optionalGoodSaves)goodOptions=[tr.goodSaves,[...tr.goodSaves,...tr.optionalGoodSaves]];
  else goodOptions=[tr.goodSaves];
  if(!goodOptions)out.push(skip('saves','elemental without an element subtype',['baseSaves','typeTable']));
  else{
   // Where the type allows several sets of good saves (a humanoid's any one
   // good save, the animal's optional good Will, an elemental with two
   // element subtypes), one set is chosen for all three saves together: the
   // set that fits the most printed saves, the first such set on a tie.
   // Reviewed adjustments are applied afterwards and do not take part in the
   // choice (no current record combines both).
   const read=['fort','ref','will'].filter(s=>c.saves?.[s]!==null&&c.saves?.[s]!==undefined);
   const score=g=>read.filter(s=>fits(s,g.includes(s))).length;
   const chosen=goodOptions.reduce((best,g)=>score(g)>score(best)?g:best,goodOptions[0]);
   for(const s of ['fort','ref','will']){
    if(!read.includes(s)){out.push(skip('save-'+s,'save not read',['baseSaves']));continue;}
    const good=chosen.includes(s);
    out.push(result('save-'+s,fits(s,good),base(good,n)+extra(s),c.saves[s],`${good?'good':'poor'} base ${base(good,n)} at ${n} HD, ${saveAbility[s]} ${mod(saveAbility[s])}${hasFeat(c,rules.saveFeats[s])?', '+rules.saveFeats[s]+' +2':''}${goodOptions.length>1?` (good saves chosen jointly: ${chosen.join(', ')||'none'})`:''}`,['baseSaves','typeTable','saveFeats','nonabilities']));
   }
  }
 }

 // Feats: 1 + 1 per 3 Hit Dice, none for Intelligence "—"; bonus feats extra.
 if(classLevels||c.feats===null)out.push(skip('feat-count',classLevels?'class levels':'no Feats line',['feats']));
 else{
  const chosen=c.feats.filter(f=>!f.bonus).reduce((s,f)=>s+featCount(f),0);
  const expected=ab.int===null?0:rules.featCount.first+Math.floor(wholeHitDice(c)/rules.featCount.perHitDice);
  out.push(result('feat-count',chosen===expected,expected,chosen,ab.int===null?'Intelligence —':`${wholeHitDice(c)} HD; bonus feats not counted`,['feats']));
 }

 // Natural attacks in each full attack option: bonus and Strength on damage.
 (c.fullAttack||[]).forEach((option,oi)=>{
  const id=`attack-${oi+1}`;
  if(!option.length||option.some(a=>a.raw||!a.bonuses?.length))return out.push(skip(id,'attack not read or without an attack roll',['attacks']));
  const natural=option.map(a=>naturalName(a.weapon));
  if(natural.some(n=>!n)||option.some(a=>a.bonuses.length>1))return out.push(skip(id,'manufactured or unrecognised weapon',['attacks']));
  if(c.baseAttack===null||!size)return out.push(skip(id,'inputs missing',['attacks']));
  // An animal's natural weapons marked with a footnote are secondary attacks
  // (Monster Manual p. 268); any other footnote is not checked.
  if(option.some(a=>a.footnote)&&featureType!=='animal')return out.push(skip(id,'attack with a footnote',['attacks']));
  // "The primary weapon or weapons is given first": the leading attacks that
  // share the first attack's printed bonus count as primary.
  let primaryCount=0;
  while(primaryCount<option.length&&option[primaryCount].bonuses[0]===option[0].bonuses[0]&&!option[primaryCount].footnote)primaryCount++;
  const finesse=hasFeat(c,rules.weaponFinesse.feat);
  const penalty=hasFeat(c,rules.multiattack.feat)?rules.secondaryPenalty.multiattack:rules.secondaryPenalty.normal;
  const total=option.reduce((s,a)=>s+a.count,0);
  const strMod=mod('str');
  option.forEach((a,i)=>{
   const primary=i<primaryCount;
   const ability=a.kind.startsWith('ranged')?mod('dex'):finesse?Math.max(strMod,mod('dex')):strMod;
   const focus=(c.feats||[]).some(f=>featKey(f.name)===featKey(`${rules.weaponFocus.feat} (${natural[i]})`)||featKey(f.name)===featKey(`${rules.weaponFocus.feat} (${a.weapon})`))?rules.weaponFocus.bonus:0;
   const expected=c.baseAttack+ability+size.acAttack+focus+(primary?0:penalty);
   out.push(result(`${id}-${i+1}-bonus`,expected===a.bonuses[0],expected,a.bonuses[0],`${a.count>1?a.count+' ':''}${a.weapon}: BAB ${c.baseAttack}, ${a.kind.startsWith('ranged')?'Dex':finesse&&mod('dex')>strMod?'Dex (Weapon Finesse)':'Str'} ${ability}, size ${size.acAttack}${focus?', Weapon Focus +1':''}${primary?'':`, secondary ${penalty}${a.footnote?' (footnote: herbivore)':''}`}`,['attacks','sizeTable','weaponFocus',...(a.footnote?['herbivores']:[])]));
   const dm=/^\s*\d+d\d+\s*(?:([+–−-])\s*(\d+))?(?![d\d])/.exec(String(a.damage||''));
   if(!dm||a.kind.startsWith('ranged')){out.push(skip(`${id}-${i+1}-damage`,'damage not read or ranged',['damage']));return;}
   // Damage that is ability damage only ("1d2 Wis") is not a hit point
   // damage roll; Strength is not checked on it.
   if(ABILITY_DAMAGE.test(a.damageParts?.[0]?.components[0]?.type||'')){out.push(skip(`${id}-${i+1}-damage`,'ability damage, no hit point damage roll',['damage']));return;}
   const listed=dm[1]?(dm[1]==='+'?1:-1)*Number(dm[2]):0;
   const exp=strMod<=0?strMod:primary?(total===1?Math.floor(strMod*1.5):strMod):Math.floor(strMod/2);
   out.push(result(`${id}-${i+1}-damage`,exp===listed,exp,listed,`${primary?(total===1?'sole natural weapon, 1-1/2 × Str':'primary, Str'):'secondary, 1/2 Str'} ${strMod}`,['damage']));
  });
 });

 // Space and reach by size (Table 7-1); special reach is noted in parentheses.
 // A swarm occupies 10 feet with reach 0 whatever its size (swarm subtype).
 if(!c.spaceReach||!size)out.push(skip('space-reach','Space/Reach not read',['sizeTable']));
 else if((c.subtypes||[]).includes('Swarm')){
  const sw=rules.swarm;
  out.push(result('space-reach',c.spaceReach.space===sw.space&&c.spaceReach.reach===sw.reach,`${sw.space}/${sw.reach}`,`${c.spaceReach.space}/${c.spaceReach.reach}`,'swarm',['swarm']));
 }else{
  const reaches=[size.reachTall,size.reachLong].filter(x=>x!==null);
  const ok=c.spaceReach.space===size.space&&reaches.includes(c.spaceReach.reach);
  out.push(result('space-reach',ok,`${size.space}/${reaches.join(' or ')}`,`${c.spaceReach.space}/${c.spaceReach.reach}`,c.size,['sizeTable']));
 }
 if(context.adjustments?.length)applyAdjustments(c,out,context.adjustments);
 if(mode==='conversion-hints')for(const r of out)if(r.result==='flag')r.result='hint';
 return out;
}

export function checkSummary(checks){
 const n=r=>checks.filter(c=>c.result===r).length;
 return {pass:n('pass'),flag:n('flag'),skip:n('skip'),...(n('hint')?{hint:n('hint')}:{})};
}

export function validateCreatureCheckRules(r=rules){
 const errors=[];
 if(r?.kind!=='creature-checks'||r.schemaVersion!==1)return ['Unexpected creature check schema.'];
 if(JSON.stringify(r.sizes?.map(s=>s.size))!==JSON.stringify(SIZES))errors.push('Size rows must list the nine sizes in order.');
 if(JSON.stringify([...(r.types||[]).map(t=>t.type)].sort())!==JSON.stringify([...TYPES].sort()))errors.push('Type rows must list the fifteen creature types.');
 for(const t of r.types||[]){
  if(![6,8,10,12].includes(t.hitDie))errors.push('Invalid hit die: '+t.type);
  if(!Object.hasOwn(r.baseAttack,t.baseAttack))errors.push('Invalid base attack progression: '+t.type);
  if(!t.source?.quote)errors.push('Type row without source: '+t.type);
 }
 for(const s of r.sizes||[])if(!s.source?.quote)errors.push('Size row without source: '+s.size);
 for(const [k,list] of Object.entries(r.sources||{}))if(!Array.isArray(list)||!list.length)errors.push('Empty source list: '+k);
 return errors;
}
// Every quoted passage: [id, source].
export function creatureCheckQuotes(r=rules){
 return [
  ...r.types.map(t=>['creature-type-'+t.type,t.source]),
  ...r.sizes.map(s=>['creature-size-'+s.size,s.source]),
  ...Object.entries(r.sources).flatMap(([k,list])=>list.map(s=>['creature-checks-'+k,s]))
 ];
}
// A table row quote must carry the numbers the data uses, in the printed form.
const signed=n=>n===0?'+0':n>0?'+'+n:'–'+Math.abs(n);
export function creatureTableRowErrors(r=rules){
 const errors=[];
 for(const s of r.sizes)if(!s.source.quote.startsWith(`${s.size} ${signed(s.acAttack)} ${signed(s.grapple)} ${signed(s.hide)} `))errors.push('Size row does not match its quoted table row: '+s.size);
 const babText={'full':'HD (as fighter)','three-quarters':'HD ×3/4 (as cleric)','half':'HD ×1/2 (as wizard)'};
 for(const t of r.types){
  const label=t.type[0].toUpperCase()+t.type.slice(1);
  if(!t.source.quote.startsWith(`${label} d${t.hitDie} ${babText[t.baseAttack]} `))errors.push('Type row does not match its quoted table row: '+t.type);
  const saves=(t.goodSaves||[]).map(s=>({fort:'Fort',ref:'Ref',will:'Will'})[s]).join(', ');
  if(t.goodSaves&&!t.source.quote.includes(` ${saves||'—'} `))errors.push('Type row good saves do not match the quoted row: '+t.type);
 }
 return errors;
}
// PHB Table 3-1 rows 1-20: the base save and base attack formulas must give
// the printed values (good and poor save; good, average and poor attack with
// their iterative attacks). The preflight matches each row on the extracted
// page. Above 20 Hit Dice the same formulas continue; the table stops at 20.
export function baseSaveTableRows(r=rules){
 const ord=n=>n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]||'th');
 const it='(?:/\\+\\d+)*';
 return Array.from({length:20},(_,i)=>{
  const n=i+1,good=r.baseSaves.good.base+Math.floor(n/r.baseSaves.good.divisor),poor=r.baseSaves.poor.base+Math.floor(n/r.baseSaves.poor.divisor);
  const full=Math.floor(n*r.baseAttack.full),avg=Math.floor(n*r.baseAttack['three-quarters']),half=Math.floor(n*r.baseAttack.half);
  return {level:n,pattern:new RegExp(`(?:^| )${ord(n)} \\+${good} \\+${poor} \\+${full}${it} \\+${avg}${it} \\+${half}${it}(?= |$)`)};
 });
}

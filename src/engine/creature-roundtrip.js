// Round-trip invariant for parsed stat blocks: every structured field is
// rendered back to text and compared with the line it was read from. A
// difference that is not formatting (spacing, commas, periods, hyphens,
// footnote asterisks, "(N squares)") means the parser dropped or changed
// part of a value. The build reports such a line as unparsed, which sends
// the creature to review. Suggested by the independent review of PR 35 (R5).

import {renderDamage} from './creature-statblock.js';

const signed=n=>n>=0?'+'+n:String(n);
const fraction=n=>n===0.5?'1/2':n===0.25?'1/4':n===0.125?'1/8':String(n);
const crText=v=>v>0&&v<1?'1/'+Math.round(1/v):String(v);
const feet=n=>(n===2.5?'2-1/2':String(n))+' ft.';
export const roundTripKey=s=>String(s??'').toLowerCase()
 .replace(/\(\d+ squares?\)/g,'')
 .replace(/[–−]/g,'-').replace(/[’‘]/g,"'").replace(/[×x\uf0d7](?=\d)/g,'')
 .replace(/(\d) ?feet\b/g,'$1 ft')
 .replace(/[\s,.*;-]/g,'');

function speedText(sp){
 const mode=m=>`${m.mode==='land'?'':m.mode+' '}${m.feet} ft.`+(m.maneuverability?` (${m.maneuverability})`:'')+(m.note?' '+m.note:'');
 let t=[...sp.modes.map(mode),...sp.notes].join(', ');
 if(sp.condition)t+=' '+sp.condition;
 if(sp.base)t+='; base '+sp.base.map(m=>(m.mode==='land'?'speed ':m.mode+' speed ')+mode({...m,mode:'land'})).join(', ');
 return t;
}
function attackText(options){
 // Structured damage is rendered from its parts, so the round trip covers it.
 const dmg=a=>a.damageParts?renderDamage(a.damageParts):a.damage;
 return options.map(o=>o.map(a=>a.raw??(a.kind==='swarm'?`Swarm (${dmg(a)})`:a.upTo?`up to ${a.count} ${a.weapon} (${dmg(a)})`:`${a.count>1?a.count+' ':''}${a.weapon} ${a.bonuses.map(signed).join('/')} ${a.kind}${a.damage!==null?` (${dmg(a)})`:''}`)).join(' and ')).join(' or ');
}

// Renders the parsed fields that have a printed line. Returns {label: text}.
export function renderStatistics(s){
 const out={};
 if(s.hitDice)out['Hit Dice']=s.hitDice.dice.map(d=>fraction(d.count)+'d'+d.die).join('+')+(s.hitDice.bonus?signed(s.hitDice.bonus):'')+(s.hitDice.plus!==undefined?' plus '+s.hitDice.plus:'')+` (${s.hitDice.hp} hp)`;
 if(s.initiative!==null)out.Initiative=signed(s.initiative);
 if(s.speed?.modes.length)out.Speed=speedText(s.speed);
 const ac=s.armorClass;
 if(ac)out['Armor Class']=`${ac.total}`+(ac.components.length?` (${ac.components.map(x=>signed(x.value)+' '+x.label).join(', ')})`:'')+`, touch ${ac.touch}, flat-footed ${ac.flatFooted??'—'}`+(ac.note?' '+ac.note:'');
 if(s.baseAttack!==null)out['Base Attack/Grapple']=`${signed(s.baseAttack)}/${s.grapple===null?'—':signed(s.grapple)}`+(s.grappleNote?` (${s.grappleNote})`:'');
 out.Attack=s.attack.length?attackText(s.attack):'—';
 out['Full Attack']=s.fullAttack.length?attackText(s.fullAttack):'—';
 if(s.spaceReach)out['Space/Reach']=`${feet(s.spaceReach.space)}/${feet(s.spaceReach.reach)}`+(s.spaceReach.note?` (${s.spaceReach.note})`:'');
 out['Special Attacks']=s.specialAttacks.join(', ')||'—';
 out['Special Qualities']=s.specialQualities.join(', ')||'—';
 if(!s.saves.notes)out.Saves=`Fort ${signed(s.saves.fort)}, Ref ${signed(s.saves.ref)}, Will ${signed(s.saves.will)}`;
 out.Abilities=['str','dex','con','int','wis','cha'].map(k=>k[0].toUpperCase()+k.slice(1)+' '+(s.abilities[k]??'—')).join(', ');
 if(s.skills)out.Skills=s.skills.length?s.skills.map(k=>k.raw??`${k.name} ${signed(k.bonus)}${k.note?` (${k.note})`:''}`).join(', '):'—';
 if(s.feats)out.Feats=s.feats.length?s.feats.map(f=>f.name+(f.bonus?'B':'')).join(', '):'—';
 if(s.challengeRating)out['Challenge Rating']=crText(s.challengeRating.value)+(s.challengeRating.note?' '+s.challengeRating.note:'');
 const adv=s.advancement;
 out.Advancement=[...adv.ranges.map(r=>(r.max===null?r.min+'+':r.min===r.max?r.min:r.min+'–'+r.max)+' HD ('+r.size+')'),...(adv.byClass?['by character class']:[])].join('; ')||'—';
 if(s.levelAdjustment)out['Level Adjustment']=(s.levelAdjustment.value===null?'—':signed(s.levelAdjustment.value))+(s.levelAdjustment.note?` (${s.levelAdjustment.note})`:'');
 return out;
}

// Normalization specific to a line where the printed form legitimately
// differs from the rendering: "; or" and "and" between attacks, "HD" left
// out or "or" before "by character class" in Advancement, "None".
function lineKey(label,text){
 let t=String(text??'');
 // A count of one printed as a number ("and 1 bite +8 melee") renders without it.
 if(label==='Attack'||label==='Full Attack')t=t.replace(/;\s*or\b/g,' or').replace(/;/g,' and ').replace(/,(?=\s*\d?\s*[a-z])/gi,' and ').replace(/(^|\band |\bor )1 (?=[a-z])/gi,'$1');
 if(label==='Advancement')t=t.replace(/\bNone\b/,'—').replace(/(\d)\s*\(/g,'$1 HD (').replace(/HD\s+HD/g,'HD').replace(/,?\s*or\s+by/gi,'; by').replace(/,(?=\s*\d)/g,';');
 let k=roundTripKey(t);
 if(label==='Attack'||label==='Full Attack')k=k.replace(/and/g,'');
 return k;
}

// With an armor condition the printed line repeats the condition after
// each mode and words the base speeds freely ("base land speed 30 ft.");
// the condition phrase and the words base, land and speed are dropped from
// both sides before comparing.
function speedKey(text,condition){
 return roundTripKey(String(text).split(condition).join(' ').replace(/\b(?:base|land|speed)\b/g,' '));
}

// Returns the labels whose parsed values do not render back to the text.
export function roundTripMismatches(statistics,texts){
 const rendered=renderStatistics(statistics),out=[];
 for(const [label,text] of Object.entries(rendered)){
  if(texts[label]===undefined)continue;
  const condition=label==='Speed'&&statistics.speed?.condition;
  const same=condition?speedKey(text,condition)===speedKey(texts[label],condition):lineKey(label,text)===lineKey(label,texts[label]);
  if(!same)out.push({label,text:texts[label],rendered:text});
 }
 return out;
}

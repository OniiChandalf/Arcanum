import rules from '../rules-data/combat-options.json' with {type:'json'};

// Attack options declared for a round and full-attack sequences (PHB pp. 40-41,
// 92, 95-99, 134, 140-143, 155, 160). Pure: callers pass the character facts;
// the result lists AC rows, per-weapon attack rows, damage and sequences.
export const combatOptionRules=rules;
const O=rules.options;
const BOOLEAN_KEYS=['fightingDefensively','totalDefense','charge','flurry','rapidShot'];
const ref=s=>({bookId:s.bookId,pdfPage:s.pdfPage});
const cite=k=>ref(O[k].sources[0]);
const lower=s=>String(s||'').toLowerCase();

export function normalizeCombatOptions(raw){
 const o=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const out={};
 for(const k of BOOLEAN_KEYS)if(o[k]===true)out[k]=true;
 for(const k of ['powerAttack','combatExpertise'])if(Number.isInteger(o[k])&&o[k]>0)out[k]=o[k];
 for(const k of ['offHand','twoHands'])if(typeof o[k]==='string'&&o[k])out[k]=o[k];
 return out;
}
export function combatOptionImportErrors(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['Combat options must be an object.'];
 const errors=[];
 for(const [k,v] of Object.entries(raw)){
  if(BOOLEAN_KEYS.includes(k)){if(typeof v!=='boolean')errors.push(k+' must be true or false.');}
  else if(['powerAttack','combatExpertise'].includes(k)){if(!Number.isInteger(v)||v<0||v>100)errors.push(k+' must be a whole number from 0 to 100.');}
  else if(k==='offHand'||k==='twoHands'){if(v!==null&&(typeof v!=='string'||v.length>120))errors.push(k+' must be an item instance ID.');}
  else errors.push('Unknown combat option: '+k);
 }
 return errors;
}

const isLight=w=>w.handed==='light'||rules.options.twoWeapon.lightWeapons.some(n=>lower(n)===lower(w.name));
const isProjectile=w=>w.handed==='ranged'&&/bow|crossbow|sling/.test(lower(w.name));
const isMonkWeapon=w=>O.flurry.weapons.some(n=>lower(n)===lower(w.name));

// facts: {bab, hasFeat(name), tumbleRanks, monkLevel, unarmored (no armor, no
// shield, light load), weapons: equipped weapons}
export function evaluateCombatOptions(raw,facts){
 const o=normalizeCombatOptions(raw),problems=[],acRows=[],active={};
 const bab=Math.max(0,Number(facts.bab)||0),weapons=facts.weapons||[],hasFeat=facts.hasFeat||(()=>false);
 const tumble=(Number(facts.tumbleRanks)||0)>=O.fightingDefensively.tumbleRanks;
 if(o.totalDefense){
  active.totalDefense=true;
  acRows.push({source:'Total defense (PHB 142)'+(tumble?' with 5 Tumble ranks (PHB 85)':''),sourceId:'combat:total-defense',type:'dodge',value:tumble?O.totalDefense.acWithTumble:O.totalDefense.ac,sourceRef:cite('totalDefense')});
  for(const k of ['fightingDefensively','combatExpertise','powerAttack','charge','flurry','rapidShot'])if(o[k])problems.push('Total defense allows no attacks; '+label(k)+' is ignored (PHB 142).');
  if(o.offHand)problems.push('Total defense allows no attacks; two-weapon fighting is ignored (PHB 142).');
  return {options:o,active,problems,acRows,state:{totalDefense:true}};
 }
 if(o.fightingDefensively){
  active.fightingDefensively=true;
  acRows.push({source:'Fighting defensively (PHB 140)'+(tumble?' with 5 Tumble ranks (PHB 85)':''),sourceId:'combat:fighting-defensively',type:'dodge',value:tumble?O.fightingDefensively.acWithTumble:O.fightingDefensively.ac,sourceRef:cite('fightingDefensively')});
 }
 let expertise=0;
 if(o.combatExpertise){
  if(!hasFeat(O.combatExpertise.feat))problems.push('Combat Expertise needs the feat.');
  else{expertise=Math.min(o.combatExpertise,O.combatExpertise.max,bab);if(expertise<o.combatExpertise)problems.push('Combat Expertise is limited to '+expertise+' (at most 5 and your base attack bonus).');if(expertise){active.combatExpertise=expertise;acRows.push({source:'Combat Expertise (PHB 92)',sourceId:'combat:combat-expertise',type:'dodge',value:expertise,sourceRef:cite('combatExpertise')});}}
 }
 let power=0;
 if(o.powerAttack){
  if(!hasFeat(O.powerAttack.feat))problems.push('Power Attack needs the feat.');
  else{power=Math.min(o.powerAttack,bab);if(power<o.powerAttack)problems.push('Power Attack is limited to your base attack bonus ('+bab+').');if(power)active.powerAttack=power;}
 }
 let charge=o.charge===true;
 if(charge&&facts.cannotCharge){problems.push(facts.cannotCharge+' The charge is ignored.');charge=false;}
 if(charge){active.charge=true;acRows.push({source:'Charging (PHB 155)',sourceId:'combat:charge',type:'untyped',value:O.charge.ac,sourceRef:cite('charge')});}
 // Two-weapon fighting.
 let off=null;
 if(o.offHand){
  off=weapons.find(w=>w.instanceId===o.offHand)||null;
  if(!off){problems.push('The chosen off-hand weapon is not equipped.');}
  else if(off.handed==='two-handed'||isProjectile(off)){problems.push(off.name+' cannot be used as an off-hand weapon.');off=null;}
  else if(weapons.length<2){problems.push('Two-weapon fighting needs a second equipped weapon.');off=null;}
  else if(charge){problems.push('A charge allows only one attack; two-weapon fighting is ignored (PHB 155).');off=null;}
  else if(facts.noTwoWeapon){problems.push(facts.noTwoWeapon+' The off-hand weapon is ignored.');off=null;}
  else if(facts.singleAction){problems.push(facts.singleAction+' Two-weapon fighting is ignored.');off=null;}
 }
 // A one-handed melee weapon held in two hands (PHB pp. 98, 113, 134).
 let grip=null;
 if(o.twoHands){
  const w=weapons.find(x=>x.instanceId===o.twoHands)||null;
  if(!w)problems.push('The weapon chosen for two hands is not equipped.');
  else if(w.handed!=='one-handed')problems.push(w.handed==='light'?'Using two hands to wield a light weapon gives no advantage on damage (PHB 113).':w.name+' is not a one-handed melee weapon; two hands change nothing.');
  else if(off)problems.push('An off-hand weapon is chosen, so '+w.name+' cannot be held in two hands.');
  else{grip=w.instanceId;active.twoHands={weaponId:w.instanceId,weaponName:w.name};}
 }
 const tw=O.twoWeapon,twf=hasFeat(tw.feat);
 let penalties=null;
 const offExtra=tw.extraOffHandAttacks.filter(x=>hasFeat(x.feat)).map(x=>x.adjustment);
 if(off){
  penalties=isLight(off)?(twf?tw.penalties.lightOffHandAndFeat:tw.penalties.lightOffHand):(twf?tw.penalties.feat:tw.penalties.normal);
  active.twoWeapon={offHandId:off.instanceId,offHandName:off.name,primary:penalties[0],offHand:penalties[1],extraOffHand:offExtra.length};
 }
 // Flurry of blows and Rapid Shot add attacks at the highest bonus.
 let flurry=null;
 if(o.flurry){
  const lv=Number(facts.monkLevel)||0;
  if(!lv)problems.push('Flurry of blows needs monk levels.');
  else if(!facts.unarmored)problems.push('Flurry of blows is lost while wearing armor, using a shield or carrying a medium or heavy load (PHB 40).');
  else if(charge)problems.push('A charge allows only one attack; flurry of blows is ignored (PHB 155).');
  else if(off)problems.push('Flurry of blows is a monk full attack, not two-weapon fighting; choose one (PHB 40).');
  else if(facts.singleAction)problems.push(facts.singleAction+' Flurry of blows is ignored.');
  else{const value=O.flurry.penalties.filter(p=>lv>=p.fromLevel).at(-1).value;flurry={value,extra:lv>=O.flurry.greaterAtLevel?2:1};active.flurry=flurry;}
 }
 let rapid=null;
 if(o.rapidShot){
  if(!hasFeat(O.rapidShot.feat))problems.push('Rapid Shot needs the feat.');
  else if(charge)problems.push('A charge allows only one attack; Rapid Shot is ignored (PHB 155).');
  else if(facts.singleAction)problems.push(facts.singleAction+' Rapid Shot is ignored.');
  else{rapid={value:O.rapidShot.penalty};active.rapidShot=rapid;}
 }
 const base=Array.from({length:Math.max(1,Math.min(4,Math.ceil(bab/5)))},(_,i)=>-i*5);
 // Plain data only, so derived results stay comparable and serialisable.
 return {options:o,active,problems,acRows,state:{fightingDefensively:!!o.fightingDefensively,expertise,power,charge,offHandId:off?off.instanceId:null,twoHandsId:grip,penalties,offExtra,flurry,rapid,base}};
}
function label(k){return {fightingDefensively:'fighting defensively',combatExpertise:'Combat Expertise',powerAttack:'Power Attack',charge:'charge',flurry:'flurry of blows',rapidShot:'Rapid Shot'}[k]||k;}

export function validateCombatOptionRules(r=rules){
 const errors=[];
 if(r?.kind!=='combat-options'||r.schemaVersion!==1)errors.push('Unexpected combat options schema.');
 for(const k of ['fightingDefensively','totalDefense','combatExpertise','powerAttack','twoHands','charge','twoWeapon','flurry','rapidShot'])if(!Array.isArray(r?.options?.[k]?.sources)||!r.options[k].sources.length)errors.push('Missing sources: '+k+'.');
 const p=r?.options?.twoWeapon?.penalties||{};
 for(const k of ['normal','lightOffHand','feat','lightOffHandAndFeat'])if(!Array.isArray(p[k])||p[k].length!==2)errors.push('Missing two-weapon penalties: '+k+'.');
 return errors;
}
export function combatOptionQuotes(r=rules){return Object.entries(r.options).flatMap(([k,v])=>v.sources.map(s=>[k,s]));}

// Per-weapon effects of an evaluated set of combat options.
export function combatWeaponEffects(combat,w){
 const st=combat?.state||{};
 if(st.totalDefense)return {rows:[],damage:0,sequence:null,unavailable:'Total defense: no attacks this round (PHB 142).',strengthMultiplier:null,offHand:false};
 const {expertise=0,power=0,charge=false,offHandId=null,twoHandsId=null,penalties=null,offExtra=[],flurry=null,rapid=null,base=[0]}=st,tw=O.twoWeapon;
 const rows=[],ranged=w.handed==='ranged',melee=!ranged;
 const row=(source,sourceId,value,key)=>rows.push({stat:'attacks',source,sourceId,value,type:'untyped',component:'combat',sourceRef:cite(key)});
 let sequence=null,unavailable='',damage=0,strengthMultiplier=null;
 if(st.fightingDefensively)row('Fighting defensively (PHB 140)','combat:fighting-defensively',O.fightingDefensively.attack,'fightingDefensively');
 if(expertise&&melee)row('Combat Expertise (PHB 92)','combat:combat-expertise',-expertise,'combatExpertise');
 if(power&&melee){row('Power Attack (PHB 98)','combat:power-attack',-power,'powerAttack');damage+=w.handed==='two-handed'||w.instanceId===twoHandsId?power*O.powerAttack.twoHandedMultiplier:isLight(w)&&!w.natural&&!O.powerAttack.lightWeaponExceptions.some(n=>lower(n)===lower(w.name))?0:power;}
 if(charge){if(melee){row('Charge (PHB 155)','combat:charge',O.charge.attack,'charge');sequence=[0];}else unavailable='A charge is a melee attack (PHB 154).';}
 if(twoHandsId&&w.instanceId===twoHandsId)strengthMultiplier=O.twoHands.strengthMultiplier;
 if(offHandId){
  if(w.instanceId===offHandId){row('Two-weapon fighting, off hand (PHB 160)','combat:two-weapon:off',penalties[1],'twoWeapon');sequence=[0,...offExtra];strengthMultiplier=tw.offHandStrengthMultiplier;}
  else if(w.natural){}
  else if(w.handed==='two-handed'||isProjectile(w))unavailable='Not usable while fighting with an off-hand weapon.';
  else row('Two-weapon fighting, primary hand (PHB 160)','combat:two-weapon:primary',penalties[0],'twoWeapon');
 }
 if(flurry){if(isMonkWeapon(w)){if(flurry.value)row('Flurry of blows (PHB 40)','combat:flurry',flurry.value,'flurry');sequence=[...Array(flurry.extra).fill(0),...base];}else unavailable='Only unarmed strikes and special monk weapons can be used in a flurry (PHB 40).';}
 if(rapid&&ranged){row('Rapid Shot (PHB 99)','combat:rapid-shot',rapid.value,'rapidShot');sequence=[0,...base];}
 return {rows,damage,sequence,unavailable,strengthMultiplier,offHand:!!offHandId&&w.instanceId===offHandId};
}

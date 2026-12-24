import rules from '../rules-data/natural-attacks.json' with {type:'json'};

// Natural weapons on the sheet (Rules Compendium pp. 100-101; Monster Manual
// pp. 6, 299, 304, 311; Draconomicon p. 70). Pure: callers pass the character
// facts; the result is one plan entry per natural weapon with its role, the
// secondary-attack penalty row and the Strength factor for damage.
export const naturalAttackRules=rules;
const DICE=/^\d{1,2}d\d{1,3}$|^\d{1,2}$/;
const ID=/^[A-Za-z0-9:_-]{1,80}$/;
const MAX_WEAPONS=20;
const featKey=s=>String(s||'').toLowerCase().replace(/\s*\[[^\]]*\]\s*$/,'').trim();
const cite=k=>({bookId:rules.rules[k][0].bookId,pdfPage:rules.rules[k][0].pdfPage});

export function normalizeNaturalAttacks(raw){
 const o=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const weapons=(Array.isArray(o.weapons)?o.weapons:[]).filter(w=>!weaponErrors(w).length).map(w=>({id:w.id,name:w.name.trim(),type:w.type,damage:String(w.damage).replace(/\s/g,''),count:w.count,primary:w.primary===true}));
 return {weapons,withWeapons:o.withWeapons===true};
}
function weaponErrors(w){
 const e=[];
 if(!w||typeof w!=='object'||Array.isArray(w))return ['Each natural weapon must be an object.'];
 for(const k of Object.keys(w))if(!['id','name','type','damage','count','primary'].includes(k))e.push('Unknown natural weapon field: '+k);
 if(typeof w.id!=='string'||!ID.test(w.id))e.push('Natural weapon ID is invalid.');
 if(typeof w.name!=='string'||!w.name.trim()||w.name.length>60)e.push('Natural weapon name must be 1-60 characters.');
 if(!rules.types.includes(w.type))e.push('Natural weapon type must be one of '+rules.types.join(', ')+'.');
 if(typeof w.damage!=='string'||!DICE.test(w.damage.replace(/\s/g,'')))e.push('Natural weapon damage must be dice such as 1d6 or 2d4, or a flat number.');
 if(!Number.isInteger(w.count)||w.count<1||w.count>8)e.push('Natural weapon count must be a whole number from 1 to 8.');
 if(w.primary!==undefined&&typeof w.primary!=='boolean')e.push('Primary must be true or false.');
 return e;
}
export const naturalWeaponErrors=weaponErrors;
export function naturalAttackImportErrors(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['Natural attacks must be an object.'];
 const errors=[];
 for(const k of Object.keys(raw))if(!['weapons','withWeapons'].includes(k))errors.push('Unknown natural attack field: '+k);
 if(raw.withWeapons!==undefined&&typeof raw.withWeapons!=='boolean')errors.push('withWeapons must be true or false.');
 if(raw.weapons!==undefined){
  if(!Array.isArray(raw.weapons)||raw.weapons.length>MAX_WEAPONS)errors.push('Natural weapons must be a list of at most '+MAX_WEAPONS+'.');
  else{raw.weapons.forEach(w=>errors.push(...weaponErrors(w)));if(new Set(raw.weapons.map(w=>w?.id)).size!==raw.weapons.length)errors.push('Natural weapon IDs must be unique.');}
 }
 return errors;
}

// facts: {feats: [{name, bookId?}] the character has, bookHidden(bookId),
// manufactured: true when a manufactured weapon joins this full attack}
export function evaluateNaturalAttacks(raw,facts={}){
 const n=normalizeNaturalAttacks(raw),feats=facts.feats||[],hidden=facts.bookHidden||(()=>false);
 const has=list=>feats.some(f=>list.some(name=>featKey(name)===featKey(f.name))&&!(f.bookId&&hidden(f.bookId)));
 const improved=has(rules.feats.improvedMultiattack),multiattack=has(rules.feats.multiattack);
 const total=n.weapons.reduce((s,w)=>s+w.count,0),combined=n.withWeapons&&!!facts.manufactured;
 const anyPrimary=n.weapons.some(w=>w.primary);
 const P=rules.secondaryPenalty,penalty=improved?P.improvedMultiattack:multiattack?P.multiattack:P.normal;
 const penaltySource=improved?'Improved Multiattack (Draconomicon 70)':multiattack?'Secondary natural attack, Multiattack (MM 304)':'Secondary natural attack (RC 100)';
 const penaltyRef=cite(improved?'improvedMultiattack':multiattack?'multiattack':'secondary');
 const notes=[];
 if((multiattack||improved)&&total<3)notes.push('Multiattack needs three or more natural attacks (MM 304); this sheet lists '+total+'.');
 if(improved&&!multiattack)notes.push('Improved Multiattack needs Multiattack (Draconomicon 70).');
 const plan=n.weapons.map((w,i)=>{
  const primary=!combined&&(anyPrimary?w.primary:i===0);
  const strength=primary?(total===1&&!combined?'one-and-a-half':'full'):'half';
  const rows=primary?[]:[{stat:'attacks',source:penaltySource,sourceId:'natural:secondary',value:penalty,type:'untyped',component:'natural',sourceRef:penaltyRef}];
  return {...w,role:primary?'primary':'secondary',strength,rows,sequence:Array(w.count).fill(0)};
 });
 return {weapons:plan,combined,withWeapons:n.withWeapons,multiattack,improvedMultiattack:improved,secondaryPenalty:penalty,totalAttacks:total,notes};
}

// Strength on damage: the full modifier for a primary weapon, 1-1/2 times a
// positive bonus for a sole natural attack, half a positive bonus for a
// secondary weapon; a penalty always applies in full (RC p. 100).
export function naturalStrengthDamage(str,factor){
 if(str<=0)return str;
 if(factor==='one-and-a-half')return Math.floor(str*rules.strength.soleWeaponMultiplier);
 if(factor==='half')return Math.floor(str*rules.strength.secondaryMultiplier);
 return str;
}

export function validateNaturalAttackRules(r=rules){
 const errors=[];
 if(r?.kind!=='natural-attacks'||r.schemaVersion!==1)errors.push('Unexpected natural attacks schema.');
 for(const k of ['attacks','primary','secondary','combining','grapple','light','powerAttack','critical','multiattack','improvedMultiattack'])if(!Array.isArray(r?.rules?.[k])||!r.rules[k].length)errors.push('Missing sources: '+k+'.');
 const p=r?.secondaryPenalty||{};
 if(p.normal!==-5||p.multiattack!==-2||p.improvedMultiattack!==0)errors.push('Secondary natural attack penalties disagree with RC p. 100, MM p. 304 and Draconomicon p. 70.');
 if(r?.strength?.soleWeaponMultiplier!==1.5||r?.strength?.secondaryMultiplier!==0.5)errors.push('Natural weapon Strength multipliers disagree with RC p. 100.');
 return errors;
}
export function naturalAttackQuotes(r=rules){return Object.entries(r.rules).flatMap(([k,v])=>v.map(s=>[k,s]));}

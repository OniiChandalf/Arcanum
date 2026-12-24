import React, {useState} from 'react';
import {PawPrint, Plus, X, Dices, Info} from 'lucide-react';
import {naturalAttackRules,naturalWeaponErrors} from './engine/natural-attacks.js';

const signed=n=>(n>=0?'+':'')+n;
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
const blank={name:'',type:'claw',damage:'1d4',count:1,primary:false};

// Natural weapons (Rules Compendium pp. 100-101). The player lists them from the
// race, template or monster entry; the figures come from rules.js
// naturalAttackStats, which reuses the ordinary attack calculation.
export function NaturalAttacksPanel({ch,natural,update,rollAttack,roll,newId}){
 const raw=ch.naturalAttacks||{},weapons=raw.weapons||[];
 const [draft,setDraft]=useState(null),[error,setError]=useState('');
 const save=next=>{const out={...raw,...next};if(!out.withWeapons||!out.weapons?.length)delete out.withWeapons;if(!out.weapons?.length)delete out.weapons;update({naturalAttacks:Object.keys(out).length?out:undefined});};
 const add=()=>{const w={id:newId(),name:draft.name.trim(),type:draft.type,damage:draft.damage.replace(/\s/g,''),count:Number(draft.count),primary:draft.primary};const e=naturalWeaponErrors(w);if(e.length){setError(e[0]);return;}save({weapons:[...weapons,w]});setDraft(null);setError('');};
 return <section className="panel natural-attacks" aria-label="Natural attacks">
  <div className="panel-heading"><h2><PawPrint size={18}/> Natural attacks</h2>{!draft&&<button className="button compact" onClick={()=>setDraft({...blank,primary:!weapons.length})}><Plus size={14}/> Add natural weapon</button>}</div>
  {natural.attacks.length>0&&<div className="attack-table">
   <div className="attack-head"><span>NATURAL WEAPON</span><span>ATTACK</span><span>DAMAGE</span><span>CRITICAL</span></div>
   {natural.attacks.map(({weapon:w,stats:s})=><div className="attack-row" key={w.id}>
    <div><strong>{w.name}{w.count>1?' ×'+w.count:''}</strong><small>{title(w.type)} · {w.role==='primary'?'Primary':'Secondary'}{s.unavailable?' · '+s.unavailable:''}</small>
     <span className="natural-edit"><label className="checkbox-label"><input type="checkbox" checked={w.primary} aria-label={`${w.name} is primary`} onChange={e=>save({weapons:weapons.map(x=>x.id===w.id?{...x,primary:e.target.checked}:x)})}/> Primary</label><button className="icon-button" aria-label={`Remove natural weapon ${w.name}`} onClick={()=>save({weapons:weapons.filter(x=>x.id!==w.id)})}><X size={14}/></button></span></div>
    <div className="attack-buttons">{s.iterative.map((n,i)=><button className="roll-button" key={i} disabled={!!s.unavailable} title={`Roll ${w.name} attack ${i+1}`} onClick={()=>rollAttack({natural:true,id:w.id,name:w.name},i)}>{signed(n)}</button>)}</div>
    <button className="damage-button" onClick={()=>roll(s.damage,w.name+' damage')}>{s.damage}<Dices size={12}/></button><span>×2</span>
   </div>)}
  </div>}
  {!natural.attacks.length&&!draft&&<div className="panel-placeholder"><PawPrint size={20}/><p>No natural weapons.<small>Add a bite, claws or another natural weapon from your race, template or form.</small></p></div>}
  {draft&&<div className="natural-form">
   <label><span>Name</span><input aria-label="Natural weapon name" value={draft.name} maxLength={60} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
   <label><span>Type</span><select aria-label="Natural weapon type" value={draft.type} onChange={e=>setDraft({...draft,type:e.target.value,name:draft.name||''})}>{naturalAttackRules.types.map(t=><option key={t} value={t}>{title(t)}</option>)}</select></label>
   <label><span>Damage</span><input aria-label="Natural weapon damage" value={draft.damage} maxLength={8} onChange={e=>setDraft({...draft,damage:e.target.value})}/></label>
   <label><span>Count</span><input aria-label="Natural weapon count" type="number" min="1" max="8" value={draft.count} onChange={e=>setDraft({...draft,count:e.target.value})}/></label>
   <label className="checkbox-label"><input type="checkbox" checked={draft.primary} onChange={e=>setDraft({...draft,primary:e.target.checked})}/> Primary</label>
   <button className="button compact" onClick={add}>Add</button><button className="button compact" onClick={()=>{setDraft(null);setError('');}}>Cancel</button>
   {error&&<p className="form-error" role="alert">{error}</p>}
  </div>}
  {weapons.length>0&&<label className="checkbox-label"><input type="checkbox" checked={raw.withWeapons===true} onChange={e=>save({withWeapons:e.target.checked})}/> Full attack with a manufactured weapon too <small className="muted">all natural attacks become secondary (RC 100)</small></label>}
  {natural.notes.map(n=><p className="muted natural-note" key={n}><Info size={13}/> {n}</p>)}
  {weapons.length>0&&<div className="panel-foot"><span><Info size={13}/> One attack per natural weapon, no iterative attacks. Secondary attacks {signed(natural.secondaryPenalty)}{natural.improvedMultiattack?' (Improved Multiattack)':natural.multiattack?' (Multiattack)':''} and half the Strength bonus.</span></div>}
 </section>;
}

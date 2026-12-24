import React from 'react';
import {Swords, AlertCircle, RotateCcw} from 'lucide-react';

const signed=n=>(n>=0?'+':'')+n;

// Attack options for the round (PHB pp. 40, 92, 98-99, 140-143, 155, 160).
// Values are saved on the character; the derived figures come from the engine.
export function CombatOptionsPanel({ch,d,update,hasFeat}){
 const o=ch.combatOptions||{},c=d.combat,bab=d.bab,weapons=ch.inventory.filter(i=>i.kind==='weapon'&&i.equipped);
 const set=changes=>{const next={...o,...changes};for(const k of Object.keys(next))if(next[k]===undefined||next[k]===false||next[k]===0||next[k]==='')delete next[k];update({combatOptions:Object.keys(next).length?next:undefined});};
 const toggle=(key,label,note)=><label className="checkbox-label" key={key}><input type="checkbox" checked={o[key]===true} onChange={e=>set({[key]:e.target.checked})}/> {label}{note&&<small className="muted"> {note}</small>}</label>;
 const number=(key,label,max)=><label className="combat-number" key={key}><span>{label}</span><input aria-label={label} type="number" min="0" max={max} value={o[key]||0} onChange={e=>set({[key]:Math.max(0,Math.min(max,Math.floor(Number(e.target.value)||0)))})}/><small>max {max}</small></label>;
 const offHandChoices=weapons.filter(w=>w.handed!=='two-handed'&&!(w.handed==='ranged'&&/bow|crossbow|sling/i.test(w.name)));
 const gripChoices=weapons.filter(w=>w.handed==='one-handed');
 const any=Object.keys(o).length>0,tw=c.active.twoWeapon;
 return <section className="panel combat-options" aria-label="Combat options">
  <div className="panel-heading"><h2><Swords size={18}/> Combat options</h2>{any&&<button className="button compact" onClick={()=>update({combatOptions:undefined})}><RotateCcw size={13}/> Clear all</button>}</div>
  <div className="combat-options-body">
   <div className="combat-options-grid">
    {toggle('fightingDefensively','Fighting defensively','−4 attacks, +2 dodge AC')}
    {toggle('totalDefense','Total defense','no attacks, +4 dodge AC')}
    {toggle('charge','Charge','+2 on one melee attack, −2 AC')}
    {(d.cls.monk||0)>0&&toggle('flurry','Flurry of blows','extra attack, monk weapons only')}
    {hasFeat('Rapid Shot')&&toggle('rapidShot','Rapid Shot','extra ranged attack, −2 each')}
    {hasFeat('Power Attack')&&number('powerAttack','Power Attack',bab)}
    {hasFeat('Combat Expertise')&&number('combatExpertise','Combat Expertise',Math.min(5,bab))}
    {weapons.length>1&&<label className="combat-number"><span>Off-hand weapon</span><select aria-label="Off-hand weapon" value={o.offHand||''} onChange={e=>set({offHand:e.target.value})}><option value="">None</option>{offHandChoices.map(w=><option key={w.instanceId} value={w.instanceId}>{w.name}</option>)}</select></label>}
    {gripChoices.length>0&&<label className="combat-number"><span>Two hands</span><select aria-label="Weapon held in two hands" value={o.twoHands||''} onChange={e=>set({twoHands:e.target.value})}><option value="">None</option>{gripChoices.map(w=><option key={w.instanceId} value={w.instanceId}>{w.name}</option>)}</select></label>}
   </div>
   {(c.acRows.length>0||tw||c.active.twoHands||c.active.flurry||c.active.rapidShot||c.active.powerAttack)&&<ul className="combat-options-summary">
    {c.acRows.map(r=><li key={r.sourceId}>AC {signed(r.value)} ({r.type}) · {r.source}</li>)}
    {tw&&<li>Two-weapon fighting: primary hand {tw.primary}, off hand ({tw.offHandName}) {tw.offHand}{tw.extraOffHand?`, ${tw.extraOffHand+1} off-hand attacks`:''}; off hand adds ½ Strength bonus to damage (PHB 134, 160)</li>}
    {c.active.twoHands&&<li>{c.active.twoHands.weaponName} in two hands: 1½ × Strength bonus on damage, Power Attack damage doubled (PHB 98, 113, 134)</li>}
    {c.active.flurry&&<li>Flurry of blows: {c.active.flurry.extra} extra attack{c.active.flurry.extra>1?'s':''}{c.active.flurry.value?`, ${c.active.flurry.value} on each attack`:''} (PHB 40–41)</li>}
    {c.active.rapidShot&&<li>Rapid Shot: one extra ranged attack, −2 on each ranged attack (PHB 99)</li>}
    {c.active.powerAttack&&<li>Power Attack {c.active.powerAttack}: −{c.active.powerAttack} melee attacks, damage +{c.active.powerAttack} (×2 with two hands, none with light weapons) (PHB 98)</li>}
   </ul>}
   {c.problems.map(p=><div className="notice warning slim" key={p}><AlertCircle size={15}/><span>{p}</span></div>)}
   <p className="muted small-text">Options stay on until you turn them off. Choose them at the start of your turn; the Attacks list and AC update at once.</p>
  </div>
 </section>;
}

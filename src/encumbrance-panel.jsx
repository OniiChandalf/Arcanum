import React from 'react';
import {Backpack, AlertCircle, Info} from 'lucide-react';

const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
const lb=n=>(Math.round(n*100)/100).toLocaleString('en-US')+' lb.';
const signed=n=>(n>=0?'+':'')+n;
const LOAD_LABEL={light:'Light load',medium:'Medium load',heavy:'Heavy load',overloaded:'Overloaded','beyond-lift':'Cannot lift'};
const LOAD_BADGE={light:'teal',medium:'gold',heavy:'gold',overloaded:'',['beyond-lift']:''};
const SIZE_FACTOR={0.125:'×1/8',0.25:'×1/4',0.5:'×1/2',0.75:'×3/4',1.5:'×1-1/2',2:'×2',3:'×3',4:'×4',6:'×6',8:'×8',12:'×12',16:'×16',24:'×24'};

// Carrying capacity and load (PHB pp. 161-162). Shows the actual derived
// figures from the rules engine; settings are stored on the character.
export function EncumbrancePanel({ch,d,update}){
 const e=d.encumbrance,cap=e.capacity,settings=ch.encumbrance||{};
 const set=changes=>{const next={...settings,...changes};for(const k of Object.keys(next))if(next[k]===undefined)delete next[k];update({encumbrance:Object.keys(next).length?next:undefined});};
 const armorAcp=d.acp,loadAcp=e.applied==='light'?0:e.checkPenalty;
 const dexText=Number.isFinite(e.dexCap)?signed(e.dexCap)+(e.loadLimitsDex?' (load)':' (armor/shield)'):'No limit';
 const speedText=e.speedExempt&&e.slowedBy.length?'not reduced ('+d.race.name+')':e.speedReduced?'reduced by '+e.slowedBy.join(' and ')+' from '+e.speedBase+' ft.':'not reduced';
 return <section className="panel encumbrance-panel" aria-label="Carrying capacity">
  <div className="panel-heading"><h2><Backpack size={18}/> Carrying capacity</h2><span className={`badge ${LOAD_BADGE[e.load]||''}`} data-load={e.load}>{LOAD_LABEL[e.load]}</span></div>
  <div className="encumbrance-body">
   <div className="encumbrance-figures">
    <div><span>Carried</span><strong>{lb(e.weight)}</strong><small>{e.countCoins?'Items '+lb(e.itemWeight)+' + coins '+lb(e.coinWeight):'Items only; coins not counted'}{e.storedItems?' · '+e.storedItems+' stored item'+(e.storedItems>1?'s':'')+' ('+lb(e.storedWeight)+') not carried':''}</small></div>
    <div><span>Light</span><strong>up to {lb(cap.light)}</strong></div>
    <div><span>Medium</span><strong>up to {lb(cap.medium)}</strong></div>
    <div><span>Heavy (max. load)</span><strong>up to {lb(cap.heavy)}</strong></div>
   </div>
   <p className="muted small-text">Strength {cap.strength}{cap.factor>1?' (as '+cap.baseStrength+' ×'+cap.factor+', Tremendous Strength)':''}{cap.multiplier!==1?' · '+d.race.size+' '+(SIZE_FACTOR[cap.multiplier]||'×'+cap.multiplier):''} · Lift overhead {lb(cap.heavy)}, off the ground {lb(cap.heavy*2)}, push or drag {lb(cap.heavy*5)} · PHB pp. 161–162</p>
   {e.mode==='track'&&e.load!=='light'&&<div className="notice warning slim"><Info size={15}/><span>Track only: this {LOAD_LABEL[e.load].toLowerCase()} is shown but does not change speed, AC or skills. Choose Apply to use the PHB rule for this character.</span></div>}
   <ul className="encumbrance-effects">
    <li><span>Maximum Dex bonus to AC</span><strong>{e.deniedDex?'Dexterity bonus lost':dexText}</strong></li>
    <li><span>Check penalty</span><strong>{e.applied==='light'?String(armorAcp):Math.min(armorAcp,loadAcp)+' (worse of armor '+armorAcp+' and load '+loadAcp+')'}</strong></li>
    <li><span>Speed</span><strong>{d.speed} ft. · {e.overloadedSpeed!==null?'5 ft. per round as a full-round action':speedText}</strong></li>
    <li><span>Run</span><strong>{e.run?'×'+e.run+' ('+e.runSpeed+' ft.)':'Cannot run'}</strong></li>
   </ul>
   {[...e.reviews,...(e.speedReview?[e.speedReview]:[])].map(r=><div className="notice warning slim" key={r}><AlertCircle size={15}/><span>{r}</span></div>)}
   <div className="encumbrance-settings">
    <label><span>Encumbrance by weight</span><select aria-label="Encumbrance by weight" value={e.mode} onChange={ev=>set({mode:ev.target.value==='track'?undefined:ev.target.value})}><option value="track">Track only (table default)</option><option value="apply">Apply (PHB p. 161)</option></select></label>
    <label className="checkbox-label"><input type="checkbox" checked={e.countCoins} onChange={ev=>set({countCoins:ev.target.checked||undefined})}/> Coins are carried (50 coins = 1 lb.)</label>
   </div>
  </div>
 </section>;
}
export const loadLabel=load=>LOAD_LABEL[load]||title(String(load));

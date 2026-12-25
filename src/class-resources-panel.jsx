import React from 'react';
import {RotateCcw} from 'lucide-react';

// Uses per day or week derived from class levels, abilities and feats.
// Spent uses are saved in ch.resourceUses; a full rest restores daily ones.
export function ClassResourceList({ch,d,update}){
 if(!d.resources.length)return null;
 const used=ch.resourceUses||{};
 const set=(id,value)=>{const next={...used};if(value>0)next[id]=value;else delete next[id];update({resourceUses:Object.keys(next).length?next:undefined});};
 return <div className="trackers class-resources" aria-label="Class feature uses">{d.resources.map(r=>{
  const spent=Math.min(used[r.id]||0,r.max),left=r.max-spent,unit=r.unit==='uses'?'':' '+r.unit;
  return <div key={r.id}>
   <strong title={r.summary}>{r.name}<small>{r.detail} · {r.source}</small></strong>
   {r.unit==='uses'&&r.max<=30?<div className="slot-dots">{Array.from({length:r.max},(_,i)=><button key={i} className={i<spent?'spent':''} title={`${r.name} use ${i+1}`} onClick={()=>set(r.id,i<spent?i:i+1)}/>)}</div>
   :<div className="resource-points"><button className="button compact" aria-label={`Spend 1 ${r.name}`} disabled={!left} onClick={()=>set(r.id,spent+1)}>−1</button><input type="number" min="0" max={r.max} aria-label={`${r.name} spent`} value={spent} onChange={e=>set(r.id,Math.max(0,Math.min(r.max,Math.floor(Number(e.target.value)||0))))}/><small>spent</small><button className="button compact" aria-label={`Restore 1 ${r.name}`} disabled={!spent} onClick={()=>set(r.id,spent-1)}>+1</button></div>}
   <span>{left}/{r.max}{unit} per {r.period}</span>
   {r.period==='week'&&spent>0&&<button className="icon-button" aria-label={`Reset ${r.name} for a new week`} title="New week" onClick={()=>set(r.id,0)}><RotateCcw size={13}/></button>}
  </div>;})}</div>;
}

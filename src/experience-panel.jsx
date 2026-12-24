// Experience points on the character sheet: the XP strip under the heading
// and the dialog to start tracking, award, spend and correct XP. All
// calculations come from src/engine/experience.js through R.experienceReport.
import React,{useState} from 'react';
import {Star,AlertCircle,ArrowUp,History} from 'lucide-react';
import * as R from './rules.js';
import {xpForLevel,planAward,planSpend,planAdjust,startTracking,appendEntry} from './engine/experience.js';

const xp=n=>Number(n).toLocaleString('en-US');
const signedXp=n=>(n>0?'+':n<0?'−':'')+xp(Math.abs(n));
const KIND_LABEL={start:'Tracking started',award:'Award',spend:'XP spent',adjust:'DM correction'};
const REASON={
 'favored-class-unknown':'The favored class of this race is not recorded yet.',
 'prestige-class-treatment':'No ruling is recorded on whether a prestige class counts for this penalty.',
 'custom-class-treatment':'Whether a custom class counts for this penalty is up to the DM.',
 'unknown-class-treatment':'A class of this character could not be identified.',
};

export function ExperienceStrip({report,onManage}){
 if(!report.tracked)return <section className="xp-strip untracked" aria-label="Experience points"><Star size={15}/><span>Experience points are not tracked for this character.</span><button className="text-link" onClick={onManage}>Track XP</button></section>;
 return <section className={`xp-strip ${report.ready?'ready':''}`} aria-label="Experience points">
  <div className="xp-figures"><span className="xp-label"><Star size={14}/> EXPERIENCE</span><strong>{xp(report.total)} XP</strong><small>{report.ready?`Enough for ECL ${report.ecl+1} (${xp(report.next)} XP)`:`${xp(report.toNext)} XP to ECL ${report.ecl+1} at ${xp(report.next)}`}</small></div>
  <div className="xp-track" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(report.progress*100)}><span style={{width:report.progress*100+'%'}}/></div>
  {report.ready&&<span className="badge gold xp-ready"><ArrowUp size={11}/> Level up ready</span>}
  <button className="text-link" onClick={onManage}>Manage XP</button>
  {report.issues.map(i=><p className="xp-issue" key={i.code}><AlertCircle size={13}/> {i.message}</p>)}
 </section>;
}

function PenaltyExplanation({penalty,custom}){
 const name=id=>R.getClass(id,custom).name;
 const prestige=penalty.excludedPrestige?.length?` Prestige classes do not count at this table (${penalty.excludedPrestige.map(name).join(', ')}; DM ruling, XP-001).`:'';
 if(penalty.review)return <div className="notice warning" role="note"><AlertCircle size={15}/><span>The multiclass XP penalty needs a DM ruling (PHB p. 60): {penalty.reasons.map(r=>REASON[r]||r).join(' ')} Possible penalties: {penalty.options.map(p=>p+'%').join(' or ')}.{prestige}</span></div>;
 if(!penalty.percent)return <p className="muted small-text">No multiclass XP penalty (PHB p. 60){penalty.excludedFavored?`; favored class ${name(penalty.excludedFavored)} does not count`:''}.{prestige}</p>;
 return <p className="small-text">Multiclass XP penalty −{penalty.percent}% (PHB p. 60): {penalty.lagging.map(name).join(', ')} {penalty.lagging.length===1?'is':'are'} more than one level below the highest counted class{penalty.excludedFavored?`; favored class ${name(penalty.excludedFavored)} does not count`:''}.{prestige}</p>;
}

function entryDetail(e){
 const a=e.award;
 if(e.kind!=='award'||!a)return '';
 const parts=[`${xp(a.base)} XP`];
 if(a.penaltyPercent)parts.push(`−${a.penaltyPercent}% multiclass penalty${a.penaltyBasis==='dm-ruling'?' (DM ruling)':''} = ${xp(a.afterPenalty)}`);
 else if(a.penaltyBasis==='dm-ruling')parts.push('no multiclass penalty (DM ruling)');
 if(a.capped)parts.push(`one level at a time: ${xp(a.lost)} XP not kept`);
 return parts.join(' · ');
}

export function ExperienceManager({ch,custom,report,Modal,Button,Field,onClose,onSave}){
 const [mode,setMode]=useState('award'),[amount,setAmount]=useState(''),[note,setNote]=useState(''),[ruling,setRuling]=useState(''),[start,setStart]=useState(()=>String(xpForLevel(report.ecl)));
 const now=Date.now();
 if(!report.tracked){
  const n=Number(start),valid=start.trim()!==''&&Number.isInteger(n)&&n>=0;
  return <Modal title="Track experience points" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!valid} onClick={()=>onSave({experience:startTracking(n,{id:R.uid(),at:now,note,ecl:report.ecl})},`XP tracking started at ${xp(n)} XP.`)}>Start tracking</Button></>}>
   <p>Arcanum keeps an XP history for this character and shows when the next level is reached. Characters who level by milestones can stay untracked.</p>
   <Field label="Current XP total" hint={`${xp(xpForLevel(report.ecl))} XP is the minimum for ECL ${report.ecl} (PHB Table 3–2${report.ecl>20?', DMG Table 6–19':''}${report.ecl!==ch.levels.length?'; ECL includes the level adjustment, DMG p. 172':''}).`}><input type="number" min="0" step="1" aria-label="Current XP total" value={start} onChange={e=>setStart(e.target.value)}/></Field>
   <Field label="Note (optional)"><input aria-label="XP note" maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></Field>
  </Modal>;
 }
 const exp=ch.experience,penalty=report.penalty;
 const penaltyPercent=penalty.review?(ruling===''?null:Number(ruling)):penalty.percent;
 const plan=mode==='award'?(penaltyPercent===null?{valid:false,reason:'Choose the DM ruling on the multiclass penalty.'}:amount===''?{valid:false}:planAward(exp,report.ecl,amount,penaltyPercent)):mode==='spend'?(amount===''?{valid:false}:planSpend(exp,report.ecl,amount)):(amount===''?{valid:false}:planAdjust(exp,amount));
 function apply(){
  if(!plan.valid)return;
  const base={id:R.uid(),at:Date.now(),note:note.trim(),ecl:report.ecl};
  const entry=mode==='award'?{...base,kind:'award',amount:plan.applied,award:{base:plan.base,penaltyPercent:plan.penaltyPercent,penaltyBasis:penalty.review?'dm-ruling':'rule',afterPenalty:plan.afterPenalty,capped:plan.capped,lost:plan.lost}}:mode==='spend'?{...base,kind:'spend',amount:plan.applied}:{...base,kind:'adjust',amount:plan.applied};
  onSave({experience:appendEntry(exp,entry)},mode==='award'?`Awarded ${xp(plan.applied)} XP.`:mode==='spend'?`Spent ${xp(-plan.applied)} XP.`:`XP total corrected to ${xp(plan.after)}.`);
 }
 return <Modal title="Experience points" wide onClose={onClose} footer={<><Button onClick={onClose}>Close</Button><Button variant="primary" disabled={!plan.valid} onClick={apply}>{mode==='award'?'Award XP':mode==='spend'?'Spend XP':'Save correction'}</Button></>}>
  <div className="xp-modal-total"><Star size={24}/><strong>{xp(report.total)}<span> XP</span></strong><small>ECL {report.ecl} · next level at {xp(report.next)} XP{report.ready?' · level up ready':''}</small></div>
  <div className="segmented xp-modes" role="group" aria-label="XP action">{[['award','Award'],['spend','Spend'],['adjust','DM correction']].map(([id,label])=><button key={id} className={mode===id?'active':''} aria-pressed={mode===id} onClick={()=>{setMode(id);setAmount('');setRuling('');}}>{label}</button>)}</div>
  {mode==='award'&&<><Field label="XP awarded by the DM" hint="Enter the award before any multiclass penalty."><input type="number" min="0" step="1" aria-label="XP awarded" value={amount} onChange={e=>setAmount(e.target.value)}/></Field><PenaltyExplanation penalty={penalty} custom={custom}/>{penalty.review&&<Field label="DM ruling on the multiclass penalty"><select aria-label="DM ruling on the multiclass penalty" value={ruling} onChange={e=>setRuling(e.target.value)}><option value="">Choose…</option>{penalty.options.map(p=><option key={p} value={p}>{p?`−${p}%`:'No penalty'}</option>)}</select></Field>}</>}
  {mode==='spend'&&<Field label="XP to spend" hint={`Spell XP components and item creation. Up to ${xp(Math.max(0,report.total-report.current))} XP can be spent without losing a level (PHB pp. 88, 140).`}><input type="number" min="1" step="1" aria-label="XP to spend" value={amount} onChange={e=>setAmount(e.target.value)}/></Field>}
  {mode==='adjust'&&<Field label="Corrected XP total" hint="For level loss, story awards or mistakes. A DM correction is not checked against any rule."><input type="number" min="0" step="1" aria-label="Corrected XP total" value={amount} onChange={e=>setAmount(e.target.value)}/></Field>}
  <Field label="Note (optional)"><input aria-label="XP note" maxLength={500} placeholder={mode==='award'?'Adventure or encounter':mode==='spend'?'Spell or item':'Reason'} value={note} onChange={e=>setNote(e.target.value)}/></Field>
  {plan.valid&&<p className="xp-preview" aria-live="polite">{mode==='award'?<>New total <strong>{xp(plan.after)} XP</strong> ({signedXp(plan.applied)}).{plan.penaltyPercent>0&&` ${xp(plan.base)} XP −${plan.penaltyPercent}% = ${xp(plan.afterPenalty)} XP.`}{plan.capped&&` A single award raises a character only one level: the total stops at ${xp(plan.cap)} XP and ${xp(plan.lost)} XP are not kept (PHB p. 58).`}</>:<>New total <strong>{xp(plan.after)} XP</strong> ({signedXp(plan.applied)}).</>}</p>}
  {!plan.valid&&plan.reason&&<p className="negative small-text" role="alert">{plan.reason}</p>}
  <h4><History size={14}/> History</h4>
  <ol className="xp-history" reversed>{[...exp.entries].reverse().map((e,i)=><li key={e.id||i}><span>{e.at?new Date(e.at).toLocaleDateString():''}</span><strong>{KIND_LABEL[e.kind]}</strong><em className={e.amount<0?'negative':''}>{e.kind==='start'?xp(e.amount)+' XP':signedXp(e.amount)}</em>{(entryDetail(e)||e.note)&&<small>{[entryDetail(e),e.note].filter(Boolean).join(' · ')}</small>}</li>)}</ol>
 </Modal>;
}

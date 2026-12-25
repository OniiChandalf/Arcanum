import React,{useState} from 'react';
import {domainCasterLevelBonus} from './engine/domain-caster-level.js';
import {Sparkles,X} from 'lucide-react';
import {evaluateMetamagic,metamagicFeatNames,metamagicLabel,metamagicRules} from './engine/metamagic.js';
import {evaluateSpellSaveDc,spellDcExplanation,spellAllowsNoSave} from './engine/spell-dc.js';
import {ABILITY_NAMES} from './rules.js';
import {spellDuration,extendedDuration} from './engine/spell-durations.js';

function durationText(entry,baseCasterLevel,extended,domains){
 const line=entry?.meta?.Duration;if(!line)return null;
 const casterLevel=baseCasterLevel+domainCasterLevelBonus({domains,schoolLine:entry?.meta?.School}).bonus;
 if(extended){const x=extendedDuration(line,casterLevel);return {text:x.text,note:x.note};}
 const r=spellDuration(line,casterLevel);return r.computed?{text:r.text,note:''}:null;
}

function dcText(ch,d,caster,entry,level){
 if(spellAllowsNoSave(entry?.meta?.['Saving Throw']))return {text:'No save',title:''};
 const ab=caster.dcAbility||caster.ability,r=evaluateSpellSaveDc({spellLevel:level,abilityMod:d.mods[ab],abilityName:ABILITY_NAMES[ab],school:entry?.meta?.School||'',feats:ch.feats,raceId:ch.raceId});
 return {text:'DC '+r.dc,title:spellDcExplanation(r)};
}

// Choose metamagic feats for one known spell, then prepare it (prepared
// casters) or cast it at once (spontaneous casters). Modal and Button come
// from the app so the dialog looks like every other dialog.
export function MetamagicDialog({ch,d,cls,caster,casterLevel=0,slots,spell,entry,ui:{Modal,Button},onClose,onPrepare,onCast}){
 const owned=metamagicFeatNames(ch.feats),[chosen,setChosen]=useState([]),[heightenTo,setHeightenTo]=useState(Math.min(9,spell.level+1));
 const spontaneous=caster.mode!=='prepared',name=entry?.name||'Spell';
 const r=evaluateMetamagic({spellLevel:spell.level,classId:cls,mode:spontaneous?'spontaneous':'prepared',feats:chosen,heightenTo,knownFeats:owned,castingTime:entry?.meta?.['Casting Time']||'',slots});
 const dc=dcText(ch,d,caster,entry,r.effectiveLevel),toggle=n=>setChosen(c=>c.includes(n)?c.filter(x=>x!==n):[...c,n]);
 const ready=r.feats.length>0&&!r.problems.length;
 return <Modal title={'Metamagic: '+name} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={()=>spontaneous?onCast(r):onPrepare(r)}>{spontaneous?'Cast with metamagic':'Prepare with metamagic'}</Button></>}>
  <div className="metamagic-dialog">
   <p className="muted small-text">{name} is a level {spell.level} spell. Each feat moves it to a higher spell slot (RC p. 129); the spell keeps its level except with Heighten Spell (RC p. 136).</p>
   <div className="metamagic-feats" role="group" aria-label="Metamagic feats">{owned.map(n=>{const f=metamagicRules.feats.find(x=>x.name===n);return <label key={n} className="checkbox-label"><input type="checkbox" checked={chosen.includes(n)} onChange={()=>toggle(n)}/> {n} <small>{f.adjustment==='heighten'?'any higher level':'+'+f.adjustment+' level'+(f.adjustment>1?'s':'')}</small>
    {n==='Heighten Spell'&&chosen.includes(n)&&<select aria-label="Heighten to level" value={heightenTo} onChange={e=>setHeightenTo(Number(e.target.value))}>{Array.from({length:9-spell.level},(_,i)=>spell.level+1+i).map(l=><option key={l} value={l}>Level {l}</option>)}</select>}</label>;})}</div>
   <div className="metamagic-result" aria-live="polite"><strong>{r.feats.length?'Uses a level '+r.slotLevel+' slot':'Choose at least one feat'}</strong><span title={dc.title}>{dc.text}</span><span>Casting time {r.castingTime||'as the spell'}</span>{(()=>{const dur=durationText(entry,casterLevel,r.feats.includes('Extend Spell'),ch.clericDomains);return dur?<span>Duration {dur.text}</span>:null;})()}</div>{r.feats.includes('Extend Spell')&&durationText(entry,casterLevel,true,ch.clericDomains)?.note&&<p className="muted small-text">{durationText(entry,casterLevel,true,ch.clericDomains).note}</p>}
   {r.timeNote&&<p className="muted small-text">{r.timeNote}</p>}
   {r.problems.length>0&&<ul className="metamagic-problems">{r.problems.map(p=><li key={p}>{p}</li>)}</ul>}{r.reviews?.length>0&&<ul className="metamagic-reviews muted small-text">{r.reviews.map(p=><li key={p}>{p}</li>)}</ul>}
  </div>
 </Modal>;
}

// Spells prepared with metamagic for the active class, each in its own slot.
export function MetamagicPreparedList({ch,d,cls,caster,casterLevel=0,entries,list,onCast,onRemove,openEntry}){
 const mine=list.filter(v=>v.classId===cls);
 if(!mine.length)return null;
 return <div className="metamagic-prepared" aria-label="Metamagic preparations"><h4>Prepared with metamagic</h4>{mine.sort((a,b)=>a.slotLevel-b.slotLevel).map(v=>{const e=entries.find(x=>x.id===v.spellId),name=e?.name||'Custom or missing spell',dc=dcText(ch,d,caster,e,v.heightenTo||v.spellLevel);
  return <div className={`spell-row known${v.spent?' spent':''}`} key={v.id}><span className="spell-level">{v.slotLevel}</span><div><button className="rule-name" onClick={()=>openEntry(v.spellId)}>{name}</button><small>{metamagicLabel(v.feats,v.heightenTo)} · level {v.heightenTo||v.spellLevel} spell in a level {v.slotLevel} slot · <span title={dc.title}>{dc.text}</span>{(()=>{const dur=durationText(e,casterLevel,v.feats.includes('Extend Spell'),ch.clericDomains);return dur?' · '+dur.text:null;})()}</small></div>
   <button className="button primary-outline compact" aria-label={'Cast metamagic '+name} disabled={v.spent} onClick={()=>onCast(v)}>{v.spent?'Used':<>Cast <Sparkles size={12}/></>}</button>
   <button className="icon-button" aria-label={'Remove metamagic '+name} title={v.spent?'Refresh spells first':'Remove'} disabled={v.spent} onClick={()=>onRemove(v)}><X size={14}/></button></div>;})}</div>;
}

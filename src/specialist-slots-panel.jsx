import React from 'react';
import {domainCasterLevelBonus} from './engine/domain-caster-level.js';
import {Sparkles} from 'lucide-react';
import {evaluateSpecialistSlots,prepareSpecialistSlot,spendSpecialistSlot} from './engine/specialist-slots.js';
import {evaluateSpellSaveDc,spellDcExplanation,spellAllowsNoSave} from './engine/spell-dc.js';
import {spellDuration} from './engine/spell-durations.js';
import {ABILITY_NAMES} from './rules.js';
import {spellProhibitedSchools} from './engine/prohibited-schools.js';

// The specialist wizard's extra slot of the specialty school at each spell
// level (PHB p. 57). The chosen spells are saved in ch.specialistSlots.
export function SpecialistSlotPanel({ch,d,cls,slots,caster,casterLevel=0,entries,update,notify,openEntry,blocked}){
 const known=ch.spells.filter(s=>s.classId===cls).map(s=>{const e=entries.find(x=>x.id===s.id);return {spellId:s.id,level:s.level,school:e?.meta?.School||'',name:e?.name||s.id};}).filter(k=>!spellProhibitedSchools(k.school,ch.prohibitedSchools).length);
 const rows=evaluateSpecialistSlots({school:ch.school,slots,known,raw:ch.specialistSlots});
 if(!rows.length)return null;
 const dcAb=caster.dcAbility||caster.ability;
 const choose=(level,value)=>{const row=rows.find(r=>r.level===level),option=row.options.find(o=>o.spellId===value)||null;update({specialistSlots:prepareSpecialistSlot(ch.specialistSlots,level,option)});};
 const cast=row=>{const why=blocked();if(why){notify(why);return;}const next=spendSpecialistSlot(ch.specialistSlots,row.level);if(!next){notify('This specialist slot is already used. Refresh spells after resting.');return;}update({specialistSlots:next});notify(row.chosen.name+' cast from the level '+row.level+' specialist slot.');};
 return <section className="panel domain-slots specialist-slots" aria-label="Specialist slots"><div className="panel-heading"><h2><Sparkles size={18}/> {ch.school} specialist slots</h2></div>
  {rows.map(row=>{const c=row.chosen,e=c&&entries.find(x=>x.id===c.spellId),dc=c&&evaluateSpellSaveDc({spellLevel:c.level,abilityMod:d.mods[dcAb],abilityName:ABILITY_NAMES[dcAb],school:e?.meta?.School||'',feats:ch.feats,raceId:ch.raceId}),dur=c&&spellDuration(e?.meta?.Duration,casterLevel+domainCasterLevelBonus({domains:ch.clericDomains,schoolLine:e?.meta?.School}).bonus);
   return <div className={`spell-row known domain-slot${row.spent?' spent':''}`} key={row.level}><span className="spell-level">{row.level}</span><div>
    <select aria-label={'Specialist spell, level '+row.level} value={c?c.spellId:''} onChange={ev=>choose(row.level,ev.target.value)}><option value="">{row.options.length?'Choose a known '+ch.school.toLowerCase()+' spell':'No known '+ch.school.toLowerCase()+' spell of this level or lower'}</option>{row.options.map(o=><option key={o.spellId} value={o.spellId}>{o.name}{o.level<row.level?' (level '+o.level+')':''}</option>)}</select>
    {c&&<small>{e&&<button className="rule-name" onClick={()=>openEntry(c.spellId)}>{e.name}</button>}{e?.meta?.School?' · '+e.meta.School:''}{dc&&(e&&spellAllowsNoSave(e.meta?.['Saving Throw'])?' · No save':<> · <span className="spell-dc" title={spellDcExplanation(dc)}>DC {dc.dc}</span></>)}{dur?.computed?' · '+dur.text:''}</small>}
    {row.problem&&<small className="domain-slot-problem">{row.problem}</small>}</div>
    <button className="button primary-outline compact" aria-label={'Cast specialist spell, level '+row.level} disabled={!c||row.spent} onClick={()=>cast(row)}>{row.spent?'Used':<>Cast <Sparkles size={12}/></>}</button></div>;})}
  <div className="panel-foot"><span>One extra {ch.school.toLowerCase()} spell per spell level, from your spellbook, of that level or lower (PHB pp. 57, 180).</span></div>
 </section>;
}

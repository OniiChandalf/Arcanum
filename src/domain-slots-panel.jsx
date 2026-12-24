import React from 'react';
import {domainCasterLevelBonus} from './engine/domain-caster-level.js';
import {Sparkles} from 'lucide-react';
import {evaluateDomainSlots,prepareDomainSlot,spendDomainSlot} from './engine/domain-spells.js';
import {evaluateSpellSaveDc,spellDcExplanation,spellAllowsNoSave} from './engine/spell-dc.js';
import {ABILITY_NAMES} from './rules.js';
import {spellDuration} from './engine/spell-durations.js';

// The cleric's extra domain spell slot at each spell level it can cast
// (PHB pp. 32, 180). The chosen spells are saved in ch.domainSlots.
export function DomainSlotPanel({ch,d,slots,caster,casterLevel=0,entries,update,notify,openEntry,blocked}){
 const domainIds=Array.isArray(ch.clericDomains)?ch.clericDomains:[];
 const rows=evaluateDomainSlots({domainIds,slots,raw:ch.domainSlots});
 if(!rows.length)return null;
 const dcAb=caster.dcAbility||caster.ability;
 const choose=(level,value)=>{const row=rows.find(r=>r.level===level),option=row.options.find(o=>o.domainId+':'+o.spellId===value)||null;update({domainSlots:prepareDomainSlot(ch.domainSlots,level,option)});};
 const cast=row=>{const why=blocked();if(why){notify(why);return;}const next=spendDomainSlot(ch.domainSlots,row.level);if(!next){notify('This domain slot is already used. Refresh spells after resting.');return;}update({domainSlots:next});notify(row.chosen.name+' cast from the level '+row.level+' domain slot.');};
 return <section className="panel domain-slots" aria-label="Domain spell slots"><div className="panel-heading"><h2><Sparkles size={18}/> Domain spell slots</h2></div>
  {!domainIds.length?<div className="panel-foot"><span>Record the cleric's two domains in the character editor to prepare domain spells (PHB p. 32).</span></div>:<>
  {rows.map(row=>{const c=row.chosen,e=c&&entries.find(x=>x.id===c.spellId),dc=c&&evaluateSpellSaveDc({spellLevel:c.level,abilityMod:d.mods[dcAb],abilityName:ABILITY_NAMES[dcAb],school:e?.meta?.School||'',feats:ch.feats,raceId:ch.raceId});
   return <div className={`spell-row known domain-slot${row.spent?' spent':''}`} key={row.level}><span className="spell-level">{row.level}</span><div>
    <select aria-label={'Domain spell, level '+row.level} value={c?c.domainId+':'+c.spellId:''} onChange={ev=>choose(row.level,ev.target.value)}><option value="">Choose a domain spell</option>{row.options.map(o=><option key={o.domainId+':'+o.spellId} value={o.domainId+':'+o.spellId}>{o.name} ({o.domainName}{o.level<row.level?', level '+o.level:''})</option>)}</select>
    {c&&<small>{e&&<button className="rule-name" onClick={()=>openEntry(c.spellId)}>{e.name}</button>}{e?.meta?.School?' · '+e.meta.School:''}{dc&&(e&&spellAllowsNoSave(e.meta?.['Saving Throw'])?' · No save':<> · <span className="spell-dc" title={spellDcExplanation(dc)}>DC {dc.dc}</span></>)}{(()=>{const dur=spellDuration(e?.meta?.Duration,casterLevel+domainCasterLevelBonus({domains:ch.clericDomains,schoolLine:e?.meta?.School}).bonus);return dur.computed?' · '+dur.text:'';})()}{c.note?' · '+c.note:''}</small>}
    {row.problem&&<small className="domain-slot-problem">{row.problem}</small>}</div>
    <button className="button primary-outline compact" aria-label={'Cast domain spell, level '+row.level} disabled={!c||row.spent} onClick={()=>cast(row)}>{row.spent?'Used':<>Cast <Sparkles size={12}/></>}</button></div>;})}
  <div className="panel-foot"><span>One domain spell per level, from either domain, of that level or lower. A domain spell cannot be converted into a spontaneous cure or inflict spell (PHB pp. 32, 180).</span></div></>}
 </section>;
}

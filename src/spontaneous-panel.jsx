import React from 'react';
import {domainCasterLevelBonus} from './engine/domain-caster-level.js';
import {Sparkles} from 'lucide-react';
import {spontaneousKind,conversionOptions} from './engine/spontaneous-casting.js';
import {evaluateSpellSaveDc,spellDcExplanation,spellAllowsNoSave} from './engine/spell-dc.js';
import {spellDuration} from './engine/spell-durations.js';
import {ABILITY_NAMES} from './rules.js';

// Lose a prepared spell to cast a cure, inflict or summon nature's ally spell
// of the same level or lower (PHB pp. 32, 33, 35).
export function SpontaneousDialog({ch,d,cls,caster,casterLevel=0,spell,entry,entries,candidates,ui:{Modal,Button},onClose,onChoose,onCast}){
 const k=spontaneousKind({classId:cls,alignment:ch.alignment,energy:ch.spontaneousEnergy}),name=entry?.name||'Spell';
 const options=k.kind?conversionOptions({classId:cls,kind:k.kind,candidates,maxLevel:spell.level}):[];
 const dcAb=caster.dcAbility||caster.ability;
 return <Modal title={'Spontaneous casting: '+name} onClose={onClose} footer={<Button onClick={onClose}>Cancel</Button>}>
  <div className="metamagic-dialog spontaneous-dialog">
   {k.needsChoice?<><p className="muted small-text">A cleric who is neither good nor evil chooses once whether to convert prepared spells into cure spells (positive energy) or inflict spells (negative energy). The choice cannot be reversed and also decides turning or rebuking undead ({k.source}).</p>
    <div className="spontaneous-choice"><Button onClick={()=>onChoose('positive')}>Positive energy: cure spells</Button><Button onClick={()=>onChoose('negative')}>Negative energy: inflict spells</Button></div></>
   :<><p className="muted small-text">Lose {name} (level {spell.level}) to cast one of these spells of level {spell.level} or lower ({k.source}).</p>
    {options.length?<div className="spontaneous-options">{options.map(o=>{const e=entries.find(x=>x.id===o.spellId),dc=evaluateSpellSaveDc({spellLevel:o.level,abilityMod:d.mods[dcAb],abilityName:ABILITY_NAMES[dcAb],school:e?.meta?.School||'',feats:ch.feats,raceId:ch.raceId}),dur=spellDuration(e?.meta?.Duration,casterLevel+domainCasterLevelBonus({domains:ch.clericDomains,schoolLine:e?.meta?.School}).bonus);
     return <div className="spell-row known" key={o.spellId}><span className="spell-level">{o.level}</span><div><strong>{o.name}</strong><small>{e?.meta?.School||''}{spellAllowsNoSave(e?.meta?.['Saving Throw'])?' · No save':<> · <span className="spell-dc" title={spellDcExplanation(dc)}>DC {dc.dc}</span></>}{dur.computed?' · '+dur.text:''}</small></div><button className="button primary-outline compact" aria-label={'Cast '+o.name+' instead'} onClick={()=>onCast(o)}>Cast <Sparkles size={12}/></button></div>;})}</div>
    :<p className="muted small-text">No conversion spell of this level or lower is on your class list.</p>}</>}
  </div>
 </Modal>;
}

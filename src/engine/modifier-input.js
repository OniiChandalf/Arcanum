import {isSkillStat,skillModifierErrors} from './skills.js';
import {initiativeRuleErrors} from './initiative.js';
import {floorModifierErrors} from './ability-floors.js';
import {ABILITY_KEYS} from './abilities.js';
export const AC_TYPES=['untyped','inherent','enhancement','morale','resistance','luck','insight','competence','sacred','profane','armor','shield','natural','natural-enhancement','deflection','dodge','circumstance','racial','size'];
export function modifierInputErrors(b,conditionIds=[]){
 const errors=[];
 if(!b.abilityRuleId&&(b.value===''||!Number.isFinite(Number(b.value))||!Number.isInteger(Number(b.value))||Math.abs(Number(b.value))>40))errors.push('Enter a whole-number modifier from −40 to 40.');
 if(['ac','saves','fort','ref','will','attacks','initiative',...ABILITY_KEYS].includes(b.stat)||isSkillStat(b.stat)){
  if(!AC_TYPES.includes(b.type||(ABILITY_KEYS.includes(b.stat)||b.stat==='initiative'||isSkillStat(b.stat)?'untyped':'')))errors.push('Choose a supported modifier type.');
  for(const key of ['source','sourceId','circumstanceId'])if(b[key]!==undefined&&(typeof b[key]!=='string'||b[key].length>120))errors.push('Source fields must be text of at most 120 characters.');
  if(b.condition&&!conditionIds.includes(b.condition))errors.push('Choose an available character condition.');
  for(const [key,values] of [['acAttack',['any','melee','ranged']],['acTouch',['any','normal','touch']],['acFlat',['any','yes','no']]])if(b[key]!==undefined&&!values.includes(b[key]))errors.push('Choose a supported attack context.');
  if(b.saveAgainst!==undefined&&!['any','fear','poison','spells'].includes(b.saveAgainst))errors.push('Choose a supported saving throw context.');
  if(b.attackApplies!==undefined&&!['any','melee','ranged'].includes(b.attackApplies))errors.push('Choose an attack kind.');
  if(b.attackDuring!==undefined&&!['any','opportunity'].includes(b.attackDuring))errors.push('Choose an attack context.');
  if(b.active!==undefined&&typeof b.active!=='boolean')errors.push('Invalid enabled state.');
 }
 if(ABILITY_KEYS.includes(b.stat)){
  if(b.bonusSpells!==undefined&&typeof b.bonusSpells!=='boolean')errors.push('Invalid bonus-spell setting.');
  if(b.type==='inherent'&&Number(b.value)>5)errors.push('Inherent ability bonuses cannot exceed +5.');
  if(b.abilityChange&&b.abilityChange!=='modifier')errors.push('Record actual ability damage or drain in the ability loss ledger.');
 }
 return [...errors,...floorModifierErrors(b),...initiativeRuleErrors(b),...skillModifierErrors(b)];
}

export const AC_TYPES=['untyped','enhancement','morale','resistance','luck','insight','competence','sacred','profane','armor','shield','natural','natural-enhancement','deflection','dodge','circumstance','racial','size'];
export function modifierInputErrors(b,conditionIds=[]){
 const errors=[];
 if(b.value===''||!Number.isFinite(Number(b.value))||!Number.isInteger(Number(b.value))||Math.abs(Number(b.value))>40)errors.push('Enter a whole-number modifier from −40 to 40.');
 if(['ac','saves','fort','ref','will','attacks'].includes(b.stat)){
  if(!AC_TYPES.includes(b.type))errors.push('Choose a supported modifier type.');
  for(const key of ['source','sourceId','circumstanceId'])if(b[key]!==undefined&&(typeof b[key]!=='string'||b[key].length>120))errors.push('Source fields must be text of at most 120 characters.');
  if(b.condition&&!conditionIds.includes(b.condition))errors.push('Choose an available character condition.');
  for(const [key,values] of [['acAttack',['any','melee','ranged']],['acTouch',['any','normal','touch']],['acFlat',['any','yes','no']]])if(b[key]!==undefined&&!values.includes(b[key]))errors.push('Choose a supported attack context.');
  if(b.saveAgainst!==undefined&&!['any','fear','poison','spells'].includes(b.saveAgainst))errors.push('Choose a supported saving throw context.');
  if(b.attackApplies!==undefined&&!['any','melee','ranged'].includes(b.attackApplies))errors.push('Choose an attack kind.');
  if(b.attackDuring!==undefined&&!['any','opportunity'].includes(b.attackDuring))errors.push('Choose an attack context.');
  if(b.active!==undefined&&typeof b.active!=='boolean')errors.push('Invalid enabled state.');
 }
 return errors;
}

import rules from '../rules-data/spell-touch-attacks.json' with {type:'json'};

// Melee and ranged touch attacks for spells (Rules Compendium pp. 16, 126;
// PHB pp. 141, 175). Pure: builds the attack evaluation that evaluateAttack()
// totals, from values derive() already computed.
export const spellTouchAttackRules=rules;
const short={'player-s-handbook':'PHB','rules-compendium':'RC'};
const cite=s=>(short[s.bookId]||s.bookId)+' '+(s.printedPage??s.pdfPage);
const ABILITY={str:'Strength',dex:'Dexterity'};

// facts: {bab, mods, size, epicAttack, collected (attack rows from effects and items),
//         attackPenalty, negativeRows, conditionRows, conditions (active ids)}
export function spellTouchAttackEvaluation(kind,facts={}){
 const a=rules.attacks[kind];
 if(!a)throw Error('Unknown touch attack: '+kind);
 const ranged=kind==='ranged',row=(source,sourceId,value,type='untyped',component)=>({stat:'attacks',source,sourceId,value,type,component});
 const mods=facts.mods||{},conditions=Array.isArray(facts.conditions)?facts.conditions:[];
 const modifiers=[row('Base attack bonus','attack:bab',facts.bab||0,'untyped','bab'),row(ABILITY[a.ability],'attack:ability',mods[a.ability]||0,'untyped','ability'),row('Size','attack:size',facts.size||0,'size','size'),...(facts.collected||[])];
 if(facts.epicAttack)modifiers.push(row('Epic attack progression','attack:epic',facts.epicAttack));
 if(facts.attackPenalty)modifiers.push(row('Active attack condition penalties','condition:attack',facts.attackPenalty));
 modifiers.push(...(facts.negativeRows||[]),...(facts.conditionRows||[]));
 if(!ranged&&conditions.includes('prone'))modifiers.push(row('Prone melee penalty (PHB 151)','condition:prone',-4));
 return {bab:facts.bab||0,ranged,modifiers,conditions:[...conditions],sequence:[0],label:a.label,source:a.sources.map(cite).join(', ')};
}
export function validateSpellTouchAttackRules(r=rules){
 const errors=[];
 if(r?.kind!=='spell-touch-attacks'||r.schemaVersion!==1)errors.push('Unexpected spell touch attack schema.');
 for(const k of ['melee','ranged']){const a=r?.attacks?.[k];if(!a||!['str','dex'].includes(a.ability)||!a.sources?.length)errors.push('Incomplete touch attack: '+k);}
 if(r?.attacks?.melee?.ability!=='str'||r?.attacks?.ranged?.ability!=='dex')errors.push('Melee touch uses Strength and ranged touch uses Dexterity.');
 if(!Array.isArray(r?.sources)||!r.sources.length)errors.push('Missing touch attack sources.');
 return errors;
}
export function spellTouchAttackQuotes(r=rules){return [...r.attacks.melee.sources,...r.attacks.ranged.sources,...r.sources].map(s=>['spell-touch-attacks',s]);}

import rules from '../rules-data/spell-durations.json' with {type:'json'};

// Spell durations for a caster level (PHB pp. 171, 176) and Extend Spell
// (PHB p. 94). Pure text work on a spell's Duration line: per-level parts are
// multiplied out and the rest of the line is kept as written.
export const spellDurationRules=rules;
const WORDS={one:1,two:2,three:3,four:4,five:5,six:6};
const UNIT=/(rounds?|min\.|minutes?|hours?|days?)/.source;
const num=s=>WORDS[String(s).toLowerCase()]??Number(s);
function unitText(unit,n){
 const u=unit.toLowerCase();
 if(u==='min.')return n+' min.';
 const base=u.replace(/s$/,'');
 return n+' '+base+(n===1?'':'s');
}
// "1 round + 2 rounds" -> "3 rounds" when both parts use the same unit; a die roll ("1d4 days") is never added.
function combine(text){
 return text.replace(new RegExp('(?<![\\dd])(\\d+) '+UNIT+' \\+ (\\d+) '+UNIT,'gi'),(m,a,u1,b,u2)=>u1.replace(/s$|\.$/,'').toLowerCase()===u2.replace(/s$|\.$/,'').toLowerCase()?unitText(u1,Number(a)+Number(b)):m);
}
export function spellDuration(line,casterLevel){
 const text=String(line??'').trim(),cl=Number.isInteger(casterLevel)&&casterLevel>0?casterLevel:0;
 if(!text)return {text:'',computed:false};
 let computed=false;
 let out=text.replace(new RegExp('\\b(\\d+|one|two)\\s+'+UNIT+'\\s*/\\s*(?:caster\\s+)?level\\b','gi'),(m,n,u)=>{computed=true;return unitText(u,num(n)*cl);});
 out=out.replace(new RegExp('\\b(\\d+|one)\\s+'+UNIT+'\\s+per\\s+(two|three|four|five|six)\\s+levels\\b','gi'),(m,n,u,k)=>{computed=true;return unitText(u,num(n)*Math.floor(cl/num(k)));});
 if(computed)out=combine(out);
 return {text:out,computed};
}
const NOT_TIMED=/concentration|instantaneous|permanent|see text|discharge|until|\d+d\d+|or less/i;
export function extendedDuration(line,casterLevel){
 const base=spellDuration(line,casterLevel);
 if(!base.text)return {text:'',doubled:false,note:''};
 // A rolled duration such as "1d4+1 rounds" is timed too: roll it and double the result (PHB p. 94).
 const dice=new RegExp('^(\\d+d\\d+(?:\\s*[+-]\\s*\\d+)?) '+UNIT+'(\\s*\\(D\\))?$','i').exec(base.text);
 if(dice)return {text:'('+dice[1].replace(/\s+/g,'')+') × 2 '+(/^min/i.test(dice[2])?'min.':dice[2].replace(/^round$/i,'rounds').replace(/^minute$/i,'minutes').replace(/^hour$/i,'hours').replace(/^day$/i,'days'))+(dice[3]?' (D)':''),doubled:true,note:'Extend Spell: roll the duration and double it (PHB p. 94).'};
 if(NOT_TIMED.test(base.text)||!new RegExp('\\d+ '+UNIT,'i').test(base.text))return {text:base.text,doubled:false,note:'Extend Spell: only timed durations double (PHB p. 94); check the spell text.'};
 const text=base.text.replace(new RegExp('(\\d+) '+UNIT,'gi'),(m,n,u)=>unitText(u,Number(n)*2));
 return {text,doubled:true,note:''};
}
export function validateSpellDurationRules(r=rules){
 const errors=[];
 if(r?.kind!=='spell-durations'||r.schemaVersion!==1)errors.push('Unexpected spell duration schema.');
 if(!Array.isArray(r?.sources)||r.sources.length<4)errors.push('Missing spell duration sources.');
 return errors;
}
export function spellDurationQuotes(r=rules){return r.sources.map(s=>['spell-durations',s]);}

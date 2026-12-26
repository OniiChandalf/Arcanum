// Parsing of classic D&D 3.5 statistics blocks (Monster Manual p. 5-7,
// "Reading the Entries") into the creature schema (src/engine/creatures.js).
// Pure and deterministic: input is the verbatim text of each stat block line,
// output is structured values plus a list of parts that could not be read.
// Nothing is guessed: a value that does not match its pattern stays text and
// is reported in `unparsed`.

export const CLASSIC_LABELS=['Hit Dice','Initiative','Speed','Armor Class','Base Attack/Grapple','Attack','Full Attack','Space/Reach','Special Attacks','Special Qualities','Saves','Abilities','Skills','Feats','Environment','Organization','Challenge Rating','Treasure','Alignment','Advancement','Level Adjustment'];
// Lines some printed blocks leave out: animals in the Monster Manual appendix
// (and their SRD tables) have no Treasure or Alignment line because the
// chapter's animal traits give them; some mindless creatures print no Skills
// or Feats line. A missing optional line is recorded, not guessed.
export const OPTIONAL_LABELS=['Treasure','Alignment','Skills','Feats'];
export const SIZES=['Fine','Diminutive','Tiny','Small','Medium','Large','Huge','Gargantuan','Colossal'];
export const TYPES=['aberration','animal','construct','dragon','elemental','fey','giant','humanoid','magical beast','monstrous humanoid','ooze','outsider','plant','undead','vermin'];
export const ABILITIES=['str','dex','con','int','wis','cha'];
export const MOVEMENT_MODES=['land','burrow','climb','fly','swim'];
export const MANEUVERABILITY=['clumsy','poor','average','good','perfect'];
export const AC_COMPONENTS=['size','dex','natural','armor','shield','deflection','dodge','insight','sacred','profane','luck','other'];

// Line breaks inside a field: a hyphen at the end of a line joins the next
// line without a space. It stays a hyphen before a capital letter or after
// one of these word parts (flat-footed, spell-like, low-light ...); otherwise
// it is a soft hyphen of a word broken across lines and is dropped.
const KEEP_HYPHEN=new Set(['flat','spell','low','half','cold','warm','one','two','three','four','five','six','self','non','semi','well','all','air','fire','water','earth','long','short','light','heavy','full','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','touch','hit','x','free','double','triple']);
// Words that start like a hyphenated compound but are one word
// ("Light-" / "ning Reflexes" in Monster Manual III).
const JOINED_WORDS=new Set(['lightning']);
export function joinLines(lines){
 let out='';
 for(const raw of lines){
  const line=String(raw).replace(/\s+/g,' ').trim();
  if(!line)continue;
  if(!out){out=line;continue;}
  const m=/([A-Za-z]+)-$/.exec(out);
  if(m&&/^[a-z]/.test(line)){
   const word=(m[1]+line.split(/[\s,;.()]/)[0]).toLowerCase();
   out=KEEP_HYPHEN.has(m[1].toLowerCase())&&!JOINED_WORDS.has(word)?out+line:out.slice(0,-1)+line;
  }else if(/-$/.test(out)&&/^[A-Z]/.test(line))out+=line;
  // A value broken after a slash or a minus sign: "(1d12+3/" and
  // "×3)", "+13/" and "+8 melee", "(3d6+8/17–" and "20)", "sword –" and "1 melee".
  else if(/(?:\/|\d–|\s–)$/.test(out)&&/^[\d+×x–]/.test(line))out+=line;
  else out+=' '+line;
 }
 return out;
}
// The citation form of a field: the verbatim lines with their line breaks
// replaced by single spaces, exactly as the rules-data preflight compares
// quoted passages with the extracted page.
export const citationText=lines=>lines.map(l=>String(l).replace(/\s+/g,' ').trim()).filter(Boolean).join(' ');

const NONE=/^[—–-]$/;
const num=s=>Number(String(s).replace(/[–−]/g,'-').replace(/^\+/,''));
const SIGNED=/^[+–−-]?\d+$/;
// Split at commas (or another separator) outside parentheses.
export function splitTop(text,sep=','){
 const out=[];let depth=0,cur='';
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='(')depth++;else if(ch===')')depth=Math.max(0,depth-1);
  if(depth===0&&text.startsWith(sep,i)){out.push(cur.trim());cur='';i+=sep.length-1;continue;}
  cur+=ch;
 }
 if(cur.trim())out.push(cur.trim());
 return out;
}
const fraction=s=>{const m=/^(\d+)\/(\d+)$/.exec(s);return m?Number(m[1])/Number(m[2]):Number(s);};
const feet=s=>{
 // "2-1/2 ft." (Monster Manual) or "2 1/2 ft." (Monster Manual III).
 const m=/^(?:(\d+)[- ])?(\d+(?:\/\d+)?)\s*ft\.?$/.exec(s.trim());
 if(!m)return null;
 return (m[1]?Number(m[1]):0)+fraction(m[2]);
};

export function parseTypeLine(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const size=SIZES.find(s=>t.startsWith(s+' '));
 if(!size){unparsed.push('size and type');return {size:null,type:null,subtypes:[],augmented:null};}
 const rest=t.slice(size.length+1);
 const lower=rest.toLowerCase();
 const type=[...TYPES].sort((a,b)=>b.length-a.length).find(x=>lower.startsWith(x)&&(lower.length===x.length||/[\s(]/.test(lower[x.length])));
 if(!type){unparsed.push('type');return {size,type:null,subtypes:[],augmented:null};}
 const tail=rest.slice(type.length).trim();
 const groups=[...tail.matchAll(/\(([^()]*)\)/g)].map(m=>m[1]);
 const leftover=tail.replace(/\(([^()]*)\)/g,'').trim();
 if(leftover)unparsed.push('type line text: '+leftover);
 const subtypes=groups.flatMap(g=>g.split(',').map(s=>s.trim()).filter(Boolean));
 let augmented=null;
 const kept=[];
 for(const s of subtypes){
  const m=/^Augmented (.+)$/i.exec(s);
  if(m){const a=m[1].toLowerCase();if(TYPES.includes(a))augmented=a;else unparsed.push('augmented subtype: '+s);kept.push('Augmented');}
  else kept.push(s);
 }
 return {size,type,subtypes:kept,augmented};
}

// Monster Manual III prints the hit points that do not come from Constitution
// (Toughness, Improved Toughness, unholy toughness) after "plus": "16d12 plus
// 16 (120 hp)", "7d8+14 plus 7 (52 hp)". They are kept apart as `plus`.
export function parseHitDice(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const m=/^(.*?)\s*\((\d+) hp\)\s*$/.exec(t);
 if(!m){unparsed.push('Hit Dice');return null;}
 const p=/^(.*?)\s+plus\s+(\d+)$/.exec(m[1]);
 const expr=(p?p[1]:m[1]).replace(/\s/g,'').replace(/[–−]/g,'-');
 const terms=expr.match(/[+-]?[^+-]+/g)||[];
 const dice=[];let bonus=0,ok=terms.length>0;
 for(const term of terms){
  const d=/^\+?(\d+|1\/[248])d(\d+)$/.exec(term);
  if(d){dice.push({count:fraction(d[1]),die:Number(d[2])});continue;}
  if(SIGNED.test(term)){bonus+=num(term);continue;}
  ok=false;
 }
 if(!ok||!dice.length){unparsed.push('Hit Dice');return null;}
 return {dice,bonus,...(p?{plus:Number(p[2])}:{}),hp:Number(m[2])};
}

export function parseSigned(text,label,unparsed=[]){
 const t=text.replace(/\s+/g,'').trim();
 if(SIGNED.test(t.replace(/[–−]/,'-')))return num(t);
 unparsed.push(label);return null;
}

// Speed: modes as printed. When armor or barding lowers the speed the
// line reads "35 ft. (7 squares), swim 30 ft. in breastplate; base speed
// 50 ft., swim 40 ft.": the printed modes get the condition and the part
// after the semicolon gives the base modes. A movement mode listed twice is
// reported as unparsed.
const SPEED_MODE=/^(?:(burrow|climb|fly|swim)\s+)?(\d+)\s*(?:ft\.?|feet)(?:\s*\((\d+) squares?\))?(?:\s*\((clumsy|poor|average|good|perfect)\))?(.*)$/i;
function speedModes(text,notes){
 const modes=[];
 for(const part of splitTop(text)){
  const m=SPEED_MODE.exec(part);
  if(!m){notes.push(part);continue;}
  const entry={mode:m[1]?m[1].toLowerCase():'land',feet:Number(m[2])};
  if(m[4])entry.maneuverability=m[4].toLowerCase();
  // A stray period after the squares ("40 ft (8 squares).") is a misprint.
  const rest=m[5].replace(/\(\d+ squares?\)/,'').replace(/\s+/g,' ').trim().replace(/^\.$/,'');
  if(rest)entry.note=rest;
  modes.push(entry);
 }
 return modes;
}
export function parseSpeed(text,unparsed=[]){
 const notes=[];
 const [printed,baseText,...more]=splitTop(text.replace(/\s+/g,' ').trim(),';').map(x=>x.trim());
 const modes=speedModes(printed||'',notes);
 const out={modes,notes};
 if(baseText!==undefined){
  // The armor condition ("in breastplate") applies to every printed mode.
  const conditions=[...new Set(modes.map(m=>m.note).filter(Boolean))];
  if(conditions.length===1&&/^in [a-z -]+$/.test(conditions[0])){out.condition=conditions[0];for(const m of modes)delete m.note;}
  else unparsed.push('Speed: armor condition');
  const base=splitTop(baseText).map(x=>x.replace(/^base\s+/,'').replace(/^(?:(land|burrow|climb|fly|swim)\s+)?speed\s+/,(m,mode)=>mode&&mode!=='land'?mode+' ':''));
  out.base=speedModes(base.join(', '),notes);
  if(!out.base.length||base.length!==out.base.length)unparsed.push('Speed: base speed');
 }
 if(more.length)unparsed.push('Speed: '+more.join('; '));
 for(const list of [modes,out.base||[]]){
  const seen=list.map(m=>m.mode);
  if(new Set(seen).size!==seen.length)unparsed.push('Speed: movement mode listed twice');
 }
 if(!modes.length)unparsed.push('Speed');
 return out;
}

function acComponent(label){
 // "Two- Weapon Defense": a line-break hyphen kept inside the line.
 const l=label.toLowerCase().replace(/- /g,'-');
 if(l==='size')return 'size';
 if(l==='dex')return 'dex';
 if(l==='natural')return 'natural';
 for(const k of ['deflection','dodge','insight','sacred','profane','luck'])if(l===k)return k;
 // The Two-Weapon Defense feat gives a shield bonus (Player's Handbook p. 102).
 if(/shield|buckler|^two-weapon defense(?: feat)?$/.test(l))return 'shield';
 // "+4 mithril shirt", "+2 composite plating" (warforged: an armor bonus,
 // Monster Manual III p. 191); the Mithral Body and Adamantine Body feats
 // raise that armor bonus (p. 192).
 if(/armor|mail|plate|plating|leather|hide|shirt|breastplate|padded|bracers|^(?:mithral|adamantine) body$/.test(l))return 'armor';
 return 'other';
}
export function parseArmorClass(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 // "flat-footed — (see text)": a creature that is never flat-footed (minotaur).
 // "flat- footed": the text layer keeps a line-break hyphen inside a line.
 const m=/^(\d+)\s*(?:\(([^()]*)\))?,?\s*touch\s+(\d+),?\s*flat-\s?footed\s+(\d+|—)(.*)$/.exec(t);
 if(!m){unparsed.push('Armor Class');return null;}
 const components=[];
 for(const part of m[2]?splitTop(m[2]):[]){
  const c=/^([+–−-]\d+)\s+(.+)$/.exec(part);
  if(!c){unparsed.push('Armor Class component: '+part);continue;}
  components.push({type:acComponent(c[2]),value:num(c[1]),label:c[2]});
 }
 const ac={total:Number(m[1]),components,touch:Number(m[3]),flatFooted:m[4]==='—'?null:Number(m[4])};
 if(m[5].trim())ac.note=m[5].trim().replace(/^[;,]\s*/,'');
 return ac;
}

export function parseBaseAttackGrapple(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim().replace(/[–−]/g,'-');
 const m=/^([+-]?\d+)\s*\/\s*([+-]?\d+|—)(\*)?(?:\s*\((.+)\))?$/.exec(t);
 if(!m){unparsed.push('Base Attack/Grapple');return {baseAttack:null,grapple:null};}
 const out={baseAttack:num(m[1]),grapple:m[2]==='—'?null:num(m[2])};
 // An asterisk points to a footnote in the description (squid: racial bonus).
 if(m[3])out.grappleFootnote=true;
 if(m[4])out.grappleNote=m[4];
 return out;
}

// Attack damage (schema version 2, review item A3). A damage text is one
// entry per weapon ("1d6+2/19–20, 1d6+1/19–20"); an entry is components
// joined by "plus" or "and": dice with an optional bonus and damage type,
// a fixed amount ("1", "1 fire"), alternatives ("3d6 sonic or 3d6
// electricity") or an effect named in words ("poison", "infernal wound").
// The first component may carry a critical threat range and multiplier
// ("/19–20", "/×3"). A text that does not render back exactly is not
// structured (null), so the parts never lose or change a value.
export const ENERGY_TYPES=['acid','cold','electricity','fire','sonic'];
const ABILITY_NAMES='Str|Dex|Con|Int|Wis|Cha|Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma';
// Monster Manual III writes ability damage as the ability alone ("1d6 Str",
// "1 Wis") and drain with the word ("1d4 Cha drain").
const DAMAGE_TYPE=new RegExp(`^(?:${ENERGY_TYPES.join('|')}|negative energy|(?:${ABILITY_NAMES})(?: (?:damage|drain))?)$`);
const DAMAGE_DICE=/^(\d+)d(\d+)(?:\s*([+–−-])\s*(\d+))?(\*)?(?: (.+))?$/;
const DAMAGE_FIXED=/^(\d+)(\*)?(?: (.+))?$/;
const EFFECT=/^[a-z][a-z' -]*$/i;
const dash=n=>n<0?'–'+Math.abs(n):'+'+n;
function damageComponent(text){
 const t=text.trim();
 if(/ or /.test(t)){
  const options=t.split(' or ').map(damageComponent);
  return options.every(o=>o&&!o.alternatives)?{alternatives:options}:null;
 }
 let m=DAMAGE_DICE.exec(t);
 if(m){
  if(m[6]!==undefined&&!DAMAGE_TYPE.test(m[6]))return null;
  const c={dice:{count:Number(m[1]),die:Number(m[2])},bonus:m[3]?(m[3]==='+'?1:-1)*Number(m[4]):0};
  if(m[6]!==undefined)c.type=m[6];
  if(m[5])c.footnote=true;
  return c;
 }
 m=DAMAGE_FIXED.exec(t);
 if(m){
  if(m[3]!==undefined&&!DAMAGE_TYPE.test(m[3]))return null;
  const c={fixed:Number(m[1])};
  if(m[3]!==undefined)c.type=m[3];
  if(m[2])c.footnote=true;
  return c;
 }
 return EFFECT.test(t)&&!DAMAGE_TYPE.test(t)?{effect:t}:null;
}
export function renderDamageComponent(c){
 if(c.alternatives)return c.alternatives.map(renderDamageComponent).join(' or ');
 if(c.effect)return c.effect;
 const amount=c.dice?`${c.dice.count}d${c.dice.die}${c.bonus?dash(c.bonus):''}`:String(c.fixed);
 return amount+(c.footnote?'*':'')+(c.type?' '+c.type:'');
}
function renderComponents(p){
 return p.components.map((c,i)=>{
  let t=(i?` ${c.join} `:'')+renderDamageComponent(c);
  if(i===0&&p.critical)t=t.replace(/(\*)?((?: \S.*)?)$/,(all,star,rest)=>`${p.critical.threat?'/'+p.critical.threat+'–20':''}${p.critical.multiplier?'/×'+p.critical.multiplier:''}${star||''}${rest}`);
  return t;
 }).join('');
}
export function renderDamage(parts){
 return parts.map(p=>renderComponents(p)+(p.alternative?` or ${p.alternative.name} ${renderComponents(p.alternative)}`:'')).join(', ');
}
const damageKey=s=>String(s).replace(/\s+/g,'').replace(/[–−]/g,'-').replace(/[x\uf0d7]/g,'×');
// One weapon's damage: components with an optional critical, in the first.
function damageEntry(entry){
  const pieces=entry.trim().split(/ (plus|and) /);
  const components=[];let critical=null;
  for(let i=0;i<pieces.length;i+=2){
   let t=pieces[i];
   if(i===0){
    const m=/^(\S+?)((?:\/\s*(?:\d+[–−-]20|[×x]\d+))+)(.*)$/.exec(t);
    if(m){
     critical={};
     for(const seg of m[2].split('/').map(x=>x.trim()).filter(Boolean)){
      const r=/^(\d+)[–−-]20$/.exec(seg),x=/^[×x](\d+)$/.exec(seg);
      if(r&&critical.threat===undefined)critical.threat=Number(r[1]);
      else if(x&&critical.multiplier===undefined)critical.multiplier=Number(x[1]);
      else return null;
     }
     t=m[1]+m[3];
    }
   }
   const c=damageComponent(t);
   if(!c)return null;
   if(i)c.join=pieces[i-1];
   components.push(c);
  }
  return {components,...(critical?{critical}:{})};
}
// The damage of a named alternative use of the attack (Monster Manual III,
// Powerful Charge feat): "1d8+4 or Powerful Charge 1d8+4 plus 2d6".
const NAMED_ALTERNATIVE=/^(.+?) or ((?:[A-Z][a-z]+ )*[A-Z][a-z]+) (\d.*)$/;
export function parseDamage(text){
 if(text===null||text===undefined)return null;
 const parts=[];
 for(const entry of splitTop(String(text).trim(),',')){
  const named=NAMED_ALTERNATIVE.exec(entry.trim());
  const part=damageEntry(named?named[1]:entry);
  if(!part)return null;
  if(named){
   const alternative=damageEntry(named[3]);
   if(!alternative)return null;
   part.alternative={name:named[2],...alternative};
  }
  parts.push(part);
 }
 return damageKey(renderDamage(parts))===damageKey(text)?parts:null;
}

// A footnote asterisk stands after the bonus, inside the damage or, in
// Monster Manual III ("Includes adjustments for Power Attack feat"), after
// the damage: "Bite +8 melee (1d8+9)*".
const ATTACK=/^(?:(\d+)\s+)?(.+?)\s+((?:[+–−-]\s?\d+)(?:\/[+–−-]\d+)*)\s+(melee|ranged)(\s+touch)?(\*)?(?:\s*\((.+)\))?(\*)?$/;
const SWARM=/^(Swarm)\s*\((.+)\)$/i;
// Damage dealt without an attack roll as part of a full attack (Monster
// Manual III vasuthant: "and up to 4 enervating crushes (1d4 plus 1d4 Str)",
// dealt to grappled victims, see the creature's Enervating Crush).
const UP_TO=/^up to (\d+) (.+?) \((.+)\)$/;
export function parseAttackItem(text){
 const t=text.replace(/\s+/g,' ').trim();
 const m=ATTACK.exec(t);
 if(m){
  const a={count:m[1]?Number(m[1]):1,weapon:m[2],bonuses:m[3].replace(/\s/g,'').split('/').map(num),kind:m[4]+(m[5]?' touch':''),damage:m[7]??null};
  // A footnote asterisk on the bonus or in the damage ("(1d6+1*)").
  if(m[6]||m[8]||/\*/.test(m[7]||''))a.footnote=true;
  if(a.damage!==null){const parts=parseDamage(a.damage);if(parts)a.damageParts=parts;}
  return a;
 }
 const s=SWARM.exec(t);
 if(s){const a={count:1,weapon:'swarm',bonuses:[],kind:'swarm',damage:s[2]};const parts=parseDamage(s[2]);if(parts)a.damageParts=parts;return a;}
 const u=UP_TO.exec(t);
 if(u){const a={count:Number(u[1]),weapon:u[2],bonuses:[],kind:'no attack roll',upTo:true,damage:u[3]};const parts=parseDamage(u[3]);if(parts)a.damageParts=parts;return a;}
 return {raw:t};
}
// Attack and Full Attack: alternatives separated by "or" ("; or" in longer
// full attacks), each alternative a list of attacks joined by "and" or, in
// some printed lines, by a semicolon without "or" (gray render: "Bite +15
// melee (2d6+6); 2 claws +10 melee (1d6+3)").
export function parseAttackLine(text,label,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 if(NONE.test(t))return [];
 const options=splitTop(t,' or ').map(o=>splitTop(o.replace(/;$/,''),';').join(' and '));
 return options.map(o=>{
  // Items are joined by "and"; a few printed lines list them with commas
  // ("Morningstar +12/+7 melee (3d6+8), 2 morningstars ..., and bite ...").
  const items=splitTop(o.replace(/,$/,''),' and ').flatMap(p=>{
   const parts=splitTop(p.replace(/,$/,''));
   const parsed=parts.map(parseAttackItem);
   return parts.length>1&&parsed.every(i=>!i.raw)?parsed:[parseAttackItem(p.replace(/,$/,''))];
  });
  for(const i of items)if(i.raw)unparsed.push(label+': '+i.raw);
  // Damage that is not read into parts stays text and is reported.
  for(const i of items)if(!i.raw&&i.damage!==null&&!i.damageParts)unparsed.push(label+': damage '+i.damage);
  return items;
 });
}

export function parseSpaceReach(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim().replace(/\.{2,}$/,'.');
 const m=/^(.+?ft\.?)\s*\/\s*(.+?ft\.?)(?:\s*\((.+)\))?$/.exec(t.replace(/ft\b(?!\.)/g,'ft.'));
 if(!m){unparsed.push('Space/Reach');return null;}
 const space=feet(m[1]),reach=feet(m[2]);
 if(space===null||reach===null){unparsed.push('Space/Reach');return null;}
 const out={space,reach};
 if(m[3])out.note=m[3];
 return out;
}

export function parseList(text){
 const t=text.replace(/\s+/g,' ').trim();
 if(NONE.test(t))return [];
 return splitTop(t);
}

// Special attacks and qualities: comma-separated, but an enumeration after
// "immunity to", "resistance to" or "vulnerability to" stays one entry
// ("immunity to acid, cold, and petrification"). It ends with its "and"
// part; an "and" part without such a start is reported as unparsed.
const ENUMERATION=/^(?:immunity|immune|resistance|vulnerability) to /i;
export function parseAbilityList(text,label,unparsed=[]){
 const parts=parseList(text),out=[];
 for(let i=0;i<parts.length;i++){
  const end=parts.findIndex((x,j)=>j>i&&/^and /.test(x));
  if(ENUMERATION.test(parts[i])&&!/ and /.test(parts[i])&&end>i&&parts.slice(i+1,end+1).every(x=>x.split(' ').length<=4)&&!parts.slice(i+1,end).some(x=>ENUMERATION.test(x))){
   out.push(parts.slice(i,end+1).join(', '));i=end;continue;
  }
  if(/^and /.test(parts[i]))unparsed.push(label+': '+parts[i]);
  out.push(parts[i]);
 }
 return out;
}
export function parseSaves(text,unparsed=[]){
 const out={fort:null,ref:null,will:null},notes=[];
 for(const part of splitTop(text.replace(/\s+/g,' ').trim())){
  const m=/^(Fort|Ref|Will)\s+([+–−-]\d+)(\*)?(?:\s*\((.+)\))?$/.exec(part);
  if(!m){notes.push(part);unparsed.push('Saves: '+part);continue;}
  out[m[1].toLowerCase()]=num(m[2]);
  if(m[3]||m[4])notes.push(part);
 }
 if(notes.length)out.notes=notes;
 return out;
}

// A trailing asterisk refers to a footnote in the creature's description
// (derro: "Wis 5*, Cha 16*"); the abilities are returned in footnotes.
export function parseAbilities(text,unparsed=[],footnotes=[]){
 const out={};
 for(const part of splitTop(text.replace(/\s+/g,' ').trim())){
  const m=/^(Str|Dex|Con|Int|Wis|Cha)(?:\s+(\d+)|\s*(—))(\*)?$/.exec(part);
  if(!m){unparsed.push('Abilities: '+part);continue;}
  out[m[1].toLowerCase()]=m[3]?null:Number(m[2]);
  if(m[4])footnotes.push(m[1].toLowerCase());
 }
 for(const a of ABILITIES)if(!(a in out)){unparsed.push('Abilities: '+a+' missing');out[a]=null;}
 return out;
}

export function parseSkills(text,unparsed=[]){
 return parseList(text).map(part=>{
  const m=/^(.+?)\s+([+–−-]\s?\d+)(\*)?(?:\s*\((.+)\))?(\*)?$/.exec(part);
  if(!m){unparsed.push('Skills: '+part);return {raw:part};}
  const s={name:m[1],bonus:num(m[2].replace(/\s/g,''))};
  if(m[3]||m[5])s.conditional=true;
  if(m[4])s.note=m[4];
  return s;
 });
}

export function parseFeats(text){
 return parseList(text).map(part=>{
  const m=/^(.*?[a-z)\d])\s?B$/.exec(part);
  return m?{name:m[1].trim(),bonus:true}:{name:part,bonus:false};
 });
}

export function parseChallengeRating(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const m=/^(\d+(?:\/\d+)?)(.*)$/.exec(t);
 if(!m){unparsed.push('Challenge Rating');return null;}
 const out={value:fraction(m[1])};
 if(m[2].trim())out.note=m[2].trim();
 return out;
}

// Advancement: ";"-separated ranges "5–16 HD (Huge)", also without "HD"
// ("13–24 (Medium)") and open-ended ("33+ HD (Colossal)", max null), or
// "By character class". Any other segment is reported as unparsed.
export function parseAdvancement(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const out={ranges:[],byClass:false};
 if(NONE.test(t)||t==='None')return out;
 // Segments are separated by ";" or, in a few entries, by "," ("3–5 HD
 // (Medium), 6–10 HD (Large), or by character class").
 for(const part of splitTop(t,';').flatMap(x=>splitTop(x)).map(x=>x.trim().replace(/^or\s+/,'')).filter(Boolean)){
  if(/^by character class$/i.test(part)){out.byClass=true;continue;}
  const m=/^(\d+)(?:\s*[–-]\s*(\d+)|(\+))?(?: HD)? \(([A-Za-z]+)\)$/.exec(part);
  if(!m||!SIZES.includes(m[4])){unparsed.push('Advancement: '+part);continue;}
  out.ranges.push({min:Number(m[1]),max:m[3]?null:Number(m[2]||m[1]),size:m[4]});
 }
 return out;
}

export function parseLevelAdjustment(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const m=/^(—|[+–−-]?\d+)(?:\s*\((.+)\))?$/.exec(t);
 if(!m){unparsed.push('Level Adjustment');return null;}
 const out={value:m[1]==='—'?null:num(m[1])};
 if(m[2])out.note=m[2];
 return out;
}

// texts: {label: joined field text} for the labels present, plus typeLine.
// Senses and defenses read from the special qualities (schema version 2,
// review item A3). The special quality entries stay as printed; these fields
// structure the entries that follow a fixed form: the glossary senses with
// their range, telepathy, damage reduction, spell resistance, immunities,
// energy resistances, vulnerabilities, fast healing, regeneration and turn
// resistance. An entry that starts like one of them but does not fit its
// form is reported as unparsed; nothing is guessed.
export const RANGED_SENSES=['blindsense','blindsight','darkvision','tremorsense'];
export const PLAIN_SENSES=['low-light vision','scent'];
const LIST_SPLIT=/,\s*(?:and\s+)?|\s+and\s+/;
const listItems=text=>{
 const items=text.split(LIST_SPLIT).map(x=>x.trim()).filter(Boolean);
 const key=t=>t.toLowerCase().replace(/,|\band\b/g,' ').replace(/\s+/g,' ').trim();
 return key(items.join(' '))===key(text)?items:null;
};
export function emptyQualities(){
 return {senses:[],telepathy:null,defenses:{damageReduction:[],spellResistance:null,immunities:[],resistances:[],vulnerabilities:[],fastHealing:null,regeneration:null,turnResistance:null}};
}
export function parseQualities(entries,unparsed=[]){
 const q=emptyQualities(),d=q.defenses;
 const bad=e=>unparsed.push('Special Qualities: '+e);
 for(const entry of entries||[]){
  const e=entry.replace(/\s+/g,' ').trim(),low=e.toLowerCase();
  let m;
  if((m=/^(blindsense|blindsight|darkvision|tremorsense) (\d+) ft\.?$/i.exec(e)))q.senses.push({sense:m[1].toLowerCase(),range:Number(m[2])});
  else if(RANGED_SENSES.some(k=>low.startsWith(k)))bad(e);
  else if(PLAIN_SENSES.includes(low))q.senses.push({sense:low});
  else if((m=/^telepathy (\d+) ft\.?$/i.exec(e)))q.telepathy=Number(m[1]);
  else if(low.startsWith('telepathy'))bad(e);
  else if((m=/^damage reduction (\d+)\/(.+?) and (\d+)\/(.+)$/i.exec(e))&&!/ and /.test(m[2]+m[4])){
   // Two reductions in one entry (alchemical golem: "10/adamantine and
   // 20/piercing or slashing"): each is read like a single one.
   for(const [amount,text] of [[m[1],m[2]],[m[3],m[4]]]){
    const bypass=text.trim()==='—'?[]:text.trim().split(' or ').map(x=>x.trim());
    d.damageReduction.push({amount:Number(amount),bypass,...(bypass.length>1?{combine:'or'}:{})});
   }
  }
  else if((m=/^damage reduction (\d+)\/(.+)$/i.exec(e))){
   const text=m[2].trim(),and=/ and /.test(text),or=/ or /.test(text);
   if(and&&or){bad(e);continue;}
   const bypass=text==='—'?[]:text.split(and?' and ':' or ').map(x=>x.trim());
   d.damageReduction.push({amount:Number(m[1]),bypass,...(bypass.length>1?{combine:and?'and':'or'}:{})});
  }
  else if(low.startsWith('damage reduction'))bad(e);
  else if((m=/^spell resistance (\d+)$/i.exec(e)))d.spellResistance=Number(m[1]);
  else if(low.startsWith('spell resistance'))bad(e);
  else if((m=/^(?:immunity|immune) to (.+)$/i.exec(e))){
   const items=listItems(m[1]);
   if(items)d.immunities.push(...items);else bad(e);
  }
  else if((m=/^resistance to (.+)$/i.exec(e))){
   const items=listItems(m[1]);
   const typed=items?.map(x=>/^(acid|cold|electricity|fire|sonic) (\d+)$/.exec(x));
   // "resistance to charm" (no amount) is a named quality, not an energy resistance.
   if(typed?.every(Boolean))d.resistances.push(...typed.map(t=>({type:t[1],amount:Number(t[2])})));
   else if(/\d/.test(m[1]))bad(e);
  }
  else if((m=/^vulnerability to (.+)$/i.exec(e))){
   const items=listItems(m[1]);
   if(items)d.vulnerabilities.push(...items);else bad(e);
  }
  else if((m=/^fast healing (\d+)$/i.exec(e)))d.fastHealing=Number(m[1]);
  else if(low.startsWith('fast healing'))bad(e);
  else if((m=/^regeneration (\d+)$/i.exec(e)))d.regeneration=Number(m[1]);
  else if(low.startsWith('regeneration'))bad(e);
  else if((m=/^\+(\d+) turn resistance$/i.exec(e)))d.turnResistance=Number(m[1]);
  else if(/turn resistance/.test(low))bad(e);
 }
 return q;
}

export function parseStatBlock(texts,typeLine){
 const unparsed=[];
 const get=l=>texts[l]??'';
 const c={...parseTypeLine(typeLine,unparsed)};
 for(const l of CLASSIC_LABELS)if(!(l in texts)&&!OPTIONAL_LABELS.includes(l))unparsed.push('missing line: '+l);
 c.hitDice=parseHitDice(get('Hit Dice'),unparsed);
 c.initiative=parseSigned(get('Initiative'),'Initiative',unparsed);
 c.speed=parseSpeed(get('Speed'),unparsed);
 c.armorClass=parseArmorClass(get('Armor Class'),unparsed);
 Object.assign(c,parseBaseAttackGrapple(get('Base Attack/Grapple'),unparsed));
 c.attack=parseAttackLine(get('Attack'),'Attack',unparsed);
 c.fullAttack=parseAttackLine(get('Full Attack'),'Full Attack',unparsed);
 c.spaceReach=parseSpaceReach(get('Space/Reach'),unparsed);
 c.specialAttacks=parseAbilityList(get('Special Attacks'),'Special Attacks',unparsed);
 c.specialQualities=parseAbilityList(get('Special Qualities'),'Special Qualities',unparsed);
 Object.assign(c,parseQualities(c.specialQualities,unparsed));
 c.saves=parseSaves(get('Saves'),unparsed);
 const abilityFootnotes=[];
 c.abilities=parseAbilities(get('Abilities'),unparsed,abilityFootnotes);
 if(abilityFootnotes.length)c.abilityFootnotes=abilityFootnotes;
 c.skills='Skills' in texts?parseSkills(get('Skills'),unparsed):null;
 c.feats='Feats' in texts?parseFeats(get('Feats')):null;
 c.environment=get('Environment').replace(/\s+/g,' ').trim();
 c.organization=get('Organization').replace(/\s+/g,' ').trim();
 c.challengeRating=parseChallengeRating(get('Challenge Rating'),unparsed);
 c.treasure='Treasure' in texts?get('Treasure').replace(/\s+/g,' ').trim():null;
 c.alignment='Alignment' in texts?get('Alignment').replace(/\s+/g,' ').trim():null;
 c.advancement=parseAdvancement(get('Advancement'),unparsed);
 c.levelAdjustment=parseLevelAdjustment(get('Level Adjustment'),unparsed);
 return {creature:c,unparsed};
}

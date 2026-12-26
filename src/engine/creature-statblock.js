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
export function joinLines(lines){
 let out='';
 for(const raw of lines){
  const line=String(raw).replace(/\s+/g,' ').trim();
  if(!line)continue;
  if(!out){out=line;continue;}
  const m=/([A-Za-z]+)-$/.exec(out);
  if(m&&/^[a-z]/.test(line)){
   out=KEEP_HYPHEN.has(m[1].toLowerCase())?out+line:out.slice(0,-1)+line;
  }else if(/-$/.test(out)&&/^[A-Z]/.test(line))out+=line;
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
 const m=/^(?:(\d+)-)?(\d+(?:\/\d+)?)\s*ft\.?$/.exec(s.trim());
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

export function parseHitDice(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 const m=/^(.*?)\s*\((\d+) hp\)\s*$/.exec(t);
 if(!m){unparsed.push('Hit Dice');return null;}
 const expr=m[1].replace(/\s/g,'').replace(/[–−]/g,'-');
 const terms=expr.match(/[+-]?[^+-]+/g)||[];
 const dice=[];let bonus=0,ok=terms.length>0;
 for(const term of terms){
  const d=/^\+?(\d+|1\/[248])d(\d+)$/.exec(term);
  if(d){dice.push({count:fraction(d[1]),die:Number(d[2])});continue;}
  if(SIGNED.test(term)){bonus+=num(term);continue;}
  ok=false;
 }
 if(!ok||!dice.length){unparsed.push('Hit Dice');return null;}
 return {dice,bonus,hp:Number(m[2])};
}

export function parseSigned(text,label,unparsed=[]){
 const t=text.replace(/\s+/g,'').trim();
 if(SIGNED.test(t.replace(/[–−]/,'-')))return num(t);
 unparsed.push(label);return null;
}

export function parseSpeed(text,unparsed=[]){
 const modes=[];const notes=[];
 for(const part of splitTop(text.replace(/\s+/g,' ').trim())){
  const m=/^(?:(burrow|climb|fly|swim)\s+)?(\d+)\s*ft\.?(?:\s*\((\d+) squares?\))?(?:\s*\((clumsy|poor|average|good|perfect)\))?(.*)$/i.exec(part);
  if(!m){notes.push(part);continue;}
  const mode=m[1]?m[1].toLowerCase():'land';
  const entry={mode,feet:Number(m[2])};
  if(m[4])entry.maneuverability=m[4].toLowerCase();
  if(m[5].trim())entry.note=m[5].trim();
  modes.push(entry);
 }
 if(!modes.length)unparsed.push('Speed');
 return {modes,notes};
}

function acComponent(label){
 const l=label.toLowerCase();
 if(l==='size')return 'size';
 if(l==='dex')return 'dex';
 if(l==='natural')return 'natural';
 for(const k of ['deflection','dodge','insight','sacred','profane','luck'])if(l===k)return k;
 if(/shield|buckler/.test(l))return 'shield';
 if(/armor|mail|plate|leather|hide|chain shirt|breastplate|padded|bracers/.test(l))return 'armor';
 return 'other';
}
export function parseArmorClass(text,unparsed=[]){
 const t=text.replace(/\s+/g,' ').trim();
 // "flat-footed — (see text)": a creature that is never flat-footed (minotaur).
 const m=/^(\d+)\s*(?:\(([^()]*)\))?,?\s*touch\s+(\d+),?\s*flat-footed\s+(\d+|—)(.*)$/.exec(t);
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

const ATTACK=/^(?:(\d+)\s+)?(.+?)\s+((?:[+–−-]\s?\d+)(?:\/[+–−-]\d+)*)\s+(melee|ranged)(\s+touch)?(\*)?(?:\s*\((.+)\))?$/;
const SWARM=/^(Swarm)\s*\((.+)\)$/i;
export function parseAttackItem(text){
 const t=text.replace(/\s+/g,' ').trim();
 const m=ATTACK.exec(t);
 if(m){
  const a={count:m[1]?Number(m[1]):1,weapon:m[2],bonuses:m[3].replace(/\s/g,'').split('/').map(num),kind:m[4]+(m[5]?' touch':''),damage:m[7]??null};
  // A footnote asterisk on the bonus or in the damage ("(1d6+1*)").
  if(m[6]||/\*/.test(m[7]||''))a.footnote=true;
  return a;
 }
 const s=SWARM.exec(t);
 if(s)return {count:1,weapon:'swarm',bonuses:[],kind:'swarm',damage:s[2]};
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
  const m=/^(Str|Dex|Con|Int|Wis|Cha)\s+(\d+|—)(\*)?$/.exec(part);
  if(!m){unparsed.push('Abilities: '+part);continue;}
  out[m[1].toLowerCase()]=m[2]==='—'?null:Number(m[2]);
  if(m[3])footnotes.push(m[1].toLowerCase());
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

export function parseAdvancement(text){
 const t=text.replace(/\s+/g,' ').trim();
 if(NONE.test(t))return {ranges:[],byClass:false};
 const ranges=[...t.matchAll(/(\d+)(?:–(\d+))? HD \(([A-Za-z]+)\)/g)].filter(m=>SIZES.includes(m[3])).map(m=>({min:Number(m[1]),max:Number(m[2]||m[1]),size:m[3]}));
 return {ranges,byClass:/by character class/i.test(t)};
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
 c.specialAttacks=parseList(get('Special Attacks'));
 c.specialQualities=parseList(get('Special Qualities'));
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
 c.advancement=parseAdvancement(get('Advancement'));
 c.levelAdjustment=parseLevelAdjustment(get('Level Adjustment'),unparsed);
 return {creature:c,unparsed};
}

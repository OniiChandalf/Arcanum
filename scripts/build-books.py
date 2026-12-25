"""Turn page-preserving PDF extracts into source-linked character options.

Class tables are accepted only with consecutive rows and sane BAB/save values.
The app uses small option indexes; complete extracted text is loaded per book.
"""
import html
import json
import re
import sys
from collections import Counter
from pathlib import Path

import importlib.util
_spec=importlib.util.spec_from_file_location("extract_books",Path(__file__).with_name("extract-books.py"))
_extractor=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_extractor)
BOOKS,slug=_extractor.BOOKS,_extractor.slug
_dedupe_spec=importlib.util.spec_from_file_location("catalog_dedupe",Path(__file__).with_name("catalog_dedupe.py"))
_dedupe=importlib.util.module_from_spec(_dedupe_spec)
_dedupe_spec.loader.exec_module(_dedupe)
collapse_duplicates=_dedupe.collapse_duplicates

CACHE=Path('.qa/books-v2')
OUT=Path('public/books')
FEAT_TYPES='General|Fighter|Metamagic|Item Creation|Divine|Wild|Tactical|Reserve|Heritage|Exalted|Epic|Psionic|Metapsionic|Draconic|Racial|Domain|Luck|Ambush|Ceremony|Combat Form|Bardic Music|Initiate|Monster|Vile'
SCHOOLS='Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation|Universal'
FIELDS=['Level','Components','Casting Time','Range','Target','Targets','Effect','Area','Duration','Saving Throw','Spell Resistance','Power Resistance','Power Points','Manifesting Time','Display','Price (Item Level)','Price','Body Slot','Caster Level','Aura','Activation','Weight','Prerequisite','Prerequisites','Benefit','Normal','Special','Hit Dice','Armor Class','Challenge Rating','Speed','Base Attack/Grapple']
FIELD_RE=re.compile(r'(?m)^\s*('+ '|'.join(re.escape(x) for x in FIELDS)+r'):\s*')
ROW_RE=re.compile(r'(?m)^\s*(\d{1,2})(?:st|nd|rd|th)\s+\+(\d+)(?:/\+\d+)*\s+\+(\d+)\s+\+(\d+)\s+\+(\d+)\s*')
CORE={'barbarian','bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','wizard','adept','aristocrat','commoner','expert','warrior'}
BASE={'hexblade','samurai','swashbuckler','warlock','warmage','wu-jen','ninja','scout','spellthief','favored-soul','shugenja','spirit-shaman','beguiler','dragon-shaman','duskblade','knight','artificer','ardent','divine-mind','lurk','dragonfire-adept'}
CASTERS={
 'hexblade':dict(ability='cha',mode='spontaneous',zero=False,arcane=True,half=True,list='hexblade'),
 'warmage':dict(ability='cha',mode='spontaneous',zero=True,arcane=True,list='warmage',wholeList=True),
 'wu-jen':dict(ability='int',mode='prepared',zero=True,arcane=True,list='wu-jen'),
 'spellthief':dict(ability='cha',mode='spontaneous',zero=False,arcane=True,half=True,list='spellthief'),
 'favored-soul':dict(ability='cha',dcAbility='wis',mode='spontaneous',zero=True,list='cleric'),
 'shugenja':dict(ability='cha',mode='spontaneous',zero=True,list='shugenja'),
 'spirit-shaman':dict(ability='wis',dcAbility='cha',mode='retrieved',zero=True,list='druid'),
 'beguiler':dict(ability='int',mode='spontaneous',zero=True,arcane=True,list='beguiler',wholeList=True),
 'duskblade':dict(ability='int',mode='spontaneous',zero=True,arcane=True,list='duskblade'),
 'artificer':dict(ability='int',mode='prepared',zero=False,list='artificer',infusions=True),
}

def tidy(s):
 s=re.sub(r'(?<=[a-z])-[ \t]*\n[ \t]*(?=[a-z])','',s)
 s=re.sub(r'([A-Za-z]*(?:fi|fl)) +(?=[a-z])',r'\1',s)
 labels={re.sub(r'\s+','',x).lower():x for x in FIELDS}
 s=re.sub(r'(?m)^([A-Za-z ()]{2,35}):',lambda m:labels.get(re.sub(r'\s+','',m[1]).lower(),m[1])+':',s)
 return s.replace('’',"'").strip()

def namecase(s):
 s=re.sub(r'\s+',' ',s).strip()
 return s.title() if s.upper()==s else s

def metadata(text):
 matches=list(FIELD_RE.finditer(text));meta={}
 for i,m in enumerate(matches):
  # Description paragraphs must not leak into metadata.
  value=text[m.end():matches[i+1].start() if i+1<len(matches) else len(text)]
  if m[1] in ['Prerequisite','Prerequisites','Benefit','Normal','Special']:
   value=value[:1800]
  else:
   value=' '.join(value.strip().splitlines()[:3])
   value=re.split(r'\n\s*\n',value)[0][:300]
  meta[m[1]]=re.sub(r'\s+',' ',value).strip()
 m=re.search(r'(?m)^\s*('+SCHOOLS+r')\b[^\n]*',text)
 if m: meta['School']=m[0].strip()
 levels={}
 level=meta.get('Level','')
 if level:
  for match in re.finditer(r'([A-Za-z][A-Za-z /-]*?)\s+(\d)\b',level):
   for cls in match[1].strip().split('/'):
    levels[slug(cls.strip())]=int(match[2])
 if levels:meta['levels']=levels
 return meta

def heading_candidates(book):
 all_lines=[]
 for p in book['pages']:
  for l in p['lines']:
   text=l['text'].strip()
   if not text:continue
   all_lines.append({**l,'pdfPage':p['pdfPage'],'printedPage':p['printedPage']})
 candidates=[]
 for i,l in enumerate(all_lines):
  t=l['text'];letters=re.sub(r'[^a-zA-Z]','',t)
  iscap=len(letters)>3 and letters.upper()==letters
  bracket=bool(re.search(r'\[(?:'+FEAT_TYPES+r')\]',t,re.I))
  titled=(l['size']>=12.8 or 'Pterra' in l['font'] and l['size']>=10.5) and t[0].isupper() and not re.search(r'[.!?]$',t)
  if (iscap and l['size']>=11.3 or titled or bracket and l['size']>=10.5) and 3<len(t)<100 and not re.match(r'^(?:CHAPTER\b|TABLE\b|[\d+]|SPELLS PER|BASE ATTACK|FORT |REF |WILL |ILLUS\.)',t,re.I):
   typeonly=bool(re.fullmatch(r'\[(?:'+FEAT_TYPES+r')\]',t,re.I))
   if candidates and candidates[-1]['endLine']==i-1 and candidates[-1]['pdfPage']==l['pdfPage'] and (typeonly or abs(l['size']-candidates[-1]['size'])<1 or l['font']=='OCR' and candidates[-1]['font']=='OCR' and iscap and candidates[-1]['name'].isupper() and l['size']>=12.5) and abs(l['bbox'][0]-candidates[-1]['bbox'][0])<25 and -8 <= l['bbox'][1]-candidates[-1]['bbox'][3] < (14 if typeonly else 7):
    candidates[-1]['name']+=' '+t;candidates[-1]['endLine']=i;candidates[-1]['bbox'][3]=l['bbox'][3]
   else:candidates.append({**l,'name':t,'line':i,'endLine':i})
 return all_lines,candidates

def record(book,name,kind,text,pdfPage,printedPage,meta=None):
 return {'id':book['id']+'-'+kind.replace(' ','-')+'-'+slug(name),'name':namecase(name),'kind':kind,
         'bookId':book['id'],'pdfPage':pdfPage,'page':printedPage,'edition':book['edition'],
         'source':book['title']+(' · p. '+str(printedPage) if printedPage else ' · PDF p. '+str(pdfPage)),
         'meta':meta or {},'text':tidy(text),'implementation':'reference'}

def extract_options(book):
 lines,heads=heading_candidates(book);out=[]
 repeated=Counter(h['name'] for h in heads)
 heads=[h for h in heads if repeated[h['name']]<=12]
 for hi,h in enumerate(heads):
  name=h['name']
  if repeated[name]>12:continue
  start=h['endLine']+1
  end=heads[hi+1]['line'] if hi+1<len(heads) else min(len(lines),start+250)
  body=tidy('\n'.join(l['text'] for l in lines[start:end]))
  next_text=tidy('\n'.join(l['text'] for l in lines[start:start+20]))
  kind='rules'
  feat=re.search(r'\[('+FEAT_TYPES+r')\]',name,re.I)
  if feat or re.search(r'^\s*(?:Prerequisites?:|Benefit:)',next_text,re.M) and 'Benefit:' in body[:1600]:kind='feat'
  elif re.search(r'^\s*(?:Level:|Epic Spell)',next_text,re.M) and (re.search(r'^\s*(?:'+SCHOOLS+r')',next_text,re.M) or re.search(r'^\s*(?:Power Points|Manifesting Time):',next_text,re.M)):kind='power' if re.search(r'^\s*Power Points:',next_text,re.M) else 'spell'
  elif re.search(r'^\s*(?:Least|Lesser|Greater|Dark)\s*;?\s*\d+(?:st|nd|rd|th)',next_text,re.M):kind='invocation'
  elif re.search(r'^\s*Price(?: \(Item Level\))?:',next_text,re.M):kind='magic item'
  elif 'RACIAL TRAITS' in name:kind='race'
  elif re.search(r'Hit Dice|Challenge Rating',next_text) and re.search(r'Armor Class|Base Attack|Attacks?:',body[:1800]):kind='monster'
  if kind=='rules' and (len(body)<160 or len(name)>65):continue
  if kind=='rules' and not (name.upper()==name or h['font']!='OCR' and re.search('Pterra|Masoch|CapsBold',h['font'])):continue
  if kind!='rules' and len(body)<35:continue
  if kind=='rules' and re.match(r'^(?:CLASS FEATURES|CLASS SKILLS|GAME RULE INFORMATION|REQUIREMENTS|[A-Z]$|LEVEL\b|DESCRIPTION\b|BENEFIT\b|NORMAL\b|SPECIAL\b)',name):continue
  meta=metadata(body)
  if kind in ['spell','power'] and not meta.get('levels') and not re.search(r'Epic Spell|Spellcraft DC:',body):kind='rules'
  if kind=='magic item' and not meta.get('Price') and not meta.get('Price (Item Level)'):kind='rules'
  if name in ['BARD','MONK','BARBARIAN','CLERIC','DRUID','FIGHTER','PALADIN','RANGER','ROGUE','SORCERER','WIZARD'] and kind=='feat':kind='rules'
  if kind=='feat' and book['code']=='CS' and 83<=h['printedPage']<=91:
   kind='skill trick';meta['Cost']='2 skill points'
   if 'Skill Trick Name' in name:continue
  if feat:
   meta['Type']=namecase(feat[1]);name=re.sub(r'\s*\[[^]]+\]','',name)
  if len(re.sub('[^a-zA-Z]','',name))<3:continue
  if kind=='feat':
   meta['FighterBonus']=bool(re.search(r'fighter may select|fighter can select|fighter bonus feat',body,re.I)) or bool(feat and feat[1].lower()=='fighter')
  if kind=='feat' and 'Type' not in meta:meta['Type']='General'
  if kind=='invocation':
   m=re.search(r'(Least|Lesser|Greater|Dark)\s*;?\s*(\d)',next_text,re.I)
   if m:meta.update(Grade=m[1].title(),EquivalentLevel=int(m[2]))
   meta['Class']='dragonfire-adept' if book['code']=='DM' else 'warlock'
  entry=record(book,name,kind,body[:18000],h['pdfPage'],h['printedPage'],meta)
  if kind in ['spell','feat','skill trick','magic item','power','invocation']:entry['implementation']='selectable'
  out.append(entry)
 return out

def extract_classes(book):
 if book['edition']=='index':return [],[]
 pages=book['pages'];texts=[tidy(p['text']) for p in pages];full='\n\f\n'.join(texts)
 starts=[];pos=0
 for t in texts:starts.append(pos);pos+=len(t)+3
 def page_at(pos):
  return max(i for i,x in enumerate(starts) if x<=pos)
 tables=[]
 pattern=r'(?m)^\s*(?:(?i:Table\s+\d+\s*[–—.\-]\s*\d+[.:]?\s*(?:The\s+)?)|THE\s+)([^\n]{3,70})'
 for m in re.finditer(pattern,full):
  name=re.sub(r'\s*Hit\s*Die:.*$', '', m[1].replace('\x08',''), flags=re.I).strip();compact=re.sub('[^a-z]','',name.lower()).removeprefix('the')
  tocname=next((t['name'] for t in book['toc'] if re.sub('[^a-z]','',t['name'].lower())==compact),None)
  if tocname:name=tocname
  chunk=full[m.end():m.end()+12500]
  if not re.match(r'\s*(?:Hit|H I T|Base|Class|Level|Attack|Fort|Ref|Will)\b',chunk,re.I):continue
  if not re.search(r'(?:Base|Attack).*?(?:Fort|Fortitude).*?(?:Ref|Reflex).*?Will',chunk[:500],re.S|re.I):continue
  matches=list(ROW_RE.finditer(chunk))
  consecutive=[]
  for r in matches:
   lv=int(r[1]);nums=[int(r[i]) for i in range(2,6)]
   if lv!=len(consecutive)+1 or nums[0]>lv or any(x>2+lv for x in nums[1:]):break
   consecutive.append(r)
   if lv==20:break
  if len(consecutive)<3:continue
  if len(consecutive)<20 and len(matches)>len(consecutive) and int(matches[len(consecutive)][1])>len(consecutive)+1:continue
  tables.append((m,name,chunk,consecutive))
 classes=[];entries=[]
 for m,name,chunk,matches in tables:
  cid=slug(name)
  if cid in CORE or re.search('known|spells|invocations|epic|by type|benefits|racial substitution',name,re.I):continue
  tablepage=page_at(m.start());known={slug(n) for _,n,_,_ in tables}
  # Prefer the bookmark defining this class; otherwise locate its chapter heading.
  toc=[t for t in book['toc'] if slug(t['name'])==cid and abs(t['pdfPage']-(tablepage+1))<10]
  heading=re.compile(r'(?mi)^\s*'+re.escape(name)+r'\s*$')
  before=list(heading.finditer(full[max(0,m.start()-40000):m.start()]))
  begin=starts[toc[0]['pdfPage']-1] if toc else max(0,m.start()-40000)+before[-1].start() if before else starts[max(0,tablepage-2)]
  after=min(len(full),m.start()+45000)
  for tm,tn,_,_ in tables:
   if tm.start()>m.start():
    nxt=list(re.finditer(r'(?mi)^\s*'+re.escape(tn)+r'\s*$',full[m.start():tm.start()]))
    after=min(after,m.start()+nxt[-1].start() if nxt else tm.start());break
  text=tidy(full[begin:after]);hd=re.search(r'(?:Hit\s*Di[ec]e?|H\s*I\s*T\s*D\s*I\s*E)\s*:\s*d?\s*(\d+)',text,re.I)
  sp=re.search(r'Skill Points (?:at Each|at each|per|at) (?:Additional )?Level\s*:\s*(\d+)',text,re.I)
  if not sp:sp=re.search(r'Skill Points.*?:\s*(\d+)\s*\+',text,re.I)
  if not sp:sp=re.search(r'Skill Points.{0,90}?[:(]\s*(\d+)\s*\+',text,re.I|re.S)
  if not sp:sp=re.search(r'Class Skills\s*\(\s*(\d+)\s*\+',text,re.I)
  if not sp:sp=re.search(r'Skills\s*\(\s*(\d+)\s*\+',text,re.I)
  skill=re.search(r'Class Skills\s*(.*?)(?:Skill Points|CLASS FEATURES|Class Features)',text,re.S)
  if not skill:skill=re.search(r'Class Skills\s*\([^\n]*\)\s*:\s*([^\n]+(?:\n[^\n]+){0,3})',text,re.I)
  if not skill:skill=re.search(r'Skills\s*\([^\n]*\)\s*:\s*([^\n]+(?:\n[^\n]+){0,3})',text,re.I)
  if not hd or not sp:
   if '--debug' in sys.argv:print('NO STATS',book['code'],name,bool(hd),bool(sp),begin,after,flush=True)
   continue
  rows=[];spellheader=chunk[:matches[0].start()];is_slots=bool(re.search(r'Spells\s*per\s*Day|Infusions\s*per\s*Day',spellheader,re.I))
  numslots=10 if re.search(r'\b0\s+1st',spellheader) and '9th' in spellheader else 6 if re.search(r'\b0\s+1st',spellheader) and '5th' in spellheader else 4 if '4th' in spellheader and '5th' not in spellheader else 6 if '6th' in spellheader else 9
  # Use physical table columns for special text and slots; wrapped specials can follow slots.
  pl=pages[tablepage]['lines']
  rowlines=[l for l in pl if re.match(r'^\s*\d{1,2}(?:st|nd|rd|th)\b',l['text'])]
  for ri,r in enumerate(matches):
   rest=chunk[r.end():matches[ri+1].start() if ri+1<len(matches) else r.end()+1100].split('\n\f\n')[0]
   rest=re.split(r'\n\s*(?:Class Features|CLASS FEATURES|Illus\.|Weapon and Armor|Hit Die|Requirements)',rest)[0]
   tokens=re.findall(r'(?<!\S)(?:\d+|[—–-])(?!\S)',rest)
   slots=[]
   if is_slots and len(tokens)>=numslots:
    chosen=tokens[:numslots] if ri==len(matches)-1 else tokens[-numslots:]
    slots=[None if re.fullmatch(r'[—–-]',x) else int(x) for x in chosen]
   special=rest
   if slots:
    special=re.sub(r'(?m)(?:^|(?<=\s))(?:\d+|[—–-])(?=\s|$)','',special)
   special=re.sub(r'\s+',' ',special).strip(' —–-')[:500]
   if ri==len(matches)-1:
    special=re.split(r'\b(?:Human|Elf|Half-Elf|Playing|GAME RULE|CLASS|Class Skills|Spellcasting|Spells Known|[A-Z]{5,})\b',special)[0].strip()
   rows.append(dict(level=int(r[1]),bab=int(r[2]),fort=int(r[3]),ref=int(r[4]),will=int(r[5]),
                    special=special,slots=slots,advance=bool(re.search(r'\+1 level.*(?:spellcasting|manifesting|arcane|divine)',rest,re.I))))
  p=pages[page_at(begin)];ref=book['id']+'-class-'+cid
  cls=dict(id=cid,name=namecase(name),hitDie=int(hd[1]),skillPoints=int(sp[1]),classSkillsText=skill[1].strip() if skill else '',
           rows=rows,core=cid in BASE,source=book['title'],bookId=book['id'],referenceId=ref,page=p['printedPage'],pdfPage=p['pdfPage'],
           maxLevel=len(rows),edition=book['edition'],castingAdvance=any(r['advance'] for r in rows),implementation='progression')
  prof=re.search(r'Weapon and Armor Proficiency\s*:\s*(.*?)(?=\n\s*[A-Z][a-z]+.*?\(Ex\)|\n\s*[A-Z][a-z]+.*?\(Su\))',text,re.S)
  cls['proficiencies']=('martial' if prof and 'martial weapons' in prof[1] else 'simple' if prof and 'simple weapons' in prof[1] else '')
  if cid in CASTERS:cls['caster']=CASTERS[cid]
  elif any(r['slots'] for r in rows):
   a=re.search(r'(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) score (?:of|equal to|at least)',text)
   ability={'Strength':'str','Dexterity':'dex','Constitution':'con','Intelligence':'int','Wisdom':'wis','Charisma':'cha'}.get(a[1] if a else '',None)
   if ability:cls['caster']={'ability':ability,'mode':'spontaneous' if re.search('without preparing|does not prepare|need not prepare',text) else 'prepared','zero':bool(re.search(r'\b0\s+1st',spellheader))}
  if cid in ['ardent','divine-mind','lurk']:cls['psionic']={'ability':'int' if cid=='lurk' else 'wis'}
  classes.append(cls);entry=record(book,name,'class',text[:32000],p['pdfPage'],p['printedPage'],{'Hit Die':'d'+hd[1],'Skill Points':int(sp[1]),'Levels':len(rows)})
  entry['id']=ref;entry['classId']=cid;entry['implementation']='progression';entries.append(entry)
 return classes,entries

def magic_item(entry,equipment):
 text=entry['text'];meta=entry['meta'];name=entry['name']
 item=dict(id=entry['id'],name=name,kind='gear',cost=meta.get('Price (Item Level)',meta.get('Price','—')),weight=0,
           bookId=entry['bookId'],referenceId=entry['id'],source=entry['source'],notes='See source for activation and special properties.')
 w=re.search(r'(\d+(?:\.\d+)?)\s*lb',meta.get('Weight',''))
 if w:item['weight']=float(w[1])
 m=re.search(r'(?:suit of|functions as|is a|is an)\s*\+(\d)\s+([a-z ]+?)(?:[.,]|\s+(?:armor|shield|with|that))',text,re.I)
 if m:
  base=next((e for e in equipment if e['name'].lower()==m[2].strip().lower()),None)
  if base:item={**base,**item,'kind':base['kind'],'enhancement':int(m[1])}
 effects=[]
 statnames={'Strength':'str','Dexterity':'dex','Constitution':'con','Intelligence':'int','Wisdom':'wis','Charisma':'cha','Armor Class':'ac','saving throws':'saves'}
 # Strict unconditional phrasing only. Situational bonuses remain in the source text.
 for m in re.finditer(r'\+(\d+)\s+(enhancement|resistance|deflection|natural armor|insight) bonus\s+(?:to|on)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Armor Class|saving throws)(?:[.,]|\s+while wearing)',text):
  effects.append({'stat':statnames[m[3]],'value':int(m[1]),'type':'natural' if m[2]=='natural armor' else m[2]})
 if effects:item['bonuses']=effects
 if slug(name)=='healing-belt':item.update(chargesMax=3,chargesUsed=0,dailyCharges=True,healingDice={1:'2d8',2:'3d8',3:'4d8'})
 if slug(name)=='anklet-of-translocation':item.update(chargesMax=2,chargesUsed=0,dailyCharges=True)
 if slug(name)=='belt-of-battle':item.update(chargesMax=3,chargesUsed=0,dailyCharges=True)
 entry['itemData']=item

PAGE_KEYS=('pdfPage','printedPage','pageVerified','text','ocr')

def assemble_book(book,equipment,include_classes=True,optional_page_keys=()):
 """Build one book's reader file, option entries and manifest record from its extracted pages.

 Shared by the legacy all-books build (main) and the per-book append-only build
 (scripts/add-book.py). Returns a dict with bookfile, options, manifest, classes
 and collapsed; nothing is written here. With include_classes=False, class tables
 are detected and returned but their reference entries are left out of the options.
 optional_page_keys are copied into the reader pages where a page has them.
 """
 extracted=extract_options(book);classes,classentries=extract_classes(book)
 if include_classes:extracted.extend(classentries)
 # Same-ID entries: keep the longest as before, but report every dropped one.
 unique,collapsed=collapse_duplicates(extracted)
 extracted=list(unique.values())
 for c in collapsed:print(book['title'],'collapsed duplicate ID',c['id'],'kept PDF p.',c['kept']['pdfPage'],'dropped',[(d['name'],d['pdfPage']) for d in c['dropped']],flush=True)
 # Bookmark references provide navigable coverage of chapters lacking named headings.
 for t in book['toc']:
  if t['depth']>3 or len(t['name'])<3 or re.match(r'^(?:Map:|Table |Front Cover|Back Cover|If |THX|support|the ppl|buy it|our support|---)',t['name'],re.I):continue
  p=book['pages'][t['pdfPage']-1];rid=book['id']+'-rules-'+slug(t['name'])
  if rid not in unique:
   e=record(book,t['name'],'rules',p['text'],p['pdfPage'],p['printedPage']);e['id']=rid;extracted.append(e);unique[rid]=e
 for e in extracted:
  if e['kind']=='magic item':magic_item(e,equipment)
 bookdetails={e['id']:e['text'] for e in extracted}
 pages=[{**{k:p[k] for k in PAGE_KEYS},**{k:p[k] for k in optional_page_keys if k in p}} for p in book['pages']]
 options=[]
 for e in extracted:
  e['text']=e['text'][:850];options.append(e)
 counts=dict(Counter(e['kind'] for e in extracted))
 manifest={k:v for k,v in book.items() if k not in ['pages','file']}
 manifest.update(counts=counts,ocrPages=sum(p['ocr'] for p in pages),automation={'classes':len(classes),'spells':counts.get('spell',0),'feats':counts.get('feat',0),'items':counts.get('magic item',0)})
 if collapsed:manifest['collapsedDuplicates']=collapsed
 return {'bookfile':{'id':book['id'],'pages':pages,'entries':bookdetails},'options':options,'manifest':manifest,'classes':classes,'collapsed':collapsed}

def main():
 # Rebuilding every book rewrites all reader files, the option catalog, the
 # manifest and src/book-classes.json from text. That trips the page
 # fingerprints of verified rules data and undoes hand corrections (IMP-004,
 # DATA-004), so it needs an explicit flag. New books use scripts/add-book.py.
 if '--all-books' not in sys.argv:
  raise SystemExit('build-books.py rebuilds all books and rewrites public/books, public/book-options.json, src/book-manifest.json and src/book-classes.json.\n'
                   'Add a new book with scripts/add-book.py instead. Pass --all-books only for a reviewed full regeneration.')
 OUT.mkdir(parents=True,exist_ok=True)
 books=[];options=[];classmap={};details={};equipment=json.loads(Path('src/equipment.json').read_text())
 for filename,title,code,edition in BOOKS:
  path=CACHE/(slug(title)+'.json')
  if not path.exists():
   if '--partial' not in sys.argv:raise RuntimeError('Extraction not complete: '+title)
   fitz=_extractor.fitz
   with fitz.open(Path('upload')/filename) as d:
    pages=[]
    for i in range(len(d)):
     pth=CACHE/slug(title)/f'{i+1}.json'
     try:p=json.loads(pth.read_text())
     except (FileNotFoundError,json.JSONDecodeError):p={'pdfPage':i+1,'text':'','lines':[],'height':d[i].rect.height,'ocr':True}
     pages.append(p)
    toc=[{'depth':a,'name':b,'pdfPage':c} for a,b,c in d.get_toc() if c>0]
   offsets=[int(l['text'])-p['pdfPage'] for p in pages for l in p['lines'] if re.fullmatch(r'\d{1,3}',l['text']) and l['bbox'][1]>p['height']*.86 and -40<=int(l['text'])-p['pdfPage']<=5]
   offset=Counter(offsets).most_common(1)[0][0] if offsets else 0
   for p in pages:p.update(printedPage=p['pdfPage']+offset if p['pdfPage']+offset>0 else None,pageVerified=False)
   book=dict(id=slug(title),title=title,code=code,edition=edition,pages=pages,pdfPages=len(pages),toc=toc,pageOffset=offset,duplicates=['Races of Stone.pdf'] if code=='RoS' else [])
  else:book=json.loads(path.read_text())
  built=assemble_book(book,equipment)
  for c in built['classes']:
   # Revised books take precedence over the 3.0 predecessor, never over core SRD.
   if c['id'] not in classmap or c['edition']=='3.5':classmap[c['id']]=c
  (OUT/(book['id']+'.json')).write_text(json.dumps(built['bookfile'],ensure_ascii=False,separators=(',',':')))
  options.extend(built['options'])
  books.append(built['manifest'])
  print(title,built['manifest']['counts'],'classes',len(built['classes']),flush=True)
 Path('public/book-options.json').write_text(json.dumps(options,ensure_ascii=False,separators=(',',':')))
 Path('src/book-manifest.json').write_text(json.dumps(books,ensure_ascii=False,separators=(',',':')))
 Path('src/book-classes.json').write_text(json.dumps(classmap,ensure_ascii=False,separators=(',',':')))
 print('TOTAL',len(options),'CLASSES',len(classmap),flush=True)

if __name__=='__main__':main()

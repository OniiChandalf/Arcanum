"""Verified repairs for scanned tables and explicit sourcebook spell lists."""
from pathlib import Path
import json,re
from collections import Counter

ROOT=Path(__file__).resolve().parent.parent
CACHE=ROOT/'.qa/books-v2'
def slug(s):return re.sub('[^a-z0-9]+','-',s.lower().replace('’',"'")).strip('-')
def clean(s):
 s=re.sub(r'([A-Za-z]*(?:fi|fl)) +(?=[a-z])',r'\1',s)
 return re.sub(r'(?<=[a-z])-\s*\n\s*(?=[a-z])','',s)
def variants(name):
 name=re.sub(r'[*MFUX]+$','',name.strip())
 names=[name]
 if ',' in name:
  a,b=name.rsplit(',',1)
  if b.strip().lower() in ['greater','lesser','mass','swift']:names.append(b.strip()+' '+a)
 else:
  m=re.match(r'(Greater|Lesser|Mass|Swift) (.*)',name,re.I)
  if m:names.append(m[2]+', '+m[1])
 for n in names[:]:names.append(re.sub(r"^(?:Bigby|Melf|Rary|Otiluke|Tenser|Mordenkainen|Otto|Nystul|Leomund|Tasha|Evard)'s ", '',n,flags=re.I))
 return [slug(n) for n in names]

lists={}
for bid in ['complete-arcane','complete-warrior','complete-divine','eberron-campaign-setting','player-s-handbook-ii']:
 b=json.loads((CACHE/(bid+'.json')).read_text());text=clean('\n'.join(p['text'] for p in b['pages']))
 for cid,display in [('warmage','WARMAGE'),('wu-jen','WU JEN'),('shugenja','SHUGENJA'),('hexblade','HEXBLADE'),('artificer','ARTIFICER')]:
  headers=list(re.finditer(r'(?mi)^\s*(\d)(?:ST|ND|RD|TH)?[ –-]*LEVEL '+display+r' (?:SPELLS|INFUSIONS)',text))
  if not headers:continue
  target=lists.setdefault(cid,{})
  for i,h in enumerate(headers):
   fragment=text[h.end():headers[i+1].start() if i+1<len(headers) else h.end()+6000]
   fragment=re.split(r'(?m)^\s*(?:[A-Z ]+ SPELLS|SPELL DESCRIPTIONS|[A-Z ]+ DESCRIPTIONS)\s*$',fragment)[0]
   for m in re.finditer(r'(?m)^\s*(?:Abj|Conj|Div|Ench|Evoc|Illus|Necro|Trans)?\s*([A-Z][A-Za-z ,’\'–-]{2,70})[*MFUX]*\s*:',fragment):
    for name in variants(m[1]):target[name]=int(h[1])
 # Beguiler and duskblade lists are prose lists explicitly printed in PHB II.
 if bid=='player-s-handbook-ii':
  for cid in ['beguiler','duskblade']:
   name=cid.upper();m=re.search(r'(?mi)^\s*'+name+r' SPELL LIST\s*$',text)
   if not m:continue
   fragment=text[m.end():m.end()+7000];headers=list(re.finditer(r'(?m)^\s*(\d)(?:st|nd|rd|th)? Level:',fragment))
   target=lists.setdefault(cid,{})
   for i,h in enumerate(headers):
    body=fragment[h.end():headers[i+1].start() if i+1<len(headers) else h.end()+1000]
    body=re.split(r'\.\s*(?:\n|$)',body,1)[0]
    body=re.sub(r'\s+',' ',body)
    for spell in body.split(','):
     for key in variants(spell.replace('*','')):target[key]=int(h[1])

b=json.loads((CACHE/'eberron-campaign-setting.json').read_text());text=clean('\n'.join(p['text'] for p in b['pages']))
fragment=text.split('ARTIFICER INFUSION LIST',1)[1].split('NEW CLERIC SPELL',1)[0]
headers=list(re.finditer(r'(?m)^\s*(\d)(?:st|nd|rd|th) Level\s*$',fragment));target=lists.setdefault('artificer',{})
for i,h in enumerate(headers):
 body=fragment[h.end():headers[i+1].start() if i+1<len(headers) else len(fragment)]
 for m in re.finditer(r'(?m)^\s*([A-Z][A-Za-z ,’\'–-]*(?:\n[a-zA-Z ,’\'–-]+)?)[*MFUX]*\s*:',body):
  for name in variants(re.sub(r'\s+',' ',m[1])):target[name]=int(h[1])
(ROOT/'src/book-spell-lists.json').write_text(json.dumps(lists,separators=(',',':')))
print('Spell lists', {k:len(v) for k,v in lists.items()})

classes=json.loads((ROOT/'src/book-classes.json').read_text())
options=json.loads((ROOT/'public/book-options.json').read_text())
manifest=json.loads((ROOT/'src/book-manifest.json').read_text())
raceOptions=[]
for e in options:
 if e['kind']!='race' or 'racial traits' not in e['name'].lower():continue
 data=json.loads((ROOT/'public/books'/(e['bookId']+'.json')).read_text())
 t=clean(data['entries'][e['id']]);flat=re.sub(r'\s+',' ',t)
 speed=re.search(r'(?:base land speed is|base speed is|land speed of)\s+(\d+)\s*(?:feet|ft)',flat,re.I)
 size=re.search(r'\b(Small|Medium|Large|Tiny)\s*:',flat)
 if not speed or not size:continue
 name=re.sub(r' Racial Traits$','',e['name'],flags=re.I);cid=slug(name)
 if cid in ['doppelganger','skulk','feral-gargun'] or 'racial-traits' in cid:continue
 adjust={}
 for m in re.finditer(r'([+–−-]\s*\d+)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\b',flat[:450]):
  adjust[{'Strength':'str','Dexterity':'dex','Constitution':'con','Intelligence':'int','Wisdom':'wis','Charisma':'cha'}[m[2]]]=int(m[1].replace(' ','').replace('–','-').replace('−','-'))
 la=re.search(r'Level adjustment\s*\+(\d+)',flat,re.I)
 rhd=re.search(r'(?:racial Hit Dice|Hit Dice:)[^\d]{0,20}(\d+)',flat,re.I)
 # Races with compulsory racial HD require a monster-class build, not a silent
 # replacement of those HD with class levels.
 if rhd and int(rhd[1])>0:continue
 raceOptions.append(dict(id=cid,name=name,size=size[1],speed=int(speed[1]),adjust=adjust,levelAdjustment=int(la[1]) if la else 0,bookId=e['bookId'],ref=e['id'],edition=e['edition'],summary='See the source for senses, resistances, languages, and conditional racial abilities.'))
(ROOT/'src/book-races.json').write_text(json.dumps(raceOptions,ensure_ascii=False,separators=(',',':')))

def repaired_class(cid,name,bid,page,hitdie,skills,bab,good,skillnames,features,advance=False):
 b=json.loads((CACHE/(bid+'.json')).read_text());ref=bid+'-class-'+cid
 count=len(features);rows=[]
 for i,special in enumerate(features,1):
  rows.append({'level':i,'bab':int(i*bab),'fort':2+i//2 if 'fort' in good else i//3,'ref':2+i//2 if 'ref' in good else i//3,'will':2+i//2 if 'will' in good else i//3,'special':special,'slots':[],'advance':advance})
 classes[cid]=dict(id=cid,name=name,hitDie=hitdie,skillPoints=skills,rows=rows,core=count==20,maxLevel=count,proficiencies='simple' if cid=='dragonfire-adept' else '',classSkillsText=skillnames,referenceId=ref,bookId=bid,source=b['title'],page=page+b['pageOffset'],pdfPage=page,edition='3.5',implementation='progression',verifiedRepair=True)
 text='\n'.join(p['text'] for p in b['pages'][page-1:page+3]);data=json.loads((ROOT/'public/books'/(bid+'.json')).read_text());data['entries'][ref]=text
 (ROOT/'public/books'/(bid+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
 entry=dict(id=ref,name=name,kind='class',bookId=bid,page=page+b['pageOffset'],pdfPage=page,edition='3.5',source=b['title']+' · p. '+str(page+b['pageOffset']),text=text[:850],meta={'Hit Die':'d'+str(hitdie),'Skill Points':skills,'Levels':count},classId=cid,implementation='progression')
 options[:]=[e for e in options if e['id']!=ref];options.append(entry)

# Tables visually checked against Dragon Magic p.25 and PGtF p.62.
repaired_class('dragonfire-adept','Dragonfire Adept','dragon-magic',25,8,4,.5,['fort','will'],
 'Appraise, Bluff, Climb, Concentration, Craft, Decipher Script, Diplomacy, Intimidate, Jump, Knowledge (all skills, taken individually), Listen, Search, Sense Motive, Speak Language, Spellcraft, Spot, Use Magic Device',
 ['Breath weapon 1d6, Dragontouched, least invocations','Breath effect, scales +2','Breath weapon 2d6','Dragonkin','Breath weapon 3d6, breath effect','Damage reduction 2/magic, lesser invocations','Breath weapon 4d6','Scales +3','Breath weapon 5d6','Breath weapon range doubles, breath effect','Breath weapon 6d6, greater invocations','Breath effect','Scales +4','Breath weapon 7d6','Breath effect','Damage reduction 5/magic, dark invocations','Breath weapon 8d6','Scales +5','Immunities','Breath weapon 9d6, breath effect'])
repaired_class('incantatrix','Incantatrix','player-s-guide-to-faer-n',62,4,2,.5,['will'],
 'Concentration, Craft, Heal, Intimidate, Knowledge (arcana), Knowledge (the planes), Profession, Spellcraft',
 ['Bonus metamagic feat, focused study','Cooperative metamagic','Metamagic effect','Bonus metamagic feat','Metamagic spell trigger','Seize concentration','Bonus metamagic feat, instant metamagic 1/day','Snatch spell','Instant metamagic 2/day','Bonus metamagic feat, improved metamagic'],True)
repaired_class('eldritch-disciple','Eldritch Disciple','complete-mage',54,8,2,.75,['fort','will'],
 'Bluff, Concentration, Craft, Diplomacy, Heal, Intimidate, Knowledge (arcana), Knowledge (nature), Knowledge (religion), Knowledge (the planes), Profession, Sense Motive, Spellcraft',
 ['Gift of the divine patron, turn/rebuke undead','','','Gift of the divine patron','Eldritch spellweave','','Gift of the divine patron','','','Gift of the divine patron, timeless body'],True)
for i,row in enumerate(classes['eldritch-disciple']['rows']):
 row.update(advanceKind='divineInvoker' if i else 'invoker',dualAdvance=bool(i))

# Treat artificer infusions as a whole-list resource, not prepared spells.
if 'artificer' in classes:classes['artificer']['caster'].update(mode='spontaneous',wholeList=True)
# The abjurant champion table advances arcane casting at all five levels.
if 'abjurant-champion' in classes:
 for row in classes['abjurant-champion']['rows']:row['advance']=True
for cid,cls in classes.items():
 for row in cls['rows']:
  s=row.get('special','')
  if len(re.findall(r'\+1 level',s))>=2:
   row['dualAdvance']=True
   row['advanceKind']='arcaneDual' if cid=='ultimate-magus' else ('divineInvoker' if 'divine' in s else 'arcaneInvoker') if 'invocation-using' in s else 'psionicDual' if 'manifesting' in s else 'divineDual'
  elif row.get('advance') and 'manifesting' in s:row['advanceKind']='manifesting'
  if row.get('advance'):
   row['special']=re.split(r'\+1 level',s)[0].strip(' ,')
  row['special']=re.split(r'H\s*I\s*T\s*D\s*I\s*E\s*:',row['special'],flags=re.I)[0].strip()

# Preserve the psionic resource columns separately from class feature names.
pp={
 'ardent':[2,6,11,17,25,35,46,58,72,88,106,126,147,170,195,221,250,280,311,343],
 'lurk':[1,2,3,5,7,11,15,19,23,27,35,43,51,59,67,79,91,103,115,127],
 'divine-mind':[0,1,2,3,4,6,8,10,12,14,18,22,26,30,35,40,45,50,55,62],
}
dmknown=[0,0,0,0,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9]
dmmax=[0,0,0,0,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5,6]
features={
 'ardent':{1:'Assume psionic mantles (2)',2:'Assume psionic mantle',5:'Assume psionic mantle',10:'Assume psionic mantle',15:'Assume psionic mantle'},
 'lurk':{1:'Lurk augment',2:'Psionic sneak attack +1d6',6:'Initiative boost',7:'Psionic sneak attack +2d6',9:'Evasion',10:'Lurk augment (two at once)',12:'Psionic sneak attack +3d6',15:'Slippery mind',17:'Psionic sneak attack +4d6',18:'Lurk augment (three at once)'},
 'divine-mind':{1:'Mantle (1st), psychic aura 5 ft., Wild Talent',3:'Psychic aura 10 ft.',4:'Divine grace',5:'Psychic aura 15 ft.',6:'Mantle (2nd)',7:'Psychic aura 20 ft.',8:'Change aura (standard action)',9:'Psychic aura 25 ft.',10:'Psychic aura (second aura)',11:'Psychic aura 30 ft.',12:'Mantle (3rd)',13:'Psychic aura 35 ft.',14:'Change aura (move action)',15:'Psychic aura 40 ft.',17:'Psychic aura 45 ft.',18:'Change aura (swift action)',19:'Psychic aura 50 ft.',20:'Psychic aura (third aura)'},
}
for cid in pp:
 for i,row in enumerate(classes[cid]['rows']):
  row.update(powerPoints=pp[cid][i],powersKnown=dmknown[i] if cid=='divine-mind' else i+2 if cid=='ardent' else i+1)
  if cid!='ardent':row['maxPowerLevel']=dmmax[i] if cid=='divine-mind' else min(6,i//3+1)
  row['special']=features[cid].get(i+1,'')
# Strip incidental numbers (AC column / known invocations) from named features.
for cid in ['warlock','ninja','scout']:
 if cid in classes:
  for row in classes[cid]['rows']:
   row['special']=re.sub(r'(?:^\+\d+\s+|\s+\d+(?=\s|$))',' ',row['special']).strip()

for book in manifest:
 book['counts']=dict(Counter(e['kind'] for e in options if e.get('bookId')==book['id']))
 book['automation']['classes']=sum(c.get('bookId')==book['id'] for c in classes.values())
(ROOT/'src/book-classes.json').write_text(json.dumps(classes,ensure_ascii=False,separators=(',',':')))
(ROOT/'src/book-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
(ROOT/'public/book-options.json').write_text(json.dumps(options,ensure_ascii=False,separators=(',',':')))
print('Enriched',len(classes),'sourcebook classes;',len(options),'book options')

"""Import the Revised SRD psionic rules used by Complete Psionic."""
from pathlib import Path
import json,re
from bs4 import BeautifulSoup,Tag

ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/'.sources/srd/psionics'
def text(x):return re.sub(r'\s+',' ',x.get_text(' ',strip=True))
def fragment(h):
 parts=[]
 for n in h.next_siblings:
  if isinstance(n,Tag) and re.fullmatch('h[1-6]',n.name) and int(n.name[1])<=int(h.name[1]):break
  if isinstance(n,Tag):parts.append(str(n))
 return BeautifulSoup(''.join(parts),'html.parser')
def number(s):
 m=re.match(r'[-+]?\d+',s);return int(m[0]) if m else None

entries=[];classes={}
for path in SRC.glob('*.html'):
 soup=BeautifulSoup(path.read_text(),'html.parser')
 for h in soup.select('h2[id],h3[id]'):
  name=text(h);body=fragment(h);description=text(body);kind='rules';meta={}
  for p in body.find_all('p',recursive=False):
   s=text(p)
   if ':' in s:
    k,v=s.split(':',1)
    if len(k)<30:meta[k]=v.strip()
  if path.name.startswith('psionic-powers-') and path.name not in ['psionic-powers-list.html','psionic-powers-overview.html'] and 'Level' in meta:kind='power'
  if path.name=='psionic-feats.html' and '[' in name:kind='feat';meta['Type']=name.split('[')[1].split(']')[0];name=name.split('[')[0].strip()
  if path.name=='psionic-classes.html' and h.name=='h2' and re.search(r'Hit Die:\s*d\d',description):kind='class'
  if path.name=='psionic-skills.html' and re.search(r'\((?:Str|Dex|Con|Int|Wis|Cha)',name):kind='skill'
  if kind=='rules':continue
  eid='srd-psionic-'+kind+'-'+h['id']
  if kind=='power':
   meta['School']=text(body.find('p'))
   levels={}
   for m in re.finditer(r'([A-Za-z][A-Za-z /-]*?)\s+(\d)',meta['Level']):
    for cls in m[1].split('/'):levels[re.sub('[^a-z0-9]+','-',cls.strip().lower())]=int(m[2])
   meta['levels']=levels
  for tag in body.find_all(True):
   if tag.name in ['script','style','iframe','object','embed']:tag.decompose();continue
   tag.attrs={k:v for k,v in tag.attrs.items() if k in ['colspan','rowspan']}
  entries.append(dict(id=eid,name=name,kind=kind,meta=meta,html=str(body),text=description[:1500],source='Revised 3.5 SRD',implementation='selectable'))
  if kind=='class':
   rows=[];table=body.find('table')
   if not table:continue
   for tr in table.select('tr'):
    cells=[text(x) for x in tr.select('td,th')]
    if len(cells)<6 or not re.fullmatch(r'\d+(?:st|nd|rd|th)',cells[0]):continue
    row=dict(level=number(cells[0]),bab=number(cells[1]),fort=number(cells[2]),ref=number(cells[3]),will=number(cells[4]),special=cells[5],slots=[],advance='+1 level' in cells[5],dualAdvance='spellcasting class/' in cells[5] and 'manifesting' in cells[5],advanceKind='psionicDual' if 'spellcasting class/' in cells[5] else 'manifesting')
    if len(cells)>=9:row.update(powerPoints=number(cells[6]) or 0,powersKnown=number(cells[7]) or 0,maxPowerLevel=number(cells[8]) or 0)
    rows.append(row)
   if not rows:continue
   hd=re.search(r'Hit Die:\s*d(\d+)',description);sp=re.search(r'Skill Points at Each (?:Additional )?Level:\s*(\d+)',description);skills=re.search(r'class skills.*?are (.*?)Skill Points at',description,re.I)
   if not hd or not sp:continue
   cid=h['id'];cls=dict(id=cid,name=name,hitDie=int(hd[1]),skillPoints=int(sp[1]),rows=rows,classSkillsText=skills[1] if skills else '',core=cid in ['psion','psychic-warrior','soulknife','wilder'],referenceId=eid,source='Revised 3.5 SRD',maxLevel=len(rows),implementation='progression')
   if cid in ['psion','psychic-warrior','wilder','war-mind']:cls['psionic']={'ability':{'psion':'int','psychic-warrior':'wis','wilder':'cha','war-mind':'wis'}[cid]}
   classes[cid]=cls

(ROOT/'src/psionic-classes.json').write_text(json.dumps(classes,separators=(',',':')))
existing=json.loads((ROOT/'public/compendium.json').read_text());existing=[e for e in existing if not e['id'].startswith('srd-psionic-')]
(ROOT/'public/compendium.json').write_text(json.dumps(existing+entries,ensure_ascii=False,separators=(',',':')))
print('Psionic SRD:',len(entries),'records;',len(classes),'classes')

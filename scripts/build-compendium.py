"""Extract the openly licensed Revised 3.5 SRD into app records.

Input: the olimot/srd-v3.5 HTML transcription of the original Wizards RTFs.
Only document content is retained; scripts, event handlers and styles are removed.
"""
from pathlib import Path
from bs4 import BeautifulSoup, Tag
import json, re

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / '.sources/srd'
OUT = ROOT / 'public'
OUT.mkdir(exist_ok=True)
CLASS_NAMES = {'Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Wizard'}
RACE_NAMES = {'Humans','Dwarves','Elves','Gnomes','Half-Elves','Half-Orcs','Halflings'}
ALLOWED = {'p','h2','h3','h4','h5','strong','b','em','i','ul','ol','li','table','thead','tbody','tr','th','td','sup','sub','br','a','blockquote'}

def clean_text(x):
    x=BeautifulSoup(str(x),'html.parser')
    for sup in x.find_all('sup'): sup.decompose()
    return re.sub(r'\s+', ' ', x.get_text(' ', strip=True)).strip()

def fragment(h):
    level = int(h.name[1])
    nodes=[]
    for node in h.next_siblings:
        if isinstance(node, Tag) and re.fullmatch('h[1-6]',node.name) and int(node.name[1])<=level:
            break
        if isinstance(node,Tag): nodes.append(str(node))
    return BeautifulSoup(''.join(nodes),'html.parser')

def sanitize(s, url):
    s = BeautifulSoup(str(s),'html.parser')
    for t in s.find_all(['script','style','nav','header','footer','img','iframe','button','input']): t.decompose()
    for t in list(s.find_all(True)):
        if t.name not in ALLOWED:
            t.unwrap(); continue
        attrs={}
        if t.name in ['th','td']:
            for key in ['colspan','rowspan']:
                if str(t.get(key,'')).isdigit(): attrs[key]=t[key]
        if t.name=='a':
            href=t.get('href','')
            if href.startswith('#'): attrs={'href':url.split('#')[0]+href,'target':'_blank','rel':'noopener noreferrer'}
            elif href.startswith(('https://','http://')): attrs={'href':href,'target':'_blank','rel':'noopener noreferrer'}
            else: t.unwrap(); continue
        t.attrs=attrs
    return str(s)

def props(s):
    result={}
    for p in s.find_all('p',recursive=False):
        t=clean_text(p)
        if ':' in t:
            key,val=t.split(':',1)
            if len(key)<25: result[key.strip()]=val.strip()
    return result

def num(v):
    v=v.replace('−','-').replace('–','-')
    m=re.match(r'[-+]?\d+',v)
    return int(m.group()) if m else None

def weight(v):
    v=v.replace('½','0.5').replace('¼','0.25')
    m=re.match(r'\d+(?:\.\d+)?',v)
    return float(m.group()) if m else 0

entries=[]
classes={}
for p in sorted(SRC.rglob('*.html')):
    if p.name=='index.html': continue
    rel=p.relative_to(SRC).as_posix()
    s=BeautifulSoup(p.read_text(),'html.parser')
    for h in s.select('h2[id]'):
        name=clean_text(h)
        f=fragment(h)
        kind='rules'
        if p.parent.name=='spells' and p.name.startswith('spells-'): kind='spell'
        elif p.name.startswith('character-classes') and name in CLASS_NAMES: kind='class'
        elif p.name=='prestige-classes.html' and 'Hit Die:' in clean_text(f): kind='class'
        elif p.name=='npc-classes.html' and 'Hit Die:' in clean_text(f): kind='class'
        elif p.name=='races.html' and name in RACE_NAMES: kind='race'
        elif p.parent.name=='monsters': kind='monster'
        elif p.parent.name=='magic-items': kind='magic item'
        elif p.parent.name=='psionics' and p.name.startswith('powers'): kind='power'
        if p.name.startswith('skills-') and re.search(r'\((Str|Dex|Con|Int|Wis|Cha|None)',name): kind='skill'
        if p.name=='special-abilities-and-conditions.html' and name.lower() in {'blinded','confused','cowering','dazed','dazzled','dead','deafened','disabled','dying','energy drained','entangled','exhausted','fascinated','fatigued','flat-footed','frightened','grappling','helpless','incorporeal','invisible','knocked down','nauseated','panicked','paralyzed','petrified','pinned','prone','shaken','sickened','stable','stunned','unconscious'}: kind='condition'
        meta=props(f)
        if kind=='spell':
            if 'Level' not in meta: continue
            school=f.find('p')
            meta['School']=clean_text(school) if school else ''
            meta['levels']={}
            for cls,lvl in re.findall(r'([A-Za-z/]+)\s+(\d)',meta['Level']):
                for key in cls.split('/'):
                    key={'Brd':'bard','Clr':'cleric','Drd':'druid','Pal':'paladin','Rgr':'ranger','Sor':'sorcerer','Wiz':'wizard','Assassin':'assassin','Blackguard':'blackguard'}.get(key,key.lower())
                    meta['levels'][key]=int(lvl)
        source_url=f'https://olimot.github.io/srd-v3.5/{rel}#{h["id"]}'
        eid=kind.replace(' ','-')+'-'+h['id']
        if any(e['id']==eid for e in entries): eid=kind.replace(' ','-')+'-'+p.stem+'-'+h['id']
        if kind=='rules' and p.parent.name not in ['basic-rules-and-legal','spells']: continue
        if kind=='rules' and p.parent.name=='spells' and p.name!='magic-overview.html': continue
        rendered=BeautifulSoup(str(f),'html.parser')
        if kind=='spell':
            for node in list(rendered.find_all(recursive=False)):
                t=clean_text(node)
                if node.name=='p' and (t==meta.get('School') or any(t.startswith(k+':') for k in meta if k not in ['School','levels'])): node.decompose()
                else: break
        entries.append({'id':eid,'name':name,'kind':kind,'meta':meta,'html':sanitize(rendered,source_url),'text':clean_text(f)[:1800],'source':'Revised 3.5 SRD','url':source_url})
        if kind=='class':
            table=f.find('table')
            rows=[]
            if table:
                for row in table.find_all('tr'):
                    cells=[clean_text(x) for x in row.select('td,th')]
                    if cells and re.fullmatch(r'\d+(st|nd|rd|th)',cells[0]) and len(cells)>=6:
                        rows.append({'level':num(cells[0]),'bab':num(cells[1]),'fort':num(cells[2]),'ref':num(cells[3]),'will':num(cells[4]),'special':cells[5],'slots':[num(x) for x in cells[6:]],'advance':bool(re.search(r'\+1\s*level of existing', ' '.join(cells[5:]))),'dualAdvance':'+1 level of existing arcane' in ' '.join(cells[5:]) and '+1 level of existing divine' in ' '.join(cells[5:])})
            if rows:
                text=clean_text(f)
                hd=re.search(r'Hit Die: d(\d+)',text)
                # Base classes say "Each Additional Level"; DMG/SRD prestige classes say "Each Level" (DATA-003).
                sp=re.search(r'Skill Points at Each (?:Additional )?Level: (\d+)',text)
                cs=re.search(r'class skills.*?are (.*?)Skill Points at',text,re.I)
                classes[h['id']]={'id':h['id'],'name':name,'hitDie':int(hd.group(1)) if hd else 6,'skillPoints':int(sp.group(1)) if sp else 2,'rows':rows,'core':name in CLASS_NAMES,'classSkillsText':cs.group(1).split('Domains and Class Skills:')[0] if cs else '', 'referenceId':eid}
                tables=f.find_all('table')
                for t in tables[1:]:
                    if 'Spells Known' in clean_text(t)[:150]:
                        known=[]
                        for row in t.find_all('tr'):
                            cells=[clean_text(x) for x in row.select('td,th')]
                            if cells and re.fullmatch(r'\d+(st|nd|rd|th)',cells[0]): known.append([num(x) for x in cells[1:]])
                        classes[h['id']]['known']=known
    if p.name in ['feats.html','skills-i.html','skills-ii.html','special-abilities-and-conditions.html']:
        for h in s.select('h3[id]'):
            name=clean_text(h)
            kind='condition' if p.name=='special-abilities-and-conditions.html' and h.find_previous('h2').get_text(' ',strip=True).lower().startswith('condition') else 'rules'
            if p.name=='feats.html' and '[' in name and not name.startswith('Feat Name'): kind='feat'
            if p.name.startswith('skills-') and re.search(r'\((Str|Dex|Con|Int|Wis|Cha)',name): kind='skill'
            if kind=='rules': continue
            f=fragment(h)
            meta=props(f)
            if kind=='feat':
                meta['Type']=re.search(r'\[(.*?)\]',name).group(1)
                name=re.sub(r'\s*\[.*?\]','',name)
                meta['FighterBonus']='fighter may select' in clean_text(f).lower()
            url=f'https://olimot.github.io/srd-v3.5/{rel}#{h["id"]}'
            entries.append({'id':kind+'-'+h['id'],'name':name,'kind':kind,'meta':meta,'html':sanitize(f,url),'text':clean_text(f)[:1800],'source':'Revised 3.5 SRD','url':url})
    if p.name=='special-abilities-and-conditions.html':
        conditions=fragment(s.find('h2',id='conditions'))
        for node in conditions.find_all('p',recursive=False):
            label=node.find(['strong','b'],recursive=False)
            if not label or not clean_text(label).endswith(':'): continue
            name=clean_text(label).rstrip(':')
            eid='condition-'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')
            url=f'https://olimot.github.io/srd-v3.5/{rel}#conditions'
            entries.append({'id':eid,'name':name,'kind':'condition','meta':{},'html':sanitize(node,url),'text':clean_text(node),'source':'Revised 3.5 SRD','url':url})

# Equipment tables carry mechanics in consistent column order.
s=BeautifulSoup((SRC/'basic-rules-and-legal/equipment.html').read_text(),'html.parser')
equipment=[]
for t in s.find_all('table'):
    alltext=clean_text(t)
    rows=t.find_all('tr')
    if 'Dmg (S)' in alltext and 'Dmg (M)' in alltext:
        proficiency='simple'; handed='one-handed'
        for r in rows:
            cells=[clean_text(x) for x in r.select('td,th')]
            text=' '.join(cells)
            for cat in ['Simple','Martial','Exotic']:
                if cat+' Weapons' in text: proficiency=cat.lower()
            if 'Light Melee Weapons' in text: handed='light'
            elif 'One-Handed Melee Weapons' in text: handed='one-handed'
            elif 'Two-Handed Melee Weapons' in text: handed='two-handed'
            elif 'Ranged Weapons' in text: handed='ranged'
            elif 'Unarmed Attacks' in text: handed='light'
            if len(cells)>=8 and cells[2] not in ['Dmg (S)','—'] and re.fullmatch(r'\d+d\d+(?:/\d+d\d+)?|\d+', cells[3]):
                name=re.sub(r'\s+\d+$','',cells[0]).strip()
                equipment.append({'id':'gear-'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-'),'name':name,'kind':'weapon','proficiency':proficiency,'handed':handed,'cost':cells[1],'damageSmall':cells[2],'damage':cells[3],'critical':cells[4],'range':cells[5],'weight':weight(cells[6]),'damageType':cells[7] if len(cells)==8 else cells[-1]})
    elif 'Armor/Shield Bonus' in alltext:
        category='light'
        for r in rows:
            cells=[clean_text(x) for x in r.select('td,th')]
            text=' '.join(cells)
            for cat in ['Light','Medium','Heavy']:
                if cat+' armor' in text: category=cat.lower()
            if 'Shields' in text: category='shield'
            if len(cells)>=9 and re.fullmatch(r'[+]\d+',cells[2]):
                name=re.sub(r'\s+\d+$','',cells[0]).strip()
                equipment.append({'id':'gear-'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-'),'name':name,'kind':'shield' if category=='shield' else 'armor','category':category,'cost':cells[1],'armor':num(cells[2]) or 0,'maxDex':num(cells[3]),'acp':num(cells[4]) or 0,'asf':num(cells[5]) or 0,'weight':weight(cells[-1])})
    elif 'Item Cost Weight' in alltext[:200]:
        for r in rows:
            cells=[clean_text(x) for x in r.select('td,th')]
            if len(cells)==3 and re.search(r'\b(cp|sp|gp|pp)\b',cells[1]):
                name=re.sub(r'\s+\d+$','',cells[0]).strip()
                equipment.append({'id':'gear-'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-'),'name':name,'kind':'gear','cost':cells[1],'weight':weight(cells[2])})

equipment=list({x['id']:x for x in equipment}.values())
for item in equipment:
    meta={'Type':item['kind'].title(),'Cost':item['cost'],'Weight':str(item['weight'])+' lb.'}
    if item['kind']=='weapon':
        meta.update({'Proficiency':item['proficiency'].title(),'Handling':item['handed'],'Damage (Small)':item['damageSmall'],'Damage (Medium)':item['damage'],'Damage type':item['damageType'],'Critical':item['critical'],'Range increment':item['range']})
    elif item['kind'] in ['armor','shield']:
        meta.update({'Category':item['category'].title(),'Armor / shield bonus':'+'+str(item['armor']),'Maximum Dexterity bonus':str(item['maxDex']) if item['maxDex'] is not None else 'Unlimited','Armor check penalty':str(item['acp']),'Arcane spell failure':str(item['asf'])+'%'})
    entries.append({**item,'kind':'equipment','equipmentKind':item['kind'],'meta':meta,'text':'See the original equipment reference for handling, special properties, and purchase details.','html':'','source':'Revised 3.5 SRD','url':'https://olimot.github.io/srd-v3.5/basic-rules-and-legal/equipment.html'})

legal=BeautifulSoup((SRC/'basic-rules-and-legal/legal-information.html').read_text(),'html.parser')
for t in legal.find_all(['script','style','nav']): t.decompose()
(OUT/'OPEN-GAME-LICENSE.txt').write_text(legal.get_text('\n',strip=True)+'\n\nArcanum 3.5 Revised SRD content is designated Open Game Content. Imported sourcebooks retain their original rights and are not designated Open Game Content by this application. Original application design and code are not Open Game Content.\n')
(OUT/'compendium.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':')))
(ROOT/'src').mkdir(exist_ok=True)
(ROOT/'src/srd-classes.json').write_text(json.dumps(classes,ensure_ascii=False,indent=2))
(ROOT/'src/equipment.json').write_text(json.dumps(equipment,ensure_ascii=False,indent=2))
print('Records:',{k:sum(e['kind']==k for e in entries) for k in sorted({e['kind'] for e in entries})})
print('Classes:',len(classes),'Equipment:',len(equipment),'JSON bytes:',(OUT/'compendium.json').stat().st_size)

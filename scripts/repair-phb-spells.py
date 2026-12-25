"""Repair the Player's Handbook spells that the catalog build split wrongly (DATA-006).

The heading detection of scripts/build-books.py missed the headings of Aid, Fly and
Web, so their text and statistics ended up in the entries before them (Acid Splash,
Flesh to Stone, Waves of Fatigue) and the three spells had no entry of their own.
The original PDFs are not needed: this script cuts each spell from the stored PHB
page text (public/books/player-s-handbook.json) between its heading and the next
spell heading, and runs it through the same tidy/metadata/record functions the
build uses. Only the six listed entries are written; every other entry and every
existing ID stays unchanged. Running it again changes nothing.
"""
import importlib.util
import json
import sys
import types
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
# build-books.py imports the PDF extractor, which needs PyMuPDF only for reading
# PDFs; nothing here reads a PDF.
sys.modules.setdefault('fitz',types.ModuleType('fitz'))
_spec=importlib.util.spec_from_file_location('build_books',ROOT/'scripts'/'build-books.py')
build=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(build)

BOOK_ID='player-s-handbook'
# (spell, PDF page of its heading, heading that ends it, insert after this entry)
SPELLS=[
 ('Acid Splash',196,'Aid',None),
 ('Aid',196,'Air Walk','Acid Splash'),
 ('Flesh to Stone',232,'Fly',None),
 ('Fly',232,'Fog Cloud','Flesh to Stone'),
 ('Waves of Fatigue',301,'Web',None),
 ('Web',301,'Weird','Waves of Fatigue'),
]

# Entries whose Level line took the next text line into the class list (the build
# joins up to three lines): the Level line as printed on the cited page.
LEVEL_LINES=[('Cure Minor Wounds',216,'Clr 0, Drd 0')]

def spell_text(pages,name,pdf_page,next_name):
 """Lines after the heading `name` up to the heading `next_name`, which must be
 followed by a school line (so a word in running text is never taken as a heading)."""
 lines=[]
 for p in pages[pdf_page-1:pdf_page+1]:
  lines+=[l.rstrip() for l in p['text'].split('\n')]
 school=lambda l:__import__('re').match(r'^\s*('+build.SCHOOLS+r')\b',l)
 starts=[i for i,l in enumerate(lines) if l.strip()==name and i+1<len(lines) and school(lines[i+1])]
 if len(starts)!=1:raise SystemExit(f'{name}: expected one heading on PDF p. {pdf_page}, found {len(starts)}')
 start=starts[0]+1
 ends=[i for i in range(start,len(lines)) if lines[i].strip()==next_name and i+1<len(lines) and school(lines[i+1])]
 if not ends:raise SystemExit(f'{name}: next heading {next_name} not found')
 return '\n'.join(lines[start:ends[0]])

def entry_for(book,pages,name,pdf_page,next_name):
 text=spell_text(pages,name,pdf_page,next_name)
 body=build.tidy(text)
 e=build.record(book,name,'spell',text,pdf_page,pages[pdf_page-1]['printedPage'],build.metadata(body))
 e['implementation']='selectable'
 e['text']=e['text'][:850]
 return e

def main():
 stored=json.loads((ROOT/'public'/'books'/(BOOK_ID+'.json')).read_text())
 pages=stored['pages']
 options_path=ROOT/'public'/'book-options.json'
 options=json.loads(options_path.read_text())
 sample=next(e for e in options if e.get('bookId')==BOOK_ID)
 book={'id':BOOK_ID,'edition':sample['edition'],'title':sample['source'].split(' · ')[0]}
 for name,pdf_page,next_name,after in SPELLS:
  e=entry_for(book,pages,name,pdf_page,next_name)
  at=next((i for i,x in enumerate(options) if x['id']==e['id']),None)
  if at is not None:
   options[at]={**options[at],'meta':e['meta'],'text':e['text']}
  else:
   prev=next(i for i,x in enumerate(options) if x.get('bookId')==BOOK_ID and x.get('kind')=='spell' and x['name']==after)
   options.insert(prev+1,e)
 for name,pdf_page,level in LEVEL_LINES:
  if 'Level: '+level not in pages[pdf_page-1]['text']:raise SystemExit(f'{name}: Level line not on PDF p. {pdf_page}')
  e=next(x for x in options if x.get('bookId')==BOOK_ID and x.get('kind')=='spell' and x['name']==name)
  e['meta']=build.metadata('Level: '+level)|{k:v for k,v in e['meta'].items() if k not in ('Level','levels')}
 options_path.write_text(json.dumps(options,ensure_ascii=False,separators=(',',':')))

if __name__=='__main__':main()

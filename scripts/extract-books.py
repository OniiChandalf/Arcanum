"""Extract the user's sourcebooks; OCR image pages and retain page provenance.

Inputs stay in ignored upload/. Reusable extraction caches stay in .qa/books-v2/.
Run this before build-books.py. No external service receives the PDFs.
"""
import csv
import hashlib
import io
import json
import os
import re
import subprocess
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, as_completed
import multiprocessing
from pathlib import Path

try:
    import pymupdf as fitz
except ImportError:  # PyMuPDF before 1.24.3 only offers the fitz name
    import fitz

BOOKS = [
    ('Book of Exalted Deeds.pdf', 'Book of Exalted Deeds', 'BoED', '3.5'),
    ('Complete Adventurer [OEF].pdf', 'Complete Adventurer', 'CAdv', '3.5'),
    ('Complete Arcane [OEF].pdf', 'Complete Arcane', 'CArc', '3.5'),
    ('Complete Champion [OEF].pdf', 'Complete Champion', 'CC', '3.5'),
    ('Complete Divine [OEF].pdf', 'Complete Divine', 'CD', '3.5'),
    ('Complete Mage [OEF].pdf', 'Complete Mage', 'CM', '3.5'),
    ('Complete Psionic [OEF].pdf', 'Complete Psionic', 'CP', '3.5'),
    ('Complete Scoundrel [OEF].pdf', 'Complete Scoundrel', 'CS', '3.5'),
    ('Complete Warrior-OEF.pdf', 'Complete Warrior', 'CW', '3.5'),
    ('D&D 3.5 Arms And Equipment Guide.pdf', 'Arms and Equipment Guide', 'AEG', '3.0'),
    ('D&D 3.5 Forgotten Realms - Monsters of Faerûn.pdf', 'Monsters of Faerûn', 'MoF', '3.0'),
    ('DnD3.5 Full Spell Index.pdf', 'Full Spell Index', 'SpellIndex', 'index'),
    ('DnD3.5Index-Classes-Prestige.pdf', 'Prestige Class Index', 'ClassIndex', 'index'),
    ('Dragon Magic.pdf', 'Dragon Magic', 'DM', '3.5'),
    ("Dungeon Master's Guide II [OEF].pdf", "Dungeon Master's Guide II", 'DMG2', '3.5'),
    ('Dungeon Master_s Guide I [OEF].pdf', "Dungeon Master's Guide", 'DMG', '3.5'),
    ('Eberron - Campaign Setting.pdf', 'Eberron Campaign Setting', 'ECS', '3.5'),
    ('Index-Feats.pdf', 'Feat Index', 'FeatIndex', 'index'),
    ('MagicItemCompendium.pdf', 'Magic Item Compendium', 'MIC', '3.5'),
    ('Monster Manual I [OEF].pdf', 'Monster Manual', 'MM', '3.5'),
    ("Player's Guide To Faerun.pdf", "Player's Guide to Faerûn", 'PGtF', '3.5'),
    ('Player_s Handbook [OEF].pdf', "Player's Handbook", 'PHB', '3.5'),
    ('Players Handbook II [OEF].pdf', "Player's Handbook II", 'PHB2', '3.5'),
    ('Races of Destiny [OEF].pdf', 'Races of Destiny', 'RoD', '3.5'),
    ('Races of Eberron .pdf', 'Races of Eberron', 'RoE', '3.5'),
    ('Races of Stone [OEF].pdf', 'Races of Stone', 'RoS', '3.5'),
    ('Races of the Dragon [OEF].pdf', 'Races of the Dragon', 'RotD', '3.5'),
    ('Races of the Wild.pdf', 'Races of the Wild', 'RotW', '3.5'),
    ('Rules Compendium.pdf', 'Rules Compendium', 'RC', '3.5'),
    ('Savage Species.pdf', 'Savage Species', 'SS', '3.0'),
    ('Spell Compendium.pdf', 'Spell Compendium', 'SpC', '3.5'),
    ('Stormwrack.pdf', 'Stormwrack', 'SW', '3.5'),
    ('draconomicon.pdf', 'Draconomicon', 'Drac', '3.5'),
    ('epic_level_handbook.pdf', 'Epic Level Handbook', 'ELH', '3.0'),
]

def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def clean(s):
    return s.translate(str.maketrans({'\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\u00ad': ''}))

CACHE = Path('.qa/books-v2')

LIGATURES = '\ufb00\ufb01\ufb02\ufb03\ufb04'

def line_chars(line):
    """The characters of one text layer line, without the space glyphs that some
    PDFs (Monster Manual III and V) set where no word break is printed. Such a
    space takes no room on the page:
    - after a ligature, it starts before the ligature's right edge ("modiﬁ er"
      is printed as one word; SRC-009);
    - between two letters of a horizontal line, the next letter starts where
      the space starts ("Im proved", "Power At tack": SRC-010).
    A real space starts after the previous glyph and the next glyph starts
    after it. Vertical lines (illustration credits) are left as they are."""
    chars = [c for span in line['spans'] for c in span['chars']]
    horizontal = abs(line['dir'][0] - 1) < 1e-3 and abs(line['dir'][1]) < 1e-3
    out = []
    for i, c in enumerate(chars):
        if c['c'] == ' ' and out:
            prev = out[-1]
            nxt = chars[i + 1] if i + 1 < len(chars) else None
            if prev['c'] in LIGATURES and c['bbox'][0] < prev['bbox'][2] - 0.3:
                continue
            if (horizontal and nxt is not None and prev['c'].isalpha() and nxt['c'].isalpha()
                    and nxt['bbox'][0] <= c['bbox'][0] + 0.3):
                continue
        out.append(c)
    return out

def page_lines(p):
    """Text layer lines of a page, in the order of get_text('text'), from the
    character boxes (rawdict): (line, text before clean) per line of a text block."""
    for block in p.get_text('rawdict')['blocks']:
        for line in block.get('lines', []):
            yield line, ''.join(c['c'] for c in line_chars(line))

def page_text(p):
    """get_text('text') of a page, rebuilt from the character boxes without the
    spaces line_chars drops. Without such spaces it equals get_text('text')
    (checked on all pages of Monster Manual I and III, 26 Dec 2026; the
    letter rule drops no space in Monster Manual I or II)."""
    return ''.join(text + '\n' for _, text in page_lines(p))

def extract_text(file, idx):
    with fitz.open(file) as d:
        p = d[idx]
        lines = []
        for line, raw in page_lines(p):
            spans = line['spans']
            text = clean(raw).strip()
            if text and line.get('dir', (1, 0))[0] > .8:
                lines.append({'text': text, 'bbox': [round(v, 1) for v in line['bbox']],
                              'size': round(max(s['size'] for s in spans), 1),
                              'font': spans[0]['font']})
        text = clean(page_text(p))
        return {'pdfPage': idx+1, 'text': text, 'lines': lines, 'width': p.rect.width, 'height': p.rect.height,
                'ocr': False}

def ocr_page(file, idx, destination):
    with fitz.open(file) as d:
        p = d[idx]
        pix = p.get_pixmap(matrix=fitz.Matrix(2.25, 2.25), colorspace=fitz.csRGB, alpha=False)
        raw = pix.tobytes('png')
        width, height = p.rect.width, p.rect.height
        sx, sy = width/pix.width, height/pix.height
    env = dict(os.environ, OMP_THREAD_LIMIT='1')
    proc = subprocess.run(['tesseract', 'stdin', 'stdout', '-l', 'eng', '--psm', '3', 'tsv'],
                          input=raw, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, timeout=120)
    if proc.returncode:
        raise RuntimeError(f'OCR failed {file.name} page {idx+1}: {proc.stderr.decode()[-300:]}')
    groups = {}
    confidences = []
    for w in csv.DictReader(io.StringIO(proc.stdout.decode('utf-8')), delimiter='\t'):
        if w['level'] != '5' or not w['text'].strip():
            continue
        key = (w['block_num'], w['par_num'], w['line_num'])
        groups.setdefault(key, []).append(w)
        confidences.append(float(w['conf']))
    lines = []
    for words in groups.values():
        x = min(int(w['left']) for w in words)*sx
        y = min(int(w['top']) for w in words)*sy
        right = max(int(w['left'])+int(w['width']) for w in words)*sx
        bottom = max(int(w['top'])+int(w['height']) for w in words)*sy
        lines.append({'text': ' '.join(w['text'] for w in words), 'bbox': [round(x,1),round(y,1),round(right,1),round(bottom,1)],
                      'size': round((bottom-y)*1.3,1), 'font': 'OCR'})
    result = {'pdfPage': idx+1, 'text': '\n'.join(l['text'] for l in lines), 'lines': lines,
              'width': width, 'height': height, 'ocr': True,
              'confidence': round(sum(confidences)/len(confidences),1) if confidences else 0}
    temporary=destination.with_suffix('.tmp')
    temporary.write_text(json.dumps(result, ensure_ascii=False), encoding='utf-8')
    temporary.replace(destination)
    return result

def extract_pages(file, folder, pending):
    """Read every page of one PDF from the page cache in folder, or extract its text layer.

    Pages with almost no text are queued in pending for OCR; their slot in the returned
    list is replaced once run_ocr has finished. Returns (toc, page count, pages).
    """
    with fitz.open(file) as d:
        toc = [{'depth': a, 'name': clean(b), 'pdfPage': c} for a,b,c in d.get_toc() if c > 0]
        count = len(d)
    pages = []
    for idx in range(count):
        dest = folder/f'{idx+1}.json'
        try:
            page = json.loads(dest.read_text())
        except (FileNotFoundError,json.JSONDecodeError):
            page = extract_text(file, idx)
            if len(re.sub(r'\s', '', page['text'])) < 150:
                pending.append((file, idx, dest, pages))
            else:
                dest.write_text(json.dumps(page, ensure_ascii=False), encoding='utf-8')
        pages.append(page)
    return toc, count, pages

def run_ocr(pending, workers=8, task=None):
    """OCR the queued pages and put each result into its book's page list.

    task replaces ocr_page for callers that load this module by path: the spawned
    workers must be able to import the function they run.
    """
    print(f'OCR queue: {len(pending)} pages', flush=True)
    if not pending:
        return
    # PyMuPDF must run in separate processes, never concurrently in threads.
    with ProcessPoolExecutor(max_workers=workers, mp_context=multiprocessing.get_context('spawn')) as pool:
        futures = {pool.submit(task or ocr_page, file, idx, dest): (idx, pages) for file,idx,dest,pages in pending}
        for done, future in enumerate(as_completed(futures), 1):
            idx, pages = futures[future]
            pages[idx] = future.result()
            if done % 25 == 0 or done == len(futures):
                print(f'OCR {done}/{len(futures)}', flush=True)

def paginate(book):
    """Detect the printed page offset from page footers and mark each page's printed number."""
    offsets = []
    for page in book['pages']:
        candidates = [int(l['text']) for l in page['lines'] if re.fullmatch(r'\d{1,3}',l['text'])
                      and l['bbox'][1] > page['height']*.86]
        candidates = [n for n in candidates if -40 <= n-page['pdfPage'] <= 5 and n>0]
        page['footerCandidates'] = candidates
        offsets.extend(n-page['pdfPage'] for n in candidates)
    offset = Counter(offsets).most_common(1)[0][0] if offsets else 0
    book['pageOffset'] = offset
    for page in book['pages']:
        expected = page['pdfPage']+offset
        page['printedPage'] = expected if expected>0 else None
        # A printed footer is trusted when consistent with the dominant pagination.
        page['pageVerified'] = expected in page.pop('footerCandidates')
    return book

def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    pending = []
    books = []
    for filename, title, code, edition in BOOKS:
        file = Path('upload')/filename
        bid = slug(title)
        folder = CACHE/bid
        folder.mkdir(exist_ok=True)
        toc, count, pages = extract_pages(file, folder, pending)
        books.append({'id': bid, 'title': title, 'file': filename, 'code': code, 'edition': edition,
                      'toc': toc, 'pages': pages, 'pdfPages': count,
                      'duplicates': ['Races of Stone.pdf'] if code=='RoS' else []})
        print(f'{title}: {count} pages, extracted', flush=True)
    run_ocr(pending)
    for book in books:
        paginate(book)
        (CACHE/f'{book["id"]}.json').write_text(json.dumps(book, ensure_ascii=False), encoding='utf-8')
    (CACHE/'manifest.json').write_text(json.dumps([{k:v for k,v in b.items() if k!='pages'} for b in books],ensure_ascii=False,indent=2))
    print('Extraction complete', flush=True)

if __name__ == '__main__':
    main()

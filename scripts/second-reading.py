"""Independent second reading of a book's pages (review item A1 of CRE-007).

    python3 scripts/second-reading.py --book <registry id> --pdf <path> --pages <first>-<last> [--workers N]

The text layer of a PDF can be wrong in ways that every parser downstream
inherits: a dropped minus sign, a digit from a neighbouring column, a line
from an illustration. This script reads the same pages a second way: it
renders each page to an image and runs OCR on it, then assigns every OCR word
to the text layer line whose box it falls in. Each page is read in several
passes, rendered at each resolution of DPIS; OCR errs on different lines at
different resolutions (calibration on the Monster Manual, 26 Dec 2026). The
result lists, for every non-empty line of the reader file's page text, what
each pass read in the same place. The comparison itself is done by the creature build
(src/engine/second-reading.js), so that the committed file is the only input
and the build stays deterministic.

Before anything is read:
- the installed PyMuPDF/MuPDF, Python and Tesseract (with its English data)
  must match scripts/build/book-toolchain.json;
- the PDF must match the SHA-256, byte size and page count of its record in
  src/rules-data/sourcebook-registry.json.

Writes src/rules-data/second-readings/<id>.json. A page whose text layer does
not give the reader file's page text (same lines after whitespace is
collapsed) is listed with a reason and not read; nothing is guessed.
"""
import argparse
import csv
import functools
import hashlib
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
DPIS = (300, 400)
PSM = '3'


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@functools.lru_cache(maxsize=None)
def extract_books():
    return load('extract_books', 'extract-books.py')


def clean(s):
    return s.translate(str.maketrans({'\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\u00ad': ''}))


def squash(s):
    return re.sub(r'\s+', ' ', s).strip()


def reader_lines(text):
    """Non-empty lines of a reader file page, as the creature reader sees them."""
    return [line.strip() for line in text.split('\n') if line.strip()]


def layer_lines(page):
    """Text layer lines with their boxes, in the order get_text('text') gives them,
    read as the reader files are (scripts/extract-books.py: ligature spaces dropped)."""
    out = []
    for line, raw in extract_books().page_lines(page):
        text = clean(raw).strip()
        if text:
            out.append({'text': text, 'bbox': line['bbox']})
    return out


def align(reader, layer):
    """Index of the text layer line for each reader line, or None.

    Lines are matched on their text with whitespace collapsed; only equal runs
    are used, so a reader line is never paired with a different line."""
    found = [None] * len(reader)
    a = [squash(x) for x in reader]
    b = [squash(x['text']) for x in layer]
    for block in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(block.size):
            found[block.a + k] = block.b + k
    return found


def ocr_words(png, scale):
    env = dict(os.environ, OMP_THREAD_LIMIT='1')
    proc = subprocess.run(['tesseract', 'stdin', 'stdout', '-l', 'eng', '--psm', PSM, 'tsv'],
                          input=png, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, timeout=300)
    if proc.returncode:
        raise RuntimeError('OCR failed: ' + proc.stderr.decode()[-300:])
    words = []
    for w in csv.DictReader(io.StringIO(proc.stdout.decode('utf-8')), delimiter='\t', quoting=csv.QUOTE_NONE):
        if w['level'] != '5' or not (w['text'] or '').strip():
            continue
        left, top, width, height = (int(w[k]) * scale for k in ('left', 'top', 'width', 'height'))
        words.append({'text': w['text'].strip(), 'bbox': (left, top, left + width, top + height), 'conf': float(w['conf'])})
    return words


def assign(words, layer):
    """Each OCR word goes to the text layer line whose box holds its centre
    (boxes widened by a quarter of the line height); among several, the line
    whose vertical centre is nearest. Words outside every line are dropped."""
    lines = [[] for _ in layer]
    for word in words:
        x0, y0, x1, y1 = word['bbox']
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        best, distance = None, None
        for i, line in enumerate(layer):
            lx0, ly0, lx1, ly1 = line['bbox']
            pad = (ly1 - ly0) / 4
            if lx0 - pad <= cx <= lx1 + pad and ly0 - pad <= cy <= ly1 + pad:
                d = abs(cy - (ly0 + ly1) / 2)
                if distance is None or d < distance:
                    best, distance = i, d
        if best is not None:
            lines[best].append(word)
    return [sorted(ws, key=lambda w: w['bbox'][0]) for ws in lines]


def read_page(pdf, pdf_page, reader_text):
    """The second reading of one page: per reader line, what each pass read."""
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    with fitz.open(pdf) as document:
        page = document[pdf_page - 1]
        layer = layer_lines(page)
        renders = []
        for dpi in DPIS:
            pix = page.get_pixmap(dpi=dpi, colorspace=fitz.csGRAY, alpha=False)
            renders.append((pix.tobytes('png'), page.rect.width / pix.width))
    reader = reader_lines(reader_text)
    found = align(reader, layer)
    unmatched = sum(1 for f in found if f is None)
    passes = [assign(ocr_words(png, scale), layer) for png, scale in renders]
    lines = []
    for f in found:
        if f is None:
            lines.append(None)
            continue
        lines.append({'read': [' '.join(w['text'] for w in assigned[f]) for assigned in passes],
                      'conf': [round(min((w['conf'] for w in assigned[f]), default=0), 1) for assigned in passes]})
    out = {'pdfPage': pdf_page, 'extractedPageSha256': hashlib.sha256(reader_text.encode('utf-8')).hexdigest(),
           'lines': lines}
    if unmatched:
        out['linesWithoutLayerMatch'] = unmatched
    return out


def parse_pages(spec):
    m = re.fullmatch(r'(\d+)-(\d+)', spec)
    if not m or int(m[1]) > int(m[2]):
        raise SystemExit('--pages takes <first>-<last>')
    return list(range(int(m[1]), int(m[2]) + 1))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--book', required=True)
    parser.add_argument('--pdf', required=True, type=Path)
    parser.add_argument('--pages', required=True)
    parser.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 1))
    parser.add_argument('--root', type=Path, default=SCRIPTS.parent)
    args = parser.parse_args()
    root = args.root
    add_book = load('add_book', 'add-book.py')
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    try:
        pinned = json.loads((root / 'scripts/build/book-toolchain.json').read_text(encoding='utf-8'))
        toolchain = add_book.check_toolchain(pinned, add_book.installed_toolchain())
        source = add_book.registry_record(root, args.book)
        actual = add_book.check_pdf(source, args.pdf, fitz)
    except add_book.Refused as refused:
        raise SystemExit(str(refused))
    book = json.loads((root / 'public/books' / (args.book + '.json')).read_text(encoding='utf-8'))
    pages = parse_pages(args.pages)
    texts = {p['pdfPage']: p['text'] for p in book['pages']}
    missing = [p for p in pages if p not in texts]
    if missing:
        raise SystemExit(f'Pages not in the reader file: {missing[:5]}')
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        results = list(pool.map(read_page, [args.pdf] * len(pages), pages, [texts[p] for p in pages]))
    out = {
        'schemaVersion': 2,
        'kind': 'second-reading',
        'bookId': args.book,
        'generatedBy': 'scripts/second-reading.py',
        'method': {'renderer': f'PyMuPDF {toolchain["pymupdf"]} (MuPDF {toolchain["mupdf"]})', 'dpi': list(DPIS),
                   'colour': 'gray', 'ocr': f'Tesseract {toolchain["tesseract"]}', 'language': 'eng',
                   'languageDataSha256': toolchain['tesseractData']['eng'], 'pageSegmentation': PSM,
                   'assignment': 'word centre inside the text layer line box, widened by a quarter of the line height'},
        'source': {'sha256': actual['sha256'], 'pages': actual['pages']},
        'pages': results,
    }
    target = root / 'src/rules-data/second-readings' / (args.book + '.json')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    without = sum(1 for r in results for l in r['lines'] if l is None)
    print(f'{target.relative_to(root)}: {len(results)} pages, '
          f'{sum(len(r["lines"]) for r in results)} lines, {without} without a text layer match')


if __name__ == '__main__':
    main()

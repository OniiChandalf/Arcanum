"""Add one new sourcebook to the indexed catalogs without rebuilding any other book (IMP-004).

    python3 scripts/add-book.py --book <registry id> --code <short code> --pdf <path> [--dry-run | --reader-only] [--workers N]

Before anything is extracted:
- the installed PyMuPDF/MuPDF, Python and Tesseract (with its English data) must
  match scripts/build/book-toolchain.json;
- the PDF must match the SHA-256, byte size and page count of its record in
  src/rules-data/sourcebook-registry.json; title and edition come from that record;
- the book must not be one of the legacy books in scripts/extract-books.py.

Writes (append-only; see scripts/book_append.py):
- public/books/<id>.json         new reader file, with a `build` provenance block
- public/book-options.json       the book's entries appended; earlier bytes unchanged
- src/book-manifest.json         the book's record appended; earlier bytes unchanged
With --reader-only only the reader file is written: the book's page text for the
structured data builds (creature data, second reading), without catalog entries
and without a manifest record, so the book is not visible in the app; the
reader file is not declared in scripts/build/reference-inputs.json and is not
deployed. A later run without --reader-only adds the entries and the record
(the reader file is then unchanged, if the build code is unchanged).
src/book-classes.json is never written: class tables found in the book are listed
in the report for review instead (DATA-004). Page caches and the report go to
.qa/book-build/<id>/ (not committed). --dry-run writes only there and, for a
legacy book, compares the result with the shipped reader file.

After a real run: review the report, record the new catalog IDs
(node scripts/check-catalog-ids.mjs --record), declare the new and changed
reference files in scripts/build/reference-inputs.json with the sizes and
hashes from the report, update the book's registry record, and run npm run build.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import platform
import re
import subprocess
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


class Refused(Exception):
    pass


def ocr_task(file, idx, destination):
    # Runs in a spawned OCR worker, which can import this script but not
    # extract-books.py by module name.
    return load('extract_books', 'extract-books.py').ocr_page(file, idx, destination)


def installed_toolchain():
    """Versions of the tools that shape the extracted text, as installed now."""
    found = {'python': '.'.join(platform.python_version_tuple()[:2])}
    try:
        import pymupdf
        found['pymupdf'] = pymupdf.__version__
        found['mupdf'] = pymupdf.version[1]
    except ImportError:
        found['pymupdf'] = found['mupdf'] = None
    try:
        version = subprocess.run(['tesseract', '--version'], capture_output=True, text=True, timeout=60)
        match = re.search(r'tesseract\s+v?(\S+)', version.stdout + version.stderr)
        found['tesseract'] = match[1] if match else None
        languages = subprocess.run(['tesseract', '--list-langs'], capture_output=True, text=True, timeout=60)
        folder = re.search(r'"([^"]+)"', languages.stdout + languages.stderr)
        data = Path(folder[1]) / 'eng.traineddata' if folder else None
        found['tesseractData'] = {'eng': sha256_file(data) if data and data.exists() else None}
    except (FileNotFoundError, subprocess.TimeoutExpired):
        found['tesseract'] = None
        found['tesseractData'] = {'eng': None}
    return found


def check_toolchain(pinned, found):
    differences = [f'{key}: pinned {pinned[key]!r}, installed {found.get(key)!r}'
                   for key in ['python', 'pymupdf', 'mupdf', 'tesseract', 'tesseractData'] if pinned[key] != found.get(key)]
    if differences:
        raise Refused('Installed toolchain differs from scripts/build/book-toolchain.json:\n  ' + '\n  '.join(differences)
                      + '\nInstall the pinned versions (see its "install" note) or change the pin in a reviewed commit.')
    return {key: found[key] for key in ['python', 'pymupdf', 'mupdf', 'tesseract', 'tesseractData']}


def registry_record(root, book_id):
    registry = json.loads((root / 'src/rules-data/sourcebook-registry.json').read_text(encoding='utf-8'))
    source = next((s for s in registry['sources'] if s.get('id') == book_id), None)
    if source is None:
        raise Refused(f'{book_id} is not in src/rules-data/sourcebook-registry.json; register the book first')
    if source.get('sourceKind') != 'rulebook-or-supplement' and source.get('edition') != 'index':
        raise Refused(f'{book_id} is not a rulebook record')
    return source


def check_pdf(source, pdf, fitz):
    actual = {'sha256': sha256_file(pdf), 'size': pdf.stat().st_size}
    with fitz.open(pdf) as document:
        actual['pages'] = len(document)
    candidates = [p for p in source.get('pdfs', []) if p.get('sha256') == actual['sha256']]
    if not candidates:
        raise Refused(f'{pdf} (SHA-256 {actual["sha256"]}) is not a registered file of {source["id"]}')
    record = candidates[0]
    for key in ['size', 'pages']:
        if record.get(key) != actual[key]:
            raise Refused(f'{pdf}: {key} {actual[key]} differs from the registry record ({record.get(key)})')
    return actual


def stamp_cache(folder, stamp):
    """Page caches are only reused by the same source file, toolchain and page
    extraction code (scripts/extract-books.py)."""
    folder.mkdir(parents=True, exist_ok=True)
    marker = folder / 'stamp.json'
    text = json.dumps(stamp, sort_keys=True)
    if marker.exists() and marker.read_text() != text:
        raise Refused(f'{folder} was made with another source file, toolchain or extraction code; delete it to extract again')
    marker.write_text(text)


def compare_with_shipped(root, bookfile):
    shipped_path = root / 'public/books' / (bookfile['id'] + '.json')
    if not shipped_path.exists():
        return None
    shipped = json.loads(shipped_path.read_text(encoding='utf-8'))
    pairs = list(zip(shipped['pages'], bookfile['pages']))
    differing = [b['pdfPage'] for a, b in pairs if a['text'] != b['text']]
    whitespace = [b['pdfPage'] for a, b in pairs if a['text'] != b['text'] and a['text'].split() == b['text'].split()]
    return {'shippedPages': len(shipped['pages']), 'builtPages': len(bookfile['pages']),
            'pagesIdentical': len(pairs) - len(differing), 'pagesDiffering': differing,
            'pagesDifferingOnlyInWhitespace': whitespace,
            'entriesOnlyShipped': sorted(set(shipped['entries']) - set(bookfile['entries'])),
            'entriesOnlyBuilt': sorted(set(bookfile['entries']) - set(shipped['entries']))}


def main(argv=None):
    parser = argparse.ArgumentParser(description='Add one registered sourcebook without rebuilding the others.')
    parser.add_argument('--book', required=True, help='registry id, e.g. monster-manual-iii')
    parser.add_argument('--code', required=True, help='short code shown on the book card, e.g. MM3')
    parser.add_argument('--pdf', required=True, type=Path)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--reader-only', action='store_true',
                        help='write only public/books/<id>.json: no catalog entries, no manifest record')
    parser.add_argument('--workers', type=int, default=min(8, os.cpu_count() or 1))
    parser.add_argument('--root', type=Path, default=SCRIPTS.parent, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if args.dry_run and args.reader_only:
        raise Refused('--dry-run and --reader-only exclude each other')
    root = args.root.resolve()
    if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', args.book):
        raise Refused('--book must be a registry id (lowercase words joined by hyphens)')
    if not re.fullmatch(r'[A-Za-z0-9]{1,8}', args.code):
        raise Refused('--code must be 1 to 8 letters or digits')

    pinned = json.loads((root / 'scripts/build/book-toolchain.json').read_text(encoding='utf-8'))
    toolchain = check_toolchain(pinned, installed_toolchain())

    extractor = load('extract_books', 'extract-books.py')
    builder = load('build_books', 'build-books.py')
    appender = load('book_append', 'book_append.py')
    fitz = extractor.fitz

    source = registry_record(root, args.book)
    if source['id'] != extractor.slug(source['title']):
        raise Refused(f'Registry id {source["id"]} is not the slug of its title {source["title"]!r}')
    legacy = {extractor.slug(title) for _, title, _, _ in extractor.BOOKS}
    if args.book in legacy and not args.dry_run:
        raise Refused(f'{args.book} was built by the legacy all-books builder; add-book.py never rebuilds it '
                      '(use --dry-run to compare a fresh extraction with the shipped file)')
    pdf = args.pdf.resolve()
    actual = check_pdf(source, pdf, fitz)

    work = root / '.qa/book-build' / args.book
    folder = work / ('pages-' + actual['sha256'][:12])
    stamp_cache(folder, {'source': actual, 'toolchain': toolchain,
                         'extractor': sha256_file(SCRIPTS / 'extract-books.py')})
    pending = []
    toc, count, pages = extractor.extract_pages(pdf, folder, pending)
    extractor.run_ocr(pending, workers=max(1, args.workers), task=ocr_task)
    book = extractor.paginate({'id': source['id'], 'title': source['title'], 'code': args.code,
                               'edition': source['edition'], 'toc': toc, 'pages': pages, 'pdfPages': count,
                               'duplicates': []})
    equipment = json.loads((root / 'src/equipment.json').read_text(encoding='utf-8'))
    built = builder.assemble_book(book, equipment, include_classes=False, optional_page_keys=('confidence',))

    code_files = ['add-book.py', 'book_append.py', 'build-books.py', 'catalog_dedupe.py', 'extract-books.py']
    provenance = {'method': 'scripts/add-book.py (per-book, append-only)',
                  'source': {'registryId': source['id'], **actual},
                  'toolchain': toolchain,
                  'code': {'scripts/' + name: sha256_file(SCRIPTS / name) for name in code_files}}
    bookfile = {**built['bookfile'], 'build': provenance}
    manifest = {**built['manifest'], 'build': provenance}
    options = built['options']

    ocr = sorted(({'pdfPage': p['pdfPage'], 'confidence': p.get('confidence')} for p in bookfile['pages'] if p['ocr']),
                 key=lambda p: (p['confidence'] is None, p['confidence'] or 0, p['pdfPage']))
    report = {'book': source['id'], 'title': source['title'], 'edition': source['edition'], 'code': args.code,
              'dryRun': args.dry_run, 'readerOnly': args.reader_only, 'source': actual, 'toolchain': toolchain,
              'counts': manifest['counts'], 'pdfPages': count, 'ocrPages': manifest['ocrPages'],
              'pageOffset': book['pageOffset'], 'ocrConfidence': ocr,
              'collapsedDuplicates': built['collapsed'],
              'classCandidates': [{'id': c['id'], 'name': c['name'], 'pdfPage': c['pdfPage'], 'levels': c['maxLevel']}
                                  for c in built['classes']],
              'newIds': [e['id'] for e in options], 'files': []}

    book_text = appender.dumps(bookfile)
    if args.dry_run:
        out = work / 'dry-run'
        out.mkdir(parents=True, exist_ok=True)
        appender.write_atomic(out / 'book.json', book_text)
        appender.write_atomic(out / 'options.json', appender.dumps(options))
        appender.write_atomic(out / 'manifest.json', appender.dumps(manifest))
        report['comparison'] = compare_with_shipped(root, bookfile)
    elif args.reader_only:
        book_path = root / 'public/books' / (source['id'] + '.json')
        book_action = appender.add_file(book_path.read_text(encoding='utf-8') if book_path.exists() else None, book_text)
        if book_action != 'NOOP':
            book_path.parent.mkdir(parents=True, exist_ok=True)
            appender.write_atomic(book_path, book_text)
        data = book_text.encode('utf-8')
        report['files'].append({'path': str(book_path.relative_to(root)), 'action': book_action,
                                'size': len(data), 'sha256': sha256_bytes(data)})
    else:
        options_path = root / 'public/book-options.json'
        manifest_path = root / 'src/book-manifest.json'
        book_path = root / 'public/books' / (source['id'] + '.json')
        options_text = options_path.read_text(encoding='utf-8')
        existing_ids = {e['id']: e.get('bookId') for e in json.loads(options_text)}
        compendium = root / 'public/compendium.json'
        if compendium.exists():
            for entry in json.loads(compendium.read_text(encoding='utf-8')):
                existing_ids.setdefault(entry['id'], None)
        clashes = [e['id'] for e in options if e['id'] in existing_ids and existing_ids[e['id']] != source['id']]
        if clashes:
            raise Refused('New entry IDs already belong to other content: ' + ', '.join(clashes[:10]))
        book_action = appender.add_file(book_path.read_text(encoding='utf-8') if book_path.exists() else None, book_text)
        options_action, new_options = appender.append_array(options_text, options, lambda e: e.get('bookId') == source['id'])
        manifest_action, new_manifest = appender.append_array(manifest_path.read_text(encoding='utf-8'), [manifest],
                                                              lambda m: m.get('id') == source['id'])
        # The manifest is written last: it is what makes the book visible in the app.
        for path, action, text in [(book_path, book_action, book_text), (options_path, options_action, new_options),
                                   (manifest_path, manifest_action, new_manifest)]:
            if action != 'NOOP':
                path.parent.mkdir(parents=True, exist_ok=True)
                appender.write_atomic(path, text)
            data = text.encode('utf-8')
            report['files'].append({'path': str(path.relative_to(root)), 'action': action,
                                    'size': len(data), 'sha256': sha256_bytes(data)})
    work.mkdir(parents=True, exist_ok=True)
    appender.write_atomic(work / 'report.json', json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    summary = {k: report[k] for k in ['book', 'dryRun', 'readerOnly', 'counts', 'pdfPages', 'ocrPages']}
    summary['collapsedDuplicates'] = len(report['collapsedDuplicates'])
    summary['classCandidates'] = len(report['classCandidates'])
    summary['files'] = [f'{f["action"]} {f["path"]}' for f in report['files']]
    print(json.dumps(summary, ensure_ascii=False))
    print('Report:', work / 'report.json')
    return report


if __name__ == '__main__':
    try:
        main()
    except Refused as error:
        print('Refused:', error, file=sys.stderr)
        sys.exit(2)
    except Exception as error:
        # book_append.AppendError is loaded by path, so it is matched by name here.
        if type(error).__name__ == 'AppendError':
            print('Refused:', error, file=sys.stderr)
            sys.exit(2)
        raise

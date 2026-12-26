"""Page text of a registered official errata document, for quotes and errata operations.

    python3 scripts/add-errata.py --book <registry id> --errata <errata id> --archive <path to the archive>

The official errata come as members of the collected errata archive
(3ECollectedErrata.ZIP). An errata record in src/rules-data/sourcebook-registry.json
(the `errata` list of its book) names the archive SHA-256, the member and the
member SHA-256. Before anything is extracted:
- the installed PyMuPDF/MuPDF, Python and Tesseract must match
  scripts/build/book-toolchain.json (as for scripts/add-book.py);
- the archive and its member must match their registered SHA-256.

Writes public/books/<errata id>.json: the page text of the errata PDF, read
like the reader files of the books (scripts/extract-books.py: text from the
character boxes, ligatures expanded), with a `build` provenance block. Like a
reader-only book it has no catalog entries and no manifest record and is not
declared as a build reference, so it is not deployed. Quotes cite it as
{"bookId": "<errata id>", "pdfPage": n, "extractedPageSha256": ...}; the
preflight checks them like any other quote. An existing file with other content
is never overwritten.
"""
import argparse
import hashlib
import importlib.util
import json
import sys
import tempfile
import zipfile
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main(argv=None):
    parser = argparse.ArgumentParser(description='Page text of a registered official errata document.')
    parser.add_argument('--book', required=True, help='registry id of the book the errata belong to')
    parser.add_argument('--errata', required=True, help='errata id in that book record, e.g. mm3-2006-errata')
    parser.add_argument('--archive', required=True, type=Path)
    parser.add_argument('--root', type=Path, default=SCRIPTS.parent, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    root = args.root.resolve()
    add_book = load('add_book', 'add-book.py')
    extractor = load('extract_books', 'extract-books.py')
    fitz = extractor.fitz
    Refused = add_book.Refused

    pinned = json.loads((root / 'scripts/build/book-toolchain.json').read_text(encoding='utf-8'))
    toolchain = add_book.check_toolchain(pinned, add_book.installed_toolchain())
    source = add_book.registry_record(root, args.book)
    record = next((e for e in source.get('errata', []) if e.get('id') == args.errata), None)
    if record is None:
        raise Refused(f'{args.errata} is not an errata record of {args.book}')
    for key in ['sha256', 'archiveSha256', 'member']:
        if not record.get(key):
            raise Refused(f'The errata record {args.errata} has no {key}')
    archive_sha = add_book.sha256_file(args.archive)
    if archive_sha != record['archiveSha256']:
        raise Refused(f'{args.archive} (SHA-256 {archive_sha}) is not the registered archive of {args.errata}')
    with zipfile.ZipFile(args.archive) as archive:
        names = [n for n in archive.namelist() if n.rsplit('/', 1)[-1] == record['member']]
        if len(names) != 1:
            raise Refused(f'The archive has {len(names)} members named {record["member"]}')
        data = archive.read(names[0])
    member_sha = hashlib.sha256(data).hexdigest()
    if member_sha != record['sha256']:
        raise Refused(f'Member {record["member"]} (SHA-256 {member_sha}) differs from the errata record')

    with tempfile.TemporaryDirectory() as scratch:
        pdf = Path(scratch) / record['member']
        pdf.write_bytes(data)
        with fitz.open(pdf) as document:
            pages = [{'pdfPage': i + 1, 'printedPage': i + 1, 'text': extractor.clean(extractor.page_text(page))}
                     for i, page in enumerate(document)]
    if any(len(''.join(p['text'].split())) < 50 for p in pages):
        raise Refused('An errata page has almost no text layer; OCR of errata documents is not supported')
    code_files = ['add-errata.py', 'add-book.py', 'extract-books.py']
    errata_file = {
        'id': args.errata, 'kind': 'errata-document', 'bookId': args.book, 'title': record.get('title'),
        'pages': pages,
        'build': {'method': 'scripts/add-errata.py',
                  'source': {'archiveSha256': archive_sha, 'member': record['member'], 'sha256': member_sha,
                             'size': len(data), 'pages': len(pages)},
                  'toolchain': toolchain,
                  'code': {'scripts/' + name: add_book.sha256_file(SCRIPTS / name) for name in code_files}},
    }
    text = json.dumps(errata_file, ensure_ascii=False, indent=1) + '\n'
    target = root / 'public/books' / (args.errata + '.json')
    if target.exists():
        existing = json.loads(target.read_text(encoding='utf-8'))
        # The same page text from the same member: nothing changes, even when
        # the extraction code changed since (its quotes stay valid). The file
        # keeps the provenance it was made with.
        if existing.get('pages') == pages and existing.get('build', {}).get('source') == errata_file['build']['source']:
            print(f'NOOP {target.relative_to(root)}')
            return
        raise Refused(f'{target.relative_to(root)} exists with different content; it is not rebuilt in place')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')
    print(f'ADD {target.relative_to(root)}: {len(pages)} pages')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        if type(error).__name__ == 'Refused':
            print('Refused:', error, file=sys.stderr)
            sys.exit(2)
        raise

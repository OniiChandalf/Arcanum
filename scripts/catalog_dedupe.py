"""Collapse entries that share an ID, and report what was dropped (IMP-003).

build-books.py builds IDs as bookId-kind-slug(name). Two headings with the same
name and kind in one book give the same ID. The builder keeps one entry per ID,
the one with the longest text (unchanged behaviour), but every dropped entry is
now returned so it is printed and recorded in src/book-manifest.json as
`collapsedDuplicates`. scripts/check-catalog-ids.mjs fails the build until each
collapse is given distinct IDs or acknowledged after review.
No third-party imports: this module is tested without PyMuPDF.
"""


def collapse_duplicates(entries):
    unique = {}
    dropped = {}
    for e in entries:
        current = unique.get(e['id'])
        if current is None:
            unique[e['id']] = e
            continue
        # Same choice as before: a strictly longer text replaces the kept entry.
        keep, other = (e, current) if len(e['text']) > len(current['text']) else (current, e)
        unique[e['id']] = keep
        dropped.setdefault(e['id'], []).append(other)
    report = [{'id': i,
               'kept': {'name': unique[i]['name'], 'kind': unique[i]['kind'], 'pdfPage': unique[i]['pdfPage']},
               'dropped': [{'name': d['name'], 'kind': d['kind'], 'pdfPage': d['pdfPage']} for d in ds]}
              for i, ds in dropped.items()]
    return unique, report


if __name__ == '__main__':
    import json
    import sys
    kept, report = collapse_duplicates(json.load(sys.stdin))
    json.dump({'keptIds': list(kept), 'report': report}, sys.stdout)

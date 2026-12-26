"""Write a small synthetic errata archive for the add-errata tests.

No book content: every line is invented test text. The archive holds the
errata PDF (two pages with a text layer, or with --empty-page a second page
without text) and an unrelated member.
"""
import sys
import zipfile

import pymupdf

LINES = [
    ['Synthetic Bestiary Errata', 'When the text within a product contradicts itself, this invented policy applies.',
     'Page 4: Gray Testling', 'Changes to the stat block for the gray testling:', 'Initiative: +3'],
    ['Page 5: Testing Focus', 'The feat gives a +2 bonus on synthetic checks, not +1 as indicated.',
     'This line only gives the page enough text to count as a text layer.'],
]


def main(archive_path, member, empty_page=False):
    doc = pymupdf.open()
    for i, lines in enumerate(LINES):
        page = doc.new_page(width=612, height=792)
        if empty_page and i == 1:
            continue
        y = 80
        for line in lines:
            page.insert_text((60, y), line, fontsize=10)
            y += 14
    pdf = doc.tobytes(garbage=4, deflate=True, no_new_id=True)
    with zipfile.ZipFile(archive_path, 'w') as archive:
        info = zipfile.ZipInfo('errata/' + member, date_time=(2006, 7, 12, 0, 0, 0))
        archive.writestr(info, pdf)
        archive.writestr(zipfile.ZipInfo('errata/Other_Errata.pdf', date_time=(2006, 7, 12, 0, 0, 0)), b'not a pdf')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--empty-page' in sys.argv[3:])

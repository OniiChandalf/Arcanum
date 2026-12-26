"""Write a small synthetic sourcebook PDF for the add-book tests.

No book content: every line is invented test text. Pages:
1 title page with filler text
2 an invented creature with classic stat block labels (typed `monster`)
3 an invented feat with a [General] tag (typed `feat`)
4 an image-only page, so the build has to OCR it
5 two headings with the same name (a collapsed duplicate)
Printed page numbers in the footers are PDF page + 2.
"""
import sys

import pymupdf

FILLER = ('This synthetic paragraph exists only to give the page a real text layer for the extraction tests. '
          'It describes nothing from any published book and carries no rules. ')


def body(page, lines, y=110, size=9):
    for line in lines:
        page.insert_text((60, y), line, fontsize=size)
        y += 12
    return y


def footer(page, number):
    page.insert_text((300, 770), str(number), fontsize=9)


def main(path):
    doc = pymupdf.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 80), 'SYNTHETIC BESTIARY', fontsize=20)
    body(page, [FILLER[:95], FILLER[95:], FILLER[:95], FILLER[95:]])
    footer(page, 3)

    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 80), 'GRAY TESTLING', fontsize=14)
    body(page, ['Medium Magical Beast',
                'Hit Dice: 4d10+8 (30 hp)',
                'Initiative: +2',
                'Speed: 30 ft. (6 squares)',
                'Armor Class: 15 (+2 Dex, +3 natural), touch 12, flat-footed 13',
                'Base Attack/Grapple: +4/+6',
                'Attack: Bite +6 melee (1d6+2)',
                'Full Attack: Bite +6 melee (1d6+2)',
                'Space/Reach: 5 ft./5 ft.',
                'Saves: Fort +6, Ref +6, Will +1',
                'Abilities: Str 14, Dex 15, Con 14, Int 2, Wis 10, Cha 6',
                'Challenge Rating: 3',
                'A gray testling is an invented creature used only by automated tests.',
                FILLER[:95], FILLER[95:]], y=100)
    footer(page, 4)

    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 80), 'TESTING FOCUS [GENERAL]', fontsize=12)
    body(page, ['You are unusually good at being tested.',
                'Prerequisite: Base attack bonus +1.',
                'Benefit: You gain a +1 bonus on synthetic checks.',
                'Normal: Without this feat, synthetic checks get no bonus.',
                FILLER[:95], FILLER[95:]], y=100)
    footer(page, 5)

    # An image-only page: render text on a scratch page and place it as a picture.
    scratch = pymupdf.open()
    source = scratch.new_page(width=612, height=792)
    source.insert_text((60, 120), 'IMAGE ONLY PAGE', fontsize=24)
    source.insert_text((60, 170), 'This page has no text layer and must be read by OCR.', fontsize=14)
    source.insert_text((300, 770), '6', fontsize=12)
    picture = source.get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
    page = doc.new_page(width=612, height=792)
    page.insert_image(page.rect, pixmap=picture)

    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 80), 'COMBAT', fontsize=14)
    y = body(page, ['A first combat section about invented tactics, long enough to count as a rules entry.',
                    FILLER[:95], FILLER[95:]], y=100)
    page.insert_text((60, y + 30), 'COMBAT', fontsize=14)
    body(page, ['A second, longer combat section with the same heading, which collapses into the first ID.',
                FILLER[:95], FILLER[95:], FILLER[:95]], y=y + 50)
    footer(page, 7)

    doc.set_toc([[1, 'Gray Testling', 2], [1, 'Testing Focus', 3], [1, 'Combat', 5]])
    # Fixed metadata and no compression randomness: the same bytes on every run.
    doc.set_metadata({'title': 'Synthetic Bestiary', 'producer': 'arcanum tests', 'creator': 'arcanum tests',
                      'creationDate': "D:20261225000000Z", 'modDate': "D:20261225000000Z"})
    doc.save(path, garbage=4, deflate=True, no_new_id=True)


if __name__ == '__main__':
    main(sys.argv[1])

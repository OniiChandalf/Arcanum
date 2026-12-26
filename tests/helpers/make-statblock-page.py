"""An invented one-page PDF with a classic stat block and a column of prose,
for the second reading tests (tests/second-reading.test.js). Not book text."""
import sys

import pymupdf as fitz

BLOCK = ['TEST BEAST', 'Large Magical Beast', 'Hit Dice: 3d10+12 (28 hp)', 'Initiative: +0',
         'Speed: 30 ft. (6 squares), burrow 20 ft.', 'Armor Class: 18 (-1 size, +9 natural), touch 9, flat-footed 18',
         'Base Attack/Grapple: +3/+12', 'Attack: Bite +7 melee (2d6+7 plus 1d4 acid)',
         'Special Qualities: Darkvision 60 ft., low-light vision, tremor-', 'sense 60 ft.',
         'Saves: Fort +6, Ref +3, Will +2', 'Abilities: Str 21, Dex 10, Con 17, Int 1, Wis 13, Cha 6']
PROSE = ['An invented creature for a test page,', 'printed beside the stat block in a', 'second column of plain text.']

document = fitz.open()
page = document.new_page(width=612, height=792)
for k, line in enumerate(BLOCK):
    page.insert_text((54, 72 + 11 * k), line, fontsize=8.5, fontname='tiro')
for k, line in enumerate(PROSE):
    page.insert_text((320, 72 + 11 * k), line, fontsize=9, fontname='tiro')
document.save(sys.argv[1])

# Arcanum 3.5

A private browser character companion inspired by D&D Beyond, built for D&D 3.5 and the supplied rulebook collection. It works alongside Roll20, Discord, and RPGSounds.

## Play

Create a character or try the fifth-level example wizard. Combat, Spells & powers, Skills, Features & feats, Inventory, and Notes save in the current browser. Export a character or a complete backup to transfer it between devices.

Sourcebooks contains all 35 uploaded PDFs as 34 distinct sources: the two copies of Races of Stone are combined. Search the extracted text of all 7,144 pages, navigate printed and PDF page numbers, and open a rule's source page from the sheet. Scanned books use OCR; artwork and the original page layout are not reproduced. The three supplied indexes provide references; an index does not supply the full rules of other books it mentions.

Enable or disable books to control builder and picker options. Disabling a source preserves existing character choices. Spell pickers prefer Spell Compendium revisions, while older descriptions remain searchable. Arms and Equipment Guide, Monsters of Faerûn, Savage Species, and Epic Level Handbook are marked as 3.0 sources for conversion review.

## Character mechanics

- Core and sourcebook races; ability changes, size, speed, selected racial skills, level adjustment, and Warforged body feats and natural-healing restrictions.
- Core, additional base, and prestige classes with extracted hit dice, skills, BAB, saves, features, and available casting tables. Manually checked repairs cover Dragonfire Adept, Incantatrix, and Eldritch Disciple.
- Historical skill budgets, multiclass and cross-class rank limits, Able Learner costs, and skill tricks purchased with two skill points.
- Prepared, spontaneous, and retrieved spell resources, bonus slots, minimum ability scores, separate DC abilities, multiclass casting advancement, and one-click addition of available whole-class spell lists.
- Warlock and Dragonfire Adept invocation grades and counts, at-will damage rolls, breath DC, and source-linked invocation choices.
- Psion, Psychic Warrior, Wilder, War Mind, Ardent, Lurk, and Divine Mind powers and shared power-point pools, discipline choices, learned-power limits, augmentation spending, racial points, and manual pool overrides.
- Source-linked feats, domains, mantles, variants, templates, monsters, equipment, and magic items. Equipped item bonuses obey typed stacking where an unconditional bonus could be extracted.
- Healing Belt, Anklet of Translocation, and Belt of Battle charge tracking; Healing Belt dice rolls; daily resets, HP, conditions, effects, resources, and rolls copied for Discord.
- Selected class/feat combinations, Swashbuckler finesse and insightful strike, conditional precision-damage rolls, and epic attack/save bonuses after character level 20.

Reference availability, selectable choices, and automatic calculations are different coverage levels. The application does not automatically enforce every prerequisite or resolve every situational rule. Domains and specialist slots, advanced learning and school restrictions, metamagic, retrieved/known-spell limits, mantle powers and auras, racial Hit Dice and monster classes, shapeshifting, flight/load interactions, equipment slot conflicts, encounter-dependent bonuses, and many class/feat/item effects require source review and manual effects or trackers. Divine Mind's printed low-level point table conflicts with its prose; the sheet documents its table-based calculation and offers an override. See `RULES-COVERAGE.md` for per-book imports.

Characters and custom content have no server database, account sync, shared party state, or automatic Roll20/Discord connection. Clearing browser storage removes local saves. Existing saves retain their format and entry identifiers.

## Sources and rights

The Revised 3.5 SRD, including psionics, is covered by `public/OPEN-GAME-LICENSE.txt`. Uploaded sourcebooks retain their respective owners' rights and are not designated Open Game Content. The site remains owner-private. Uploaded PDFs, credentials, OCR caches, and temporary QA files are excluded from the source repository and deployment.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
```

React and Vite provide the interface. `src/rules.js` holds sheet calculations, `src/book-mechanics.js` contains curated additions, and `src/book-panels.jsx` and `src/books.jsx` provide sourcebook workflows. The 40 mathematical, import, and source-integrity tests run with Node's test runner. Browser QA covers character creation, levels, spells, powers, charges, export/import, source controls, reference pages, and mobile layouts.

The import pipeline uses the provided PDFs in `upload/`, PyMuPDF, Tesseract OCR, and Beautiful Soup for the SRD transcription. Regenerate uploaded content with:

```sh
python scripts/extract-books.py
python scripts/build-books.py
python scripts/enrich-books.py
```

The extractor caches page text and geometry in `.qa/books-v2`. Rebuild before enrichment: enrichment adds verified repairs, spell lists, race definitions, and psionic resource columns. `scripts/build-compendium.py` reads `.sources/srd` (the olimot/srd-v3.5 transcription); run `scripts/add-psionic-srd.py` afterward to add the psionic SRD records and class tables. Only generated text, option indexes, and mechanical data are deployed.

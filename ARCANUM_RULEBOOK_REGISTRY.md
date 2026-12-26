# Sourcebook registry

2026-10-30: 37 original PDF assets, 36 distinct references, 34 indexed sources. Every asset returned authenticated HEAD 200, matching byte count and stored checksum metadata. The PHB was also downloaded and its full SHA-256 verified. Other PDFs were not completely downloaded or mechanically reviewed in this audit.

Machine-readable catalog: `src/rules-data/sourcebook-registry.json`. Edition values are inherited catalog declarations pending individual title/edition review. Index is a reference category, not an edition. No source is identified as Pathfinder in this supplied catalog; this is not a claim about uninspected Library files. No separate errata input has been identified.

| Source | Catalog edition | PDF assets | Pages | Indexed / OCR pages | Source verification this milestone |
|---|---|---:|---:|---|---|
| Book of Exalted Deeds | 3.5 | 1 | 197 | yes / 2 | not established |
| Complete Adventurer | 3.5 | 1 | 204 | yes / 10 | not established |
| Complete Arcane | 3.5 | 1 | 207 | yes / 5 | not established |
| Complete Champion | 3.5 | 1 | 162 | yes / 7 | not established |
| Complete Divine | 3.5 | 1 | 204 | yes / 7 | not established |
| Complete Mage | 3.5 | 1 | 159 | yes / 3 | not established |
| Complete Psionic | 3.5 | 1 | 158 | yes / 2 | not established |
| Complete Scoundrel | 3.5 | 1 | 158 | yes / 3 | not established |
| Complete Warrior | 3.5 | 1 | 171 | yes / 6 | not established |
| Arms and Equipment Guide | 3.0 | 1 | 161 | yes / 3 | not established |
| Monsters of Faerûn | 3.0 | 1 | 98 | yes / 98 | not established |
| Full Spell Index | index | 1 | 55 | yes / 0 | not established |
| Prestige Class Index | index | 1 | 137 | yes / 0 | not established |
| Dragon Magic | 3.5 | 1 | 158 | yes / 158 | not established |
| Dungeon Master's Guide II | 3.5 | 1 | 286 | yes / 7 | not established |
| Dungeon Master's Guide | 3.5 | 1 | 332 | yes / 14 | not established |
| Eberron Campaign Setting | 3.5 | 1 | 326 | yes / 19 | not established |
| Feat Index | index | 1 | 102 | yes / 0 | not established |
| Kobold Quarterly 1 | 3.5 | 1 | 34 | PDF only | not established |
| Magic Item Compendium | 3.5 | 1 | 297 | yes / 7 | not established |
| Miniatures Handbook | 3.5 | 1 | 193 | PDF only | not established |
| Monster Manual | 3.5 | 1 | 334 | yes / 2 | not established |
| Monster Manual II | 3.0 (verified) | 1 | 238 | registered only (25 Dec 2026) | edition only |
| Monster Manual III | 3.5 (declared) | 1 | 242 | reader file only (26 Dec 2026; structured creature data, not in the app) | not established |
| Monster Manual IV | 3.5 (declared) | 1 | 226 | registered only (25 Dec 2026) | not established |
| Monster Manual V | 3.5 (declared) | 1 | 226 | registered only (25 Dec 2026) | not established |
| Player's Guide to Faerûn | 3.5 | 1 | 204 | yes / 194 | not established |
| Player's Handbook | 3.5 | 1 | 330 | yes / 3 | eight prerequisite definitions only |
| Player's Handbook II | 3.5 | 1 | 222 | yes / 4 | not established |
| Races of Destiny | 3.5 | 1 | 201 | yes / 2 | not established |
| Races of Eberron | 3.5 | 1 | 191 | yes / 191 | not established |
| Races of Stone | 3.5 | 2 | 211 | yes / 3 | not established |
| Races of the Dragon | 3.5 | 1 | 166 | yes / 6 | not established |
| Races of the Wild | 3.5 | 1 | 194 | yes / 8 | not established |
| Rules Compendium | 3.5 | 1 | 162 | yes / 5 | not established |
| Savage Species | 3.0 | 1 | 224 | yes / 2 | not established |
| Spell Compendium | 3.5 | 1 | 286 | yes / 8 | not established |
| Stormwrack | 3.5 | 1 | 222 | yes / 5 | not established |
| Draconomicon | 3.5 | 1 | 305 | yes / 13 | not established |
| Epic Level Handbook | 3.0 | 1 | 320 | yes / 320 | not established |

**25 Dec 2026, Monster Manual II–V.** Registered for the structured monster data milestone (owner decision C of `ARCANUM_MONSTER_IMPORT_REVIEW.md`) with the SHA-256, byte size and page count measured on the owner's PDFs in that review. They are not uploaded to the private PDF store, not in `src/book-pdfs.json`, not indexed and contribute no catalog entries yet. Monster Manual II is recorded as D&D 3.0 (`editionStatus` VERIFIED: © 2002 and the 3.0 stat block); III–V as 3.5 DECLARED pending edition review (III states it uses the v.3.5 revision; IV and V only by their stat block format). Official errata from the collected errata archive (`3ECollectedErrata.ZIP`, SHA-256 `7434bcc9…`) are registered by member name and hash for the Monster Manual (v.3.5, 02/17/2006, added to its existing record), Monster Manual II (02/06/2006) and Monster Manual III (07/12/2006); none is applied to data yet. The archive has no Monster Manual IV or V errata and a web search found none. The D&D v.3.5 Accessory Update Booklet (2003), which updates Monster Manual II, has not been retrieved (SRC-007). The two errata families disagree on whether the stat block or the text wins (CRE-002). Books are added to the index one at a time with `scripts/add-book.py` (IMP-004).

**26 Dec 2026, Monster Manual III reader file.** For the structured creature data only, `scripts/add-book.py --reader-only` wrote `public/books/monster-manual-iii.json` (242 pages, 3 by OCR) with its build provenance. The book has no catalog entries and no manifest record, and the reader file is not declared in `scripts/build/reference-inputs.json`: it is not visible in the app and not deployed. A later full `add-book.py` run adds the entries and the record and leaves the reader file as it is, as long as the build code is unchanged. The extraction drops the space glyphs this PDF puts inside its ligatures (SRC-009).

**26 Dec 2026, Monster Manual III errata document and creature data.** `scripts/add-errata.py` read the registered errata `mm3-2006-errata` (MM3_Errata07122006.pdf from the official collected errata archive, archive and member SHA-256 checked against the registry record) into `public/books/mm3-2006-errata.json` (7 pages, page text only, like a reader-only book: not declared as a build reference, not deployed). The Monster Manual III creature data applies it (`ARCANUM_CREATURE_DATA.md`, Errata documents); the preflight checks the file against the record. The owner's PDF carries an older version of these errata (02/06/2006) on PDF pages 226–232, which is not used. The reader file was rebuilt the same day for SRC-010 (38 pages without the zero-width letter spaces).

The duplicate Races of Stone files remain separate assets linked to one source. Miniatures Handbook and Kobold Quarterly 1 are PDF-only. Index entries do not provide all referenced books. Original source rights remain unchanged; existing SRD material has its separately stored OGL.

Stage semantics: extracted = text available; structural = IDs/page references parse and resolve; source verified = explicit reviewed scope; mechanically implemented = executable supported behavior; automatically tested = named tests run; integrated = consumed by the actual application. These stages are not interchangeable.

Conflicts and updates are recorded by exact source and affected rules in ARCANUM_RULES_ISSUES.md. Existing global Spell Compendium preference is documented as a legacy policy to replace with scoped precedence; it is not an endorsement of a universal newer-book-wins rule.

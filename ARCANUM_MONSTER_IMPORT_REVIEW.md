# Arcanum 3.5 · Architecture review before the Monster Manual II–V imports

Review date: 24 December 2026. Reviewed commit: `main` at `10907e7` (after PR #20, natural attacks). Requested by the owner through the project coordinator: check whether the import pipeline, data model, source references, rules engine and saved characters can carry an import of Monster Manual II to V, and what has to change first. No book was imported, nothing was merged or deployed.

## Decision

| Question | Verdict | Main reason |
| --- | --- | --- |
| A. Add Monster Manual II–V as **PDF-only** sourcebooks (reader, download, no search, no entries) | **Ready after registration**, low risk | Uses the existing PDF path (`src/book-pdfs.json`, registry record, R2 upload). No catalog regeneration, no change to existing data. Same status as Miniatures Handbook today. |
| B. Add them as **indexed reference books** (page search, Compendium monster entries) with the current pipeline | **NOT READY — corrections required** | The monster recognizer finds 3 of about 102 stat blocks in MM V and none in an OCR sample of MM IV. MM IV has no text layer. Building one more book regenerates every book, which is not byte-reproducible and would invalidate the fingerprints of all verified rules records. Same-name entries are dropped silently. |
| C. **Structured monster data** (stat blocks as data for a DM combat tracker, companions, wild shape, summons) | **NOT READY — foundational work required** | There is no creature data model. The signed import pipeline only has a feat schema and its measured capacity does not fit thousands of records. Monster Manual II is a D&D 3.0 book. |

The owner should first decide which of A, B and C an "import" of Monster Manual II–V is meant to deliver (see the recommendations). A can be done any time. B needs the P0 and P1 items below. C additionally needs the P2 items and should get its own independent review once a creature schema is drafted.

**Owner decision (25 Dec 2026): C, structured monster data.** The import is to deliver stat blocks as data. Per this review that needs, in order: the remaining P0 items (2 per-book append-only build, 4 registration with MM II marked 3.0), the creature schema and checks (10, 11), the Monster Manual I pilot against the SRD (12) and the verification-path decision (13), before any of MM II–V is imported. P1 items 6 and 7 (format-specific recognizers, MM IV OCR handling) are prerequisites for extracting MM II–V stat blocks. Not started here: the coordinator plans this as its own milestone.

**Status 26 Dec 2026: items 10–13 done for the Monster Manual** (`ARCANUM_CREATURE_DATA.md`). Item 13 was decided as recommended (generated, reviewed data files with page fingerprints; owner rule of 26 Dec 2026 that a recommendation is carried out unless the owner is technically needed). The 3.0 parser of item 10 is not built yet (Monster Manual II). The independent review of the schema and verification path was done the same day (report `reviews/PR35_CREATURE_DATA_REVIEW.md` in the project files): approach sound, merge findings fixed; its architecture items A1–A6 must be settled before Monster Manual II–V are imported (`ARCANUM_RULES_ISSUES.md`, CRE-007).

## What was examined

- The project documents: master plan, progress, rules coverage, issues, source and rulebook registries, D&D Beyond gap analysis, the earlier import audits (Version 21, 21D, 21H, 21K readiness) and the build packaging contract.
- Code: `scripts/extract-books.py`, `scripts/build-books.py`, `scripts/enrich-books.py`, `scripts/import-rulebooks.py`, `scripts/rule-import/*` (signed pipeline), `scripts/validate-rules-data.mjs` (build preflight), `scripts/build/*` (packaging allowlist), `worker/content.js`, `src/rules.js` (catalog merge, source gating, class lookup, import validation), `src/main.jsx` (catalog loading, browser storage), `src/books.jsx`, `src/book-panels.jsx`, `src/engine/natural-attacks.js`.
- The catalog as shipped: `public/book-options.json` (15,017 entries, 620 of kind `monster`), `public/compendium.json` (1,797 SRD entries, 257 of kind `monster`), `public/books/monster-manual.json`.
- The owner's PDFs of Monster Manual I–V, copied read-only from the owner's rulebook folder into the review container. Nothing was written to that folder, no book content was sent to an outside service, and no derived book content was committed. Monster Manual I is byte-identical to the registered file (SHA-256 `a8ba647a…3ed6`).
- A **dry run** of the repository's own extraction code on each PDF (`extract_text` from `extract-books.py`, then `extract_options` and the ID de-duplication from `build-books.py`), writing only to a scratch directory. On Monster Manual I the dry run reproduces exactly the 321 `monster` entries in the shipped catalog, so its numbers for the other books are what the current pipeline would produce. For Monster Manual IV, 20 pages (PDF pp. 20–39) were run through the repository's own OCR routine (`ocr_page`, Tesseract 5.3.4).

## Source facts for Monster Manual I–V

| Book | PDF pages | Text layer | Stat block format | Edition evidence | In registry |
| --- | ---: | --- | --- | --- | --- |
| Monster Manual (`a8ba647a…`) | 334 | yes (2 pages OCR) | 3.5 classic: Hit Dice, Initiative, Speed, Armor Class, Base Attack/Grapple, Attack, Full Attack, Space/Reach, …, Challenge Rating | 3.5 (registered) | yes |
| Monster Manual II (`2f8a21d5…`) | 238 | yes (2 pages need OCR) | **3.0**: Size/Type, Hit Dice, Initiative, Speed, AC, Attacks, Damage, Face/Reach, Special Attacks, Special Qualities, Saves, Abilities, Skills, Feats, Challenge Rating; no Grapple, no Full Attack | © 2002; 3.0 stat block. Wikipedia: "There was no new version of Monster Manual II for the 3.5 edition" and update errata were offered for download by the publisher. A forum post points to an official file `DnD35_Monster_Manual_2.zip` on wizards.com; not retrieved or checked here. | no |
| Monster Manual III (`efd54705…`) | 242 | yes (3 pages) | 3.5 classic (as MM I) | Credits page: "This product uses updated material from the v.3.5 revision." | no |
| Monster Manual IV (`644186c9…`) | 226 | **no: 225 of 226 pages are images** ("Paper Capture") | 3.5 new format, seen in the OCR sample: name line with CR, Init/Senses, AC, hp (n HD), Fort/Ref/Will, Speed, Melee, Space/Reach, Base Atk/Grp, Atk Options, Abilities, Feats, Skills, Advancement | 3.5 by format; edition not otherwise verified | no |
| Monster Manual V (`93245965…`) | 226 | yes (8 pages need OCR) | 3.5 new format (CR, hp (n HD), Base Atk; Grp, Melee, Senses, Atk Options) | 3.5 by format; edition not otherwise verified | no |

Full SHA-256 of the owner's files, for registration: MM II `2f8a21d506bd783908cb015282e843f6b565e3047affc66b9ce955fe0b275c4e` (9,481,810 bytes), MM III `efd547058947c635a2d14efa212985778490ebc9a75d8de32e35782c01a16148` (6,760,232 bytes), MM IV `644186c9c651da3deaea55e40cc149c855281228f84d580ed8c323462d15c881` (77,079,422 bytes), MM V `93245965670f442f17c507b5720b811ab41b44846c3fba5ab0da4a6a96e0c72e` (27,545,162 bytes).

Errata for Monster Manual III–V and the Monster Manual II update file were not checked. No Monster Manual errata of any kind is registered.

## Findings

Severity is the consequence for a Monster Manual II–V import, not for today's live site.

### Import pipeline

**F1 · Critical for B · The monster recognizer only knows the classic stat block.** `build-books.py` types a heading as `monster` only if "Hit Dice" or "Challenge Rating" appears in the next 20 lines and "Armor Class", "Base Attack" or "Attack(s):" in the body. The new format of MM IV and MM V has none of these labels. Dry run results:

| Book | Stat block markers in the text | Entries typed `monster` |
| --- | ---: | ---: |
| Monster Manual (shipped catalog) | 391 × "Challenge Rating:" | 321 |
| Monster Manual II | 157 × "Challenge Rating:" | 136 |
| Monster Manual III | 157 × "Challenge Rating:" | 151 |
| Monster Manual V | 102 × "CR n" | **3** (none of them a creature: "Defensive Information", "Jaebrins As Characters", "Phantom Lore") |
| Monster Manual IV, OCR of PDF pp. 20–39 | 13 stat blocks (hp lines) | **0** |

Misclassification also goes the other way in the shipped Monster Manual data: Aboleth, Troll, Zombie, Skeleton, Ghoul, Unicorn and the dragon entries exist only as `rules` entries (from PDF bookmarks), while headings such as "Statistics Block", "Trolls As Characters", "Creating A Zombie" and "Sample Celestial Creature" are typed `monster`. The dry run shows the same pattern in MM II ("Advancement", "Descriptive Text") and MM III ("Armands As Characters", "Deathshriekers In Faerûn").

**F2 · High for B · Monster fields bleed into each other.** `metadata()` keeps up to three lines per field, so the next label's text ends up in the previous value (for example `"Hit Dice": "33d8+264 (412 hp) Initiative: +12"`). Share of monster meta fields that contain another field's label: Monster Manual 54 % (822 of 1,520 in the dry run), MM II 81 % (331 of 406), MM III 59 % (427 of 729). These values are shown as reference metadata today; they cannot be used as data.

**F3 · High for B · Same-ID entries are dropped silently.** IDs are `bookId-kind-slug(name)`. When two headings in one book give the same ID, `build-books.py` keeps the entry with the longer text and discards the others without a report. Dry run: 6 collapsed in Monster Manual, 28 in MM II, 15 in MM III, 33 in MM V. Monster books repeat headings ("Combat", "Sample …", variants with the same name) more often than other books.

**F4 · Critical for B · Building one more book rebuilds every book, and the result is not reproducible.** `build-books.py` `main()` loops over the hard-coded book list in `extract-books.py` and rewrites `public/books/*.json` for all books plus `public/book-options.json`, `src/book-manifest.json` and `src/book-classes.json`. It needs the extraction caches and PDFs of all 34 indexed books, which are not in the repository (SRC-005). The toolchain is not pinned: with today's PyMuPDF 1.28.7, 322 of 332 text pages of Monster Manual come out byte-identical to the shipped page text, 10 differ by whitespace. The verified rules data cites 344 page fingerprints in 18 files under `src/rules-data/` (feat prerequisites, class feat grants, prestige entry checks, cleric domains, class skill lists, combat options, conditions, natural attacks and others), and the build preflight hashes the exact page text behind them. A changed page makes the build fail with "Source page changed; review required": safe, but after a regeneration the affected records would all need re-review, and every reference file hash in the packaging allowlist would change. `build-books.py` also re-derives `src/book-classes.json` from text, which would undo hand corrections made directly in that file from page images (DATA-004).

**F5 · High for B and C · Monster Manual IV needs full OCR, and OCR changes numbers.** In the 20-page sample the mean Tesseract confidence was 91.8, the challenge rating sits on the name line ("CONCORDANT KILLER CR 19"), and minus signs were read as dashes ("Ref—2", "1d2—4"), which collides with the em dash that means "none" in "DR 10/—". OCR text is usable for search; numeric fields need normalization and checks before anyone relies on them.

**F6 · Medium · No catalog ID stability check between generations.** Saved characters refer to catalog entries by ID: spells, feats, magic items, book options, skill tricks, classes. Nothing compares a new catalog with the previous one. A changed or lost spell ID shows the raw ID on the sheet and silently loses the spell's school, so Spell Focus no longer applies to its DC. A lost class ID silently computes as Fighter (DATA-001, still open).

**F7 · Medium · The signed import pipeline does not fit monster data yet.** `scripts/rule-import` has one category schema (`feat`); `monster` exists only as a name in the identity vocabulary. Only sources with a VERIFIED 3.5 edition may enter, which excludes MM II. Its own measurements (21D, 21H) reached 20 MB of catalog and about 7 s of replay at eight events over 16,834 legacy entries, with over 1 GB sampled memory, and its tests are the slowest in the suite. Since Version 22B the project has actually verified rules through a second, lighter path: curated JSON in `src/rules-data/` with quotes and page fingerprints checked by the build. Neither path is designed for hundreds of stat blocks per book.

### Data model and rules engine

**F8 · Critical for C · There is no creature model.** Monsters are reference text with a free-form `meta` object. Nothing represents type and subtypes, size, Hit Dice and hit points, speed modes, the components of Armor Class (no separate natural armor channel, MOD-002), base attack and grapple, attack and full attack routines, space and reach, special attacks and qualities, saves, abilities, skills, feats, challenge rating, advancement or level adjustment. Natural attacks on the character sheet are typed in by the player (NAT-001 to NAT-006); racial Hit Dice and templates are unsupported (FULL-001). Every consumer named in the gap analysis needs this model: the DM combat tracker (B4), companions, familiars and mounts (A5), wild shape, polymorph and summoning.

**F9 · Medium · Edition and precedence.** MM II must be registered and shown as a 3.0 source (SRC-002 policy). The Compendium lists every entry, so same-name creatures from different books stay visible there. But `preferredOptions` (used by pickers) prefers a 3.5 book over the SRD and a 3.0 book, and among equals keeps the first one read; if creatures ever become selectable (companions, wild shape), that rule would pick between different creatures with the same name. SRC-003 already asks to replace it with explicit supersession records.

**F10 · What holds.** The password gate and R2 delivery protect the new PDFs like the existing ones. The packaging allowlist forces an explicit, reviewed declaration for each new reference file. The hidden-sourcebook mechanism (SRC-006) works for any book. The preflight fails closed when cited pages change. Printed page offsets are detected from page footers (MM V: printed page = PDF page − 1 in the dry run), and entries keep PDF page and printed page separately. The registry's conservative metadata (`editionStatus`, `licensing.publication: hold`) is the right starting point for the four new books.

### Saved characters and delivery

**F11 · Critical (fixed in this pull request) · Unreadable browser saves were overwritten on page load (SAVE-001).** `readStore` returned an empty store for damaged JSON or any store version other than 1, and the save effect then wrote that empty store over the original. Reproduced on `main`: a version-2 store and a damaged store were both replaced by an empty store before any user action. Any future schema change (for example a creature or companion model, or shared storage) and any rollback of the app after one would have deleted every character in the affected browsers. See "Changes in this pull request".

**F12 · Low · New books start disabled for some players.** `enabledBooks` is stored as a full list once a player toggles any book. A book added later is enabled for players who never toggled one and disabled for everyone else.

**F13 · Medium · Start-up download.** The app downloads `compendium.json` (8.2 MB) and `book-options.json` (18.1 MB) on every start and revalidates them (ETag, `private, no-cache`). The Worker sets `no-transform` on these responses; Cloudflare documents that this header keeps it from compressing a response (not verified on the live site, which is behind the password). Monster Manual contributes about 1.0 MB to `book-options.json`; four more monster books would add an estimated 3–4 MB.

## Recommendations by priority

### P0 · Before any indexed import (B or C)

1. **Owner decision on the goal** (A, B or C). A is independent of everything below. *Decided 25 Dec 2026: C.*
2. **Per-book, append-only import.** Extract and build a single new book without touching the page files, entries or class data of existing books. Pin the extraction toolchain (Python packages, PyMuPDF and Tesseract versions) and record the versions and the source PDF hash with each generated book file. *Done 25 Dec 2026 for new books: `scripts/add-book.py` with the pin in `scripts/build/book-toolchain.json` (IMP-004). The 34 legacy books keep their unrecorded toolchain and are never rebuilt by it.*
3. **Catalog ID stability gate in the build.** Compare the new catalog with the previous one: no existing ID may disappear or change kind or book without a reviewed mapping; report every collapsed duplicate (F3) instead of discarding it. *Done in this pull request, see below.*
4. **Register the four books** in `src/rules-data/sourcebook-registry.json` with their hashes, page counts and edition evidence: MM II as 3.0, MM III–V as 3.5 pending review. Retrieve and register the official MM II 3.5 update file and any MM III–V errata before mechanics from these books are used. *Done 25 Dec 2026, except the MM II update file: the four books are registered, and the official Monster Manual, MM II and MM III errata are registered by hash; no MM IV or V errata was found. The D&D v.3.5 Accessory Update Booklet (2003) is still to be retrieved (SRC-007). The errata disagree on stat block versus text precedence (CRE-002).*
5. **Replace the Fighter fallback** for unknown class IDs with an explicit "unknown class" state (DATA-001), so a catalog change can never silently recalculate a saved character. *Done in this pull request, except the open DM/owner question noted below. Decided 25 Dec 2026: an unknown class contributes nothing (DATA-001).*

### P1 · For indexed reference books (B)

6. **Format-specific stat block recognizers** for the 3.0 format (MM II), the classic 3.5 format (MM, MM III) and the new format (MM IV, MM V), with per-book fixtures and an acceptance count: entries found versus stat block markers in the text, and an explicit list of headings that are not creatures.
7. **OCR handling for MM IV:** normalize dashes that stand for minus signs, keep OCR confidence per page, and send low-confidence stat blocks to review. Search over OCR text is fine without this; data is not.
8. **Delivery size:** load monster entries per book or on demand instead of in the start-up catalog, and drop `no-transform` for JSON (or precompress it). Check the effect on a phone.
9. **New-book default** for players with a stored `enabledBooks` list (F12): store which books a player has seen, and enable new books by default.

### P2 · For structured monster data (C)

10. **Creature schema** with source citation per field: type and subtypes, size, Hit Dice and hp, initiative, speed modes, AC components (including the natural armor channel of MOD-002), base attack and grapple, attacks and full attack, space and reach, special attacks and qualities, saves, abilities, skills, feats, environment, organization, challenge rating, treasure, alignment, advancement and level adjustment. Separate 3.0 and 3.5 parsers that produce this one schema; a 3.0 creature stays marked 3.0 until a conversion is reviewed.
11. **Deterministic consistency checks** on every imported creature: AC total against its listed components, attack bonuses against BAB, ability and size, saves against Hit Dice and abilities, grapple against BAB, size and Strength. A mismatch flags an extraction error, an OCR error or a printing error for review. This uses the engine to verify data instead of trusting extraction.
12. **Pilot on Monster Manual I** creatures that are also in the bundled SRD (`compendium.json`), where every value can be checked against a second source, before MM II–V.
13. **One verification path for bulk data.** Decide whether creature data goes through the signed pipeline (needs a monster schema, 3.0 support and much better capacity) or through generated, reviewed data files with page fingerprints like `src/rules-data/` (needs a per-book review record instead of one quote per rule). Recommendation: the second, because it is what the project has used successfully since 22B and it scales per book. This is an architecture decision for the owner and should be reviewed independently once the schema exists.
14. **Consumers in order:** read-only monster view with the checked values, then the DM combat tracker (B4), then companions and wild shape (A5), each with their own rules review.

## Changes in this pull request

- **SAVE-001 fixed (F11).** New `src/storage.js`: stored text is classified as current, empty, damaged, unknown version or newer version. Damaged or unknown-version data is copied unchanged to `arcanum35-v1-unreadable-backup` (an earlier different backup is never overwritten) before the session may save. Data from a newer version is left untouched and the session does not save, so the newer app still finds it. If the backup cannot be written, saving is blocked as well. A notice explains the situation and offers the stored data as a download; the sheet shows "Save unavailable" while saving is blocked. The recovery export of the error screen now contains the stored data instead of a substituted empty store. A current version-1 store behaves exactly as before; the storage key is unchanged and no saved character is migrated. `tests/storage.test.js`: 7 unit tests and 4 tests through the bundled app.
- **DATA-001 partly fixed (recommendation 5).** `getClass` no longer returns the Fighter record for a class ID missing from the catalog. The ID resolves to an explicit placeholder shown as "Unknown class (id)", without a Fighter rules link, and the build review lists the affected character levels. Those levels keep the Fighter base attack, saves and hit die they always had, so no saved character's numbers change; whether an unknown class should contribute nothing instead is left to the DM/owner. `tests/unknown-class.test.js`: 8 tests, one through the bundled app.
- **Catalog ID gate (recommendation 3; IMP-005 fixed, IMP-003 partly fixed).** `npm run build` now runs `scripts/check-catalog-ids.mjs` against `scripts/build/catalog-ids.json`, which records the 17,156 catalog IDs shipped today (book options, compendium, classes, races). The build fails when a recorded ID disappears or changes its kind or book without a reviewed `retired` record, when an ID is duplicated, when new IDs are not yet recorded, or when the book builder reports a collapsed duplicate that is not acknowledged. `build-books.py` keeps its choice of the longest same-ID entry but now prints and records every dropped entry (`collapsedDuplicates` in `src/book-manifest.json`) through the new `scripts/catalog_dedupe.py`. No catalog was rebuilt. `tests/catalog-ids.test.js`: 9 tests.
- This review document, new entries in `ARCANUM_RULES_ISSUES.md` (IMP-001 to IMP-007, SRC-007, SRC-008, CRE-001; SAVE-001 marked fixed) and a progress entry.

## Verification

| Check | Result |
| --- | --- |
| New `tests/storage.test.js` | 11 passed / 0 failed |
| All test files that bundle the app (24 files incl. the new one, without the slow `rule-import`) | 128 passed / 0 failed |
| Reproduction on unchanged `main` (scratch probe through the bundled app) | version-2 store and damaged store both replaced by an empty store on load; on this branch the version-2 store is unchanged and the damaged store is kept as a backup |
| Full regression on unchanged `main` (`10907e7`), `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` | **665 passed / 0 failed / 0 cancelled**, 30.1 min |
| Full regression on this branch, same command | **676 passed / 0 failed / 0 cancelled** (665 + 11 new), 30.1 min |
| `npm run build` on this branch | passed: preflight validated all quoted passages, Worker built with 37 reference files |
| New `tests/unknown-class.test.js` (DATA-001) | 8 passed / 0 failed |
| New `tests/catalog-ids.test.js` (catalog ID gate) | 9 passed / 0 failed |
| Gate on a scratch copy with one compendium spell removed | build check and `--record` both refused with exit 1, naming the missing ID |
| Full regression on this branch with DATA-001 and the gate, same command | **693 passed / 0 failed / 0 cancelled** (676 + 8 + 9 new), 31.3 min |
| `npm run build` with DATA-001 and the gate | passed: preflight, "Catalog IDs stable: 17156 recorded IDs present", Worker built with 37 reference files |

## Outside sources consulted

- Wikipedia, "Monster Manual II" (https://en.wikipedia.org/wiki/Monster_Manual_II): no 3.5 version; update errata offered by the publisher.
- EN World thread "Monster Manual 2 Updated to 3.5?" (https://enworld.org/threads/monster-manual-2-updated-to-3-5.210600): reference to `DnD35_Monster_Manual_2.zip` on wizards.com; contents not checked.
- Cloudflare, content compression (https://developers.cloudflare.com/speed/optimization/content/compression/): `cache-control: no-transform` from the origin keeps Cloudflare from changing a response's compression.

## Not verified

- The dry run used today's PyMuPDF 1.28.7, not the unknown version that produced the shipped catalog. Its Monster Manual result matches the shipped catalog exactly, which supports but does not prove that the other books would come out the same with the original toolchain.
- Only 20 of 226 Monster Manual IV pages were OCRed.
- No errata or update files for Monster Manual II–V were retrieved; the MM II update file is known only from a forum reference.
- Compression on the live site was not measured (password-protected).
- Edition statements for MM IV and MM V were taken from their stat block format, not from a credits page.

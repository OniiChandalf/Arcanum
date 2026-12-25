# Arcanum 3.5

A password-protected browser character companion inspired by D&D Beyond, built for D&D 3.5 and the supplied rulebook collection. It works alongside Roll20, Discord, and RPGSounds.

## Play

Create a character or try the fifth-level example wizard. Combat, Spells & powers, Skills, Features & feats, Inventory, and Notes save in the current browser. Export a character or a complete backup to transfer it between devices.

Sourcebooks can be sorted by title (both directions), edition, page count (both directions), or enabled books first. The choice is remembered on the current device and also orders page-search results. Sourcebooks offers all 37 original uploaded PDFs as 36 distinct book references, including the alternate Races of Stone copy. PDFs retain their original bytes, artwork, tables, and layout, with in-app reading, page navigation, new-tab access, and downloads. The 34 indexed sources also retain searchable extracted text across 7,144 pages. Miniatures Handbook and Kobold Quarterly 1 are PDF-only references for now; their options are not yet indexed. The supplied indexes refer to other books and do not supply the full rules of those books.

Enable or disable books to control builder and picker options. Disabling a source preserves existing character choices. Spell pickers prefer Spell Compendium revisions, while older descriptions remain searchable. Arms and Equipment Guide, Monsters of Faerûn, Savage Species, and Epic Level Handbook are marked as 3.0 sources for conversion review.

## Character mechanics

- Core and sourcebook races; ability changes, size, speed, selected racial skills, level adjustment, and Warforged body feats and natural-healing restrictions.
- Core, additional base, and prestige classes with extracted hit dice, skills, BAB, saves, features, and available casting tables. Manually checked repairs cover Dragonfire Adept, Incantatrix, and Eldritch Disciple.
- Ordered multiclass and prestige-class choices during creation and class-history editing on existing sheets. Hit dice and casting advancement follow each selected class.
- Lifetime skill-point totals, a per-level ledger, whole-build or individual-level allocation, historical Intelligence, cross-class costs, and rank limits at every intermediate level. A human Fighter 6 at INT 12 earns 36 points: 16 at first level and 4 at each later level. Able Learner costs and two-point skill tricks are retained.
- Prepared, spontaneous, and retrieved spell resources, bonus slots, minimum ability scores, separate DC abilities, multiclass casting advancement, and one-click addition of available whole-class spell lists.
- Warlock and Dragonfire Adept invocation grades and counts, at-will damage rolls, breath DC, and source-linked invocation choices.
- Psion, Psychic Warrior, Wilder, War Mind, Ardent, Lurk, and Divine Mind powers and shared power-point pools, discipline choices, learned-power limits, augmentation spending, racial points, and manual pool overrides.
- Source-linked feats, domains, mantles, variants, templates, monsters, equipment, and magic items. Equipped item bonuses obey typed stacking where an unconditional bonus could be extracted.
- Healing Belt, Anklet of Translocation, and Belt of Battle charge tracking; Healing Belt dice rolls; daily resets, HP, conditions, effects, resources, and rolls copied for Discord.
- Selected class/feat combinations, Swashbuckler finesse and insightful strike, conditional precision-damage rolls, and epic attack/save bonuses after character level 20.

Reference availability, selectable choices, and automatic calculations are different coverage levels. The application does not automatically enforce every prerequisite or resolve every situational rule. Domains and specialist slots, advanced learning and school restrictions, metamagic, retrieved/known-spell limits, mantle powers and auras, racial Hit Dice and monster classes, shapeshifting, flight/load interactions, equipment slot conflicts, encounter-dependent bonuses, and many class/feat/item effects require source review and manual effects or trackers. Divine Mind's printed low-level point table conflicts with its prose; the sheet documents its table-based calculation and offers an override. See `RULES-COVERAGE.md` for per-book imports.

Characters and custom content have no server database, account sync, shared party state, or automatic Roll20/Discord connection. Clearing browser storage removes local saves. Existing saves retain their format and entry identifiers.

## Sources and rights

The Revised 3.5 SRD, including psionics, is covered by `public/OPEN-GAME-LICENSE.txt`. Uploaded sourcebooks retain their respective owners' rights and are not designated Open Game Content. Player access uses a shared table password; the link does not require individual email invitations or a ChatGPT account. A server-side gate protects the application, its scripts and reference data, and all original PDF reads and downloads. Original PDF bytes are stored privately in the Site’s R2 binding. Only their metadata and checksums enter source control. Credentials, OCR caches, and temporary QA files are excluded from source control and deployment.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
```

React and Vite provide the interface. `src/rules.js` holds sheet calculations, `src/book-mechanics.js` contains curated additions, and `src/book-panels.jsx` and `src/books.jsx` provide sourcebook workflows. The mathematical, import, HTTP, access-control, and source-integrity tests run with Node's test runner. The current DOM form checks cover multiclass creation, historical Intelligence, whole-build allocation, class hit dice, editing an existing character, level-up, all 37 PDF download links, PDF/text switching, and page navigation. Browser visual testing was unavailable for this update.

The import pipeline uses the provided PDFs in `upload/`, PyMuPDF, Tesseract OCR, and Beautiful Soup for the SRD transcription.

Add a new, registered book without touching the others (IMP-004):

```sh
pip install -r scripts/requirements-books.txt   # plus tesseract-ocr 5.3.4 with English data
python scripts/add-book.py --book monster-manual-iii --code MM3 --pdf "upload/<file>.pdf" --dry-run
python scripts/add-book.py --book monster-manual-iii --code MM3 --pdf "upload/<file>.pdf"
```

It refuses PDFs that do not match their `src/rules-data/sourcebook-registry.json` record and toolchains that differ from `scripts/build/book-toolchain.json`, appends to `public/book-options.json` and `src/book-manifest.json` without changing earlier bytes, writes `public/books/<id>.json`, and never writes `src/book-classes.json` or rebuilds a legacy book. Afterwards review `.qa/book-build/<id>/report.json`, record the new IDs (`node scripts/check-catalog-ids.mjs --record`), acknowledge any collapsed duplicates, declare the new and changed files in `scripts/build/reference-inputs.json` with the sizes and hashes from the report, update the registry record, and run `npm run build`. It does not run `enrich-books.py`, so race definitions are not derived for an added book.

A full regeneration of all legacy books rewrites every reader file and trips the page fingerprints of verified rules data. It needs the original caches (SRC-005) and an explicit flag:

```sh
python scripts/extract-books.py
python scripts/build-books.py --all-books
python scripts/enrich-books.py
```

The extractor caches page text and geometry in `.qa/books-v2`. Rebuild before enrichment: enrichment adds verified repairs, spell lists, race definitions, and psionic resource columns. `scripts/build-compendium.py` reads `.sources/srd` (the olimot/srd-v3.5 transcription); run `scripts/add-psionic-srd.py` afterward to add the psionic SRD records and class tables. `npm run build` compiles the React app and creates a Cloudflare-compatible Worker. The Worker embeds the frontend, serves PDFs and indexed reference data from R2 (`BOOKS`), and restricts content imports with the secret `BOOK_IMPORT_TOKEN`. `scripts/build-worker.mjs` prepares `.qa/reference-upload` from the exact built public data. After publishing, `scripts/import-rulebooks.py` accepts deployment access and import credentials on hidden stdin, imports reference data before PDFs, and verifies sizes, SHA-256 checksums, and PDF byte ranges. The original files are not re-encoded. The Worker requires the secret runtime values `SITE_ACCESS_PASSWORD` and `SITE_SESSION_KEY`, and fails closed if either is missing. Password verification and signed seven-day sessions happen on the server; cookies are Secure, HttpOnly, SameSite=Lax, and bound to this host. Changing either secret invalidates existing sessions. `Leave table` clears the cookie without deleting local character data. The content-import endpoint retains its separate `BOOK_IMPORT_TOKEN` authorization and is never unlocked by the player password. Public Sites access lets players reach the password screen; it does not bypass the Worker gate. Keep this protection active before enabling link access.

## Deployment

Arcanum is moving from ChatGPT Sites to Cloudflare Workers + R2. `wrangler.jsonc` configures the existing Worker, and `npm run deploy` builds and uploads it. Account setup, secrets, the rulebook upload and the player-data migration are described in `ARCANUM_DEPLOYMENT_CLOUDFLARE.md`.

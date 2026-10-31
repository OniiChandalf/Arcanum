# Arcanum architecture audit

Audit date: 2026-10-30. Baseline source: `f4e39ac770e2662bccebb6b97648693b91af66c9`; saved Site version 4. Scope: inspected repository source, data shapes, all indexed book JSONs, existing automated tests, and Site metadata. All 37 original PDF availability/size/stored-checksum checks passed; the PHB full-download checksum also matched. No access to players' browser saves is implied by this audit.

## Architecture and boundaries

React 19/Vite 7, plain JavaScript, no router or component framework. `src/main.jsx` owns App state and builder, class-history editor, level-up, sheet, effects, inventory, imports/exports and dialogs. `src/books.jsx` owns PDF/text reading, page search and sorting; `src/book-panels.jsx` owns the expanded compendium, psionics/invocations and supplemental choices. Styling is in `src/styles.css`.

`src/rules.js` already implements deterministic calculations: class-table lookup, ordered levels, skill purchases, typed bonuses, derived sheet statistics, casting/manifesting progression, weapons, selected feats/features and partial validation. `src/book-mechanics.js` contains manually curated racial traits and class progressions. Rule logic also exists in UI event handlers, particularly spell preparation/casting, power spending, resting and equipment selection; separation is incomplete.

**No runtime language-model integration was found.** The client fetches static JSON and PDF/reference resources. The Worker serves those resources and authentication; dependency and request-path inspection found no LLM SDK or inference endpoint. `featProblems`, `classSkill`, `featSlots`, spell-school checks and invocation descriptions use deterministic text/regex heuristics. These are fragile parsing, not AI calls. Rule text opened by readers is reference material; it is not executed as code.

`worker/index.js` wraps `createContentHandler` in `protectWithPassword`. `worker/access.js` implements the shared table password and signed seven-day cookies. `worker/content.js` serves embedded frontend resources and original R2 files, including HEAD/ranges/downloads, plus a separately authorized import endpoint. `.openai/hosting.json` declares R2 `BOOKS`; **no D1 or character database exists**. Secrets live in hosting configuration; this audit records no values. Sites audience is public at the dispatcher, with content access restricted by the Worker password. Changing access is outside this increment.

`vite build` followed by `scripts/build-worker.mjs` embeds frontend HTML/JS/CSS into the Worker, computes reference-asset checksums, and creates a deployment archive. Reference JSONs/PDFs are stored in R2, not deployed as public files alongside the Worker. Do not regenerate reference data without coordinating R2 imports.

## Canonical state and persistence

Browser key `arcanum35-v1`, schema version 1: characters, custom content, rolls, favorites, enabledBooks. Sourcebook sorting has a separate local preference. A character contains permanent base abilities (including earned increases), ordered class levels with HP rolls, skills, historical INT and advancement choices; feats with name/id/choice/bonus category; inventory, spell resources, effects, conditions and trackers. Psionic and book fields are additive. Most statistics are derived; current HP, spent resources and equipment/effect activation are stored.

`readStore` and App's save effect load/save browser-local JSON. `validateImport` checks many nested fields and assigns a new character ID; it is not a complete schema validator. No cross-device or party synchronization. Existing feats do **not** record their acquisition level, prerequisite snapshot or persisted DM approval. Historical ability scores other than INT cannot reliably be reconstructed from all old saves. A future validator must not silently infer this history.

## Inventory and observed verification

| System | Classification | Evidence and boundary |
|---|---|---|
| Password gate, PDF methods/ranges/import authorization | Working and verified for existing tested cases | `tests/access.test.js`, `tests/pdf-content.test.js`; live availability checked separately |
| Ordered multiclass creation and advancement | Partially implemented | `Builder`, `ClassPlan`, `LevelUp`; class tables/advancement tested, general prestige prerequisites absent |
| Skill budgets, historical INT, cross-class ranks | Working and verified for tested cases | `tests/creation.test.js`, `tests/rules.test.js`; feats affecting old purchases still use current feat list |
| Core statistics and typed bonuses | Partially implemented | `derive`, `stackBonuses`, `weaponStats`; tests cover examples, not every exception |
| Feat prerequisites before this increment | Broken in a reproduced case; otherwise partial | Wrong-school Spell Focus passes Augment Summoning; regex and name-specific dependencies omit many requirements |
| Supplemental class/spell/feat/item reference | Working but not mechanically verified as a whole | 15,017 entries, 275 class records; existence/table shape is not source correctness |
| Spell resources, psionics, invocations | Partially implemented | Tested progression subsets; UI manual confirmations and overrides remain |
| Source filtering and sorting | Working but not rechecked visually in this audit | Existing implementations inspected; previous UI test claims in README are historical, not rerun evidence |
| Temporary effects and conditions | Partially implemented | Activation toggle and enumerated conditions; no duration clock or generalized condition predicates |
| Character import/export and persistence | Working and verified at function level; browser round-trip still needs current QA | Validation tests; localStorage persists in UI |
| Rules Inspector / computation traces | Missing at baseline | No common trace; skill ledger is a specialized explanation |
| Structured prerequisite AST and per-rule verification | Missing at baseline | Introduced only for the explicitly bounded first batch |
| Racial HD, templates, encumbrance, XP advancement | Missing or reference/manual only | ECL adds racial LA; weight sum is not encumbrance; no racial HD/XP model |
| Natural attacks, two-weapon sequences, companions, polymorph | Missing or manual only | Weapon table and selected damage helpers do not constitute these systems |
| Runtime AI-dependent features | None found | Source/dependency/request inspection described above |

## Data and importing

`src/srd-classes.json`: 27 records; `src/psionic-classes.json`: 13; `src/book-classes.json`: 275. These catalogs overlap: merge order in `allClasses` matters; counts must not be summed as unique supported classes. `src/book-races.json`: 27 records, merged with core and curated races. `src/equipment.json`: 234 entries. `src/book-spell-lists.json`: 7 lists. `public/compendium.json`: 1,797 SRD entries; `public/book-options.json`: 15,017 supplemental references. `src/book-manifest.json`: 34 indexed sources; `src/book-pdfs.json`: 37 originals representing 36 references.

All 34 indexed JSONs parsed successfully: 7,144 pages, 1,117 OCR pages, no duplicate supplemental entry IDs, no missing book IDs or out-of-range page references in the supplemental catalog. This validates structure only. `pageVerified` and `verifiedRepair` are legacy assertions, not newly completed source review.

`scripts/extract-books.py` uses PyMuPDF/Tesseract and cached page/geometry data. `build-books.py` finds headings, parses tables/options with regex and heuristics, emits source-linked records. `enrich-books.py` adds curated repairs/lists/races/psionics. `build-compendium.py` and `add-psionic-srd.py` depend on an external `.sources/srd` transcription, absent from this restored checkout. OCR caches and original PDFs are also absent until explicitly recovered. These scripts are not yet a versioned, validated, atomic batch-import system. `implementation: reference/selectable/progression` does not establish all six requested verification states.

## Extension and migration risks

Keep public exports of `rules.js` stable. Add pure modules under `src/engine/`, reviewed records under `src/rules-data/`, and tests alongside existing Node tests. Bridge at existing functions before moving UI consumers. Begin with source-identified prerequisite records and explainable pass/fail/review results. Modifier extraction follows after legacy-parity fixtures and independently verified stacking cases.

Risks: imported class ID collisions and fallback-to-fighter behavior; lost feat/ability history; effects without source identity; changing old skill costs when feats change; unsupported same-source stacking and natural-armor enhancement distinctions; blanket Spell Compendium precedence; parsed table errors; legacy browser-store version resets; source files and R2 objects drifting. Preserve existing saved character values, selections, access, layout and routes. No character migration is needed for the first increment.

## Rollback

Saved Site version 4 retains source and deployment archive. Baseline commit above is the code rollback point. Do not roll back to versions 1–3 after enabling public dispatcher access: those versions predate the password gate. Re-deploy version 4 using the normal shared/public deployment operation, preserving current secrets and R2 data. This increment must not mutate browser saves or R2 assets. If later migrations are introduced, design export/recovery and schema migration tests first.

# Rules coverage

## Baseline, 2026-10-30

59 existing tests passed before product changes. They cover selected mathematical, progression, import, content-integrity and authorization cases. This is regression evidence, not a claim that every implemented rule has been checked against the books.

Source coverage: 37 original PDF records / 36 references; 34 indexed sources / 7,144 pages / 1,117 OCR pages. Catalog coverage: 15,017 sourcebook entries and 1,797 SRD entries. Structure checks found no duplicate supplemental IDs or missing/out-of-range source pages. Whole-book source verification has not been completed.

Engine coverage: existing class-table arithmetic, abilities, HP, AC variants, saves, skills, weapons, selected casting/psionics and curated exceptions. Prerequisites, conditions, source-aware stacking and many special cases remain partial. Weight and LA displays do not implement encumbrance or racial Hit Dice. See the audit's system inventory.

## First batch

Scope is **prerequisite checks**, not automation of feat benefits: Augment Summoning, Cleave, Combat Expertise, Dodge, Great Cleave, Mobility, Power Attack, Spring Attack. Per-record extracted/structural/source/mechanical/test/integration states live in `src/rules-data/core-feat-prerequisites.json` with all six stages complete for this prerequisite-only scope. All other records retain legacy status; no imported text is promoted to a verified rule by this milestone.

No total-statistics Rules Inspector yet; the new prerequisite explanation is the first trace surface. Historical qualification and ongoing feat usability are explicitly outside this batch.

## Completed verification, 2026-10-31

77 tests pass (59 existing, 15 prerequisite unit, 3 actual React integration tests). Production build and validation of all 8 source-page fingerprints pass. Full visual regression testing is not complete. See `ARCANUM_PROGRESS.md` for the bounded milestone and next work.

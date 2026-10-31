# Arcanum progress — 2026-10-31

Recovered the exact original directive from the uploaded text into `ARCANUM_MASTER_PLAN.md`. The interrupted session left substantial uncommitted work; live Site version 4 remained unchanged. Reused those changes instead of restarting the audit. Existing deterministic calculations in `src/rules.js` and persistent JSON reference catalogs were already present; the catalog is not a completely verified mechanical rules database.

## Completed milestone: structured core-feat prerequisites

Eight source-verified prerequisite records: Augment Summoning, Cleave, Combat Expertise, Dodge, Great Cleave, Mobility, Power Attack and Spring Attack. Original PHB prerequisite sections on pp. 89, 92–94, 98 and 100 were reviewed in the previous session; no full-book rereading on resumption.

Pure evaluators in `src/engine/` evaluate explicit ability, BAB and feat-choice requirements with nested all/any logic, returning met/unmet/review and an explanation tree. `src/rules-data/core-feat-prerequisites.json` stores source pages, PDF/text fingerprints and verification stages. Existing `featProblems` integrates the checks; the feat picker shows the explanation and original PDF link. Augment Summoning now requires Spell Focus (Conjuration), rather than any school. The DM override remains available. Unverified feats display a manual-review notice. Singular and plural imported prerequisite metadata both display.

Character schema/version, derived statistics, saved feats, password gate and R2 content are unchanged. Viewing prerequisites is read-only. Adding a feat preserves other character state; this milestone does not automate feat benefits, continued use, or historical qualification.

## Validation

- `npm test`: **77 passed, 0 failed** (59 existing + 15 prerequisite unit tests + 3 React integration tests).
- Integration tests exercise the actual bundled app and catalogs: wrong/right school, disabled selection, explanation/source link, DM override, unchanged saves before selection, persistence/reload and unverified options.
- Production build through the Sites build helper: **passed**; all 8 structured records and extracted source fingerprints validated before compilation. Existing large-bundle warning remains.
- Prior session checked availability/size/checksum metadata for all 37 PDFs and downloaded/checksummed the PHB; this is not whole-book rules verification.
- Browser accessibility confirmed the missing-Conjuration explanation and disabled Add control in development preview. Full responsive/visual regression testing has not been completed.

## Next milestone — not started

Introduce source-aware modifier stacking with independently verified cases and legacy-statistic regression fixtures, initially for AC. Historical feat acquisition, full prerequisite coverage, controlled rule imports and other master-plan objectives remain future work. Stop after this prerequisite milestone.

## Recovery

Baseline commit `f4e39ac770e2662bccebb6b97648693b91af66c9`, archive-backed Site version 4, is the password-gated rollback. Keep the existing access policy and runtime secrets. The six recovered audit/planning/registry/coverage/issues/log documents remain in the repository; they are reference material, not additional completed engine milestones.

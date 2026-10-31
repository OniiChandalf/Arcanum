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

## Completed milestone 2 — source-aware AC, 2026-10-31

Added `src/engine/armor-class.js`; bridged only AC in `src/rules.js`. Normal, touch and flat-footed totals share the same deterministic trace. Equipped items, effects, size, capped Dexterity, class contributions and condition penalties carry source labels/identities. Applied/suppressed records include reasons. Typed bonuses use the highest and typed penalties the worst; independent untyped/dodge/circumstance/racial sources stack, repeated source identities do not. Natural armor and natural-enhancement are separate channels. Dexterity denial removes positive Dex and dodge bonuses; negative Dex remains. Existing uncanny dodge retains Dexterity (and therefore dodge bonuses) when flat-footed.

`src/main.jsx` adds an optional AC calculation disclosure in the existing defense box and natural-enhancement in the effect editor. `src/styles.css` adds bounded trace styling. No character migration, authentication changes, DM override removal, or non-AC stacking rewrite.

Verified uploaded PHB sections: pp. 134, 136 (AC, touch, Dex, dodge); 137 (flat-footed and uncanny dodge); 171–172 (bonus/penalty types and repeated effects); 203 (natural armor enhancement). Fingerprints and limitations are in `src/rules-data/armor-class-rules.json`. Only relevant sections were read. Legacy unnamed source identities fall back to exact name; explicit sourceId/ruleId and circumstanceId are supported. Automatic duration expiration, target predicates, natural armor replacement, and broader special-case automation remain outside this milestone. Existing class-specific contributions were preserved rather than newly certified.

Validation: full regression suite **86 passed, 0 failed** (77 previous + 9 AC tests). Tests cover typed/same-source stacking, penalties, touch, flat-footed/uncanny dodge, Dex caps/penalties, conditional/inactive modifiers, natural enhancement, trace suppression and character immutability. Production build result recorded below. Browser visual regression was not performed in this milestone.

Next recommended milestone: explicit modifier source/condition editing and source-specific AC exceptions, with migration-safe metadata. Not started. Rollback: archive-backed Site version 5, source commit 71fb963010d73429419b7ed8eff4bbbf84ae126a.

Production build: passed from a clean generated-output directory, with 37 reference files and 4 embedded resources; existing bundle-size warning only.

## Completed milestone 3 — source-aware modifier editing, 2026-10-31

Reused the existing effect editor and character effects/bonuses arrays. AC rows now expose bonus type, whole-number value (−40 to 40), source label, source identity, required character condition, individual enabled state, and circumstance identity where applicable. Existing effect add/edit/toggle/remove controls remain. Explicit sources override display defaults; repeated identities are trimmed and case-normalized. Individual disabled rows now remain visible in the trace but do not apply. Effect-level disabling still excludes all its AC modifiers. The existing normal/touch/flat computation trace explains applied, condition-inapplicable, inactive and stacking-suppressed modifiers.

Validation blocks blank, fractional, nonfinite or out-of-range values, unsupported types and malformed metadata. Character imports reject malformed AC source/condition fields; valid optional metadata survives import/export and browser reload. Existing characters need no migration or storage version change. Editing preserves extra effect metadata, existing authentication and DM overrides. Non-AC calculations retain their existing stacking behavior.

Verified only relevant uploaded PHB sections again: p. 136 (dodge denial and touch exclusions), pp. 171–172 (typed bonuses/penalties and repeated effects). No new rule content imported. This milestone exposes existing source-verified AC exceptions rather than inferring spells or feats from names. Required conditions are explicit manual switches using the existing character-condition list. Target-dependent predicates and automatic durations remain unsupported; no automatic prone melee/ranged rule is inferred from a custom bonus.

Files changed: src/main.jsx, src/rules.js, src/styles.css, src/engine/armor-class.js, src/engine/modifier-input.js, tests/modifier-editing.test.js, ARCANUM_PROGRESS.md.

Validation: **91 tests passed, 0 failed** (86 existing + 5 new). Actual bundled React UI tests cover creation, editing, effect and individual activation, condition activation, persistence/reload, removal, invalid values and unchanged character notes. Unit/import tests cover explicit same-source suppression/restoration, metadata validation and import preservation/rejection. Clean production build passed with the existing bundle-size warning; 37 reference files and 4 embedded resources.

Browser verification: Chrome managed preview, desktop viewport. Added and saved a named conditional modifier, toggled Prone, confirmed normal/touch/flat recalculation and the condition explanation, then reloaded and confirmed persistence. Inspected editor and calculation screenshots. Fixed the previously cramped trace by opening it as a scrollable disclosure overlay; visually confirmed readable content. Full mobile/browser-matrix regression was not performed.

Rollback: archive-backed Site version 6, source b79dcd7b6124578047f7632eb3bd3060aaf2bd84. Next recommended milestone: explicit attack-context selection for situational AC (melee/ranged and target restrictions), with source-verified rules and tests. Not started; stop here.

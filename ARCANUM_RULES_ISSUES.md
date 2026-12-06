# Rules issues and decisions

| ID | Status | Evidence, scope and next action |
|---|---|---|
| PRE-001 | Fixed in milestone 1 | `featProblems` accepts Spell Focus (Evocation) for Augment Summoning. Original PHB p. 89 verified; structured choice check and regression tests enforce Conjuration. |
| PRE-002 | Open | Regex recognizes only some ability/BAB/caster requirements; hardcoded feat dependencies miss nested logic, feat choices and many option types. Unrecognized requirements must remain review-required. |
| HIST-001 | Open | Feats have no acquisition level; only INT has a historical field. Current whole-character feat list can affect historical skill costs (Able Learner). Do not invent history or retroactively certify old builds. |
| MOD-001 | Open | `stackBonuses` lacks source identity, predicates, expiration and replacement semantics. Same-source untyped/dodge/circumstance/penalty repetition can add repeatedly. Source-check each case before changing totals. |
| MOD-002 | Open | AC has no explicit natural armor vs enhancement-to-natural-armor channels. Touch exclusion only checks armor/shield/natural labels. Need schema and source-backed migration. |
| DATA-001 | Open | Unknown classes fall back to fighter in `getClass`; missing progression rows are synthesized. Preserve strict import checks and replace silent inference with explicit unsupported states incrementally. |
| DATA-002 | Open | `allClasses` merges overlapping names, favoring SRD; original definitions and conflicts need explicit relationships. |
| SRC-001 | Open | Index PDFs describe other works, not those works' complete rules. Do not count referenced books as imported. |
| SRC-002 | Open | Four catalog sources are marked 3.0. Exact conversions and edition metadata require book-level review; no universal conversion is authorized. |
| SRC-003 | Open | Spell picker hardcodes priority for Spell Compendium and edition/custom scoring. Replace with scoped supersession records, not publication-date precedence. |
| SRC-004 | Open | Divine Mind table/prose conflict is reported in existing UI and manual override; not independently adjudicated in this audit. |
| SRC-005 | Open | Original SRD transcription directory and OCR geometry caches are absent after checkout recovery. Regeneration requires these inputs; do not run import scripts blindly. |
| SAVE-001 | Open | `readStore` falls back to empty state for invalid JSON/unknown version. Future schema migration must preserve recoverable originals. No schema-version change in milestone 1. |
| UI-001 | Fixed in milestone 1 | Existing feat picker displays singular Prerequisite but not plural Prerequisites in its summary; singular and plural metadata now both display. |
| DOC-001 | Fixed in milestone 1 | Older RULES-COVERAGE.md says owner-private and leads with 35 PDFs. Current access is a public dispatcher with a password gate and 37 PDFs. Clarify legacy counts. |
| PRO-001 | Open · DM review | PHB p. 89 (Armor Proficiency (medium), Special) and the SRD feat text list bards as automatically having Armor Proficiency (medium). The 3.5 bard class (PHB p. 28, SRD) grants only light armor and shields. Version 22B applies the more specific class rule: no medium-armor grant for bards. Recorded in `src/rules-data/class-feat-grants.json` (`conflicts`). DM decides; a house ruling would be a campaign override, not errata. |
| DATA-003 | Open · found in 22C | `src/srd-classes.json` gives 2 skill points per level to seven SRD/DMG prestige classes whose source says otherwise: arcane archer, arcane trickster, assassin, duelist, horizon walker, loremaster (4 + Int) and shadowdancer (6 + Int). Example: DMG p. 185 and the SRD say duelist "Skill Points at Each Level: 4 + Int modifier." Present since the first commit `01822c3`. Not changed in 22C; fixing it raises earned points for existing characters with these classes (no saved data becomes invalid, but levels may show unspent points). Needs a separate small fix with tests. |
| ENTRY-001 | Open · limitation | Prestige entry checks (22C) evaluate only the next level-up. Characters that already hold a prestige class are not re-checked, because feat acquisition order is not stored (see HIST-001). The creation wizard's class plan does not run entry checks yet. |
| FULL-001 | Unsupported | XP progression, racial HD, full encumbrance, natural attack/two-weapon sequences, full templates/polymorph, companions and automated special effects need further work. |

No official errata have been identified as separate inputs in the current catalog. Conflicts remain unresolved until the relevant rule, scope, citations and decision are recorded. A DM override is a campaign decision, not an official erratum.

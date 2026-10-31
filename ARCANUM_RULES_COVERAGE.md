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

## Version 13 targeted quality audit — current status, 2026-10-31

This section supersedes the baseline's outdated descriptions of AC/save/attack integration. Historical counts above are retained as history. Statuses describe bounded capabilities; neither catalog entry counts nor passing tests establish complete rules correctness. The application performs no runtime AI rules interpretation.

| Rule scope | Structured data | Deterministic calculation | Source verification | Automated evidence / limits |
| --- | --- | --- | --- | --- |
| Typed bonus highest / typed penalty worst | modifier-stacking.json policy | Shared evaluateModifiers used by all three consumers | PHB 171–172; 313 | Shared and cross-consumer tests. Bonuses and penalties grouped separately; independent untyped penalties accumulate. |
| Untyped, dodge, racial and circumstance exceptions | Independent-source policy; sourceId, stackingId/circumstanceId metadata | Source-grouped additive evaluation | PHB 136, 171–172, 306, 313 | Same-source suppression, normalized identity, same-benefit circumstance identity, inactive/conditional exclusion, final-winner explanation tested. The engine cannot infer that differently labelled circumstances describe the same benefit. |
| Activation and attack/save/AC contexts | Per-row active, condition, when; adapter context metadata | Apply exclusions before stacking; explicit facts only | Generic machinery; individual effects require their own rule verification | Save absent/false context parity corrected; context and condition conjunction tested. No duration/expiry clock or automatic target discovery. |
| Armor/shield/natural/deflection/dodge; natural armor enhancement | armor-class-rules.json; character modifier rows | Normal/touch/flat and combined selected context | PHB 134, 136–137, 171–172, 203 | Existing AC suites plus cross-consumer audit fixtures. Natural enhancement stacks with natural base but only greatest enhancement applies; touch removes both. Generic enhancement AC is not inferred to enhance a particular item. |
| Dexterity caps/denial; uncanny dodge | AC options and source references | Positive Dex and dodge lost when denied; negative Dex retained; uncanny preserves versus flat-footed/invisible attacker, not immobilization | PHB 26, 136–137 | Existing combined-context and negative-Dex tests retained. No automatic immobilization/helplessness recognition for arbitrary effects. |
| Monk class AC | Existing class contribution now carries requiresMobility | Touch/flat preserve class bonus; selected immobilized context excludes it | PHB 40 for monk; supplemental ninja contribution not newly certified | New monk fixture. Mixed monk/ninja and ninja-only contributions retain legacy behavior; no supplemental exclusion rule is inferred. Medium/heavy-load exclusion remains incomplete because encumbrance is not calculated. No full class-feature certification. |
| Fort/Ref/Will base and ability mapping | Class tables; saving-throws.json | Per-class table sum, then CON/DEX/WIS and shared modifiers | PHB 22, 59, 136 plus prior bounded feature/feat citations | Single/multiclass, general/specific modifiers and conditional roll parity tests. Alternate abilities and supplemental features retain limited prior coverage. |
| Saving throw roll, natural 1/20, applicability | save-immunities.json and bounded save options | Actual context total, trace and numerical roll; confirmed save/DC determines outcome | PHB 136, 177; three core immunity feature sections | Previous roll/immunity tests plus audit extremes/false-context tests. Unknown DC/applicability or unresolved immunity leaves effect outcome unresolved; this conservative UI policy is not an exception to the natural-die rule. |
| Melee/ranged attacks, size, enhancement, finesse/proficiency | attacks.json; weapon/class catalogs; audit-v13.json | BAB + STR/DEX + size + shared applicable modifiers | PHB 22, 95, 102, 122, 134; official 2006 PHB errata p. 1 (rogue sap) | New typed-size consistency, duplicate Focus and sap tests plus prior weapon fixtures. Existing thrown/melee classification, weapon eligibility, epic and supplemental exceptions are not comprehensively certified. |
| Iteratives; opportunity context; natural 1/20 | Attack evaluation metadata | BAB thresholds +6/+11/+16, −5 steps; one highest-bonus melee opportunity roll; natural 1 miss /20 hit-threat | PHB 22, 134, 137 | Multiclass and added-bonus fixtures; actual-roll/UI tests. No opportunity counts/eligibility, full attack action validation, critical confirmation or damage resolution. |
| Source references and fingerprints | Five integrated rule catalogs plus audit-v13.json | References retained in traces where present | Recomputed all recorded PHB section fingerprints | Consolidated test checks actual uploaded text. Hash equality proves section identity, not correctness of its interpretation. Not every legacy contribution has a structured sourceRef. |
| Other catalog content | Search/index entries and PDF registry | Selected legacy mechanics only | Whole-book verification not performed | Content integrity tests do not certify executable rules. No additional classes, spells or feats imported by this audit. |

Official errata was retrieved from the Wizards support index and its linked collected archive. The relevant member is PHBErrata02172006.pdf (2006-02-17); archive and member SHA-256 values, exact URLs and reviewed findings are recorded in src/rules-data/audit-v13.json. Rogue sap proficiency was corrected. Soft-cover/ranged, Divine Favor cap and Righteous Might natural-armor enhancement errata were identified as affecting unsupported automatic mechanics: reference text/manual entries are not newly certified or rewritten. Other errata topics remain outside this audit; older 3.0 errata files were not substituted for 3.5. No claim of comprehensive official FAQ or supplemental errata review.

Known incomplete upstream behavior: ability score effects still use the legacy bonus path, which does not consistently interpret row-level active/condition/when or duplicate-source identities. This can indirectly affect Dex AC, ability-derived saves and attacks; only direct AC/save/attack rows are certified for this shared activation pipeline. Fixing that upstream path should be a separate bounded milestone with character-statistic parity tests. Size-changing spells, armor encumbrance, incorporeal force-armor exceptions, cover/concealment, automatic condition action restrictions, complex natural/two-weapon attacks, save bypass/evasion and general spell resolution remain unsupported. Manual modifiers/DM overrides are preserved, not evidence of automatic rules support.

See ARCANUM_PROGRESS.md for the final suite/build/browser results. No completion percentages are assigned.

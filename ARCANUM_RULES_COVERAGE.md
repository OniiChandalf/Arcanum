# Rules coverage

Latest status is the Version 22J sections at the end (prestige class entry checks: part 1 spellcasting requirements, part 2 alignment and special requirements; 22F sourcebook and errata check of 22A-22E, supplement class hit dice and skill points; 22E cleric domain class skills, 22D prestige class skill points, 22C prestige class entry checks, 22B feat facts and 22A feat runtime adapter just before it); the latest import-integrity status remains the Version 21G section. Historical counts below are retained; approved data is still separate from executable gameplay support.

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

## Version 14 — ability effects and dependency recalculation, 2026-10-31

This section supersedes version 13's known legacy ability-effect activation/stacking gap for the supported scope below. It does not certify every ability-related spell, feat, creature exception or supplemental subsystem.

| Scope | Structured representation | Deterministic implementation | Verified sources and automated evidence |
| --- | --- | --- | --- |
| Ability bonuses and penalties | Existing effect/item bonus rows retain stat/value/type/source/sourceId/active/condition/when; legacy omitted type means untyped | New ability adapter reuses shared modifier evaluator; highest typed bonus/worst typed penalty, independent sources, activation and suppression; base/racial scores unchanged | PHB 7, 10, 171–172; enhancement, different types, same sources, individual/effect/item switches and conditional fixtures |
| Intrinsic condition penalties | Labelled fatigue/exhaustion/entanglement rows with sourceRef | Existing penalties moved into the adapter; exhaustion supersedes fatigue; fear remains a check/save/attack penalty | PHB 308; regression and explicit condition fixtures |
| Inherent ability increases | Inherent type and cap metadata/explanation | Positive inherent contribution capped at +5; editor rejects larger input | PHB 10; cap/validation fixture; does not overwrite permanent scores |
| Ability damage and drain | Optional character abilityLosses array of actual losses: ability, kind, amount, source, optional id | Separate cumulative losses, even when caused by identical sources; not typed penalties or active spell effects. Manual record/removal UI; newly entered loss capped at current effective score | DMG 289–290, 300; repeated loss, damage/drain separation, persistence and manual-restoration fixtures |
| Score zero | Derived zeroStates with descriptions and DMG references | Scores never below zero; zero-state descriptions reported; automatic character rolls withheld, manual dice retained | DMG 289–290; all six zero scores, overkill cap, UI guard/manual dice/restoration tests. Full helpless/paralysis/death/AC action adjudication unsupported; numeric sheet values are not complete zero-state combat statistics. Raising CON later does not itself resolve resurrection. |
| Existing dependencies | Effective ability scores/modifiers feed existing derivation | AC, Fort/Ref/Will, melee/ranged, initiative, weapon damage, skill totals, spell DCs and existing other formula consumers update. Existing current/max HP adjustment responds to CON changes and restores on toggling | PHB 10, 203, 208; DMG 290; independent Fighter 6 arithmetic plus actual Reflex/ranged React rolls and HP round trip |
| Bonus spells and skill points | Optional bonusSpells:false on a positive mental ability row | Score/DC still increase; bonus-spell ability is separately evaluated without flagged bonuses. Existing historical intAtLevel skill budgets remain unchanged | PHB 225, 233, 259; explicit no-bonus-spell/DC/skill-budget test. The flag must be supplied for applicable effects; no effect-name inference or complete spell/preparation system. |
| Legacy compatibility and explanations | Existing bonus arrays and storage version retained; optional loss ledger; optional roll abilitySnapshot | Import validation, no destructive migration; sheet ability disclosure and roll-time source snapshots list applied/inactive/suppressed rows | Legacy JSON round trip, equipped effects, purity/base preservation and three bundled React integration tests. Prior 155 tests remain unchanged. |

Ability rules/source fingerprints live in src/rules-data/ability-effects.json. Tests recompute the cited PHB and DMG page hashes against available uploaded extractions. Reviewed the official PHB 2006 errata and DMG v3.5 errata (3/10/2004) from Wizards' collected archive; exact member hashes recorded. Neither reviewed errata document changes the general ability-loss arithmetic used here. Errata for polymorph and other unrelated mechanics is not promoted to implemented coverage.

Known boundaries: no duration/healing clock, automatic poison/disease damage, restoration/resurrection resolution, damage/drain immunities, polymorph/score replacement or creatures with nonabilities. Specific ability floors such as Ray of Enfeeblement's STR minimum 1 (PHB 269) are unsupported as generic negative modifiers and require a manual ruling. No contextual ability reevaluation based on an individual attack/save inspector: ability condition IDs/global activation are supported; unknown when facts stay excluded with reasons. No automatic item attunement/24-hour preparation logic. Legacy mental effects keep their existing bonus-spell interpretation unless explicitly flagged. Psionic bonus-point computation remains on its prior permanent-ability path; damage/drain interactions with those pools are not newly verified. Historical skill budgets are not retroactively rewritten. Imported loss amounts must already represent actual points lost, not raw overkill damage; the engine cannot reconstruct a historical loss sequence. Manual modifiers and DM overrides remain available.

Validation for this bounded milestone: **173 passed, 0 failed** (155 prior + 15 ability calculation/source tests + 3 bundled React tests). Clean production build passed; desktop temporary DEX activation, actual Reflex roll, disable/restore and reload persistence verified. Mobile remains unverified because this browser surface has no viewport/emulation controls. Passing tests are evidence for these fixtures, not complete rules correctness.

## Version 15 — source-specific ability floors, 2026-10-31

The version 14 statement that Ray of Enfeeblement's minimum is unsupported is superseded for the registered rule below. Other sources are not inferred from spell/effect names or promoted to verified mechanics.

| Scope | Data and deterministic behavior | Verification / limits |
| --- | --- | --- |
| Registered source penalty floor | ability-floors.json defines a limit-source-penalty restriction with minimum score 1; ability-floors.js applies it after existing shared stacking selects original modifiers | Reusable registered-rule adapter; Ray of Enfeeblement is the only registered source. No universal Strength floor, arbitrary imported floor execution, or shared stacking rewrite. |
| Ray of Enfeeblement | STR untyped penalty = confirmed d6 + min(5, floor(CL/2)); resolved magnitude 1–11; canonical identity prevents repeated rays from stacking | Uploaded PHB 269 spell text, 171–172 stacking and explicit repeated-ray example. Caster-level input bounded to integers 1–1000 for the UI/API; d6 must be 1–6. This technical bound is not claimed as a rules-level caster-level cap. |
| Explicit application | Existing effect editor accepts a resolved negative penalty −1 to −11 or confirmed caster level and d6 inputs; missing/invalid inputs prevent saving | No invented die, automatic touch hit, SR, immunity, duration or expiration resolution. Unmodified spell only; metamagic/out-of-range penalties need manual adjudication. |
| Mixed independent reductions | Two explicit DM-confirmed evaluation stages: this source before all independent reductions, or all independent reductions before this source | This is an adjudication boundary, not a newly verified general RAW ordering rule. No order, stale confirmation or multiple distinct floor sources means visible provisional values and automatic character roll blocking. Current negative-source/loss signature ties confirmation to the present reductions; changed reductions require confirmation again. No historical event timeline is reconstructed. |
| Independent damage/drain and penalties | Only the registered penalty is reduced. Later independent losses/penalties can still take STR below 1, down to 0. Applying the floor after existing losses never raises an already zero score | Shared bonus/penalty policy and separate damage/drain ledger preserved. Complex sequences with some losses before and others after need manual adjudication. No assertion that one of the two stages is a universal book rule. |
| Dependencies and traces | Effective Strength flows through existing melee, Strength-based damage/skills and actual dice rolls. Trace records originalValue, effectiveValue, floorBasis, sourceRef, explanation and any declared order | Verified fixed arithmetic fixtures; source snapshots and source-rule/input/order persistence tested through the bundled React app. Base scores and legacy negative rows remain unchanged. |

Source records and PHB page fingerprints are in src/rules-data/ability-floors.json; tests hash the uploaded PHB sections. Reviewed the available official PHBErrata02172006.pdf from Wizards' collected archive: no Ray of Enfeeblement correction. The official 2008 main FAQ was searched for the relevant interaction; no general ordering rule for this mixed-loss evaluation was established from the examined material. Its immunity discussion is not imported as an implemented rule. General zero-state combat adjudication and the other version 14 limits remain.

Final validation: **190 passed, 0 failed** (all 173 prior tests unchanged + 15 source-floor unit/source tests + 2 bundled React integration tests). Tests cover above-floor and capped cases, scaling/cap, invalid dice inputs, enhancement changes, repeated rays, damage/drain, both explicit mixed stages, zero remaining zero, missing/stale order, activation/conditions, attacks/damage/skills, legacy and new persistence, forged/invalid metadata, source trace/fingerprints and actual rolls. Production build passed with existing bundle-size warning. Desktop input validation, capped penalty, mixed-case review, confirmed-order trace, actual roll, reload and deactivation checked. Mobile unavailable/unverified. No complete spellcasting system or universal floor is claimed.

## Version 16 — source-aware initiative and roll parity, 2026-10-31

Initiative is now an additional consumer of the unchanged shared modifier evaluator. Prior descriptions of initiative using legacy stacking are superseded for this bounded scope.

| Scope | Structured data / deterministic implementation | Verified evidence and boundaries |
| --- | --- | --- |
| Initiative base | initiative.json declares DEX and the static check=initiative context; createInitiativeEvaluation receives current effective Dexterity | Uploaded PHB 136. No armor maximum-Dexterity cap is applied to initiative. Ability score modifiers, damage/drain and enabled temporary DEX effects flow through the existing ability engine. |
| Improved Initiative | Structured feat record: +4 untyped, canonical source identity and PHB 96 reference | Applied once for feat presence, including duplicate feat records. Explicit initiativeRuleId rows normalize to that same identity/type; repeated copies suppress through shared stacking. Generic rows need an accurately declared source identity; no rule is inferred from an effect's display name. |
| Applicable modifiers | Existing initiative rows from effects/equipped items retain type, source, identity, active/condition/when metadata | Shared highest typed bonus/worst typed penalty, distinct-source and suppression behavior. Required-condition and individual/effect/item switches tested. Only initiative rows are collected; arbitrary skill or other Dexterity-check bonuses are not promoted automatically. |
| Existing condition penalties | Source-labelled fear-family −2 and sickened −2 contributions | PHB 312 covers ability-check penalties; initiative is a DEX ability check per 136. Existing fear-family coalescing/racial condition filtering retained. No new general immunity/action-eligibility system. |
| Preview and actual roll | Derived initiative, optional inspector and both roll buttons use evaluateInitiative; session log stores initiativeRoll snapshot and existing abilitySnapshot | Tests compare exact traces, d20, effective DEX score/modifier, other contributions and total. Natural 1/20 remain numeric check results, with no attack/save automatic outcome rules. Historical snapshots do not change when current effects change. |
| Editing/persistence | Existing effect editor adds initiative source/identity/condition/enabled fields and optional verified feat source selector; imports validate metadata | Legacy omitted type remains untyped; storage version and character schema retained. New source identifiers are optional additive metadata; no migration overwrites characters. |
| Ties | PHB 136 guidance shown: compare total initiative modifiers, then reroll remaining ties | Manual guidance only. No encounter tracker, tie sorting, group initiative, surprise manager or combat turn order implemented or claimed. |

Source policy and PHB page fingerprints (96, 136, 171–172, 312) are in src/rules-data/initiative.json; automated tests recompute them against the uploaded extraction. Reviewed available official PHBErrata02172006.pdf: no initiative or Improved Initiative correction. Member hash retained in the source record. Verification covers the listed rules, not every situational initiative effect.

Context support is deliberately bounded: current character condition IDs and check=initiative are available. Unknown when facts remain excluded with explanations. Attack/save inspector selections do not leak into initiative. Supplemental/target-specific effects, nonproficient-armor check penalties, duration clocks and other situational sources require explicit manual/verified initiative rows; they are not newly inferred. Generic user-entered sources are declarations, not automatically source-certified effects. Existing ability-zero/floor-review guards still withhold automatic character rolls when required.

Validation: **206 passed, 0 failed** (190 existing unchanged + 14 unit/source tests + 2 bundled React integration tests). Covers ordinary DEX, skill-only exclusions, armor Dex cap distinction, verified feat/duplicates, typed and untyped stacking/penalties, activation/context, equipped items, fear/sickness, temporary DEX, damage/drain, actual dice/immutable explanations, natural extremes, legacy/new reload, input validation and source fingerprints. Production build passed with the existing bundle-size warning. Desktop preview/editing/actual rolls and temporary-Dex activation/restoration/reload verified. Mobile remains unavailable/unverified. No complete rules correctness claim follows from these counts.

## Version 17 — source-aware skill checks and roll parity, 2026-11-01

Skills are now an integrated consumer of the unchanged shared modifier evaluator. Earlier descriptions of skills using legacy stacking are superseded only for this scope.

| Scope | Structured / deterministic status | Source verification and test boundaries |
| --- | --- | --- |
| Ranks and key ability | Existing SKILLS definitions and rank storage retained; check contribution floors fractional ranks and adds the existing effective ability modifier | PHB 62–63, 66–67. Actual ranks remain distinct from bonuses. Temporary effects, damage/drain and restoration tested. Advancement/cost/cap helpers preserved, not expanded. |
| Modifiers | One shared evaluation for all-skills, individual skill and explicit Strength/Dexterity/core Knowledge group rows | Shared typed highest/worst, source identities, conditions, exact when facts and suppression explanations. General/group/specific stacking and legacy omitted type tested. Arbitrary check/initiative modifiers do not spill into skills. Unknown facts/targets are excluded, not assumed. |
| Training | Ordinary trained-only checks require at least one actual rank | PHB 66–67, regression test corrects old half-rank acceptance. Bonuses never grant training. Limited Knowledge (PHB 78), Sleight of Hand (82) and Handle Animal special untrained tasks are not automated; Knowledge/Sleight inspector explicitly directs manual adjudication. |
| Armor | Existing armor and shield ACP add independently on marked skills; Swim doubles both; ordinary Open Lock/Ride unaffected | PHB 63, 80, 84, 122–123. Explicit fast-mount Ride task applies ACP; Tumble unavailable when armor reduces speed. Explicit nonproficiency flags extend ACP to other STR/DEX skills once. No class proficiency inference, encumbrance subsystem or automatic masterwork ACP adjustment; existing entered equipment values remain authoritative. |
| Skill synergy | Existing unconditional mappings moved to structured prerequisites (5 actual ranks, +2) | PHB 66 table checked; multiple qualifying independent synergies stack. Conditional synergies have not been generalized to ordinary checks. Skill bonuses do not satisfy rank prerequisites. |
| Existing feats/races | Existing core skill feat pairs, Skill Focus and blanket core racial bonuses moved to source-referenced records | PHB 16–20; 89, 93, 97–98, 100–101. Repeated Skill Focus records do not duplicate its bonus. Existing supplemental race.skills preserved without new PHB certification. Conditional racial/class task bonuses require explicitly entered, correctly scoped effects or manual adjudication. |
| Size/speed | Hide size table and existing Jump speed contribution | PHB 76–77. Corrected inappropriate multiplication of AC size modifiers for the extreme Hide sizes; all nine size categories tested. Specialized Jump task/DC rules remain manual. |
| Rolls and explanations | Table and inspector use evaluateSkill; actual rolls store exact trace, d20, ranks, effective ability, bonuses/penalties, context, conditions and total | PHB 63: natural 1/20 are not automatic outcomes. No DC, opposed outcome, immunity or success/failure is inferred. Task selection is local, reset on character changes/rolls and does not affect ordinary table rolls. Old log records remain readable. |
| Editing/persistence | Existing effect UI now exposes skill source/identity/condition/row activation fields and explicit groups; safe import validation | Bundled React tests exercise add/edit, condition activation, disable/reload, temporary DEX, table/inspector rolls and task isolation. No persisted character schema/rank/base-score replacement. |

Source fingerprints for the reviewed uploaded PHB pages are recorded in src/rules-data/skills.json and recomputed by automated tests. Official PHB 2006 errata member/hash was checked: Listen DC modifier corrections are recorded as DC rules outside this milestone, not falsely implemented as skill bonuses. Shared stacking and condition source evidence remains inherited from prior audited modules. Page fingerprint equality verifies evidence identity, not complete semantic correctness.

Validation: **231 passed, 0 failed** (206 prior tests with one corrected training expectation + 22 new unit/source tests + 3 React integration tests); production build passed with existing bundle-size warning. Desktop skill editor/conditional roll parity/temporary DEX/restoration/reload and layout verified. Mobile unavailable/unverified. AC, saves, attacks, initiative and other prior tests continue to pass. No claim that all skill-specific mechanics are represented, verified or tested.

Next bounded coverage gap: explicit task contexts and conditional synergy prerequisites, with verified limited untrained uses. Tools, DC/secret/opposed outcomes, take 10/20, specialized Craft/Perform/Profession, encumbrance/proficiency inference, masterwork transformations and supplemental/psionic exceptions remain outside this milestone.

## Version 18 — context-aware skill tasks and conditional synergies, 2026-11-01

This increment extends only the v17 skill consumer. Shared modifier stacking, ordinary skill synergies and advancement/rank storage are unchanged.

| Scope | Structured / deterministic / tested status | Verified evidence and boundary |
| --- | --- | --- |
| Task context | Declarative skill-tasks.json registry; generic normalization of skill/task, circumstances, current conditions, optional DC and descriptive environment/target notes | Validation rejects unsupported tasks/circumstances, mismatched skills and stale condition snapshots. Task facts come from the registry; conditions remain authoritative character state. Transient context and immutable roll snapshots do not migrate permanent characters. |
| Bluff → Disguise | +2 at 5 actual Bluff ranks when acting in character and confirming awareness of observation | PHB 66, 73. Both requirements are explicit; neither is assumed from merely having a disguise. Selected task is opposed by Spot; secret checks/recognition remain manual. |
| Scroll-related UMD | Separate +2 synergies from Decipher Script 5 ranks and Spellcraft 5 ranks | PHB 66, 83, 86. Both qualifying sources stack through the shared engine. Non-scroll/ordinary checks do not qualify. UMD training remains required. Activation, item DC derivation and natural-1 retry lockouts are unsupported and disclosed. |
| Rope escape | +2 from Use Rope 5 ranks only when escaping rope bonds; ordinary Escape Artist unaffected | PHB 73, 86. Existing ACP/shield contributions remain. Binder’s Use Rope +10 is structured opposition information, not a bonus to the escaping character. Opposition results/ties remain unresolved. |
| Geography → Survival | +2 at 5 actual Knowledge (geography) ranks for keeping from getting lost or avoiding natural hazards | PHB 66, 78, 84. No bonus on ordinary Survival; no environment/terrain or universal DC is inferred. Other terrain-specific Knowledge synergies are not implemented. |
| Ride | Existing fast-mount ACP moved into registry; verified default DC20; explicit bareback −5 source row | PHB 80, 122. Task/context penalties use shared stacking. Ordinary Ride has no ACP absent existing explicit nonproficiency. Mount size/action eligibility and consequences are manual. Explicit DM DC overrides retain their provenance. |
| Task-targeted sources | Optional skillTask metadata on existing skill effects, including general/group/individual targets | Shared typed bonuses/penalties, identities, character conditions and when facts preserved. Source labels for generic effects remain user declarations. Editing/import validation and ordinary/contextual roll isolation tested. |
| DC versus opposition | Known DC gets a numeric meets/below comparison; absent DC remains unresolved; selected opposed tasks reject fixed DC substitution | PHB 63–64, 73. Ordinary natural 1/20 never override arithmetic. DC comparison is not full task adjudication, item activation, opposed resolution or automatic consequence handling. |
| UI and history | Existing inspector adds task circumstances/DC/notes/source explanations; actual rolls retain the identical evaluated context and trace | React integration tests verify synergy/roll parity, task-specific editing, invalid DC blocking, reset after rolls, ordinary-table isolation and character reload. Legacy v17 logs remain readable. |

Source identity: src/rules-data/skill-tasks.json records reviewed PHB page fingerprints (63, 64, 66, 73, 78, 80, 83, 84–86, 122). Automated tests recompute those hashes against the uploaded extraction. The available official 2006 PHB errata member/hash was rechecked; no correction to these selected tasks/synergies was found. Listen DC modifier errata is not falsely applied as a check bonus or included as a newly implemented DC table.

Validation: **255 passed, 0 failed** (all 231 prior tests unchanged + 21 new unit/source tests + 3 React integration tests). Production build passed, with the existing bundle-size warning. Desktop task selection, both scroll synergies, actual known/unknown-DC rolls, source-filtered modifier editing, context reset, reload persistence, rope opposition and layout checked. Mobile unavailable/unverified. These tests do not establish complete skill rules coverage.

Unsupported: all unlisted tasks/conditional synergies, terrain-based Knowledge synergies, task-specific untrained exceptions, full DC tables, tools, environmental inference, opposed results/ties, action/target eligibility, secret checks, retries/UMD lockouts, task consequences, item/spell resolution and existing encumbrance/proficiency limitations. Next bounded candidate: verified untrained Knowledge/Sleight of Hand exceptions with explicit DC restrictions, using the same task registry. Not started.

## Version 19 — skill rank advancement and multiclass validation, 2026-11-01

This milestone reuses the existing per-level rank storage and cost/cap helpers. The skill-check/task engines and shared modifier engine are unchanged.

| Scope | Structured / deterministic / tested status | Verified evidence and boundary |
| --- | --- | --- |
| Core class skill points/lists | skill-advancement.json records the eleven core class allowances and represented skill lists, references and source fingerprints; tests check the existing catalog against them | Uploaded PHB 24, 28, 31, 34, 38, 40, 44, 47, 50, 54, 56 and table 4–1 on62. Existing catalog values are used; no invented class point values or unrelated classes imported. Conditional domain/class-skill grants remain outside the represented base lists. |
| First/later/human/minimum budgets | Pure allowance calculation and per-level ledger: minimum1 before multiplier, ×4 at first character level only, human+4 first/+1 later | PHB 9,13,58,62. Each class gained supplies that level's point allowance; no new ×4 for multiclassing and no budget transfer between levels. Tested low INT, human/nonhuman and six-level mixed-class examples. |
| Historical Intelligence | Recorded intAtLevel remains authoritative; missing/invalid snapshots are estimates and review issues | Existing records are never updated from current abilities automatically. Estimates cannot certify old budgets; new rank additions at incomplete historical levels are withheld pending explicit known correction. |
| New permanent Intelligence snapshot | Existing ability/shared evaluator reused for base/racial INT, applicable inherent bonuses and actual drain; enhancements and damage excluded | PHB58 explicitly distinguishes permanent changes from temporary damage/spell/item enhancements;233 confirms Fox's Cunning;302 covers inherent stacking. Same-level permanent increases apply before point gain. Other known permanent changes can be explicitly recorded; arbitrary effect names/types do not establish permanence. |
| Purchase cost | Reusable validator checks whole-point spending, exact rank gain, claimed price/class-skill status and selected level's budget | PHB58,62: class1 rank/point, cross-class0.5 rank/point, based on class advanced. Current cost helper and verified existing exceptions retained. Actual ranks remain separate from check bonuses. |
| Rank caps and multiclass | Existing historical prefix caps reused; any class already acquired can grant the higher maximum, while purchase cost stays independent | PHB59,62: level+3 versus half that value, no rounding. Future classes cannot justify earlier ranks. Earlier edits are tested against all following prefixes. No Pathfinder +3 class skill modifier. |
| Creation/level-up validation | Purchase controls reject invalid additions before state changes; creation/new-level completion revalidates full allocation | PHB62 says points cannot be saved. New completion requires spending that level's points. Backtracked INT changes cannot save an over-budget draft. Existing explicit distribution is user-triggered, not automatic redistribution. Legacy prior unspent/error records are reported separately rather than charged against the new level. |
| Explanations/legacy compatibility | Per-level ledger/report, specific purchase rejection reasons, unknown-history notices and manual history corrections | No stored rank/schema migration. Irregular existing purchases/imports remain intact and audited. Missing allocation history is not reconstructed. Manual Edit character/DM history corrections remain available with warnings. |
| Existing special cases | Able Learner cost exception and two-point skill-trick accounting preserved and regression-tested | No additional sourcebooks imported. These are inherited implementations, not a claim that historical feat acquisition timing or all supplemental/custom class skill grants are verified. |
| Checks and other systems | Existing ranks continue to drive source-aware skill checks, synergies and task rolls; no new stacking logic | Existing regression tests pass, including ability, AC, saves, attacks, initiative, tasks and roll parity. Actual desktop Spellcraft roll after multiclassing matched10 ranks+INT4+synergy2. |

Evidence is stored in src/rules-data/skill-advancement.json; tests recompute reviewed PHB page fingerprints. Available official PHB 2006 errata member/hash was rechecked with no relevant correction found. Recorded snapshots establish available input history, not independently proven acquisition dates. Catalog/custom data that was not newly source-reviewed is labelled accordingly; unknown class point data is a review issue rather than a fighter fallback.

Validation: **284 passed, 0 failed** (all255 prior tests unchanged +25 new unit/source tests +4 React integration tests). Production build passed with existing bundle-size warning. Desktop single-class/multiclass advancement, fractional costs, rank-limit rejection, temporary-INT exclusion, completion, reload, ledger and actual skill roll verified. Mobile unavailable/unverified. Existing character state, storage, authentication, DM overrides and shared modifier consumers preserved.

Unverified/unsupported: historical reconstruction without records; acquisition timing of feats, racial traits and permanent effects; conditional cleric-domain/other class-skill grants; free-text supplemental/custom classification; racial HD/race changes; retraining; custom point rules; automatic recognition of arbitrary permanent INT effects; and a full legacy reconciliation UI. Existing historical input bounds remain1–100, not a claim of a D&D ability-score ceiling. Next bounded candidate: explicit legacy skill-history review/reconciliation from known records. Not started.

## Version 20 — legacy skill history reconciliation assessment, 2026-11-01

Inspection found no actual incomplete player export requiring a new allocation editor: the one accessible QA example had complete per-level records. Original source01822c3 already stored levels[].skills and intAtLevel. Player data lives in individual browsers, so other players' histories could not be audited. No inference that all player histories are complete is made. This bounded milestone adds the smallest useful assessment/review and compatibility safeguards; no reconstruction pipeline or automatic migration.

| Scope | Implemented and tested status | Evidence / unresolved boundary |
| --- | --- | --- |
| Recorded-history verification | Five explicit states: verified recorded, partial, missing, conflicting, DM-confirmed declaration | Existing advancement audit checks chronological purchases, per-level budgets/INT, whole-point prices and caps. Legal current totals alone do not verify history. Completeness is not proof of the original decisions or authentication. |
| Missing versus conflicting information | Unknown INT/ledgers/class data/timing remain unresolved; only supportable violations are confirmed conflicts | Missing INT estimates do not prove an overspend. Unallocated points cannot be asserted from absent ledgers. Tests include a legal present total hiding an illegal earlier multiclass purchase. |
| Preserved characters and checks | Assessment is read-only; rank totals and original records are not rewritten; ordinary skills remain usable with review flags | Unit and React tests compare original records and derived skills/defenses; actual desktop Spellcraft+16 still rolled correctly with a deliberately missing QA snapshot. |
| Controlled manual correction | Existing history editor/Save/Cancel and per-level allocator reused, with a small collapsed facts/status review | QA confirms rejected/cancelled versus saved explicit INT input and reload. No new allocation solver or broad missing-ledger editor because no genuine input format requiring it was found. Missing allocations require original records rather than generated purchases. |
| New purchases | Existing v19 validator retained; additions are withheld where missing/invalid prior ledgers or class data make complete totals/caps unprovable | Existing checks remain usable; supplied DM notes do not waive this guard. A missing old INT snapshot with otherwise known totals does not block a legal new level's independent budget. Explicitly unverified historical levels remain guarded. |
| DM confirmation evidence | Optional local/import metadata with name/reference/note and canonical recorded-history basis | A declaration, not a verified DM identity or permission. Underlying missing/conflicting rules status stays visible; relevant changes/new levels make the declaration stale rather than silently renewing it. No authentication/DM role changes. |
| Persistence and compatibility | Storage version unchanged; optional metadata remains additive; original and irregular imports are preserved | Tests cover malformed metadata without calculation failure, JSON round trips, stale confirmations, missing versus recorded-empty ledger and ordinary advancement. No irreversible migration or required character rebuild. |

D&D evidence is inherited from and rechecked against uploaded PHB58–59/62 and available official PHB2006 errata. Existing class/cost/cap source fingerprints continue passing. The new status labels and confirmation bookkeeping are software metadata, not claimed sourcebook mechanics. Conditional class/race/feat exceptions, historical race changes, unrecorded grant timing and external aggregate formats remain outside verified coverage.

Validation: **309 passed, 0 failed** (284 prior unchanged +22 unit tests +3 React integration tests); production build passed with existing bundle-size warning. Desktop existing-record review, reversible missing-INT simulation, ordinary roll, explicit Save/Cancel, reload and normal next-level advancement checked. Mobile unavailable/unverified. No general legacy reconstruction or authenticated DM approval is claimed.

Next bounded candidate: source-verified cleric-domain class-skill grants with explicit acquisition history. Only build a missing-allocation adapter after a real incomplete export establishes its actual format. Neither task started.

## Version 21 — structured rule import infrastructure, 2026-11-01

This is an import-quality milestone. It introduces no new gameplay calculation or runtime imported-rule consumer. Source inventory, extracted data, source verification, import approval, engine integration and actual test execution remain separate evidence dimensions.

| Scope | Implemented / tested evidence | Limits |
| --- | --- | --- |
| Source registry | Extended original registry, stable IDs/hashes, known PDF ranges, explicit unknown printing/chapters, edition states, errata identity and rights holds;37 source records after adding the scoped SRD source | Existing commercial book edition declarations/full-download audit flags are preserved, not upgraded into whole-book verification or publication rights. |
| Extraction and record schemas | Explicit HTML heading and page-text JSON adapters; common rule metadata and distinct registered feat schema; existing prerequisite AST reused | Structured mechanics are supplied and reviewed, not guessed by a universal prose interpreter. Other categories are reserved and unsupported pending separate schemas. Original PDF/OCR work remains existing offline tools. |
| Source review | Section/file hashes, facts-in-section checks and separate reviewer receipts bound to exact proposals; actual uploaded PHB cross-checks for the pilot | Fingerprints identify evidence, not semantic correctness, publisher authentication or a user's DM role. No newly extracted record automatically becomes verified. |
| Conflict gates | Duplicate/source/definition/name/edition/reference/prerequisite/effect/errata checks, including reserved verified engine/prerequisite IDs | Existing records cannot be silently updated. Unmodelled comparison shapes and conflicting definitions require review; no automatic precedence or revision merger. |
| Staging / approval / import | Private persistent stage artifacts, exact-batch approval/rejection, dry-run, immutable journal, repeated-import NOOP and latest-import rollback | Review metadata is trusted local development input, not an authenticated review service. Cross-file interruptions are detected by the build's catalog/projection equality check. |
| Publication boundary | Only reviewed OGL records can project selected structured fields; source documents/reviews/raw facts are excluded; source/license integrity checked by production preflight | Unknown/proprietary material remains held. Private evidence is outside web assets. A full legal status determination for each uploaded commercial book is not claimed. |
| Pilot feats | Improved Initiative +4 initiative; Great Fortitude +2 Fortitude; Iron Will +2 Will, General/fighter eligibility metadata, existing IDs/source identities | SRD sections and uploaded PHB96/94/97 reviewed; source/page fingerprints and available official2006 errata identity retained. Actual import:0 additions/3 equal existing records preserved; repeat NOOP. No original feat overwritten. |
| Engine/test independence | Imported projection always NOT_INTEGRATED; declared test coverage remains UNVERIFIED by the importer | Existing three feat benefits continue through their original tested consumers. An imported reference record is not automatically executable, selectable or newly certified TESTED. |
| Compatibility | All existing309 tests pass unchanged, plus43 focused import/source/transaction/character-compatibility tests | No character/storage migration, auth/DM changes, shared engine rewrite or UI redesign. Existing runtime systems retain their scoped coverage above. |

Final validation: **352 passed, 0 failed**, full production build passed (37 reference files/4 embedded frontend resources), existing size warning only. Private source/staging identifiers absent from bundled Worker output. No new browser/mobile visual checks; unchanged React regression coverage passes and mobile remains unverified.

Continuation instructions and precise schema/stage/rollback boundaries: ARCANUM_IMPORT_PIPELINE.md and ARCANUM_SOURCE_REGISTRY.md. Next bounded candidate is an approved-feat runtime adapter with a small nonduplicate licensed batch; it is not started. Cleric-domain class-skill acquisition history remains an explicit separate backlog item. No claim of complete rulebook conversion or rules correctness follows from these tests.

Private-group clarification on resumption: sourcebook support is not SRD-only. Restricted/non-SRD sources may pass mechanical validation and explicit source/catalog review into the local protected catalog; uncertain web-export permission remains an independent hold. A controlled fixture tests non-SRD private import, persistence, rollback and export exclusion. No actual additional supplement was newly verified/imported in this sample. Final suite352 passed/0 failed; production build passed.

## Independent Version 21 audit addendum · 2026-11-01

Source inventory remains 37 identities (36 edition declarations and one verified edition for this importer). The three source-reviewed feat proposals preserved three legacy entries. There are zero newly committed feat definitions, zero projected rules and zero new executable capabilities through this pipeline.

Earlier conflict, transaction and source-verification claims are scoped to the tested happy paths. The audit confirmed stage and projection provenance bypasses, a concurrent lost commit, incorrect page identification, and untyped/ambiguous dependencies. Directory-link containment, errata hash presence and licensing-field validation were corrected. Final normal suite 355 passing; separate architecture acceptance suite 5 passing and 11 failing. These counts measure different things. Bulk import and runtime integration are blocked. See `ARCANUM_IMPORT_ARCHITECTURE_AUDIT.md` for the evidence matrix and re-review criteria.

## Version 21A persistence coverage · 2026-11-01

This milestone adds no rulebook or gameplay coverage. The real pilot remains revision 1, three preserved definitions and zero additions. New coverage is deterministic multi-process CLI transaction and fault-recovery evidence using synthetic records in disposable copies.

The importer now uses a shared kernel file lock, a durable single-snapshot commit including event/evidence retention and an exact projection, durable compatibility exports, and explicit recovery. Normal rejection of a stale batch is retained. 17 new tests cover disjoint/identical/conflicting concurrent writers, replay, failed approval writes, fsync/rename errors, SIGKILL, recovery, rollback and earlier acknowledged imports.

Approval and source-verification weaknesses remain 21B; duplicate/reference/page identity weaknesses remain 21C. The original independent concurrency gate now passes. The unchanged legacy recovery test still expects restoring only the old pair to succeed, while the new transaction protocol rejects it and requires snapshot recovery. The protocol and remaining limitations are documented in ARCANUM_IMPORT_PIPELINE.md and the audit addendum. Overall bulk-import/runtime readiness remains NOT READY — CORRECTIONS REQUIRED.

Final Version 21A validation. Normal regression suite **372 passed, 0 failed** (355 prior + 17 transaction tests). Independent audit suite **5 passed, 11 failed**, with the lost-update gate now passing and the unchanged legacy restoration expectation now failing. Ten other failures remain provenance/identity/version gates. Production build passed, unchanged Worker hash, and the actual pilot dry-run returned NOOP at revision 1. No deployment. Ready to proceed to the bounded Version 21B remediation, with overall import/runtime readiness still blocked.

## Version 21B approval/provenance coverage · 2026-11-01

No rulebook, character or executable mechanic was added. The real three-feat pilot stays at revision 1 with zero additions. Version 2 staged evidence is independently reassessed; authorized signatures bind records, sources, reviews, action, schema and catalog history. Event replay must reproduce approved catalog contents and projection. Recovery preserves the 21A transaction protocol while validating provenance before export. The exact old no-addition pilot checkpoint is retained without turning unsigned receipts into general approval authority.

Actual evidence is **382 passing normal tests**, including all 17 transaction cases and 10 new adversarial approval/projection tests. The original architecture suite is **10 passing / 6 failing**. Its original approval and eventless-projection exploits now fail closed. The obsolete recovery implementation expectation was replaced with equivalent snapshot safety assertions under explicit user authorization. The six identity/source/dependency failures remain visible for 21C. Production build passed and the Worker is byte-identical to Version 21; nothing was deployed.

Operator signatures prove key authorization and exact approved evidence, not authenticated human identity, correct source transcription or publication rights. Existing sourcebook and gameplay coverage claims are unchanged. Overall bulk-import/runtime readiness remains NOT READY — CORRECTIONS REQUIRED. Approval key custody and documented trust assumptions remain necessary.

## Version 21C identity/source validation coverage · 2026-11-01

Baseline 382 normal tests passed and the independent audit reproduced its six remaining failures. The original audit now passes 16/16. New coverage comprises 27 identity/source cases plus an actual multi-process CLI alias/reference persistence case. This is integrity coverage, not new gameplay automation.

Canonical identity includes namespace/category/ID/edition/version, reviewed aliases/names and explicit variant/revision relationships. Typed references and canonical dependency/AST views are checked before approval and during history replay. Acquisition graph analysis distinguishes impossible mandatory cycles from advisory/support links and reachable alternatives. Unknown legacy acquisition facts remain potential external roots, not verified qualification facts.

Document/source coverage now checks complete registry collisions, immutable IDs/hashes, metadata/edition agreement, explicit versions and original/derived lineage. Page-based claims require explicit hashed identifying/body/table/footnote spans and bounded ranges; missing or contradictory evidence stays blocked. Projection rejects changed approved source identities and excludes private extraction annotations. Human review of source semantics/OCR layout remains necessary.

PHB extracted pages 92–94 independently corroborate selected core feat prerequisite cases. The three original pilot definitions and existing verified gameplay support remain intact. No new rule was added to the actual catalog and no imported data was activated. No claim of full-book conversion, general PDF/OCR automation or broad executable support follows from these checks. The next gate is an independent 21D audit; larger imports and Version 22 remain outside this milestone.

Final Version 21C verification. Full regression **410 passed, 0 failed** (382 baseline + 28 new cases). Complete independent audit **16 passed, 0 failed**, with all six original remaining exploits failing closed. Production build passed with the original bundle-size warning; Worker SHA-256 matches Version 21. Actual pilot verification remains revision 1 / zero imported records / three preserved feat IDs. No deployment. Ready for an independent Version 21D audit only; mass-import and runtime readiness are not certified.

## Version 21D independent evidence qualification · 1 November 2026

No sourcebook, feat or executable mechanic was added. Coverage remains 37 source identities (36 DECLARED, one VERIFIED for this importer), three pilot proposals/preserved legacy feats, zero new approved catalog rules and zero imported gameplay capabilities. The new audit independently checks the PHB Augment Summoning school choice and Great Cleave prerequisites against existing extracted-page fingerprints. It does not certify complete PHB conversion or all source semantics.

Baseline and final normal regression suites pass 410/410, and the original audit remains 16/16. New acceptance gates in `audit/import-final-integrity.test.mjs` deliberately remain failing where independent invariants are unmet. They must be run separately from `npm test`; a green normal suite or build is not release certification. See `ARCANUM_IMPORT_FINAL_AUDIT.md` for final counts and per-test outcomes.

Verified scope includes exact signed-payload checking, event reconstruction, deterministic overlapping-writer rejection, interrupted signed recovery, ordinary source-fingerprint mismatch rejection and retained pilot preservation. Remaining gaps affect current alias/dependency consistency, canonical projection metadata, typed relationship declarations, original-document lineage/bytes, revocation of an earlier approval after rejection, manifest versions and active-event publication provenance after rollback/reimport. No invalid-signature bypass or new lost-write defect was demonstrated.

Only bounded feat effects have a schema. Other category names and typed references do not establish spell/class/item/monster import or runtime support. Bulk performance, review capacity, protected delivery and category-specific source evidence need additional validation. Version 22 is **NOT READY — CORRECTIONS REQUIRED**. Large-scale imports are **NOT READY — ADDITIONAL VALIDATION REQUIRED**. The live Version 21 deployment and existing gameplay remain unchanged.

Final 21D acceptance results: **12 passed / 11 failed** in 23 new independent tests. Together with the unchanged original audit, **28 passed / 11 failed** in 39 tests. All 410 normal regressions pass and the production build passes. The eleven failed assertions remain executable release gates, covering the eight findings F01–F08 in the final audit. No deployment.

## Version 21E lifecycle coverage · 1 November 2026

This milestone adds no sourcebook or gameplay capability. The actual catalog remains the three-feat no-addition checkpoint at revision 1, with zero new catalog/projected records. The existing pilot definitions, source fingerprints, saved characters and engines remain unchanged.

New coverage measures approval withdrawal and active publication provenance. Ordered signed decisions, exact authority/source/content binding, revoked-receipt rejection, explicit reapproval, immutable history and replay-derived introducing events are exercised in synthetic state-machine and actual disposable-CLI tests. Additional tests cover restarts, failure injection, interrupted rejection/rollback recovery, concurrent review/import/rollback, repeated operations and preservation of unrelated rules. Imported dependent generations are held after withdrawal; this is not general legacy-catalog drift remediation or new prerequisite execution support.

The 21D D17 and D23 reproductions now pass unchanged. Six finding groups remain open: canonical/alias reservation, complete projection identity, contradictory relationship categories, original-document lineage/byte checks, current legacy dependency validation and manifest versions. Normal tests, original audit, 21D audit and new focused tests remain distinct measures. Approval is not mechanical implementation or sourcebook-completeness certification.

Final test counts and build results follow below. Runtime integration remains **NOT READY — CORRECTIONS REQUIRED**, and large-scale imports remain **NOT READY — ADDITIONAL VALIDATION REQUIRED**. No deployment and no new runtime consumer.

Final Version 21E validation: **434 passed / 0 failed** in the complete regression suite with test-file concurrency 2 (410 baseline + 24 new cases), **24 passed / 0 failed** in the focused lifecycle suite, **16 passed / 0 failed** in the original audit, and **14 passed / 9 failed** in the unchanged 21D suite. Combined independent audit: 30 passed / 9 failed. Remaining assertions D01/D02/D03/D04/D05/D15/D16/D19/D20 map to F01/F02/F03/F04/F05/F07. D17 and D23 pass unchanged. Production build passed; Worker and actual revision-1 zero-addition pilot/projection are unchanged. No deployment. Both overall release decisions remain negative.

## Version 21F identity/reference coverage · 2 November 2026

No increase in ingested sourcebooks, extracted records, approved new records or executable rules. The three pilot feats remain the original no-addition checkpoint; imported runtime support remains zero. Source verification, review approval, current dependency compatibility and gameplay execution remain separate measures.

Integrity coverage now includes symmetric alias/public/canonical label ownership, typed relationship consistency, conflicting target rows, retained dependency revalidation against current catalogs, target identity/definition fingerprints, unchanged signed payloads and identity-complete derived projections. New synthetic and disposable-CLI tests cover legacy metadata drift, missing/changed targets, exact approval binding, NOOP rejection, authorized withdrawal/fresh approval, qualified versions, reload and rollback. Existing source-backed PHB numerical/multiple/choice/prerequisite tests are retained; no invented game rules or new source citations are used. Existing lifecycle/transaction tests retain deterministic contention, interruption and recovery coverage.

The corrected independent assertions are D01/D02/D03/D04/D15/D19 (F01/F02/F03/F05). The unresolved D05/D16/D20 (F04/F07) remain visible ordinary failures. Current source-lineage verification and original PDF byte checking are not certified by dependency hashes. No sourcebook-completeness or runtime-adapter readiness is inferred from the new coverage. Overall Version 22 and mass-import decisions remain negative; bounded Version 21G is the recommended next correction, not started here.

Normal regression evidence: **444 passed / 1 failed / 0 skipped** in one bounded concurrency-2 run. The disjoint-import case failed with a null child status, then passed **1/1** alone with unchanged assertions and its original 20-second child limit. A successful child import took 16.6 s in isolation; parallel-load sensitivity is plausible, not proven from the original incomplete diagnostic. The full run remains non-green. All 24 lifecycle tests and all 11 new current-reference tests passed within it; separate focused runs also passed 11/11 new cases and 51/51 existing identity/lifecycle cases. Production build passed and generated Worker/store/projection hashes remain unchanged. This is correctness evidence with an explicit execution-budget limitation, not scale certification.

Final separate audits: original **16 passed / 0 failed / 0 skipped**; Version 21D **20 passed / 3 failed / 0 skipped**. The remaining failures are exactly D05/D16/D20. Six 21F target assertions and the earlier 21E lifecycle/publication assertions pass without edits. Original source-lineage/byte and manifest acceptance failures remain release gates; Version 21G is the recommended next bounded correction with the regression execution caveat retained. No deployment or runtime activation.

## Version 21G source/manifest coverage · 2 November 2026

Coverage counts do not increase: no new sourcebook or feat was imported, the three pilot definitions remain preserved at revision 1 / zero additions, and imported gameplay capabilities remain zero. Original PDF fixtures, printings and errata replacements are explicitly synthetic; the existing source-backed pilot and PHB prerequisite checks are retained.

New integrity coverage distinguishes original byte hashes, extracted artifact hashes, page/span evidence, structured rule digests, processing versions and manifest generations. It exercises missing/changed originals despite equal extracted text, multi-step ancestry, source printing/version contradictions, repeated genuine registration, declared errata changes, wrong pages, manifest version/ID/path conflicts, modified inputs after approval, exact legacy signed-history preservation, rollback and source-aware interrupted recovery. Private/held records receive source validation too. None of this establishes executable rule support or whole-book transcription correctness.

The focused final suite passes **17/17**, including rejection of malformed nested source/version/format metadata before projection. D05/D16/D20 pass unchanged in the focused independent run. The subprocess harness now distinguishes deadline errors, signals and ordinary failures, without changing the original 20-second child limit. The old 21F null status cannot retrospectively identify its cause; contention probes passed and did not increment OOM counters. An earlier started regression was intentionally interrupted for the metadata correction and is not counted as a completed suite. A serialized complete regression with explicit outer limits is the final certification run; its outcome is recorded below rather than inferred from individual retries.

Unknown processing/original information is explicit, not invented. Current local paths are rehashed; a pure projection's retained-byte proof does not attest remote/current external files. Selected errata hashes do not establish universal errata precedence. Protected retention/access policy, bulk performance, category coverage and independent Version 21H review remain gates. No deployment or gameplay activation.

Completed 21G evidence: **462/462 full regressions** on `ec4ea76`, concurrency 1 with original child limits, zero skipped/cancelled tests, exit 0, 1,452.4 s; **17/17 focused**, **16/16 original independent audit**, **23/23 complete 21D audit**. No remaining failed independent assertion IDs. All lifecycle/transaction cases pass, including the previously intermittent disjoint-import case inside the full suite. Memory-event counters did not increase. The original 21F null-status cause remains unknown; this is a confirmed green serialized run, not certification of parallel-load stability. Production build passes and generated Worker/store/projection are unchanged. These integrity measurements add no sourcebook coverage, approved production rule or executable mechanic. Ready for independent **21H audit only**, with existing release/retention/capacity limits preserved. No deployment.

### Version 21G recovery — fresh execution qualification

The completed code was recovered unchanged at `4e607dd` (implementation `ec4ea76`). Fresh focused **17/17**, original audit **16/16**, and complete 21D audit **23/23** pass. Thus D05/D16/D20 stay corrected and the independent audit has no remaining failed IDs. No new sourcebook, approved record, executable rule or test definition was added during recovery.

The fresh complete regression is **460 passed / 2 failed / 0 skipped / 0 cancelled**, exit 1, concurrency 1, 1,742.2 s. E14 and the disjoint-import case timed out during imports: helper limit 20,000 ms, elapsed 20,044/20,069 ms, SIGTERM/ETIMEDOUT. Memory-event deltas are zero. The same cases passed **2/2** in a narrow unchanged-limit diagnostic; successful imports approached 18.7 s. This does not restore a green complete run. The prior 462/462 result remains historical, not the current recovery result. Build/store verification pass with identical Worker/projection and no runtime/data change. Source integrity coverage is retained; full-regression reliability remains blocked pending measured runtime/deadline analysis. No deployment, activation, Version 21H or Version 22 work.

### Version 21G-V — regression infrastructure qualification

Measured selected baseline reproduces both timeout failures (0/2). Two-worker diagnostic completes the same unchanged scenarios (2/2), with valid import work lasting 22.868 s. Repeated canonical serialization of the full reference inventory and signed history dominates measured CPU; lock/fsync are milliseconds. The fixture watchdog is now explicitly infrastructure-only (60 s, SIGKILL); functional deadlines remain separate. Default full-suite file concurrency is 1, with a 300 s test watchdog. Two new harness regressions cover failure preservation and termination of a stalled child trapping SIGTERM; watchdog suite is 3/3. Final full/audit/build checks are pending at this checkpoint. This changes no rulebook, source, approved-record or executable-mechanics coverage. No deployment or gameplay activation.

21G-V final result: **464/464 complete regressions**, exit 0, 1676.1 s; E14 alone **1/1**, disjoint alone **1/1**, selected two-worker verification **2/2**, watchdog checks **3/3**. Original audit **16/16** and complete 21D audit **23/23**, with no remaining failed IDs or changed assertions. Build and real-store verification pass; Worker/projection hashes and the three pilot definitions remain unchanged. Full-run memory/throttling deltas are zero. The old-policy 0/2 reproduction remains recorded. Only test execution and two infrastructure regressions changed; rulebook ingestion, verified source records and deterministic mechanical support are unchanged. Ready for independent **21H review only**; full-history capacity and historical host-variation limits remain explicit. No deployment, runtime activation, bulk import or next milestone. See `audit/evidence/version-21gv.json` and the final audit for exact results.

## Version 21I — global identity ownership

The unchanged H01/H02 baseline reproduced both defects at `adb2804` (1/3 H gates passed). Current validation previously skipped every entry sharing the imported record's ID when trying to exclude its own index row. Unreferenced rules could therefore retain a signed payload while losing exclusive public-ID ownership.

`assertIdentityOwnership` now takes legacy and imported owners separately. Every current public ID has one owner across categories, sources and versions. Canonical identities cannot have two owners. Aliases cannot shadow public or canonical labels. Only qualified canonical labels may be shared across distinct types/versions under different public IDs. Identical data in two independent owner rows does not establish reviewed equivalence. Nested legacy definition identities use the same normalization as the reference index.

The invariant runs during authorized import reconstruction (including replay) and current catalog validation before projection/dependency evaluation. Thus ordinary import/NOOP, preflight, projection and recovery use the same rule. All retained imported records are checked, including held or unreferenced ones. A separate signed superseding definition needs a distinct stable ID/version and reviewed source relationship. Automatic remapping or in-place replacement is still forbidden. Withdrawal and rollback preserve historical signatures and can remove the conflicting imported owner through the existing repair workflow.

Historical validation uses retained inventory. Current delivery validates against today's full inventory. A changed legacy inventory can invalidate a previously signed generation without falsifying its signatures. Older ambiguous histories fail closed and require explicit review, never re-signing. The existing no-addition pilot checkpoint remains intact.

Implementation checkpoint evidence: the original H01/H02 now pass without assertion edits. The initial combined targeted suite passed. New focused tests cover public/type/alias/canonical collisions, unrelated legacy duplicates, source-backed version supersession, rollback, immutable selections/history, pilot NOOP preservation and nested legacy identities. Final validation is pending at this checkpoint. The separate temporary-file packaging defect remains open. No gameplay, character, authentication or deployment change.

### Version 21I final validation

Policy/implementation checkpoint `f5c436373fe21f1b0f36bfe07a12c4a89acd6c57` was tested with unchanged 21H assertions. The original H baseline was **1 passed / 2 failed**, exit 1. On the correction, all three H gates pass, including H01 and H02. No independent assertion was changed.

| Check | Fresh result |
| --- | --- |
| New ownership tests | **11 passed / 0 failed**, exit 0, 4.292 s |
| Complete regression, one serialized run | **475 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 1714.447 s (28.6 minutes) |
| Original independent audit | **16 passed / 0 failed**, exit 0, 29.779 s |
| Complete 21D audit | **23 passed / 0 failed**, exit 0, 281.03 s |
| Complete original 21H acceptance suite | **3 passed / 0 failed**, exit 0, 38.337 s |
| Production build from an isolated archive | **Passed**, exit 0, 5.315 s |
| Actual real-store verification | **Passed**, exit 0, revision 1, zero additions |

The 475 tests comprise the original 464 plus 11 new identity regressions. The full run used `timeout -k 15s 40m npm test`, file concurrency 1, existing 300-second test and 60-second fixture watchdogs. The outer budget was declared before launch. No timeout was changed during execution, no full suite overlapped and no full rerun was needed. Full-run memory-event counters were unchanged at zero. The initial combined identity/reference/H check also passed 41/41 before final nested-identity normalization.

The isolated build retains Worker SHA-256 `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600` and the existing Vite size warning. Store projection hash remains `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Real pilot definitions, player data, gameplay, authentication and DM controls were not modified. No signing secrets or new rulebook material were added. Audit scripts are byte-for-byte unchanged. Exact commands, counts, exit codes, output hashes and baseline evidence are in `audit/evidence/version-21i.json`; raw logs remain ignored under `.qa/21i`.

Actual changed files are `scripts/rule-import/identity.mjs`, `scripts/rule-import/catalog.mjs`, `tests/import-global-identity.test.js`, `ARCANUM_PROGRESS.md`, `ARCANUM_RULES_COVERAGE.md`, `ARCANUM_IMPORT_RELEASE_READINESS.md`, `ARCANUM_IMPORT_PIPELINE.md` and `audit/evidence/version-21i.json`.

The H01/H02 identity blocker is corrected under the verified local-store contract. Recovery and ordinary preflight now agree on current ownership. Ambiguous historical inventories fail closed and require explicit reviewed resolution. A supersedes relationship permits a separately reviewed source version with a distinct public ID; it grants no automatic remapping or in-place replacement.

**Ready for the separate build-packaging correction milestone.** The 21H build-interference finding remains open and its diagnostic is unchanged. This milestone does not independently certify Version 22 or bulk-import readiness. The prior 21H decisions remain historical audit decisions pending appropriate follow-up review. No deployment or following milestone was started.

## Version 21J — deterministic packaging

The pre-change 21H probe reproduced both temporary-file defects. The root cause was recursive selection of dist files followed by a second filesystem read when copying. Production now uses a maintained hash/size/MIME allowlist for the exact 37 established references and in-memory compiler output for the frontend and Worker. Copying and metadata share captured bytes. Required frontend routes remain mandatory, source graph boundaries reject private directory imports, and final output validation rejects unexpected entries or altered bytes.

Implementation scope is packaging only. Existing rule/source/approval preflight remains the normal build's first step. Targeted packaging checks and two isolated full builds pass before the complete verification checkpoint. The fresh full regression and audit reruns are pending. See `ARCANUM_BUILD_PACKAGING.md` for the input contract, maintenance procedure and Sites handoff limits. No deployment, rulebook import, character or gameplay change.

### Version 21J completed verification

Checkpoint `4f7aeb46a42c5baa40bf91c059827f2340cd0d85` passed **14/14** packaging checks, **489/489** complete regressions (one serialized run, 1639.381 s), original audit **16/16**, 21D **23/23** and unchanged 21H **3/3**, with no failed/skipped/cancelled cases. Two final isolated production builds passed and produced identical manifests, all 37 reference files and both dist files. Every copied reference matched its recorded hash. The Worker remains `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Real-store verification passed at revision 1 / zero additions. Memory-event counters did not increase. No deployment or application/importer data change.

The old packaging reproductions are retained. Selection now uses pinned references and in-memory compiler output; handoff verifies only the two authorized dist files. Trusted source/toolchain review and serialized builds/uploads remain required. Outputs must be used only after success. Ready for the next independent bounded Version 22 readiness decision, without certifying the adapter or bulk imports. See `ARCANUM_BUILD_PACKAGING.md` for the exact file list/contract and `audit/evidence/version-21j.json` for commands, hashes and complete build inventories. No following milestone was begun.

## Version 22A — feat runtime adapter coverage · 6 December 2026

| Measure | Count |
| --- | --- |
| Rulebooks ingested / structured records | Unchanged |
| Allowlisted runtime feat bindings | 3 possible (Improved Initiative, Great Fortitude, Iron Will) |
| Active bindings, real store | **0** (pinned legacy checkpoint only) |
| Active bindings, disposable signed fixture (tests only) | 3 |
| New executable mechanics | 0 (bindings only point at existing engine owners) |
| Source verification of the three benefits | SRD-verified; sourcebook and errata check by the owner pending; retained PHB page fingerprints match |

The adapter is not wired into the UI or calculations yet. Imported gameplay consumption remains absent. Supplemental (non-SRD) feats need their own reviewed allowlist entries, owners and tests; the derivation and runtime are keyed by typed ID and registered source, not limited to SRD sources.

## Version 22B — feat facts coverage · 6 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Structured, quoted feat prerequisite records | 8 | 17 |
| Class-granted bonus feats modelled | 0 | 28 grants over 10 core classes (sorcerer has none) |
| Recorded rule conflicts for these grants | 0 | 1 (PRO-001, DM review) |
| Source verification | — | PHB extracted text quoted and fingerprinted, SRD agrees, errata pending |
| New executable stat effects | — | 0 (grants only affect "has feat" and prerequisite checks) |

Supplemental classes and choice-dependent grants are not covered yet; the data format is keyed by class ID and cited book, so supplement grants can be added as reviewed records.


## Version 22C — prestige class entry coverage · 6 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Prestige classes with a structured, quoted entry check | 0 | 1 (Duelist, DMG p. 185) |
| Prestige classes without a check (level-up shows a review notice, as before) | all | all others |
| Prerequisite operations | all, any, ability, bab, feat | + skill (ranks) |
| Source verification | — | SRD agrees; DMG extracted text quoted and fingerprinted; errata pending owner check |
| New executable stat effects | — | 0 (entry checks only gate the level-up dialog) |

Further prestige classes are added as data records in `src/rules-data/class-entry-requirements.json`. Classes whose requirements need operations not yet supported (alignment, spellcasting ability such as "able to cast 3rd-level arcane spells", class features such as sneak attack, languages, special or roleplay requirements) need new reviewed operations first; until then they stay at "review".

## Version 22D — SRD prestige class skill points · 17 December 2026

| Measure | Before | After |
| --- | --- | --- |
| DMG prestige classes in `src/srd-classes.json` whose skill points match the source | 8 of 15 | 15 of 15 |
| SRD classes (base, NPC, prestige) whose catalog skill points are checked by a test against the bundled SRD text | 0 | 27 of 27 |
| DMG prestige classes checked by a test against the extracted DMG page text | 0 | 15 of 15 |
| Source verification | — | SRD text and extracted DMG text agree for all 15; printed book and errata not re-read |

Supplement classes in `src/book-classes.json` (275 entries) were not reviewed in this step. A quick scan found the loremaster duplicate with 2 points (shadowed at runtime by the SRD entry); it was not a full review of the other entries.

## Version 22E — cleric domain class skills · 23 December 2026

| Measure | Before | After |
| --- | --- | --- |
| PHB cleric domains recorded as structured, quoted data | 0 of 22 | 22 of 22 (pp. 185-189) |
| Domains whose class-skill grant is applied | 0 | 5 of 5 (Animal, Knowledge, Plant, Travel, Trickery) |
| Domain choice stored on the character | no (free-text book option only) | `clericDomains`, optional |
| Choice checks | — | count, duplicates, unknown IDs, alignment domains, domains without cleric levels |
| Source verification | — | PHB extracted text and bundled SRD cleric entry agree; printed book and errata not re-read |

Supplement domains, the deity domain table, other granted powers, domain spells and domain spell slots remain unsupported or manual. Conditional class-skill grants from other sources (not domains) remain outside the represented base lists.

## Version 22F — sourcebook and errata check · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| 22A-22E rule records checked against the owner's PDFs (byte-identical to the cited files) | 0 | all: 3 feat benefits, 28 class feat grants, 17 prerequisite records, Duelist entry and timing, 15 DMG prestige skill point values, 22 domains and the class-skill rule |
| 22A-22E rules checked against the official PHB 02/17/2006 and DMG 3/10/04 errata | 0 | all of the above; no errata entry applies |
| Records marked errata `CHECKED` | 0 | class feat grants (28), Duelist entry, cleric domains; the nine 22B prerequisite records lost their pending-errata limitation |
| Open rule conflicts | PRO-001 | PRO-001 (rechecked, unchanged) |
| Supplement classes (`src/book-classes.json`, 275) whose hit die and skill points were compared with book text | 0 | scan of all 275; 10 wrong classes plus the loremaster duplicate confirmed on page images and corrected (DATA-004) |
| Supplement classes without any class skill list | not tracked | 86 (DATA-005, open) |

Passing the scan is not a page-by-page review of the other supplement classes. Supplement errata (Complete Divine, Book of Exalted Deeds, Eberron Campaign Setting and others) were not reviewed.

## Version 22J part 1 — prestige class spellcasting requirements · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Prestige classes with a structured, quoted entry check | 1 (Duelist) | 4 (+ Mystic Theurge p. 192, Eldritch Knight p. 188, Arcane Archer p. 176) |
| DMG prestige classes in the SRD catalog still on the review notice | 14 of 15 | 11 of 15 |
| Prerequisite operations | all, any, ability, bab, feat, skill | + spellcasting, martialWeapons, race; feat choiceLabel and reviewChoices |
| Classes with a reviewed spellcasting tradition | 0 | 9 (PHB bard, sorcerer, wizard, cleric, druid, paladin, ranger; DMG assassin, blackguard) |
| Classes reviewed for proficiency with all martial weapons | 0 | 15 (8 grant it, 7 do not) |
| Source verification | — | Quotes checked against fresh extractions of the owner's PHB, DMG and Complete Arcane PDFs; PHB and DMG errata checked (no entries); Complete Arcane errata not available; bundled SRD agrees |
| New executable stat effects | — | 0 (entry checks only gate the level-up dialog) |

Supplement spellcasting classes have no reviewed tradition yet and lead to review. The remaining DMG prestige classes with spellcasting requirements (archmage, loremaster, hierophant, arcane trickster, thaumaturgist, dragon disciple, Red Wizard) need further operations (ENTRY-003).

## Version 22J part 2 — DMG prestige classes with alignment and special requirements · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Prestige classes with a structured, quoted entry check | 4 | 8 (+ Horizon Walker p. 189, Dwarven Defender p. 186, Assassin p. 180, Blackguard p. 181) |
| DMG prestige classes in the SRD catalog still on the review notice | 11 of 15 | 7 of 15 (arcane trickster, archmage, dragon disciple, hierophant, loremaster, shadowdancer, thaumaturgist) |
| Prerequisite operations | + spellcasting, martialWeapons, race | + alignment, special |
| Source verification | — | Quotes checked against a fresh extraction of the owner's DMG PDF; DMG errata checked (no entries); bundled SRD agrees |

## Encumbrance by weight · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Carrying capacity and load | weight sum only | Table 9–1, Tremendous Strength, size/quadruped multipliers, Table 9–2, overload |
| Load effects applied (opt-in per character; default: shown only, owner decision) | none | max Dex, check penalty (worse of armor and load), speed, run, armor-restricted features (barbarian, monk, scout, swashbuckler, Tumble) |
| Reduced speed values matching the sources | 20, 30, 60, 90 ft. | all nine listed base speeds (20–100 ft.); others flagged |
| Quoted, fingerprinted passages | 0 | 25 (PHB, Rules Compendium, Races of Stone, Complete Adventurer, Complete Warrior) |
| Table rows cross-checked between two books | 0 | 29 of 29 |
| Source verification | — | extracted page text; printed books and errata not re-read |

Unsupported: weights of armor and weapons sized for non-Medium wearers, carrying capacity modifiers other than Strength, container weights, quadruped race data, lifting/dragging automation, fly speed under load.

## Version 22H — experience points and level thresholds · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| XP thresholds as structured, quoted data | none | levels 1-30 (PHB Table 3-2 p. 22, DMG Table 6-19 p. 206); beyond 30 by the DMG p. 206 rule |
| XP stored on the character | no | `experience` ledger, optional (start, award, spend, DM correction) |
| ECL used for thresholds (level adjustment, DMG p. 172) | — | yes; racial Hit Dice not modeled |
| One level per award (PHB p. 58) | — | applied, with the excess shown as not kept |
| XP spending limit (PHB pp. 88, 140) | — | applied |
| Multiclass XP penalty (PHB p. 60) | — | applied for base classes and the 7 PHB races; prestige classes do not count (owner's campaign ruling, XP-001); DM ruling per award when a custom class or an unrecorded favored class changes the result |
| Level-up check against XP | — | warning plus DM override when the XP is short |
| Source verification | — | PHB and DMG extracted text and owner's PDFs; PHB 02/17/2006 and DMG 3/2004 errata checked (no entry applies) |

Encounter awards (DMG Table 2-6), story awards, level loss (death, energy drain), racial Hit Dice and favored classes of supplement races remain manual or unsupported.

## Combat options and full-attack sequences · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Fighting defensively, total defense (incl. 5 Tumble ranks synergy) | manual effect | applied to attacks and dodge AC (PHB pp. 140, 142–143, 85) |
| Combat Expertise, Power Attack | manual effect | applied with the BAB cap, the 5-point Combat Expertise cap, melee only, Power Attack ×2 two-handed and no damage with light weapons except unarmed strikes (PHB pp. 92, 98) |
| Charge | manual | +2 on one melee attack, −2 AC, ranged attacks and extra attacks unavailable (PHB pp. 154–155) |
| Two-weapon fighting | not modelled | Table 8–10 penalties, Two-Weapon Fighting, Improved and Greater Two-Weapon Fighting extra off-hand attacks, ½ Strength bonus on off-hand damage (PHB pp. 160, 134, 95–96) |
| Flurry of blows, Greater Flurry | not modelled | −2/−1/0 by monk level, second extra attack at 11th, monk weapons only, lost in armor or with a medium/heavy load (PHB pp. 40–41) |
| Rapid Shot | not modelled | extra ranged attack, −2 on each (PHB p. 99) |
| Attack sequence per weapon | BAB iteratives only | explicit sequence per weapon, used by roll buttons, roll inspector and saved rolls |
| One-handed weapon held in two hands | not modelled | 1-1/2 × Strength bonus and Power Attack ×2 for the chosen weapon; nothing for light weapons (PHB pp. 98, 113, 134) |
| Quoted, fingerprinted passages | 0 | 26 (PHB, Rules Compendium) |
| Source verification | — | all quotes re-checked against a fresh extraction of the owner's PHB PDF; PHB errata (02/17/2006) checked: the p. 99 entry (Run) and the p. 155 entry (overrun on a charge) change none of these rules |

Unsupported (CBT-005): double weapons, Manyshot and Improved Rapid Shot, Spring Attack, Whirlwind Attack, Cleave, Two-Weapon Defense, shield-hand checks for two-handed grip, round tracking (CBT-004).

## Conditions with automated effects · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Conditions on the sheet | 12 | 27 (adds cowering, dazzled, deafened, disabled, dying, fascinated, flat-footed, grappling, helpless, invisible, paralyzed, pinned, stable, staggered, unconscious) |
| Implied conditions | none | unconscious and paralyzed → helpless; dying and stable → unconscious; pinned → grappling |
| Attack modifiers | fear, sickened, entangled, prone | + dazzled −1, invisible +2 (vs. sighted), grappling −4 (light weapons and unarmed only); panicked keeps −2 per Rules Compendium p. 53 (CND-003) |
| Attack availability | none | no actions / unable to attack disables attack buttons; staggered and disabled allow one attack; prone allows only crossbows and shuriken among ranged weapons; fatigued, exhausted, entangled cannot charge; grappling forbids two-weapon fighting |
| AC | blinded, stunned | + cowering −2 and no Dex; flat-footed no Dex (uncanny dodge keeps it); helpless and pinned Dex −5, dodge lost; helpless −4 against melee in the AC context check |
| Initiative, skills, speed | fear, sickened | + deafened −4 initiative; dazzled −1 Search/Spot; fascinated −4 Listen/Spot; blinded −4 Search; disabled half speed |
| Quoted, fingerprinted passages | — | 29 (PHB glossary and combat chapter, DMG p. 300, Rules Compendium pp. 5, 35, 53) |
| Source verification | — | fresh extraction of the owner's PHB, DMG and Rules Compendium PDFs; PHB 2006 and DMG 2004 errata checked (no condition entries) |

Unsupported (CND-002, CND-005): paralyzed Strength/Dexterity 0 outside AC, blinded skill penalties other than Search, deafened Listen and spell failure, energy drain and negative levels, confusion behaviour, condition durations.

## Natural attacks · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Natural weapons on the sheet | not modelled | listed per character (bite, claw, gore, slam, sting, tentacle, other; damage dice; count; primary flag), validated on import |
| Attacks per natural weapon | — | one per weapon and per count, no iterative attacks from a high BAB (RC p. 100) |
| Primary and secondary | — | primary at full bonus with full Strength, 1-1/2 × Strength bonus for a sole natural attack; secondary −5 and ½ Strength bonus; Strength penalty always in full (RC p. 100, MM p. 6) |
| Multiattack, Improved Multiattack | — | secondary −2 (MM p. 304) or 0 with ½ Strength kept (Draconomicon p. 70); prerequisite reported |
| Natural and manufactured weapons | — | weapon keeps its iteratives with no two-weapon penalty, all natural attacks secondary (RC p. 100, MM pp. 299, 311) |
| Interaction | — | Power Attack adds damage (PHB p. 98), Weapon Finesse applies (PHB p. 102), grappling −4 and one natural weapon (PHB p. 156, RC p. 101), charge +2, total defense, two-weapon penalties not applied |
| Quoted, fingerprinted passages | 0 | 16 (Rules Compendium, PHB, Monster Manual, Draconomicon) |
| Source verification | — | RC, PHB and Draconomicon quotes re-checked against a fresh extraction of the owner's PDFs; Monster Manual quotes only against the stored book text (no MM PDF in the staged folder) |

Unsupported (NAT-004 to NAT-006): limb/hand checks, special attacks (rake, pounce, rend, improved grab, constrict), Weapon Focus and Improved Natural Attack for natural weapons, size-scaled damage dice, monster entries as data.

## Supplement class errata · 25 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Supplement errata reviewed for catalog class data | none | Complete Adventurer (2005-08-02), Complete Divine (2004-09-10), Complete Arcane (2005-03-16), Complete Warrior (2005-08-01), Eberron Campaign Setting (2006-02-06), Book of Exalted Deeds (2006-02-06) |
| Corrections applied to class data | 0 | 2 errata (scout class skill, shugenja spell table) and 1 extraction fix (shugenja 20th-level 0-level spells) |
| Build preflight | — | `class-errata.json` records valid, names its catalog class and reference entry, fingerprinted page for the extraction fix |

The errata entries of these books were read against the class data Arcanum stores (hit die, skill points, class skills, spell tables). Only the two above change stored data. Entries for class features, spells, feats, items and sample characters are noted in ERRATA-001 for when those are modeled.

## Errata check of older core rules data · 25 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Core rules-data files with a recorded errata review | ability effects, ability floors, initiative, skills, skill tasks, skill advancement and the 22A-22J records | plus armor class, attack rolls, modifier stacking, save immunities, saving throws; spellcasting traditions moved from pending to `CHECKED` |
| Spellcasting traditions verification | `SOURCEBOOK_VERIFIED_PENDING_ERRATA` (Complete Arcane errata missing; two quotes compared with stored text only) | `VERIFIED`, errata `CHECKED` (Complete Arcane errata has no p. 72 entry; PHB pp. 31 and 57 quotes match a fresh extraction) |
| Open rule conflicts | PRO-001 | none in this area: PRO-001 resolved by the official D&D FAQ v.3.5 (p. 10) in favour of the rule Arcanum already applies |

Method: every PHB and DMG page cited by a rules-data file was compared with the page list of the PHB errata (2006-02-17) and DMG errata (2004-03). The overlapping entries were read: PHB p. 37 (wild shape, a thousand faces), p. 44 (special mount spell level), p. 151 (soft cover vs ranged attacks), p. 155 and p. 157 (no overrun on a charge), p. 203 (baleful polymorph), p. 208 (chaos hammer), p. 78 (Listen DC modifiers, already recorded in `skills.json`) and DMG p. 290 (supernatural abilities cannot be dispelled). None changes a modeled rule: cover and overrun are not modeled, and the spell and class feature entries concern other text on the same pages. The Main 3.5 FAQ was searched for the modeled topics; it agrees with Divine Grace using the current Charisma modifier, uncanny dodge covering only flat-footed and invisible attackers, and Weapon Finesse applying to every qualifying weapon.

Not checked here: supplement errata other than Complete Arcane, the 3.0-era PHB corrections in the archive (not applicable to 3.5), and the files reviewed in their own milestones (combat options, conditions, encumbrance, natural attacks).

## DMG prestige class entry checks, part 3 · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| DMG prestige classes with a structured, quoted entry check | 8 of 15 | 13 of 15 (added hierophant, shadowdancer, thaumaturgist, arcane trickster, dragon disciple) |
| Requirement operations | ability, BAB, feat, race, skill, spellcasting, martial weapons, alignment, special | plus feat type, sneak attack dice, cast a named spell, spontaneous arcane casting, skill with category |
| Reviewed entry facts | — | 17 PHB metamagic/item creation feats, sneak attack for rogue, assassin, blackguard, spontaneous arcane casting for bard, sorcerer, assassin, whole-list access for cleric and druid, wizard cantrips (32 quoted passages) |
| Source verification | — | DMG pp. 177, 184, 188, 195, 196 and the PHB/DMG fact pages re-checked against a fresh extraction of the owner's PDFs; DMG errata (no entry for pp. 176–207) and PHB errata (no entry for the pages used) checked |

Not automated (ENTRY-004 to ENTRY-007): Perform category; dragon disciple race and language; supplement metamagic feats and sneak attack sources (archmage and loremaster are automated since part 4; the assassin table/text conflict is settled by the errata primary-source rule: text).

## DMG prestige class entry checks, part 4 · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| DMG prestige classes with a structured, quoted entry check | 13 of 15 | 15 of 15 (added archmage, loremaster) |
| Requirement operations | … plus feat type, sneak attack, named spell, spontaneous arcane, skill category | plus skill count, feat choice count, spell schools known, spells of a school able to cast; feat type lists, feat with several allowed choices |
| Spell school data used for entry checks | — | 605 SRD spells; PHB entries credited where they agree with the SRD (601 of 602) |
| Source verification | — | DMG pp. 178, 191 and PHB pp. 32, 172 against the stored page text (fingerprints); no fresh PDF extraction (owner's computer not connected); DMG errata result carried over from part 3 |

Not automated (ENTRY-008, ENTRY-009, DATA-006): whether a cleric's or druid's class list counts as "knowledge" for the archmage; supplement spell schools; supplement spells on cleric and druid lists; Knowledge (psionics); wrong levels of four PHB spell entries.

## PHB and DMG class tables against the stored book text · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Class tables checked by a test against the stored book page text | 0 (built from the SRD only) | 26: 11 PHB base classes (hit die, base attack, Fort/Ref/Will for all 20 levels, spells per day of the 7 casters) and 15 DMG prestige classes (hit die, base attack, saves, spells per day of assassin and blackguard, spellcasting advancement per level) |
| PHB base class skill lists and skill points checked against the class descriptions | not by test | 11 of 11 (Speak Language is not an Arcanum skill) |
| Errors found | — | 1: archmage 3rd level did not advance arcane spellcasting (DATA-007, fixed) |
| Supplement prestige classes with "+1 level of existing class" rows not offered at level-up | not tracked | 27 (DATA-008, open, needs a book check per table) |
| Source verification | — | stored page text of the PHB and DMG; no fresh PDF extraction (owner's computer not connected); errata not re-read for the class tables |

Also re-read against the stored page text in this step, without finding errors: skills.json (synergies Table 4–5, feat and racial bonuses), the saving throw, save immunity, initiative, skill task, armor class and attack data, the bonus spell formula (Table 1–1), monk AC and speed, the encumbrance tables and the spellcasting traditions. The adept (DMG NPC class) table was not included.

## Supplement prestige class spellcasting advancement (DATA-008) · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Supplement prestige classes whose "+1 level of existing class" levels advance spellcasting at level-up | 0 of 27 found | 25 (BoED 10, Complete Divine 4, Draconomicon 8, ECS 2, Races of the Dragon 1) |
| Quoted, fingerprinted passages | 0 | 50 (class table heading and spellcasting paragraph per class) |
| Classes limited to named classes | — | 4 (stalker of Kharash, swanmay, exorcist of the Silver Flame, dragon devotee) |
| Not changed | — | uncanny trickster (class features, not spellcasting), yuan-ti cultist (Savage Species, hidden) |
| Open | — | seeker of the Misty Isle 5th and 10th level (table and paragraph disagree) |
| Source verification | — | stored page text only (owner's computer not connected); supplement errata not checked |

For the PDF check: seeker of the Misty Isle (Complete Divine pp. 61-62) table versus paragraph at 5th and 10th level; and, as a spot check, the 50 quoted passages, since all come from the stored extraction.
## Class feature uses per day and week · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Uses derived from class levels, abilities and feats | none (manual trackers only) | 13 PHB features: rage, bardic music, turn or rebuke undead (cleric, paladin, Extra Turning), wild shape, elemental wild shape, Stunning Fist, wholeness of body, abundant step, quivering palm, empty body, smite evil, lay on hands, remove disease |
| Units | uses | uses, points (lay on hands, wholeness of body), rounds (empty body) |
| Rest | manual trackers reset | daily uses restored; weekly uses (remove disease, quivering palm) kept, with a per-resource new-week reset |
| Quoted, fingerprinted passages | — | 26 (PHB, Rules Compendium) |
| Source verification | — | extracted page text; printed books, PDFs and errata not re-read in this session |

Unsupported (RES-004): prestige and supplement class features, domain powers, feats from other books, ex-class ability loss.

## Negative levels (energy drain) · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Negative levels on the character | not stored | optional `negativeLevels` count, entered in the Conditions panel |
| Penalties applied | none | −1 per level on attacks, saves, skill checks, ability checks and initiative; −5 maximum hit points per level; caster level shown −1 per level; slain warning at negative levels equal to level |
| Quoted, fingerprinted passages | — | 6 (Rules Compendium p. 49, DMG p. 293, PHB p. 136) |

Unsupported (NEG-002): other level-based numbers, the lost spell and slot, removal saves and level loss.

## Spell save DCs per spell · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Save DC on each spell row | slot DC plus every matching Spell Focus feat, counted once per feat entry | 10 + spell level for the class + the class's DC ability modifier, Spell Focus and Greater Spell Focus once each for the spell's school, +1 for gnome illusion spells; explanation with sources on the row |
| Quoted, fingerprinted passages | — | 5 (Rules Compendium p. 113; PHB pp. 17, 94, 100, 177) |

Unsupported (SDC-003, SDC-004): supplement racial DC traits, metamagic, items, prestige class features and spell-specific DC rules.

## Domain spells and domain slots · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Domain spell lists | compendium spells carry domain levels; not used by the sheet | 22 PHB domains × 9 levels recorded with quotes and compendium links (`src/rules-data/domain-spells.json`) |
| Domain spell slot | shown as "+1 domain" with a pointer to a custom tracker | one slot per castable level from 1st; choose a spell of that level or lower from the two recorded domains, cast it, restore it on refresh or rest |
| Quoted, fingerprinted passages | — | 27 (PHB pp. 32, 180, 185–189) |

Unsupported (DSP-002 to DSP-004): slots kept for lower-level spells when Wisdom is too low, supplement domains, spontaneous cure or inflict conversion.

## Metamagic · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Metamagic feats with slot rules | none (manual) | the nine PHB feats: slot adjustment, Heighten Spell's effective level, spontaneous and bard restrictions, casting time |
| Prepared casters | — | prepare a metamagic spell in its higher slot, counted against that slot level; cast, refresh and rest |
| Spontaneous casters | — | cast with metamagic from the higher slot; full-round action shown |
| Quoted, fingerprinted passages | — | 15 (Rules Compendium pp. 125, 129, 136, 139; PHB pp. 93–102) |

Unsupported (MM-001, MM-003, MM-004): supplement metamagic feats and rods, per-spell applicability of a feat, domain slots and spontaneous conversion with metamagic.

## Caster level checks and spell durations · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Caster level check | manual roll | "CL check" and "vs. SR" roll buttons on the Spells tab; Spell Penetration and Greater Spell Penetration +2 each against spell resistance |
| Spell durations | Duration line only in the spell text | per-level durations worked out for the active class's caster level on spell rows, domain slots and metamagic preparations; Extend Spell doubles timed durations |
| Quoted, fingerprinted passages | — | 6 for caster level checks (Rules Compendium pp. 31, 130; PHB pp. 95, 100, 177) and 4 for durations (PHB pp. 94, 171, 176) |

Unsupported (CLC-002, DUR-001 to DUR-003): dispel check caps, caster level boosts for particular spells, durations that are not per level or timed.

## Spell touch attacks · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Melee and ranged touch attacks for spells | manual (only the warlock's eldritch blast had one) | "Melee touch" and "Ranged touch" roll buttons on the Spells tab with the modifier breakdown as tooltip |
| Quoted, fingerprinted passages | — | 6 (Rules Compendium pp. 16, 126; PHB pp. 141, 175) |

Unsupported (TCH-001 to TCH-003): weapon feats and options on touch spells, ray range penalties and shooting into melee, touch attacks in a grapple.

## Specialist wizard slots · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Specialist slot | shown as "+1 school" with a pointer to a custom tracker | one slot per castable level (from 0); choose a known spell of the specialty school of that level or lower, cast it, restore it on refresh or rest |
| Dual-school spells and school feats | first school only | both schools count, bonus once (Rules Compendium p. 123) |
| Quoted, fingerprinted passages | — | 3 (PHB pp. 57, 180; Rules Compendium p. 123) plus 2 for dual-school save DCs |

Unsupported (SPC-002): prohibited schools; metamagic in the specialist slot.

## Spontaneous casting · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Cleric cure or inflict conversion | reminder only (DSP-004) | "Convert" on a prepared spell with a use left: pick a cure (good) or inflict (evil) spell of that level or lower; the prepared spell is used and the converted spell is rolled and shown |
| Druid summon nature's ally conversion | not supported | same flow with summon nature's ally spells (PHB p. 35) |
| Neutral cleric energy choice | not recorded | recorded once per character (PHB p. 33) |
| Class spell lists with the PHB enabled | PHB core spells missing (SLV-001) | every PHB entry gives the SRD class levels (574 checked); 3 misplaced Level lines corrected from their pages |
| Quoted, fingerprinted passages | — | 3 (PHB pp. 32, 33, 35) plus 4 for class abbreviations and level corrections (PHB pp. 174, 196, 232, 301) |

Unsupported (SPN-002, SPN-003): conversion of domain, specialist or metamagic preparations; metamagic on a converted spell; the turn or rebuke name.

## Prohibited schools · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Prohibited schools of a specialist wizard | not recorded (SPC-002) | chosen on Edit character: two schools, one for a diviner, never divination or the specialty (PHB p. 57) |
| Spells of a prohibited school | could be learned, prepared and cast | cannot be learned; known ones are marked and cannot be prepared, cast, used with metamagic or put in the specialist slot |
| Dual-school spells | — | ruled out if either school is prohibited (Rules Compendium p. 123) |
| Quoted, fingerprinted passages | — | 5 (PHB p. 57 four times; Rules Compendium p. 123) |

Unsupported (PRH-002): scrolls and wands of prohibited spells.

## Cleric domain powers with daily uses · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Domain granted powers with uses per day | manual trackers (RES-004) | 13 powers derived from the recorded domains: Air, Earth, Fire, Water and Plant turning (3 + Cha, +4 per Extra Turning each), Animal, Death, Destruction, Luck, Protection, Strength and Sun once per day, Travel 1 round per cleric level |
| Quoted, fingerprinted passages | — | the 13 domain passages from `cleric-domains.json` (PHB pp. 185-189) and Extra Turning for several kinds of creatures (PHB p. 94) |

Unsupported (RES-004): domain powers that are not daily uses (+1 caster level, Magic domain wand use, War domain Weapon Focus).

## Domain caster level bonuses · 24 December 2026

| Measure | Before | After |
| --- | --- | --- |
| Chaos, Evil, Good, Law, Healing and Knowledge domain +1 caster level | not applied | shown as "CL n" on matching spell rows and used for their worked-out durations (PHB pp. 186-187) |
| Quoted, fingerprinted passages | — | 8 (PHB pp. 173, 174, 186, 187) |

Unsupported (DCL-003): the +1 in the caster level check buttons.


## Monster import foundations: registration and per-book builds · 25 December 2026

| Tracking | Before | After |
| --- | --- | --- |
| Rulebook ingestion (registry) | Monster Manual II–V unregistered | registered with file hash, size and page count; not uploaded, not indexed, no catalog entries |
| Edition | — | Monster Manual II 3.0 VERIFIED; Monster Manual III–V 3.5 DECLARED pending review |
| Errata inputs | none for any Monster Manual | Monster Manual v.3.5 (02/17/2006), Monster Manual II (02/06/2006) and Monster Manual III (07/12/2006) registered by hash; none applied to data; no MM IV/V errata found; MM II v.3.5 Accessory Update not retrieved (SRC-007) |
| Indexed book builds | all 34 books rebuilt together with an unrecorded toolchain | one new book at a time, append-only, pinned toolchain, provenance in each new book file (IMP-004); legacy books unchanged and never rebuilt by it |
| Structured creature data / deterministic support | none (CRE-001) | none yet: schema, checks and the Monster Manual pilot are the next milestone |
| Automated evidence | — | `tests/add-book.test.js` (10, on an invented PDF with one OCR page), `tests/book-append.test.js` (6) |

Conflicts: stat block versus descriptive text precedence differs between the Monster Manual / Monster Manual II errata and the Monster Manual III errata (CRE-002).

## Creature data schema and Monster Manual pilot · 26 December 2026

| Tracking | Before | After |
| --- | --- | --- |
| Structured creature data | none (CRE-001) | schema version 1 (`src/engine/creatures.js`); 269 Monster Manual creatures in `src/rules-data/creatures/monster-manual.json`, every printed line cited to its fingerprinted page |
| Rulebook ingestion (stat blocks) | — | Monster Manual pp. 8–289: 290 of 376 stat blocks read (single-column); 71 multi-column, 9 interleaved, 6 template or rules blocks not read; true dragons not found (CRE-004) |
| Errata applied | none | Monster Manual v.3.5 errata (02/17/2006) on 32 creatures (Weapon Finesse bonus feats, 2 replaced stat blocks, swarm immunity and maneuverability, Change Shape for 10 creatures, gibbering mouther); remaining text errata noted for 21; all 38 errata headings indexed, out-of-scope ones with a reason; the owner's PDF pages 329–334 are the same errata (identical text) |
| Source verification | — | second source: every line compared with the bundled Revised 3.5 SRD; 212 identical, 57 with classified differences only; 61 quoted rule passages (MM Tables 4–1 and 7–1, PHB Table 3–1, Rules Compendium p. 101 and others) and 118 quoted errata, heading and adjustment passages checked by the build preflight; round-trip invariant on every parsed line |
| Deterministic support | — | consistency checks for hit points, hit die, base attack, grapple, armor class, initiative, saves, feat count, natural attacks, space and reach: 4,829 pass, 31 flag, 173 skipped; 229 creatures consistent, 40 for DM review (CRE-003; 232/37 before the special qualities were structured) |
| Independent review | — | done 26 Dec 2026: approach sound; findings B1–B5 and R1–R6 fixed; A1–A6 open before Monster Manual II–V (CRE-007) |
| Structured data (schema version 2) | — | stat block formats (`classic-3.5` verified), optional typed second source, attack damage in parts (808 of 808), senses and defenses from the special qualities |
| DM rulings | — | `rulings` list in the import file, applied by the build (status `ruled`); 42 rulings of 26 Dec 2026: 27 owner rulings (printed values stand) and 15 recommendations carried out under the owner's general rule (`owner-general-rule`, open to change); all 40 review creatures ruled, none open (CRE-003) |
| Several books (CRE-007 A5) | — | `scripts/creatures/build-creatures.mjs` builds every book with an import file (stat block reader per verified format, optional second source, optional book errata); the preflight checks every creature file, its import file and its catalog entry |
| Verification without a second source (CRE-007 A1) | — | every line a block spans is a field line or a removed line with a reason (91 removed lines in the 269 records); verification facets per record (extraction, parse, round trip, checks, second source, second reading, page review, rulings), counted in the summary; second reading: Monster Manual I read in two OCR passes (300 and 400 dpi) of the owner's PDF, 39,759 lines on 283 pages, committed in `src/rules-data/second-readings/monster-manual.json`; calibrated against the SRD: 0.2 % of the SRD-confirmed lines read differently (0.15 % in digits or signs), 99.98 % of invented digit and sign errors found, the four text layer errors the SRD found are not visible in the page image either; 251 creatures agree, 18 differ (covered by the SRD); without a second source a complete agreeing second reading verifies the text (`ARCANUM_CREATURE_DATA.md`, Second reading); page review records exist, none recorded |
| Automated evidence | — | `tests/creature-statblock.test.js` (16), `tests/creature-checks.test.js` (11), `tests/creature-pilot.test.js` (21); preflight regenerates the creature file and fails on any difference |
| App | — | unchanged: no creature data is shipped or shown yet |

Unsupported (CRE-004, CRE-006, CRE-007): multi-column and interleaved blocks, templates, true dragons, skill, CR and level adjustment checks, special attack and quality mechanics, page reviews, second readings of Monster Manual II–V, Monster Manual II–V. (Attack damage is structured since schema version 2; creatures without a second source can be built since A5 and become consistent only with a complete agreeing second reading.)

## Monster Manual III creature data · 26 December 2026

| Area | Before | After |
|---|---|---|
| Rulebook ingestion (stat blocks) | reader file only | Monster Manual III pp. 8–205: 121 of 152 stat blocks read (single-column); 29 multi-column and 2 template blocks not read |
| Structured creature data | Monster Manual only | 121 Monster Manual III creatures in `src/rules-data/creatures/monster-manual-iii.json`, every printed line cited to its fingerprinted page; IDs in the catalog ID gate |
| Errata applied | none | Monster Manual III errata of 07/12/2006 (separate document, `public/books/mm3-2006-errata.json`): 58 errata on 54 creatures, 24 text errata noted, 88 headings and every stat block passage accounted for |
| Source verification | — | no second source; second reading (two OCR passes) agrees on every line of 111 creatures, the 11 lines read differently checked against the page image; **no sample page review yet** (`pageReview: none` for all 121) |
| Deterministic support | — | the Monster Manual checks plus Improved Toughness, unholy toughness, living construct hit points, uncanny dodge, feat-named AC components, multi-element elemental saves; 17 adjustments from the creature text; 2,088 pass, 8 flag (all ruled), 117 skipped |
| Precedence | statistics block only | `rules-text` implemented: flags are proposed corrections, a kept printed value names its exception |
| DM rulings | — | 22 rulings (CRE-008), all recommendations under the owner's general rule; 101 consistent, 20 ruled, 0 review |
| Automated evidence | — | `tests/creature-mm3.test.js`, `tests/creature-mm3-forms.test.js`, `tests/add-errata.test.js` (with the extraction rule of SRC-009/SRC-010), extended `tests/creature-checks.test.js` and `tests/creature-pilot.test.js`; the preflight regenerates the file, checks the errata document against its registry record and every quote against its page |
| App | — | unchanged: the reader file, errata document and creature file are not deployed and have no consumer |

Unsupported: multi-column blocks and templates of Monster Manual III; skill, CR and level adjustment checks; special attack and quality mechanics; Monster Manual II, IV and V (waiting for the Monster Manual III result).


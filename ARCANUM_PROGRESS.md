# Arcanum progress — 2026-10-31

Latest milestone: **Version 22J — prestige class entry checks for spellcasting, alignment and special requirements (part 1: Mystic Theurge, Eldritch Knight, Arcane Archer; part 2: Horizon Walker, Dwarven Defender, Assassin, Blackguard)**, 2026-12-24 (follows 22G supplement class skill lists (DATA-005), 22F sourcebook and errata check of 22A-22E (DATA-004), 22E cleric domain class skills, 22D SRD prestige class skill points (DATA-003), 22C prestige class entry checks, 22B feat facts layer and 22A feat runtime adapter). See the final section. Versions 22A–27 from November 2026 were never pushed and are lost; 22A here is rebuilt from `ARCANUM_VERSION_22_READINESS.md`, not from the lost code. Earlier milestone entries remain historical.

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

## Completed milestone 4 — context-aware AC, 2026-10-31

Extended the existing calculateArmorClass evaluation loop with an optional selected context; no replacement stacking engine or separate AC formula. Existing calls still return normal/touch/flat with unchanged baseline behavior. derive exposes transient AC evaluation inputs for the inspector. Melee/ranged (or unspecified), touch, flat-footed, invisible attacker and immobilized/Dex-denied flags are independent. Character conditions remain saved character facts; selecting attack context never modifies them or stores the selected effective AC.

Verified uploaded PHB: p. 136 (melee/ranged touch attacks, Dex denial and dodge); p. 137 (flat-footed exception); p. 26 (uncanny dodge retains Dex vs flat-footed/invisible attackers, but not immobilization); p. 151 Table 8–6 (prone defender −4 melee/+4 ranged). Prone contributes a traced modifier only when an explicit attack kind is selected, including touch and flat-footed combinations. No inferred prone modifier for unspecified attack kind. Existing blinded/stunned restrictions and class contributions remain. Source fingerprints and mechanics added to src/rules-data/armor-class-rules.json.

Effect editor supports optional acAttack (any/melee/ranged), acTouch (any/normal/touch), acFlat (any/yes/no) requirements alongside existing active/source/character-condition fields. All requirements must pass before stacking. Legacy rows without new fields remain compatible. Editor validates context enums; imports reject non-text context fields. Invalid unsupported requirement strings fail closed by exclusion rather than guessing. Standard breakdowns remain available beneath the new effective-AC preview.

Added src/ac-context-inspector.jsx in the existing AC disclosure, retaining visual styling. It displays active conditions, effective AC, and actual apply/suppression reasons, with PHB links. Context state is local to the inspector, keyed by character; underlying sheet AC remains unchanged. Prone preview warns against duplicating its automatic adjustment in manual effects. Added narrow-screen overlay styling.

Validation: **98 passed, 0 failed** (91 previous + 6 focused engine tests + 1 bundled React UI test). Tests cover all melee/ranged × touch × flat combinations, prone, uncanny dodge, invisible attackers, immobilization, negative Dex, activation/conditions/context conjunction, same-source stacking, legacy results and saved-character immutability. Clean production build passed (37 reference files, 4 embedded resources); existing bundle-size warning remains.

Browser: desktop Chrome preview verified independent controls, ranged+touch+flat combination, effective AC 15 for the prone sample with its existing +1 ward, unchanged base AC 13, and readable scrollable layout. Mobile emulation keyboard controls produced no viewport change; mobile visual verification could not be completed through this browser surface. Narrow-screen CSS was added but is not claimed as visually verified.

Files: src/engine/armor-class.js, src/engine/modifier-input.js, src/rules.js, src/main.jsx, src/styles.css, src/rules-data/armor-class-rules.json, src/ac-context-inspector.jsx, tests/ac-context.test.js, tests/ac-context-ui.test.js, ARCANUM_PROGRESS.md.

Scope limits: no attack rolls, rounds, duration clocks, target-creature selection, cover geometry, total-cover adjudication, or automatic detection of arbitrary feat/spell exceptions. Temporary effects still use explicit active switches. Next recommended milestone: source-verified target/cover applicability for AC, with a bounded declarative context model. Not started. Rollback: archive-backed version 7, source 5df62f79e094c2171698805b2824b99a66730435. Stop after this milestone.

## Completed milestone 5 — reusable modifier evaluation, 2026-10-31

Extracted existing source-aware AC stacking into `src/engine/modifiers.js`. `evaluateModifiers(modifiers, {base, stat, conditions, context, applicability})` evaluates one statistic at a time and returns `{total, base, modifiers}` with source attribution and applied/suppressed reasons. Modifiers retain source/sourceId/sourceRef, type, value, optional stackingId/circumstanceId, active switch and condition. Generic `when` is a conjunction of primitive-valued context equality requirements; missing/invalid context does not satisfy it. A trusted adapter callback supplies statistic-specific exclusions; imported expressions or arbitrary rule code are not executed.

Supported operation: numeric addition (`operation: 'add'`, also the legacy omitted default) to a caller-supplied finite base. Explicit replacement, multiplication and other operations are suppressed as unsupported with a review reason, rather than misinterpreted as addition. No base-replacement mechanics or duration clocks are implemented. Unknown identities retain existing per-row behavior; explicit source identities are recommended.

AC is the first integrated consumer. Its adapter retains Dexterity caps/denial, size, prone, touch exclusions, flat-footed/uncanny dodge and legacy acAttack/acTouch/acFlat restrictions. The shared evaluator handles activation, conditions, context equality, statistic filtering, highest typed bonuses, worst typed penalties, independent-source stacking exceptions and suppression traces. Existing non-AC stackBonuses and its consumers remain untouched; no other statistic has been migrated.

Shared policy is persistent rule data in `src/rules-data/modifier-stacking.json`, separate from character state. Reverified uploaded PHB pp. 171–172 (typed bonuses/penalties, dodge/circumstance/racial exceptions, untyped bonuses and repeated effects). Stored PDF/text fingerprints; source-reference preservation and page fingerprints have automated tests. Existing AC rule references remain intact.

Validation: **107 passed, 0 failed** (all 98 existing tests unchanged, 9 new shared-engine tests). New tests cover positive/negative stacking, identities, activation/conditions/context conjunction, statistic filtering, unsupported operations, malformed input, source references, immutability/determinism, adapter exclusions and verified source fingerprints. Clean production build passed (37 reference files, 4 embedded resources), with the existing bundle-size warning. No saved-data migration, UI/styling edit, authentication change or DM override change.

Browser verification: desktop Chrome opened the saved sample, AC trace and combined melee + touch + flat-footed context. Effective AC remained 7 for the prone sample with its existing +1 ward; baseline AC remained 13. Scrollable context interface and source trace still render. Mobile visual verification remains unavailable through the current browser surface; no mobile success is claimed.

Files changed: src/engine/armor-class.js, src/engine/modifiers.js, src/rules-data/modifier-stacking.json, tests/modifiers.test.js, ARCANUM_PROGRESS.md.

Rollback: archive-backed Site version 8, source e11165d74295c516e214ff5b608e893540a00af2. Next recommended milestone: migrate exactly one additional consumer (saving throws) with source-aware input collection and parity fixtures before enabling corrected stacking. Not started. Stop here.

## Completed milestone 6 / version 10 — source-aware saving throws, 2026-10-31

Integrated Fortitude, Reflex and Will with the existing evaluateModifiers engine through src/engine/saving-throws.js. Class table contributions are still summed per class, including multiclass good/poor saves; Constitution, Dexterity and Wisdom modifiers remain mapped to Fortitude, Reflex and Will respectively. Existing core save feats, positive-Charisma Divine Grace, halfling racial saves, supplemental grace and epic progression are represented as labelled contributions. Halfling +2 morale against fear is now available in the explicit fear context, stacking with its +1 racial saves. Supplemental Swashbuckler/Divine Mind and epic behavior is preserved, not newly source-certified.

Effects and equipped-item save modifiers now retain sources, source identities, activation and condition metadata. All-saves and specific-save modifiers enter a single shared evaluation per save. Typed bonuses/penalties and repeated-source suppression now follow the shared engine; this intentionally corrects prior additive same-type penalties and duplicate untyped effects. Disabled sources and unmet conditions/contexts remain visible with exclusion reasons. AC adapter and shared engine code are unchanged. Existing saves and effect arrays use the same storage schema/version; no migration, authentication change or DM override removal.

Existing effect editor now exposes source/condition/enabled fields for saves as well as AC. Optional saveAgainst supports any/fear/poison/spells, and the engine also respects pre-existing declarative when requirements. Editor validates metadata and context choices; imports reject malformed save source/context fields. New Saving throw calculations disclosure provides each calculation trace and independent fear/poison/spells context previews. Existing roll buttons retain unconditional totals; UI explicitly states preview totals must be applied manually. No contextual roll workflow or immunity/outcome adjudication is claimed.

Sources verified in available uploaded PHB: p. 20 halfling saves/fear morale; p. 22 base progression and cumulative class saves; p. 44 Divine Grace; p. 59 literal Rogue 7/Wizard 4 save example; pp. 94/97 core save feats; p. 136 save ability mapping; pp. 171–172 stacking; p. 312 shaken/sickened. Source fingerprints and independently transcribed fixtures are stored in src/rules-data/saving-throws.json. No separate official PHB errata file is available in the project registry, so comprehensive errata verification remains pending rather than being claimed complete. Unsupported alternate-ability feats and full racial/class immunities remain outside this bounded milestone.

Validation: **118 passed, 0 failed** (107 existing unchanged + 10 new save fixture/mechanics/source tests + 1 bundled React editor/persistence test). Coverage includes Fighter 6; literal Rogue 7/Wizard 4; Paladin 2; core feats; positive/negative Charisma; typed/general/specific stacking and penalties; duplicate source suppression; individual/effect toggles; conditions/ability changes; halfling fear context; combined context/when; save immutability; AC parity and source fingerprints. UI test covers source/context editing, inactive explanations, reload persistence and disabling. Clean production build passed with existing bundle-size warning (37 reference files, 4 embedded resources).

Browser: desktop Chrome added a spell-only +3 resistance save effect through the existing editor, inspected excluded sources in ordinary saves, selected the spells context and verified Fortitude +5 / Reflex +6 / Will +8 versus standard +2 / +3 / +5. Screenshot confirmed readable scrollable source breakdowns. Mobile viewport/emulation remains unavailable through this browser surface; mobile layout is unverified.

Files changed: src/rules.js, src/main.jsx, src/styles.css, src/engine/modifier-input.js, src/engine/saving-throws.js, src/save-inspector.jsx, src/rules-data/saving-throws.json, tests/saving-throws.test.js, tests/save-editing.test.js, ARCANUM_PROGRESS.md.

Rollback: archive-backed Site version 9, source 06e39710c77c770a399dc82ade058373421acfd5. Next recommended milestone: context-aware save rolling from the existing breakdown, including explicit immunity/unsupported-state reporting after source verification. Not started. Stop here.

## Completed milestone 7 / version 11 — context save rolls and immunity reporting, 2026-10-31

Connected the existing SaveInspector context evaluation to the existing R.rollDice/session log. Context-specific buttons roll exactly 1d20 plus the same evaluateSavingThrows total shown by the inspector; ordinary save buttons deliberately pass an empty special context. No stacking implementation was added. Roll entries retain the d20, structured base-save/ability components, other modifiers, final total, selected contexts, current condition snapshot, DC/applicability and complete applied/suppressed source trace. Old generic dice entries still render without new metadata. New save-roll explanations use readable text in the existing dice panel.

Context/DC/applicability resets after any roll, character evaluation change, or character switch. The saved character is unchanged; only normal session roll-history entries gain optional savingThrow metadata. Existing authentication, DM overrides, AC evaluation and saving throw totals remain. The inspector offers ordinary/fear/poison/spells contexts, optional integer DC, and explicit unknown/allowed/negates/none save applicability. No-save disables contextual roll buttons and is rejected by the roll evaluator. Unknown DC or applicability leaves the outcome unresolved even when a natural 1/20 rule is displayed. With both confirmed, natural 1 fails, natural 20 succeeds, and other results compare against DC. A successful negates save is distinguished from immunity and generic save success.

Structured immunity rules in src/rules-data/save-immunities.json: Druid 9 Venom Immunity (poison, PHB 37); Monk 11 Diamond Body (poison, supernatural, PHB 42); Paladin 3 Aura of Courage (fear, supernatural and conscious, PHB 44). Canonical class-level prerequisites select only candidate records. Current feature availability must be explicitly confirmed (including ex-class restrictions); consciousness must also be confirmed where required. Supernatural suppression produces an inactive report, not a bonus. Immunity reports cover only the named component and never imply immunity to all parts of a combined effect or automatic saving throw success. An applicable/unresolved immunity keeps effect outcome adjudication unresolved; the numerical roll remains available for DM review.

Additional source verification: uploaded PHB 136 automatic natural 1/20 save rules; PHB 177 defines None, Negates, Half, Partial and related applicability. Only None and Negates are represented as explicit choices here; no full effect-resolution system was added. Immunity/roll source-page fingerprints have tests. Prior stacking/conditional save references remain. Official separate errata remains unavailable in the project; no comprehensive errata verification is claimed.

Unsupported: racial/creature-type immunities, arbitrary feats/items/spells, immunity bypass exceptions, spell resistance, harmless/object saves, evasion, damage outcomes, automatic detection of ex-class loss, consciousness or antimagic. A lack of matching verified immunity does not assert susceptibility. User confirmation supplies feature availability/consciousness; no immunity is inferred from names, notes or unrelated properties.

Validation: **131 passed, 0 failed** (all 118 prior tests unchanged + 12 focused roll/immunity tests + 1 actual bundled React roll-flow test). Covers ordinary/fear/poison/spell rolls; combined applicable/suppressed modifiers; source snapshots; base/ability decomposition; unknown DC/applicability; natural 1/20; None versus Negates; class-level immunity eligibility, feature/consciousness confirmation and supernatural suppression; context/condition changes; source fingerprints. UI test confirms displayed +3 becomes actual d20+3, session trace persistence, context reset and ordinary-roll isolation without modifying character state.

Clean production build passed (37 reference files, 4 embedded resources); existing bundle-size warning only. A transient untracked reference-copy file caused an initial packaging failure; preserved it in ignored QA storage, cleaned generated build output and rebuilt successfully. No sourcebook content was changed.

Browser: desktop Chrome rolled a fear+spell Will save at confirmed DC 15, showing d20 7 + class base 4 + WIS 1 = 12/failure. A subsequent ordinary Fortitude roll used d20+2, ordinary context and unknown DC, preserving its natural-1 rule annotation without declaring an outcome. Inspector reset and source-aware log details were verified. Screenshot exposed inherited 8px dice-log paragraphs; save-detail text was increased and visually rechecked. Mobile viewport controls remain unavailable; mobile layout is unverified.

Files changed: src/main.jsx, src/rules.js, src/save-inspector.jsx, src/styles.css, src/engine/save-rolls.js, src/rules-data/save-immunities.json, src/save-roll-details.jsx, tests/save-rolls.test.js, tests/save-roll-ui.test.js, ARCANUM_PROGRESS.md.

Rollback: archive-backed Site version 10, source b1d452356584d09ac0927493fc4509f17e647d58. Next recommended milestone: source-verified immunity reporting for a bounded set of existing core races, including explicit bypass/unsupported-state tests. Not started. Stop here.


## Completed milestone 8 / version 12 — source-aware attack rolls, 2026-10-31

Melee and ranged weapon attacks now consume src/engine/modifiers.js through the new attack adapter. Existing BAB/class progression, STR/DEX substitution, size, proficiency overrides, Weapon Focus, epic progression and condition penalties remain. Iterative attacks remain BAB-based (up to four, −5 steps); bonuses never create attacks. Weapon damage formulas/buttons are unchanged. No character migration, authentication, DM override, AC or saving throw engine change.

Effects and equipped-item attack modifiers retain type, source, identity, individual/effect activation, conditions and declarative when requirements. Existing effect editor now exposes source/condition/enabled controls plus melee/ranged applicability and opportunity-only activation. Shared stacking handles enhancements, penalties and duplicate sources. Source-backed corrections: masterwork and magical attack enhancement participate in one enhancement group; Weapon Finesse applies equipped shield ACP; halfling thrown/sling racial +1 is included. Legacy effect arrays remain supported.

Per-weapon disclosure previews the applied/excluded/suppressed trace, optional target AC, melee attack-of-opportunity context and manual ranged penalty. Contextual and ordinary attack buttons both call the existing dice roller with the current shared evaluation. Roll history stores d20, BAB, ability, size, other bonuses/penalties, iterative offset, total, source trace and current context/conditions. Context and target inputs reset after rolling or evaluation changes; ordinary buttons always use an empty special context. Natural 1 misses, natural 20 hits/threatens; other totals compare against supplied target AC or remain unresolved. Critical confirmation and damage resolution are not added.

Verified actual uploaded Player’s Handbook sections: p. 20 halfling thrown/sling racial bonus; p. 22 cumulative BAB/iterative progression and modifiers not granting extra attacks; p. 102 Weapon Finesse/shield ACP and Weapon Focus; p. 122 masterwork enhancement/nonstacking with magic; p. 134 melee/ranged formulas, size, range and natural 1/20; p. 137 one melee attack of opportunity at normal highest bonus; p. 151 prone melee penalty; pp. 171–172 shared stacking. Source section fingerprints are recorded in src/rules-data/attacks.json and tested against the uploaded page text. No new rulebook import; separate official errata remains unavailable.

Validation: **142 passed, 0 failed** (all 131 prior tests unchanged + 10 attack mechanics/source tests + 1 bundled React actual-roll test). Fixtures independently calculate Fighter 6 melee/ranged, multiclass BAB, Small halfling, finesse/shield, enhancement suppression, conditional/opportunity effects, inactive sources, iterative progression, actual range-penalized dice totals, natural extremes, missing target AC, immutability and unchanged damage. React test verifies contextual modifier reaches the actual roll, source snapshot persists, subsequent ordinary roll excludes prior opportunity context and character state remains unchanged. An initial test-only whitespace selector failed; corrected it and reran the complete suite successfully.

Clean production build passed (37 reference files, 4 embedded resources); existing bundle-size warning only. Desktop Chrome verified Quarterstaff with Bless: preview +3; opportunity roll d20 11 + BAB 2 + morale 1 = 14 versus AC 15, with readable applied-source trace. Context/target reset was visible; subsequent ordinary roll d20 12 +3 =15 had no opportunity context and unknown target AC. Mobile viewport/emulation remains unavailable through this browser surface; mobile layout is unverified.

Limits: manual range penalties (no distance/ammunition calculation); existing weapon mode classification/finesse eligibility retained; prone ranged restrictions, cover/concealment, incapacitation and attack eligibility require DM review. No opportunity eligibility/count tracking, touch-target selection, critical confirmation, damage resolution, complex two-weapon or natural attack routines. Supplemental/epic mechanics are preserved, not newly source-certified.

Files changed: src/engine/attacks.js, src/rules.js, src/engine/modifier-input.js, src/main.jsx, src/attack-inspector.jsx, src/styles.css, src/rules-data/attacks.json, tests/attacks.test.js, tests/attack-ui.test.js, ARCANUM_PROGRESS.md.

Publication: validated source/build prepared for normal Sites version 12 publication with existing access/password configuration preserved; native deployment result is reported in the session final response. Rollback: archive-backed version 11, source 0d09316ac1bcec3d94632124f6b7ef7c5a5d2635. Next recommended milestone: bounded source-aware initiative integration, reusing shared evaluation and existing roll infrastructure. Not started. Stop here.

## Completed milestone 9 / version 13 — targeted rules engine quality audit, 2026-10-31

Ran the complete **142-test baseline before code changes: 142 passed, 0 failed**. Inspected the shared evaluator/policy, AC/save/attack adapters, character derivation, source catalogs and actual-roll integration. No new combat subsystem, UI redesign, class/spell import, storage migration, authentication change or DM override change.

Confirmed corrections within the existing architecture:

1. Save inspector/derived totals previously evaluated absent context facts differently from rolls: a legacy when:{fear:false} modifier was excluded from an ordinary preview but included in the actual roll. Normalization now lives in saving-throws.js and is reused/re-exported by save-rolls.js; known false defaults and supplied generic context facts are identical for preview and roll.
2. Attack intrinsic size was untyped while AC intrinsic size was typed size, allowing an extra same-type bonus to accumulate on attacks. Both now use the same shared size channel (PHB 134, 171).
3. Monk class AC remained applied in the existing selected immobilized context. The contribution now marks its mobility requirement and the AC adapter excludes it with an explicit reason (PHB 40), while retaining it for touch/flat-footed. Ninja-only and mixed monk/ninja retain legacy behavior; no unverified supplemental exclusion is added. Encumbrance/helplessness inference remains unsupported.
4. Rogue sap proficiency was missing, incorrectly adding nonproficiency −4. Added sap to the existing rogue whitelist, as official PHB 2006 errata PDF p. 1 directs for PHB 50.
5. Shared sourceId matching was case/whitespace-sensitive even though the three collectors normalize explicit IDs. The shared evaluator now applies the same normalization without changing saved metadata.
6. Suppression explanations could name an intermediate winner which was itself later suppressed. Explanations now name the final applied winner; totals are unchanged.
7. Repeated copies of Weapon Focus/Greater Weapon Focus for the same weapon were counted multiple times. Count each distinct feat once, preserving their mutual +2 combination and all saved feat records (PHB 95, 102). Damage specialization logic is unchanged.

Rechecked PHB bonus/penalty policy (171–172, 313), dodge/Dex/touch/flat/uncanny (26, 134, 136–137), natural armor enhancement (203), circumstance same-benefit restrictions (306), multiclass BAB/saves and iteratives (22, 59), finesse/focus/masterwork (95, 102, 122), and natural attack/save 1/20 (134, 136). Existing highest typed bonus/worst typed penalty, distinct untyped penalties, independent dodge/circumstance/racial sources and pre-stacking context exclusions remain. Unknown save DC/applicability reporting is a conservative adjudication policy, not a contradiction of the natural-die rule. All recorded PHB section fingerprints in the five integrated catalogs plus audit-v13.json were recomputed and tested; the original uploaded PHB PDF SHA-256 also matches its stored source value.

Official errata is now accessible: Wizards' current support index links https://media.wizards.com/2014/downloads/dnd/3ECollectedErrata.ZIP. Downloaded it and reviewed all three pages of PHBErrata02172006.pdf (2006-02-17); verified member SHA-256 ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82. URLs, archive/member hashes, PHB page fingerprints and bounded corrections are recorded in src/rules-data/audit-v13.json. Applied rogue/sap errata only. Noted soft-cover/ranged, Divine Favor and Righteous Might errata as unsupported automatic mechanics; no spell or cover system was added. Older 3.0 errata was not substituted. Prior milestone statements that errata was unavailable are historical, superseded here.

Updated ARCANUM_RULES_COVERAGE.md with separate structured/deterministic/source/test statuses and explicit limits, without completion percentages. Important remaining reliability gap: ability score effects still use the legacy bonus path and do not consistently honor row-level activation/condition/context/source identity; those upstream effects can influence AC, saves and attacks. This requires its own bounded migration/parity milestone rather than certifying abilities as covered by the three direct-stat adapters. Also retained known limits for encumbrance, mixed monk/ninja, generic enhancement AC targets, force/incorporeal touch exceptions, spell resolution, cover, target inference and complex attack routines. Hash identity and a passing suite do not establish complete rules correctness.

Validation: **155 passed, 0 failed** (all 142 existing tests unchanged + 13 audit tests in tests/rules-audit.test.js). Added regression/edge fixtures for false-context save preview/roll parity, typed size consistency, immobilized monk AC, source normalization/purity, final-winner reasons, circumstance identity/activation across all three consumers, typed and independent penalties, natural enhancement and negative Dex, multiclass/iteratives, natural extremes and missing targets, rogue sap, duplicate Focus and all integrated page fingerprints. An initial new fixture had a mistaken expected halfling attack total of 0; corrected it to independently calculated −1 STR +1 BAB +1 size =1. Final full suite passes. Clean production build passed with existing large-bundle warning only (37 reference files, 4 embedded resources). git diff --check passed.

Desktop Chrome smoke: sample AC 12; combined touch+flat preview 10 with lost positive Dex; unchanged baseline sheet. Fear+spell Will roll used displayed +5, d20 19 + class 4 + WIS 1 =24, unresolved without DC/applicability. Ordinary Quarterstaff roll used +3, d20 9 + BAB 2 + morale 1 =12, size labelled size and no inherited save context. Source trace and reset controls rendered; screenshot inspected. Mobile viewport/emulation unavailable through this browser surface; mobile remains unverified. No broad visual-regression claim.

Files changed: src/engine/modifiers.js, src/engine/armor-class.js, src/engine/saving-throws.js, src/engine/save-rolls.js, src/rules.js, src/rules-data/audit-v13.json, tests/rules-audit.test.js, ARCANUM_RULES_COVERAGE.md, ARCANUM_PROGRESS.md.

Publication: passing source/build prepared for version 13 with existing access/password gate preserved; native deployment outcome is reported in the session final response. Rollback: archive-backed version 12, source 37477fae2c232001053de6b716a43fe95dc709bb. Next recommended milestone: source-aware ability-effect activation/stacking with downstream AC/save/attack parity tests. Not started. Stop after this audit.

## Completed milestone 10 / version 14 — ability effects and dependency recalculation, 2026-10-31

Baseline before changes: **155 tests passed, 0 failed**. Read master plan/progress/coverage; inspected derive, legacy allBonuses/bonus, shared evaluator, effects/item storage, imports, HP update, spellSlots and actual rolls. Existing ability changes were generic bonus rows plus hardcoded condition reductions; no supported damage/drain ledger existed. Unknown legacy field names and effect names are not guessed to mean damage/drain.

Added src/engine/abilities.js as a bounded adapter. Existing ability effect/item rows now reuse shared evaluateModifiers with source identity, effect/item/row activation, conditions, context requirements and suppression reasons. Intrinsic fatigue/exhaustion/entanglement penalties are traceable; exhaustion still supersedes fatigue. Inherent positive bonuses cap at +5. Legacy negative rows remain ability score penalties; omitted type remains untyped. Source identity defaults match the other consumers. Shared evaluator code is unchanged. Permanent baseAbilities and historical level records are never rewritten by derivation.

Actual damage/drain use an optional separate abilityLosses array (ability, kind, amount, source, optional id), always cumulative, independent of temporary effect lifetime and same-source stacking. The compact ability disclosure offers recording and explicit restoration/removal; new records cap actual loss at current effective score rather than carrying overkill negative points. Damage recovery and magical drain restoration are manual; disabling an originating effect cannot heal the ledger. Import validates new losses and ability metadata while retaining storage version and existing bonus-array format. No destructive migration.

Effective scores feed existing AC (including armor Dex caps), Fort/Ref/Will, melee/ranged/finesse ability contributions, initiative, skill totals, weapon damage, HP and other existing formula dependencies. Existing current/max HP adjustment responds to CON changes; tested reversible toggles and the one-HP-per-HD minimum. A bonusSpells:false metadata switch handles the PHB temporary mental enhancement exception: increased score/DC without extra bonus spells. The effect editor exposes it for INT/WIS/CHA. Historical skill-point budgets and prior psionic permanent-ability pool logic remain unchanged; psionic loss/preparation timing semantics are not newly certified.

Added source/condition/individual-enable fields for abilities to the existing effect editor. Added one collapsed, scrollable Ability calculations & losses disclosure using existing styling. Actual character roll entries retain an optional abilitySnapshot containing the scores and source traces used for that roll; the session log can display it. Existing log entries still render. Scores clamp at zero and report DMG consequences (STR/DEX helpless, CON dead, mental abilities unconscious/helpless). Automatic character rolls at zero are withheld with an explicit review notice; existing manual dice remain usable. This is a safe unsupported-state boundary, not implementation of full helpless/paralysis/death combat resolution or resurrection.

Verified relevant uploaded sections: PHB 7 ability modifiers; 10 ability changes/dependencies/inherent cap and damage vs drain; 171–172 stacking/repeated effects; 203 Constitution/HP; 208 Cat’s Grace; 225/233/259 Eagle’s Splendor/Fox’s Cunning/Owl’s Wisdom bonus-spell/DC exceptions; 269 source-specific Ray of Enfeeblement floor (documented unsupported); 308 intrinsic conditions. DMG 289–290 ability loss, separate recovery, zero states, nonabilities and CON/HP; 300 condition definitions. Page fingerprints and bounded policy are in src/rules-data/ability-effects.json; tests recompute hashes against available PHB/DMG extractions. Reviewed official PHBErrata02172006.pdf and DMG_Errata032004.pdf from Wizards' collected archive; neither changes the general ability loss arithmetic applied here. Errata member hashes and limitations recorded. No full-book extraction or unrelated content import.

Validation: **173 passed, 0 failed** (all 155 prior tests unchanged + 15 ability unit/source tests + 3 actual bundled React integration tests). Added enhancement/different-type/source stacking, suppression explanations, condition/when exclusion, switches/equipped items, DEX/STR/CON dependency arithmetic, damage/drain accumulation and persistence, all six zero scores, overkill cap, legacy import/load, source fingerprints, inherent cap, explicit no-bonus-spell/DC/skill-budget exception, source snapshots in actual Reflex/ranged rolls, disabled-state reload, zero roll guard/manual dice and reversible current/max HP updates. Initial integration failures were a new disclosure accidentally reusing the save-inspector selector; gave it its own class, preserving the existing tests. New fixture mistakes (Fortitude expected 2 versus correct 5 base −4 CON =1, and negative-zero display) and icon-button selectors were corrected before the final full suite. Production build passed (37 reference files, 4 embedded frontend resources), existing bundle-size warning only.

Desktop browser: added +4 enhancement Dexterity to the sample. DEX 14→18, AC 12→14, Reflex +3→+5, initiative +6→+8; actual Reflex roll d20 6 + class 1 + DEX 4 =11 used d20+5 with ability snapshot. Reload preserved active effect and increased values. Disabled effect restored DEX14/AC12/Reflex+3/initiative+6; actual roll d20 3 + class 1 + DEX2 =6 used d20+3. Reload preserved disabled state and AC12. Inspected readable ability-source session disclosure and captured desktop screenshot. Ranged actual-roll propagation was additionally verified in the React application test. Mobile viewport/emulation controls are unavailable; mobile remains unverified.

Known limits: no automatic durations, damage/drain healing, immunities or spell resolution; no polymorph/replacement/nonabilities; no source-specific minimum score operation; imported losses must represent actual historical loss. Individual attack/save contexts do not recompute global ability effects. Generic legacy mental effects need explicit bonusSpells:false for applicable exceptions. Zero-state numerical sheet values require DM review; no full incapacitation/death/resurrection adjudication. Psionic pool timing/loss interactions and 24-hour item/preparation rules remain outside this milestone. Authentication/password gate, DM overrides, rule catalogs, AC/save/attack direct modifier behavior and character storage version preserved.

Files changed: src/engine/abilities.js, src/engine/modifier-input.js, src/rules.js, src/main.jsx, src/ability-inspector.jsx, src/styles.css, src/rules-data/ability-effects.json, tests/abilities.test.js, tests/ability-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: passing source/build prepared for version 14 with existing access configuration; final native deployment outcome is reported in the session final response. Rollback: archive-backed version 13, source a98408de2becc36bd9437a80385d8985f78ce4b8. Next recommended milestone: bounded source-specific ability score floors (starting with Ray of Enfeeblement) and downstream edge-case tests. Not started. Stop here.

## Completed milestone 11 / version 15 — source-specific ability floors, 2026-10-31

Before modifications, ran the full version 14 baseline: **173 passed, 0 failed**. Read master plan, progress and coverage; inspected ability/shared modifier adapters, source-input validation, effect editor, import and actual-roll paths. Existing direct ability modifiers, separate damage/drain ledger and immutable base scores were reused.

Added src/rules-data/ability-floors.json with the first verified source: Ray of Enfeeblement (PHB 269), STR untyped penalty 1d6 + floor(caster level/2), level contribution capped at +5, and a source-specific minimum of 1. Added src/engine/ability-floors.js: declarative registered-source normalization, strict input validation, canonical source identity and a limit-source-penalty adapter. Shared evaluateModifiers still selects stacking winners on original requested penalties; no stacking implementation was duplicated or rewritten. Multiple rays use the worst original penalty, per PHB 172. Only the selected source is limited; there is no final/global minimum STR of 1. Bare imported scoreRestriction metadata cannot execute a floor.

The existing Strength effect editor now offers Generic ability modifier or Ray of Enfeeblement. Selecting the rule clears the penalty so the user must supply an explicit resolved negative integer −1..−11, or a confirmed d6 1..6 and caster level 1..1000 (a technical input bound, not a D&D level limit). Boolean/array/blank/fractional/out-of-range inputs are rejected. No die is generated. Bonus type is canonical untyped and repeated-source identity is fixed by the rule; generic records remain available for DM overrides. Imports validate the metadata and retain legacy formats/storage version. No old named effect is silently converted into a spell rule.

Mixed interactions require explicit adjudication: the examined PHB/errata material did not establish a general ordering algorithm for every combination of active reductions. With independent negative modifiers, damage or drain, the user must confirm either this source first then independent reductions, or independent reductions first then this source. This is an explicit application assumption, not a claimed universal RAW ordering rule. The first stage permits later losses to reduce STR to 0; the second caps this source against the already reduced score, never raising a zero score. Confirmation is tied to the current applied negative sources/loss records; changed reductions invalidate it. Missing/stale order gives an always-visible provisional-score notice, an excluded-source explanation and automatic-character-roll blocking; manual dice remain available. Mixed historical sequences cannot be reconstructed and remain manual. No universal damage immunity or minimum was introduced.

Explanations retain the original penalty, effective penalty, restriction basis, PHB reference and declared order. Effective STR updates existing melee attack, weapon damage and Strength skill calculations; actual roll snapshots retain the same restricted ability trace. Activation, condition and effect/row toggles still use existing controls. Base ability scores, legacy rows, loss records, authentication/password gate, DM overrides and direct AC/save/attack systems are preserved. Updated the older ability-effects.json limitation text to point to the new bounded registry.

Source verification: reread actual uploaded PHB 269 spell description and pp. 171–172 bonus/repeated-effect rules (including literal −4/−6 ray example). Stored and tested page hashes. Reviewed available official PHB 2006 errata (member/hash in source data); no correction to Ray of Enfeeblement. Downloaded/searched the official Main35FAQv03142008.pdf from Wizards' collected archive (SHA-256 312db30e76d5342b9f9e319d66aa60d86042a25535ba7524cba3193ae0bb08c6); no general mixed-loss ordering rule was established from the examined material. Did not import its unrelated immunity discussion or other spells.

Validation: **190 passed, 0 failed** (all 173 previous tests unchanged + 15 unit/source tests in ability-floors.test.js + 2 actual bundled React flows in ability-floors-ui.test.js). Independent fixtures cover remaining above 1; capping at 1; CL 1/2/3/8/10/20/1000 scaling and +5 cap; strict resolved/dice inputs; enhancements and dynamic recalculation; repeated-source suppression; separate damage and drain; both declared stages and already-zero scores; unresolved/stale order; activation/conditions; melee/damage/climb; immutable bases; legacy and new round trips; invalid/forged metadata; source attribution/page fingerprints; actual dice modifiers, editor validation and saved metadata. Full production build passed, existing bundle-size warning only; git diff --check passed.

Desktop Chrome: entered CL10 and confirmed d6=6 (original −11), sample STR10 became STR1 with effective source penalty −9; melee +2→−3, damage 1d6→1d6−5. Actual attack d20 17 + BAB2 −5 STR =14 used 1d20−3. Adding fatigue triggered explicit review and blocked an automatic attack. Confirmed independent reductions before this source: −2 fatigue then effective ray −7 produced STR1, and an actual attack d20 4 +2 −5 =1. Reload preserved inputs, STR1, source trace and current order confirmation. Disabled ray and removed test fatigue: STR10, melee+2 and damage1d6 returned. Inspected readable scrollable source breakdown and saved screenshot. Mobile viewport controls unavailable; mobile remains unverified.

No automatic hit/SR/save/immunity/duration/expiration, metamagic, other spell imports, full event ordering or zero-state combat system. Only the registered source supports a floor; unrelated penalties, damage and drain keep their existing semantics. User confirmation is required only for unresolved mixed calculation assumptions, not deployment permission.

Files changed: src/engine/ability-floors.js, src/engine/abilities.js, src/engine/modifier-input.js, src/main.jsx, src/ability-inspector.jsx, src/rules.js, src/rules-data/ability-floors.json, src/rules-data/ability-effects.json, tests/ability-floors.test.js, tests/ability-floors-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: passing build/source prepared for version 15 with existing access configuration preserved; native deployment outcome is reported in the final response. Rollback: archive-backed version 14, source 49b92b4ea4f455bf67d78a3173ffa679c47f0a79. Next recommended milestone: source-aware initiative modifiers and actual-roll parity through the shared engine. Not started. Stop here.

## Completed milestone 12 / version 16 — source-aware initiative and roll parity, 2026-10-31

Read master plan, progress and coverage. Before changes, full version 15 baseline: **190 passed, 0 failed**. Inspected initiative formula, effective ability derivation, legacy modifier collection, shared evaluator, source inputs, stored characters and actual dice/session log. Existing initiative was DEX + Improved Initiative + legacy initiative bonuses + applicable fear/sickened penalties; no encounter/tie manager existed.

Added src/engine/initiative.js and src/rules-data/initiative.json. Initiative receives effective DEX from the existing ability engine and uses src/engine/modifiers.js for applicable initiative rows, stacking, sources, activation, conditions and suppression. Shared engine and ability/AC/save/attack adapters were not rewritten. Preserved ordinary arithmetic, passive Improved Initiative, DEX changes and existing fear/sickened contributions. Corrected the legacy initiative path's lack of row-level/conditional/item activation and same-source suppression, and typed penalty handling, by applying the already verified common policy.

Improved Initiative is now a structured source-backed +4 untyped record, applied once for feat presence even with duplicate feat records. The existing effect editor offers an optional explicit Improved Initiative rule selector that fixes its +4/type/source identity; repeated feat-derived effect copies share the intrinsic feat identity and suppress. Generic source identities remain available for DM overrides; no effect-name inference or deletion of duplicate character records. Legacy initiative rows with omitted type still mean untyped.

The unchanged initiative display button, new collapsed Initiative calculation disclosure and contextual-free roll button all use evaluateInitiative. Actual rolls retain d20, effective DEX score/contribution, other bonuses/penalties, final modifier/total, current conditions, static initiative-check context and complete source trace. Existing ability snapshots remain attached. Natural 1/20 produce numeric initiative totals, not attack/save outcomes. Log entries without initiative metadata remain compatible. Existing zero-ability/floor-review automatic-roll guards still apply; manual dice remain usable.

Extended the existing effect editor/validation to initiative source label, identity, required condition, individual enable state and verified feat rule; existing effects still add/edit/toggle/remove normally. Imports validate optional metadata while preserving storage version, base scores, class/feat/loss state, HP behavior, authentication/password gate and DM overrides. The initiative context is current character conditions plus check=initiative; unsupported when facts are excluded with a reason. Arbitrary skill/Dexterity-check bonuses are not automatically included.

Verified uploaded PHB 136 (initiative is a Dexterity check; total-modifier tie comparison and remaining reroll); 96 (Improved Initiative +4); 171–172 (typed/untyped and repeated-source policy); 312 (shaken/sickened ability-check penalties). Page fingerprints are stored in initiative.json and tested. Reviewed available official PHB 2006 errata (hash ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82), with no initiative/Improved Initiative correction. Ties were not previously automated; the inspector provides manual source-backed guidance only. No tracker, surprise/round manager, tie sorter or unrelated spell/skill system added.

Validation: **206 passed, 0 failed** (all 190 prior tests unchanged + 14 initiative unit/source tests + 2 bundled React integration tests). Fixtures cover ordinary DEX, exclusion of skill-only bonuses and armor maximum DEX, verified feat and duplicate sources, highest/worst typed policy, untyped identities, activation/conditions/static context, effect/row/equipment switches, fear family/sickness, temporary DEX and ability damage/drain, exact preview/actual trace parity, immutable snapshots, natural extremes, legacy/new import/reload, input validation and PHB fingerprints. React flows edit a conditional source-aware initiative modifier, roll its displayed total, disable/reload, and toggle temporary DEX while suppressing a declared duplicate feat copy. Clean production build passed (37 reference files, 4 embedded frontend resources), existing bundle-size warning only. git diff --check passed.

Desktop Chrome: sample ordinary +6 (DEX14/+2 plus feat+4). Enabled existing +4 DEX enhancement: DEX18/+4, displayed/inspected initiative+8; actual natural d20 1 +4 DEX +4 feat =9, no automatic failure. Disabled DEX effect: +6 restored. Entered a +3 luck initiative effect with source label/identity via existing editor: displayed/inspected+9; actual d20 13 +2 DEX +3 luck +4 feat =22 with matching source trace. Disabled the ward and reloaded: DEX14, initiative+6 and both test effects inactive persisted. Inspected readable desktop inspector/session layout and saved screenshot. Mobile viewport/emulation controls unavailable; mobile remains unverified.

Known limits: no automatic encounter/tie/turn ordering, duration tracking or new action eligibility. Unknown context facts and unsupported situational sources require explicit manual/verified metadata. Generic incorrectly labelled feat copies cannot be identified by name alone; use the verified source selector/canonical identity. Nonproficient armor and supplemental initiative effects are not newly automated. Existing broader ability/psionic/zero-state limits remain. Manual tie guidance is not a claim of implemented encounter ordering.

Files changed: src/engine/initiative.js, src/rules-data/initiative.json, src/rules.js, src/engine/modifier-input.js, src/main.jsx, src/initiative-inspector.jsx, src/styles.css, tests/initiative.test.js, tests/initiative-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: passing source/build prepared for version 16 with existing access settings preserved; final native deployment outcome is reported in the final response. Rollback: archive-backed version 15, source 63f0ddf7803a0608aa3749cfc917a45007d3c709. Next recommended milestone: source-aware skill-check modifiers with general/specific stacking and actual-roll parity. Not started. Stop here.

## Completed milestone — Version 17: source-aware skill checks and roll parity (2026-11-01)

Read the master plan, progress/coverage records and inspected existing SKILLS definitions, ranksOf/advancement helpers, derive skill loop, equipment ACP fields, generic modifiers/editor/imports and actual dice log. Baseline: **206 passed, 0 failed** before modifications. Rollback source: version 16, 55c89cb5e6630b6389242646a73d0acfdc790943.

Added src/engine/skills.js as a consumer of the unchanged src/engine/modifiers.js. The adapter collects legacy individual/all-skill rows and optional explicit Strength, Dexterity or core Knowledge group targets from effects/equipped items. Source/type/identity, effect/row activation, character conditions and exact when facts survive into applied/inactive/suppressed traces. General, group and specific bonuses compete in one shared evaluation; there is no separate skill stacking implementation. Unknown context requirements remain excluded. The adapter retains effective key ability, purchased ranks, existing core skill feats/racial bonuses, supplemental catalog skill bonuses, size, Jump speed and the existing verified unconditional synergies. Supplemental catalog contributions are preserved, not newly certified against the PHB.

Rank purchases, class skill lists/caps, skill-point budgets, historical Intelligence and advancement functions are unchanged. Fractional ranks still round down only for check contribution; bonuses never grant ranks. Confirmed correction: trained-only ordinary checks now require at least 1 full actual rank (PHB 66–67), replacing the previous >0 check. One existing half-rank test assertion was corrected accordingly; all other previous expectations remain unchanged. Added PHB-backed Tumble restriction when armor reduces speed, and explicit fast-mount/dismount Ride task ACP. Ordinary Ride remains unchanged. Existing armor+shield ACP and doubled Swim ACP are preserved as separate source rows; armor maximum DEX does not cap skill ability. Explicit equipped-item proficient=false extends ACP to other STR/DEX skills without doubling the ordinary ACP. Class armor proficiency is not inferred. Another confirmed correction: Hide uses the PHB 76 size table, rather than multiplying nonlinear AC size bonuses (incorrect for Fine, Diminutive, Gargantuan and Colossal).

Moved the existing unconditional synergy/skill feat/core racial mappings into src/rules-data/skills.json with actual PHB references; synergy eligibility uses 5 actual ranks, never check bonuses. Skill Focus is applied once per skill even if duplicate feat records exist. The existing effect editor now exposes skill source labels/identities, conditions, circumstance identities and row enable controls, plus explicit group targets. Existing add/edit/toggle/remove effect controls remain. Imported skill metadata receives bounded validation; omitted legacy type remains untyped. No storage migration overwrites character records, base scores, ranks or DM overrides.

The existing skills table retains its columns/rank controls and ordinary roll buttons. A collapsed inspector selects a skill and any supported task, shows the deterministic trace and rolls that exact evaluation. Task state is temporary, isolated from table rolls and reset on character changes/rolls. Actual rolls retain d20, stored/effective ranks, effective key ability score/modifier, other bonuses/penalties, total, task, conditions, complete source trace and the existing ability snapshot. Natural 1/20 remain numeric results without automatic success/failure; no DC or outcome is invented. Old roll logs remain compatible.

Sources checked in the uploaded PHB extraction: 62–67 (rank rounding, key abilities/ACP table, checks, natural extremes, synergy, full-rank training); 16–20 (retained core racial bonuses); 76 (Hide sizes); 77 (Jump speed); 78 and 82 (limited untrained Knowledge/Sleight of Hand); 80 (Ride fast mount ACP); 84 (Swim/Tumble restrictions); 89, 93, 97–98, 100–101 (retained skill feats); 122–123 (armor/shield ACP and maximum DEX distinction); 126 (masterwork limitations reviewed). Existing shared stacking references PHB 171–172 and condition records PHB 312 are reused. Page fingerprints are stored/tested against the uploaded extraction. Rechecked the available official PHBErrata02172006.pdf hash ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82: Listen PHB 78 changes DC modifiers −1/−5 to +1/+5; these are DC changes, not skill modifier bonuses, and no DC subsystem was added.

Validation: **231 passed, 0 failed** (206 prior tests, with the single source-backed half-rank expectation corrected; 22 new unit/source tests and 3 bundled React integration tests). Covers trained/untrained ordinary checks, half-rank prohibition, ACP/shields/Swim/Ride/Tumble, rank-based synergies, group/general/specific stacking, identities/penalties/conditions, temporary abilities/damage/drain/restoration, feat/racial/size/speed contributions, natural 1/20, exact inspected/actual roll traces, task reset, editing/deactivation/reload, legacy imports and page fingerprints. Production build passed: 37 reference files, 4 embedded frontend resources; existing bundle-size warning only. git diff --check passed.

Desktop Chrome: sample Balance +2 at DEX14. Added +4 DEX enhancement plus conditional +3 luck Balance via existing effect editor. With condition absent, Balance +4 and actual d20 7 +4 =11; luck excluded with reason. Activated Prone and edited luck to +4: table/inspector +8, actual d20 10 +4 DEX +4 luck =18, exact source explanation. Disabled effect and cleared condition: DEX14, AC12, initiative+6, Balance+2 restored. Reloaded/reopened character: inactive source and +2 persisted; ranks/budget remained 56 spent. Desktop layout inspected, screenshot saved. Mobile viewport/emulation controls are not exposed in the available browser; **mobile remains unverified**.

Unsupported/not generalized: limited untrained Knowledge/Sleight of Hand tasks (explicit manual-adjudication notice, ordinary trained-only button withheld); Handle Animal untrained special uses; conditional synergies beyond the listed unconditional set; tools, opposed checks/DCs/take 10/20, specialized Craft/Perform/Profession, automatic encumbrance/masterwork ACP transformations/class armor proficiency, prerequisite-dependent racial/class task exceptions and psionic skill-specific rules. ACP uses the existing entered equipment values. Generic source labels are user declarations, not rule verification. No skill-point/advancement rebuild or complete skill task engine is claimed.

Files changed: src/engine/skills.js, src/rules-data/skills.json, src/skill-inspector.jsx, src/rules.js, src/engine/modifier-input.js, src/main.jsx, src/styles.css, tests/skills.test.js, tests/skills-ui.test.js, tests/rules.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: passing source/build prepared for version 17, preserving existing access/password gate. Final native deployment outcome is reported in the final response. Next recommended milestone: bounded skill task contexts and conditional synergies, including verified limited untrained uses. Not started. Stop after this milestone.

## Completed milestone — Version 18: context-aware skill tasks and conditional synergies (2026-11-01)

Read the master plan and current progress/coverage records. Inspected skills.js, shared modifiers.js, SKILLS/rank catalogs, skill inspector, effect editor, import validation and actual roll path. Baseline before modifications: **231 passed, 0 failed**. Recoverable rollback: archive-backed version 17, source 32559c0bcb0997dcaf5604a780a65b162a828d3d.

Added src/rules-data/skill-tasks.json and src/engine/skill-tasks.js as a bounded declarative registry/normalizer. Supported named tasks: Disguise acting in character; UMD scroll-related checks; Escape Artist escaping rope bonds; Survival keeping from getting lost and avoiding natural hazards; existing Ride fast mount/dismount. Ordinary checks remain available for every existing skill. The previous Ride definition moved from skills.json into the registry. Registry facts, boolean circumstance fields, conditional synergies, task source references, optional DC, opposition descriptions and source-specific modifiers are interpreted generically; no separate per-skill stacking engine was created.

Transient context contains check/skill/task identifiers, confirmed task circumstances, current effective character condition IDs, bounded environmental/target descriptions and an optional integer DC. Character conditions cannot be overwritten by stale context. Unknown tasks, mismatched skills, unsupported circumstances, malformed notes and invalid DCs are rejected. Notes do not infer environmental rules; explicit existing when requirements may match their exact namespaced description facts. Registry facts are generated from the selected task and cannot be forged through arbitrary request fields. Normalized contexts round-trip through JSON and retain the same calculation/provenance. Context lives only in inspector state and historical roll snapshots, not permanent character state.

Verified conditional +2 synergies at **5 actual ranks**: Bluff → Disguise only when acting in character AND knowing one is observed; Decipher Script → UMD for scroll-related checks; Spellcraft → UMD for scroll-related checks; Use Rope → Escape Artist for escaping rope bonds; Knowledge (geography) → Survival to keep from getting lost or avoid natural hazards. Both qualifying scroll synergies stack. Existing ordinary synergies are unchanged. Inactive requirements and insufficient ranks are explained; source identities, typed bonuses/penalties, suppression, conditions and exact when facts still run through unchanged src/engine/modifiers.js.

Added an explicit bareback Ride circumstance with its source-backed −5 untyped penalty. Existing armor/shield and task-specific ACP behavior remains shared-engine input. Fast mount/dismount retains ACP and now declares verified DC 20; action/mount eligibility is manual. A user-entered DC can override the default with recorded DM provenance. Selected Disguise/rope-escape tasks are explicitly opposed, reject fixed-DC substitution and remain unresolved: rope escaping records Use Rope +10 on the binder’s side, never as an Escape Artist bonus. Opposed result comparison/ties are not automated.

The existing collapsed inspector adds task circumstance switches, optional DC, descriptive notes, task sources and clear opposition/unsupported-task guidance. Existing effect editing gains an optional skill task applicability selector, validated on edit/import. Ordinary table rolls never inherit inspector task state. Task switches, skill switches, character changes and successful rolls reset the relevant temporary inputs. Actual rolls and previews call evaluateSkill with the same request; logs preserve the exact evaluated trace, context, source explanations and optional numeric DC comparison. Unknown DCs and opposition remain unresolved; known DC results say meets/below DC without claiming task eligibility, item activation or consequences. Natural 1/20 do not override ordinary skill arithmetic. Skill-specific UMD natural-1 retry rules are explicitly not automated.

No rank purchase, advancement, ability, AC, saving throw, attack, initiative, authentication/password Worker, character storage schema or DM override engine was rebuilt. Historical v17 roll entries still render. New skillTask effect metadata is optional; existing character/import formats remain compatible.

Sources: uploaded D&D 3.5 PHB 63–64 (skill checks, numeric DC and opposed checks/ties), 66 (synergy table and actual ranks), 73 (observed acting-in-character Disguise; rope escape opposed by binder +10), 78 and 84 (geography/Survival conditions), 80 (fast mount DC20/ACP, bareback −5, eligibility), 83 and 86 (scroll synergies), 85–86 (UMD restrictions/consequences reviewed), 122 (ACP). Fingerprints for these reviewed pages are stored in skill-tasks.json and recomputed against the uploaded extraction. Rechecked the available official PHBErrata02172006.pdf, SHA256 ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82: no correction to the selected synergies/tasks. Its Listen DC modifier correction remains outside this registry. No unrelated books imported.

Validation: **255 passed, 0 failed**: all 231 existing tests unchanged plus 21 new unit/source tests and 3 bundled React integration tests. New coverage includes ordinary behavior, all five synergy conditions and thresholds, multiple synergies, shared typed suppression, task-specific source modifiers/conditions, armor/shield and bareback/fast-mount combinations, exact preview/roll context/trace parity, DC equality/unknown/natural extremes, unresolved opposition, invalid/stale contexts, normalized snapshot round-trips, editing/reset/reload and source fingerprints. Full production build passed with 37 reference files / 4 embedded frontend resources; existing bundle-size warning only. git diff --check passed.

Desktop Chrome: temporarily reallocated two points in the local example character through the existing rank editor to obtain UMD 1. Spellcraft/Decipher Script each already had 8 ranks. Ordinary UMD +0; scroll task +4 from both synergies. Entered DC15 with notes: actual d20 19 +4 =23, numeric “Meets DC15”, exact source trace. Inspector reset to ordinary +0 and cleared DC/notes. Added a task-filtered +3 luck effect through the existing editor: ordinary remained +0, scroll became +7. Actual natural 1 +7 =8 with unknown DC stayed unresolved, with UMD retry consequences explicitly manual. Reload/reopen preserved rank/effect data but task/DC reset; reselecting scroll restored +7 with the saved source explanation. Inspected desktop layout and saved screenshot. Disabled the QA effect and restored the sample’s Craft/UMD ranks through the existing editor, leaving budget 56 spent. Rope escape preview +2 and actual d20 11 +2 =13 remained explicitly opposed/unresolved, with +10 assigned only to the binder. Mobile viewport/emulation controls unavailable: **mobile remains unverified**.

Known limitations: only the listed tasks/five conditional synergies are automated. No full skill DC tables, arbitrary environmental inference, unlisted conditional synergies, conditional terrain Knowledge bonuses, task-specific untrained exceptions, tools, opposed result/tie resolution, secret checks, retries/UMD lockouts, spell/item activation, duration/action/target eligibility, encumbrance/proficiency inference or general consequences system. Environmental/target descriptions are metadata, not an inference engine. DC comparison is not complete task resolution. Existing unsupported cases remain manual, not approximated.

Files changed: src/engine/skill-tasks.js, src/engine/skills.js, src/rules-data/skill-tasks.json, src/rules-data/skills.json, src/skill-inspector.jsx, src/main.jsx, src/styles.css, tests/skill-tasks.test.js, tests/skill-tasks-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: validated source/build prepared for version 18 with existing access/password gate preserved; final native deployment outcome is reported in the final response. Next recommended milestone: narrowly scoped, verified untrained Knowledge/Sleight of Hand task exceptions and DC limits, reusing this registry. Not started. Stop after this milestone.

## Completed milestone — Version 19: skill rank advancement and multiclass validation (2026-11-01)

Read the master plan and current progress/coverage records. Inspected per-level levels[].skills, intAtLevel snapshots, core/catalog class skill lists and skillPoints, chronological class progression, human/racial Intelligence, existing rank/cost/cap helpers, creation/ClassPlan/LevelUp/SkillAllocator, imports and validation. Baseline before changes: **255 passed, 0 failed**. Rollback: archive-backed version 18, source fc582eeeab4ec0dd7a043d26d8f1e0370d181ead.

Existing correct mechanics were retained: ranks are stored as purchases at individual character levels; purchase cost uses the class advanced at that level; cap eligibility uses classes acquired through that historical level; earlier edits must respect all following prefixes; fractional cross-class caps are not rounded. Existing helpers remain the adapter's authoritative cost/classification/rank/cap functions. No Pathfinder +3 class-skill bonus, new advancement model or shared modifier rewrite was introduced.

Added src/engine/skill-advancement.js with a reusable purchase validator, per-level skill-point ledger, historical audit, pure point allowance and permanent skill-point Intelligence evaluation. New purchases validate positive whole points, exact rank gain/declared cost/class-skill classification, the selected level's own budget and every affected chronological cap. Reasons identify insufficient points, the relevant character level and rank maximum, incorrect cost or missing history. Existing adjustment controls call this validator before returning new character state. Rejected purchases preserve the original object and allocations; explicit Distribute remains the existing user-triggered allocator, not an automatic redistribution.

Point allowance is max(1, class base + permanent INT modifier) ×4 only at first CHARACTER level, with +4 human points at first level / +1 thereafter. The first level in a second class receives no new ×4 multiplier. Historical intAtLevel snapshots remain authoritative and never change when current base scores/effects change. New LevelUp snapshots now include current permanent base/racial Intelligence, highest applicable inherent bonus and actual Intelligence drain, reusing the existing ability/shared modifier evaluators. Enhancement bonuses from spells/items and ability damage are excluded. Same-level level-four Intelligence increases apply before the new allowance. The existing new-level interface offers an explicit permanent Intelligence correction for other known permanent history; no effect name is used to infer permanence. Old snapshots are not retroactively changed.

Creation now requires valid, fully allocated per-level skill purchases before leaving its Skills stage or saving. LevelUp revalidates its new level before continuing/finalizing, including after going back and changing the ability increase. Confirmed reliability correction: a draft allocated using a level-four INT increase could previously retain those ranks after switching the increase to another ability and then save over budget. It now reports and blocks that draft until corrected. Old unspent/irregular history is reported separately and is not silently rewritten or charged against a new level's budget. Existing explicit Edit character history/DM corrections remain saveable with audit notices.

SkillAllocator keeps its layout, controls and all-level/per-level modes, adding actual next-purchase/rejection explanations and historical review notices. Missing historical INT is labelled an estimate; missing purchase ledgers cannot be reconstructed. Such historical levels reject new rank additions until their known data is explicitly corrected. Imports preserve existing records, including irregular historical purchases, for review rather than normalizing them. Existing historical INT editor now shows unknown values as blank instead of displaying an unrecorded score as fact. New validated snapshots retain the existing storage format.

Added src/rules-data/skill-advancement.json with reviewed core class point values and represented core skill lists, general cost/cap/minimum/human rules, source references and page fingerprints. Verified uploaded PHB 9 (INT modifier/minimum), 13 (human +4/+1), 24/28/31/34/38/40/44/47/50/54/56 (eleven core class skill lists/allowances), 58 (advancement order and permanent INT including inherent bonuses/drain, excluding temporary damage/enhancements and headbands), 59 (multiclass rank caps), 62–63 (costs, fractional ranks, minimums, no saved points), 233 (Fox's Cunning grants no skill points), 302 (inherent bonuses do not stack; maximum +5). Source hashes are tested against the uploaded extraction. Available official PHBErrata02172006.pdf hash ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82 rechecked; no relevant skill point/core class list/multiclass purchase correction. No additional rulebooks imported.

Validation: **284 passed, 0 failed**: all 255 prior tests unchanged + 25 new unit/source tests + 4 bundled React integration tests. Covers first/later/minimum/human budgets, historical/permanent/temporary INT, inherent stacking and drain vs damage, same-level increases, class/cross-class rates/fractions, historical multiclass caps and costs, illegal/mispriced purchases, independent budgets, earlier-prefix validation, unspent completion guards, missing/irregular legacy records, six-level persistence, existing Able Learner/skill-trick costs, unchanged skill check totals, core catalog consistency and source fingerprints. React tests exercise capped single-class purchases, multiclass purchases, creation, reload and the backtracked INT over-budget correction. Full production build passed (37 reference files / 4 embedded resources); existing bundle-size warning only. git diff --check passed.

Desktop Chrome: created the local sample Wizard5, added temporary INT+4 (displayed INT22). Wizard6 advancement used permanent INT18 and 7 points; continuing before allocation was blocked. Spellcraft8→9 cost 1 point; next rank was disabled/explained against max9. Completed Wizard6, then selected Rogue for character level7: 13 points, no ×4, Spellcraft cross-class at 0.5 rank per point but max10 from Wizard history. Two purchases bought 1 rank for 2 points, reaching10; next purchase blocked at10.5>10. Explicitly distributed the remaining11, completed and disabled the QA INT effect. Reload preserved Wizard6/Rogue1, INT18 snapshots and 76 earned/76 spent with original preceding records retained. Existing Spellcraft preview+16 (10 ranks+INT4+synergy2) rolled d20 3+16=19 with matching source trace. Desktop layout inspected and screenshot saved. Mobile viewport/emulation controls unavailable: **mobile remains unverified**.

Remaining limits: structural history is not proof of when every historical feat, racial trait, class-skill grant or permanent effect was acquired. Existing Able Learner pricing and skill-trick costs are preserved; feat acquisition timing is not reconstructed. Conditional cleric-domain/other class-skill grants, free-text supplemental/custom catalog classification, race changes/racial HD, retraining, custom point rules and other advanced exceptions are not newly verified or automated. Other permanent INT effects need an explicit known snapshot/correction; no permanence is inferred from arbitrary untyped effects. Existing 1–100 historical INT input bounds remain. Missing histories/aggregate-only allocations are preserved and flagged, not invented; a full reconciliation workflow is outside this milestone. The explicit allocator is still a planning/correction tool, not a game-time retraining or skill-point carry-over system.

Files changed: src/engine/skill-advancement.js, src/rules-data/skill-advancement.json, src/rules.js, src/main.jsx, src/styles.css, tests/skill-advancement.test.js, tests/skill-advancement-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: validated source/build prepared for version 19, retaining existing audience/password gate and runtime settings. Final native deployment outcome is reported in the final response. Next recommended milestone: explicit legacy skill-history review and reconciliation using known player/DM records, without inventing allocations. Not started. Stop after this milestone.

## Completed milestone — Version 20: legacy skill history reconciliation (2026-11-01)

Read the master plan and current progress/coverage records. Baseline before changes: **284 passed, 0 failed**. Inspected browser-local storage/version/export/import, levels[].skills and intAtLevel, v19 ledgers/cost/cap validators, existing history editor/Save/Cancel controls and Worker access. Initial inspection did not edit characters. Recoverable rollback: archive-backed version19, source4e9043a6af20beea1b0e9627cdf268fd7361e974.

Findings: characters are stored per browser in arcanum35-v1; the Worker serves protected content/PDFs and has no central character database or separate DM role. The accessible preview contained one QA example, Eryndor Wizard6/Rogue1, with complete recorded INT/purchases and76 earned/76 spent. Other players' browser data is not accessible here: this is not a finding that every player's history is complete. Earliest repository source01822c3 already used per-level purchases and Intelligence snapshots; no aggregate-only skill storage format or real incomplete player export was found in the checkout. Consequently no speculative allocation editor, solver, import-format adapter or automatic migration was built. Unknown extra data is preserved, not guessed into allocations.

Added src/engine/skill-history.js as a deterministic reconciliation assessment using the existing advancement audit. Statuses: verified recorded history, partially verified history, missing historical information, conflicting historical information, and DM-confirmed history as a recorded declaration. Verification requires complete, internally consistent chronological entries under represented rules, not merely a legal current total. Individual level records and reasons distinguish known class/purchases/INT from missing or explicitly uncertain timing. Unspent points and unsupported catalog/exception timing prevent a fully verified status. Apparent over-budget/cap issues that depend on estimates/unknown placement remain unresolved, not claimed as proven rules violations. Confirmed conflicts and invalid review metadata remain visible without erasing records.

Optional skillHistoryReview metadata supports explicitly unverified level numbers and supplied DM confirmation evidence. A DM declaration retains the underlying rules status/conflicts, is bound by canonical comparison to recorded classes, INT, purchases, cost exceptions, budget data and uncertainty flags, and becomes stale after relevant changes/new advancement. It is not a signature or authenticated role; no DM privileges, rule waivers or automatic acceptance of new illegal purchases are introduced. Confirmations can be supplied as local/imported metadata through the pure helper; no fake DM authorization UI was added. Invalid metadata is reported and preserved rather than crashing calculations or deleting characters.

The existing Skills interface gains one collapsed, read-only history review. It displays per-level facts, unresolved inputs, explanations and PHB links, and reuses Edit recorded history → existing editor with Save/Cancel. Known permanent INT/class corrections and existing per-level purchase controls remain the manual tools. No new allocations are generated. Missing entire ledgers/unknown class data require original records, because complete rank totals/caps cannot then be proven. New rank additions are withheld in that situation while ordinary character checks and saved data remain usable. Explicitly uncertain historical levels also withhold additions until supplied history is reconciled. A missing old INT snapshot alone does not block a mathematically valid new level with known purchases/totals and its own recorded snapshot.

No global storage-version change, data conversion, character rewrite or rank migration. Optional metadata is additive; JSON imports preserve it and original histories. Existing manual DM/history edits remain available. Skill ranks, skill checks/tasks/synergies, abilities, advancement, other deterministic statistics and authentication/password gate are otherwise unchanged. No rulebook import work started.

Sources rechecked: uploaded PHB58 (current-level purchase price, permanent INT versus damage/enhancements),59 (multiclass maximum ranks),62 (point costs, fractions, earned points and no saving points). The existing v19 source catalog/fingerprints and core class data are reused and still tested; no new rules citations invented for software status labels. Available official PHBErrata02172006.pdf hash ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82 rechecked, with no relevant advancement/multiclass correction. Statuses are operational assessments of supplied records, not new D&D rules or proof that historical decisions actually occurred.

Validation: **309 passed, 0 failed** (all284 existing tests unchanged +22 new unit tests +3 bundled React integration tests). Covers complete/missing/partial histories, multiclass prefix conflicts hidden by legal current totals, missing permanent INT and estimated budgets, explicit unknown timing, illegal historical costs, DM declarations without bypass, stale/invalid confirmations, canonical missing-versus-empty ledgers, import/reload, unchanged derived statistics/checks, known manual correction, new-level advancement with incomplete old INT, and withholding unprovable additions when a whole prior ledger is missing. Full production build passed:37 reference files/4 embedded frontend resources; existing bundle-size warning only. git diff --check passed.

Desktop Chrome: loaded the existing complete QA example unchanged and reviewed7/7 recorded levels. As a clearly controlled QA simulation, removed the known level1 INT18 snapshot through the existing editor: status became partially verified6/7, with unknown INT/estimated budget, while ranks stayed intact. Ordinary Spellcraft remained+16 and rolled d20 4+16=20. Typing the known18 then cancelling preserved the missing state; typing18 and explicitly saving restored verified recorded history. Reload retained7/7 and76 earned/76 spent. Continued normal advancement to Wizard6/Rogue2 using existing controls:13 new Rogue points,89 earned/89 spent and8/8 complete recorded steps. Desktop layout inspected and screenshot saved. No player records were inspected or reconstructed. Mobile viewport/emulation controls remain unavailable in the supported browser API: **mobile unverified**.

Limits: no original-data reconstruction, aggregate-only/unknown-schema migration, full missing-ledger entry UI, independently authenticated DM approval, race-change/retraining history, or unrecorded special class/race/feat acquisition timing. Actual missing allocations need original records/player or DM input; complete-looking numbers cannot authenticate past decisions. The review uses existing represented class/race/cost rules and discloses their prior coverage limits. Any dedicated allocation adapter should be based on a genuine incomplete export, not an invented legacy schema.

Files changed: src/engine/skill-history.js, src/skill-history-review.jsx, src/rules.js, src/main.jsx, src/styles.css, tests/skill-history.test.js, tests/skill-history-ui.test.js, ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md.

Publication: passing source/build prepared for version20 with current access/password/runtime settings preserved; final native deployment outcome is reported in the final response. Next recommended milestone: verified cleric-domain class-skill grants with explicitly recorded acquisition history. Not started. Stop after this milestone.

## Completed milestone — Version 21: structured rulebook import pipeline (2026-11-01)

Baseline before changes: **309 passed, 0 failed**. Read the master plan, progress and coverage, inspected the existing JSON catalogs, original PDF/reference manifests and source registry, fingerprint tests, old extraction/OCR/R2 import scripts, prerequisite AST, shared modifier evaluator, feat selection adapter and test/build setup. Existing calculations are deterministic; the older source extraction/catalog scripts did not constitute reviewed, approved executable imports. Recoverable rollback: archive-backed version20, source `0556cfdf1eb6cca1c09b777d630b15c9ddffea85`.

Extended the existing `src/rules-data/sourcebook-registry.json`, preserving its original source IDs, PDF hashes and audit flags. Added explicit printing (unknown/null), chapter lists (unknown/empty), available PDF page ranges, edition verification states and conservative licensing/publication holds. An inherited edition declaration is not automatically verified for new imports. Added one actual retained SRD Feats evidence source and license evidence; registry now37 source records /37 original PDF records plus the HTML artifact. Registered available official PHB2006 errata identity. No whole-book re-extraction or new book import occurred.

Implemented a development-only reusable JSON pipeline in `scripts/rule-import/`, with CLI `scripts/import-rules.mjs`: document integrity → explicit section extraction → full heading identity → structured proposal → common/category-specific validation → separately recorded source review → conflicts/references → private staging → explicit exact-batch review → approved import. Every stage has a result and failure/blocking state. Current adapters handle HTML heading sections and existing page-text JSON; original PDF/OCR extraction remains the existing offline tooling. Mechanics are deliberately transcribed/reviewed JSON, not automatic interpretation of arbitrary prose.

Common metadata separates source facts, mechanical representation, dependencies, prerequisite AST, exceptions, related rules, errata, source verification, engine integration, test claims and publication rights. A feat-specific schema supports safe additive initiative/save modifier representations and source/condition/context fields. It reuses existing prerequisite validation and shared modifier operation names; there is no second stacking implementation or expression evaluator. Other future categories have named extension points and fail explicitly until given their own schema. Source reviews bind exact record/source fingerprints; matching bytes alone do not confer semantic verification. Test claims remain UNVERIFIED by the importer, even when the proposal declares TESTED; actual test execution is recorded here separately. Imported engine status stays NOT_INTEGRATED.

Conflict handling covers duplicate stable IDs, existing source conflicts, differing/unmodelled definitions, name/identity collisions, source-file changes, edition mismatches, unknown references, invalid prerequisites, unsupported effects and unverified errata overrides. Existing compendium/sourcebook entries and verified engine/prerequisite catalog identities are reserved. No existing rule is silently replaced. Source registry and current inventory digests invalidate stale approvals. Staging/output path containment prevents review files being written into public/production paths by traversal.

Approved transactions use an immutable repository journal and revisioned data snapshots; dry runs write no catalog, repeated imports are NOOP, and latest-import rollback restores the prior snapshot without deleting audit events. A selected-field production reference projection is generated only for approved, reviewed Open Game Content. Source text, staging, reviews and raw documents remain outside public assets and frontend/Worker imports. The existing production preflight validates source/license hashes and catalog/projection equality. Two-file interrupted writes fail closed at build validation; recovery is documented. **No new runtime category consumer was added**: imported reference data is not automatically an executable feat, picker option, spell or class feature. New runtime integration needs an explicit tested adapter in a later milestone.

End-to-end pilot: **Improved Initiative, Great Fortitude, Iron Will**, using the existing compendium's Revised3.5 SRD source mirror. Retained actual source bytes and SHA-256 (`70efc85ad4ab36fcaffc7528ba5e7d44d529edad5a8753db5ffc7e0d9f733508`), exact heading/section fingerprints, structured numerical benefits, SRD legal designation/full OGL1.0a/copyright notice, and explicit source-review receipts. Independently cross-checked uploaded PHB96/94/97, with page hashes in receipts. Available official PHBErrata02172006.pdf hash `ec2e9cd645226f74547b3c83017c22b1a567ff0766c76ac8edce56dd067c1d82` rechecked: no applicable correction to the selected feat definitions. The mirror is identified honestly; its hash is not claimed to authenticate a direct WotC download.

Actual CLI run staged, approved, dry-ran and recorded the pilot at revision1: **0 new rules, 3 existing records preserved**. Repeat import returned NOOP/revision1. This is intentional preservation, not replacement for demonstration. Controlled automated fixtures separately exercise a real new-record transaction and rollback. Existing feat IDs, original records, saved-character references and all character data remain untouched. No original book was designated broadly redistributable and no new extracted text appears in the deployed frontend bundle.

Final validation: **352 passed, 0 failed** — all309 prior tests unchanged +43 new importer/unit/source/transaction/compatibility tests. Covers registry/hash checks, extraction/identity, schema failures, source receipts, duplicates/conflicts, existing verified IDs, missing references, editions, unsupported mechanics, errata gates, staging/rejection/approval, immutable dry run, idempotency, rollback, licensing holds, separate test/engine claims and character round trips/unchanged calculations. Full production build passed:37 reference files/4 embedded resources, unchanged frontend JS/CSS artifact hashes; existing bundle-size warning only. `git diff --check` passed. Bundle inspection found none of the new private staging/source identifiers.

Browser/mobile: no application UI or runtime behavior changed in this development-tool milestone; no new desktop or mobile visual check performed. Existing bundled React regression tests pass. Mobile remains explicitly unverified, not retroactively certified. Authentication, Worker password gate, runtime secrets, DM overrides, character storage, advancement, skill tasks and all prior derived-statistic systems are unchanged.

Files changed (22): ARCANUM_PROGRESS.md, ARCANUM_RULES_COVERAGE.md, ARCANUM_SOURCE_REGISTRY.md, ARCANUM_IMPORT_PIPELINE.md; scripts/validate-rules-data.mjs, scripts/import-rules.mjs, scripts/rule-import/{registry,schemas,pipeline,catalog,io}.mjs; src/rules-data/sourcebook-registry.json, src/rules-data/imported-rules.json; rule-import/catalog.json, rule-import/licenses/SRD-OGL-1.0a.txt, rule-import/sources/srd35-feats.html, rule-import/pilot/{manifest,feats,source-reviews}.json, rule-import/staging/{core-feats,core-feats-approval}.json; tests/rule-import.test.js.

Limitations: no bulk semantic extractor, broad PDF importer, spell/class/equipment schema, automatic conflict replacement/errata precedence, authenticated review portal, runtime imported-rule consumer or automatic implementation/test certification. Unknown proprietary rights stay held. Existing legacy reference catalogs are not reclassified as verified mechanics. Cleric-domain class-skill grants/acquisition history remain in the backlog, not implemented. Next recommended bounded milestone: an explicit approved-feat runtime adapter for already-supported additive effects, with a small new licensed nonduplicate batch and independent integration/roll tests. Not started.

Publication: passing source/build prepared for version21, preserving existing audience/password/runtime settings. Final native deployment outcome is reported in the final response. Stop after this milestone.

### Version21 resumption — completed from recovered work

Recovered all22 changed/new files and the saved351-test passing/build results without rebuilding the implementation. Site was still version20; no v21 deployment was in flight. Existing pilot journal/projection both revision1,0 new entries,3 preserved, were consistent; replay returned NOOP. No interrupted writes or character changes required recovery.

Clarification implemented: Arcanum is a private campaign tool, with long-term support for owned non-SRD supplements subject to rights/access restrictions. Removed the OGL-only gate from private approved catalog transactions. Source registration, extraction, schema/mechanical validation, source verification and approval now work independently of redistribution permission. Rights metadata is preserved; held records stay in the protected development catalog and are omitted from the web projection. A controlled non-SRD/proprietary source-format fixture verifies private source-review/import/persistence/rollback and exclusion from web export. No new proprietary book text was extracted or served. Source documents/reviews remain outside deployment assets; password/auth/runtime configuration unchanged.

Final resumed validation:352 passed,0 failed (all309 v20 tests unchanged +43 import tests); production build passed, existing bundle-size warning only. Revalidated pilot preview/re-import and catalog consistency. No UI changes; desktop/mobile visual verification not repeated, mobile remains unverified. Documentation corrected to distinguish private processing from web distribution. Publication is performed only after these passing checks; the terminal native outcome is reported in the final reply. Next milestone remains a bounded approved-feat runtime adapter, with protected-delivery design for any restricted data. Cleric-domain class-skill acquisition remains in the backlog. No version22 work started.

## Independent review of Version 21 · 2026-11-01

**NOT READY — CORRECTIONS REQUIRED.** The audited Version 21 commit is `37af79ad0c7f7a168ba6019a934ee86540868b5c`. An overlapping pair of CLI imports lost one acknowledged rule and still passed preflight. Independently forged stage outcomes and a catalog without import events passed the normal acceptance boundaries. These findings supersede the earlier recommendation to proceed directly to a runtime adapter.

The audit hardened development-only staging and temporary writes, required an actual errata fingerprint and rejected undeclared record licensing fields. The existing pilot remains at revision 1, with three preserved definitions and zero additions. Baseline 352/352; final normal regression 355/355; separate independent acceptance gates 5 passed and 11 failed of 16. Production build passed and the Worker matched the V21 archive. Four live anonymous browser route checks led to the password screen. No deployment or character changes. See `ARCANUM_IMPORT_ARCHITECTURE_AUDIT.md` for reproduction, limitations and release gates.

## Version 21A · atomic import integrity · 2026-11-01

Root cause of lost successful imports was a read/check/write race with no process-wide storage lock and two independently replaced output files. A kernel flock on a persistent ignored lock inode now covers each CLI operation from input reads through commit/export validation. Busy competing processes fail explicitly. Successful disjoint changes require restaging/review against the current inventory. Existing idempotent replay remains unchanged.

Added an authoritative atomically replaced, fsynced transaction snapshot containing the catalog with its event history, embedded supplied batch/approval artifacts for new imports and the exact projection. Both prior JSON files remain compatibility exports. The importer returns success only after snapshot and export durability barriers and validation. Preflight rejects mismatches. Explicit recover repeats the snapshot barrier and restores the pair, including after interrupted rollback or recovery. A crash/error before acknowledgement may have committed, so the command reports uncertainty and instructs recovery followed by replay. Retention does not authenticate source semantics, which remains 21B.

Files changed are .gitignore; scripts/import-rules.mjs; scripts/rule-import/io.mjs and new transaction.mjs; tests/import-transactions.test.js and tests/helpers/import-store.mjs; ARCANUM_IMPORT_PIPELINE.md, ARCANUM_IMPORT_ARCHITECTURE_AUDIT.md, ARCANUM_PROGRESS.md and ARCANUM_RULES_COVERAGE.md.

Baseline was 355 passing normal regressions and 5 passing/11 failing independent audit assertions. The 17 new actual-CLI transaction tests pass. They exercise overlapping disjoint, identical and conflicting definitions, stale inventory, durable reload, idempotency, failed approval writes, rename/fsync errors, SIGKILL, retained earlier successes, interrupted rollback and repeatable recovery. The original lost-update assertion now passes. The old manual-two-file-restoration assertion fails against the new authoritative snapshot requirement and remains unmodified. Other evidence/identity audit failures remain assigned to 21B/21C.

The unchanged legacy pilot stays at revision 1 with three preserved records and zero additions. No transaction snapshot was created for the actual pilot because no real mutation was required. Source documents, staging/approval records, gameplay, authentication and character data remain unchanged. The Linux/local-filesystem CLI is the actual importer persistence environment. There is no deployed server importer. Physical power failure, network filesystems and independent repository clones were not tested or certified.

Production build passes with the existing size warning and a Worker byte-identical to Version 21. No deployment is authorized for 21A. Bulk import and runtime activation remain blocked pending all three remediations and independent re-audit. Next scope is 21B approval/provenance integrity, not Version 22.

Final Version 21A validation. Normal regression suite **372 passed, 0 failed** (355 prior + 17 transaction tests). Independent audit suite **5 passed, 11 failed**, with the lost-update gate now passing and the unchanged legacy restoration expectation now failing. Ten other failures remain provenance/identity/version gates. Production build passed, unchanged Worker hash, and the actual pilot dry-run returned NOOP at revision 1. No deployment. Ready to proceed to the bounded Version 21B remediation, with overall import/runtime readiness still blocked.

## Version 21B · trusted approvals and provenance · 2026-11-01

Baseline at cf33227 was 372 passing regressions. The root causes were trust in caller-supplied stage outcomes, unsigned reviewer declarations and preflight comparison of two untrusted outputs without reconstruction of authorized history.

Version 2 staged batches now retain original assessment evidence and must reconstruct identically before approval/import. The CLI checks the current registry, inventory and catalog context under the existing 21A lock. Ed25519 operator approval binds the entire batch, exact records/IDs/categories/source bytes and receipts, review decision/action, schema and prior catalog digest. Private signing material is outside the checkout with owner-only access; the public verifier and explicit no-addition legacy pilot checkpoint are trusted source configuration. Displayed reviewer text is not authenticated human identity.

Every catalog/projection is checked by deterministic replay of retained authorized import and rollback events. Rules, beforeRules, approval/evidence and revisions must match the reconstructed result. Missing history, changed event content, orphan rules, invalid signatures, mismatched approvals and inconsistent versions fail closed even if both exports and the ordinary snapshot checksum have been recomputed. Recovery validates the retained history/projection before writing exports. Rights must permit export in both signed historical evidence and the current registry. The 21A persistence mechanism itself remains unchanged.

The real legacy pilot, three existing feat definitions, original stage/unsigned receipt and revision 1 catalog are unchanged. Its exact old no-op history is preserved through a pinned checkpoint. The unsigned receipt cannot grant future approval; new operations require restaging and operator review. A rolled-back batch now needs renewed approval against the changed history. The 21A test was updated to assert rejection of the stale approval followed by successful reviewed reapplication.

At the user's direction, the obsolete recovery audit test now preserves its original safety invariant with the snapshot protocol. Mixed interrupted exports must fail preflight; explicit recovery must restore matching committed revisions, the retained rollback event and valid preflight. Other independent assertions retain their predicates. Test helpers supply a distinct authorized temporary operator so 21C cases continue to reach their intended validators.

Final normal regression is **382 passed, 0 failed** (all 372 baseline cases plus 10 new adversarial tests, each with multiple attack cases). All 17 transaction cases remain passing. The independent audit is **10 passed, 6 failed**. Remaining failures are intra-batch same-name IDs, wrong-category references, mandatory self-prerequisites, page heading identity, registration file-ID reuse and ignored changed dependencies. These remain 21C blockers. Production build passed with the existing size warning; Worker SHA-256 remains identical to deployed Version 21. Real pilot preview remains ready with three NOOP actions and no actual catalog mutation. No deployment or browser/UI change.

Actual files changed are the four project documents; audit/import-boundaries.test.mjs; scripts/import-rules.mjs; scripts/rule-import/{pipeline,catalog,authority}.mjs, approval-public.pem and legacy-pilot-catalog.json; tests/{rule-import,import-transactions,approval-provenance}.test.js; tests/helpers/{approval-authority,import-store}.mjs. This is 16 files. Signing keys and test key material are absent from tracked project data.

Limitations include reliance on protected code/key configuration and operator key custody, no independent human/source-reviewer authentication, no automatic key rotation/revocation or external monotonic audit head, no protection from full trusted-code/secret compromise, and increased retained-evidence/replay cost. The external private key must be retained securely for future approvals. A signature endorses an operator decision rather than proving source semantics or rights. The pipeline remains blocked for bulk import/runtime use. Ready for the bounded Version 21C remediation only.

## Version 21C · rule identity, typed references and source integrity · 2026-11-01

Baseline was established from clean commit 0c3fef2 before implementation. The 382-test normal regression suite passed; the unchanged independent suite had 10 passes and 6 failures. Read the project plan, scoped progress/coverage, import protocol, audit and actual schemas/registry/approval/replay implementation.

The six root causes were incomplete batch-wide identity comparison, existence-only references, no acquisition-graph analysis, a caller-supplied page heading, source registration without full-registry checks, and semantic equivalence omitting dependencies. New identity.mjs provides typed canonical keys, approved alias/source resolution, explicit variant/revision relationships, normalized dependency/logical views and acquisition feasibility. New source-evidence.mjs verifies bounded page spans, headings/tables/footnotes, original-document lineage and current approved source fingerprints. Registry, schemas, pipeline, inventory and projection use these validators before trusted approval and during event reconstruction. Original payloads are retained unchanged; validation never silently canonicalizes stored content.

An exact legacy comparison still returns NOOP and preserves existing references. New same-name or renamed claims need unambiguous reviewed identity evidence. Distinct variants require explicit relationships and meaningful mechanical differences; identical source claims remain conflicts. Aliases are usable only from existing approved inventory, and typed resolution checks the target category after resolution. Foreign editions remain blocked. AND/OR, choices, thresholds and dependency kinds remain distinct. Mandatory cycles fail while advisory cycles and reachable OR alternatives are permitted.

Source registration checks the complete resulting registry, original PDFs and derived artifacts, metadata agreement and explicit acyclic version/lineage links. A derived citation must identify and hash its supplied original document bytes. Existing source IDs cannot silently substitute content. Page text without explicit identifying spans remains review-required. Exact layout/OCR/table associations still need an operator's semantic review. Private identityEvidence annotations are withheld from projected source metadata.

The unchanged original independent audit now passes 16/16 assertions. Added 27 focused identity/source tests and one actual-CLI persistence test. Cases include all requested vulnerability families plus renamed duplicate evasion, source-qualified canonical aliases, nested conjunction equivalence, OR escape branches, page mapping contradictions, foreign editions and signed alias preservation through import/replay/reload/recovery. The real examples independently check PHB extracted pages 92–94 and recorded fingerprints for Cleave, Combat Expertise, Dodge and Great Cleave prerequisites. The retained Improved Initiative SRD section was checked for its +4 benefit and absence of a prerequisite clause. These prerequisite/source cases do not implement their unsupported benefit mechanics; synthetic effects/PDF bytes are explicitly fixtures.

Files changed are scripts/rule-import/{identity,source-evidence,pipeline,registry,schemas,catalog,io}.mjs; tests/helpers/identity-candidates.mjs; tests/import-identities.test.js; tests/import-identity-persistence.test.js; and the four project documents. The original independent audit assertions and 21A/21B persistence, signature and gameplay engines are unchanged.

No original feat, sourcebook registry record, actual catalog/stage/receipt, saved character, authentication, DM permission or deployed file was modified. The actual pilot remains revision 1, three preserved IDs and zero additions. Remaining limitations include manually reviewed OCR/source meaning, unresolved cross-book equivalence requiring explicit bindings, unsupported effect/category schemas, resource-bounded extraction, unknown legacy acquisition facts, large-scale performance and the existing storage/key/trust assumptions. Stronger validation fails closed on inadequate non-pinned old evidence; material correction requires explicit review and reapproval, never rewriting historical signatures.

Final Version 21C verification. Full regression **410 passed, 0 failed** (382 baseline + 28 new cases). Complete independent audit **16 passed, 0 failed**, with all six original remaining exploits failing closed. Production build passed with the original bundle-size warning; Worker SHA-256 matches Version 21. Actual pilot verification remains revision 1 / zero imported records / three preserved feat IDs. No deployment. Ready for an independent Version 21D audit only; mass-import and runtime readiness are not certified.

## Version 21D independent final audit · 1 November 2026

Audited implementation commit `48523a7` and the actual changes from `d42263e`, `cf33227` and `0c3fef2`. Baseline and final regression both pass 410/410. The original sixteen audit tests pass unchanged. Those results do not certify the combined architecture.

New cross-component acceptance tests identify gaps in symmetric alias reservation, current dependency validation, identity-bearing projection, typed relationship validation, original-source lineage/path checking, review rejection/revocation, manifest version handling, and publication-event selection after rollback/reimport. The last defect consults a rolled-back first import's rights instead of the active introducing event. Signed approvals and atomic persistence can therefore be valid while current rule references or delivery permissions are inconsistent. Detailed reproductions, severity and correction strategies are in `ARCANUM_IMPORT_FINAL_AUDIT.md`.

No production code or original test was changed. Added `audit/import-final-integrity.test.mjs` and a bounded synthetic capacity measurement in `audit/import-capacity-smoke.mjs`. The capacity run used eight successful in-memory synthetic imports against the actual 16,834-entry legacy inventory, producing 20,352,834 serialized catalog bytes and 1,146,093,568 bytes of sampled process RSS. This is a smoke result, not a bulk capacity claim.

Production build passes with the existing size warning and unchanged Worker SHA-256. Read-only live browser checks for PHB text, its PDF, the actual JS bundle and staging URL reached the password gate. Direct bucket policy and authenticated live downloads remain unverified. Real catalog revision 1, zero additions, three preserved feats, saved characters, authentication, DM controls and calculations remain unchanged. Nothing was deployed.

Version 22 decision: **NOT READY — CORRECTIONS REQUIRED**. Large-scale import decision: **NOT READY — ADDITIONAL VALIDATION REQUIRED**. Complete a separate focused correction milestone and re-audit before reconsidering either gate. Version 22 and mass imports were not started.

Final 21D acceptance results: **12 passed / 11 failed** in 23 new independent tests. Together with the unchanged original audit, **28 passed / 11 failed** in 39 tests. All 410 normal regressions pass and the production build passes. The eleven failed assertions remain executable release gates, covering the eight findings F01–F08 in the final audit. No deployment.

## Version 21E — approval lifecycle and rollback integrity · 1 November 2026

Baseline rerun confirmed 410 normal regressions passing, 16 original audit assertions passing and the 21D suite at 12 passing / 11 failing. The focused correction closes F06 and F08 without redesigning 21A persistence or changing 21B key authority.

Receipt-only decisions were not revocable. New signed review protocol version 3 actions are ordered inside the authoritative catalog snapshot and bind prior full history, sequence, generation, exact batch and typed content/source fingerprints. Import checks retained current authority before idempotency. Rejection invalidates earlier admission receipts for its typed IDs and withdraws their exact reviewed committed payloads; old signatures cannot revive withdrawn generations. Rejecting a conflicting different proposal preserves valid committed content under the same ID. Fresh review and import are required for reapproval. Unrelated records and all historical events/signatures are preserved.

Publication previously selected the first import with the same ID. Replay now derives the active introducing event and prior origin maps. Rollback reapplies withdrawal decisions, and projection uses the active event's historical rights plus current rights. Dependent imported generations are conservatively held after withdrawal instead of silently binding to a replacement. Reviewed projections carry both import revision and review sequence.

Review decisions, rollback and recovery use the same Linux lock and single durable snapshot as imports. Receipt files are caches; an uncommitted new-format receipt cannot grant authority. Failure after snapshot rename has the documented uncertain acknowledgement outcome and is resolved by verified recovery and retry. Repeated identical latest decisions and recovery are safe. Latest-import rollback restriction remains explicit.

Implementation files: `scripts/import-rules.mjs`, `scripts/rule-import/catalog.mjs`, new `scripts/rule-import/review-history.mjs`; new focused tests in `tests/import-lifecycle.test.js`. Updated this progress log, coverage, final audit and pipeline contract. No original audit test was edited. No player, pilot, registry, engine, authentication or DM-control data changed. Nothing was deployed.

Final counts follow below. Both overall release decisions remain negative. Recommended next correction is bounded Version 21F for current canonical identity/reference validation and identity-complete projection (F01/F05/F02). Other open source/type/version findings remain documented. Version 21F and Version 22 were not started.

Final Version 21E validation: **434 passed / 0 failed** in the complete regression suite with test-file concurrency 2 (410 baseline + 24 new cases), **24 passed / 0 failed** in the focused lifecycle suite, **16 passed / 0 failed** in the original audit, and **14 passed / 9 failed** in the unchanged 21D suite. Combined independent audit: 30 passed / 9 failed. Remaining assertions D01/D02/D03/D04/D05/D15/D16/D19/D20 map to F01/F02/F03/F04/F05/F07. D17 and D23 pass unchanged. Production build passed; Worker and actual revision-1 zero-addition pilot/projection are unchanged. No deployment. Both overall release decisions remain negative.

## Version 21E recovery verification · 2 November 2026

Local `main` and the fetched source head both contained `8a799555f95dbe2f4cb207fd220831befbe0887c`. Its eight-file change includes the CLI, catalog replay, signed review history, 24 lifecycle tests and four project documents. The retained log also records a completed 434-test run. At recovery the working tree was clean, the stash was empty, and inspection found no stale test process, unfinished Git operation, held import lock or interrupted import write in the store. The local checkpoint `recovery/21e-8a79955` pins the implementation before the documentation update.

| Fresh check on `8a79955` | Result | Limits used |
| --- | --- | --- |
| Complete regression suite, one run | **434 passed, 0 failed**, 474.8 s. All 24 lifecycle cases passed within this run. | 2 test files at a time, 15 min Node test timeout, 20 min process deadline |
| Original independent audit, `audit/import-boundaries.test.mjs` | **16 passed, 0 failed**, 15.8 s | 1 test file, 4 min Node test timeout, 5 min process deadline |
| Version 21D audit, `audit/import-final-integrity.test.mjs` | **14 passed, 9 failed**, 154.9 s. D17 and D23 passed. | Separate invocation, 1 test file, 9 min Node test timeout, 12 min process deadline |
| Production build and actual-store verification | Build passed with the existing bundle-size warning. Store verification passed at revision 1 with zero imported rules. | 4 min build deadline |

The nine failures reproduced D01, D02, D03, D04, D05, D15, D16, D19 and D20. They cover the six open 21D findings on identity, references, projection, source integrity and manifest versions. The Worker SHA-256 matched the recorded 21E value `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Recovery required only this documentation entry. The live site stayed at Version 21 and player data was untouched.

## Version 21F — current identity and dependency integrity · 2 November 2026

Started from clean `dcd823f`, preserved locally as `checkpoint/21f-dcd823f`. Fresh baseline 21D audit reproduced 14 passes / 9 failures. The verified 434-test recovery baseline above was retained; one complete post-implementation run uses bounded concurrency and explicit deadlines. No second architecture audit, independent test rewrite or persistence redesign was performed.

Corrected F01/F02/F03/F05: D01/D02/D19 alias/public/canonical label collisions, D03 omitted projection identity, D04 contradictory relationship categories and D15 stale current legacy prerequisites. Label reservation is symmetric; ambiguous/conflicting references fail. Signed historical replay is followed by current target identity/definition comparison and acquisition graph checks. Proposed imports and NOOP requests cannot bypass retained dependent validation. Full legacy-row fingerprints cover data the mechanical comparison adapter does not understand. Qualified versions and reviewed same-name variants remain distinct.

Projections preserve exact approved identities and add introducing-event/approval/record hashes plus checked typed target bindings. Generation identity remains revision plus review sequence. Original signed payloads remain unchanged; materially changed dependencies need withdrawal/restaging/review/reapproval. Only authorized rejection can start from historically compatible evidence to repair drift, and its resulting current projection must validate before atomic commit. The lock, unified snapshot, signing keys, review chain and rollback/origin semantics remain unchanged.

Implementation files: `scripts/import-rules.mjs`, `scripts/rule-import/{catalog,identity,io}.mjs`, new `scripts/rule-import/current-references.mjs`; focused tests: `tests/import-current-references.test.js`. This progress file, coverage, final audit and pipeline contract record the changes. All original audit scripts are preserved. Detailed nine-assertion mapping, trust boundaries and compatibility limits are in the 21F final-audit addendum.

Remaining gate: D05/D16 (F04 current original-document lineage and PDF bytes), D20 (F07 manifest version). Recommended next milestone is bounded Version 21G for those source/envelope checks, then independent re-audit. Version 22 and large imports remain blocked. No sourcebooks imported, gameplay activated, player records edited or deployment performed.

Controlled full regression: **444 passed / 1 failed / 0 skipped**, 906.1 s, exit 1, concurrency 2 with explicit 25-minute process/20-minute Node deadlines. All 24 lifecycle and 11 new identity/current-reference cases passed. The failed disjoint-import transaction assertion received a null child status; the unchanged helper has a 20-second subprocess limit. The exact case passed **1/1** alone with unchanged assertions and limits (81.7 s), while diagnostic instrumentation measured a successful import at 16.6 s. Load-sensitive subprocess timing is plausible but the original error/signal was not retained; do not report the full suite as green. No full suite was restarted and no deadline/assertion was weakened. See the final audit for commands and the remaining validation limitation.

Focused new suite **11/11** and existing identity/lifecycle suite **51/51** passed. Production build passed with the existing size warning; generated Worker and actual revision-1 / zero-addition store hashes match 21E. The Site remains active at Version 21.

Final separate independent runs: original audit **16 passed / 0 failed**, 26.6 s, exit 0; 21D audit **20 passed / 3 failed**, 245.0 s, exit 1. Neither suite skipped any assertion. The remaining IDs are exactly **D05/D16/D20**; all six 21F target assertions and both 21E corrections pass unchanged. Syntax and diff checks pass. The final ten-file scope is listed in the final audit. Source is committed without deployment. Version 21G may proceed on its bounded source/version scope, with the non-green full-run/timing limitation explicitly carried forward; this is not runtime or mass-import readiness.

## Version 21G — source lineage, original bytes and manifest integrity · 2 November 2026

Started from clean `a385922`; local checkpoint `checkpoint/21g-a385922` preserves it. Fresh pre-change independent baseline: **36 passed / 3 failed** across 39 tests, exactly D05/D16/D20 (269.6 s). The previous full-regression 444/1 result remains historical and was not recertified by its isolated retry. No audit assertion is changed.

D05: source lineage was conditional on mutable current metadata. Current complete source/printing/ancestry/selected-errata descriptors now must match the signed active introducing event. Original citations and derivatives of registered PDFs cannot silently lose parents. D16: preflight previously skipped `pdfs`; it now hashes all declared local originals/derivatives and active manifest source paths, including during recovery before export. Actual original ancestor bytes and format are verified at assessment; similar extracted text cannot substitute another PDF. D20: new schema-3 batches retain explicit version-1 manifest generations. Unknown declared input versions fail; the legacy unversioned adapter is explicit and previewed. Approval/import re-read pending file inputs and bytes. Historical schema-2 evidence is preserved unchanged, marked as lacking a manifest binding, and requires restaging for new admission.

New public source provenance separates original/extracted artifact hashes, processing information, manifest generation and retained-byte proof without publishing source paths/bytes. Pure projection cannot attest current external bytes; the actual CLI/build/recovery uses filesystem-aware `projectCatalog`. Registry/record/catalog/snapshot/projection and signed review/rollback protocols otherwise retain their prior versions and integrity boundaries.

Regression investigation adds diagnostic fields to the shared subprocess helper while retaining the original 20-second limit and every success/failure assertion. Tests distinguish ETIMEDOUT/SIGTERM, explicit SIGKILL and normal nonzero exits. Baseline two-case and eight-case contention probes passed; successful imports approached 18.5 seconds. The probe's OOM counters did not increase. Historical counters show four prior kills, but the old null result lacks signal/error telemetry, so its actual cause remains unattributable. Final regression runs one file at a time, without increasing child limits or launching overlapping full suites. See final-audit evidence for exact results and limitations.

Focused final tests pass **17/17**, including synthetic PDF/printing/errata/manifest/recovery cases, malformed private metadata and subprocess diagnostics. A started full run was intentionally interrupted to tighten primitive source/version/format validation; it is not counted as a completed regression. The unchanged private-source compatibility assertion also passes after explicitly separating file-loader declarations from newly constructed in-memory proposals. Source coverage remains unchanged: three pilot feats preserved, zero added rules and no imported gameplay activation. No real PDF/text/key or player record is added/modified. Protected runtime/data and independent audit paths remain unchanged. Final suite/build evidence follows below; only independent Version 21H review is recommended next, not runtime or bulk release.

Completed validation on implementation checkpoint **`ec4ea76`**: full regression **462 passed / 0 failed / 0 skipped**, exit 0, 1,452.4 s (24.2 min), concurrency 1, original 20-second child limits unchanged. All 24 lifecycle and 17 transaction cases pass, including the former disjoint-import failure within the complete run. Memory-event deltas are zero; no additional OOM event/kill. The old null status remains historically unattributable; the green serialized run does not certify parallel-load reliability.

Final focused suite **17/17**, original independent audit **16/16**, complete 21D audit **23/23**, all without skipped or weakened assertions. D05/D16/D20 are closed by their unchanged reproductions. The post-regression production build passes with the existing size warning. Store revision 1 / zero additions, projection and generated Worker hashes remain unchanged. The total scope is 17 files; the final-audit addendum lists every implementation/test/document path and exact verification contract. Completion documentation is committed separately from the recoverable implementation checkpoint. No deployment: Site remains Version 21. Recommend independent **21H audit only**; runtime activation and bulk import remain blocked. Stop after 21G.

## Version 21G recovery checkpoint · 2 November 2026

Recovery found completed implementation `ec4ea76` and validation documentation `4e607dd`, a clean working tree, no stash, no relevant running importer/test process and no unfinished Git/import operation. No implementation work was lost or needed repeating. Importer/tests remain identical to the implementation checkpoint; protected runtime/data and independent audit scripts are unchanged from the prior milestone. Local branch `recovery/21g-4e607dd` preserves the recovered head.

Previous temporary raw logs were no longer present. Fresh recovery checks passed **17/17 focused**, **16/16 original audit**, **23/23 Version 21D audit**, with every original assertion retained. The complete recovery regression is running once, serialized, with original child deadlines and explicit outer timeouts. Do not start a competing full run. The incremental record is `audit/evidence/version-21g-recovery.json`, with tested commit/tree, commands, exit codes, counts and log hashes. This checkpoint records partial recovery verification, not a fresh completed full-suite result; completion is recorded below when available. No application change or deployment.

During the fresh full run, **E14 — CLI rejection after import survives restart, blocks old approval, and permits explicit restaged reapproval — reported a failure**. The complete run is retained to capture its final counts and diagnostic stack. Until that result is recorded, recovery validation is not green. The earlier committed 462/462 result describes the previous run and must not be substituted for this new failure. No OOM event/kill has been recorded in the current recovery environment so far; that alone does not identify the failure cause. No assertion or subprocess limit has been changed.

### Recovery completion — current verification is blocked

The one fresh serialized regression finished **460 passed / 2 failed**, exit 1, 1,742.2 s; 462 tests, zero skipped/cancelled. E14 (`tests/import-lifecycle.test.js:155`, import after reapproval) and the disjoint-import case (`tests/import-transactions.test.js:18`, restaged import loop) each reached the unchanged 20,000 ms child limit. Diagnostics capture elapsed 20,044/20,069 ms, null status, SIGTERM and ETIMEDOUT. No OOM or other memory-event increase occurred. The immediate termination mechanism is confirmed; the reason commands exceeded the limit remains unresolved.

A narrow read-only trace ran both cases separately within one bounded diagnostic: **2/2 passed**, unchanged assertions/limits, 203.3 s. Successful imports took 18,716 ms (`a` after reapproval) and 18,647 ms (`c`). These passes do not replace the failed full-suite result or justify dismissing it. Fresh focused **17/17**, original audit **16/16**, complete 21D audit **23/23** all pass; D05/D16/D20 are complete and no independent audit ID remains failing.

The production build and actual-store verification pass. Worker/projection hashes and revision-1 zero-addition pilot are unchanged. No implementation or test file was altered during recovery; only four documents and `audit/evidence/version-21g-recovery.json` record the recovered state and actual results. Checkpoint `4e607dd` remains the tested code basis. Core guarantees and completed work are preserved, with no deployment/player-data change. **Do not treat Version 21G as freshly fully validated.** Resolve command-runtime/deadline reliability before an unqualified readiness sign-off; carry the two failures into any independent review. No next milestone begun.

## Version 21G-V — regression watchdog diagnosis · 2 November 2026

Started from clean `5b8fe7e`, preserving recovered 21G. A measured, serialized selected baseline reproduced **0/2 passing**: E14 and disjoint `c` import hit the original 20-second deadline (20,031/20,033 ms). A diagnostic with two test workers, unchanged assertions and a temporary 60-second watchdog passed **2/2**. A successful import took 22,868 ms; child CPU was 24.013 s user + 2.433 s system (multiple runtime threads), with only 4.99 ms flock and 17.03 ms fsync. V8 sampling attributes about 14.94 s of 22.76 s to canonical serialization, chiefly repeated batch/history verification. The fixture reads 16,814 references from 26.3 MB of reference JSON and retains roughly 20 MB of catalog history. No OOM or cgroup CPU throttling increment was observed. This demonstrates a too-short infrastructure budget for valid work; it does not retrospectively prove the exact host conditions of the original 21F/21G failures.

Correction is confined to test execution: default `npm test` serializes files and applies a 300-second test watchdog; offline fixture commands use a named 60-second infrastructure watchdog with SIGKILL. Existing explicit functional timeout tests remain unchanged. No validation, signatures, history reconstruction, locking, fsync, source verification or application code is bypassed or cached. New tests retain ordinary failures/output and prove a child trapping SIGTERM still terminates at a short diagnostic deadline. Watchdog tests pass **3/3**. Final controlled validation is pending at this checkpoint; no readiness claim yet. Aggregate evidence: `audit/evidence/version-21gv.json`. No deployment or protected data/gameplay changes.

### Version 21G-V final verification

Policy checkpoint: **`37eaba6001bad335183548093e502cb57e47461e`**. One complete post-policy run used `timeout --kill-after=15s 35m npm test`; the default script uses file concurrency 1 and a 300-second per-test watchdog. It completed **464/464**, exit 0, in **1676.1 s** (27.9 minutes). There was no overlapping or additional full run. Both original failing scenarios passed inside it: E14 **113,154 ms**, disjoint imports **95,502 ms** for their whole scenarios. All 24 lifecycle, 17 transaction, 16 source-integrity and three subprocess checks pass. The two new infrastructure tests account for the increase from 462 to 464. Every full-run memory-event delta and CPU-throttling delta is zero.

| Final post-policy check | Actual result |
| --- | --- |
| E14 alone | **1 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 119.4 s |
| Disjoint imports alone | **1 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 102.9 s |
| Both scenarios with two workers | **2 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 127.1 s |
| One complete serialized regression | **464 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 1676.1 s |
| Original independent audit | **16 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 30.5 s |
| Complete Version 21D independent audit | **23 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 257.6 s |
| Production build, isolated clean retry | **Passed**, exit 0, 5.1 s |
| Actual store verification | **Passed**, exit 0, 1.0 s |

Independent assertions are unchanged; **no failed audit IDs remain**. The earlier 0/2 measured baseline is retained, not replaced or relabeled. The diagnostic two-worker profiled 2/2 pass and final uninstrumented individual/concurrent passes establish that the scenarios complete correctly under a measured infrastructure budget. The prior exact host-specific variation remains unknown; this does not certify arbitrary parallel load. Repeated full-history serialization remains a capacity limitation to review before bulk imports. No runtime, cryptographic, source, locking, durability or data-validation safeguard was relaxed.

The initial build failed (exit 1, 4.4 s) while copying a transient `dist/.openai/.rsync-tmp/hosting.json` that disappeared between collection and copy. That failed run is retained in the evidence. A single justified build-only retry removed only ignored, reproducible `dist` output after all test processes ended and ran the standard build in one isolated tool invocation: exit 0, 5.1 s, 37 reference files, four embedded frontend resources, and no hidden paths in the generated reference manifest. No build-script change or second full regression was performed. The exact external writer of the transient workspace-sync artifact was not identified; build input collection assumes a stable output tree, which remains an environment/build-hygiene limitation for review. The build retains its existing Vite chunk-size warning. Worker SHA-256 remains `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Actual store verification is revision **1**, **0 added catalog rules**, projection hash `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Protected implementation/data and both independent audit scripts are unchanged from `5b8fe7e`; the three pilot definitions remain intact. No player-data action or deployment was performed; the Site was observed active at Version 21.

**READY FOR INDEPENDENT VERSION 21H REVIEW ONLY.** The fresh complete regression is green under the documented controlled policy. No remaining intermittent failure was observed in final validation; this is evidence for these runs, not a universal timing guarantee. Version 22, runtime activation and larger imports remain blocked pending independent review and existing capacity/retention/category/semantic gates. No next milestone is begun.

## Version 21H independent release review

**Bounded Version 22 — NOT READY — CORRECTIONS REQUIRED. Large-scale import — NOT READY — ADDITIONAL VALIDATION REQUIRED.** At `3ed68e6`, post-approval legacy catalog drift can assign an active imported feat's ID to a different definition. Projection accepts it. Actual CLI verify and recover both exit 0 with a conflicting legacy spell. The missing check is ownership of the active rule's own ID in today's inventory. Correct this before implementing any adapter. Do not change saved character IDs, silently reconcile variants or re-sign history.

The unchanged original and 21D audits passed 16/16 and 23/23. Access/identity checks passed 35/35. New H gates passed 1 and failed 2, demonstrating one blocker. The retained 464/464 full run tested the same application/harness code. Fresh isolated build and real-store verification passed. A synthetic disappearing JSON reproduced the packaging ENOENT, and persistent temporary JSON entered the reference manifest. Require stable, allowlisted inputs before publication. No deployment, gameplay changes, real import or player-data action. See `ARCANUM_IMPORT_RELEASE_READINESS.md` and `audit/evidence/version-21h.json` for scope, probes and acceptance conditions.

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

## Version 21K · bounded runtime adapter decision

At `7f2190e`, **READY FOR BOUNDED VERSION 22** for local development/testing of three read-only pilot bindings. **NOT READY — ADDITIONAL VALIDATION REQUIRED** for large-scale imports. The real generation contains three preserved legacy NOOP comparisons and zero added or projected rules. The historical receipt supplies no runtime grant. A fresh disposable signed file-bound review retained the exact three comparisons without adding an effect owner. Rejection and rollback invalidated old authority. An adapter must validate current preserved-event authority and exact existing IDs and must withhold the overlay for the real checkpoint alone.

Fresh verification passed 80/80 existing targeted cases and 3/3 review probes. Current store verification and all 37 reference pins passed. The 489/489 regression, 16/16 original audit, 23/23 21D audit, 3/3 H gates, 14/14 packaging cases and two identical builds are retained results from identical application/test inputs. See `ARCANUM_VERSION_22_READINESS.md` for the runtime contract, source/identity boundaries and required implementation tests. Review documents and a disposable audit probe only. No gameplay, character, live import or deployment change.

## Version 22A · read-only feat runtime adapter · 6 December 2026

Re-implementation on baseline 21K (`e42caec`, plus the Cloudflare configuration commit `f2a3d95`). The original 22A–27 work was lost unpushed; no old specification exists. Scope follows the first increment recommended by `ARCANUM_VERSION_22_READINESS.md`: prove the unavailable result for the real store and the positive result for a disposable signed fixture before any UI wiring.

What changed:

- `src/engine/feat-runtime.js`: pure runtime. Validates a sanitized view against an exact allowlist (Improved Initiative +4 initiative, Great Fortitude +2 Fortitude, Iron Will +2 Will, all untyped, each naming its existing engine owner). `lookup('feat', id, {expectedGeneration})` returns an eligible binding or `unavailable` with a code. Disabled by default (`FEAT_RUNTIME_DEFAULT_ENABLED=false`); a malformed view, unknown ID, other category, stale generation or same-name PHB/custom row yields `unavailable`. It never adds a modifier, parses text or evaluates imported code.
- `scripts/rule-import/runtime-bindings.mjs`: offline derivation under the import lock. Replays signed history and global identity ownership, then per allowlisted ID requires a retained schema-3 file-bound NOOP comparison that is not rolled back, a signed approval that is still the latest recorded decision, the exact allowlisted mechanics with a verified null prerequisite, an unchanged unique current owner (definition and full catalog-entry hash versus the reviewed inventory), current source lineage, retained source bytes and publication rights. A PHB page is cited only if its retained page fingerprint still matches the extracted page. Otherwise the ID is held with a reason code.
- `src/rules-data/feat-runtime-bindings.json`: the committed view. Real store: **0 bindings**, all three IDs held as `LEGACY_CHECKPOINT`.
- Import CLI: `bindings` (derive and write) and `verify-bindings`. The build preflight (`scripts/validate-rules-data.mjs`) re-derives the view and fails on a stale or altered file. `io.mjs` now exports `verifyManifestSourcePaths` (no behavior change).
- `tests/feat-runtime.test.js`: 13 cases. Real store unavailable and committed view current; default-disabled; signed fixture binds exactly three owners with SRD and PHB 96/94/97 citations; no source text, notes, signatures or evidence in the view; exact typed IDs only; later rejection revokes; rollback returns to the legacy checkpoint; owner drift holds only the affected ID; source drift, unverifiable bytes and unresolved rights hold; unverifiable cross-check drops only that citation; tampered retained evidence yields no view; ten malformed-view mutations are rejected as a whole; allowlisted owners exist in today's engine and apply exactly once.

Rules status: the three benefits are **SRD-verified, pending sourcebook/errata check by the owner** (`SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK`). The retained PHB page fingerprints for pp. 96/94/97 still match the extracted pages in `public/books/player-s-handbook.json`; this is a fingerprint match, not a fresh reading of the printed book or errata.

Verification (6 Dec 2026, cloud container):

| Check | Result |
| --- | --- |
| Baseline on unchanged `main` (`f2a3d95`), `npm test` | 448 passed; `import-lifecycle` and `import-transactions` hit the 300 s per-file limit. Re-run alone: 24/24 (474 s, without per-file isolation) and 17/17 (859 s, 1200 s per-file limit). Baseline total 489/489, same as 21J. |
| Branch, full regression (`node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js`) | **502 passed / 0 failed / 0 cancelled** (489 + 13 new), 1831 s |
| Production build | Passed; Worker SHA-256 `0f319169…9600`, byte-identical to `main` (the adapter is not yet imported by the frontend) |
| `audit/pilot-runtime-boundary.test.mjs` / `audit/import-release-readiness.test.mjs` | 3/3 and 3/3 |

The per-file limit was raised to 1200 s only because this container is slower than the earlier host; no test assertion or watchdog changed. Making the two import test files faster remains worthwhile. Desktop/mobile browser checks were not needed: no UI changed.

Not done in this increment (contract steps still open): no UI wiring, so the editor, creation wizard, saves and initiative are unchanged and the flag has no consumer yet; citation attachment to the existing explanation rows; selection-time use of the verified null prerequisite; open-editor freshness re-check in the UI; acceptance tests through the real creation/editor paths. Large-scale imports remain NOT READY. No signing with a production key, no real catalog change, no character or deployment change.

## Version 22B · feat facts layer and class-granted bonus feats · 6 December 2026

Second part of the rebuilt 22A scope, chosen by the owner: one place that answers which feats a character has and why, as the base for later prestige-class entry checks (for example the lost Duelist and Wizard/Cleric milestones).

What changed:

- `src/engine/feat-facts.js`: facts from the saved feat list (unchanged, origin `selected`) plus unconditional core-class bonus feats by class level (origin `class-grant`, with grant ID, class, level and PHB pages).
- `src/rules-data/class-feat-grants.json`: 28 grants. Armor Proficiency (Light/Medium/Heavy), Shield Proficiency and Tower Shield Proficiency per class, ranger Track (1) and Endurance (3), monk Improved Unarmed Strike (1), wizard Scribe Scroll (1). Each grant quotes the PHB feat Special line and/or the class description; a grant exists only where feat text and class text agree.
- Conflict PRO-001 (bard medium armor): PHB p. 89 feat text lists bards, the bard class on p. 28 does not. The class rule is applied and the conflict is recorded for DM review.
- `src/rules-data/core-feat-prerequisites.json`: nine new quoted records (Armor Proficiency (Medium), Armor Proficiency (Heavy), Tower Shield Proficiency, Improved Shield Bash, Diehard, Stunning Fist, Deflect Arrows, Improved Grapple, Snatch Arrows), PHB pp. 89, 93, 95, 96, 100, 101.
- `src/rules.js`: `hasFeat` and the structured prerequisite check see class-granted feats. No derived statistic uses any of the granted feat names, so totals are unchanged.
- UI: the Features & feats panel lists class feats ("Class bonus feat · PHB p. N", class and level badge); the feat picker marks them FROM CLASS. Saved characters are not changed.
- Build preflight: every quoted passage must still appear on its cited PHB page and the page fingerprint must match.
- `tests/feat-facts.test.js`: 9 cases, including a bundled-app test of the sheet and picker.

Rules status: grant and prerequisite texts were read from the PHB extracted page text in `public/books/player-s-handbook.json` and agree with the Revised 3.5 SRD. **Official errata check by the owner is pending.** OCR/extraction errors in the PHB text cannot be ruled out without the printed book.

Verification (6 Dec 2026): full regression on top of 22A, 510/511 in one serialized run (1200 s per-file limit, 1924 s). The single failure was the existing assertion that exactly 8 prerequisite records exist; it was updated to 17 and `tests/prerequisites.test.js` re-run alone: 15/15. Production build passed (37 reference files; the Worker changes because the frontend now bundles the grant data). Browser check with Chromium (desktop 1366×900 and iPhone 13 emulation) on a monk 1: the Feats panel shows "Improved Unarmed Strike · Class bonus feat · PHB p. 41 · MONK 1", no page errors.

Not covered: ranger combat style feats (style choice is not stored), cleric War domain feats, Duelist 9 Deflect Arrows (weapon-conditional), weapon proficiencies (per weapon), non-core/supplement classes (for example the existing legacy virtual Weapon Finesse for swashbucklers remains name-based and unverified), prestige-class entry checks, historical feat acquisition order.


## Version 22C · prestige class entry qualification (Duelist) · 6 December 2026

Re-implementation of the lost Duelist entry milestone on top of 22A/22B (`071803e`). No old specification was available; scope chosen by the coordinator on the owner's go-ahead: a general, data-driven entry check with the Duelist as the first record.

What changed:

- `src/engine/prerequisites.js`: new `skill` operation (`{op:'skill', skill, name, minimum}`) that compares skill ranks, not modifiers. Cross-class half ranks count as halves (PHB p. 62: "two 1/2 ranks make 1 rank"). A missing or malformed rank snapshot yields `review`.
- `src/engine/class-entry.js` and `src/rules-data/class-entry-requirements.json`: reviewed entry records keyed by exact class ID and class reference entry, using the shared prerequisite tree. A custom class or a class with a different reference entry gets no automatic result. Base, NPC and custom classes and classes already held need no entry check.
- Timing rule from DMG p. 176 (quoted): requirements are checked before the first step of advancement. The check therefore uses the character before the new level; the new level's BAB, skill ranks, feats and ability increase do not count.
- Duelist record (DMG p. 185, quoted): BAB +6; Perform 3 ranks, Tumble 5 ranks; Dodge, Mobility, Weapon Finesse.
- `src/rules.js`: `classEntryReport(ch, classId)` builds the snapshot (BAB, abilities, ranks, feat facts from 22B). The legacy name-based supplement feats (swashbuckler Weapon Finesse, Wild Talent, Dragontouched) are now one list, `legacyVirtualFeats`; `hasFeat` behaves exactly as before, while entry checks see these feats only as `review`.
- Level-up dialog: for the first level of a prestige class with a record, the requirement tree, DMG citation and limitations are shown. If anything is missing or needs review, Continue stays disabled until "My DM allows this class" is ticked (same pattern as the feat picker). Prestige classes without a record keep the previous non-blocking review notice; the notice no longer appears for later levels of a class already held.
- Build preflight: entry records are schema-checked and every quoted passage must still appear on its fingerprinted DMG page.
- `tests/class-entry.test.js`: 11 cases (data validation and mutations, skill ranks incl. half ranks, qualified rogue 8, each requirement missing on its own, cross-class fighter, timing, unverified same-name and legacy feats, class kinds, no mutation, two bundled-app level-up tests).

Rules status: Duelist requirements are **SRD-verified, pending sourcebook/errata check by the owner** (`SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK`). They agree with the bundled SRD entry and d20srd.org, and the quote matches the DMG extracted page text (fingerprint, not a fresh reading of the printed book). No 3.5 DMG errata were available to check.

Limitations: Perform has no stored category, so any Perform ranks count (a DM may require one category). Only the next level-up is checked; existing duelists and the creation wizard's class plan are not checked (ENTRY-001). DM overrides are not saved on the character, same as the feat picker. Found while verifying: seven SRD prestige classes, including the duelist, have wrong skill points per level in `src/srd-classes.json` (DATA-003); not changed here.

Verification (6 Dec 2026, cloud container): full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` on the 22C code commit: **522 passed / 0 failed / 0 cancelled** (511 from 22B + 11 new), 1974 s, exit 0. A fresh baseline on unchanged `main` was not re-run; the 22B result on the same base is used. Production build passed (`npm run build`, including the new entry-record preflight). Browser check with Chromium (desktop 1366×900 and iPhone 13 emulation) on a rogue 8 missing Weapon Finesse: the entry report renders with the DMG p. 185 citation, Continue is disabled until the DM override is ticked, no page errors.

## Version 22D · SRD prestige class skill points (DATA-003) · 17 December 2026

Small data fix on top of 22C (`9aba218`), requested by the owner after 22C reported the issue.

What changed:

- `src/srd-classes.json`: skill points per level corrected for seven DMG/SRD prestige classes: arcane archer, arcane trickster, assassin, duelist, horizon walker, loremaster 2 → 4; shadowdancer 2 → 6. The other eight DMG prestige classes (archmage, blackguard, dragon disciple, dwarven defender, eldritch knight, hierophant, mystic theurge, thaumaturgist) and all base/NPC classes already matched and are unchanged.
- `scripts/build-compendium.py`: root cause. The class parser only recognized "Skill Points at Each Additional Level" (base-class wording) and defaulted to 2 for the prestige-class wording "Skill Points at Each Level". It now accepts both, so a regeneration reproduces the corrected values (the script was not re-run; SRC-005).
- `tests/prestige-skill-points.test.js`: 6 tests. Hard-coded DMG values for all 15 prestige classes (catalog and runtime `getClass`); every SRD class compared against the bundled SRD text; every prestige value found on its extracted DMG page; earned points per prestige level (elf, human, Int penalty, minimum 1); a saved fighter 6 / duelist 1 keeps its ranks after export/import, gains 2 unspent points at the duelist level and is not blocked at the next level-up; a DM skill-history confirmation recorded under the old budget is kept and reported as stale. Five of the six tests fail on the old data; the DMG text test checks the source evidence only.

Sources: Revised 3.5 SRD class entries (bundled `public/compendium.json`) and the extracted DMG page text, pp. 176-196. Both agree for all 15 classes. This is a check of the extracted text, not a fresh reading of the printed book; no 3.5 DMG errata were available.

Effect on saved characters: no migration and no stored data changed. Earned skill points are computed from class data, so characters with levels in the seven classes now show 2 (shadowdancer 4) more earned points per such level; those points appear as unspent and can be allocated through the existing skill editor. The skill-history review lists them as unspent, as for any other level with unallocated points, so a previously fully verified history shows as partially verified until they are spent. A DM skill-history confirmation is tied to the recorded budgets; for affected characters it is kept on the character but reported as stale and has to be confirmed again by the DM.

Limitations: `src/book-classes.json` still lists loremaster with 2 (shadowed at runtime by the SRD entry, DATA-002). Supplement prestige classes were not reviewed here.

Verification (17 Dec 2026, cloud container): `npm test` (`--test-timeout=300000`) on the 22D commit: 487 passed / 0 failed / 2 cancelled; the two cancelled files were `import-lifecycle` and `import-transactions`, which hit the 300 s timeout. Re-run in isolation with `--test-timeout=1200000`: 41 passed / 0 failed (1376 s). Total **528 passed / 0 failed** (522 from 22C + 6 new). Production build passed (`npm run build`). No browser check: the change is a data value shown as earned/unspent skill points, covered by engine tests.

## Version 22E · cleric domain class skills · 23 December 2026

Re-implementation of the lost cleric-domain class-skill milestone on top of 22D and PR 6 (`db2f329`). No old specification was available; scope set by the owner's go-ahead in the project chat: rebuild the class skills that chosen domains add to a cleric, starting with the Player's Handbook.

Starting state on `main`: no domain data and no domain field on the character. Domains could only be kept as free-text "book options" (`bookFeatures`), which have no mechanical effect. That stays unchanged; nothing is inferred from them.

What changed:

- `src/rules-data/cleric-domains.json`: all 22 PHB domains (pp. 185-189). Each record quotes its complete granted-power section (the build checks that the page continues with that domain's spell list right after the quote). Five domains add class skills: Animal and Plant Knowledge (nature), Knowledge all ten PHB Knowledge skills, Travel Survival, Trickery Bluff, Disguise and Hide. Chaos, Evil, Good and Law carry their alignment restriction. Also quoted: the cleric "Domains and Class Skills" rule (p. 31) and the selection rules (p. 32: two domains, chosen with deity and alignment; alignment domains need the matching alignment, also without a deity).
- `src/engine/cleric-domains.js`: schema validation (a grant must agree with whether its quote mentions class skills), grant lookup, choice checks (missing or extra domains, duplicates, unknown IDs, alignment mismatch, domains without cleric levels) and import validation.
- Character data: optional `clericDomains` array of domain IDs. Characters without it are not changed or migrated and get no domain class skills. Unknown IDs (for example a future supplement domain) are kept on import but grant nothing until a reviewed record exists.
- `src/rules.js`: `classSkillReport`/`classSkillFor(ch, classId, skillId)` add domain grants to the cleric class only, and only for the PHB cleric (same class ID and reference entry; a custom class named `cleric` gets nothing). Purchase cost, multiclass maximum, the per-level purchase validator and automatic distribution use it. Timing follows from PHB p. 32: domains are chosen at the first cleric level, so every cleric level has them, no other class level does. A fighter 1 / cleric 1 with Trickery pays 2 points per Bluff rank at the fighter level and 1 at the cleric level; Bluff counts as a class skill for the maximum from character level 2 on.
- Skill history: the DM confirmation basis includes the recorded domains (only when present, so existing confirmations of characters without domains stay valid). Changing domains marks a confirmation as stale. Half ranks bought cross-class before a domain was recorded are reported as a purchase-cost issue, not rewritten.
- UI: "Cleric domains" picker in Edit character and in the creation wizard (step Race & classes) for characters with cleric levels, listing the class skills each domain adds. The skill list and allocator mark domain class skills ("Class skill (Trickery domain)"; tooltip "Cleric · Trickery domain"). Feature warnings list missing or invalid domain choices.
- Build preflight: domain records are schema-checked; 26 quoted passages must still appear on their fingerprinted PHB pages.
- `tests/cleric-domains.test.js`: 11 cases (data and mutations, quotes and SRD agreement, single class, Knowledge/psionics, Animal+Plant overlap, multiclass cost and maximum, PHB-only grant and choice warnings, import and unchanged saved characters, history basis and stale confirmation, distribution, bundled-app Edit character test).

Rules status: **SRD-verified, pending sourcebook/errata check by the owner** (`SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK`). The PHB extracted page text (pp. 31, 32, 185-189) and the bundled Revised 3.5 SRD cleric entry agree. Not a fresh reading of the printed book. The official PHB errata file was not available in this session; a web search found no domain class-skill correction, which is not proof.

Limitations: supplement domains (Complete Divine, Spell Compendium and others) are not recorded yet. The deity's domain list (Table 3-7) is not checked because no deity is stored. Domains from prestige classes or feats, domain changes after 1st cleric level and ex-cleric status are not modeled. Knowledge (psionics) is not credited by the Knowledge domain; the owner decided on 23 Dec 2026 that psionics stays out of scope (DOM-001). Other granted powers, domain spells and domain spell slots stay manual.

Verification (23 Dec 2026, cloud container): new test file 11/11; affected suites (skills, skill advancement, skill history incl. UI, rules, creation, prestige skill points, class entry, feat facts, build packaging) 149/149. Production build passed. Browser check with Chromium (desktop 1366×900 and iPhone 13 emulation) on a human fighter 1 / cleric 1: domain picker renders, after saving Trickery/Travel the cleric-level allocator shows "Bluff · Class skill (Trickery domain) · Max 5", no page errors. Full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` on the 22E code: **539 passed / 0 failed / 0 cancelled** (528 from 22D + 11 new), exit 0. A fresh baseline on unchanged `main` was not completed; the 22D result plus PR 6 (build and import scripts only) is used as the baseline.

## Version 22F · sourcebook and errata check of 22A-22E · 24 December 2026

Check requested by the owner (plan approved in the project chat on 23 Dec 2026): compare the rules rebuilt in 22A-22E with the owner's own PDFs and the official errata. Until now they had only been checked against extracted book text and the SRD. The owner's rulebook folder was read only; no file there was changed, and no book content was sent to an outside service.

Sources used:

- Owner's PDFs, read on the owner's computer and copied into the session container for reading: Player's Handbook (SHA-256 `37babc16…3861`) and Dungeon Master's Guide (`c9eb62e8…3eab`). Both are byte-identical to the files the existing records cite (`pdfSha256`), so the page numbers in the records are the PDF pages. Every quote was compared with a fresh text extraction (`pdftotext`) of these PDFs; key pages were also read as page images: PHB pp. 31, 89, 93, 94, 96, 187 and DMG p. 185.
- Official errata: `PHBErrata02172006.pdf` (Player's Handbook v.3.5 Errata, 02/17/2006) and `DMG_Errata032004.pdf` (Dungeon Master's Guide v.3.5 Errata, 3/10/04). Taken from the archived copies of `wizards.com/dnd/files/PHBErrata02062006.zip` and `DMG_Errata032004.zip` (web.archive.org, opened in the built-in browser on the owner's computer with the owner's approval). SHA-256 of the PDF members: `ec2e9cd6…1c82` and `76debbfd…d33c`, identical to the identities already recorded in `src/rules-data/sourcebook-registry.json` (`phb-2006-errata`) and `ability-effects.json`. Both files were read in full.

Results:

| Rules | Owner's PDF | Official errata | Change |
| --- | --- | --- | --- |
| 22A Improved Initiative +4, Great Fortitude +2, Iron Will +2 (PHB pp. 96, 94, 97) | agrees | no entry | none; the runtime adapter keeps its verification constant (it is part of the signed derivation and the real store has 0 bindings), see below |
| 22B 28 class feat grants (PHB pp. 25-57, 89-101) | all 57 quotes found on their pages | no entry; the only proficiency entry (rogue sap, p. 50) is weapon proficiency, which the grants exclude | records marked `SOURCE_VERIFIED` / errata `CHECKED` |
| 22B nine prerequisite records (PHB pp. 89-101) | prerequisite lines agree | no entry | pending-errata limitation removed |
| PRO-001 bard medium armor | both conflicting passages present (pp. 28, 89) | not corrected | stays open for the DM; note updated |
| 22C Duelist entry and timing (DMG pp. 176, 185) | agrees | no entry (DMG Arrow Deflection, p. 218, is a shield property) | record `VERIFIED` / `CHECKED` |
| 22D skill points of the 15 DMG prestige classes (pp. 176-196) | all 15 agree | no entry | none |
| 22E PHB domains and class-skill rule (pp. 31, 32, 185-189) | all 26 quotes found | no entry | data `VERIFIED` / `CHECKED` |

The Rules Compendium (owner's PDF) was searched as well; it has no rules on armor proficiency feats, prestige class entry, class skills or domains that would change these results.

Found while checking 22D, fixed here (DATA-004): the supplement class import (`src/book-classes.json`) had taken the hit die or skill points of a neighbouring class for ten prestige classes. A scan of all 275 supplement classes against the stored book text flagged candidates; each correction below was then confirmed on the page image of the owner's PDF:

| Class (book, PDF page) | Hit die | Skill points |
| --- | --- | --- |
| Beloved of Valarian (BoED 53-54) | d4 → d10 | 4 → 2 |
| Exalted Arcanist (BoED 61) | d4 (unchanged) | 2 → 4 |
| Consecrated Harrier (Complete Divine 28) | d6 → d10 | 2 → 4 |
| Divine Crusader (CD 33) | d6 → d8 | 2 (unchanged) |
| Hospitaler (CD 48) | d10 → d8 | 2 (unchanged) |
| Radiant Servant of Pelor (CD 52) | d10 → d6 | 2 (unchanged) |
| Shining Blade of Heironeous (CD 63-64) | d8 → d10 | 6 → 2 |
| Temple Raider of Olidammara (CD 67-68) | d8 → d6 | 2 → 4 |
| Exorcist of the Silver Flame (ECS p. 77, PDF 80) | d8 (unchanged) | 6 → 2 |
| Warforged Juggernaut (ECS p. 83, PDF 86) | d8 → d12 | unchanged |
| Loremaster duplicate (DMG 191) | unchanged | 2 → 4 (SRD entry already wins at runtime) |

The BAB and save tables of these classes were compared with the PDF tables and already agree. `public/book-options.json` (compendium metadata) now shows the same values. Supplement classes are not on the errata list above; no errata for Book of Exalted Deeds, Complete Divine or Eberron Campaign Setting were checked.

Effect on saved characters: no migration and no stored data changed. Skill points earned at levels of these classes are computed from class data, so they change (up for Exalted Arcanist, Consecrated Harrier, Temple Raider; down for Beloved of Valarian, Shining Blade, Exorcist). Where points go down, the existing "skill points over budget" warning appears for that level; ranks are not removed. Stored hit die rolls are kept as they are, so current maximum HP does not change. A stored roll above a smaller new die (Hospitaler, Radiant Servant, Temple Raider) is not flagged by the app yet; the hit die input only clamps new edits.

Not fixed, recorded as DATA-005: 86 supplement classes in `src/book-classes.json` have neither `classSkills` nor `classSkillsText`, so every skill is cross-class at their levels. All ten classes corrected above are among them. This needs a reviewed class-skill transcription per class and is a separate milestone.

Also unchanged: `FEAT_RUNTIME_VERIFICATION` in `src/engine/feat-runtime.js` still reads `SRD_VERIFIED_PENDING_SOURCEBOOK_ERRATA_CHECK`. It is embedded in the signed runtime view derivation; changing it belongs with the next feat-runtime step, not with a data check. The check itself is recorded here.

What changed:

- `src/rules-data/class-feat-grants.json`, `core-feat-prerequisites.json`, `class-entry-requirements.json`, `cleric-domains.json`: verification fields and notes as above, each naming the errata file.
- `src/book-classes.json`, `public/book-options.json`: DATA-004 values.
- Tests: `tests/book-class-hit-dice-skill-points.test.js` (5 cases: catalog values, runtime values, page-text evidence per correction, compendium metadata, saved character keeps rolls and gets the corrected budget); status assertions in `class-entry`, `cleric-domains` and `feat-facts` tests updated.

- `scripts/build/reference-inputs.json`: size and SHA-256 of `book-options.json` updated (reviewed reference change, as the build packaging rules require).

Verification (24 Dec 2026, cloud container): affected suites (sourcebooks, prestige skill points, prerequisites, feat facts, class entry, cleric domains, feat runtime, new test file) 87/87. Full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js`: **544 passed / 0 failed / 0 cancelled** (539 from 22E + 5 new), exit 0. The first `npm run build` stopped at the pinned reference check for the changed `book-options.json`; after updating that allowlist row the build passed (37 reference files, 4 embedded resources) and `tests/build-packaging.test.js` passed again (14/14). No browser check: the change is data shown as hit die and skill points, covered by engine tests.

Deployment note: `book-options.json` is a reference file served from R2. After merging, a deploy also needs the reference upload step (`python scripts/import-rulebooks.py`, see `ARCANUM_DEPLOYMENT_CLOUDFLARE.md`), otherwise the compendium keeps showing the old hit die and skill points for these classes. Character calculations use the bundled `src/book-classes.json` and are correct after the Worker deploy alone.

## Version 22G · supplement class skill lists (DATA-005), part 1: Book of Exalted Deeds · 24 December 2026

Follows 22F, which found that 86 supplement classes in `src/book-classes.json` have no class skill list, so `classSkill` treated every skill as cross-class at their levels (double cost, half maximum). Scope set by the coordinator on the owner's instruction to keep working overnight: fill the lists book by book from the owner's PDFs, one pull request per book, psionic classes excluded.

What changed:

- `src/rules-data/class-skills/book-of-exalted-deeds.json`: 21 records, one per Book of Exalted Deeds class (pp. 50-82). Each quotes the class's Class Skills paragraph from the extracted page text (fingerprinted) and lists Arcanum skill IDs. Every quote was also compared with a fresh text extraction of the owner's PDF (SHA-256 `206dde56…0d60`, the file registered in `book-pdfs.json`); pp. 54, 61 and 70 were read as page images.
- Mapping rules recorded in the file: "Knowledge (all skills taken individually)" is the ten PHB Knowledge skills, Knowledge (psionics) is not credited (DOM-001). Craft, Perform and Profession are single skills in Arcanum, so a listed category makes the whole skill a class skill (noted per record). Speak Language is not a skill in Arcanum. Printed key abilities that differ from the PHB (anointed knight "Heal (Dex)", apostle of peace "Handle Animal (Wis)") are noted; Arcanum keeps the PHB ability.
- The sentinel of Bharrai paragraph is printed in D&D 3.0 form: Alchemy, Read/Write Language and "exclusive skill". Alchemy and Read/Write Language are recorded as unrepresented and not converted to Craft (alchemy); "exclusive" is ignored (no 3.5 rule). DM review.
- `src/engine/book-class-skills.js`: schema validation and lookup. A record applies only to the catalog class with the same class ID, book and reference entry, and only while that entry has no list of its own; custom classes with the same ID get nothing. `classSkill` in `src/rules.js` uses it before the text fallback, so cost, multiclass maximum, the purchase validator, automatic distribution and the sheet marker all follow.
- Build preflight (`scripts/validate-rules-data.mjs`): schema plus every quote on its fingerprinted page.
- `tests/book-class-skills.test.js`: 7 cases (coverage of exactly the classes without a list, hand-written lists for six classes, quotes on pages, invalid records, runtime cost and maximum, custom/own-list isolation, saved characters).

Effect on saved characters: no migration. Skills listed for these classes now cost 1 point per rank at their levels. Ranks already bought cross-class (half ranks) are kept and reported as a purchase-cost issue in the skill history; a DM confirmation of an affected character goes stale because the recorded budgets change.

Not done: Complete Divine, Complete Adventurer, Eberron Campaign Setting, Complete Arcane and Savage Species classes (follow-up pull requests); errata for the Book of Exalted Deeds were not checked.

Verification (24 Dec 2026, cloud container): new test file 7/7; affected suites (skills incl. UI, skill advancement and history incl. UI, skill tasks, rules, rules audit, creation, class entry, cleric domains, prestige skill points, sourcebooks) 198/198; `node scripts/validate-rules-data.mjs` passes. Full regression and build: see the 22G result line at the end of the last part.


## Version 22G · supplement class skill lists (DATA-005), part 2: Complete Divine · 24 December 2026

What changed:

- `src/rules-data/class-skills/complete-divine.json`: 20 records, one per Complete Divine class without a catalog list (pp. 22-75; the three classes with a list are untouched). Each quotes the Class Skills paragraph from the extracted page text (fingerprinted) and was compared with a fresh text extraction of the owner's PDF (SHA-256 `b458841c…8634`, the file registered in `sourcebook-registry.json`); pp. 61 and 62 were read as page images. Five paragraphs were located by hand because the extracted text splits ligatures ("fl ame", "fi st"), uses the short name ("temple raider") or the phrasing "The class skills of a stormlord".
- Seeker of the Misty Isle: the paragraph starts on p. 61 and continues on p. 62 after Table 2-19. Records can now carry a `continuation` (next page, its own fingerprint and quote); the validator, the build preflight and the tests check both parts.
- Geomancer lists Scry (Int), a D&D 3.0 skill that 3.5 removed: recorded as unrepresented, not converted, DM review. Evangelist and seeker list Speak Language (not a skill in Arcanum). Evangelist and void disciple list "Knowledge (all skills, taken individually)": the ten PHB Knowledge skills, without Knowledge (psionics).
- `src/engine/book-class-skills.js`: imports the new book, accepts both paragraph phrasings, validates `continuation`, exports `recordSources`.
- `tests/book-class-skills-complete-divine.test.js`: 5 cases (coverage, hand-written lists for 13 classes, both quote parts on their pages, invalid continuations, runtime cost and maximum for cleric 5 / sacred fist 1).

Not done: errata for Complete Divine were not checked.

Verification (24 Dec 2026, cloud container): new test file 5/5; part 1 test file 7/7; affected suites (both class-skill test files, skills, rules, class entry, cleric domains, creation, sourcebooks) 119/119; `node scripts/validate-rules-data.mjs` passes (41 lists from 2 books).

## Version 22G · supplement class skill lists (DATA-005), part 3: Complete Adventurer · 24 December 2026

What changed:

- `src/rules-data/class-skills/complete-adventurer.json`: 25 records for the 26 Complete Adventurer classes without a catalog list (pp. 23-93). Same method as parts 1 and 2: quotes from the fingerprinted page text, compared with a fresh text extraction of the owner's PDF (SHA-256 `157a5bdb…`, the file registered in `sourcebook-registry.json`); PDF pages 45 and 79 were read as page images. Seven paragraphs were located by hand (ligature "infi ltrator", hyphenated "abil- ity", "The class skills of the master of many forms", the exemplar sentence).
- Shadowmind is a psionic prestige class (Autohypnosis, Knowledge (psionics), Psicraft): no record, listed under the new optional `excludedClasses` with its reason (DOM-001). It stays without class skills.
- Exemplar: "All skills are class skills for an exemplar." The record lists every Arcanum skill except the three psionic ones; a skill added later is not added automatically (a test compares the list with `SKILLS`).
- Fochlucan lyrist, ollam and spymaster list Speak Language (not credited). Fochlucan lyrist and ollam list "Knowledge (all skills, taken individually)" (ten PHB Knowledge skills).
- `src/engine/book-class-skills.js`: imports the book; validates `excludedClasses`; the paragraph check accepts the exemplar form and line-break hyphens; Psicraft and Use Psionic Device are now rejected like Knowledge (psionics).
- `tests/book-class-skills-complete-adventurer.test.js`: 5 cases (coverage with the shadowmind exclusion, hand-written lists for 11 classes, exemplar, quotes on pages, rejected records, runtime cost and maximum for fighter 5 / streetfighter 1).

Not done: errata for Complete Adventurer were not checked.

Verification (24 Dec 2026, cloud container): affected suites (the three class-skill test files, skills, rules, class entry, cleric domains, creation, sourcebooks) 124/124; `node scripts/validate-rules-data.mjs` passes (66 lists from 3 books).

## Version 22G · supplement class skill lists (DATA-005), part 4: Eberron Campaign Setting and Complete Arcane · 24 December 2026

What changed:

- `src/rules-data/class-skills/eberron-campaign-setting.json`: 7 records for the 8 Eberron classes without a catalog list (PDF pp. 77-88, printed pp. 74-85; PDF page = printed page + 3). PDF SHA-256 `1d1d1c83…`, the file registered in `sourcebook-registry.json`. PDF pages 83 and 87 were read as page images. Dragonmark heir and extreme explorer list Speak Language (not credited).
- Heir of Siberys: "Any skill that is a class skill for one of an heir of Siberys's other classes is a class skill for his heir of Siberys class as well." That depends on the character, so it has no record; it is listed under `excludedClasses` and stays cross-class for every skill until the engine supports the rule (new open item in DATA-005).
- `src/rules-data/class-skills/complete-arcane.json`: acolyte of the skin (p. 19) and enlightened fist (p. 35), PDF SHA-256 `a8c81b35…`, registered.
- `src/engine/book-class-skills.js`: imports both books.
- `tests/book-class-skills-eberron-arcane.test.js`: 5 cases (both books: coverage with the exclusion, hand-written list for every record, quotes on pages; Eberron printed pages and Speak Language; heir of Siberys untouched; runtime cost and maximum for fighter 5 / warforged juggernaut 1).

Not done: errata for these books were not checked; heir of Siberys needs engine support.

Verification (24 Dec 2026, cloud container): affected suites (the four class-skill test files, skills, rules, class entry, cleric domains, creation, sourcebooks) 129/129; `node scripts/validate-rules-data.mjs` passes (75 lists from 5 books).

## Version 22J part 1 · prestige class spellcasting requirements · 24 December 2026

Re-implementation of the lost "Wizard/Cleric entry checks" milestone on top of 22E (`43720ca`). No old specification was available. The owner confirmed on 23 Dec 2026 (decision card in the project thread) that the milestone meant prestige class entry checks with spellcasting requirements such as "able to cast 2nd-level arcane spells", like the Duelist check of 22C, not base-class choices.

Changes:

- `src/rules-data/spellcasting-traditions.json` and `src/engine/spellcasting.js`: reviewed arcane/divine tradition for nine classes, each quoted: bard, sorcerer, wizard (PHB glossary p. 305), cleric, druid, paladin, ranger (PHB glossary p. 307), assassin (DMG p. 181), blackguard (DMG p. 182). The "able to cast" rule quotes PHB p. 23 (a table entry of 0 counts only with a bonus spell), PHB p. 31 (domain spell), PHB p. 56 (ability minimum 10 + spell level), PHB p. 57 (specialist slot) and Complete Arcane p. 72 (spell-like abilities and invocations never meet a spell level requirement; warlocks cannot qualify, CA p. 18). Classes are matched by exact class ID and reference entry, like entry records.
- `src/engine/prerequisites.js`: new operations `spellcasting` (tradition, minimum spell level), `martialWeapons` and `race` (listed IDs of the core race list; names in `reviewNames` lead to review), and two optional feat fields: `choiceLabel` (display text) and `reviewChoices` (choices that lead to review instead of a silent fail).
- `src/rules.js`: `spellcastingFacts(ch)` gives, per spellcasting class (including levels added by prestige class spellcasting advancement), the highest spell level it can cast now, read from the same `spellSlots` table the Spells tab uses (base, bonus, domain and specialist slots; ability minimum). `classEntryReport` adds spellcasting, martial weapon proficiency and race facts.
- `src/rules-data/martial-weapon-proficiency.json` and `src/engine/weapon-proficiency.js`: classes that grant all martial weapons (PHB barbarian, fighter, paladin, ranger; DMG arcane archer, blackguard, duelist, dwarven defender) and reviewed PHB classes that do not (bard, cleric, druid, monk, rogue, sorcerer, wizard), each with its quoted "Weapon and Armor Proficiency" line, plus PHB p. 97 (Martial Weapon Proficiency covers one weapon per feat). Other classes or a Martial Weapon Proficiency feat lead to review.
- `src/rules-data/class-entry-requirements.json`: three new records. Mystic Theurge (DMG p. 192: Knowledge (arcana) 6, Knowledge (religion) 6, 2nd-level divine and arcane spells), Eldritch Knight (DMG p. 188: all martial weapons, 3rd-level arcane spells), Arcane Archer (DMG p. 176: elf or half-elf, BAB +6, Point Blank Shot, Precise Shot, Weapon Focus (longbow or shortbow), 1st-level arcane spells).
- UI: no new screens. The existing level-up entry report shows the new requirements with their reasons (for example "Highest arcane spell level you can cast: 2 (Wizard)"); feat choices now show weapon names instead of equipment IDs.
- Build preflight: tradition and proficiency records are schema-checked and every quote must still appear on its fingerprinted page.
- `tests/spellcasting-entry.test.js`: 16 cases (data, quotes and SRD agreement; operation validation; reviewed-only credit; bonus, domain and specialist slots and ability minimum; bard 4 with Cha 14 vs 12; paladin 3/4; mystic theurge met and each gap; prestige spellcasting advancement; favored soul review, warlock, custom look-alikes; no mutation; martial proficiency facts; eldritch knight and arcane archer met and each gap incl. composite bows, mongrelfolk, unknown race; bundled-app level-up test with the DM checkbox).

Rules status: the three entry records and the martial weapon proficiency data are **VERIFIED, errata CHECKED**. The book check thread (24 Dec 2026) compared every quote with the stored page text and a fresh text extraction of the owner's PDFs, read DMG pp. 188 and 192 as page images, and searched the PHB errata (2006-02-17) and DMG errata (2004-03): no entry affects these requirements (the PHB p. 50 rogue sap entry is already in the quote). The spellcasting tradition file is sourcebook-verified, errata pending, because Complete Arcane errata (p. 72 quote) were not available; its PHB p. 31 (domain spell) and p. 57 (specialist slot) quotes were added after the check and match the stored page text. The bundled Revised 3.5 SRD agrees; d20srd.org was not reachable from this session.

Limitations: supplement spellcasting classes (favored soul, beguiler, warmage, duskblade, wu jen, spirit shaman and others) have no reviewed tradition and lead to DM review. A requirement met only through a temporary ability increase is not flagged (the sheet's spell slots count temporary effects). Weapon Focus with a composite bow is a DM decision (ENTRY-002). Other DMG prestige classes with spellcasting requirements need operations that do not exist yet: archmage and loremaster (spells known by school or divination spells, metamagic/item creation feat counts), hierophant (any metamagic feat), arcane trickster and thaumaturgist (specific spells, alignment, sneak attack), dragon disciple and Red Wizard (spontaneous casting, languages, region, Tattoo Focus); they keep the review notice (ENTRY-003). ENTRY-001 (only the next level-up is checked; creation wizard not checked) still applies.

Verification (24 Dec 2026, cloud container): new test file 16/16; affected suites (class entry, feat facts, prerequisites, rules, creation, new file) 81/81. Production build passed (`npm run build`, including the new preflight checks). Browser check with Chromium (desktop 1366×900 and iPhone 13 emulation): a fighter 1 / wizard 4 choosing eldritch knight sees "Highest arcane spell level you can cast: 2 (Wizard)" with Continue blocked; an elf fighter 6 / wizard 1 with Weapon Focus (composite longbow) choosing arcane archer sees "review needed" and "Selected: Longbow, composite"; no page errors. Full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` on the 22J part 1 code: **555 passed / 0 failed / 0 cancelled** (539 from 22E + 16 new), 2045 s, exit 0.

## Version 22J part 2 · DMG prestige class entry checks with alignment and special requirements · 24 December 2026

Follow-up to part 1 on the same branch, after the owner asked on 24 Dec 2026 to continue as far as possible without them. Same data-driven entry check; four more DMG prestige classes.

Changes:

- `src/engine/prerequisites.js`: new operations `alignment` (the record lists the allowed alignments explicitly, for example "Any evil" = lawful evil, neutral evil, chaotic evil; nothing is parsed) and `special` (a requirement that depends on events in play; always "review", so the DM checkbox is needed).
- `src/rules.js`: the entry snapshot includes the character's alignment.
- `src/rules-data/class-entry-requirements.json`: Horizon Walker (DMG p. 189: Knowledge (geography) 8, Endurance), Dwarven Defender (p. 186: dwarf, any lawful, BAB +7, Dodge, Endurance, Toughness), Assassin (p. 180: any evil, Disguise 4, Hide 8, Move Silently 8, special: a kill to join), Blackguard (p. 181: any evil, BAB +6, Hide 5, Knowledge (religion) 2, Cleave, Improved Sunder, Power Attack, special: peaceful contact with an evil outsider).
- Behaviour change: choosing assassin or blackguard at level-up previously showed the non-blocking "no verified automatic entry check" notice. It now shows the full check, and Continue needs the DM checkbox because the special requirement can never be confirmed from the sheet.
- `tests/class-entry.test.js`: the "unrecorded prestige class" examples now use the shadowdancer instead of the assassin.
- `tests/prestige-entry-dmg.test.js`: 6 cases (data and SRD agreement, alignment/special operations, each class met and its gaps incl. ranger Endurance grant, dream dwarf review, cross-class half ranks, bundled-app assassin level-up with the DM checkbox).

Rules status: **VERIFIED, errata CHECKED** by the same book check (fresh extraction of the owner's DMG PDF, DMG errata 2004-03 without an entry for these classes); the bundled SRD agrees.

Limitations: only the core dwarf race is credited (dream dwarf and other "dwarf" races go to review). ENTRY-001 still applies. Remaining DMG prestige classes without a check: arcane trickster, archmage, dragon disciple, hierophant, loremaster, shadowdancer, thaumaturgist (ENTRY-003).

Verification (24 Dec 2026, cloud container): new test file 6/6; affected suites (class entry, feat facts, prerequisites, rules, creation, both 22J test files) 87/87. Production build passed. Browser check with Chromium (desktop 1366×900 and iPhone 13 emulation): a neutral evil rogue 5 with the listed ranks choosing assassin sees every checkable requirement met and the special requirement as review; Continue stays blocked until the DM checkbox is ticked; no page errors. Full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` on the 22J part 2 code: **561 passed / 0 failed / 0 cancelled** (555 from part 1 + 6 new), exit 0.

## Encumbrance by weight · 24 December 2026 (version label assigned at merge)

Requested as "close the largest gap to D&D Beyond that can be done without an owner decision". The comparison and ranking are in `ARCANUM_DDB_GAP_ANALYSIS.md`; the largest gap (shared characters and a DM party view) needs an owner decision on storage and access and was not started. Encumbrance (FULL-001) was the most table-relevant fully specified rule. Built on `main` at `43720ca` (22E). Named without a version letter because two open pull requests already use 22F.

Starting state: the sheet summed `weight × quantity` of every inventory item and showed it. Carrying capacity, load, coin weight and their effects were not modelled. Armor speed reduction used `floor(2/3 × speed)` to 5 ft., which is wrong for base speeds of 40, 50, 70, 80 and 100 ft.

What changed:

- `src/rules-data/encumbrance.json`: Table 9–1 (Strength 1–29), Tremendous Strength, biped and quadruped size multipliers, Table 9–2 load figures, overload (lift up to twice the maximum load, 5 ft. per round, Dex bonus lost), the Rules Compendium reduced-speed table (20→15 … 100→70), normal and Run-feat running multipliers, coin weight (50 per pound), speed-exempt races (dwarf PHB p. 122, dream dwarf Races of Stone p. 89) and the armor-restricted features. 25 quoted passages, each pinned to its extracted page fingerprint. Three interpretations recorded (ENC-001 to ENC-003).
- `src/engine/encumbrance.js`: pure functions `carryingCapacity`, `loadCategory`, `reducedSpeed`, `effectiveArmorCategory`, `runMultiplier`, `evaluateEncumbrance`, schema validation and quote listing.
- `src/rules.js` `derive`: load from effective Strength (temporary effects, damage and conditions included), race size, carried items and, if marked, coins. The worse of armor and load applies per category (PHB p. 161): maximum Dex bonus to AC, check penalty, speed, running. "A medium or heavy load counts as medium or heavy armor" drives barbarian fast movement (lost only with a heavy load), monk AC bonus and fast movement (lost with a medium load), scout fast movement and swashbuckler grace (lost with a medium load), and Tumble (unavailable when armor or load reduces speed). Overloaded: positive Dex and dodge bonuses lost, speed 5 ft., cannot run, DM review notice. New `d.encumbrance` carries the full explanation; `d.weight` is now the carried weight.
- Speed reduction uses the source table for armor and load alike. **Behavior change:** a human barbarian in medium armor now moves 30 ft. (PHB p. 25 example), previously 25 ft.; base speeds 50/70/80/100 ft. become 35/50/55/70 ft. (previously 30/45/50/65). Base speeds outside the table use two thirds rounded up to 5 ft., which reproduces every listed value, and show a DM review notice.
- `src/engine/skills.js`: a load check penalty row in the skill trace. Only the worse of the combined armor and shield penalty and the load penalty applies; the other rows stay visible as "do not stack (PHB 161)". Swim doubles the load penalty (ENC-002). Skills without armor check penalty are unaffected; armor nonproficiency is unchanged.
- `src/engine/armor-class.js`: the Dex row explains a load-imposed cap or an overload.
- Character data (all optional, no migration): `encumbrance.mode` (`apply` default, or `track`: show the load but do not apply it, a table house rule), `encumbrance.countCoins` (coins count only when marked, ENC-003), per item `carried: false` (stored elsewhere; equipped items always count and equipping a stored item marks it carried). Import validation accepts these fields and rejects malformed ones.
- UI: "Carrying capacity" panel on the Inventory tab (carried weight, light/medium/heavy thresholds, lift/drag limits, Dex cap, check penalty with both figures, speed with reason, run, review notices, settings); store/carry button per inventory row and a checkbox in the item editor; the speed box shows the applied load; the print sheet lists load and thresholds. The old "More tracking details" text that claimed encumbrance was handled was corrected.
- Build preflight: schema, all 25 quotes on their fingerprinted pages and every Table 9–1 row on both PHB p. 162 and Rules Compendium p. 47.
- Tests: `tests/encumbrance.test.js` (18 cases: the PHB worked examples Tordek, Mialee, Lidda, donkey and cloud giant; boundaries; reduced speed table; worse-of logic; barbarian, monk, swashbuckler, Tumble, dwarf; stored items; track mode; overload; Run feat and fatigue; unchanged lightly loaded characters; import; quotes and table rows) and `tests/encumbrance-ui.test.js` (bundled app: medium load slows speed, storing an item, counting coins, track mode, persistence).

Rules status: verified against the extracted PHB pages 25, 40, 41, 84, 99, 112, 122, 161, 162, Rules Compendium p. 47, Races of Stone p. 89, Complete Adventurer p. 13 and Complete Warrior p. 12, with the carrying capacity table cross-checked row by row between PHB and Rules Compendium. Not a fresh reading of the printed books. The official PHB errata file was not available; a web search found no carrying capacity correction, which is not proof.

Effect on saved characters: no stored data changes. Characters within a light load keep every statistic, except the speed correction above. Characters whose carried items exceed a light load now get the load's effects; the inventory panel and the speed box show why. A group that does not use encumbrance can set "Track only" per character.

Limitations: item weights are the catalog's Medium weights; armor and weapons sized for Small or Large wearers (PHB p. 122) are not adjusted. No race is marked as a quadruped yet (the engine supports it). Effects that change carrying capacity without changing Strength (for example muleback cords) and containers that change weight (bag of holding) are not modelled; enter the carried weight on the item. Lifting, dragging, mounts and vehicles are shown as figures only. Fly speeds reduced by load are not modelled.

Verification (24 Dec 2026, cloud container): new tests 19/19 (18 engine, 1 bundled app). Affected suites before and after the change 132/132. `npm test` on the code commits: 517 passed / 0 failed / 2 cancelled; the cancelled files were `import-lifecycle` and `import-transactions` (300 s timeout, as in 22D/22E). Re-run alone with `--test-timeout=1200000`: 41/41. Total **558 passed / 0 failed** (539 from 22E + 19 new). `npm run verify:rules` and production build passed. Browser check with Chromium (desktop 1400×1000, mobile 390×844) on the Tordek example: heavy load, max Dex +1, check penalty −6, speed 20 ft., run ×3, store/carry buttons, no page errors. Nothing deployed.

Owner decision (24 Dec 2026, after review): the group plays without encumbrance. The default is now **Track only**: the inventory panel shows carried weight, thresholds and the load, but speed, AC, skills and running are unchanged unless a character switches to **Apply (PHB p. 161)**. Saved characters without settings therefore keep every statistic except the armor speed correction SPD-001, which is independent of the setting. `encumbrance.mode` is stored only for `apply`; `track` is the absence of the field. Tests updated (19 engine, 1 bundled app; a new case checks the default on a save without settings); affected suites 157/157 and `npm run verify:rules` passed after the change.

## Version 22H · experience points and level thresholds · 24 December 2026

Gap #3 of the D&D Beyond comparison (`ARCANUM_DDB_GAP_ANALYSIS.md`, PR 14): no XP field, no thresholds, no "ready to level" signal. Scope set by the coordinator during the owner's overnight go-ahead ("so weit weiter, wie du es ohne mich schaffst"): an XP account per character and level thresholds per PHB Table 3-2; existing characters must keep working without XP; nothing goes live.

What changed:

- `src/rules-data/experience.json`: XP thresholds for levels 1-20 (PHB Table 3-2, p. 22) and 21-30 (DMG Table 6-19, p. 206), the DMG p. 206 rule beyond 30th level, ECL for level adjustment (DMG p. 172), one level per award (PHB p. 58), the XP spending limit (PHB pp. 88, 140), the multiclass XP penalty (PHB p. 60) with rounding down (p. 304), and the favored classes of the seven PHB races (pp. 14-20). 21 quoted passages on fingerprinted pages.
- `src/engine/experience.js`: pure functions for thresholds, status, award (penalty first, rounded down, then the one-level cap; XP already held is never removed), spend, DM correction, multiclass penalty and import validation. Prestige classes do not count for the penalty: no book or errata rules on it, and the owner decided this for the campaign on 24 Dec 2026 (XP-001, stored as a campaign ruling in the data). The remaining uncertain inputs (custom class, race without a recorded favored class) are tried both ways; when the result differs, the award needs a DM ruling.
- Character data: optional `experience: {entries: [...]}` ledger with `start`, `award`, `spend` and `adjust` entries; the total is their sum. Characters without it are untracked and unchanged, which also suits milestone levelling. Import rejects malformed histories. The example character starts with 10,750 XP.
- `src/rules.js`: `effectiveCharacterLevel` (same ECL as `derive`) and `experienceReport(ch, custom)` with status, penalty and class kinds.
- UI: XP strip under the character heading (total, XP to next ECL, progress bar, "Level up ready" badge, warnings for XP below the current level or several pending levels); "Experience points" dialog to start tracking, award (with penalty explanation and DM-ruling choice), spend, correct, and a history that explains each entry; "Level up ready" on the character card; the level-up dialog shows the XP check and needs "My DM allows this level without the XP" when the XP is short; XP line on the printed sheet.
- Build preflight: schema, quotes, and every threshold row must appear in its table on the cited PHB or DMG page; the DMG p. 206 example (31st level, 465,000 XP) is checked.
- `tests/experience.test.js`: 14 cases (data and mutations, quotes and table rows, thresholds 1-60, Tordek, PHB p. 60 examples incl. Bergwin and the dwarf, rounding, DM-ruling cases, spending, corrections, status, ECL with level adjustment, import, three bundled-app tests).

Rules status: **verified** (`VERIFIED`, errata `CHECKED`). All 21 quotes, the threshold tables and the favored classes were checked against the extracted PHB and DMG text and, by the book-check thread, against a fresh extraction of the owner's PDFs. The official PHB errata (02/17/2006) and DMG errata (3/2004) touch no cited page and say nothing about XP, the multiclass penalty, favored classes, ECL or prestige classes. That check also re-read DMG p. 176 and searched the PHB, DMG, Rules Compendium, the five Completes, BoED, Eberron CS, Savage Species, Stormwrack, Draconomicon and all stored book texts for a prestige-class rule on the penalty: none found. The owner then decided XP-001 for the campaign (prestige classes do not count). Only restatements turned up (Complete Scoundrel p. 73 for base classes, Races of Stone p. 89 for a favored class).

Limitations: encounter awards (DMG Table 2-6), story awards and level loss (death, energy drain) are not automated; a DM correction records them. Racial Hit Dice are not modeled. Favored classes of supplement races are not recorded yet. Prestige classes are left out of the multiclass penalty by the owner's ruling (XP-001), not by a book rule. PHB Bergwin example inconsistency: XP-002.

Verification (24 Dec 2026, cloud container): new test file 14/14. Full regression `npm test`: 512 passed / 0 failed; the two slow import files (import-lifecycle, import-transactions) hit the 300 s per-file limit under the full run and were re-run in isolation with `--test-timeout=1200000`: 41/41 passed. Together 553 tests (539 from 22E + 14 new), 0 failures. Production build (`npm run build`, including the rules-data preflight) passed. Browser check with Chromium via Vite (desktop 1440×950 and iPhone 13 emulation): character cards with "Level up ready", XP strip, XP dialog with multiclass penalty preview, level-up XP warning with DM override, untracked character; no page errors.

## Combat options and full-attack sequences · 24 December 2026 (version label assigned at merge)

Requested by the coordinator after PR 14 (encumbrance) merged: reorder the D&D Beyond gap list by what the character sheet still lacks for play at the table, and build the next block, full attacks and combat options. Built on `main` at `d72e3f4` (22H). The revised gap list, D&D Beyond research with sources and the owner's target picture are in `ARCANUM_DDB_GAP_ANALYSIS.md`.

Starting state: attacks had only BAB-derived iterative attacks. Two-weapon fighting, flurry of blows, Rapid Shot, Power Attack, Combat Expertise, fighting defensively, total defense and charge had to be entered as manual effects, without their caps, exclusions or the off-hand Strength rule.

What changed:

- `src/rules-data/combat-options.json`: values and 21 quoted PHB passages, each pinned to its extracted page fingerprint: fighting defensively (p. 140, Tumble synergy p. 85), total defense (p. 142), Combat Expertise (p. 92), Power Attack (p. 98), charge (p. 155), Table 8–10 two-weapon penalties (p. 160), off-hand Strength (p. 134), Two-Weapon Fighting and its improved and greater forms (pp. 95–96), flurry of blows and the monk weapons (pp. 40–41), Rapid Shot (p. 99). Interpretations CBT-001 to CBT-004.
- `src/engine/combat-options.js`: `normalizeCombatOptions`, `combatOptionImportErrors`, `evaluateCombatOptions` (AC rows, problems, and per weapon: attack rows, damage bonus, attack sequence, availability, Strength multiplier), schema validation and quote listing.
- `src/engine/attacks.js`: `evaluateAttack` and `attackRoll` accept an explicit attack sequence (flurry and Rapid Shot attacks at the highest bonus, off-hand attacks, a single charge attack); without one the BAB iteratives apply as before.
- `src/rules.js`: `derive` adds the dodge/untyped AC rows and exposes `d.combat`; `weaponStats` applies attack rows, Power Attack damage, off-hand ½ Strength and the sequence, and reports `offHand` and `unavailable`. Import validation accepts the optional `combatOptions` field and rejects malformed values.
- UI: "Combat options" panel at the top of the Combat tab (toggles, Power Attack and Combat Expertise amounts capped by BAB, off-hand weapon choice, summary with sources, problems, "Clear all"). Attack rows show "Off hand" and why a weapon is unavailable; roll buttons follow the sequence and are disabled when the weapon cannot attack. The roll inspector shows the sequence.
- Build preflight: schema and all 21 quotes on their fingerprinted pages.
- Tests: `tests/combat-options.test.js` (10 cases: fighting defensively with and without 5 Tumble ranks, flat-footed loss; total defense exclusions; Combat Expertise feat, caps, melee only, stacking with fighting defensively; Power Attack one-handed, two-handed, light, unarmed strike, ranged; charge; all four Table 8–10 rows, ITWF/GTWF off-hand sequence, ½ Strength, invalid off-hands, rolling by index; flurry at 1st, 5th, 9th and 11th level, quarterstaff, non-monk weapon, armor; Rapid Shot; unchanged characters and import validation; quotes) and `tests/combat-options-ui.test.js` (bundled app: fighting defensively changes AC and attack buttons, off-hand weapon, Power Attack damage, persistence, Clear all).

Effect on saved characters: none. Characters without `combatOptions` keep every statistic and attack bonus.

Limitations: CBT-001 to CBT-005 in `ARCANUM_RULES_ISSUES.md` (grip not recorded, Strength penalty on the off hand, options do not expire by round, natural attacks and further feats not modelled).

Rules status: values and quotes checked against the extracted PHB page text (pages above); the build preflight re-checks every quote and page fingerprint. Independent book check (book-check thread, 24 Dec 2026): all 21 original quotes match their fingerprints, the stored text and a fresh extraction of the owner's PHB PDF. The official PHB errata (02/17/2006) touch two cited pages without changing these rules (p. 99 rewrites Run; p. 155 removes overrun from the bull rush paragraph of a charge). Its findings were applied: CBT-002 resolved with Rules Compendium p. 151, and the PHB p. 98 sentence on one-handed weapons wielded in two hands is now quoted and implemented as the "Two hands" option (CBT-001 resolved), with PHB pp. 113 and 134 for 1-1/2 × Strength. 26 quoted passages in total. Monk flurry values were compared with PHB Table 3–10 (e.g. +8/+8/+8/+3 at 11th level).

Verification (24 Dec 2026, cloud container): new tests 11/11 (10 engine, 1 bundled app). Full `npm test` on the first code commits: 610 passed, 6 failed, 1 file cancelled. The 6 failures (rule-import, prerequisite-integration, skill-history) compared two `derive` results with `deepStrictEqual` and failed because `d.combat` held a per-call closure; `d.combat` is now plain data and the per-weapon effects come from `combatWeaponEffects(d.combat, weapon)`. The 6 tests then passed, together with the affected suites (attacks, attack UI, rules, encumbrance, rules audit, combat options: 146/146). The cancelled file `import-transactions` hit the 300 s limit as before and passed alone with `--test-timeout=1200000`: 17/17. Total **633 passed / 0 failed**. `npm run build` (including the rules-data preflight: 8 combat options, 21 quotes) passed. Browser check with Chromium via Vite (desktop 1400×1000, mobile 390×844) on a 6th-level fighter with longsword, short sword and longbow, fighting defensively, Power Attack 2 and the short sword in the off hand: AC 14 (+2 dodge), longsword +1/−4 for 1d8+5, short sword (off hand) +1 for 1d6+1, longbow marked unavailable; no page errors. Nothing deployed.

## Conditions with automated effects · 24 December 2026 (same pull request as combat options)

Gap A2 of `ARCANUM_DDB_GAP_ANALYSIS.md`. Requested by the coordinator while the owner was away: continue with the missing conditions as separate commits on the combat options pull request.

Starting state: twelve conditions (shaken, frightened, panicked, sickened, fatigued, exhausted, entangled, prone, blinded, stunned, dazed, nauseated) with numeric effects spread across the ability, AC, save, skill and initiative code; no effect on which attacks a character could make, except that spellcasting was blocked for dazed, stunned and nauseated. 

What changed:

- `src/rules-data/conditions.json`: 15 new conditions and additional effects for 9 existing ones, 27 quoted passages pinned to page fingerprints (PHB pp. 151, 153, 156, 157, 306–314; DMG p. 300; Rules Compendium p. 35), interpretations CND-001 to CND-005.
- `src/engine/conditions.js`: `expandConditions` (implied conditions), `evaluateConditions` (attack, AC, initiative and skill rows, lost Dexterity, Dexterity −5 for AC, half speed, action limits, ranged limits while prone, grapple limits, no charge) and `conditionWeaponEffects`, plus schema validation and quote listing. Results are plain data on `d.conditionEffects`.
- `src/rules.js`: `derive` uses the expanded condition set everywhere it used the selected conditions, adds the new rows, and passes "cannot charge", "single action" and "no two weapons" to the combat options; `weaponStats` disables attacks or limits them to one attack. Panicked keeps its −2 on attack rolls (Rules Compendium p. 53, CND-003).
- `src/engine/armor-class.js`: optional `dexterityOverride` (helpless, pinned) and the helpless −4 against melee in the selected AC context.
- `src/engine/combat-options.js`: charge ignored when the character cannot charge (a character limited to one action can still charge, PHB p. 155); two-weapon fighting, flurry and Rapid Shot ignored when only one action is allowed; no off-hand weapon while grappling.
- UI: the Conditions panel lists the 15 new conditions with descriptions and shows included conditions (for example "Helpless (included)" under Unconscious). Spellcasting is also blocked for cowering, unconscious and fascinated.
- Build preflight: schema and all 27 quotes on their fingerprinted pages.
- Tests: `tests/conditions.test.js` (15 cases) and a bundled-app case in `tests/combat-options-ui.test.js` (unconscious: AC −7 for Dex 14, attack buttons disabled, helpless shown as included; staggered: one attack).

Effect on saved characters: characters without conditions are unchanged. Stored condition lists are not rewritten; implications are derived.

Limitations: CND-001 to CND-005 in `ARCANUM_RULES_ISSUES.md`.

Verification (24 Dec 2026, cloud container): new tests 16/16 (15 engine, 1 bundled app), together with the two-hands case 12 combat-option engine tests. Full `npm test` on the condition commits: 633 passed / 0 failed / 1 file cancelled (`import-transactions`, 300 s limit as before; passed alone with `--test-timeout=1200000`: 17/17). Total **650 passed / 0 failed**. A later commit only changed two action texts (pinned, paralyzed); the condition and combat suites passed again after it (28/28). `npm run build` with the rules-data preflight (24 condition entries, 27 quotes; 9 combat options, 26 quotes) passed. Browser check with Chromium via Vite (desktop 1400×1000, mobile 390×844), fighter with the longsword in two hands, Power Attack 2, dazzled and pinned: AC 5 (Dexterity −5), longsword +6/+1 for 1d8+8, all attacks disabled with "Pinned", grappling shown as included; no page errors. Nothing deployed.

Book check of the conditions (book-check thread, 24 Dec 2026, PR head `ad7b6c7`): all 27 quotes match their fingerprints, the stored text and a fresh extraction of the owner's PHB, DMG and Rules Compendium PDFs; the effects match the quotes. PHB errata (2006) touch pp. 151 and 157 only for soft cover and overrun; the DMG errata (2004) have nothing on p. 300; neither mentions a condition. Two findings applied: panicked keeps the −2 on attack rolls per Rules Compendium p. 53, which takes precedence (p. 5), reverting the earlier removal (CND-003); and CND-001 (pinned) is resolved in favour of the current handling. The panicked entry now quotes Rules Compendium pp. 5 and 53 as well (29 condition quotes). Condition, combat and rules suites after the change: 51/51; preflight passed.

## Natural attacks in the attack list · 24 December 2026 (version label assigned at merge)

Requested by the coordinator after the book check of the combat options and conditions: build the missing natural attacks (primary and secondary attacks, Multiattack, combining with weapons) from the books, on a separate branch stacked on the combat options pull request (`dd79a1c`).

Starting state: no natural weapon data on characters. CBT-005 and FULL-001 listed natural attack sequences as unsupported.

What changed:

- `src/rules-data/natural-attacks.json`: secondary penalties (−5, Multiattack −2, Improved Multiattack 0), Strength factors, weapon types and 16 quoted passages pinned to page fingerprints: Rules Compendium pp. 100–101 (attacks, primary and secondary, combining weapons, grappling), PHB pp. 98, 102, Monster Manual pp. 6, 299, 304, Draconomicon p. 70. Interpretations NAT-001 to NAT-006.
- `src/engine/natural-attacks.js`: `normalizeNaturalAttacks`, `naturalAttackImportErrors`, `evaluateNaturalAttacks` (role, secondary penalty row, Strength factor and one-attack sequence per weapon, prerequisite notes), `naturalStrengthDamage`, schema validation and the quote list for the preflight.
- `src/rules.js`: `naturalAttackStats` runs each natural weapon through `weaponStats` as a light melee weapon, so ability, size, effects, combat options and condition limits apply as for other weapons. `weaponStats` treats natural weapons as proficient, uses the natural sequence and Strength factor and adds the secondary penalty row. Import validation accepts `naturalAttacks`.
- `src/engine/combat-options.js`: Power Attack adds damage to natural weapon attacks (PHB p. 98); two-weapon penalties do not apply to them.
- UI: "Natural attacks" panel in the Combat tab under Attacks: add (name, type, damage, count, primary), mark primary, remove, roll each attack and its damage, "Full attack with a manufactured weapon too", notes for unmet prerequisites, charge, single attacks and grappling.
- Build preflight: schema and all 16 quotes on their fingerprinted pages.
- Tests: `tests/natural-attacks.test.js` (10 engine and sheet cases, 1 bundled app case).

Effect on saved characters: none. Characters without `naturalAttacks` keep every statistic; the panel shows an empty state.

Limitations: NAT-001 to NAT-006 in `ARCANUM_RULES_ISSUES.md`.

Rules status: RC, PHB and Draconomicon quotes checked against a fresh extraction of the owner's PDFs; Monster Manual quotes only against the stored book text. Savage Species versions of these feats are not used (the book is hidden, SRC-006 on its own pull request). No errata entries for PHB p. 98 or p. 102 apply.
## Savage Species hidden (owner decision) · 24 December 2026

The owner decided on 24 Dec 2026 that Savage Species, a D&D 3.0 book, is ignored at this table, and asked to hide its content in the app rather than delete it.

What changed:

- `src/rules-data/hidden-sourcebooks.json`: list of hidden books with date and reason; currently only `savage-species`. Removing the entry shows the book again.
- `src/rules.js`: `sourceAllowed` refuses entries of a hidden book whatever a stored `enabledBooks` list says; new `bookHidden` and `sourceHidden`. Every builder picker that already used `sourceAllowed` or `preferredOptions` (feats, spells, classes, races, gear, powers, invocations, skill tricks, book options) stops offering the book's content.
- `src/books.jsx`: the library, its search and the PDF count leave hidden books out; the reader still opens them, so source links of content a character already has keep working.
- `src/book-panels.jsx`: the compendium leaves hidden entries out, including under "All sources" and in the source filter.
- `src/main.jsx`: the character edit dialog lists a hidden book's race only if the character already has it (Savage Species adds no race to `book-races.json`, so this is a safeguard).

Not changed: nothing is deleted. The 495 catalog entries in `public/book-options.json`, the 9 classes in `src/book-classes.json`, `public/books/savage-species.json`, the PDF and the registry entries stay. Saved characters that already use a Savage Species class, feat or spell keep it: lookups by ID, derivation, the sheet and the class picker for the current value do not filter hidden books.

Tests: new `tests/hidden-sourcebooks.test.js` (4 cases: the list, no option offered even with a stored enabled list, a saved wizard/sybil character still derives, and a bundled-app check that the library, book search and compendium show nothing from the book while that character's sheet still opens). The app check was confirmed to fail with an empty hidden list.

## Supplement class errata · 25 December 2026 (version label assigned at merge)

Part of the coordinator's follow-up while the owner is away: check rules data against official errata.

What changed:

- `src/rules-data/class-errata.json` and `src/engine/class-errata.js`: official errata (and extraction fixes from the book page) applied on top of `src/book-classes.json` when the classes load. Operations: add a class skill, set one spell table entry, shift spell level columns. Custom classes are never changed; an invalid file applies nothing.
- `src/rules.js`: loads the corrected catalog; `classSkill` honours class skills added by errata.
- Build preflight validates the corrections.
- Tests: `tests/class-errata.test.js` (5 cases).

Effect on saved characters: scouts get Disable Device as a class skill (cheaper ranks from now on; existing purchases are unchanged). A shugenja of level 14-17 loses the 8th- or 9th-level slots the uncorrected table gave; a shugenja 20 gains its 0-level spells.

Rules status: errata quotes copied from the official archive PDFs (SHA-256 recorded per file). The shugenja table on the owner's PDF (Complete Divine p. 11) matches the uncorrected catalog rows 1-19; row 20 comes from a fresh extraction because the stored page text stops in row 19. Limitations: ERRATA-001.

## Errata check of older core rules data · 25 December 2026 (version label assigned at merge)

Part of the coordinator's follow-up while the owner is away: check rules data that the coverage report lists as not errata-checked, core books first.

What changed:

- `src/rules-data/armor-class-rules.json`, `attacks.json`, `modifier-stacking.json`, `save-immunities.json`, `saving-throws.json`: an `errata` block naming the official PHB errata file (SHA-256) and the result of the review. `saving-throws.json` replaced the old note that no PHB errata file was available.
- `src/rules-data/spellcasting-traditions.json`: verification `VERIFIED`, errata `CHECKED`; the Complete Arcane errata (2005-03-16) has no entry for p. 72, and the PHB pp. 31 and 57 quotes match a fresh extraction of the owner's PDF.
- `src/rules-data/class-feat-grants.json`: PRO-001 (bard and Armor Proficiency (medium)) now records the official FAQ answer; the decision is unchanged (not granted), only its status changed from pending DM review to resolved.
- Tests: `tests/spellcasting-entry.test.js` and `tests/feat-facts.test.js` expect the new statuses.

Effect on characters and play: none. No calculation changed.

Rules status: see the coverage section "Errata check of older core rules data". The errata archive was downloaded on 25 Dec 2026 after the owner allowed media.wizards.com for this environment; it is used read-only and is not stored in the repository.

## DMG prestige class entry checks, part 3 · 24 December 2026 (version label assigned at merge)

Requested by the coordinator while the owner is away (about 36 hours from 24 Dec 2026): the DMG prestige classes that did not check their entry yet. This part covers five of the remaining seven; archmage and loremaster follow separately.

What changed:

- `src/rules-data/class-entry-requirements.json`: records for hierophant (DMG p. 188), shadowdancer (p. 195), thaumaturgist (p. 196), arcane trickster (p. 177) and dragon disciple (p. 184), each with the quoted requirement paragraph; spell level sources for mage hand (PHB p. 249) and lesser planar ally (PHB p. 261).
- `src/rules-data/prestige-entry-facts.json` and `src/engine/prestige-entry-facts.js`: reviewed metamagic and item creation feats (PHB headings), sneak attack dice for rogue (PHB p. 50), assassin (DMG p. 180, text over table per the PHB errata primary-source rule) and blackguard (DMG p. 182), stacking (DMG pp. 180, 182), spontaneous arcane casters (PHB pp. 28, 54; DMG p. 181), whole-list spell access for cleric and druid (PHB pp. 32, 35) and wizard cantrips (PHB p. 57).
- `src/engine/prerequisites.js`: operations `featType`, `sneakAttack`, `castSpell`, `spontaneousArcane`, `skillCategory`, each with validation and a review result when the snapshot lacks the facts.
- `src/rules.js`: the entry report passes feat types, sneak attack dice, recorded spells and spell access; spellcasting facts carry `spontaneousArcane`.
- `src/prerequisite-report.jsx`: PHB sources show the book title.
- Build preflight: the 32 fact quotes on their fingerprinted pages (record quotes were already checked).
- Tests: `tests/prestige-entry-dmg-spells.test.js` (10 engine and record cases, 1 bundled app case). `tests/class-entry.test.js` uses a supplement class (Dervish, Red Wizard) as the unrecorded example, because shadowdancer now has a record.

Effect on saved characters: none. Level-up now blocks these five classes until the requirements are met or the DM checkbox is ticked; before, they showed a non-blocking review notice.

Limitations: ENTRY-003 to ENTRY-007 in `ARCANUM_RULES_ISSUES.md`.

Rules status: requirement quotes and fact quotes match the stored page text and a fresh extraction of the owner's DMG and PHB PDFs. DMG errata (2004-03, from the official 3ECollectedErrata.ZIP, SHA-256 7434bcc9…, matching audit-v13) has no entry for pp. 176–207; PHB errata (2006-02-17) has entries for none of the PHB pages used here (it touches pp. 36, 37, 44, 50, 78, 99, 148, 151, 155, 157, 198, 203, 205, 208, 216, 223, 224, 236, 263, 273, 274, 277, 282, 284, 295; its p. 50 entry is the rogue's sap proficiency). The archive was downloaded on 25 Dec 2026 after the owner allowed media.wizards.com for this environment.

## DMG prestige class entry checks, part 4: archmage and loremaster · 24 December 2026 (version label assigned at merge)

Requested by the coordinator while the owner is away, as the follow-up of part 3 (built on its branch). With these two records all 15 DMG prestige classes of the SRD catalog check their entry requirements at level-up.

What changed:

- `src/rules-data/class-entry-requirements.json`: archmage (DMG p. 178) and loremaster (DMG p. 191), each with the quoted requirement paragraph; PHB p. 172 (universal spells belong to no school) and PHB p. 32 (domain spells) as supporting sources.
- `src/engine/prerequisites.js`: new operations `skillCount` (Knowledge (any two) 10 ranks in each), `featChoices` (Spell Focus in two schools), `spellSchools` (knowledge of 5th-level or higher spells from five schools) and `schoolSpells` (seven different divination spells, one of 3rd level or higher). `featType` accepts a list of types (metamagic or item creation feats count together); `feat` accepts `choices` (Skill Focus in any individual Knowledge skill).
- New `src/engine/spell-knowledge.js`: schools and levels of the recorded spells and of the spells a character can cast from whole class lists and recorded cleric domains, from the loaded catalog. A school is credited only from the SRD entry or a PHB entry that agrees with it (ENTRY-009).
- `src/rules.js` / `src/main.jsx`: the entry report takes the loaded catalog as an optional argument; level-up passes it. Without it the two spell requirements show review.
- Tests: new `tests/prestige-entry-archmage-loremaster.test.js` (9 engine and record cases, 1 bundled app case).

Source check: both requirement quotes match the stored page text of the owner's DMG PDF (fingerprints; both pages are marked verified) and agree with the bundled SRD class entries. No fresh PDF extraction in this thread, because the owner's computer was not connected. Errata: the earlier book check thread found no DMG errata entry for pp. 176–207 (covers pp. 178 and 191); not re-read here. Spell school data: 601 of the 605 SRD spells have a PHB entry (574 by name, 27 more through the PHB wizard names such as "Melf's acid arrow"), and every one of them agrees on the school. Unmatched: phantom trap (PHB: Leomund's trap) and aid, fly and web, which have no PHB entry at all (DATA-006).

Found and not fixed (DATA-006): the PHB spell extraction in `public/book-options.json` has no entry for aid, fly and web, and their level lines ended up in the neighbouring entries, so acid splash, flesh to stone and waves of fatigue carry a wrong level; cure minor wounds has an extra level key.

Effect on saved characters: none. Level-up now blocks archmage and loremaster until the requirements are met or the DM checkbox is ticked; before, they showed a non-blocking review notice.

Limitations: ENTRY-001, ENTRY-006, ENTRY-008, ENTRY-009 in `ARCANUM_RULES_ISSUES.md`.

## DATA-006 repair: missing Player's Handbook spells · 24 December 2026 (version label assigned at merge)

Requested by the coordinator while the owner is away. The PHB spell catalog had no entries for aid, fly and web; their statistics had been merged into acid splash, flesh to stone and waves of fatigue (wrong level, components, range, duration, save and spell resistance), and cure minor wounds carried an extra level key.

What changed:

- New `scripts/repair-phb-spells.py`: cuts the six spells from the stored PHB page text and runs them through the `tidy`, `metadata` and `record` functions of `scripts/build-books.py`, so the entries have the same shape as the rest of the catalog. It inserts the three missing entries after their predecessors, rewrites only `meta` and `text` of the three merged entries, sets the printed Level line of cure minor wounds, and leaves every other entry byte-identical (the JSON round trip of the file is exact). Running it again changes nothing.
- `public/book-options.json`: 15,017 → 15,020 entries; PHB spells 602 → 605. `scripts/build/reference-inputs.json`: size and SHA-256 updated (reviewed reference change). `src/book-manifest.json`: PHB spell count 605.
- Tests: new `tests/phb-spell-catalog.test.js` (4 cases: IDs unique and the new entries present; every SRD spell has a PHB entry except phantom trap/Leomund's trap; all PHB/SRD pairs agree on school and every class and domain level; the repaired entries match the statistics printed after their heading). All four fail on the previous catalog.

Effect on saved characters: none; no ID changed. The catalog now has aid, fly and web as PHB entries and the printed levels for acid splash, flesh to stone and waves of fatigue. (On main the class spell lists do not show PHB entries yet, because `spellLevel` does not map the PHB class abbreviations; PR 23 fixes that, SLV-001.)

Deployment note: `book-options.json` is a reference file served from R2; after merging, the reference upload step is needed (see `ARCANUM_DEPLOYMENT_CLOUDFLARE.md`).

Open: the PDF pages themselves were not opened (owner's computer not connected). The full entry text in `public/books/player-s-handbook.json` was not changed (see DATA-006).

## PHB and DMG class tables against the book text · 24 December 2026 (version label assigned at merge)

Changed:
- `src/srd-classes.json`: archmage 3rd level now advances arcane spellcasting (DATA-007, DMG Table 6–3, p. 179).
- `scripts/build-compendium.py`: the advancement regex accepts the SRD's "+1level" typo, so a rebuild keeps the fix.
- `tests/core-class-tables-source.test.js` (new, 6 tests): hit die, base attack, saves and spells per day of the 11 PHB base and 15 DMG prestige classes against the stored page text; prestige spellcasting advancement per level; PHB class skill lists and skill points; caster level of a wizard 7 / archmage 3.
- `ARCANUM_RULES_ISSUES.md`: DATA-007 (fixed), DATA-008 (open: 27 supplement prestige classes whose "+1 level of existing class" rows are not offered at level-up).

Verified: the new test fails on the old catalog (archmage 3rd level) and passes now. Not verified: fresh PDF extraction and errata for the class tables; supplement class tables (DATA-008).

## DATA-008: supplement prestige class spellcasting advancement · 24 December 2026 (version label assigned at merge)

Changed:
- `src/rules-data/prestige-spellcasting-advancement.json` (new): 25 reviewed records with levels, tradition, named classes and two quoted sources each.
- `src/engine/spellcasting-advancement.js` (new): validation and the overlay applied to `src/book-classes.json` in `src/rules.js`; the import file itself is unchanged.
- `src/rules.js`: `advancementChoices` honors named classes; new `advancementLabel`.
- `src/main.jsx`: level-up shows the tradition in the label and no longer blocks when there is no class to advance (it says so instead).
- `scripts/validate-rules-data.mjs`: preflight checks the 50 quotes and fingerprints.
- `tests/prestige-spellcasting-advancement.test.js` (new, 8 tests, 2 of them bundled app tests).

Verified against the stored page text: table rows and paragraph agree for 24 classes; seeker of the Misty Isle disagrees at 5th and 10th level, which stay unchanged. Not verified: printed books and supplement errata.

## Architecture review before the Monster Manual II–V imports · 24 December 2026

Independent review requested through the coordinator before large monster-book imports. Full findings and priorities: `ARCANUM_MONSTER_IMPORT_REVIEW.md`. No book was imported; nothing was merged or deployed.

Verdict: adding Monster Manual II–V as PDF-only sourcebooks is ready after registration. Indexed reference import with the current pipeline is NOT READY (IMP-001 to IMP-004: the monster recognizer misses the newer stat block of MM IV/V, MM IV is image-only, a build rebuilds all books non-reproducibly). Structured monster data is NOT READY (CRE-001: no creature model; the signed pipeline has only a feat schema). Monster Manual II is a D&D 3.0 book (SRC-007).

Evidence: the owner's MM I–V PDFs, read-only; a dry run of the repository's own extraction code (reproduces the 321 shipped Monster Manual monster entries exactly) on MM II, III and V, and the repository OCR routine on 20 MM IV pages. No book content committed.

Fixed on the way: SAVE-001. Damaged or unknown-version browser saves are copied to a backup key before the session may save; saves from a newer version are left untouched and the session does not save; the recovery export contains the stored data. New `src/storage.js` and `tests/storage.test.js` (11 cases). Current saves behave as before; no migration.

Verification: full regression on unchanged `main` 665/665; on the branch 676/676 (665 + 11 new), one serialized run each with a 1200 s per-file limit; production build passed. No browser check beyond the jsdom app tests: the only UI change is a notice shown for unreadable saves.

Owner decision (25 Dec 2026): the Monster Manual II–V import is to deliver structured monster data (option C of the review). Next, as its own milestone: the remaining P0 items (per-book append-only build, registry entries with MM II as 3.0), then the creature schema with consistency checks and a Monster Manual I pilot against the SRD (review items 10–13). No book is imported before that.

Follow-up the same day, chosen by the coordinator from the review's P0 list:

- DATA-001 (recommendation 5): a class ID missing from the catalog now resolves to an explicit "Unknown class (id)" placeholder instead of a silent Fighter; the build review lists the affected levels. The placeholder keeps the Fighter base attack, saves and hit die, so saved characters compute as before. `tests/unknown-class.test.js` (8 cases). Open for the DM/owner: whether an unknown class should contribute nothing instead.
- Catalog ID gate (recommendation 3, IMP-005; IMP-003 in part): `npm run build` runs `scripts/check-catalog-ids.mjs` against the 17,156 IDs recorded in `scripts/build/catalog-ids.json`; removed or re-typed IDs need a reviewed `retired` record, new IDs must be recorded, duplicates fail. `build-books.py` now reports dropped same-ID entries in `src/book-manifest.json` (`collapsedDuplicates`), which the gate requires to be acknowledged. No catalog was rebuilt. `tests/catalog-ids.test.js` (9 cases).

Verification of the follow-up: full regression 693/693 (676 + 8 + 9 new), one serialized run with a 1200 s per-file limit; `npm run build` passed with the new gate. A scratch copy with one compendium spell removed made the gate and `--record` both fail. Not run: `build-books.py` end to end, since that regenerates the catalog.
## Class feature uses per day and week · 24 December 2026 (version label assigned at merge)

Gap A3 of `ARCANUM_DDB_GAP_ANALYSIS.md`. Chosen by the coordinator on Claude's recommendation while the owner was away; the owner has not confirmed the choice yet. Built on `main` at `10907e7` (after PRs 17–20).

Starting state: the Resources panel had only manual trackers (name and maximum typed in by the player), reset by a full rest. No use count was derived from class levels, abilities or feats.

What changed:

- `src/rules-data/class-resources.json`: 13 PHB features with their formulas and 26 quoted passages pinned to page fingerprints: rage (PHB p. 25), bardic music (p. 29), turn or rebuke undead for clerics (p. 33) and paladins from 4th level (p. 44) with Extra Turning (p. 94) and the Rules Compendium pool rule (p. 146), wild shape and elemental wild shape (pp. 35, 37; Table 3–8 rows), Stunning Fist (p. 101, with the monk rule), wholeness of body, abundant step, quivering palm, empty body (p. 42), smite evil, lay on hands, remove disease (p. 44). Interpretations RES-001 to RES-004.
- `src/engine/class-resources.js`: `evaluateClassResources` (plain data: id, name, unit, period, maximum, how it was derived, sources), `normalizeResourceUses`, `resourceUseImportErrors`, `restoreResources(uses, period)`, schema validation and quote listing.
- `src/rules.js`: `derive` returns `d.resources`; import validation accepts the optional `resourceUses` field (`{resourceId: spent}`) and rejects malformed values.
- UI (`src/class-resources-panel.jsx`): derived features appear at the top of the Resources panel on the Combat tab with how the maximum was derived and the source; uses as dots, points and rounds with −1/+1 and a number field; weekly features show "per week" and a new-week reset. The rest dialog restores daily uses and keeps weekly ones. Manual trackers are unchanged and still listed below.
- Build preflight: schema and all 26 quotes on their fingerprinted pages.
- Tests: `tests/class-resources.test.js` (8 cases: rage steps, smite/lay on hands incl. the PHB p. 44 example/remove disease, turning incl. Extra Turning, the shared cleric/paladin pool and negative Charisma, bardic music, wild shape and elemental steps, monk pools and Stunning Fist with and without monk levels, rest and import, no resources for other classes, quotes) and `tests/class-resources-ui.test.js` (bundled app: paladin 7 with Charisma 16, spend smite and lay on hands, rest restores daily uses and keeps the weekly one, manual tracker restored, new-week reset).

Effect on saved characters: no stored data changes. Characters of these classes now see their derived uses in addition to any manual trackers they created (for example a manual "Rage" tracker stays; the player can remove it).

Rules status: quotes checked against the extracted page text by the build preflight; not yet checked against the PDFs or errata by the book-check thread.

Limitations: RES-001 to RES-004 in `ARCANUM_RULES_ISSUES.md`.

## Negative levels (energy drain) · 24 December 2026 (same pull request as class feature uses)

The rest of gap A2: energy drain was listed in the condition summary but not modelled.

What changed: `src/rules-data/negative-levels.json` (per-level penalties, 6 quotes: Rules Compendium p. 49, DMG p. 293, PHB p. 136; NEG-001 to NEG-003), `src/engine/negative-levels.js` (plain rows for attacks, saves, skills and initiative, ability check, hit point and effective level totals, slain flag, reminders), `src/rules.js` (rows applied in `derive` and `weaponStats`; maximum hit points lowered; optional `negativeLevels` validated on import), UI (number field "Negative levels" in the Conditions panel with a summary and a slain warning; caster level on the Spells tab shows the reduction), build preflight block. Tests: `tests/negative-levels.test.js` (4 cases) and a bundled-app case in `tests/class-resources-ui.test.js`.

Effect on saved characters: none without negative levels.

Limitations: NEG-001 to NEG-003.

Verification of both blocks (24 Dec 2026, cloud container). Class feature uses: new tests 9/9; full `npm test` 633 passed / 0 failed with `import-lifecycle` and `import-transactions` cancelled at the 300 s limit, both passed alone with a longer timeout (41/41). Negative levels: new tests 5/5; afterwards every test file except the two slow import files (which do not use the derived sheet) passed again: 638/638. Total **679 passed / 0 failed**. `npm run build` with the rules-data preflight (13 class feature uses, 26 quotes; negative levels, 6 quotes) passed. Browser check with Chromium via Vite (desktop 1400×1000, mobile 390×844): paladin 7 / cleric 2 with Charisma 16 shows turning 6/6, smite 1/2, lay on hands 15/21 points, remove disease per week next to a manual tracker; negative levels 2 show the summary in the Conditions panel; no page errors, no horizontal overflow on mobile. Nothing merged or deployed.

## Spell save DCs per spell · 24 December 2026 (same pull request as class feature uses)

First block of gap A4 (spellcasting depth). The spell list showed a DC from the slot level plus one for every Spell Focus or Greater Spell Focus entry whose school matched, so a duplicate entry for the same school added a second +1, and racial DC traits were missing.

What changed: `src/rules-data/spell-save-dc.json` (formula, school feats and the gnome illusion trait; 5 quotes: Rules Compendium p. 113, PHB pp. 17, 94, 100, 177; SDC-001 to SDC-004), `src/engine/spell-dc.js` (pure `evaluateSpellSaveDc` with rows and sources, `spellDcExplanation`), Spells tab rows (DC from the engine, bonus summary after the DC, full explanation as the row's title and accessible label), build preflight block. Tests: `tests/spell-dc.test.js` (5 cases), `tests/spell-dc-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none stored. A character with two Spell Focus entries for the same school now shows one +1 instead of two.

A spell whose Saving Throw line is exactly "None" now shows "No save" instead of a DC (SDC-005). Dual-school spells from supplements ("Conjuration/Evocation [Fire]") count as both schools for school feats, once only (Rules Compendium p. 123; 2 more quotes, 7 in total).

Limitations: SDC-001 to SDC-005. The per-slot DC in the slot summary stays 10 + slot level + ability modifier (no school feats).

## Domain spells and domain slots · 24 December 2026 (same pull request as class feature uses)

Second block of gap A4 and part of DOM-002: the cleric's +1 domain slot per spell level had to be tracked with a custom resource tracker.

What changed: `src/rules-data/domain-spells.json` (the 22 PHB domain spell lists, each quoted from PHB pp. 185–189 with its compendium spell id and footnotes such as "Cast as a good spell only."; 4 slot rule quotes from PHB pp. 32 and 180; DSP-001 to DSP-005), `src/engine/domain-spells.js` (options of the slot level or lower, slot rows from the regular cleric slots, prepare, spend, refresh, import validation), `src/domain-slots-panel.jsx` (Domain spell slots panel on the Spells tab: choose, school and save DC, cast, "Used"), `src/main.jsx` (panel for prepared clerics, Refresh spells and full rest restore the slots, footnote and messages updated, spellcasting conditions block domain casting too), `src/rules.js` (optional `domainSlots` validated on import), build preflight block (quotes, page fingerprints, compendium links, every recorded cleric domain has spells). Tests: `tests/domain-spells.test.js` (5 cases, including a cross-check of all 198 PHB domain spell levels against the compendium's domain levels), `tests/domain-spells-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none until a domain spell is chosen; the choices are stored in the optional `domainSlots` object.

Limitations: DSP-002 to DSP-004; domain granted powers other than class skills stay manual (DOM-002).

## Metamagic · 24 December 2026 (same pull request as class feature uses)

Third block of gap A4: metamagic was manual ("Metamagic ... require manual tracking").

What changed: `src/rules-data/metamagic.json` (the nine PHB metamagic feats with their slot adjustment and restrictions, 15 quotes from Rules Compendium pp. 125, 129, 136, 139 and PHB pp. 93–102; MM-001 to MM-005), `src/engine/metamagic.js` (pure `evaluateMetamagic`: slot level, effective level, casting time, problems; storage helpers for prepared metamagic spells), `src/metamagic-panel.jsx` (metamagic dialog and the "Prepared with metamagic" list), `src/main.jsx` (metamagic button on each known spell for characters with a PHB metamagic feat; prepared metamagic spells count against their slot level and show in the slot summary; spontaneous casters spend the higher slot; Refresh spells and full rest restore them), `src/rules.js` (optional `metamagicPrepared` validated on import), build preflight block. Tests: `tests/metamagic.test.js` (7 cases), `tests/metamagic-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none until a metamagic spell is prepared; preparations are stored in the optional `metamagicPrepared` list.

Limitations: MM-001 to MM-005.

## Caster level checks and spell durations · 24 December 2026 (same pull request as class feature uses)

Last two items of gap A4.

What changed: `src/rules-data/caster-level-checks.json` and `src/engine/caster-level-checks.js` (d20 + caster level; Spell Penetration and Greater Spell Penetration against spell resistance; 6 quotes; CLC-001, CLC-002), `src/rules-data/spell-durations.json` and `src/engine/spell-durations.js` (per-level parts of a Duration line multiplied out, Extend Spell doubling timed durations; 4 quotes; DUR-001 to DUR-003), Spells tab (two roll buttons next to the caster level with the bonus explanation as tooltip; worked-out durations on spell rows, domain slots, the metamagic dialog and metamagic preparations), build preflight blocks. Tests: `tests/caster-level-checks.test.js` (3 cases), `tests/spell-durations.test.js` (4 cases, including every distinct Duration line in the compendium), bundled-app checks in `tests/spell-dc-ui.test.js`.

Effect on saved characters: none (nothing stored).

Limitations: CLC-001, CLC-002, DUR-001 to DUR-003.

## Spell touch attacks · 24 December 2026 (same pull request as class feature uses)

D&D Beyond shows a spell attack bonus; the sheet had none for touch spells and rays.

What changed: `src/rules-data/spell-touch-attacks.json` (6 quotes: Rules Compendium pp. 16, 126; PHB pp. 141, 175; TCH-001 to TCH-003), `src/engine/spell-touch-attacks.js` (pure attack evaluation for melee touch with Strength and ranged touch with Dexterity), `src/rules.js` (`spellTouchAttacks`: values from `derive`, totals from the shared `evaluateAttack`), Spells tab (two roll buttons next to the caster level checks; tooltip with every applied modifier; notice while grappling or when a condition limits actions), build preflight block. Tests: `tests/spell-touch-attacks.test.js` and a bundled-app case in `tests/spell-dc-ui.test.js`.

Effect on saved characters: none (nothing stored).

Limitations: TCH-001 to TCH-003.

Verification of the spellcasting blocks (24 Dec 2026, cloud container). Full `npm test` after the save DC, domain and metamagic blocks: 662 passed / 0 failed with `import-lifecycle` and `import-transactions` cancelled at the 300 s limit; both passed alone with a longer timeout (41/41). After the caster level check, duration and touch attack blocks, every other test file passed again on `b1211eb`: **674 passed / 0 failed**; the two slow import files do not use the sheet or the spell code. `npm run build` with the rules-data preflight (5, 27, 15, 6, 4 and 6 new quotes) passed. Browser check with Chromium via Vite (desktop 1400×1000, mobile 390×844): gnome wizard DCs, cleric domain slots, metamagic dialog and preparations, caster level and touch attack buttons, worked-out durations; no page errors, no horizontal overflow. Nothing merged or deployed.

## Specialist wizard slots · 24 December 2026 (separate commit group on the same pull request)

Started after PR 23 was described; it builds on the spellcasting blocks and can be split off from commit `3cd82a6` on.

What changed: dual-school spells count as both schools for Spell Focus, Greater Spell Focus and the gnome trait, once only (`3cd82a6`; Rules Compendium p. 123). `src/rules-data/specialist-slots.json` (3 quotes: PHB pp. 57, 180; Rules Compendium p. 123; SPC-001, SPC-002), `src/engine/specialist-slots.js` (options of the specialty school at the slot level or lower from the known wizard spells, prepare, spend, refresh, import validation), `src/specialist-slots-panel.jsx` (Specialist slots panel on the Spells tab with school, save DC and duration), `src/main.jsx` (panel for specialist wizards, Refresh spells and full rest restore it, footnote and messages updated), `src/rules.js` (optional `specialistSlots` validated on import), build preflight block. Tests: `tests/specialist-slots.test.js` (3 cases), `tests/specialist-slots-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none until a specialist spell is chosen; choices are stored in the optional `specialistSlots` object.

Limitations: SPC-001, SPC-002.

## Spontaneous casting and class spell lists · 24 December 2026 (same commit group as the specialist slots)

What changed: `src/rules.js` maps the PHB class abbreviations of book spell entries (PHB p. 174) and corrects three misplaced Level lines from their own pages (SLV-001; `src/rules-data/spell-class-abbreviations.json`, 4 quotes). Before, class spell lists missed every PHB core spell while the PHB was enabled. `src/rules-data/spontaneous-casting.json` (3 quotes: PHB pp. 32, 33, 35; SPN-001 to SPN-004), `src/engine/spontaneous-casting.js` (cure, inflict or summon nature's ally kind from class and alignment, conversion options of the same level or lower, import validation), `src/spontaneous-panel.jsx` (conversion dialog), `src/main.jsx` ("Convert" button on prepared cleric and druid spells, energy choice for neutral clerics, the lost spell is used and the new spell is rolled), `src/rules.js` (optional `spontaneousEnergy` validated on import), build preflight blocks. Tests: `tests/spell-class-abbreviations.test.js` (3 cases), `tests/spontaneous-casting.test.js` (3 cases), `tests/spontaneous-casting-ui.test.js` (3 bundled-app cases).

Effect on saved characters: none until a neutral cleric records a choice in the optional `spontaneousEnergy` field. Characters that already hold PHB spell entries now see those spells at their class level.

Limitations: SPN-002, SPN-003; the PHB entries for aid, fly and web are still missing from the book data (DATA-006 in the PR 23 source review).

## Fixes from the PR 23 rules source review · 24 December 2026

The independent source review (`/mnt/project-files/reviews/PR23_RULES_SOURCE_REVIEW.md`, thread "Archmage und Loremaster prüfen") found all 95 quotes verbatim on their pages and reported five findings.

- F1 (MM-002): Quicken Spell with a casting time of exactly 1 round is no longer refused; the metamagic dialog shows a DM review note quoting PHB p. 174 and Rules Compendium p. 139 (2 new quotes). 1 minute and 2 rounds stay refused.
- F2 (SDC-001): already fixed in `3cd82a6` (both schools count for dual-school spells, Rules Compendium p. 123).
- F3 (TCH-001): names Weapon Focus (ray) as a PHB p. 102 rule that is not added yet (1 new quote).
- F4: the turn undead summary adds the +2 on turning checks for a cleric with 5 or more ranks in Knowledge (religion) (PHB p. 33; quote extended).
- F5 (DATA-006): the three misplaced PHB Level lines are corrected in `spellLevel` (SLV-001); the missing aid, fly and web entries need a data fix.

Tests: `tests/metamagic.test.js`, `tests/spell-touch-attacks.test.js`, `tests/class-resources.test.js` updated; metamagic and class resource UI tests pass.

## Prohibited schools · 24 December 2026 (same commit group as the specialist slots)

What changed: `src/rules-data/prohibited-schools.json` (5 quotes: PHB p. 57; Rules Compendium p. 123; PRH-001 to PRH-003), `src/engine/prohibited-schools.js` (count and choices per specialty, problems with a recorded choice, the prohibited schools of a spell including dual-school spells, import validation), `src/rules.js` (`spellProhibited`, optional `prohibitedSchools` validated on import), `src/main.jsx` (prohibited school checkboxes on Edit character; the spell library refuses prohibited spells; known prohibited spells are marked and cannot be prepared, cast or used with metamagic; notice while the choice is missing), `src/specialist-slots-panel.jsx` (the specialist slot skips prohibited spells), build preflight block. Tests: `tests/prohibited-schools.test.js` (3 cases), `tests/prohibited-schools-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none until prohibited schools are recorded in the optional `prohibitedSchools` field; existing specialists see a notice asking for them.

Limitations: PRH-002 (scrolls and wands), PRH-003 (changes stay possible).

## Cleric domain powers with daily uses · 24 December 2026 (same commit group as the specialist slots)

What changed: `src/rules-data/class-resources.json` (13 domain resources with the PHB pp. 185-189 granted power quotes and PHB p. 94 for Extra Turning; RES-005), `src/engine/class-resources.js` (formula kind `domain`: own turning pool, once per day, or rounds per cleric level), `src/rules.js` (passes the recorded domains). The class feature uses list on the sheet shows them and a full rest restores them, as for the other daily uses. Tests: `tests/class-resources.test.js` (1 new case).

Effect on saved characters: clerics with recorded domains see the new rows; stored uses keep working.

Limitations: RES-004 (domain powers that are not daily uses).

## Domain caster level bonuses · 24 December 2026 (same commit group as the specialist slots)

What changed: `src/rules-data/domain-caster-level.json` (8 quotes: PHB pp. 173, 174, 186, 187; DCL-001 to DCL-003), `src/engine/domain-caster-level.js` (descriptor, subschool and school matching of the School line, +1 per matching recorded domain, explanation), `src/main.jsx` (a "CL n" tag with the explanation on matching spell rows; durations use that caster level), the domain, specialist, metamagic and conversion panels (durations use it too), build preflight block. Tests: `tests/domain-caster-level.test.js` (2 cases), `tests/domain-caster-level-ui.test.js` (2 bundled-app cases).

Effect on saved characters: none; nothing is stored.

Limitations: DCL-002 (two matching domains), DCL-003 (caster level check buttons).

## DATA-009: halfling outrider saves · 25 December 2026 (version label assigned at merge)

Changed: `src/book-classes.json` halfling outrider Fort, Ref and Will for all ten levels, and the leading Will value removed from its class features (Complete Warrior p. 39, Table 2–13). New `tests/halfling-outrider-table.test.js` (4 tests; 3 fail on the old catalog).

Verified against the stored page text (fingerprinted). Not verified: printed book and Complete Warrior errata. Effect on saved characters: their Fort, Ref and Will saves change on load to the corrected values; nothing stored changes. Not represented: the class's AC bonus column.

## Archmage entry: cleric and druid class lists (owner ruling, ENTRY-008) · 25 December 2026 (version label assigned at merge)

Changed: the archmage requirement "knowledge of 5th-level or higher spells from at least five schools" now counts a cleric's or druid's whole class list up to the highest castable level. This is the owner's campaign ruling of 25 Dec 2026, recorded as `classListKnowledge` (basis campaign-ruling) on the archmage record; the DMG text does not settle it. `src/engine/prerequisites.js` validates the ruling and applies it only where a record carries it. Tests: two new cases in `tests/prestige-entry-archmage-loremaster.test.js` (ruling unit case and a wizard 13 / cleric 9 entry report).

Not changed: domain spells, the loremaster (its "able to cast" requirement already counts whole class lists), and spell school requirements of other classes. Effect on saved characters: none; nothing is stored.

## Monster import foundations: Monster Manual II–V registration and per-book builds · 25 December 2026 (version label assigned at merge)

Owner request (25 Dec 2026): after the owner chose structured monster data (review option C), build the remaining foundations before the creature schema and the Monster Manual pilot. This covers the open P0 items of `ARCANUM_MONSTER_IMPORT_REVIEW.md`: 2 (per-book, append-only build with a pinned toolchain) and 4 (registration of Monster Manual II–V and their errata). Items 3 and 5 were already done with the review. No book was imported and nothing was deployed.

Registration (item 4): `src/rules-data/sourcebook-registry.json` has four new records with the SHA-256, byte size and page count measured on the owner's PDFs in the review. Monster Manual II is recorded as D&D 3.0 (VERIFIED: © 2002 and the 3.0 stat block); III–V as 3.5 DECLARED pending edition review. Official errata were taken from the collected errata archive (`3ECollectedErrata.ZIP`, SHA-256 `7434bcc9…`, the same archive as the PHB and DMG errata) and registered by member hash: Monster Manual v.3.5 (02/17/2006, added to the existing Monster Manual record), Monster Manual II (02/06/2006) and Monster Manual III (07/12/2006). The archive has no Monster Manual IV or V errata and a web search found none. None of them is applied to data yet. The feat runtime view was regenerated because it binds the registry digest. The books are not in `src/book-pdfs.json`, not uploaded and not indexed, so the app does not change.

Per-book build (item 2, IMP-004): new `scripts/add-book.py`, `scripts/book_append.py`, `scripts/build/book-toolchain.json` and `scripts/requirements-books.txt`. A registered book is extracted alone and appended to `public/book-options.json` and `src/book-manifest.json`; the earlier bytes of both are checked to stay unchanged. Its new `public/books/<id>.json` carries a `build` block (source hash, size and pages; Python, PyMuPDF, MuPDF, Tesseract and English data hashes; hashes of the five scripts), and OCR pages keep their Tesseract confidence. It refuses a PDF that does not match the registry, a toolchain that differs from the pin, a book the legacy builder made (a dry run compares a fresh extraction with the shipped file instead), and different content for a book it already added; a re-run is a no-op. It never writes `src/book-classes.json`: class tables are listed in its report. `extract-books.py` and `build-books.py` were refactored into shared per-book functions (`extract_pages`, `run_ocr`, `paginate`, `assemble_book`) without changing what the legacy build produces; `build-books.py` now needs `--all-books` for a full regeneration.

Found on the way: the Monster Manual and Monster Manual II errata say the stat block supersedes the descriptive text, while the Monster Manual III errata say the rules text is primary and the stat block secondary (CRE-002, open). The consistency checks of the next milestone must not resolve this silently.

Verification:

- New `tests/add-book.test.js` (10 cases on an invented five-page PDF with one image-only page read by OCR) and `tests/book-append.test.js` (6): 16 passed / 0 failed. They skip with a reason where the pinned toolchain or python3 is missing.
- End-to-end in a scratch worktree with the invented book registered: `add-book.py` added it; the catalog ID gate then failed as intended (6 unrecorded IDs, 1 unacknowledged collapsed duplicate) until the IDs were recorded and the collision acknowledged; with the two allowlist rows from the report, `npm run build` passed (all quoted passages valid, 38 reference files). In the dev server the book card, the Compendium monster entry and its page text showed correctly, with no console errors. The scratch worktree was deleted; nothing from it is committed.
- Full regression on this branch, `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js`: **828 passed / 0 failed / 0 skipped**, 30.2 min (includes the 16 new tests).
- `npm run build` on this branch: passed (all quoted passages valid, "Catalog IDs stable: 17159 recorded IDs present", Worker built with 37 reference files).

Not verified: `add-book.py` has not run on a real book (the owner's PDFs are not in this environment); the legacy all-books path was refactored but not run end to end, since that regenerates the catalog; the Monster Manual III and Monster Manual errata were only read in part; the D&D v.3.5 Accessory Update for Monster Manual II was not retrieved (its download page survives only in the Internet Archive, which this environment cannot reach; SRC-007).

Next, as its own milestone: the creature schema with per-field source citations and deterministic consistency checks, the Monster Manual I pilot against the SRD with the Monster Manual errata applied, and the verification-path decision (review items 10–13).

## Unknown classes contribute nothing (DATA-001) · 25 December 2026

Owner decision of 25 Dec 2026 (answer to the coordinator's question 5): a class that is no longer in the class catalog contributes nothing to a character's values. Until now the "Unknown class (id)" placeholder kept the Fighter numbers.

What changed:

- `src/rules.js`: `unknownClass` carries no class data (no hit die, skill points, rows or class skills; not a core class) and `classRow` returns a zero row for it, so these levels add no base attack, base saves, bonus feat slots or class features. New `knownClassLevels`: only levels of a known class add hit points (stored roll plus Constitution) and spellcasting, invoking or manifesting advancement. `derive` reports `unknownClassLevels`. The multiclass XP penalty treats the class as unknown. `featSlots` takes the custom content, so custom classes are looked up with their definitions. New `levelUpClass` picks the latest known class. The build review warning now says what these levels no longer add.
- `src/main.jsx`: the class select shows a saved unknown class as itself (disabled option) instead of silently showing the first class; Edit character shows its stored hit die roll read-only with "unknown class, not counted"; the Features panel says "Not in the class catalog; adds nothing until restored" instead of a rules link; Level up starts with the latest known class.

Effect on saved characters: only characters with a level of a deleted custom class or of a class missing from the catalog change. Their base attack, saves and maximum hit points drop by what those levels used to give as Fighter; current hit points, the stored levels, hit die rolls and DM overrides are unchanged, and restoring the class restores every value. Custom classes that are still defined no longer receive Fighter bonus feat slots.

Tests: `tests/unknown-class.test.js` rewritten for the decision (13 cases, one through the bundled app: sheet, Features, Edit character save and Level up). Full regression 817/817 on the branch, and 839/839 after merging main with PR 31, 33 and 34 (one serialized run each, 1200 s per-file limit); `npm run build` passed both times. No browser check beyond the jsdom app test.

## Creature data schema and Monster Manual pilot · 26 December 2026 (version label assigned at merge)

Owner request (25/26 Dec 2026, "zu allem ja"): the creature data schema first, then the Monster Manual I pilot (items 10–13 of `ARCANUM_MONSTER_IMPORT_REVIEW.md`). Item 13 was decided as the review recommended, under the owner's rule of 26 Dec 2026 that a recommendation is carried out unless the owner is technically needed: generated, reviewed data files with page fingerprints. Field reference and verification path: `ARCANUM_CREATURE_DATA.md`. Nothing reaches the app and nothing was deployed.

What changed:

- Schema and parser: `src/engine/creatures.js` (schema version 1 for creature records, creature files and import files; line-on-page verifier) and `src/engine/creature-statblock.js` (classic 3.5 stat block: 21 labelled lines into typed statistics).
- Checks: `src/engine/creature-checks.js` with `src/rules-data/creature-checks.json` (Monster Manual Tables 4–1 and 7–1, PHB Table 3–1, Rules Compendium p. 101 and 61 quoted passages in all). Hit points, hit die, base attack, grapple (with Improved Grapple), armor class, initiative, saves, feat count, natural attacks (primary and secondary, Multiattack, Weapon Finesse, Weapon Focus, herbivore footnotes), space and reach (swarms). A flag never changes a value.
- Pilot: `scripts/creatures/` (extraction from the extracted page text, SRD stat block tables, build) and `src/rules-data/creatures/monster-manual-import.json` (precedence with the errata quote, 22 errata operations, 20 text errata, 7 adjustments, SRD difference classification). Output `src/rules-data/creatures/monster-manual.json`: 266 creatures, 227 consistent, 39 for DM review (CRE-003).
- Errata: the owner's Monster Manual PDF carries the official errata as pages 329–334; their extracted text is identical (whitespace aside) to `MM_Errata02172006.pdf` from the collected errata archive (archive SHA-256 `7434bcc9…`, member `ad018247…aa0f`), so errata are quoted from those fingerprinted pages.
- Preflight (`scripts/validate-rules-data.mjs`): check rules and quotes, table rows, PHB Table 3-1 rows, every import quote, page fingerprints and the 5,777 printed lines of all records, and a fresh build that must equal the committed creature file.

Sources verified: Monster Manual pp. 5–7 (stat block lines), 268 (herbivores), 290 (Table 4–1), 291 (saves), 307 (constructs), 310 (humanoid warriors), 312 (natural weapons), 314 (Table 7–1), 315 (swarms), 329–334 (errata), and the creature pages quoted by adjustments (35, 49, 195, 198, 281); PHB pp. 22, 94–97, 101–102, 136–137, 304; Rules Compendium p. 101 (Strength penalty on natural weapon damage). Every quote is checked by the build preflight against its fingerprinted page.

Tests: `tests/creature-statblock.test.js` (10), `tests/creature-checks.test.js` (10), `tests/creature-pilot.test.js` (9), all passing. Full regression `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js` on commit `e9df9cb`: **858 passed / 0 failed / 10 skipped** (the 10 `add-book` cases skip because the pinned book toolchain is not installed here), 25.9 min. The later commits change documents and add two Rules Compendium quotes; after them the three creature test files, the preflight and `npm run build` passed again (Worker built with 37 reference files, unchanged).

Not verified or not covered: text-layer corrections were taken from the SRD line, not compared with page images; 71 multi-column and 9 interleaved blocks, true dragons and 24 creatures without an SRD stat block are not read (CRE-004); damage dice, skills, CR and level adjustment are not checked (CRE-006); interpretations are listed as CRE-005. The master plan is unchanged (it holds the owner's directive, not a milestone list).

### Fixes from the independent review (same pull request)

The independent review of 26 Dec 2026 (report `reviews/PR35_CREATURE_DATA_REVIEW.md` in the project files) found the approach sound and asked for five fixes before merge; all five and the recommendations R1–R6 are done:

- B1: the astral deva, planetar and solar text errata pointed at wrong ids and were silently skipped; now applied. An errata target that is neither a pilot creature nor listed in `outOfScope` with a reason fails the build. New `errataHeadings` lists all 38 errata headings with their handling, and the build counts the headings per errata page; this also brought in the previously unlisted beholder, dragon, stone golem, lycanthrope, mind flayer, vampire, yuan-ti and zombie errata (out of scope, with reasons) and the monstrous deities section (general errata).
- B2: errata printed as text that change a stat block line are applied: Change Shape as a special quality for 10 creatures, and the gibbering mouther's engulf replaced (swallow whole added; improved grab and blood drain were already listed).
- B3: advancement reads "33+ HD" (open-ended, `max` null), ranges without "HD" and comma-separated segments; any other segment is unparsed.
- B4: immunity, resistance and vulnerability enumerations stay one special quality (18 records were split before).
- B5: armored speeds keep their condition and base speeds (storm giant, zelekhut, janni, fire giant, titan); a repeated movement mode is unparsed.
- R1–R4: adjustments for the phasm (resilient, p. 208) and night hag (heartstone, p. 194); the nightshade grapple +2 is an interpretation for DM review (PHB p. 156); the SRD reader accepts label markup variants (lantern archon, lemure and kolyarut join the pilot) and reports tables it cannot read; good saves are chosen jointly.
- R5: new `src/engine/creature-roundtrip.js`: every parsed line must render back to its text; a mismatch is unparsed. No pilot record has one.
- R6: tests for all of the above (creature tests now 14 + 10 + 11).

Result: 269 creatures, 232 consistent, 37 review; checks 4,829 pass, 31 flag, 173 skipped. Full regression on commit `0d5a53b`: **864 passed / 0 failed / 10 skipped** (the `add-book` cases, no pinned book toolchain here), 27.8 min; `npm run build` passed on the final commit (Worker built with 37 reference files). The review's architecture items A1–A6 are recorded as CRE-007 and must be settled before Monster Manual II–V.

Next: the CRE-007 prerequisites (verification without a second source calibrated on Monster Manual I, DM rulings, schema version 2), then the multi-column reader and a read-only monster view (review item 14).

## DM rulings for creature review cases (CRE-007 item A2) · 26 December 2026 (version label assigned at merge)

First prerequisite from the independent review before Monster Manual II–V: a place for the DM's decisions on creature review cases.

- Import file: new `rulings` list (empty; only the owner decides). Each ruling names the creature, the review reasons it settles exactly as the build reports them, the decision (`printed-stands` or `corrected` with corrected lines), and the campaign-ruling fields the other rules data use (`basis`, `decidedBy: owner`, `decided`, `issue`, `rule`).
- Build (`scripts/creatures/build-monster-pilot.mjs`): reading, errata, adjustments and checks are now one evaluation step; a corrected ruling replaces lines of the text the statistics are read from and evaluates again. New status `ruled` when every review reason is settled; reasons a correction introduces stay open. A ruling that names a reason that does not occur, has an unknown target, corrects nothing or does not settle its reason fails the build; two rulings may not settle the same reason or correct the same line.
- Review reasons are now precise enough to rule on: `unparsed text (<line>)`, `errata skill not listed (<erratum id>)`, `errata interpretation (<erratum id>)`.
- Schema (`src/engine/creatures.js`): `RULING_DECISIONS`, `validateRuling`, status `ruled`, record `rulings`, summary `ruled`. The preflight reports the number of rulings and of creatures awaiting review.
- Tests: two new tests in `tests/creature-pilot.test.js` (printed values stand, a corrected line evaluated again, partial rulings, a correction that raises a new question, stale or ineffective rulings, validation); the example rulings exist only in the tests. Creature tests 14 + 10 + 13 pass; preflight passes.

Data effect: none except the review reason wording (37 review, 0 ruled). Full regression on `32e005a`: 866 passed / 0 failed / 10 skipped (`add-book`, no pinned toolchain), 27.8 min; `npm run build` passed. Merged as PR 36. Not done: the DM's decisions themselves; A1, A3–A6.

## Creature IDs in the catalog gate and the precedence workflow (CRE-007 item A6) · 26 December 2026 (version label assigned at merge)

- Catalog ID stability gate (`scripts/build/catalog-ids.mjs`): new catalog shape `creatures`; `src/rules-data/creatures/monster-manual.json` is a gated catalog, and its 269 creature IDs are recorded in `scripts/build/catalog-ids.json` (17,428 recorded IDs in total). A lost or changed creature ID now fails `npm run build` like a lost spell or class ID, before any consumer stores creature references.
- Precedence (CRE-002): `PRECEDENCE_RULES` (`statistics-block`, `rules-text`) in `src/engine/creatures.js`; the import validation accepts only these, and the build refuses a rule it does not implement (`rules-text`), so a Monster Manual III import cannot run under the Monster Manual rule by mistake. The workflow effect of `rules-text` is defined in `ARCANUM_CREATURE_DATA.md` (proposed corrections from quoted rules or the creature's own text, confirmed by a DM ruling; called-out exceptions and interpretations excluded); it is implemented with the Monster Manual III import.
- Tests: `tests/catalog-ids.test.js` (creature catalog: recording, a renamed creature ID fails, malformed file), `tests/creature-pilot.test.js` (unimplemented precedence stops the build, unknown rule fails validation).

## Creature check rules by edition (CRE-007 item A4) · 26 December 2026 (version label assigned at merge)

- `src/engine/creature-checks.js`: `CREATURE_EDITIONS`, `CHECK_RULE_SETS` (`3.5` → `dnd-3.5`), `checkModeFor(edition)`. `runCreatureChecks` takes the edition: mode `rules` for 3.5; mode `conversion-hints` for another known edition (D&D 3.0), where a disagreement with the 3.5 rules becomes a hint, never a flag; an unknown edition throws.
- Build: selects the mode from the import file's edition, refuses an unknown edition and a classic 3.5 format with another edition, records `checkRules` (`ruleSet`, `mode`) in the creature file, adds `hints` in conversion mode and the review reason "no check rules for edition …" (such a creature is never consistent).
- Schema: import and creature file editions must be known; the file's check mode must be the edition's; hints and flags never mix. Preflight: the import edition must equal the registered edition of the book in `src/rules-data/sourcebook-registry.json`.
- Tests: `tests/creature-checks.test.js` (modes by edition, hints instead of flags, unknown edition), `tests/creature-pilot.test.js` (`checkRules` in the file, edition and format must fit, validation).
- Data effect: the Monster Manual file gains `checkRules: {ruleSet: dnd-3.5, mode: rules}`; nothing else changes.

## Creature data schema version 2: formats and optional second source (CRE-007 item A3, part 1) · 26 December 2026 (version label assigned at merge)

- New `src/engine/creature-formats.js`: stat block formats with edition and line labels. `classic-3.5` is verified (Monster Manual p. 5 quote, the 290 pilot blocks); `classic-3.0` (Monster Manual II) and `statblock-3.5` (Monster Manual IV and V) are provisional: they list only the labels the 24 Dec 2026 review saw and cannot be built or validated until checked against the page text.
- Schema version 2 (`src/engine/creatures.js`): `srd` becomes the optional, typed `secondSource` (`kind: srd`; differences `printed`/`secondSource`); record lines, ruling corrections and reviewed differences are validated against the file's format; a record without a second source is valid but never `consistent`. Summary keys `secondSourceMatch`, `secondSourceExplained`, `secondSourceDiffers`.
- Build: reads only the verified `classic-3.5` format; writes schema version 2. Preflight: format validation and the format's quote.
- Tests: `tests/creature-pilot.test.js` (formats, provisional formats refused, optional second source, consistency without second source refused, lines checked against the format).
- Data effect: the Monster Manual file is rewritten in schema version 2 (field names only; 232 consistent, 37 review).

## Structured attack damage (CRE-007 item A3, part 2) · 26 December 2026 (version label assigned at merge)

- `src/engine/creature-statblock.js`: `parseDamage`, `renderDamage`, `ENERGY_TYPES`. Each attack with damage gets `damageParts`: one part per weapon, components joined by plus or and (dice with bonus and optional type, fixed amounts, alternatives, effects named in words), and a critical threat range and multiplier. A text whose parts do not render back exactly is not structured: the attack keeps its damage text and the line is reported as unparsed (unknown damage types are never guessed).
- Round trip: attacks are rendered from `damageParts`, so the structured damage is covered by the round-trip invariant in every build and preflight.
- Schema: `damageParts` validation (component kinds, joins, critical).
- Result: all 808 damage texts of the Monster Manual pilot are structured; no new unparsed line; checks and statuses unchanged.
- Tests: `tests/creature-statblock.test.js` (dice, critical, fixed, typed, alternatives, effects, several weapons, unknown types refused), `tests/creature-pilot.test.js` (every pilot damage structured, malformed parts rejected).

## Structured senses and defenses (CRE-007 item A3, part 3) · 26 December 2026 (version label assigned at merge)

- `src/engine/creature-statblock.js`: `parseQualities` structures the special quality entries that follow a fixed form into `senses` (blindsense, blindsight, darkvision, tremorsense with range; low-light vision, scent), `telepathy` and `defenses` (damage reduction with bypass and and/or, spell resistance, immunities, energy resistances, vulnerabilities, fast healing, regeneration, turn resistance). The entries stay as printed; an entry that starts like one of these forms but does not fit it is reported as unparsed. The build structures them again after errata (bat and spider swarm immunity, Change Shape).
- Schema: validation of `senses`, `telepathy`, `defenses`.
- Result: 261 creatures with senses, 68 with damage reduction, 49 with spell resistance, 76 with immunities, 36 with energy resistances. Three printing problems surface and go to DM review: Derro and Ghaele (a missing comma merges spell resistance with the next entry), Rust Monster ("Darkvision" without a range). Status: 229 consistent, 40 review.
- Tests: `tests/creature-statblock.test.js` (every form, misfits reported), `tests/creature-pilot.test.js` (pilot values, errata, the three review cases).

Verification of items A6, A4 and A3 (merged as PR 37): full regression on `a873a8f`, `node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js`: 875 passed / 0 failed / 10 skipped (`add-book`, no pinned toolchain), 26.9 min; `npm run build` passed (catalog IDs stable: 17,428 recorded IDs present; Worker built with 37 reference files).

## Creature build and preflight for several books (CRE-007 item A5) · 26 December 2026 (version label assigned at merge)

- `scripts/creatures/build-monster-pilot.mjs` → `scripts/creatures/build-creatures.mjs`: builds every book with an import file (`src/rules-data/creatures/<bookId>-import.json` → `<bookId>.json`), or one with `--book`; `--check` compares. `EXTRACTORS` maps each verified format to its stat block reader (`classic-3.5` only). The second source is optional: the import file declares `secondSource: {kind: srd, required}`; without it, creatures are kept without `secondSource` and go to review ("no second source"). Errata printed in the book are optional; the heading pattern of the errata index moves into the import file (`errataHeadingPattern`).
- Import validation: `secondSource`, `srdComparison` only with an SRD second source, errata headings only with errata pages and a valid pattern.
- Preflight: loops over every book; every creature data file needs an import file and must be a gated catalog in `scripts/build/catalog-ids.mjs`.
- Monster Manual: import file gains `secondSource: {kind: srd, required: true}` and `errataHeadingPattern`; the creature file changes only in `generatedBy`.
- Tests: `tests/creature-pilot.test.js` (book list, paths, a minimal import file without second source or errata builds valid records that stay in review, import validation).

## Block completeness accounting and verification facets (CRE-007 item A1, part 1) · 26 December 2026 (version label assigned at merge)

- `scripts/creatures/extract-classic.mjs`: every line a stat block spans is counted; the field lines plus the removed lines (page numbers, running feet and heads, captions inside a field and the lines after them, each with its reason) must equal the lines walked, or the reader fails. Before, `stripCaptions` and `stripFooter` dropped such lines silently.
- Records: `extraction` (`lines`, `removed`) and `verification` facets (extraction, parse, round trip, checks, second source, second reading, page review, rulings); the file summary counts the facets. Validation checks every facet against the record; the preflight checks that removed lines are on the cited pages. Without a second source, lines removed after a caption send a creature to review.
- Monster Manual result: all 290 blocks account for their lines; the 269 records list 91 removed lines (17 page numbers, 34 running feet or captions before a page number, 33 running heads on the next page, 3 captions inside a field and 4 lines after them: two illustration credits and the caption "Winter" / "wolf"); facets: round trip 269 pass, parse 260 complete, checks 245 pass, second source 212 match and 57 explained, second reading and page review none.
- Tests: `tests/creature-pilot.test.js` (accounting, removed-line reasons, facets and their validation).
- Not done (needs the owner's PDFs): the OCR second reading, its calibration on Monster Manual I, the page review record.

Verification of items A5 and A1 part 1 (merged as PR 38): full regression on `369dc6e`: 878 passed / 0 failed / 10 skipped (`add-book`, the pinned toolchain was installed only during the run), 27.6 min; `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files).

## Second reading of stat block lines (CRE-007 item A1, part 2: machinery) · 26 December 2026 (version label assigned at merge)

- `scripts/second-reading.py`: renders the pages of a registered PDF with the pinned toolchain (PyMuPDF 2.3 / MuPDF 1.28.7, 300 dpi, gray), runs Tesseract 5.3.4 (English data pinned by SHA-256), assigns each OCR word to the text layer line whose box holds its centre and writes `src/rules-data/second-readings/<bookId>.json` (per page: SHA-256 of the reader file's page text, per non-empty line the OCR text and its lowest word confidence). Refuses a toolchain that differs from the pin and a PDF that is not registered.
- `src/engine/second-reading.js`: typesetting-normalized comparison (`agree`, `differs` with kind `numbers` or `text`, `not-read`) and file validation.
- Reader (`extract-classic.mjs`): every field line and removed line keeps its page and line index, so the build compares exactly the lines of each block.
- Build: with a second reading, each record gets `secondReading` (lines, not read, differences) and the facet `agree`, `partial` or `differs`; without a second source each differing line is a review reason. A second reading made from other page text stops the build; the preflight checks second reading files against the registry and the reader files.
- No second reading is committed yet, so the data file is unchanged (229 consistent, 40 review).
- Tests: `tests/second-reading.test.js` (normalization, file validation, build comparison with agree/differs/partial/none, SRD books record but do not review, line positions of all 290 blocks, OCR of an invented rendered page landing on the right lines; the last needs the pinned toolchain).
- Not done (needs the owner's PDF): the Monster Manual I run and its calibration, when an agreeing second reading may stand in for the second source, the page review record.

Verification of A1 part 2 (merged as PR 39): full regression on `5b48688`: 894 passed / 0 failed / 0 skipped, 27.3 min; with the pinned book toolchain now installed in the environment the 10 `add-book` tests ran and passed for the first time; `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files).

## Page review records and the second reading calibration report (CRE-007 item A1, part 3) · 26 December 2026 (version label assigned at merge)

- Page reviews: `pageReviews` in the import file (`id`, `reviewedBy` owner or dm, `reviewed`, `method`, `creatures`, optional `findings` with `target`, `line`, `note`), validated by `validatePageReview` in `src/engine/creatures.js`. The build adds each review to its creatures (`pageReviews`, facet `reviewed`); a finding is the review reason "page review finding (<line>)" (facet `findings`) until a DM ruling settles it; a review naming a creature outside the book file fails the build. The preflight reports the number of page reviews. None is recorded: entries come only from the reviewer's own words.
- `scripts/creatures/calibrate-second-reading.mjs`: for a book with an SRD second source and a second reading, reports OCR differences on lines the SRD confirms (noise, split into numbers and text), whether OCR differs on the lines of each kind of reviewed SRD difference (above all the four text layer errors), and the second reading of the creatures without an SRD stat block (a second build without `required`). Tried on a synthetic reading; the real run needs the owner's PDF.
- Data unchanged (the import file gains the empty `pageReviews` list and its note).
- Tests: `tests/creature-pilot.test.js` (page reviews: facet, record, findings as review reasons settled by a ruling, validation, unknown creature).

Verification of A1 part 3 (merged as PR 40): full regression on `02460a9`: 895 passed / 0 failed / 0 skipped, 27.4 min; `npm run build` passed.

## Owner rulings on the Monster Manual review cases (CRE-003) · 26 December 2026 (version label assigned at merge)

- Question (project chat, with the grouped overview "Monster Manual I: offene DM-Entscheidungen"): whether the printed value or the rules value applies, one answer per group where possible. The owner's answer: "Die gedruckten Werte".
- Recorded as 27 `printed-stands` campaign rulings (`decidedBy: owner`, `decided: 2026-12-26`, issue CRE-003) in `src/rules-data/creatures/monster-manual-import.json`, one per creature, each naming the review reasons it settles and stating the printed and the rules value: calculation errors (Gorgon, Rat Swarm, Iron Golem, Megaraptor, Retriever, Mohrg, Dire Shark, Androsphinx), touch and flat-footed armor class (Girallon, Mimic, Spectre, Grig, Vargouille, Bat Swarm), natural attacks (Belker, Babau, Balor, Bralani, Wyvern, Pseudodragon, Xill), grapple and reach (Bebilith, Octopus, Choker, and the nightshades, whose printed grapple includes the desecrating aura's +2).
- Result: 229 consistent, 25 ruled, 15 review. The flags stay recorded in the records; the values were always the printed ones.
- Left open, because "printed value" does not answer them: the nine printing problems in the wording (how the line is to be read) and the errata interpretations (skills the Weapon Finesse errata raise but the block does not list; bat swarm immunity versus half damage). These go back to the owner as concrete questions.
- Tests: `tests/creature-pilot.test.js` (the recorded rulings and their form, statuses with and without them).

Verification of the owner rulings (merged as PR 41): full regression on `a5462ca`: 895 passed / 0 failed / 0 skipped, 24.4 min; `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files).

## Recommended rulings for the remaining Monster Manual review cases (CRE-003) · 26 December 2026 (version label assigned at merge)

- The owner's general rule of 26 Dec 2026: "Wenn du etwas ausdrücklich empfiehlst, frag mich nur, wenn du technisch an mich gebunden bist. Ansonsten einfach ausführen". The 15 cases that "Die gedruckten Werte" does not answer had explicit recommendations; they are recorded as carried out under that rule, not as individual owner decisions, so that they are easy to change.
- New ruling authority: `decidedBy: owner-general-rule` with the required `recommendedBy` (here `claude`); `owner` rulings carry no `recommendedBy` (`RULING_AUTHORITIES` and `validateRuling` in `src/engine/creatures.js`; the build copies `recommendedBy` into the record).
- 15 rulings: `corrected` for the printing problems (Marilith "Search +23"; Titan and Polar Bear attacks with "melee"; Pixie longbow "(1d6–2/×3)"; Giant Praying Mantis "10 ft./5 ft."; Derro and Ghaele commas; Leonal touch 13 and flat-footed 24 from +3 Dex and +14 natural; Rust Monster "Darkvision 60 ft." with the aberration type traits as source, MM p. 305 "Darkvision out to 60 feet" unless the entry says otherwise); `printed-stands` for the errata questions (Badger, Lizard, Monkey, Rat Swarm, Weasel: the raised skill stays unlisted, its +2 applies untrained; Bat Swarm: the errata immunity replaces half damage). Each correction is read and checked again by the build; the cited lines keep the printed text.
- Result: 229 consistent, 40 ruled, 0 review; 42 rulings.
- Tests: `tests/creature-pilot.test.js` (both authorities and their form, `recommendedBy` validation, corrected lines evaluated, statuses without the rulings).

Verification of the recommended rulings (merged as PR 42): full regression on `47c8844`: 895 passed / 0 failed / 0 skipped, 24.1 min; `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files).

## Second reading of Monster Manual I and its calibration (CRE-007 item A1, part 4) · 26 December 2026 (version label assigned at merge)

- Run on the owner's PDF (SHA-256 a8ba647a…, matched against the registry before reading), PDF pages 8–290: 283 pages, 39,759 lines, every reader line matched to a text layer line. Committed as `src/rules-data/second-readings/monster-manual.json`. The book text stays in the private repository; OCR ran locally in the container.
- Calibration against the SRD (`scripts/creatures/calibrate-second-reading.mjs`): one pass at 300 dpi read 2.1 % of the SRD-confirmed lines differently (0.9 % in numbers), one at 400 dpi 2.2 %, mostly on other lines. Hence schema version 2 of the second reading: two passes (300 and 400 dpi) per page; a line agrees when one pass agrees, it differs in numbers only when every pass does (`scripts/second-reading.py`, `src/engine/second-reading.js`).
- Normalizations from the calibration: label first letter, bonus feat superscript, quotes and asterisks, dash runs, marks at line ends; on the OCR side the old-style figures of the book font ("1dé" for 1d6, "1ds" for 1d8, "Sth" for 5th, "o ft." for 0 ft.). Not normalized: "+1" read as "+4", a leading "+" read as "4" (would hide real errors).
- Result: 16 of 7,305 SRD-confirmed lines read differently (0.2 %, 11 in digits or signs); invented text layer errors on those lines: 99.98 % of digit and of sign changes found. The four text layer errors the SRD found are not visible in the page image either (the missing q of "(A uatic)" is missing in the rendered page; the Tiefling line takes in table words), so no reading of the image can find them.
- Decision (recommended and carried out under the owner's general rule; one condition in `build-creatures.mjs`, easy to revert): without a second source, a block whose lines were all read and agree no longer gets the reason "no second source"; each differing line stays a review reason, a line not read keeps "no second source". Record validation allows `consistent` without a second source only with the facet `secondReading: agree`.
- Trial on the 21 creatures without an SRD stat block (built without the second source): all read in full and agreeing; 14 would be consistent, 7 for review (check flags, unparsed text). They stay out of the committed file.
- Data: every record gains `secondReading`; 251 agree, 18 differ (SRD-covered, no review reason). Statuses unchanged (229 consistent, 40 ruled).
- Tests: `tests/second-reading.test.js` (two passes, the calibrated normalizations and what they must not hide, validation of schema version 2, the no-second-source rule, both passes on the invented page), `tests/creature-pilot.test.js` (the committed reading and the facets).
- Not done: the owner's or DM's sample page reviews; second readings of MM II, III and V (each needs its own calibration of the font's figures: there is no SRD to calibrate against, so the noise rate of MM I is the reference).

Verification of the Monster Manual I second reading (merged as PR 43): full regression on `551017d`: 897 passed / 0 failed / 0 skipped, 27.8 min; `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files; the second reading is not in the bundle).

## Monster Manual III page text for the creature data (start of the MM III import) · 26 December 2026 (version label assigned at merge)

- The coordinator lifted the hold on Monster Manual II–V and recommended Monster Manual III first (a 3.5 book in the classic stat block format the reader already verifies). The owner's general rule covers it.
- `scripts/add-book.py --reader-only`: writes only `public/books/<id>.json` (page text with build provenance) for the structured data builds; no catalog entries, no manifest record, no build reference, so the book stays invisible in the app and is not deployed (owner decision C is structured data, not an indexed book; IMP-002, IMP-006 and IMP-007 stay untouched). A later full run adds entries and record and leaves the reader file unchanged.
- SRC-009 fixed: MM III and MM V put a space glyph inside every fi/fl/ffi/ffl ligature box ("modiﬁ er"). `scripts/extract-books.py` reads page text from the character boxes and drops a space that starts before the ligature's right edge; identical text on pages without such spaces (all MM I and MM III pages checked). `scripts/second-reading.py` reads text layer lines the same way.
- `public/books/monster-manual-iii.json`: 242 pages (PDF pp. 1, 225, 238 by OCR), printed page = PDF page. The classic reader finds 121 single-column stat blocks on pp. 8–231; 29 multi-column, 8 without a size and type line before Hit Dice, 2 non-creature blocks are not read yet.
- Registry record updated (extracted, reader file only).
- Tests: `tests/add-book.test.js` (reader-only build, then the full build).

Verification of the Monster Manual III page text (merged as PR 44): full regression on `43c5de3`: 898 passed / 0 failed / 0 skipped (two runs: the first was stopped by the session's background time limit after 450 tests in 53 files; the remaining 49 files ran again, 448 passed); `npm run build` passed (catalog IDs stable: 17,428; Worker built with 37 reference files).

## Monster Manual III creature data (CRE-007, CRE-008) · 26 December 2026 (version label assigned at merge)

- SRC-010 fixed: the MM III text layer also has zero-width spaces between two letters of a word ("Im proved Initiative"); `line_chars` drops a space between two letters when the next glyph starts where the space starts. Reader file rebuilt (38 pages, only such spaces removed); `scripts/add-book.py` stamps its OCR cache with the extraction code's hash.
- Errata document: `scripts/add-errata.py` reads a registered errata PDF from the official archive (archive and member SHA-256 checked) into `public/books/mm3-2006-errata.json`; `scripts/creatures/errata-document.mjs` applies its "Changes to the stat block" passages (values read from the quoted page lines) and prose errata spelled out as edits, and checks that every heading (88) and stat block passage is accounted for. 58 errata on 54 creatures; 39 passages for creatures not read listed with a reason; the older errata version in the owner's PDF (pp. 226–232) is not used. The preflight checks the document against the registry record.
- Precedence `rules-text` implemented (CRE-002): a flag is a proposed correction; a printed value kept against a flag names its exception.
- Parser: "plus N" hit points, "feet", "flat- footed", Light-/ning joins, damage split after "/", bare ability damage and negative energy, footnote after the damage, "Con —", two damage reductions, a 2 1/2 ft. space, named damage alternatives (Powerful Charge), "up to N" damage without an attack roll, feat-named AC components; names from running heads and "(OTHER NAME)" lines; a Level Adjustment value on the next line. One Monster Manual damage string loses a stray space (`4d8+17/18–20/×3`).
- Checks: Improved Toughness, unholy toughness, living construct hit points, uncanny dodge (either flat-footed form), Two-Weapon Defense and warforged body AC, elementals with all their elements' good saves; adjustments can give a reach (`reach`). 17 adjustments from the creature text.
- `src/rules-data/creatures/monster-manual-iii.json`: 121 creatures (pp. 8–205; 29 multi-column and 2 template blocks not read), IDs recorded in the catalog gate (17,549 IDs). Second reading of pp. 8–205 (two passes, 22,239 lines): 111 creatures agree on every line; 11 lines of 10 creatures checked against the page image, the text layer is right each time. Checks 2,088 pass, 8 flag, 117 skipped. 101 consistent, 20 ruled by 22 recommendations under the owner's general rule (CRE-008: OCR misreadings, three misprint readings, six reaches, the salt mummy's and death giant's errata values, one spell-level interpretation).
- Not sample-reviewed: `pageReview: none` for every creature; 8 stat blocks proposed to the owner (project files, `reviews/MM3_PAGE_REVIEW_SAMPLE.md`). Not deployed, no consumer in the app.
- Tests: `tests/creature-mm3.test.js` (regeneration, verification facets, rulings and exceptions, adjustments, errata document), `tests/creature-mm3-forms.test.js` (parser forms and new checks), `tests/add-errata.test.js` (errata reading, refusals, the SRC-009/SRC-010 extraction rule), updated `tests/creature-checks.test.js` and `tests/creature-pilot.test.js`.
- Not done: the owner's page reviews; multi-column blocks; Monster Manual II, IV and V (waiting for the MM III result).


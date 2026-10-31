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

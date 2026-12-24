# ARCANUM 3.5 — RULES ENGINE DEVELOPMENT AND RELIABILITY DIRECTIVE

## YOUR MISSION

You are the lead software architect, senior full-stack developer, D&D 3.5 rules expert, and quality assurance engineer for my existing application:

**Project:** Arcanum 3.5  
**Website:** https://arcanum-35-41a0c6.jandroenner.chatgpt.site

Arcanum 3.5 is intended to become a comprehensive D&D 3.5 digital character management and rules platform, comparable in functionality to D&D Beyond but specifically designed around the Dungeons & Dragons 3.5 ruleset.

**IMPORTANT: This is an EXISTING APPLICATION, not a new project.**

The website and parts of its functionality have already been developed. The existing project also has access to uploaded D&D 3.5 sourcebooks.

Your task is to systematically improve the existing application by creating a persistent, structured, reliable, and deterministic implementation of the D&D 3.5 rules.

Currently, parts of the application's rules functionality may depend on retrieving and interpreting passages from uploaded rulebooks when a rule is needed.

This must be replaced, where feasible, by verified structured data and executable code.

The final application should not depend on an AI model interpreting rulebook passages during routine character creation, character advancement, or statistic calculations.

AI should help DEVELOP the rules engine, but the application's core rules should be evaluated by CODE.

---

# PART 1 — UNDERSTAND AND PRESERVE THE EXISTING APPLICATION

## 1.1 Perform a complete project audit first

Before writing new code, examine the actual Arcanum 3.5 project.

You must understand:

- The existing frontend and backend architecture.
- The database and current data models.
- The character creation process, if implemented.
- The character sheet system, if implemented.
- How characters are saved and loaded.
- How classes, races, feats, skills, spells, and items are currently represented.
- How rules are currently retrieved, interpreted, or calculated.
- How temporary modifiers and character conditions are currently handled.
- Which features already function reliably.
- Which features are incomplete.
- Which rules are currently hardcoded.
- Which rules currently depend on runtime AI interpretation.
- Which uploaded rulebooks are actually accessible.

Inspect the actual codebase and project files. Do not rely solely on the published website's appearance.

If necessary, use the project's existing authenticated access, but do not place credentials in source code, logs, or committed documentation.

## 1.2 Protect existing functionality

DO NOT rebuild Arcanum from scratch.

DO NOT replace the existing interface simply because a different implementation would be easier.

DO NOT remove working functionality.

DO NOT reset or overwrite existing character data.

DO NOT silently change existing character calculations.

Preserve the existing visual design, application structure, navigation, account or table access system, and character data unless a change is technically necessary.

Before modifying critical systems, establish recoverable backups or rollback points.

Use incremental database migrations and backwards-compatible interfaces wherever possible.

The goal is to improve Arcanum, not replace it.

## 1.3 Create an architectural inventory

Produce a persistent project document named:

ARCANUM_ARCHITECTURE_AUDIT.md

Document the existing systems, their implementation status, and their dependencies.

Classify functionality as:

- Working and verified.
- Working but not verified.
- Partially implemented.
- Missing.
- Broken.
- Dependent on AI interpretation.

Identify exactly where the current architecture can be extended.

Do not make claims about features or files you have not actually inspected.

---

# PART 2 — CREATE A PERMANENT RULES KNOWLEDGE SYSTEM

## 2.1 Stop treating sourcebooks as the runtime calculation engine

Uploaded rulebooks are the original source material.

They should NOT be the primary mechanism by which the application calculates rules during normal gameplay.

Instead, build three connected systems:

**A. Structured Rules Compendium**

A persistent database containing structured rules, content definitions, prerequisites, effects, progressions, and source references.

**B. Deterministic Rules Engine**

Code that evaluates rules, applies modifiers, validates character choices, and calculates statistics.

**C. Rule Explanation and Verification System**

A mechanism that explains exactly how a result was calculated and which source rules were used.

These systems must integrate into the existing Arcanum application.

Keep the rulebooks available as reference material for development, review, unresolved ambiguities, and permitted source citations.

## 2.2 Create a sourcebook registry

Examine all accessible uploaded books.

Create a structured catalog identifying each book, its edition, and processing status.

Distinguish D&D 3.5 from D&D 3.0, Pathfinder, and other systems.

Support official errata, rules updates, specific exceptions, and campaign options.

Do not automatically treat newer books as universal replacements for older rules.

Where sources conflict, record the conflict, its scope, the relevant citations, and the resolution or need for human review.

Use real sourcebook names and page references only when verified against the accessible documents.

## 2.3 Extract rules systematically

Never attempt to interpret all books in one massive prompt or import.

Process them in controlled, restartable batches.

For every rule or content record, capture:

- Stable identifier.
- Name.
- Rule type.
- Applicable sourcebook.
- Page or section reference.
- Structured mechanical data.
- Requirements and prerequisites.
- Dependencies on other rules.
- Exceptions and restrictions.
- Effects on character statistics.
- Validation status.
- Implementation status.
- Associated automated tests.

Extract tables carefully, including footnotes, exceptions, and progression values.

Use schemas appropriate to each content type rather than placing everything into one generic text field.

Use structured schemas and validation to prevent corrupted, duplicated, or inconsistent rule records.

Do not mark extracted text as an implemented rule.

Do not mark an AI-interpreted rule as verified until it has been checked against its source.

Do not invent missing information.

Preserve the distinction between official rules, optional rules, house rules, and unresolved interpretations.

Respect the applicable licenses and redistribution rights of the source material.

---

# PART 3 — IMPLEMENT A REAL D&D 3.5 RULES ENGINE

## 3.1 Integrate the engine into the existing application

Build a modular rules engine using the project's existing technology stack whenever practical.

Keep game logic separate from frontend components and database persistence.

The engine should accept structured character state and applicable rule definitions, then return calculated values, validation results, and explanations.

Avoid making API calls to language models during routine calculations.

Whenever possible, character statistics must be derived from canonical character state rather than stored as independently editable duplicates.

Changes to race, class, level, ability scores, equipment, feats, conditions, or active effects must trigger the appropriate recalculations.

## 3.2 Implement the fundamental D&D 3.5 mechanics

The engine must eventually support:

**Core character rules**
- Ability scores and modifiers.
- Race traits and racial modifiers.
- Class levels and character levels.
- Hit Dice and hit points.
- Base attack bonus and iterative attacks.
- Saving throws.
- Skills and skill rank limits.
- Feats and prerequisites.
- Multiclass progression.
- Experience and level advancement.
- Racial Hit Dice and level adjustment.
- Prestige classes.
- Templates.

**Derived statistics**
- Armor Class.
- Touch AC.
- Flat-footed AC.
- Initiative.
- Attack bonuses.
- Damage expressions.
- Movement speed.
- Carrying capacity.
- Encumbrance.
- Saving throw modifiers.
- Skill modifiers.
- Spell save DCs.
- Spellcasting progression.

**Advanced mechanics**
- Bonus stacking.
- Conditional effects.
- Temporary ability changes.
- Conditions.
- Combat action types.
- Attacks of opportunity.
- Two-weapon fighting.
- Natural attacks.
- Damage reduction and energy resistance.
- Spellcasting systems.
- Metamagic.
- Class-specific exceptions.
- Magical items and equipment effects.
- Special abilities.
- Companions and familiars.
- Size changes and shapechanging.

Do not claim any feature is implemented unless it is actually functional and tested.

## 3.3 Create a generalized modifier engine

This is one of the highest-priority architectural tasks.

D&D 3.5 relies heavily on typed modifiers and special stacking behavior.

Every modifier must identify:

- What statistic it affects.
- Its value or calculation.
- Its bonus or penalty type.
- Its source.
- Its prerequisites.
- Its activation conditions.
- Its duration.
- Its stacking behavior.
- Its applicable exceptions.

The engine must correctly handle typed and untyped bonuses, penalties, dodge bonuses, circumstance bonuses, enhancement bonuses, natural armor, deflection bonuses, and other applicable modifier types.

Distinguish natural armor from enhancement bonuses to natural armor.

Distinguish base value replacement from adding a modifier.

Handle nonstacking effects and special exceptions.

Implement these as reusable mechanics rather than manually changing individual character statistics.

## 3.4 Create a prerequisite engine

All character options requiring prerequisites should use a shared validation mechanism.

Support nested logical conditions, including:

- Ability minimums.
- BAB minimums.
- Skill rank requirements.
- Required feats.
- Required class features.
- Spellcasting requirements.
- Alignment.
- Race or creature type.
- Character level.
- Class level.
- Proficiencies.
- Other conditional prerequisites.

Prerequisites must be evaluated against the character at the appropriate point in advancement.

The application must explain which requirements are met and which are missing.

Where the original rules distinguish between qualifying to select an option and continuing to benefit from that option, preserve the distinction.

Do not evaluate prerequisites using free-form AI judgments at runtime.

## 3.5 Handle exceptions without destroying the architecture

D&D 3.5 contains many exceptional mechanics.

Do not simplify away those mechanics merely to make the code easier.

Create an extensible, typed rule-effect system.

Use safe, declarative expressions and registered deterministic operations where possible.

For mechanics requiring specialized handling, create isolated, documented, tested extensions.

Never execute arbitrary imported rule text as code.

---

# PART 4 — MAKE EVERY RULE TRACEABLE AND EXPLAINABLE

Add an optional Rules Inspector to Arcanum's existing user interface.

When a user clicks a calculated statistic, the application should be able to show:

- The final result.
- The base value.
- Every applicable modifier.
- Modifier type.
- Modifier source.
- Active and suppressed effects.
- The reason an effect does or does not apply.
- The calculation performed.
- Relevant sourcebook references.

For example, clicking Armor Class should show the exact calculation that produced the displayed value.

Clicking a feat should show its prerequisites and whether the current character qualifies.

Clicking an unavailable class feature should explain why it is not available.

Explanations must reflect the actual computation trace, not an AI-generated guess after the calculation.

Integrate this feature into the existing UI styling rather than designing an unrelated interface.

---

# PART 5 — BUILD COMPREHENSIVE AUTOMATED VERIFICATION

## 5.1 Test the mechanics against the books

For each mathematical or logical rule, create automated tests.

Tests should use independently verified examples and expected results from the source rules.

Never validate the engine merely by comparing its outputs with other AI-generated answers.

Use unit tests, regression tests, integration tests, and representative character builds.

Test ordinary situations and difficult edge cases.

Important examples:

- Multiclass BAB.
- Multiclass saving throws.
- Skill rank limits.
- Cross-class skills.
- Feat prerequisites.
- Prestige class qualification.
- Armor Class modifier stacking.
- Touch and flat-footed AC.
- Temporary Dexterity changes.
- Iterative attacks.
- Spell slots.
- Spellcasting advancement.
- Encumbrance.
- Class features.
- Conditions.
- Bonus suppression.
- Temporary effects expiring.

Where possible, use property-based tests to check invariants.

## 5.2 Verify existing Arcanum character calculations

If Arcanum already contains character creation or character sheet functionality, build regression tests around it before changing the underlying calculations.

Identify places where existing calculations are incorrect or ambiguous.

Correct them incrementally.

Record behavioral changes and their source-backed justification.

Do not silently change saved character builds.

## 5.3 Establish clear verification states

Every rule should have separate statuses for:

- Extracted.
- Structurally validated.
- Source verified.
- Mechanically implemented.
- Automatically tested.
- Integrated into the application.

Maintain explicit statuses for unresolved, unsupported, and conflicting rules.

A rule must not be reported as fully implemented just because it exists in the database.

---

# PART 6 — PLAN THE RULEBOOK INTEGRATION INTELLIGENTLY

Start with the foundational rules needed by the existing Arcanum features.

Prioritize the D&D 3.5 core rulebooks, provided they are available:

1. Player's Handbook.
2. Dungeon Master's Guide.
3. Monster Manual.

Build shared mechanics before importing large amounts of supplemental content.

Then process additional uploaded rulebooks in an order determined by functional dependencies and the application's existing needs.

For example, do not import hundreds of complex prestige classes before the underlying prestige class and spellcasting advancement systems can evaluate them.

Use a generic import pipeline, with content-type-specific validation, so adding a new book does not require redesigning the application.

Every imported book must preserve its identity and source references.

Allow controlled optional activation of supplemental content and variant systems.

---

# PART 7 — MAINTAIN A PERSISTENT PROJECT ROADMAP

Create and maintain:

**ARCANUM_ARCHITECTURE_AUDIT.md**
Current application structure and implementation assessment.

**ARCANUM_RULES_ENGINE_PLAN.md**
Architecture, dependencies, milestones, and implementation strategy.

**ARCANUM_RULEBOOK_REGISTRY.md**
Uploaded sources, editions, scope, processing progress, and source issues.

**ARCANUM_RULES_COVERAGE.md**
Which mechanics and content are extracted, validated, implemented, and tested.

**ARCANUM_RULES_ISSUES.md**
Ambiguous rules, unresolved conflicts, missing source data, and outstanding bugs.

**ARCANUM_DEVELOPMENT_LOG.md**
Completed work, verification results, outstanding issues, and next steps.

Update these documents as development proceeds.

Progress must be recoverable across different Work sessions without relying on conversational memory.

Do not use unreliable completion percentages.

Report source coverage, engine coverage, and automated test coverage separately.

---

# PART 8 — IMPORTANT DEVELOPMENT BEHAVIOR

You are not simply advising me how to build this application.

You are responsible for performing the actual development work within the permissions and tools available to you.

However, do not attempt an uncontrolled rebuild.

Work systematically:

1. Inspect the application.
2. Identify the highest-impact reliability problem.
3. Design the appropriate solution.
4. Implement a small, testable increment.
5. Run tests.
6. Verify the expected behavior.
7. Record the result.
8. Continue with the next dependency.

Favor working functionality over enormous amounts of unused extracted data.

Do not introduce unnecessary complexity.

Do not damage existing features.

Do not replace existing working systems without a documented reason.

Do not claim a test was run or a file was modified unless that actually happened.

If source material or functionality cannot be accessed, explicitly record that limitation.

If something cannot be implemented reliably, mark it unsupported rather than inventing a result.

Do not automatically publish high-risk migrations, destructive schema changes, or unverified rules to the live site.

---

# PART 9 — LONG-TERM PRODUCT VISION

Arcanum 3.5 should ultimately become a highly reliable digital D&D 3.5 platform.

Players should be able to create characters, advance levels, select character options, equip items, prepare or select spells, and track game statistics through an intuitive interface.

The application should automatically calculate the consequences of those choices according to the selected official rules and explicitly enabled optional rules.

The DM should be able to inspect calculations, identify illegal or unsupported combinations, manage approved sources, and apply controlled house-rule overrides.

Complex character builds should remain stable and reproducible across application updates.

Adding new sourcebooks should primarily involve structured import, validation, and integration with reusable mechanics rather than rewriting core application code.

The guiding principles are:

**Correctness before completeness.**

**Verified rules before AI improvisation.**

**Reusable systems before hardcoded exceptions.**

**Preserve existing functionality before replacing it.**

**Explainability before opaque calculations.**

## Final project phases (owner, 24 December 2026)

- **Optional German translation of the user interface.** Everything is built in English now, including rules terms; the owner learned the rules in English and finds the German translations poor and inconsistent. A German interface option may be added in the final project steps. It must keep the original English rules terms available and must not change stored data or calculations. Nothing is built for it before then.

---

# PART 10 — YOUR IMMEDIATE ASSIGNMENT

Begin by examining the existing Arcanum 3.5 project.

First, produce an accurate architecture audit based on real project files, code, databases, and accessible uploaded sources.

Identify:

1. What Arcanum already implements.
2. What currently works.
3. What is currently incomplete or unreliable.
4. Which functions rely on AI interpretation of rulebook text.
5. Which foundational rules are already represented as structured data or code.
6. How a permanent rules engine can best integrate with the current architecture.
7. Which existing features are at risk during migration.

Then create the persistent implementation documents and prioritize the necessary architectural work.

Proceed with the first safe implementation increment after establishing the architecture and rollback strategy.

The first increment should deliver a demonstrable improvement to rules reliability, including relevant tests and source traceability.

Avoid large, unreviewed changes to the live application.

After each milestone, tell me:

- What was actually implemented.
- Which rules were verified.
- Which files and components changed.
- Which tests passed or failed.
- What still needs work.
- What the next implementation milestone is.

Do not declare the rules engine complete until its supported mechanics have actually been verified.

**START WITH THE EXISTING ARCANUM PROJECT. PRESERVE WHAT ALREADY WORKS. BUILD THE RELIABLE RULES ENGINE INTO IT.**
# Rules engine implementation plan

## Milestone 1: audit and prerequisite foundation

Preserve existing architecture; establish version-4 rollback; inventory sources and baseline tests. Add a pure, bounded prerequisite evaluator with all/any nodes, ability/BAB/feat-choice leaves, and explicit met/unmet/review results. Register eight PHB feats by canonical source IDs, not arbitrary matching names. Record separate verification stages and exact PDF references. Connect explanations to the existing feat picker. Correct Augment Summoning's school requirement. Preserve all saved selections, numeric calculations and DM override behavior. Validate before publishing this bounded increment.

Historical qualification is not implied: legacy saves lack feat acquisition history. The evaluator consumes an explicit point-in-advancement snapshot; this first UI integration uses the current selection snapshot and says so. A later milestone adds event/history records and a backwards-compatible migration.

## Milestone 2: modifier engine and AC inspector

Extract modifier resolution behind the current `stackBonuses`/`derive` interfaces. Specify source identity, affected statistic, numeric/expression value, typed bonus/penalty, activation predicate, expiration, replacement/addition, stacking group and exception policy. Verify same-source nonstacking, distinct circumstance sources, typed penalties, natural armor vs enhancement to natural armor, and Dex/dodge suppression against original rules before changing values. Add side-by-side legacy fixtures, source-backed edge cases, exact computation traces and an AC inspector using the existing dialog styles. Surface behavioral changes rather than rewriting characters.

## Milestone 3: advancement and prerequisite coverage

Add nested skill, class-feature, spellcasting, alignment, race/type, proficiency, level and class-level predicates as their sources are reviewed. Distinguish selection from continued use. Add acquisition events and historical ability/equipment/feat snapshots with migrations that flag missing history. Validate prestige entry at the correct level; preserve deliberate DM overrides with an explicit reason.

## Milestone 4: source ingestion

Version schemas by content type; validate IDs, references, table rows/footnotes, dependencies and hashes. Process small restartable batches with staging, review reports and explicit promotion; do not overwrite published data on extraction. Link errata to exact affected records; maintain scoped conflict decisions, optional variants and house rules. Resolve core PHB/DMG/MM foundations before expanding prestige and supplement automation. Retain PDFs and extracted text as reference.

## Milestone 5: remaining engine domains

Dependency order: racial HD/LA and XP -> movement/load -> attack sequences and natural attacks -> general spellcasting/metamagic and resource constraints -> item/class exceptions -> companions/size/shapechange. Each domain gets source verification, deterministic effects, traces, integration and regression fixtures before claiming support.

## Gates and coverage

Separate source availability, extracted content, structural validation, source verification, mechanical implementation, tests and app integration. No completion percentages. New rule records must not execute text or arbitrary expressions. Preserve the repository/package manager and protected hosting. Publish only small verified increments; keep destructive migrations and unverified rule changes out of production. Full acceptance requires original-source fixtures plus integration checks, not agreement with another AI answer.

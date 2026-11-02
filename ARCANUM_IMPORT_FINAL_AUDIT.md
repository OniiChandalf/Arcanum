# Arcanum 3.5 — Version 21D independent final import audit

Review date: 1 November 2026. Implementation examined: `48523a72a0c0c8a58c193a2bf826fd2ee6f25583`.

Current correction status: Version 21E corrected F06/F08 and Version 21F corrected F01/F02/F03/F05. The Version 21G addendum records source-lineage/original-byte and manifest corrections for F04/F07. Recovery verification below freshly passes all 39 independent assertions, but its complete regression is **460 passed / 2 failed**. Current full-regression validation is therefore blocked. Original findings and measurements remain historical evidence; neither runtime nor bulk-import readiness follows from remediation test results.

## Executive decision

| Release decision | Result |
| --- | --- |
| A. Version 22 runtime adapter | **NOT READY — CORRECTIONS REQUIRED** |
| B. Large-scale rulebook imports | **NOT READY — ADDITIONAL VALIDATION REQUIRED** |

Versions 21A–21C materially improved the importer. The original sixteen acceptance tests pass, and the original lost-update and forged-approval attacks were not reproduced. However, new cross-component tests demonstrate that valid signed history can coexist with broken current reference resolution, missing projection identities, weakened current source associations, and an approval that remains usable after an acknowledged rejection. A rollback/reimport sequence also lets projection consult the wrong event's publication rights. These are release gates, not evidence that the existing deployed character calculations are compromised.

This audit changes tests and documentation only. It does not repair these defects, import books, sign real rule approvals, activate imported mechanics, change player data, or publish a deployment. The current application can remain at Version 21. A separate focused correction milestone and re-audit are required before Version 22.

## Scope and evidence

The review read the master plan, progress, coverage, source registry, import contract and original architecture audit, then followed the actual CLI through registry, schema, identity, extraction, approval, catalog, I/O and transaction modules. `ARCANUM_QUALITY_STANDARD.md` is absent. Worker access/content handlers, packaging, legacy catalog comparison, prerequisite evaluation, feat selection and modifier integration seams were inspected. The four requested commits exist and their relevant changes were compared, including the 21B replacement of the obsolete two-file recovery assertion with the same mixed-state safety invariant against the authoritative snapshot.

The unmodified baseline was **410/410 regression tests** and **16/16 original audit tests**. The new acceptance suite is `audit/import-final-integrity.test.mjs`. Each negative test asserts the behavior that should be required, rather than asserting that a vulnerability exists. Unmet assertions remain ordinary failures, with no skips, TODOs, expected-failure wrappers or changes to existing tests. Fixtures use independent temporary signing keys, synthetic content and disposable checkout copies. The D&D checks read already available PHB extraction artifacts, without importing their contents.

The real store remains revision 1, zero newly imported records, zero projected records, and the three preserved pilot identities `feat-improved-initiative`, `feat-great-fortitude`, and `feat-iron-will`. No production signing operation was needed for the audit.

## Confirmed defects and required corrections

Severity concerns the proposed expansion and runtime integration. The offline CLI is not exposed as a public rule-approval API.

| ID / severity | Reproduction and code evidence | Consequence and focused correction |
| --- | --- | --- |
| F01 / High | D01, D02 and D19. `identity.mjs:152` checks a candidate's aliases against other primary IDs and aliases, but omits the inverse primary-ID-versus-existing-alias collision and alias-versus-canonical-label collision. `createIdentityIndex` indexes all these labels. In the actual CLI, import A grants alias `fixture-c`, B requires that alias, and C then imports under primary ID `fixture-c`. All three can commit and verify while the current resolver reports ambiguity for B's prerequisite. | Historical replay uses each event's old inventory, so it does not detect damage to prior references from a new commit. Reserve labels consistently across primary IDs, canonical labels and aliases within their resolution scope. Validate all affected retained references against the proposed resulting catalog before signing/commit and during current preflight. Preserve legitimate explicitly qualified namespace/version distinctions. |
| F02 / High for runtime boundary | D03. `catalog.mjs:86` emits raw alias-bearing prerequisites/dependencies but omits the approved `identity` object. Two legitimately approved records project successfully, yet the projection loses the canonical ID and alias mapping required to resolve the second record. | This is an incomplete derived read model, not signature forgery. A future adapter must not reconstruct aliases by name. Produce a versioned projection that retains validated public identity metadata, or explicit canonical typed references plus a checked legacy-ID binding map. Derive it from retained signed records without rewriting or re-signing their original payloads. |
| F03 / Medium | D04. `identity.mjs:70` uses `expectedCategory || ref.category`. Relationship checks pass the enclosing rule category, silently overriding a contradictory declared category. A `distinct-from` target marked `spell` can resolve to a feat and pass approval assessment. | The usual feat-prerequisite-to-spell exploit remains blocked, but typed relationship declarations are inconsistent. Reject disagreement between an explicit reference category and the caller's required category before lookup. Cover variants and supersession targets as well as prerequisite leaves. |
| F04 / High | D05 and D16. `source-evidence.mjs:43` checks original lineage only if the **current** registry still supplies `derivedFrom`. Removing that field and its original PDF entry permits projection of the signed derivative. Separately, `io.mjs:56` rehashes paths in `documents` but not `pdfs`. A changed local original PDF passes actual CLI preflight while its derivative remains intact. | Historical retained bytes are still authenticated, but current-source integrity is overstated. Bind the required lineage from the signed evidence/record and compare it with current registry identity, rather than letting current metadata remove the obligation. Check all locally declared artifact paths through `filesOf`, including original PDFs. For unavailable originals, explicitly identify archival verification versus current-byte verification. Do not pretend old hashes attest newly changed files. |
| F05 / High | D15. Import a feat requiring the existing SRD Power Attack ID, then change that legacy catalog row's category from feat to spell in a disposable copy. `verify` still succeeds. `catalog.mjs:53` replays retained inventory; `io.mjs:52` never validates current legacy inventory references after replay. | A previously approved dependency can become missing, ambiguous or wrongly typed at delivery time. Keep historical authorization replay and add current compatibility validation against the actual catalogs the adapter will use. Check target canonical identity, category, edition, applicable version and relevant definition digest. Block or hold affected rules until reviewed, without mutating old signed evidence. |
| F06 / High approval-lifecycle gap | D17. Copy an authorized approval, run the normal `reject` command successfully against the same staged batch, then import using the saved older approval. Import succeeds. `import-rules.mjs:20` writes decisions only to caller-selected receipt files. `applyReviewed` checks the presented valid signature but has no authoritative latest-decision/revocation state. | This is replay of a genuine approval, not a forged signature. The original audit had noted the absence of revocation, but the stronger lifecycle still does not prevent a later-rejected batch from committing. Retain ordered signed review/revocation decisions inside the atomic store and bind import to the current applicable approval action. A copied older receipt must not override a later rejection. Document how rejecting an already committed rule differs from rolling back or withdrawing it. |
| F07 / Medium compatibility gap | D20. Set a manifest's explicit `schemaVersion` to 999. Actual CLI staging still succeeds. `io.mjs:45` reads manifest fields without checking a version contract. | Future input semantics could silently be read as the old format. Define a supported manifest envelope, explicitly grandfather the existing unversioned format if needed, and reject unknown declared versions and contradictory document entries. No automatic migration should alter approved payloads. |
| F08 / High publication-provenance gap | D23. Import an open-content fixture, roll it back, then reapprove/reimport the same ID while its source has an explicit publication hold. That record is correctly held initially. Changing only current registry rights back to open-content then exposes it. `catalog.mjs:81` selects the **first** event that added the ID, including a rolled-back event, rather than the event responsible for the current record. | The current record's signed historical source hold can be bypassed without modifying its signature. Resolve the active introducing event during replay, or retain a checked event-to-record binding. Both historical and current rights must refer to that active approval and source version. Test repeated rollback/reimport and differing source/rights contexts. Do not merely select the last event without validating its active relationship. |

F01 and F05 alone block a bounded runtime integration. F02 prevents using the present projection as a complete adapter input. F04, F06 and F08 remain independent source-integrity, approval-policy and publication-provenance blockers. F03 and F07 should be corrected in the same bounded validation work, but do not justify replacing the persistence engine.

## Independently verified guarantees

| Boundary | Observed guarantee | Limit |
| --- | --- | --- |
| Candidate to staging | Source bytes, schema, explicit review receipts, identities and stage outcomes are retained and reconstructible. A recomputed digest cannot replace the required assessment. | Source-review names are declarations. The operator must judge whether prose and structured values agree. |
| Review to import | Ed25519 authenticates the complete batch hash, catalog context, decision, action, schema and operator key context. Alias rewrites that are semantically equivalent still require a new approval. | F06 permits replay of an older valid approval after a newer rejection. Key possession identifies authority, not a distinct authenticated human reviewer. |
| Event to catalog | Replay reconstructs expected events, revisions, before-rules snapshots and final records. Spliced unrelated signed events, changed metadata and orphan rules fail. | Replay verifies historical context, not all current dependencies. A complete replacement with an older valid history cannot be detected without an independent audit head. |
| Transaction to recovery | Snapshot and exports must agree. SIGKILL/failed writes cannot produce a successful command response. Recovery preserves signed alias history and rejects altered identity/signature evidence even when ordinary snapshot checksums are recomputed. | Failure after the commit point can leave a committed operation with no acknowledgement. Recovery and retry are required. |
| Rule to web projection | Retained authorized history is required. A first import's source hold survives a change to current rights, as tested by D12. | D23 reveals that this guarantee fails after rollback/reimport because F08 selects the wrong historical event. F02 loses identity metadata, and current source/dependency checks have F04/F05 gaps. A publication label is not a legal determination. |
| Import to gameplay | No imported projection consumer was found in current character selection/calculation code. Unknown effect operations and code fields fail schema validation. Unsupported prerequisite operations return review in the existing engine. | Generic typed import prerequisites are not automatically executable engine operations. No new effect is certified merely by being approved. |

The original sixteen tests still cover the initially demonstrated lost imports, edited stage flags, eventless projection, untyped feat prerequisites, same-name batch duplicates, direct self-dependencies, page identification, file-ID reuse and dependency changes. Their passing result is real but narrower than whole-system certification.

## Transaction and operational assessment

`withImportLock` holds a Linux `flock` across the synchronous CLI operation. The parent retains the open file description inherited by the flock utility. Independent overlapping processes receive an explicit busy failure. The internal nesting counter is only a reentrancy aid, not the interprocess protection. Do not replace/unlink the lock inode, make these callbacks asynchronous, or permit noncooperating writers to edit the store during operations.

`durableJSON` writes an exclusive temporary file, fsyncs its bytes and temporary directory, atomically renames it, and fsyncs the destination directory. `transaction.json` is the authoritative logical commit containing catalog, events, evidence and exact projection. Catalog/projection JSON are exports. A successful import response follows all writes and preflight. A crash before snapshot rename retains the preceding state. A crash or fsync error after rename has an uncertain acknowledgement outcome and may require recovery. There is no claim of physical power-loss testing or storage-controller correctness.

The original regression suite includes deterministic overlapping writers, same-rule races, conflicting definitions, failed fsync/rename boundaries, SIGKILL, prior-success preservation and interrupted rollback. New D14 pauses at the export boundary, starts a competing approval, verifies busy rejection, kills the importing process and then recovers signed alias history. D13 recomputes a tampered snapshot checksum and verifies recovery refuses unauthorized identity changes. D21 changes source metadata between a committed snapshot and recovery and verifies exports remain unchanged until the original registry is restored.

Rollback restores a validated latest import's prior rules and adds a signed rollback event. Reapplying it requires approval for the new history. D09 confirms this and idempotency. A second rollback cannot simply walk arbitrarily backward through imports after a rollback event. Restoring complete reviewed backups remains an operational procedure. `supersedes` is relationship metadata, not an active-version selector or revocation event. Do not promise that importing a superseding definition disables the previous one.

These guarantees apply to cooperating processes on one local Linux filesystem with working flock, rename and fsync. This is the actual current offline importer environment. The deployed Cloudflare Worker serves protected files from R2 and does not run this CLI. Independent checkouts, multiple hosts, network filesystems, R2 and Worker isolates do not share this lock. A future hosted importer needs a separately reviewed transactional store, durable decisions/events and conditional write semantics. No distributed deployment was tested.

## Source semantics and D&D identity

Canonical keys include namespace, category, ID, edition and version. Names are secondary consistency evidence. Same-name variants require explicit relationships and different structured mechanics/prerequisites. Multiple printings need separate document identities and explicit relationships. Source precedence and official errata applicability are not automatically resolved. In particular, a later book does not automatically replace a core definition for every campaign.

Canonical prerequisite comparison preserves AND/OR, thresholds and choice parameters while flattening equivalent associative groups and deduplicating references. Acquisition analysis distinguishes mandatory cycles from support/advisory references and OR branches with a reachable alternative. Unknown legacy acquisition data is treated as a potential external root, so this is structural feasibility, not proof that a character can qualify. Optional numeric thresholds on generic typed references still need category-specific semantics and runtime validators.

The new D18 source check verifies the retained PHB page fingerprints and the requirement for Spell Focus (Conjuration) in Augment Summoning. It independently checks that Evocation does not satisfy that choice and that Conjuration does. Great Cleave's source passage confirms Strength 13, Cleave, Power Attack and BAB +4. Existing tests separately corroborate Cleave, Combat Expertise, Dodge and the no-prerequisite pilot. These are selected checks against available uploaded extraction artifacts, not a new full-PDF download, publisher-authentication audit or whole-book rules certification.

Page evidence requires bounded hashed spans, an identifying heading/table label and explicit notes for layout exceptions. Multi-page bodies and footnotes can be retained. D10 rejects an altered body span even when its heading is unchanged. A reviewer can still choose the wrong nearby body, misinterpret a table or omit an exception. `verifySource` checks benefit/special text occurrence and exact receipt hashes, but does not derive numerical mechanics from prose or prove all prerequisites were transcribed. Signed approval endorses the operator's judgement. Review checklists and independent category-specific mechanical examples are necessary.

Current source inventory remains 37 identities, 36 edition declarations and one importer-verified edition. There are 37 original PDF records. Only the scoped SRD HTML artifact has a local registered document path in the actual import registry. Therefore the current pilot does not exercise real derived-PDF registration, source replacement or bulk OCR review. The new original-PDF tests are explicitly synthetic.

## Security and private data protection

The trust root is reviewed executable code, the pinned public key, the exact no-addition pilot checkpoint and operator launch configuration. Uploaded source documents, proposals, stage JSON, review text, catalog JSON and projection JSON are not independently authoritative. The owner-only private key is outside the checkout. Inspection found mode 0600 on the configured default file without printing its contents. No private-key PEM block was found in tracked files or the four requested commit trees, or in the rebuilt Worker. No sampled private staging/signing path markers were found in that Worker. This is a scoped scan, not an exhaustive secret-entropy or repository-history security audit.

The public verification key can be overridden through trusted environment configuration. An attacker controlling that configuration, executable code or all keys can subvert the boundary. A process running as the same key-owning OS user can generally access the key, so this is not isolation between mutually hostile local users. No key rotation/revocation service, independent timestamp authority, hardware key protection or externally anchored monotonic history was verified. Back up the key outside source control and treat the import workstation and repository permissions as security controls.

Sites metadata still reports Version 21 with public dispatch. The application applies its own server-side table-password gate. In a browser without entering credentials, fresh navigations to the PHB extracted JSON, original PDF download route, actual hashed JavaScript bundle and staging URL all redirected to the table-password page. The staging redirect does not prove that a staging file exists behind that route.

`worker/index.js` wraps all content reads with `protectWithPassword`. Its signed expiring host-only Secure/HttpOnly cookie is checked before GET/HEAD/range reads. The separate legacy content-upload endpoint requires its administrative token and an allowlisted file hash/size. It does not grant CLI signing authority to table members. Existing local tests verify these conditions, forged sessions, cross-origin submissions and authenticated synthetic byte-range downloads. No live upload, password guessing, secret retrieval or player-record access was performed.

The final Worker-only package contains the server bundle and hosting manifest. Source-tree `public/books` contains private extracted book text. Serving that directory with a generic static server or publishing a bare Vite artifact would bypass the Worker gate. Maintain the current packaging boundary. No application-level password rate limiter was found. Direct bucket policy, alternate storage URLs, repository ACL enforcement, infrastructure throttling and authenticated live downloads were **not verified**. No new mobile/visual QA was performed because no UI changed.

Character saves remain browser-local. The shared password does not establish per-person DM identity, encrypt browser storage or isolate people sharing a browser profile. Existing manual DM overrides remain unchanged. A future adapter must use escaped text and declarative fields, not legacy HTML rendering sinks for newly imported content.

## Capacity and category readiness

The pipeline can technically accept private non-SRD sources into its protected development catalog. Mechanical verification and publication eligibility remain separate. Nothing in this audit recommends converting proprietary material to an OGL label or allowing unrestricted redistribution. Protected runtime delivery of additional source categories requires its own reviewed access and use policy.

`audit/import-capacity-smoke.mjs` measures eight successful synthetic in-memory imports against the actual 16,834-entry legacy comparison inventory. It does not write the real store. Each batch retains that complete inventory and its source evidence. The measurements below are a smoke test on this Linux runner, not a bulk-import SLA or an isolated performance benchmark. Other test processes were running.

| Retained events / rules | Serialized catalog bytes | Latest assessment + approval + apply | Projection replay | Sampled process RSS |
| --- | --- | --- | --- | --- |
| 1 / 1 | 2,535,160 | 1,415 ms | 603 ms | 379,351,040 bytes |
| 4 / 4 | 10,155,892 | 3,667 ms | 2,924 ms | 662,761,472 bytes |
| 8 / 8 | 20,352,834 | 7,444 ms | 6,956 ms | 1,146,093,568 bytes |

A separate fresh three-pilot assessment serialized 2,732,874 bytes for 106,113 bytes of source input and took 797 ms. The eight-event synthetic fixture uses tiny source documents, so the history size is already dominated by repeated inventories. Before-rules copies add growth with accumulated imported definitions. Repeated serialization, cloning, hashing and re-assessment increase replay cost. No thousands-of-rules, large original-PDF, sustained concurrency, low-memory or hardware-power-loss benchmark was performed. Do not extrapolate these timings linearly into a capacity claim.

For expansion, preserve the single-source-of-truth transaction/evidence contract while considering content-addressed immutable evidence, indexed typed identities, cached verified parsing, event deltas and periodic verified checkpoints. Add explicit input/document/segment/batch size limits and representative successful and conflicting workloads. Design migrations before changing signed schema interpretation. Current validators replay old events under current code, so stricter future validators can block old history even when signatures remain valid. Do not silently rewrite or re-sign it.

| Future category | Reusable infrastructure | Required category work |
| --- | --- | --- |
| Feats | Evidence, review signatures, identity registry, transaction replay | Repeatability, selection choices/slots, acquisition versus continued use, explicit unknown prerequisites, source-aware effect ownership and bounded runtime capabilities |
| Spells | Common provenance and typed references | Per-class/list levels, components, targets, duration, saves/SR, casting requirements and supported effects |
| Classes / prestige classes / features | Canonical identities, dependencies, page fragments | Progression tables, levels, choice grants, entry criteria, acquisition timing and casting advancement |
| Races / templates / monsters | Source/version and review infrastructure | Racial HD, type/subtype, LA, size, inherited/acquired changes, advancement and stat-block validation; template is not currently a registered category |
| Equipment / magic items | Evidence and delivery holds | Equipment schemas, slots, quantities, charges, activation, prices and item-specific effects |
| Conditions / special abilities | Declarative effect boundary and registry concept | Timing, duration, interaction/stacking, scope and category validators; special ability has no dedicated current category |

Only the bounded feat schema is implemented. The common benefit/special text assumptions also need category-specific evidence schemas for tables, progressions and exceptions. Reusing the transaction and authorization infrastructure is sensible. Claiming complete sourcebook support without those validators is not.

## Minimal safe Version 22 boundary after corrections

First resolve F01–F08 and rerun both independent suites. Then generate a deterministic, versioned adapter input from validated committed history and checked current dependencies. Retain canonical identity, exact approved version, source assertions, reviewed legacy entry-ID aliases, explicit prerequisite knowledge and supported capability flags. Private evidence stays offline. Delivery rights remain a separate gate.

Start with a shadow comparison of the three pilot feats. Preserve existing saved feat IDs and choices. Bind approved identities explicitly at `ruleForFeat`/`evaluateFeatRule` and the existing picker seam. Do not use slug/name deduplication as canonical identity, or treat an unimplemented typed reference as a satisfied prerequisite. Unknown mechanics and unsupported operations must produce review/no automatic effect. Numeric and AND/OR/choice leaves should use the existing deterministic evaluator against the correct advancement snapshot.

Assign one implementation owner to each effect. The current initiative/save engines and name-based legacy feat handling already grant the pilot benefits. Appending imported modifiers would risk duplicate bonuses. Use stable effect/source IDs and the existing modifier stacking engine, and verify selection, duplicate aliases, remove/re-add, save/reload, historical qualification, bonus-slot exceptions and roll/preview parity before enabling a bounded adapter. Do not introduce arbitrary expressions, dynamic code execution, UI redesign or character migration.

## Verification results and changed files

| Command / check | Actual result |
| --- | --- |
| Baseline `npm test` | **410 passed, 0 failed**, 397.1 seconds |
| Baseline original audit | **16 passed, 0 failed** |
| Final `npm test` | **410 passed, 0 failed**, 409.4 seconds |
| Final `node --test audit/import-boundaries.test.mjs` | **16 passed, 0 failed**, 13.9 seconds |
| Final `node --test audit/import-final-integrity.test.mjs` | **12 passed, 11 failed**, 135.9 seconds; exit status 1 |
| Both independent suites combined | **28 passed, 11 failed** across 39 tests; no skipped/cancelled/TODO tests |
| `node audit/import-capacity-smoke.mjs` | Completed eight synthetic in-memory imports; observations above |
| `npm run build` | **Passed**, existing Vite >500 KB chunk warning; 37 reference files and 4 embedded frontend resources |
| Actual store `node scripts/import-rules.mjs verify` | Passed, revision 1, zero imported rules |
| Runtime/data/original-test diff against `48523a7` | Empty for `src`, `scripts`, `worker`, `public`, `rule-import`, `tests` and original audit suite |
| Syntax / whitespace | Both new scripts pass `node --check`; `git diff --check` passes |

The eleven failing acceptance gates are D01, D02, D03, D04, D05, D15, D16, D17, D19, D20 and D23. Their exact causes map to F01–F08 above. Passing D06–D14, D18, D21 and D22 cover signed payload semantics, histories, recovery/concurrency, extraction, malformed inputs, publication holds without rollback, and source-backed prerequisites. An early draft of D18 addressed the outer AND node as a leaf; that test-fixture error was corrected to inspect the actual feat-choice child before the final full run. It is not counted as a product defect.

The final Worker SHA-256 is `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`, identical to the pre-audit build and recorded Version 21 Worker. The unchanged actual projection hash is `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Build success does not override failed independent acceptance criteria.

Changed files are the new final audit, new independent acceptance suite and synthetic capacity script, plus appendices in `ARCANUM_PROGRESS.md`, `ARCANUM_RULES_COVERAGE.md`, `ARCANUM_IMPORT_ARCHITECTURE_AUDIT.md` and `ARCANUM_IMPORT_PIPELINE.md`. No production implementation or existing test was changed. Existing 21A/21B/21C safeguards remain intact. No deployment was performed.

## Correction priorities and release criteria

1. Close alias reservation/current-reference validation and produce a complete identity-aware read model. Test changes against already retained dependents, not only incoming records.
2. Retain current review/revocation decisions atomically and reject copied superseded approvals, including through recovery and replay.
3. Preserve signed source-lineage obligations, verify all declared local artifacts, bind publication rights to the active introducing event, and enforce typed relationship and manifest-version contracts.
4. Rerun all regression, original audit and new acceptance tests without removing failing assertions. Add corrections' own failure-injection tests. Obtain a fresh bounded readiness decision.
5. Before larger imports, establish category schemas, explicit precedence/activation policy, review capacity, input bounds and realistic performance limits.

Both readiness decisions remain negative until their respective criteria are met. Completing this audit authorizes neither Version 22 nor mass import.

## Version 21E focused correction — approval lifecycle and rollback integrity

This milestone addresses **F06** (older valid approvals reusable after rejection) and **F08** (publication lookup using an earlier rolled-back import). It does not repeat the architecture audit or repair the other six finding groups. No existing audit assertion was edited, removed, skipped or weakened.

The baseline was independently rerun before changes: normal regression **410 passed / 0 failed**, original audit **16 passed / 0 failed**, and 21D audit **12 passed / 11 failed**. The root causes were separate receipt files with no ordered revocation authority, and a first-ID-match publication lookup without active-generation reconstruction.

### Implemented corrections

- New review protocol version 3 decisions live in the catalog's ordered `reviews` list inside the existing 21A durable snapshot. The signatures bind full preceding catalog history, previous review, sequence, applicable import revision, generation, batch and exact typed rule/content/source fingerprints. Imported source evidence is still independently reassessed and retained with the import event. Pending decisions create no active rules.
- Approval import checks the retained latest applicable decision before idempotent replay. A copied or recomputed older approval cannot override rejection of its typed ID or a newer review of its exact payload. Distinct independently reviewed competing payloads remain pending until generation/inventory checks select one committing operation. Fresh reapproval after rejection requires an explicit signed and persisted review action. Existing valid protocol version 2 imports remain unchanged; legacy signatures are never silently renewed.
- Rejection invalidates earlier admission receipts for its typed public IDs; fresh admission requires a new recorded approval. Withdrawal of already committed records applies only to the exact signed content/source bindings, permanently withdrawing those earlier generations. Rejecting a different conflicting proposal cannot remove a valid committed definition merely sharing its ID. All old events/signatures and unrelated approved records remain. A new approval authorizes a new import, not resurrection of a withdrawn generation.
- Replay derives active introducing events, preceding origin maps and withdrawal effects. Rollback restores preceding state subject to those withdrawals. Publication checks the exact active introducing event's historical source rights together with current rights, closing the rolled-back-first-event bypass.
- Projections with review history identify state using `(revision, reviewSequence)`, so a review-only withdrawal has a distinct generation. The actual old pilot projection remains unchanged.
- A narrow dependent-generation hold prevents revocation from leaving executable/projection candidates that silently bind to a withdrawn imported target. Prerequisite/support/acquisition dependents stay held until explicit withdrawal/reapproval against the intended current target. Advisory/descriptive links are excluded. This is conservative across OR branches and does not fix current legacy reference drift.

The cache receipt is written before committing review authority. Failed cache writes cannot change the catalog. An interrupted write before snapshot commit can leave a signed but unrecorded receipt, which import rejects. After snapshot rename, acknowledgement may be uncertain; recovery verifies signed history and exact resulting projection and completes the same commit. Identical latest review retries are idempotent. Reviews do not renumber import/rollback events.

### Scope, compatibility and limits

Actual implementation changes are `scripts/import-rules.mjs`, `scripts/rule-import/catalog.mjs` and the new `scripts/rule-import/review-history.mjs`. The new focused regression file is `tests/import-lifecycle.test.js`. This document, `ARCANUM_IMPORT_PIPELINE.md`, `ARCANUM_PROGRESS.md` and `ARCANUM_RULES_COVERAGE.md` document the contract. The 21A transaction writer and 21B signing/key configuration are reused unchanged.

The actual store, source registry, pilot receipts/definitions, projected gameplay data, characters, authentication and engines were not modified. All new decisions/imports are synthetic and use disposable stores and test keys. Validation caught a missing pre-import origin map for the pinned no-addition legacy checkpoint and initially overbroad supersession of distinct competing approved payloads. Both were corrected in the implementation; the original rollback and competing-definition assertions were retained. Additional focused tests distinguish payload-specific approval supersession, typed-ID-wide invalidation of earlier admission receipts, and exact-payload withdrawal of committed content. A rejected conflicting proposal cannot inadvertently remove an existing different verified definition.

Trust limits remain the protected operator key, reviewed code/configuration, cooperating local Linux writers and trustworthy filesystem primitives. Selective omission/reordering within retained history fails signature/context checks. Complete malicious restoration of an older valid prefix is still not detectable without an external monotonic head. No deployment, physical power-loss or distributed-storage test is claimed. Review receipts authenticate operator decisions, not publisher identity, source transcription truth or publication law. Bulk performance has not been recertified.

| Final verification | Actual result |
| --- | --- |
| Complete normal suite, `node --test --test-concurrency=2 tests/*.test.js` | **434 passed / 0 failed** (410 baseline + 24 new tests), 519.9 seconds |
| Focused `node --test tests/import-lifecycle.test.js` | **24 passed / 0 failed**, 259.1 seconds |
| Original independent architecture suite | **16 passed / 0 failed** |
| Complete Version 21D adversarial suite | **14 passed / 9 failed**; unchanged D17 and D23 now pass |
| Both unchanged independent suites, run together | **30 passed / 9 failed** in 39 tests; 184.7 seconds, exit status 1 |
| `npm run build` | **Passed**; existing Vite size warning, 37 reference files / 4 embedded resources |
| Preservation and actual-store checks | Actual store verify passed: revision 1 / zero imported records / unchanged projection hash; protected runtime/data and existing-test diff empty |

The 24 new focused tests cover all required approval/rollback scenarios, including real CLI stores, deterministic nested competing processes, fsync/rename failure, SIGKILL, restart, old and unrecorded receipts, valid legacy history, source bindings, generation identity, dependent holds and preservation of a different valid committed definition when a conflicting candidate is rejected. Existing regression tests also retain interrupted rollback and snapshot recovery coverage. No test was skipped or weakened.

An earlier full run exposed the approval-supersession compatibility defect described above, which was corrected. Overlapping default-concurrency runs also produced process-level test-worker failures without useful assertion diagnostics. The complete final certification run uses two test files at a time, with the same tests and assertions; this is a resource-concurrency setting, not reduced coverage. No physical OOM diagnosis is claimed. The final runner used Node v24.22.1 on Linux. Superseded runs interrupted for a code refinement are not counted as completed verification.

The remaining failed 21D assertions are **D01, D02, D03, D04, D05, D15, D16, D19 and D20**, covering **F01/F02/F03/F04/F05/F07**. Their failures remain correction gates, not passing exceptions. Identity aliases/current resolution, current legacy target types, identity-complete projection, relationship category declarations, original source-lineage/byte checks and manifest versions still require correction.

Recommended next milestone: a bounded **Version 21F — current canonical identities, typed reference integrity and complete projection identity**, prioritizing F01/F05/F02. Typed relationship declarations, original-source lineage/local-byte checks and manifest versions remain subsequent or explicitly related validation work. No next milestone has begun. Version 22 remains **NOT READY — CORRECTIONS REQUIRED**; large-scale imports remain **NOT READY — ADDITIONAL VALIDATION REQUIRED**.

Final preservation check: Worker SHA-256 remains `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`; actual projection hash remains `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Syntax checks and `git diff --check` passed. No deployment. Final scope is eight files: three importer implementation files, one new focused test file and the four requested documentation files.

## Version 21F — identity and current dependency integrity

This bounded correction uses `dcd823f` as its clean checkpoint and preserves the 21A snapshot/lock, 21B signatures and 21E ordered decisions, withdrawal and active-origin replay. The unchanged 21D suite was rerun before edits: **14 passed / 9 failed**. The prior verified normal baseline is **434/434**; to avoid the previous resource-contention incident, only one complete normal regression is run after implementation. No independent assertion is edited or suppressed.

### Recovered assertion mapping and correction order

| Assertion / finding | Demonstrated defect and root cause | Components / impact / disposition |
| --- | --- | --- |
| D01 / F01 High | New public ID shadows an existing approved alias; reservation checks only the other direction. | `identity.mjs`; previously valid signed references become ambiguous. Corrected by symmetric label ownership. |
| D02 / F01 High | New alias shadows another canonical label, omitted from reservation. | Same resolver/reservation boundary; corrected together with D01 before current graph validation. |
| D03 / F02 High at runtime boundary | Projection drops approved identity while keeping alias-bearing prerequisites. | `catalog.mjs`; incomplete derived read model. Corrected by exact public identity and checked origin/reference bindings. |
| D04 / F03 Medium | Caller-required category overrides a contradictory declared relationship category. | `identity.mjs`; typed identity relationship accepted incorrectly. Corrected before target lookup. |
| D05 / F04 High | Removing current original-document lineage removes its verification obligation. | `source-evidence.mjs`; current source association can be weakened. Deferred to 21G; independent of identity graph correction. |
| D15 / F05 High | Current legacy feat changes to a spell while preflight only replays its historical inventory. | `io.mjs`, `catalog.mjs`; stale approval authorizes a currently invalid prerequisite. Corrected with historical/current target comparison. |
| D16 / F04 High | Local original PDF changes while derivative remains intact; only `documents`, not `pdfs`, paths are rehashed. | `io.mjs` source-artifact validation; deferred with D05 to 21G. No weakened byte-verification claim. |
| D19 / F01 High | Third real signed import poisons an earlier alias prerequisite. | CLI and catalog application; incoming-only validation misses retained dependents. Corrected by checking the resulting active graph before commit. |
| D20 / F07 Medium | Explicit unsupported manifest version is accepted as the legacy format. | `io.mjs` manifest envelope; deferred to 21G. No dependency on alias/current-graph work. |

### Corrected mechanisms

Public IDs and aliases cannot shadow another record's public ID, alias or canonical label. Multiple public records cannot claim one typed canonical key. Canonical labels alone may be shared by explicitly different category/namespace/version identities; unqualified ambiguity fails resolution. Same-name variants still require the existing explicit reviewed relationship and mechanical distinction. Resolution rejects contradictory category declarations and conflicting current inventory rows rather than choosing the first match.

`current-references.mjs` independently compares each retained active rule's mechanical references against both its exact signed historical inventory and the currently supplied catalog inventory. Canonical key and definition fingerprint must agree. Bindings include category, namespace, edition/version, source, declared names/aliases and normalized mechanical definition; legacy rows additionally retain a digest of their full raw reference record, including otherwise unmodelled metadata. This is deliberately conservative: some non-mechanical metadata edits also require review. AND/OR trees, choices, thresholds and original payloads are not rewritten. All referenced branches are checked for integrity; this does not turn OR into AND for character eligibility. Advisory dependencies and descriptive relationships remain outside acquisition holds; impossible acquisition cycles still fail.

Current preflight, proposed import (including NOOP), review projection, rollback projection and recovery use the actual local inventory. A later import cannot silently break an earlier retained reference. Historical replay still authenticates the original event history rather than reinterpreting it using new catalogs. Imported withdrawal holds retain their 21E transitive generation binding. Changed identities or definitions require explicit withdrawal, restaging, review and new approval; no old signature is rewritten or re-signed. `supersedes` remains descriptive metadata, not automatic errata activation or withdrawal.

Projection preserves an explicit approved identity exactly, or derives the existing default typed identity without changing its signed record. Each projected record has its introducing import revision, batch hash, approval hash, exact record hash and checked reference identities/definition hashes; imported targets also retain introducing revision/approval hash. The complete projection generation remains `(revision, reviewSequence)`. Private extraction/identity evidence is not exported and implementation remains `NOT_INTEGRATED`.

The authorized `reject` command may initially validate historical reference compatibility so an operator can withdraw a stale dependent. It still requires matching snapshot exports, signed history, registry/source verification and retained review authority. Its resulting projection must pass actual current validation before the same atomic snapshot can commit. Approval/import/build/verify/recovery do not get this exception. No new source of truth or persistence engine was introduced.

### Limits and next gate

The pure catalog API can omit the external inventory only to reconstruct a historical projection from retained evidence. It cannot thereby attest current external files; delivery callers must pass the real inventory, as all CLI/build/recovery callers now do. Legacy non-pinned imports with incomplete target fingerprints can fail closed and need explicit review; no automatic migration or resigning is performed. The actual preserved store has no added imported records, so this milestone needs no live migration.

F04 and F07 remain release blockers. Signatures still authenticate authorized operator actions, not independent publisher identity, transcription truth or legal redistribution rights. Local-filesystem durability assumptions and the external monotonic-history-anchor limitation are unchanged. No new throughput, distributed-storage, physical power-loss or live-browser claim is made. The three pilot definitions, source registry, actual store, independent scripts, player data, gameplay code, authentication and Worker are preserved. Version 22 and larger imports remain **NOT READY**. Recommended next milestone is bounded **Version 21G — signed source-lineage obligations, original-artifact byte validation and manifest-version contract**, followed by independent review; it is not begun here.

Production build passed (`timeout --kill-after=10s 4m npm run build`, exit 0), with the existing Vite chunk-size warning. Generated Worker SHA-256 remains `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Actual-store verification passes at revision 1 / zero added rules / projection hash `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Protected runtime/data paths and independent tests have no diff from the checkpoint. No deployment.

### Regression evidence and execution limitation

The single complete normal run used `timeout --kill-after=15s 25m node --test --test-concurrency=2 --test-timeout=1200000 tests/*.test.js`. It completed in **906.1 seconds: 444 passed / 1 failed / 0 skipped**, exit 1. All 24 lifecycle cases and 11 new current-reference cases passed. The failing case is `tests/import-transactions.test.js`, “overlapping imports reject busy writers; restaged disjoint successes all persist after reload”, at its sequential restaged import assertion (line 18). A child returned `status: null`; the unchanged helper imposes a 20-second subprocess limit but its assertion does not retain the error/signal. Thus this is not a verified clean full regression.

The exact case was rerun alone with the original helper deadline and all original assertions unchanged, bounded by a 5-minute process deadline and a 4-minute Node timeout. Read-only diagnostic instrumentation recorded spawn duration/status/signal/error without changing results. It **passed 1/1**, exit 0, in **81.7 seconds**, including imports lasting 10.9 and 16.6 seconds and an approval lasting 11.3 seconds. This is consistent with the 20-second child deadline being exceeded under parallel load; the original null status alone does not prove that cause. No lost acknowledged record or false success was reproduced by this isolated recovery check. No helper deadline, assertion or production code was changed to obtain the pass. All other transaction cases passed in the full run. The original full-run failure remains recorded; no second full suite was launched, honoring the requested single full run. Increased validation cost and the subprocess-budget/load sensitivity remain a verification limitation, not an erased failure or throughput certification.

Targeted pre-final runs also passed **11/11** new current-reference tests and **51/51** existing identity/lifecycle tests (27 + 24). The unchanged independent suites run together passed **36/39**, with exactly D05/D16/D20 still failing. Final separate audit counts are recorded below.

| Final separate verification | Result |
| --- | --- |
| Original independent audit; concurrency 1, 4-minute Node / 5-minute process limits | **16 passed / 0 failed / 0 skipped**, exit 0, 26.6 s |
| Version 21D independent audit; concurrency 1, 11-minute Node / 12-minute process limits | **20 passed / 3 failed / 0 skipped**, exit 1, 245.0 s |
| Corrected 21D assertions | D01, D02, D03, D04, D15, D19 all pass unchanged; 21E D17/D23 remain passing |
| Remaining independent failures | D05: removable original-document lineage; D16: changed original PDF bytes; D20: unsupported declared manifest version |
| Syntax and preservation | All five changed/new importer modules pass `node --check`; `git diff --check` passes; no change to existing tests, audit scripts or protected runtime/data paths |

Final scope is **ten files**: `scripts/import-rules.mjs`; `scripts/rule-import/catalog.mjs`, `identity.mjs`, `io.mjs`, new `current-references.mjs`; new `tests/import-current-references.test.js`; and `ARCANUM_PROGRESS.md`, `ARCANUM_RULES_COVERAGE.md`, `ARCANUM_IMPORT_FINAL_AUDIT.md`, `ARCANUM_IMPORT_PIPELINE.md`. The isolated diagnostic preload is temporary and is not shipped. Source changes are committed without Site publication; the Site remains Version 21. Version 21G can address the bounded source/version gates, but a clean full-regression certification has not been obtained in this run and the load/deadline limitation must remain visible. No later milestone is started.

## Version 21G — source lineage, original bytes and manifest generations

Checkpoint: clean `a385922`, retained locally as `checkpoint/21g-a385922`. Before implementation the unchanged independent suites reproduced **36 passed / 3 failed** in 269.6 s: original 16/16 and 21D 20/23. Exactly D05/D16/D20 failed. A separate instrumented two-case baseline concurrency probe passed 2/2 with the original 20-second subprocess limit. The historical 444/1 full-regression result is retained above, not relabeled as a fresh green baseline.

| Assertion | Exact unmet invariant / root cause | Focused correction |
| --- | --- | --- |
| D05 / F04 | After a valid derived-source import, deleting current `derivedFrom` and the original PDF entry still allowed projection. `sourceAssociationErrors` only checked lineage when current metadata supplied it. | Reject orphaned original citations; compare the current complete source/version/ancestry descriptor against the active introducing event's signed registry. Current metadata cannot erase a signed verification obligation. |
| D16 / F04 | Changing bytes at a registered original PDF path passed real CLI preflight because I/O iterated only `documents`. | `projectCatalog` checks all local `documents` and `pdfs` via `filesOf`, plus active retained manifest source paths. Recovery performs these checks before exporting its snapshot. |
| D20 / F07 | An explicit manifest `schemaVersion: 999` staged successfully because the loader ignored the envelope version. | Validate supported manifest syntax before reads. New schema-3 stages retain a version-1 manifest proof and generation; unknown explicit versions, fields and duplicate document bindings fail closed. |

### Source and byte guarantees

Each current source must still have one unambiguous book/document identity, the approved byte fingerprint, edition/printing/version, acyclic ancestry and selected errata fingerprints. The comparison uses the exact active origin retained by 21E replay, including after rollback. Changes to lineage, parent hashes, processing version, selected errata or source printing cannot be certified using an older approval. Existing registration still treats identical registration as NOOP and requires distinct identities and explicit supersession for another printing. Names/titles do not establish equivalence; errata relationships do not activate replacement mechanics.

At assessment, every supplied original ancestor is SHA-256 checked using its actual bytes. Missing bytes, changed bytes despite identical extracted text, contradictory original format, absent parents and inconsistent versions block approval. A derivative of a registered PDF cannot omit original lineage, even by deleting its citation's original fields. The existing page/span/body verification remains in effect. This does not prove publisher authenticity, PDF syntax correctness, OCR quality or correct mechanical transcription.

Current CLI/build preflight hashes every declared local artifact in the registry's `documents` and `pdfs` lists and checks retained source paths from each active file-manifest generation, including proprietary/held records. The latter closes a path-only omission where the original was loaded through a manifest but had no registry-local path. Source checks run inside the existing lock/transaction workflow. A missing/changed original prevents verification and recovery exports; recovery never acknowledges invalid source evidence as repaired. Restoring exact trusted bytes permits recovery without changing history. No network fetch or text-based replacement supplies missing original evidence.

Projections contain a bounded derived `provenance.sourceEvidence`: approved lineage identities/hashes, retained artifact formats, recorded extraction method/version and manifest generation. Original-PDF bytes, extracted artifacts, section/page spans, structured record digests and manifest generation are separate evidence values. Paths, source bytes and review text are excluded. Unknown tool versions remain null. `RETAINED_APPROVAL_BYTES` attests retained historical input, while `currentExternalBytes: NOT_ATTESTED_BY_PROJECTION` deliberately makes no timeless claim about an external file. Actual current local bytes are checked by `projectCatalog`/CLI; the pure projection API has no filesystem access. Remote/R2 originals with no local declaration are not independently fetched or recertified. A real PDF-derived approval still requires its original bytes in the assessment inputs.

### Manifest/version and approval guarantees

New authored file manifests use explicit schema 1. The narrow pre-existing unversioned syntax has a documented compatibility adapter, recorded as `legacy-unversioned`; it is normalized into an explicit version-1 proof and shown in preview. Explicit null/string/unknown versions are rejected. Upgrading legacy syntax to explicit v1 changes the retained generation and needs a new review. Unknown document formats, duplicate IDs, traversal paths and incomplete processing declarations fail. Contradictory declared extraction versions are rejected.

Schema-3 batches retain the normalized input envelope and canonical fingerprints of actual records, reviews, registry and each supplied document's raw bytes. `manifestHash` identifies that exact evidence generation. Approval signatures continue to bind the whole reconstructed batch, exact rule/source payloads, current catalog and ordered review action; no new checksum becomes authority. CLI approval/import re-read the pending manifest, records/reviews and source bytes before proceeding, so edits after staging/approval require restaging and explicit approval. Already committed history uses its retained manifest, never a newly read replacement manifest. Every projected rule points to the active origin's manifest generation. Rollback/replay reproduce that association deterministically.

The trusted in-memory API records `structured-input` evidence instead of making filesystem-path claims. CLI admission requires a file-bound stage; it cannot use this API mode as a path-check bypass. Registry, record, catalog, snapshot and projection schemas remain 1; batch schema is now 3; review authorization protocols 2/3 are unchanged. Version-2 historical batches are reconstructed with their original evidence shape and remain distinguishable as `LEGACY_UNRECORDED` for manifest provenance. They are not silently upgraded/re-signed and cannot authorize fresh admission or approval without restaging. The exact no-addition legacy pilot is unchanged. Stricter source checks may block old insufficient evidence; preserve it and restore/review a complete valid version rather than editing signatures.

### Regression subprocess investigation

The affected test is the disjoint-import transaction case at `tests/import-transactions.test.js:18`, in the restaged import loop. Original 21F telemetry retained only a null status, so the original error/signal cannot be recovered retrospectively. Null can represent timeout or signal termination; neither is harmless by definition.

`tests/helpers/subprocess.mjs` now retains elapsed time, configured timeout, status, signal and spawn error code; the unchanged success assertions also include stderr/stdout on failure. Prepare assertions still require status 0. The 20-second child limit is unchanged. A new diagnostic test independently distinguishes `ETIMEDOUT`/SIGTERM, explicit SIGKILL and a normal nonzero application exit. It does not change an import assertion or retry failures into success.

The baseline two-case concurrency probe completed with successful imports at 18.3/18.5 s. A further eight-case bounded contention probe (selected lifecycle cases plus the exact disjoint-import case) passed with a successful import at 17.4 s. Memory events stayed at 12 OOM events / 4 OOM kills before and after that probe; those older counters have no attribution to the 21F failure. The runner reports an 8 GiB cgroup limit. Neither probe reproduced a null result, so **timeout versus OOM/other signal remains unproven for the historical failure**. No production defect is dismissed on that basis. Final regression uses one test file at a time with the same child deadline, to avoid overlapping expensive histories; final results and memory-event deltas are recorded below. This is an execution policy, not a throughput claim or proof that the old intermittent failure can never recur.

### Scope and residual risks

New source cases are synthetic, including all PDF byte fixtures and printing/errata replacements. The three source-backed pilot definitions and existing PHB prerequisite checks are preserved; no book is imported. No new copyrighted PDF/text or signing key is committed. The current empty projection/zero-addition store is preserved. Retained evidence can contain protected source bytes: keep real evidence in protected offline storage/backups and outside public assets or published source commits. This milestone does not implement a large immutable-blob service or certify repository/bucket ACLs. Bulk import remains blocked pending protected retention, capacity/category validation and review workflow assessment.

Restoring exact source bytes/metadata is required before repairing a broken source-dependent store; there is no new source-check bypass for rejection. Selected errata metadata is pinned, but full errata applicability and actual erratum-byte verification beyond declared local source artifacts remain separate work. Unknown original/processing information is not invented. Existing lock/fsync/filesystem assumptions, operator key trust and the external monotonic history-anchor limitation remain. No gameplay, character, authentication or DM behavior changes; no deployment. Recommend independent **Version 21H** review of these corrections and the explicitly qualified regression investigation before any runtime/bulk readiness decision. It is not started here.

| Post-implementation verification | Actual result |
| --- | --- |
| Focused source/manifest and subprocess tests before final metadata guards | **16 passed / 0 failed / 0 skipped**, exit 0, 73.5 s |
| Original private-source compatibility assertion, unchanged | **1 passed / 0 failed**, exit 0, 5.8 s |
| Original independent audit, separate bounded invocation | **16 passed / 0 failed / 0 skipped**, exit 0, 25.7 s |
| Complete Version 21D audit, separate bounded invocation | **23 passed / 0 failed / 0 skipped**, exit 0, 236.1 s; D05/D16/D20 and all prior correction assertions pass unchanged |

An early focused compatibility run passed 79/80: the old direct-API private-source fixture inherited a file declaration while constructing different in-memory inputs. Explicit `bindManifest` selection at the CLI boundary corrected that abstraction; the original assertion was preserved and passed afterward. New direct proposals use `structured-input` provenance rather than falsely inheriting an old filename. Development contention probes are diagnostic evidence, separate from final suite certification.

Implementation files: `scripts/import-rules.mjs`; `scripts/rule-import/catalog.mjs`, `io.mjs`, new `manifest.mjs`, `pipeline.mjs`, `registry.mjs`, `review-history.mjs`, `schemas.mjs`, `source-evidence.mjs`. Test files: `tests/helpers/import-store.mjs`, new `tests/helpers/subprocess.mjs`, `tests/import-source-integrity.test.js`, `tests/import-subprocess.test.js`. Documentation: this audit, `ARCANUM_IMPORT_PIPELINE.md`, `ARCANUM_PROGRESS.md`, `ARCANUM_RULES_COVERAGE.md`. No independent test or protected runtime/data file is changed. Full-regression and final build results are recorded after completion below.

Final code review found that the newly emitted extraction version/artifact format needed strict primitive validation; optional source citation fields also allowed malformed nested values. Those are now schema/association errors, not metadata copied into a projection. A synthetic private-marker regression covers extraction version, ancestor/registered format and citation fields. The first started full regression was intentionally interrupted (exit 130, no completed suite result) to make this confirmed correction. No failed assertion was suppressed. Focused and independent suites are rerun on the final code before a fresh complete serialized run; no full suites overlap.

Final-code checks before the complete regression: **17/17 focused**, exit 0, 74.2 s; **16/16 original audit**, exit 0, 25.2 s; **23/23 Version 21D audit**, exit 0, 237.5 s. No skips or assertion changes. Production build passes with the existing chunk-size warning; generated Worker SHA-256 remains `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Actual store verify still passes at revision 1 / zero added rules / projection hash `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Source is checkpointed before the long complete run; that checkpoint is not full-regression certification and does not deploy a Site version.

### Completed Version 21G validation

The implementation checkpoint is **`ec4ea76e70d00b3b1c3a03f1e0ba19f42d694d39`**. Its complete regression command was `timeout --kill-after=15s 35m node --test --test-concurrency=1 --test-timeout=1200000 tests/*.test.js`. The run completed in **1,452.4 seconds (24.2 minutes): 462 passed / 0 failed / 0 cancelled / 0 skipped**, exit 0. This is the complete 445-test prior suite plus 17 new cases. All 24 lifecycle and all 17 transaction cases passed. The old failing disjoint-import assertion passed within this whole run, in 80.6 s for its complete scenario; it is not replaced by a separate retry.

Every cgroup memory-event counter had delta zero across the run; OOM events stayed 12 and OOM kills stayed 4. The shared import helper retained its original 20,000 ms subprocess limit. No import-helper failure was observed. The diagnostic test deliberately exercises controlled deadline termination and explicit signals; those are not unexplained import failures. The 21F incident's original cause remains **unresolved retrospectively**, because its error/signal were not retained. The new result certifies this serialized run, not parallel-run reliability or large-scale capacity. No timeout was increased to make an assertion pass.

| Completion check | Actual result |
| --- | --- |
| Complete regression on the checkpoint | **462 passed / 0 failed**, exit 0; bounded concurrency 1 |
| Final focused source/subprocess suite | **17 passed / 0 failed**, exit 0 |
| Original independent audit | **16 passed / 0 failed**, exit 0 |
| Complete Version 21D audit | **23 passed / 0 failed**, exit 0; no remaining failed IDs |
| Production build repeated after regression | **Passed**, exit 0, existing Vite size warning; 37 reference files / 4 embedded frontend resources |
| Actual approved-record preservation | Verify passed at revision 1 / zero added rules; unchanged projection and generated Worker hashes above |
| Source/data protection | No diff in `audit`, `src`, `public`, `worker` or `rule-import` from `a385922`; no signing key, copyrighted source material, player save or gameplay change added |

Final scope is **17 files**: nine importer implementation files, four test/helper files and the four requested documents listed above. The implementation was committed before full regression for recoverability; completion documentation records the verified result separately. Source synchronization is not deployment. The Site remains active at **Version 21**, with no imported runtime activation or mass import.

**Recommendation: READY FOR AN INDEPENDENT VERSION 21H AUDIT ONLY.** All three remaining reproductions fail closed with their original assertions intact. Version 22 and large-scale imports remain blocked pending the independent decision and the existing retention/access, capacity, category, semantics and trust-boundary limitations. Carry the historical subprocess incident's attribution limit into that review. No Version 21H/22 work is begun here.

## Version 21G recovery verification · 2 November 2026

Recovery found the implementation already committed as `ec4ea76` and completed validation documentation as `4e607dd`. The working tree and stash were empty; no relevant test/importer/Git process, unfinished Git operation or local incomplete import-write directory was found. No code was reset, discarded or reimplemented. Branch `recovery/21g-4e607dd` preserves the recovered head. The importer, test assertions and protected runtime/data remain unchanged throughout recovery. Checkpoints `8271d21` and `e2db806` retained fresh audit evidence and the subsequently observed E14 failure before the long run finished.

Prior temporary raw logs were absent, so the requested verification was performed freshly. The incremental machine-readable record is `audit/evidence/version-21g-recovery.json`. It records the tested commit/tree, exact commands, exit codes, counts, private-log hashes, failure diagnostics and memory-event deltas. Raw output remains under ignored `.qa/21g-recovery/`; sourcebook text and secrets are not added to this record.

| Fresh recovery check | Actual result |
| --- | --- |
| Focused source/manifest/subprocess tests | **17 passed / 0 failed**, exit 0, 84.2 s |
| Original independent audit | **16 passed / 0 failed**, exit 0, 27.4 s |
| Complete Version 21D audit | **23 passed / 0 failed**, exit 0, 283.8 s; D05/D16/D20 remain corrected |
| One complete regression | **462 tests: 460 passed / 2 failed / 0 skipped / 0 cancelled**, exit 1, 1,742.2 s (29.0 min) |
| Narrow diagnostic of the two failed cases | **2 passed / 0 failed**, exit 0, 203.3 s; original assertions and 20-second limits unchanged |
| Production build after the failed complete run | **Passed**, exit 0, 5.3 s; existing Vite size warning |
| Actual store verification | **Passed**, exit 0; revision 1 / zero imported additions / unchanged projection hash |

The complete run used concurrency 1, a 35-minute process deadline and 20-minute Node test deadline. There was no overlapping full run. The shared child limit stayed 20,000 ms. Both failures were explicit helper deadline terminations:

| Failed assertion | Affected operation | Retained diagnostics |
| --- | --- | --- |
| E14, `tests/import-lifecycle.test.js:155` | Import `a` after explicit withdrawal/restaging/reapproval | elapsed **20,044 ms**, status null, signal **SIGTERM**, error **ETIMEDOUT** |
| Disjoint concurrent-import scenario, `tests/import-transactions.test.js:18` | Restaged import within the `b`/`c` loop; the full log does not identify which iteration | elapsed **20,069 ms**, status null, signal **SIGTERM**, error **ETIMEDOUT** |

All memory-event counters had delta zero; this recovery environment recorded zero OOM events/kills. Thus the immediate cause of these two fresh null statuses is the helper's deadline termination, not an OOM kill. Why command execution exceeded that deadline is not yet isolated. Resource contention, slow repeated replay, host variation or another runtime issue must not be asserted as proven from these observations. The older 21F incident still lacks its own signal/error evidence.

The narrow diagnostic added read-only spawn tracing in an ignored temporary preload. It changed no options, results or test assertions. Reapproved `a` imported successfully in **18,716 ms**, and `c` imported in **18,647 ms**, leaving little margin under 20,000 ms. Both scenarios then satisfied every original assertion. These individual passes **do not supersede the failed complete run**, prove parallel-load reliability or justify simply increasing deadlines. A terminated real command may have an uncertain commit outcome under the existing 21A protocol; the failed disposable-fixture outcome was not independently retained for reconstruction. No real import/rollback/recovery mutation was performed during this recovery task.

The build still generates Worker SHA-256 `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`. Store projection hash remains `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. No application/test code, player data, pilot definition, authentication, DM control or gameplay calculation changed. Recovery adds documentation and the validation record only. No deployment; the live Site remains Version 21.

**Recovery is complete; fresh validation is NOT GREEN.** Source-lineage, original-byte and manifest requirements are recovered and pass the unchanged independent assertions, with no remaining failed audit IDs. The two full-regression deadline failures remain an explicit blocker to an unqualified Version 21G readiness handoff. Profile the affected commands/history-validation cost and establish a measured execution-budget policy before changing limits or claiming reliable full-suite completion. The independent reviewer must receive this blocker, not only the historical 462/462 result. No Version 21H, Version 22, bulk import or runtime activation is started.

## Version 21G-V — measured timeout correction · 2 November 2026

The recovered full regression's two failures are preserved above. Fresh profiling reproduced both in a serialized selected run: **0 passed / 2 failed**, exit 1, 206.0 s, unchanged 20-second child deadlines. E14's reapproved `a` import terminated at 20,031 ms; the disjoint scenario's `c` import terminated at 20,033 ms. A separate diagnostic allowed the same original scenarios to finish under a temporary 60-second infrastructure budget with two test workers: **2 passed / 0 failed**, exit 0, 129.6 s. No application or audit assertion was changed.

The slowest completed import took **22,868 ms**. Direct child diagnostics record **24.013 s user CPU + 2.433 s system CPU**, peak RSS **900,212 KiB**, one nonblocking flock subprocess **4.99 ms**, nine fsync calls **17.03 ms**, reads **411.29 ms** and writes **106.05 ms**. V8 sampling estimates **14.94 s / 22.76 s** in `stable` and its canonical-object replacer, plus 1.31 s GC. Canonical work occurs repeatedly through `checkBatch`, `replayHistory`, generation/review hashes and transaction matching. The fixture legitimately uses the full **16,814-entry / 26,317,892-byte reference JSON inventory** and roughly 20 MB of retained catalog history. These paths are synchronous CPU work; no asynchronous event-loop task is needed to release the nonblocking lock. Successful complete state/restart assertions distinguish this reproduction from deadlock or stalled commit. CPU throttling and OOM counters did not increase during the monitored diagnostic interval. Cross-exec `/proc` did not expose child processes, so direct child resourceUsage and V8 profiles supply the process evidence.

**Confirmed defect: the fixture harness treated a 20-second infrastructure watchdog as a universal correctness deadline even though legitimate retained-history verification exceeds it.** Small variations in CPU/GC/startup/I/O cost can cross that boundary. The exact historical host variation is still unknown; contention, lock starvation and OOM are not asserted as the explanation. There is no demonstrated application-integrity defect in these two scenarios. Repeated full-history serialization remains a scalability cost for later profiling/capacity review; this milestone deliberately does not add security-sensitive caches or change canonical signature bytes.

Test-policy correction: fixture CLI processes receive a named **60,000 ms** infrastructure watchdog (2.62 times the longest measured successful command), terminated with SIGKILL so a trapped SIGTERM cannot leave the synchronous helper waiting indefinitely. The default test command uses **file concurrency 1** and a **300,000 ms per-test watchdog**; final verification additionally has an explicit whole-suite deadline. This budget is for disposable offline fixtures, not a production SLA, functional lock timeout or guarantee for bulk imports. Explicit behavioral deadlines remain independently specified; existing deadline/signal/failure assertions are unchanged. Two additional cases verify ordinary success/failure is never retried or converted and a deliberately stalled child is terminated even if it traps SIGTERM. Watchdog checks: **3/3**, exit 0. No full run was repeated to obtain a green result.

Implementation scope: `package.json`, `tests/helpers/subprocess.mjs`, `tests/helpers/import-store.mjs`, `tests/import-subprocess.test.js`; documentation and aggregate diagnostic evidence only. All importer/application code and independent assertions remain byte-for-byte unchanged. Measurements involve synthetic fixture stores, not real imports or player records. Raw logs/profiles remain ignored under `.qa/21gv`; aggregate evidence is committed in `audit/evidence/version-21gv.json`. Final post-policy runs are pending at this checkpoint. No deployment, 21H/22 or bulk import.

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

Actual changed files (nine): `package.json`; `tests/helpers/import-store.mjs`; `tests/helpers/subprocess.mjs`; `tests/import-subprocess.test.js`; `ARCANUM_PROGRESS.md`; `ARCANUM_RULES_COVERAGE.md`; `ARCANUM_IMPORT_FINAL_AUDIT.md`; `ARCANUM_IMPORT_PIPELINE.md`; `audit/evidence/version-21gv.json`. Raw diagnostic and validation logs remain ignored under `.qa/21gv/`; the committed aggregate record retains commands, exit statuses, counts, timings, resource counters and hashes.

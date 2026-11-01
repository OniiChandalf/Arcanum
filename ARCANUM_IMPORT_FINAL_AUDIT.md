# Arcanum 3.5 — Version 21D independent final import audit

Review date: 1 November 2026. Implementation examined: `48523a72a0c0c8a58c193a2bf826fd2ee6f25583`.

Current correction status: the Version 21E addendum at the end records the focused correction of F06 and F08. The original 21D findings and measurements below remain historical evidence. F01–F05 and F07 remain open; both overall readiness decisions remain negative.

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

# Arcanum 3.5 · independent Version 21H release review

Reviewed application commit `3ed68e6`. **Decision A — NOT READY — CORRECTIONS REQUIRED.** A genuinely approved feat can lose exclusive ownership of its public ID after approval and still pass the production preflight and snapshot recovery. A runtime adapter consuming that result could associate a saved selection with the wrong definition. The live application has no imported-feat consumer. The two reproductions used disposable synthetic stores and demonstrate a pre-activation defect, not an observed change to a player's character.

**Decision B — NOT READY — ADDITIONAL VALIDATION REQUIRED.** Resolve the identity defect before expansion. The only implemented category schema is for feats. The real verified store is revision 1 with zero added rules. The three pilot comparisons preserved their existing definitions. Registry membership, PDF ingestion, page indexing, source verification, signed approval and executable rule coverage measure different things.

## The release blocker

**BLOCKER · current ownership of a rule's own ID.** Stage a feat against inventory that contains no matching ID, verify its source, record an authorized review and commit it. Subsequently introduce a different legacy catalog entry under the same public ID. No access to signing secrets or modification of signed history is needed for the catalog change. An ordinary update of the legacy inventory is sufficient.

| Independent acceptance gate | Expected | Observed at the reviewed commit |
| --- | --- | --- |
| H01. Add another legacy feat with the imported feat's ID and different definition | Reject projection. An unrelated ID in the same control inventory must pass. | The unrelated control passed. The conflicting projection also returned normally. |
| H02. After a genuine CLI import of a projectable synthetic feat, add a legacy spell with its ID | Both CLI preflight and recovery must refuse the ambiguous generation. | The exported feat was present before the collision. Both processes returned **0** after the collision. |
| H03. Resolve an approved alias prerequisite, withdraw its parent, roll back the dependent import and replay from JSON | Neither parent nor dependent may reappear. Retain three import/rollback events. | Passed, including the check of the original canonical dependency binding. |

`validateCurrentReferences` builds an index over current legacy entries and imported records. `currentReferenceBindings` compares historical and current prerequisite targets. Its ownership check calls `identityLabelErrors`, which skips **every entry with the same raw ID**. That skips the imported row itself but also skips a new, incompatible legacy row. A feat without prerequisites need never resolve itself in that index. The signature still authenticates the reviewed payload. It cannot establish uniqueness against inventory introduced later. Distinct source-specific variants remain legitimate when they have unambiguous identities. Display-name merging would not fix this defect.

Reproduce with `timeout -k 5s 5m node --test --test-concurrency=1 --test-timeout=240000 audit/import-release-readiness.test.mjs`. Two assertions deliberately remain red. H02 invokes the same filesystem-aware validator used by the production build and separately exercises actual recovery. The genuine production build uses the real, collision-free store.

## Integrity checks and their boundaries

| Guarantee examined | Evidence and conclusion |
| --- | --- |
| Concurrent writes and logical atomicity | `transaction.mjs` holds a nonblocking kernel flock from read to acknowledgement. The fsynced snapshot rename commits catalog and projection together. The original two-process audit checks retention or explicit rejection. The existing transaction suite exercises failed fsync, renames and killed writers. A failed response after commit can require recovery and idempotent retry. These guarantees assume cooperating writers on the supported local Linux filesystem. |
| Modified stages, rehashed proposals and revocation | `checkBatch` reconstructs assessment from retained evidence. Signed batch, action, ordered review chain and generation are checked on import. The original relabel/re-hash case and D06–D09, D17 cover tampering, splicing and copied approvals. A reviewer label in input is no authenticated person. Authority resides in the protected operator key and trusted launch configuration. |
| Projection, rollback and recovery | `replayHistory` reconstructs imports, reviews, origin generations, withdrawals and rollback. Eventless projections fail. D12–D14, D21 and D23 cover publication holds, tampered snapshots, interrupted exports, current source checks and the active introducing event. H03 checks withdrawal plus dependency holding plus rollback. A whole valid older backup can still be restored without an external monotonic head. Treat backup custody and freshness as operator responsibilities. |
| Typed identity and dependencies | D01–D04 and D15/D19 exercise aliases, category disagreements, preserved identities in projections, changed prerequisite definitions and later unrelated imports. Held dependencies do not silently rebind upon replacement. H01/H02 expose the separate self-identity gap. A verified dependency binding is not proof that the character has acquired the feat, skill ranks or qualifying choice. |
| Original bytes, lineage and manifest generation | `validatePendingInputs`, `projectCatalog` and `validateCurrentSource` bind file-manifest input, current local original/derivative hashes and retained lineage to the introducing event. D05/D10/D16/D20–D22 cover lost lineage, changed original bytes, page evidence, unsupported versions and recovery. Pure in-memory projection cannot attest current external bytes. Legacy evidence without a manifest binding cannot be silently promoted. Changed pending inputs need review. Semantic extraction accuracy and publisher rights remain separate human decisions. |

The master plan, progress, coverage, pipeline, source registry and prior audit supply the historical scope. Code, acceptance tests and retained evidence determine the conclusions above. No separate `ARCANUM_QUALITY_STANDARD.md` is present. No application source, existing assertion, signing protocol, character, deployed version or gameplay calculation was changed for this review.

## Mechanical suitability and minimal runtime contract

The PHB checks in `tests/import-identities.test.js` verify extracted-page hashes and the relevant sections for Cleave, Combat Expertise, Dodge and Great Cleave. These cover ability thresholds, another feat, multiple prerequisites and BAB. The pilot Improved Initiative has no prerequisite. A separate check of Complete Adventurer, PDF page 110, located Leap Attack with Jump 8 ranks and Power Attack in its section. Ranks are purchased ranks, not a skill check total. Mobility's PHB section on PDF page 98 illustrates a context-specific AC benefit outside the import schema's additive initiative/save targets. These are checks of available extracted sources, not new imports or a fresh certification of all errata.

The import AST can retain all/any alternatives and typed references with a minimum. The existing deterministic evaluator handles all/any, ability, BAB and named feat identities/choices with met, unmet and review outcomes. It does not execute a generic typed skill, class feature or spell threshold. Preserve alternatives instead of flattening them into simultaneous requirements. A missing fact requires review. Free-text exceptions, arbitrary condition names, unrecognized context keys, repeatability and unsupported benefits need explicit capability decisions. Presence of matching source prose and a signed review establishes neither an executable operation nor a complete transcription.

After the blocker is corrected, use the following narrow contract.

1. Produce a rights-eligible, validated adapter input offline, under the importer lock or from an immutable validated snapshot. Bind exact artifact bytes to a trusted release digest, catalog revision, review sequence, schema, current reference inventory and source/manifest evidence. Consume the same bytes that passed validation. Publish or invalidate the active generation explicitly on withdrawal, rollback, dependency or source change. If the current generation cannot be established, withhold imported selection and effects. An already-open client needs a freshness check before applying a stale generation.
2. Resolve a typed canonical identity to **one** current public ID with a compatible source, version and approval origin. Keep saved IDs and choices intact. Preserve old selections for inspection when held. The three preserved NOOP pilot entries have no newly introduced imported effect. Existing consumers already grant Improved Initiative, Great Fortitude and Iron Will. Use explicit verified ownership mapping and one contribution per mechanical source.
3. Use a closed capabilities table and the shared prerequisite and modifier engines. Translate only completely supported ASTs and effects at the appropriate acquisition phase. Reject unknown operations, phases, conditions, exceptions and missing facts. Never evaluate imported strings as code. Bypass the legacy prose/name fallback in `src/rules.js::featProblems` for imported records. Begin with reviewed, unconditional additive save/initiative effects only where ownership is proven.
4. Before activation, require normal-entry-point tests for old saved characters, alias/choice and category drift, AND/OR and unknown facts, rank versus bonus, dry-run/selection parity, once-only effect application, revocation during an open session, rollback and mismatched/cached release artifacts. Continue to separate displayable, selectable and executable records.

## Performance and coverage

**DOCUMENTED LIMITATION** · Bounded fixture admission and offline projection are practicable for small batches. Full replay is unsuitable for character renders. In a fresh synthetic measurement, one event containing three rules and no legacy inventory took 26.4 ms to replay/project. The resulting 5,881 bytes took 19.8 ms for 1,000 JSON parses in one warm process. Parsing authenticates nothing. Real-store CLI verification with no imported additions took 1.21 s. These observations are not production service latency measurements.

The retained 21D capacity probe with 16,834 legacy comparison entries grew from 2.54 MB of catalog at one event to 20.35 MB at eight. Projection replay grew from 0.60 s to 6.96 s. In the retained 21G-V two-worker trace, one successful CLI import took 22.87 s, including about 15 s of sampled canonical serialization, 5 ms of flock acquisition and 17 ms of fsync. The exact historical host variation is unknown. The fixture watchdog now terminates even a child trapping SIGTERM after a finite infrastructure budget. Existing functional failure/timeout assertions were preserved. Default suite concurrency is one. The complete baseline had zero skipped or cancelled tests. There is no evidence that a gameplay read needs full replay if a trusted immutable projection is built once. A cache needs both authentication and invalidation.

**HIGH PRIORITY before expansion** · Measure a representative larger protected batch, including OCR/layout ambiguity, genuine errata, queue throughput for human review, dependency changes, retained original-byte storage, interrupted recovery and memory ceilings. The registry has 37 sources. The coverage report distinguishes 34 indexed sources, 7,144 indexed pages including 1,117 OCR pages, and 16,814 searchable entries from the much smaller verified mechanical subset. Only the feat schema is implemented. Cross-category identity vocabulary does not supply spellcasting, class progression, template or monster mechanics. **FUTURE IMPROVEMENT** · Consider indexed immutable evidence and verified checkpoints after correctness gates pass and representative measurements justify a change.

## Build and access boundary

**HIGH PRIORITY before publishing new artifacts** · The earlier 21G-V packaging failure is reproducible under controlled interference. `build-worker.mjs` recursively enumerates the Vite output, hashes files, and copies them in a later pass. In a private temporary build tree, removing synthetic JSON after hashing produced the same ENOENT at copy. Keeping the file present produced a successful build that included `/.rsync-tmp/synthetic.json` in its reference manifest. This demonstrates a race and an overly broad input set. The original writer is unidentified. There is no evidence of a live deployment incident or disclosure. Use a clean private output directory, an explicit release file list, and copy the verified bytes or verify the copy. Reject unexpected files and test both interference cases. Reproduce the diagnostic with `node audit/probe-release-build.mjs`.

A fresh production build from an isolated archive of the reviewed commit passed in 5.18 s. Its Worker SHA-256 was `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`, identical to the prior isolated build. All 37 reference paths had tracked public-source counterparts in the archive, with zero hidden paths. Four frontend resources were embedded. A narrow scan of the matching Worker bytes found no private-key PEM header, staging path literal or transaction-file literal. The clean result and the synthetic interference results describe different build conditions.

The actual Worker entry wraps its content handler with `protectWithPassword`. Local request tests cover anonymous GET/HEAD, range/cache requests, invalid sessions, missing secrets and the separate admin upload credential. Original PDFs and restricted reference material may be served to authorized readers. Do not deploy the raw Vite intermediate as a public static site. Operator keys and staging evidence belong outside delivery artifacts. The measured build contains the established reference set. It does not certify every future free-text field for publication. Private non-SRD records may be assessed and retained under publication hold. The current web projection uses a separate reviewed-open-content policy. Private possession does not establish redistribution permission.

**DOCUMENTED LIMITATION for the adapter** · The R2 reference reader uses mutable keys and returns object metadata. A synthetic handler with expected digest A returned HTTP 200 and body B when its storage binding supplied B. Shared-password access controls who may read. It does not authenticate those bytes as the current approved runtime generation. Use release-bound immutable bytes for any adapter. Production R2 contents, live HTTP responses, DM identities, physical power-loss and distributed filesystem behavior were not tested. The Sites control plane reported active Version 21. No deployment was requested or performed.

## Validation record and next action

The retained full regression baseline is **464/464** on the same application and test code. Git shows only documentation and evidence differences from its tested policy checkpoint to `3ed68e6`. No new full regression was necessary for a negative release decision with two independently reproducible failing gates. Fresh checks used explicit deadlines, separate processes and disposable fixtures. Full details and output digests are in `audit/evidence/version-21h.json`.

| Check | Result |
| --- | --- |
| Original independent architecture audit | 16/16 passed |
| Complete 21D independent audit | 23/23 passed, exit 0, 269.3 s |
| Access controls and identity/PHB cases | 35/35 passed |
| New H acceptance gates | 1 passed, 2 failed (H01, H02), exit 1 |
| Build boundary diagnostic | Both synthetic outcomes reproduced |
| Current real store | Revision 1, zero additions, projection hash `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d` |

**Next implementation recommendation** · Correct self-identity validation before starting the adapter. Distinguish the exact imported owner from legacy and candidate entries by provenance. Check its public ID, canonical key and aliases against all current owners, including unreferenced rules and different categories. Allow legitimate source variants under distinct stable IDs. Require explicit reviewed reconciliation for material changes. Preserve signed history, the withdrawal repair path and legacy characters. Make H01/H02 pass through projection, preflight and recovery. Then repeat the original, 21D and H gates and the full regression against that correction. Address the separate build publication gate before releasing an artifact.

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

### Version 21J final verification · 3 November 2026

Implementation checkpoint `4f7aeb46a42c5baa40bf91c059827f2340cd0d85` was tested without changing prior assertions. The original diagnostic was preserved and run before correction, reproducing both vulnerable outcomes. The new normal-entry-point acceptance cases prove that valid corrected builds ignore persistent temporary JSON and never read the disappearing temporary path. The old minimal diagnostic fixture does not declare the new mandatory inputs and is retained as historical evidence.

| Check | Actual final result |
| --- | --- |
| Packaging tests | **14 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 1.291 s |
| One complete regression | **489 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 1639.381 s |
| Original independent audit | **16 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 30.688 s |
| Complete Version 21D audit | **23 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 272.843 s |
| Unchanged Version 21H acceptance gates | **3 passed / 0 failed / 0 skipped / 0 cancelled**, exit 0, 33.47 s |

The **489** regressions comprise all prior **475** plus **14** new packaging cases. The full run used `timeout -k 15s 40m npm test`, file concurrency 1, existing 300-second per-test and 60-second fixture watchdogs. There was one complete run, with no overlap or retries. Memory-event counters were identical before and after. No failed assertion or unexplained timeout occurred.

The final two isolated production builds both exited 0 in **4.747 s** and **4.58 s**. Worker bytes, hosting bytes, all **37** reference files and the serialized manifest matched exactly between runs. Every copied reference matched its manifest digest. The output set contained exactly two dist files and 38 reference-cache files including the manifest. No temporary files, symlinks, original PDFs, staging data or signing material entered those inspected sets. The preserved Worker SHA-256 is `0f319169ce03f9c6d5a6927b02f5f48ccd602efcfca064d6a3a9303535c69600`, matching the pre-change production bundle. All required legacy routes/content are preserved. Existing Vite size warnings remain.

An additional ordinary working-checkout build passed before the checkpoint. The Sites checkpoint archive was inspected and contained only `dist/server/index.js` and `dist/.openai/hosting.json`, with no other file types. Source synchronization and archive preparation did not deploy a version. Real-store verification passed at revision **1**, zero additions, projection hash `ef33dc7d040845d5e7d8df1ac5f1e71e6eebc8703b707a46f4e5cd0b0584435d`. Importer code, source catalogs, player-facing code/data, authentication, DM controls and all existing independent assertions remain unchanged.

Actual changed files are `package.json`, `scripts/build-worker.mjs`, `scripts/build/inputs.mjs`, `scripts/build/reference-inputs.json`, `tests/build-packaging.test.js`, `ARCANUM_BUILD_PACKAGING.md`, `ARCANUM_IMPORT_PIPELINE.md`, `ARCANUM_IMPORT_RELEASE_READINESS.md`, `ARCANUM_PROGRESS.md`, `ARCANUM_RULES_COVERAGE.md` and `audit/evidence/version-21j.json`. Exact commands, exit codes, counts, output digests and both isolated build inventories are retained in the evidence JSON. Raw logs remain ignored under `.qa/21j`.

The specific 21H temporary-input and second-read packaging findings are corrected for the supported production build. Arbitrary writes after a completed handoff remain an external workflow constraint. Keep builds/uploads serialized and reject a failed build. Compiler/dependency changes or reference allowlist edits require review. Byte reproducibility is scoped to identical inputs/toolchain, not container timestamps or different compiler versions.

**Ready for the next independent bounded Version 22 readiness decision.** This is a completed packaging correction with preserved 21A–21I protections, not an independent certification of the runtime adapter or bulk-import capacity. The historical 21H decisions require the next review to consider the 21I and 21J corrections. No Version 22 work, additional import, deployment or following milestone was begun.

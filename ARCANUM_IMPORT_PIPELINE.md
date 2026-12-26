# Structured rule imports — version 21

Current contract: Version 21G source/manifest rules and the Version 21G-V test execution policy below supersede their historical descriptions. Versions 21A–21G corrections still require independent Version 21H review; earlier milestone descriptions and passing tests do not establish runtime or bulk-import readiness. See `ARCANUM_IMPORT_FINAL_AUDIT.md` for evidence and limits.

## Scope and boundaries

This is a **development-time**, local/repository-backed import foundation. It has no HTTP upload endpoint, runtime PDF reader, AI calculation service, DM authorization change or character migration. Inputs, staging, reviews and audit history persist in Git. `rule-import/` is outside `public/`, is not imported by frontend/Worker entrypoints, and is not included in the deployment archive.

The production-facing approved reference projection is `src/rules-data/imported-rules.json`. It is empty at revision 1 because all three pilot feats already exist. It is validated by the existing production preflight. **There is no new runtime consumer of imported definitions in v21.** Importing a record does not activate a feat benefit or create a picker entry; a future, tested category adapter must explicitly consume supported data. Existing engines/catalogs remain authoritative. This prevents imported metadata from becoming executable by accident.

## Components

| Component | Responsibility |
| --- | --- |
| `scripts/rule-import/registry.mjs` | Existing source registry validation/registration, byte SHA-256, deterministic canonical JSON and digests |
| `schemas.mjs` | Common metadata, feat-specific schema, existing prerequisite AST validation, strict effect whitelist; category-extension registry |
| `pipeline.mjs` | Extraction adapters, explicit per-record stage results, source-review receipts, references/conflicts and review decisions |
| `catalog.mjs` | Approved-only immutable transactions, no-op repeat imports, revision journal, latest-import rollback, safe publication projection |
| `io.mjs` | Local file boundaries, existing catalog comparison adapter, manifest loading, build-time integrity checks |
| `scripts/import-rules.mjs` | CLI preview, stage, approve/reject, dry-run, import, rollback, verify, bindings, verify-bindings |
| `runtime-bindings.mjs` | Version 22A: offline derivation of the sanitized feat runtime view from authorized history |
| `rule-import/pilot/` | Three JSON proposals, input manifest and explicit source-review receipts |
| `rule-import/staging/` | Persisted assessed batch and final approval receipt |
| `rule-import/catalog.json` | Import/rollback audit journal and approved records; not frontend data |

## Explicit stage results

Each assessed entry always has all ten stages, with PASSED, FAILED, BLOCKED or PENDING and concrete errors. A failed stage blocks later stages. Review/import begin PENDING; the committed transaction records their final PASSED outcomes without mutating the reviewed staging digest.

1. **SOURCE_DOCUMENT**: registered source/file, verified 3.5 edition, byte hash, exact declared file hash. Missing/changed files or mismatched editions fail.
2. **SECTION_EXTRACTION**: locate one explicit HTML heading anchor, or one recorded page from extracted page JSON. Missing/ambiguous headings and unsupported input formats fail.
3. **RULE_IDENTIFICATION**: supplied section heading/name must match. No guessing a rule from arbitrary prose.
4. **STRUCTURED_DATA**: require a structured JSON proposal with separate source facts and mechanical data. Automatic general-language mechanics extraction is not implemented.
5. **SCHEMA_VALIDATION**: validate common fields and a registered category schema; reuse `validateRequirement`. Unknown effects/fields/types fail closed.
6. **SOURCE_VERIFICATION**: compare section hash and source-fact occurrence, then require a reviewer receipt bound to the exact rule digest and source-reference digest. Any claimed errata override requires a matching registered, reviewed errata hash. A hash match alone never grants verification.
7. **CONFLICT_DETECTION**: duplicate batch IDs, unresolved dependencies/prerequisites/related IDs, conflicting existing definitions and new IDs duplicating known names fail into CONFLICT_REVIEW. Unmodelled existing definitions require review rather than an optimistic match.
8. **STAGING**: preserve the record and all stage results. Valid records are SOURCE_VERIFIED and awaiting catalog approval; failures remain recorded for review/rejection.
9. **REVIEW**: explicit APPROVED or REJECTED decision, reviewer and note bound to the complete batch digest. Source review and catalog approval are separate steps.
10. **APPROVED_IMPORT**: approval, current source-registry digest and current catalog inventory must match before a private catalog transaction can commit. Web-export rights are checked separately at projection time. Existing equal records are preserved, never replaced.

An import journal entry distinguishes EXISTING_PRESERVED from newly IMPORTED. The importer does not silently update existing rules. A changed definition needs a future explicit revision/conflict resolution workflow; v21 only adds new approved identities or preserves known equal ones.

## Input formats and common record

Supported manifests/proposals/receipts are UTF-8 JSON. Extraction supports `html` heading sections and `page-json` with `{pages:[{text:...}]}` plus a 1-based `pdfPage`. PDF/RTF/OCR execution is not newly added; reuse `scripts/extract-books.py` and review the resulting artifact first. A whole new sourcebook is added to the reference index with `scripts/add-book.py` (append-only, pinned toolchain; IMP-004), which is separate from this signed pipeline. Never run the whole legacy extraction/import scripts blindly or reinterpret extracted text during gameplay.

A common proposal has:

- `schemaVersion`, stable `id`, `name`, category and exact `ruleSet`.
- `source`: book/file IDs, actual file hash, section, anchor or PDF page, normalized-section/page text hash.
- `extraction`: EXTRACTED and method.
- `sourceFacts`: benefit/special facts, separate from `mechanics`.
- `dependencies`, existing prerequisite AST or explicit null, `exceptions`, `relatedRules`, `errataRefs`.
- Independent declared `implementation`, `tests`, and `licensing/publication` metadata.

The pilot files are concrete schema examples. A proposal cannot assert a verification field. Extraction, schema, source, review, import, engine integration and tests are not a single completion flag. In particular:

- Engine status remains NOT_INTEGRATED regardless of an input's claim. Passing the effect schema only means its representation is understood.
- Test status remains UNVERIFIED by the pipeline; `declaredTestStatus` preserves the proposal's claim. A developer must run/check the actual named tests and record their evidence. The pipeline does not fabricate test execution from a file path.
- The common format reserves feat, spell, race, base-class, prestige-class, class-feature, skill, equipment, magic-item, monster and condition categories. Only the **feat schema** is implemented. Other categories fail explicitly until a distinct schema/adapter is registered; spells and class progressions are not squeezed into feat mechanics.
- The current feat mechanical schema accepts declared General/etc. type, fighter eligibility and a list of additive initiative/Fortitude/Reflex/Will modifiers, with source identities, recognized bonus types and optional condition/exact-context fields. It accepts no scripts, formulas, dice evaluation, multiplication or unsupported operations. Supported operation names come from the existing shared modifier policy; stacking is never duplicated here.

## Resume / run a batch

From the repository root (dependencies are already in package.json):

```sh
node scripts/import-rules.mjs preview rule-import/pilot/manifest.json
node scripts/import-rules.mjs stage rule-import/pilot/manifest.json rule-import/staging/core-feats.json
```

Preview is read-only. Stage writes only under the normalized `rule-import/staging/` directory. Read the staged records and failures, compare the actual source sections, and record separate source-review receipts. Such receipts are developer declarations, not cryptographic proof of publisher identity or an authenticated DM role. They contain `ruleHash`, `sourceFingerprint`, reviewer/date/note and any reviewed errata checks. Pilot receipts also retain independent PHB page hashes.

After checking the exact preview, explicitly approve or reject:

```sh
node scripts/import-rules.mjs approve rule-import/staging/core-feats.json rule-import/staging/core-feats-approval.json 'Reviewer name' 'Specific review findings'
node scripts/import-rules.mjs dry-run rule-import/staging/core-feats.json rule-import/staging/core-feats-approval.json
node scripts/import-rules.mjs import rule-import/staging/core-feats.json rule-import/staging/core-feats-approval.json
node scripts/import-rules.mjs verify
```

Use `reject` instead of `approve` to record rejection, including for a failed batch. Correct source/proposal/conflict errors and restage; never edit a staged result to bypass checks. Review names/notes are explicit local development metadata. This CLI is not exposed to players and does not pretend the existing shared table password establishes separate DM roles.

The no-op pilot import is recorded as revision 1: **0 additions / 3 preserved**. Repeating its import is NOOP. A fresh preview also compares equal. Stable IDs and saved character references are untouched.

## Feat runtime view (Version 22A)

`src/rules-data/feat-runtime-bindings.json` is a derived, sanitized view of which imported feat comparisons may be attached to an existing engine owner. It is regenerated explicitly and checked by the build preflight:

```sh
node scripts/import-rules.mjs bindings          # derive and write the view (import lock)
node scripts/import-rules.mjs verify-bindings   # re-derive and compare, no writes
```

Run `bindings` after every approve, reject, import or rollback. The build re-derives the view and fails on a stale or altered file. The view never grants anything by itself and contains no source text, reviewer notes, signatures or retained evidence. The derivation and hold reasons are described in `scripts/rule-import/runtime-bindings.mjs`; the runtime contract is in `src/engine/feat-runtime.js`. With the real store (only the pinned legacy checkpoint) all three pilot IDs are held as `LEGACY_CHECKPOINT`, so the view has zero bindings.

## Rollback and interruption recovery

`rollback` restores the preceding approved-rule snapshot and appends a new audit revision; it does not erase prior events or change existing legacy catalogs:

```sh
node scripts/import-rules.mjs rollback 1 'Reviewer name' 'Reason for reverting the latest import'
```

Only the latest import can be rolled back; later changes require explicit review. New-record transactions and rollback are covered with controlled in-memory fixtures; the actual pilot only recorded preserved duplicates. Do not execute the command above on the checked-in pilot merely for demonstration.

Writes use temporary-file rename. A catalog/projection update spans two files; a process interruption between them deliberately makes build validation fail closed on projection mismatch. Restore both from the last Git commit/snapshot, or regenerate the projection from the reviewed journal before rebuilding. There is no claim of a cross-file database transaction.

Registry/inventory changes invalidate pending approval. Content/source changes invalidate source receipts. Approval is exact-batch, not a reusable permission to import a whole book. Re-imports create no duplicate rules. No automatic source precedence, errata replacement or conflict waiver exists.

## Private-group use, protection and licensing

Only records and sources explicitly marked reviewed OGL 1.0a Open Game Content can currently enter the production projection. Unknown/proprietary material can be extracted, mechanically validated, source-reviewed and explicitly approved into the protected development catalog. Uncertain web use remains held and is excluded from the web projection; mechanical approval never changes its licensing metadata. License evidence is retained and hashed. No uploaded book is assumed to be OGC. Future protected runtime adapters may support additional books subject to reviewed use/access restrictions. This narrow web projection is not a limit on supported sourcebooks or private mechanical processing; never relabel proprietary content as SRD. No commercial distribution workflow is intended.

Projection strips source facts, raw documents, private reviews and audit history. It emits only selected structured fields and NOT_INTEGRATED engine status. The pilot exports no new rule records; its retained source/legal documents are developer evidence outside the web bundle. Existing protected book access is unchanged. No legal opinion about an entire commercial source is implied.

## Next session checklist

1. Read this document, registry document, progress and coverage. Start from the committed catalog/journal; run tests before editing.
2. Choose a small source slice with verified identity and recorded use restrictions; this may be a non-SRD supplement. Register its actual bytes/edition/rights; keep private material out of public assets.
3. Reuse the extraction adapters and supply explicit stable IDs/structured proposals. Add a category-specific schema only when necessary.
4. Reuse prerequisite AST and shared modifier operations; do not execute imported text. Add dependency/alias adapters after source review rather than guessing matches.
5. Review source receipts and exact conflicts, stage, dry-run, approve and import. Keep existing verified records unchanged.
6. Add independent numerical/source tests and, only in a separate scoped integration milestone, a runtime category consumer. Run the full suite, production build and document actual coverage before publication.

Backlog retained: **cleric-domain class-skill grants and acquisition timing**, missing-history adapters based on real exports, advanced effect operations and unrelated rule systems. None is implemented by this milestone.

## Interrupted-session recovery

Recovered the complete uncommitted v21 implementation, pilot approval/journal and prior351-test/build results. No deployment or catalog transaction was left half-written: revision1 agrees with its projection and the pilot re-import is NOOP. Final resumption separates private approval/import from web-export rights and adds a non-SRD/proprietary controlled fixture covering source verification, local import/reload, export withholding and rollback. This is a fixture, not a claim that new supplement content has been source-verified. Final full suite:352 passed/0 failed (309 prior +43 importer tests). Production build passes. No UI change or new browser/mobile visual verification.

## Version 21A transaction protocol · supersedes the two-file write protocol

The importer remains an offline development CLI. It does not run in the deployed Cloudflare Worker. All CLI operations now use a nonblocking Linux `flock` lock on the persistent `rule-import/.transaction.lock` inode. Build preflight uses the same lock. An overlapping process receives a busy error and must retry. The parent Node process retains the inherited open file description after the flock utility exits; closing the descriptor or process termination releases the kernel lock. Never unlink or replace the lock file while a process could hold it. It is ignored by Git.

A mutator holds the lock across validation, reading inputs, existing inventory/revision checks, calculation, commit, export and final validation. A disjoint stale batch must be restaged and reviewed against the new inventory. No automatic merge changes the reviewed proposal. Repeated committed batches retain their existing NOOP behavior.

The first actual new import or rollback durably creates `rule-import/transaction.json`. No migration is performed for the unchanged legacy pilot. The snapshot is one JSON document containing the complete catalog (rules, events and embedded supplied batch/approval for each new import), the exact projection, a parent digest and a checksum. This is the authoritative commit. Every subsequent snapshot includes the catalog's previous event history. Keep this file with the catalog, staged evidence and projection in version control and backups.

Each JSON write uses a private temporary directory, exclusive file creation, file fsync, temporary-directory fsync, atomic rename and destination-directory fsync. Success is returned only after the authoritative snapshot and both compatibility exports have completed these barriers and preflight agrees. The snapshot rename is the logical commit point; its following directory fsync establishes the promised persistence barrier. The projection and catalog JSON files are compatibility exports of the same snapshot. They cannot independently establish a committed transaction when a snapshot exists.

A process exit or disk error before snapshot rename leaves the preceding committed state. An exit after rename can leave the new commit with incomplete exports. An fsync error or loss of the process before a response has an explicitly uncertain acknowledgement outcome. A command with a nonzero exit never reports successful import. It may already have committed, so recover and retry the same request rather than creating a new identity.

Preflight fails closed on a snapshot/export mismatch. It does not silently repair files while building. To recover, stop competing work and run:

```sh
node scripts/import-rules.mjs recover
node scripts/import-rules.mjs verify
```

Recovery acquires the same lock, checks the snapshot checksum/version, repeats its durability barrier and rewrites both exports from it. It is repeatable after another interruption and never appends a second event. Import replay after recovery returns NOOP for a committed request. Rollback uses the identical transaction path and retains its event. Recovering an interrupted rollback completes that committed rollback. Restoring only an old export pair is rejected against a newer snapshot.

If no snapshot exists and the original legacy pair is inconsistent, restore the reviewed pair from the same Git commit. If the snapshot is damaged, preserve it and restore the complete reviewed transaction state from one backup/commit. Do not edit its checksum to fabricate authority. Supplied evidence is retained atomically, but its authentication and semantic adequacy remain the Version 21B gate.

Guarantees apply to cooperating processes sharing one local Linux filesystem and reliable flock, atomic rename and fsync semantics. They assume stable directories, a functioning storage stack and no external process editing files outside the protocol. There is no distributed lock across independent checkouts, Git branches, network filesystems or Worker instances. This is the production-equivalent storage for the current offline importer, not a production server database. A future hosted importer needs a separately reviewed transaction implementation.

Interrupted temporary directories can remain after SIGKILL. They carry no authority and may be removed with writers stopped. Do not delete the lock inode to clear an apparent stale lock. The kernel releases locks when descriptors close. No elapsed-time lease or PID guessing is used.

## Version 21B approval authority and event reconstruction

This section supersedes unsigned approval and digest-only acceptance. The importer has no authenticated human accounts. The shared table password and a reviewer name grant no CLI approval authority.

The trusted boundary consists of reviewed executable code, the pinned public key in scripts/rule-import/approval-public.pem, the exact legacy checkpoint in scripts/rule-import/legacy-pilot-catalog.json, and operator launch configuration. Candidates, manifests, source documents, source-review declarations, staged outcomes, approval JSON and catalog files are inputs that must be checked. Source-review names remain declarations. By approving, the authorized operator explicitly endorses the retained evidence; they are not authenticated as separate source-reviewer identities.

Approval and rollback operations require the matching Ed25519 private key outside the checkout. The default operator key is an owner-only regular file in the user's private configuration directory. It was generated outside source control for this installation. The operator must preserve it securely outside the project and its exports. Losing it prevents new approvals; existing history remains verifiable with the retained public key. No automatic key rotation or revocation service is implemented. A future reviewed key transition must preserve verification of retained history.

Trusted launch configuration can select key files using ARCANUM_IMPORT_PRIVATE_KEY and ARCANUM_IMPORT_PUBLIC_KEY. These settings must never come from candidates, manifests, uploaded files or visitors. The test harness uses independent temporary keypairs through that same explicit operator configuration. The signing file must be absolute, outside the checkout, owned by the current process user, a regular nonsymlink file and inaccessible to group/other users. Only the public key is committed. Key possession identifies approval authority; reviewer text is descriptive.

Staging now emits schema version 2 with the exact registry, inventory, source-review declarations and retained source bytes (base64 plus format). Every assessment is reproducible from this evidence. checkBatch reconstructs extraction, source/schema verification, conflict detection, actions and all ordered stage outcomes, then compares the entire rebuilt batch. Recomputing a digest after changing flags cannot fabricate a valid transition. The schema version 1 pilot stage and unsigned receipt remain unchanged as historical evidence, but must be restaged and explicitly reviewed for any future approval.

The approve command takes the normal store lock, validates existing history and source-file integrity, compares the current registry and inventory with the staged evidence, reruns assessment and signs the review. The signed payload binds the exact batch and its rule IDs/types/content, document hashes and bytes, source-review evidence, review outcome, action, catalog schema, current catalog history digest and operator key fingerprint. Blank reviewer/note, unknown decisions, missing key access and a mismatched key fail closed. No import JSON selects a verification key or grants authorization.

Import verifies that signature and the exact reconstructed evidence again, checks current registry/inventory and catalog-history binding, and retains the batch/approval with its import event in the existing 21A atomic snapshot. A repeated already-committed request returns NOOP. A different payload cannot reuse its signature. After a rollback, a new review against the current catalog history is required before reapplying an old proposal. This intentional approval-policy change preserves the 21A transaction/recovery guarantees while preventing reuse across different histories.

Rollback authorization is signed over its target, new revision, reviewer/note and entire prior catalog digest. Preflight and productionProjection reconstruct the catalog by replaying authorized events and checking every resulting event, beforeRules snapshot and final rule record. Orphan records, changed approvals, altered event metadata, unsupported catalog versions and inconsistent revisions fail. A matching pair of forged output files or a recomputed transaction checksum does not establish approval. Recovery verifies history and its exact projected output before exporting the retained snapshot. Public output also requires both historical signed source rights and current rights to permit export; changing current source metadata alone cannot widen a held approval.

The sole grandfathered checkpoint is the exact Version 21 pilot with one NOOP event, three preserved existing feat IDs and zero new rules. It was independently checked and is pinned as trusted source configuration. No arbitrary unsigned event or active rule receives this exemption. No historical receipt was silently signed, and the real pilot/catalog/staging were not modified.

The obsolete audit recovery assertion was updated with the user's authorization. Its safety invariant remains that an interrupted export cannot pass preflight as a consistent commit. The replacement verifies snapshot recovery, equal committed revisions, the retained rollback event and successful preflight, rather than accepting manual restoration of stale exports.

Security assumptions remain explicit. An attacker who controls candidate/store JSON but lacks the key cannot forge new approval authority. An attacker controlling trusted code, operator environment, verification key configuration or all local secrets can subvert that boundary. Complete malicious restoration of an older valid history cannot be detected without an independently protected monotonic audit head. Local filesystem locks and snapshots protect cooperating writers and crashes, not arbitrary external file replacement. Keep code/configuration and private keys protected. Signatures authenticate operator actions, not the truth of a rule transcription, licensing conclusion or human identity.

The new evidence envelopes retain full source slices and inventories and increase journal size/replay cost. No large-scale throughput claim follows from this change. 21C still owns typed references, intra-batch name collisions, acquisition cycles, page identification, file identity and dependency-equivalence defects. Bulk import and runtime activation remain blocked.

## Version 21C canonical identities, references and source evidence

Identity validation is now part of the reconstructed assessment used by approval, import, history replay and projection. The 21A lock/snapshot protocol and 21B signature mechanism are retained. No payload is rewritten after approval. Resolution and equivalence are comparison views; original IDs, prerequisite ASTs and alias references remain in retained records.

A new proposal may declare identity with namespace, canonicalId, edition, version, aliases, names and an optional relationship. Namespace and IDs use constrained stable syntax. Edition must be D&D 3.5. Version is explicit text or null for unknown; a declared non-null version needs matching source printing/document evidence. Undeclared legacy identities resolve through their existing IDs and recorded edition metadata. The canonical key includes namespace, category, canonical ID, edition and version. Legacy public IDs remain globally reserved.

Aliases on existing approved records can resolve to that canonical key. Proposed aliases are reserved against collisions but cannot satisfy another proposal's reference before the containing definition has been approved/imported. A name is an additional consistency check, never the sole reference identifier. A feat prerequisite resolves only to a feat with a matching reviewed name/alias. Namespace/version-qualified references disambiguate shared canonical labels. A source-qualified reference must match the retained source book/file; unsupported cross-book equivalence needs review. Unqualified ambiguity, foreign-edition references, wrong categories and unresolved identities fail the conflict stage.

Duplicate checks consider canonical keys, normalized display/reviewed names, alias collisions and identical source evidence. Distinct same-name rules require a reviewed variant-of, supersedes or distinct-from relationship, an existing/resolvable correctly typed target and materially different mechanics/prerequisites. A relationship cannot target the same canonical definition. Identical evidence cannot be turned into a second feat by changing its display name. These are review gates, not automatic mergers or source-precedence rules. A known exact legacy NOOP preserves its definition without adding a competing identity.

Dependencies and relatedRules accept legacy string IDs or typed objects containing id/category and optional namespace/version/source/kind. Legacy dependency strings retain support-dependency meaning. Explicit acquisition dependencies affect acquisition feasibility; advisory/support links do not. Typed prerequisite leaves use op reference, a typed ref and optional minimum. Existing ability/BAB thresholds and feat/all/any structures remain valid. This is import-data support only; the gameplay evaluator has not gained new operations.

Canonical comparison resolves aliases, deduplicates equivalent dependencies and repeated requirements, sorts commutative logical operands and flattens only matching associative operators. It preserves AND versus OR, numerical thresholds, choices, versions and dependency kinds. Changing a mandatory dependency is material. Equal canonical references may compare as NOOP, but the original approved record is preserved, not silently normalized or replaced.

Acquisition analysis computes which known definitions can become structurally available. Direct self-prerequisites are rejected even in an alternative. Cyclic mandatory requirements fail when no reachable branch breaks the cycle. A reachable OR alternative permits acquisition in order. Descriptive cycles are valid. Unknown legacy acquisition facts are treated as external potential roots; this analysis does not certify a character's actual qualification or fill missing rule mechanics.

Source registration validates the entire resulting registry. IDs are unique across original PDFs and derivative artifacts; documents no longer hide the original pdfs list. Reusing an ID with changed content is rejected. Declared book associations and editions must agree. New printings use distinct source/document identities with explicit printing/version and known supersedes targets. Supersession and extraction-lineage cycles fail. Titles alone never merge sources. A derived citation names both artifact and registered original fingerprints, records the extraction method and verifies supplied original bytes. Publication checks reject changed/missing approved source identities even for held records.

Page-JSON extraction without explicit identity evidence remains REVIEW_REQUIRED. To identify a page-based rule, provide source.identityEvidence with kind heading, table or layout-exception, a recorded label, and bounded segments. Each segment records pdfPage, start/end text offsets, SHA-256 and role heading/body/table/footnote. The source pdfPage/pdfPageEnd range is bounded to 31 pages in this adapter. Its sectionSha256 hashes the selected pieces joined with newlines. A heading/table segment must contain the identifying label. Other pieces link continued bodies, tables and footnotes, and source-fact checks operate on the selected text. Contradictory explicit page mappings fail. Tables/layout exceptions require a review explanation; reviewed source-name aliases handle known extraction labels. Missing spans/pages, mismatched fingerprints or insufficient identification stay blocked for review. No OCR correction or printed-page mapping is invented.

Exact hashes establish byte integrity. The authorized operator still judges whether a span, table, OCR alias or extraction mapping actually identifies the intended rule. Publisher identity, semantic correctness and licensing are not mathematical consequences of hashes. Private extraction annotations remain in the retained evidence; projection strips identityEvidence from source metadata. Existing reviewed rights gates still apply.

Stronger validation can block old non-pinned signed histories that do not meet these rules. Preserve that history and its evidence. A material correction requires operator review, restoration of a complete prior valid transaction where necessary, a corrected/versioned proposal and reapproval. Never edit or re-sign old events in place. No actual approved rule required such a migration in this milestone; the exact three-feat legacy checkpoint remains unchanged.

The schemas still support only bounded feat effects. Other category references may resolve against existing typed catalogs, but spells/classes/items do not gain importers or executable behavior here. No broad alias harvesting, automatic reprint merger, arbitrary effect interpreter or runtime adapter has been added. Independent 21D review remains the next release gate.

## Version 21D audit qualification — no implementation change

The independent review at `48523a7` confirms the local synchronous lock/snapshot mechanism and exact signed-history reconstruction in the tested cases. It does not certify every assertion in the earlier milestone sections. The new acceptance suite is `node --test audit/import-final-integrity.test.mjs`, and remains separate from the unchanged original `node --test audit/import-boundaries.test.mjs` and 410-test normal suite.

Current operational limitations requiring correction are explicit:

- Alias reservation is asymmetric. A later primary ID or alias can make an already approved reference ambiguous. Current preflight also does not revalidate retained dependencies against changed legacy catalogs.
- The web projection omits canonical identity metadata while retaining raw alias references. It is not a complete runtime-adapter input.
- Relationship resolution can ignore an explicitly contradictory category. Explicit unknown manifest schema versions are not rejected.
- Removing current original-document lineage can remove a validation obligation. Locally declared original PDF paths in `pdfs` are not rehashed by current preflight, unlike `documents` paths. Historical evidence integrity and current-byte integrity are different guarantees.
- `reject` writes a signed receipt, but does not persist revocation of earlier approval copies in authoritative transaction history. It cannot currently guarantee withdrawal of a prior approval. Do not treat receipt-file replacement as revocation.
- Publication lookup chooses the first import event for an ID. Following rollback and reimport, this can use a rolled-back event's historical rights instead of the active approval's hold. Current-rights-only widening is therefore not reliably blocked across that lifecycle.

These findings do not authorize editing signed history, re-signing legacy records or bypassing preflight. Keep the three-feat no-addition checkpoint and existing gameplay unchanged. Larger imports and runtime activation remain blocked pending focused corrections and re-audit. A complete older valid state still requires an independently protected history anchor to detect malicious rollback; that previously documented limitation remains separate.

The only changes in 21D are audit tests, a synthetic capacity script and documentation. No production recovery or approval contract was silently changed. The final audit defines correction strategies and separate negative readiness decisions for Version 22 and large-scale expansion.

## Version 21E approval lifecycle and rollback integrity

This section supersedes receipt-only review authority and first-event publication lookup. It does not resolve the other 21D identity, current-legacy-reference, projection-identity, source-lineage or manifest-version findings. The importer remains an offline synchronous CLI. There is no gameplay adapter or deployment change.

### One store, two ordered coordinates

Catalog schema 1 retains the existing `events` array and import/rollback `revision`. A catalog gains an optional `reviews` array when the first new decision is committed. Those entries are signed review protocol version 3 receipts. `reviewSequence` is contiguous and starts at 1. Each receipt also identifies the `catalogRevision` at which it was issued. Replay interleaves the two arrays at those exact boundaries and checks the entire resulting catalog.

Every review signs the complete preceding catalog hash, the previous review hash, sequence, catalog revision, generation hash, exact batch hash, decision, reviewer/note and each rule's ID, category, complete record hash and source-reference fingerprint. The batch hash includes its retained source bytes, registry, extraction/review evidence, inventory and outcomes. Source-review names are still declarations endorsed by the authorized key holder, not separately authenticated human identities.

The generation hash excludes the review list itself, allowing disjoint pending reviews against unchanged content to coexist. It includes the active records and import/rollback history. The signed full catalog hash and previous-review hash still bind the review's exact place in the complete history. Rejections can change active records without an import revision, so projections with review history include `reviewSequence`. The complete projection generation is the pair `(revision, reviewSequence)`. Legacy no-review projections remain byte-for-byte compatible. Consumers must not cache or identify reviewed projections using import revision alone.

The authoritative 21A snapshot contains both arrays and the exact derived projection. There is no separate authoritative review database. Ordered review receipts retain exact content/source/batch fingerprints without copying another full inventory/document envelope per pending decision. Pending source bytes and assessment stay in the staged batch. Missing or altered evidence cannot be used to import: import independently reconstructs the exact batch and retains that full evidence with its import event as before. An approved review alone creates no catalog rule.

### Explicit decisions, withdrawal and reapproval

`approve` reruns the complete valid batch assessment, checks current registry/inventory, and records a signed decision. A supplied new-format receipt is usable only if it exactly matches the retained action and is the latest applicable approval for each exact typed content/source payload in that batch, after any rejection of its typed ID. Superseded or rejected receipts fail before the idempotent-import shortcut. Rehashing edited metadata does not restore a signature or a missing review action. Distinct, independently approved competing payloads may remain pending against one generation; the first authorized commit selects a winner, and generation/inventory/conflict checks reject the other. They cannot both replace or add the same active ID.

`reject` records an authorized decision against the exact staged payload. It may also reject a previously retained batch after import, even though its old inventory is no longer the current preview. An unrelated stale/unretained batch still requires restaging. It invalidates earlier admission receipts for the listed typed public IDs, including older competing proposals; admitting any such proposal needs a fresh recorded approval after the rejection. Withdrawal of **already committed content** is narrower: only earlier generations matching the signed content/source bindings are withdrawn, including rolled-back generations. Rejecting a different conflicting candidate therefore preserves a valid committed definition under the same ID. To withdraw that committed definition, reject its exact retained proposal. Its earlier receipt can no longer authorize another import request, even while different, unwithdrawn committed content remains valid for projection. Historical import events and signatures are retained.

A new approval supersedes earlier permission for that exact payload's future imports. It does not itself replace an existing committed definition. After withdrawal, restage the proposed rule against the current inventory, explicitly approve it and import it as a new generation. This is the route to reapproval of the same content too. A new approval never removes withdrawal of a prior generation. Material replacement of an active definition remains forbidden by conflict validation. Descriptive `identity.relationship: supersedes` metadata is not an activation or revocation command.

Historical protocol version 2 signed imports and the exact three-feat no-addition checkpoint remain valid without rewriting or re-signing. Old pending signed approvals remain usable only in their valid original generation and before a recorded decision supersedes their typed IDs. A newly signed standalone version 2 receipt cannot override a rejection; reapproval requires a retained version 3 action. Unsigned pilot evidence is not generalized into new authority.

### Decision persistence and acknowledgement

All review operations take the existing kernel lock for validation through final acknowledgement. A receipt file in staging is now a cache. The CLI durably writes it first, then commits the new review/catalog/projection in the same authoritative snapshot and durably exports both compatibility files. Only then does it validate and report success. A cache-write failure cannot change authority. If a cache is written but the snapshot is not committed, that unrecorded new-format approval is unusable.

A crash/error after snapshot rename can leave a committed review with incomplete exports and no success response. Run `recover`, then retry the same review arguments. An identical latest decision at the same import revision is idempotent and re-emits the retained receipt. Recovery verifies the signed review chain, import history, withdrawal effects and exact projection before rewriting exports. A corrupt signature, missing required review, reordered action or altered identity cannot be fixed by recomputing the snapshot checksum.

The original local-filesystem assumptions remain: cooperating synchronous Linux processes, stable lock inode, atomic rename and functioning fsync. No distributed, network-filesystem or physical power-loss guarantee was newly established. An attacker able to restore the entire store to an older valid prefix still requires an independently protected monotonic audit head to detect; signatures alone do not solve that previously documented threat.

### Rollback and publication generation

Replay tracks the exact introducing import for each active record, plus the origin map preceding each import. Rollback restores the preceding records/origins but reapplies all retained withdrawal decisions. Neither a rejection nor a later uncommitted approval can resurrect an older generation. The latest-import restriction remains; arbitrary older targets and repeated rollback are explicit failures rather than silent history edits. Repeated recovery retains the same generation and creates no extra event.

Projection uses that replayed active origin's source-review rights together with current source rights. It never chooses the first or last matching rule ID as a substitute for a validated introducing event. This closes the 21D rollback/reimport path in which current rights could widen a hold attached to the active import by consulting an earlier rolled-back approval.

As a narrowly related integrity safeguard, prerequisite/support/acquisition references to imported definitions are bound to their imported generations during replay. Withdrawing a generation holds its retained dependents out of projection, transitively. A replacement with the same ID cannot silently rebind those approvals. Withdraw and explicitly restage/reapprove/reimport an affected dependent after its intended target is restored. This hold conservatively includes references in alternative prerequisite branches; it does not reinterpret character eligibility. Advisory links and descriptive `relatedRules` do not impose this acquisition hold. Current legacy-catalog drift remains the separate unresolved F05 gate.

### Verification and remaining gates

`tests/import-lifecycle.test.js` adds focused synthetic state-machine and real disposable-CLI tests for withdrawal, fresh approval, restart, old-signature replay, altered/omitted/reordered review history, publication origins, dependent holds, concurrent operations, fsync failure and interrupted snapshot/export recovery. The unchanged 21D D17 approval-reuse and D23 publication-history assertions now pass. All original audit assertions are preserved.

Final suite counts and build results are recorded in the Version 21E addendum to `ARCANUM_IMPORT_FINAL_AUDIT.md`. Overall runtime and large-import release decisions remain negative until the unrelated findings are corrected and independently reviewed. The next proposed correction scope is current canonical identity/reference integrity and an identity-complete projection; it has not started.

## Version 21F — identity-complete projections and current reference checks

This section supersedes the historical 21D/21E descriptions of open alias, relationship-type, projection-identity and current-legacy-reference defects. Source-lineage/current original PDF verification and explicit manifest-version acceptance remain open (D05/D16/D20). No gameplay integration or publication is authorized.

Identity resolution reserves public IDs and approved aliases symmetrically against every other public ID, alias and canonical label. One typed canonical key cannot belong to multiple public records. Qualified canonical labels can still distinguish source/version/category-specific definitions; ambiguous unqualified references fail. An explicit reference category must agree with the caller's required category. Conflicting inventory rows are errors, not a first-match rule. Display names remain insufficient to merge definitions.

There are two separate validation responsibilities. Signed replay proves what was authorized in the retained historical inventory. `validateCurrentReferences(catalog, existingInventory)` then checks every active mechanical prerequisite/support/acquisition reference against that historical target and the supplied current target. Their typed canonical key and definition digest must match. Legacy raw rows have `referenceHash` over the complete row, so even unsupported comparison-adapter metadata drift is detected. Imported targets carry their exact source, identity and normalized mechanical definition. The check reruns for proposed imports including NOOP, projection, preflight and recovery, under the existing kernel lock in CLI operations. It has no mutable validity cache. Current graph acquisition checks remain distinct from advisory/descriptive relationships.

All CLI/build/recovery paths supply the actual external inventory. For historical-only consumers the pure projection API may omit it and derive the retained external prefix; that mode is not verification of current external files. No current-state claim should be made from that mode. Existing withdrawal holds remain transitive and generation-specific. Restoring a same-ID target never silently grants a held dependent new authority. Material changes need withdrawal/restaging/review/reapproval, and older insufficiently fingerprinted evidence fails closed rather than being migrated or re-signed.

Public projections now include each exact declared `identity` (or the established default identity), `provenance` containing introducing import revision/batch/approval/record hashes, and `references` containing resolved typed identities, definition hashes and imported target generation/approval hashes. The pair `(revision, reviewSequence)` identifies the whole generation. These fields are deterministic derivatives of retained authorized history and current compatibility checks; they are not independent approval authority. Original payloads and logical prerequisites remain unchanged. Private source evidence stays private; exported rules still say `NOT_INTEGRATED`.

To permit repair after external drift, only `reject` uses historical-reference preflight before its authorized transition. Snapshot/export consistency, source checks and complete signature/review history remain mandatory. Its resulting projection must validate against actual current inventory before atomic commit. Other approval/import/verify/build/recovery paths require current compatibility throughout. The 21A transaction boundary, 21B authority mechanism and 21E rollback/origin/review ordering are unchanged. Remaining filesystem and full-history-restoration trust assumptions still apply.

## Version 21G — original source and manifest generation contract

This section supersedes the remaining 21D F04/F07 gaps. Mechanical approval, evidence byte integrity, current local-file availability, legal publication eligibility and executable support remain separate gates. There is no gameplay adapter or new HTTP import endpoint.

| Envelope | Supported interpretation |
| --- | --- |
| File manifest | Explicit `schemaVersion: 1`, `documents`, `records`, optional `reviews`; each document has unique fileId/path/format and optional processing tool/version |
| Unversioned legacy file manifest | Narrow compatibility adapter to an explicit v1 evidence declaration; retained as `inputFormat: legacy-unversioned` and visible in preview |
| New assessed batch | Schema 3, with version-1 `evidence.manifest` and `manifestHash` identifying the exact evidence generation |
| Historical assessed batch | Schema 2, reconstructed with its historical evidence shape; manifest provenance explicitly unrecorded; cannot grant new approval/admission without restaging |
| Record, registry, catalog, durable snapshot, projection | Existing schema 1; additive derived source provenance does not modify signed records |
| Approval/review/rollback | Existing signed protocols and ordered lifecycle unchanged; signatures bind the new batch hash as before |

Unknown declared manifest versions (including explicit null/string versions), fields and formats fail before ingestion. Duplicate document IDs, invalid/traversal paths and incomplete processing declarations fail. Legacy-to-v1 normalization is an explicit supported adapter, not acceptance of arbitrary future input semantics. A later explicit upgrade or material envelope/source/payload change creates another generation and requires restaging and explicit review. No migration edits or re-signs old approvals.

The file-ingestion CLI calls `loadInputs(..., {bindManifest:true})` and retains its normalized declaration. The direct in-memory API instead generates a versioned `structured-input` proof over supplied content and makes no filesystem-path claim. CLI approval/import refuses that in-memory mode as a substitute for a file-bound stage. The manifest generation binds the declaration, registry, actual structured records/reviews and every supplied document's raw byte SHA-256. Inventory and ordered approval context remain separately bound in the batch/review. No checksum authorizes an import by itself.

Before approval or import, the CLI re-reads pending manifest/record/review files and source bytes and compares them with the exact stage. Changed inputs fail even if an older signature is genuine. Committed history uses its retained manifest generation; changing a manifest file cannot rewrite an active event's associations. Projection retains the active origin's source/manifest proof and existing `(revision, reviewSequence)` generation. Rollback restores the correct retained origin; dependency and approval checks still run.

At assessment, original/derived source identity checks follow every declared ancestor, verify actual supplied bytes and reject contradictory original formats. A source with registered PDFs needs explicit original lineage for its derivatives. Original citations cannot remain verified after lineage is removed. Current source metadata must match the lineage/printing/version/selected-errata descriptor retained with the authorized introducing event; title or document ID alone is insufficient. A changed printing needs a new identity/version and reviewed proposal, never an automatic replacement.

`projectCatalog` is the filesystem-aware delivery/recovery boundary. It validates the registry, hashes all declared local `documents` and `pdfs` paths and verifies the active signed manifest's source paths. It then derives the projection through authenticated replay and current dependency/source checks. This applies to held/private records too. Recovery validates these sources before exports; missing or changed originals require restoration of trusted exact bytes or a controlled reviewed correction, with no source-check bypass for rejection. All operations retain the 21A lock/snapshot boundary.

The pure `productionProjection` API checks metadata/history but cannot inspect external files. Its `provenance.sourceEvidence` explicitly separates lineage fingerprints, retained artifact format/byte evidence, extraction method/version and manifest generation. It says `currentExternalBytes: NOT_ATTESTED_BY_PROJECTION`; callers requiring current-byte verification must use `projectCatalog`/CLI. Source paths, base64 documents, page annotations and review text stay out of public projection. Version/format/citation fields have strict primitive validation; nested private objects cannot pass as public metadata. Unknown tool versions stay null. Remote originals are not silently fetched or replaced with extracted text.

Evidence retention is private offline data and may contain protected original bytes. Do not publish or commit new real rulebook evidence through the source workflow; use protected storage/backups and keep it outside public assets. Only synthetic documents are added by 21G tests. A separate reviewed immutable-blob/retention and capacity plan remains a bulk-import gate. Hashes do not establish publisher identity, semantic transcription, errata applicability or redistribution permission. Source verification and signed authorization remain bounded claims, not book-completeness certification.

The subprocess harness now preserves elapsed time, deadline, exit status, error code and signal in failure diagnostics. Its 20-second child limit and all behavioral assertions are unchanged. Serialized final test execution avoids overlapping expensive test files; this does not assert that the uninstrumented 21F null-status failure was harmless or prove its historical cause. Exact final results and investigation limits are in the 21G final-audit addendum. No deployment, runtime activation or later milestone is authorized by this contract.

Completion evidence on `ec4ea76`: complete regression **462 passed / 0 failed**, concurrency 1, unchanged 20-second helper limits; focused **17/17**, original independent audit **16/16**, complete 21D audit **23/23**, post-regression production build passed. No skips or new OOM events/kills. The old subprocess incident remains historically unattributable; only the observed serialized run is certified green. Actual pilot/store and Worker hashes are unchanged. Source is committed without deployment. Independent Version 21H review remains the next gate; neither Version 22 nor bulk imports are enabled.

### Recovery execution qualification · 2 November 2026

Recovery found 21G already committed (`ec4ea76`, `4e607dd`) and changed no importer, assertion or execution limit. Fresh focused and both complete audit suites pass 17/17, 16/16 and 23/23, including D05/D16/D20. However, a fresh complete run is **460 passed / 2 failed**, exit 1. E14 and the disjoint-import scenario exceeded the helper's 20-second import deadline with SIGTERM/ETIMEDOUT and no OOM increase. Their separate unchanged-limit diagnostic passed 2/2 with successful imports near 18.7 s; it cannot replace a green full regression.

The source/manifest contract is preserved, and build/store verification and hashes remain unchanged. Runtime/deadline reliability is a current validation blocker. Determine the affected command cost and a justified execution-budget policy before changing limits or treating this as harmless. Any independent readiness review must include these failures and the committed `audit/evidence/version-21g-recovery.json`; the earlier 462/462 run is historical. No deployment, runtime activation or subsequent milestone follows from recovery.

## Version 21G-V — regression execution budgets

The 20-second CLI-fixture limit described historically above is superseded **only in the test harness**. Profiling reproduced legitimate imports exceeding that limit: a completed import took 22.868 s and passed the original state/restart assertions. Repeated canonical serialization and signed-history reconstruction dominate CPU cost; measured flock and fsync were milliseconds. The fixture helper now uses a named **60-second infrastructure watchdog with SIGKILL**, with no retries or conversion of failures to success. An uncertain/terminated import still requires the same recovery protocol; raising a test watchdog does not alter commit acknowledgement. Explicit functional deadlines (including timeout/signal diagnostic cases and nonblocking lock behavior) keep their own limits and assertions.

`npm test` now uses Node file concurrency 1 and a 300-second per-test watchdog. Controlled complete verification also applies an outer process timeout and captures its exit code; do not overlap full-suite invocations. Selected two-worker diagnostics are separate from complete certification. A stalled child trapping SIGTERM is explicitly tested with a short watchdog. The 60-second budget is measured headroom for the existing synthetic CLI scenarios, not a bulk-import SLA. Current-source reads, exact signed payloads, event replay, durable writes and concurrent-import protection are unchanged. See the final audit/evidence for results and residual capacity/historical-attribution limits. No application or gameplay change.

21G-V policy validation: **464/464** complete serialized regressions, exit 0, 1676.1 s; selected E14/disjoint checks pass individually and together with two workers; original/21D audits **16/16** and **23/23**, unchanged. Build and actual store verify pass. No remaining observed final-run timeout; no universal latency or bulk-capacity claim. The measured baseline failures and profiling evidence remain in `audit/evidence/version-21gv.json`. Recommend independent 21H review only; no deployment or later milestone begun.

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

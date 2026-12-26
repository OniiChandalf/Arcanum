# Arcanum 3.5 production packaging

Version 21J replaces generated-tree discovery with explicit source authorization and compiler output objects. The old builder recursively collected every file in Vite's output, hashed it, then re-read it during reference copying. The unchanged 21H diagnostic reproduced both defects before correction. Persistent synthetic temporary JSON entered the manifest. Deleting it between collection and copying caused ENOENT.

## Production entry point

Run `npm run build` on a reviewed, stable checkout with its locked dependencies. This first runs the existing import/source preflight, then `scripts/build-worker.mjs`. Run a single production build at a time and upload references only after it exits successfully.

1. `scripts/build/reference-inputs.json` explicitly authorizes 37 existing reference paths with sizes, MIME types and SHA-256 fingerprints. Their selected content totals 104,142,881 bytes. The loader accepts the bounded existing public reference layout, rejects duplicate/unsupported declarations, symlinks, missing files, changed hashes and invalid JSON. It never enumerates public or generated output directories to select references.
2. Existing frontend routes are independently required. Compendium, book options, license and every source in `src/book-manifest.json` must have an allowlisted reference. Removing a required declaration cannot silently remove that route.
3. Vite compiles the reviewed index/src/dependency graph in memory. Public-directory copying, environment-file loading, build-time public environment prefixes and source maps are disabled. Only the compiler's explicit HTML/JS/CSS outputs become embedded frontend resources. Unknown output paths fail. The Worker graph is constrained to Worker JavaScript, the PDF metadata registry and dependencies. Both graphs reject imports outside their permitted source roots.
4. Reference manifests and upload files use the same captured buffers. A later deletion/replacement of a source cannot substitute different bytes in the copy. Manifest keys and compiler outputs use deterministic code-point ordering.
5. After all compilation succeeds, complete reference and Worker outputs are assembled in a unique private staging directory. The generated cache and dist are replaced with these selected outputs. The final dist must contain exactly `server/index.js` and `.openai/hosting.json`, with bytes matching the captured build products. A handoff change fails clearly.

The ordinary builder no longer creates a Vite public intermediate containing all public files. Existing generated dist, stale caches, temporary files, backups and unlisted reference material are never selected as inputs. The 37 legacy reference files retain exactly their established bytes and routes. These are authorized private delivery assets, including extracted sourcebook reference content. Their delivery authorization does not certify all their mechanics or confer unrestricted redistribution rights. The authenticated Worker and its separate admin import controls continue protecting delivery.

## Maintained input changes

Review reference changes explicitly. Verify the source and rights applicable to the private application, run import/source approval where applicable, update the exact allowlist row's size/hash/MIME and review the resulting diff. New books need an explicit declaration. Never derive this list by globbing all JSON, PDFs or files in public. A book added with `scripts/add-book.py` (IMP-004) needs a new row for `books/<id>.json` and an updated `book-options.json` row; its report (`.qa/book-build/<id>/report.json`) lists the exact sizes and SHA-256 values to review and enter by hand. Existing rule catalogs and the three pilot definitions are preserved.

Trusted source code, dependency lockfiles and this allowlist are part of the build authority. Deliberately embedding a secret into reviewed source or authorizing its bytes is outside the temporary-file threat model. Keep signing keys, original PDFs, import evidence, test fixtures and staging files outside approved source graphs and delivery roots. The loader rejects unlisted filesystem material, and the module boundaries reject accidental imports from those protected directories. Runtime Worker secrets are supplied at runtime.

## Sites handoff and limits

The Sites source helper commits/pushes source and subsequently prepares an archive. Its installed preparer independently copies the generated dist tree, which explains why stable handoff matters. It supplies deployment metadata separately. Treat the directory as quiescent after successful build and inspect the resulting archive's file set before any future publication. This milestone performs that inspection and does not deploy. Writes by another process after the completed integrity check cannot be prevented by an asset selector.

The two generated directory replacements are not a multi-directory storage transaction. A failed output publication is a failed build. Rebuild before using either output; do not upload or deploy partial results. The original importer transaction/recovery contract is unchanged. Separate concurrent builds/uploads and arbitrary hostile filesystem mutation are not certified here.

Reproducibility means byte-identical Worker, selected reference files and manifest under identical source, dependencies and toolchain. It does not claim gzip/tar timestamp reproducibility or identical code generation across compiler versions or operating systems.

## Verification

`tests/build-packaging.test.js` contains 14 acceptance cases. They include persistent/disappearing temporary JSON, pinned valid inputs, missing/changed/invalid references, forbidden paths and symlinks, required route omissions, reordered declarations, captured-byte consistency, compiler output selection, private imports/environment data, deterministic normal-entry-point builds and final handoff validation. A deterministic hook fails any attempted temporary-file read and removes that file before a second read. No such read occurs in the corrected builder.

The historical `audit/probe-release-build.mjs` is preserved unmodified and was run before correction. It is a diagnostic of the old minimal-fixture entry contract and expects the vulnerable outcomes. Its fixture lacks the new mandatory reference allowlist/source inventory. The new acceptance tests exercise valid current inputs and retain the original safety invariants.

Final production reproduction and regression results are recorded below on completion.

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

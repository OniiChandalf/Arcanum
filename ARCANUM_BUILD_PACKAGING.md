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

Review reference changes explicitly. Verify the source and rights applicable to the private application, run import/source approval where applicable, update the exact allowlist row's size/hash/MIME and review the resulting diff. New books need an explicit declaration. Never derive this list by globbing all JSON, PDFs or files in public. Existing rule catalogs and the three pilot definitions are preserved.

Trusted source code, dependency lockfiles and this allowlist are part of the build authority. Deliberately embedding a secret into reviewed source or authorizing its bytes is outside the temporary-file threat model. Keep signing keys, original PDFs, import evidence, test fixtures and staging files outside approved source graphs and delivery roots. The loader rejects unlisted filesystem material, and the module boundaries reject accidental imports from those protected directories. Runtime Worker secrets are supplied at runtime.

## Sites handoff and limits

The Sites source helper commits/pushes source and subsequently prepares an archive. Its installed preparer independently copies the generated dist tree, which explains why stable handoff matters. It supplies deployment metadata separately. Treat the directory as quiescent after successful build and inspect the resulting archive's file set before any future publication. This milestone performs that inspection and does not deploy. Writes by another process after the completed integrity check cannot be prevented by an asset selector.

The two generated directory replacements are not a multi-directory storage transaction. A failed output publication is a failed build. Rebuild before using either output; do not upload or deploy partial results. The original importer transaction/recovery contract is unchanged. Separate concurrent builds/uploads and arbitrary hostile filesystem mutation are not certified here.

Reproducibility means byte-identical Worker, selected reference files and manifest under identical source, dependencies and toolchain. It does not claim gzip/tar timestamp reproducibility or identical code generation across compiler versions or operating systems.

## Verification

`tests/build-packaging.test.js` contains 14 acceptance cases. They include persistent/disappearing temporary JSON, pinned valid inputs, missing/changed/invalid references, forbidden paths and symlinks, required route omissions, reordered declarations, captured-byte consistency, compiler output selection, private imports/environment data, deterministic normal-entry-point builds and final handoff validation. A deterministic hook fails any attempted temporary-file read and removes that file before a second read. No such read occurs in the corrected builder.

The historical `audit/probe-release-build.mjs` is preserved unmodified and was run before correction. It is a diagnostic of the old minimal-fixture entry contract and expects the vulnerable outcomes. Its fixture lacks the new mandatory reference allowlist/source inventory. The new acceptance tests exercise valid current inputs and retain the original safety invariants.

Final production reproduction and regression results are recorded below on completion.

# Arcanum source registry — version 21

The persistent authority is `src/rules-data/sourcebook-registry.json`. This extends the existing registry rather than creating parallel book identities. It now contains **37 source records**: the existing 36 references (37 original PDF file records, including alternate copies) plus one scoped SRD Feats source. This is inventory, not a statement that 37 books are source-verified or licensed for redistribution.

## Existing uploaded sources

Existing IDs, titles, edition declarations, PDF IDs/checksums, access-audit flags, reference counts and prior processing notes are retained. New metadata is deliberately conservative:

- `printing: null`: no printing number was established.
- `chapters: []`: no chapter inventory was newly extracted for commercial books.
- `pageRanges`: available **PDF** pages from the existing inventory; never assumed to be printed numbering.
- `editionStatus: DECLARED`: the previous label is retained, but does not authorize a new pipeline import. A reviewer must verify the edition from actual source evidence before setting VERIFIED. 3.0/index sources are not converted to 3.5 automatically.
- `licensing.status: unknown`, `publication: hold`: uploading a book does not authorize republication. A private source remains outside frontend bundles. This metadata does not change access to existing protected reference files.
- Existing `accessAudit.fullDownloadHashVerified` retains its meaning. A stored PDF checksum or HTTP metadata match alone does not prove a full file was downloaded and independently hashed.

PHB's available official errata is now registered with its exact archive URL, member name and SHA-256, inherited from earlier verified milestones. This is a scoped review, not comprehensive errata integration.

25 Dec 2026: four records added (Monster Manual II–V, now 41 source records) and errata records for the Monster Manual, Monster Manual II and Monster Manual III, each with archive URL, archive SHA-256, member name and member SHA-256. New records also carry `registeredOn`, `fileEvidence` (where the file facts were measured), `errataSearch` (what was searched and not found), `notes`, and `uploaded: false` on the PDF record instead of an `accessAudit`. See `ARCANUM_RULEBOOK_REGISTRY.md`. Registry changes rebind the feat runtime view (`node scripts/import-rules.mjs bindings`).

## Pilot source

| Property | Recorded evidence |
| --- | --- |
| Stable ID | `srd-3.5-feats` |
| Title / edition | Revised (v.3.5) System Reference Document — Feats; 3.5 |
| Source file ID | `srd35-feats-html` |
| Retained document | `rule-import/sources/srd35-feats.html` |
| File SHA-256 | `70efc85ad4ab36fcaffc7528ba5e7d44d529edad5a8753db5ffc7e0d9f733508` |
| Origin | https://olimot.github.io/srd-v3.5/basic-rules-and-legal/feats.html — the existing compendium's SRD mirror; not claimed to be a directly authenticated WotC download |
| Section references | Explicit heading anchors for Improved Initiative, Great Fortitude, Iron Will; no invented page numbers |
| Semantic corroboration | Uploaded PHB PDF pages 96, 94, 97 respectively; extracted-page fingerprints in source-review receipts |
| License evidence | SRD legal designation and full OGL 1.0a text/copyright notice retained in `rule-import/licenses/SRD-OGL-1.0a.txt` |
| Legal evidence SHA-256 | `66626d97c6e072d9c54632e21f1f267cc195f51fbc98ac19c2ab63c428f53325` |
| License origin | https://olimot.github.io/srd-v3.5/basic-rules-and-legal/legal-information.html |
| Processing scope | Three structured feat proposals only. The retained Feats source document supplies extraction evidence; its other feats were not imported. |
| Publication | Reviewed SRD Open Game Content only, under OGL 1.0a; no grant of Product Identity or blanket book permission. No new pilot text or feat definitions are published by this no-op batch. |

The original WotC SRD's content is reproduced by the mirror. The uploaded PHB independently corroborates the selected benefits. The mirror identity, retained byte hash and semantic cross-check are separate facts. No hash authenticates a publisher by itself.

## Registration / future sessions

Use `validateRegistry`, `validateSource` and immutable `registerSource` from `scripts/rule-import/registry.mjs`. Duplicate identical registration is a no-op. Conflicting source metadata fails explicitly; no silent update. If reviewed source metadata changes, all pending batch approvals become stale because batches bind the complete registry digest.

Each new source needs its stable ID, title, system, exact edition and verification scope, printing or null, source category, known chapter/page references, file ID and actual SHA-256, processing states, applicable errata, and licensing/publication evidence. `documents` describes retained import documents; existing `pdfs` remains supported without duplicating those inventories. File IDs are unique throughout the registry.

Only 3.5 sources with explicit VERIFIED edition status may enter this pipeline. A new checksum must be calculated from actual local bytes. For an original commercial PDF use the existing offline extraction/OCR tooling; retain the original hash and separately register/fingerprint its extracted evidence artifact. Do not relabel extracted JSON as original PDF bytes. Unknown chapters, printing, errata and rights remain unknown/held rather than guessed. Obtain source/rights review before publishing anything beyond approved Open Game Content.

## Private campaign clarification

Arcanum is intended exclusively for the owner’s private gaming group, including future support for owned supplements beyond the SRD. Source registration, extraction, mechanical validation, source verification and private catalog approval do not require OGC status. Unknown/restricted rights remain separate review metadata and prevent unchecked web export; they do not make a mechanically correct record invalid. Future runtime delivery of restricted data must use reviewed protected access, preserving the existing password gate. No change to existing source access or automatic redistribution is authorized.

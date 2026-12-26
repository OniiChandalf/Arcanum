# Creature data ("monsters as data")

Status: schema version 2 (since 26 Dec 2026, review item A3) and the Monster Manual pilot, 26 Dec 2026. This answers items 10–13 of `ARCANUM_MONSTER_IMPORT_REVIEW.md`. An independent review (`/mnt/project-files/reviews/PR35_CREATURE_DATA_REVIEW.md` in the project files) found the approach sound; its five merge findings (B1–B5) and recommendations R1–R6 are fixed. Its architecture items A1–A6 are prerequisites for Monster Manual II–V (CRE-007). No creature data reaches the app yet: the files live in `src/rules-data/creatures/`, are read only by the build preflight and the tests, and are not in the reference allowlist of the Worker build.

## Files

| File | Role |
|---|---|
| `src/engine/creature-statblock.js` | Parser for the classic 3.5 stat block (21 labelled lines, Monster Manual layout). |
| `src/engine/creature-checks.js` | Deterministic consistency checks; reads `src/rules-data/creature-checks.json`. |
| `src/rules-data/creature-checks.json` | Rules the checks use, each with page-fingerprinted quotes: Monster Manual Table 4–1 (types, p. 290) and Table 7–1 (sizes, p. 314), base saves and base attack (PHB Table 3–1, p. 22), hit points, armor class, grapple, Improved Grapple, natural attacks (Monster Manual p. 6, Rules Compendium p. 101), herbivore footnotes, swarms, feats, constructs. |
| `src/engine/creatures.js` | Schema validation of creature records, creature files and import files; line-on-page verification. |
| `src/engine/creature-formats.js` | Stat block formats: line labels and edition per format; verified (`classic-3.5`) or provisional (`classic-3.0` of Monster Manual II, `statblock-3.5` of Monster Manual IV and V: labels seen by the 24 Dec 2026 review, to be checked against the page text before use). |
| `src/engine/creature-roundtrip.js` | Round-trip invariant: renders parsed values back to text and compares them with their lines. |
| `scripts/creatures/extract-classic.mjs` | Reads single-column stat blocks from a book's extracted page text. |
| `scripts/creatures/srd-statblocks.mjs` | Reads the stat block tables of the bundled SRD (`public/compendium.json`). |
| `scripts/creatures/build-creatures.mjs` | Builds every book that has an import file (`src/rules-data/creatures/<bookId>-import.json` → `<bookId>.json`; `--book <id>` for one, `--check` compares with the committed files). One stat block reader per verified format (`classic-3.5`: `extract-classic.mjs`). The second source is optional: `secondSource: {kind: srd, required}`; with `required` a creature without an SRD stat block is excluded (Monster Manual pilot), otherwise it is kept without `secondSource` and goes to review ("no second source"). Errata printed in the book are optional (`errataPages`, `errataHeadingPattern`, `errataHeadings`). |
| `scripts/second-reading.py` | Second reading of a book's pages (review item A1): renders each page of a registered PDF in two passes (pinned toolchain, `scripts/build/book-toolchain.json`; 300 and 400 dpi, gray), runs Tesseract on each and assigns every OCR word to the text layer line whose box holds its centre. Writes `src/rules-data/second-readings/<bookId>.json` (schema version 2): for each page the SHA-256 of the reader file's page text and, per non-empty line, what each pass read and its lowest word confidence (null where the text layer gave no matching line). Run by hand with the owner's PDF; the build never runs OCR. |
| `src/engine/second-reading.js` | Compares a printed line with its second reading (`agree` when one pass agrees, `differs` with kind `numbers` when every pass differs in digits, signs or slashes, otherwise `text`, or `not-read`), after typesetting is normalized (dashes and minus, quotes, multiplication sign, ligatures and other compatibility forms, spacing, the bonus feat superscript, marks at the line ends) and the calibrated OCR readings of old-style figures are mapped back (see Second reading); validates second reading files. |
| `scripts/creatures/calibrate-second-reading.mjs` | Calibration report for a book with an SRD second source: OCR noise on lines the SRD confirms, whether OCR differs where the SRD found text differences, invented text layer errors, and the no-second-source path on the same book. |
| `src/rules-data/creatures/monster-manual-import.json` | Reviewed import decisions: pages, precedence, errata, text errata, out-of-scope errata targets, the index of all errata headings, adjustments, SRD difference classification. |
| `src/rules-data/creatures/monster-manual.json` | Generated creature file (do not edit by hand). |

## Verification path (review item 13)

Decided per the review's recommendation (owner rule of 26 Dec 2026: a recommendation is carried out unless the owner is technically needed): **generated, reviewed data files with page fingerprints**, like the other `src/rules-data/` files.

1. Every creature record cites the PDF page, printed page and SHA-256 of the extracted page text it was read from (and any page the block continues on).
2. Every printed line is kept as extracted text. The preflight checks that its words appear in order on the cited pages (contiguous except for at most two short gaps where a footer, running head or caption was removed).
3. Every quote in the check rules and the import file must occur on its fingerprinted page.
4. Round trip: every parsed line must render back to its text (up to spacing, commas, periods, hyphens, footnote asterisks and squares); otherwise the line is reported as unparsed and the creature goes to review.
5. The preflight rebuilds every creature file from its book, second source and import file and fails on any byte difference; every creature file needs an import file and must be a gated catalog in the catalog ID stability gate. A changed page, a changed import decision or a changed parser therefore shows up as a reviewable diff of the generated file.
6. A second source: each pilot creature also has a stat block table in the bundled Revised 3.5 SRD, and every line is compared with it.
7. A second reading (review item A1), where a book has one: every page line of a stat block (type line and fields; not the removed lines) is compared with what OCR read at the same place. A second reading made from other page text stops the build; the preflight checks that it was made from a registered PDF of the book. Without a second source, each line that reads differently is a review reason ("second reading differs (<line>)"), and a block whose lines were all read stands verified for its text by the second reading: the reason "no second source" stays only where the book has no second reading or a line was not read. With the SRD, differences are recorded in the record but are no review reason, since the SRD already compares the text. The facets keep both visible (`secondSource: none`, `secondReading: agree`).

## Record fields

File level: `schemaVersion` 2, `kind` `creature-data`, `bookId`, `edition`, `format` (a verified format of `src/engine/creature-formats.js`; every line label of a record must belong to it), `precedence`, `checkRules`, `summary`, `creatures`, `excluded`.


- `id` (`<bookId>.<slug>`, the slug of the SRD name for the Monster Manual), `name` (the SRD name), `heading` (the printed heading). Creature IDs are recorded in the catalog ID stability gate (`scripts/build/catalog-ids.json`, IMP-005): a lost or changed ID fails `npm run build` unless a reviewed retired record names it, so a later change of how IDs are derived (for example from printed names when there is no SRD name) must keep the recorded IDs.
- `source`: `bookId`, `pdfPage`, `printedPage`, `extractedPageSha256`, optional `continuedOn` (pages the block continues on).
- `lines`: printed lines by label ("Size and Type" plus the 21 classic labels): `text`, optional `pdfPage` (when not the source page) and `printedLabel` (when the book misprints the label, for example "AC:").
- `classLevels`: true for blocks with character class levels (type checks skipped).
- `secondSource` (optional since schema version 2): `kind` (`srd`), `entryId`, `name`, `agreement` (`match`, `explained` when every difference is classified, `differs`), `differences` (`line`, `printed`, `secondSource`, `classification`). A record without a second source can be valid but is never `consistent` until another verification path exists (review item A1).
- `errata`: official errata applied on top of the printed lines (`id`, `op`, `changes` with before and after values, `lines` and `source` for replaced stat blocks, `interpretation` where the errata wording needed one, `alreadyListed` for added entries the line already had). Operations: replaced stat block, Weapon Finesse as bonus feat, weapon damage immunity, fly maneuverability, added special quality (Change Shape), replaced special attack.
- `textErrata`: headings of errata printed as text entries. Their stat block parts are applied as `errata` operations; what remains (spell-like ability lists, ability descriptions, construction requirements) is noted for the DM and not modelled.
- `statistics`: size, type, subtypes, augmented type, hit dice (`dice`, `bonus`, `hp`), initiative, speed modes with maneuverability (with an armor `condition` and the `base` modes where armor lowers the speed), armor class (total, typed components, touch, flat-footed or null), base attack, grapple (null for "—"), attack and full attack options (each a list of attacks: count, weapon, bonuses, kind, damage text, `damageParts`, footnote), space and reach in feet, special attacks and qualities (an enumeration after "immunity to", "resistance to" or "vulnerability to" stays one entry), saves, abilities (null for "—"), skills, feats (with bonus-feat marker), environment, organization, challenge rating, treasure, alignment, advancement ranges (`max` null for an open-ended range such as "49+ HD"), level adjustment.
- `unparsed`: parts the parser could not read (sends the creature to review).
- `checks`: `summary`, `pass` (check ids), `flags` (`id`, `expected`, `actual`, `detail`), `skipped` (`id`, `detail`), `adjusted` (check, adjustment id, value).
- `extraction` (review item A1): `lines`, the number of page lines the block spans from the size and type line to the end of Level Adjustment, and `removed`, every line the reader left out with its reason (page number, running foot or caption before the page number, running head on the next page, caption inside a field, after a caption inside a field). The reader checks that the field lines and the removed lines add up to the lines it walked and fails otherwise; the preflight checks that every removed line is on the cited pages. Without a second source, lines removed after a caption send the creature to review.
- `secondReading` (review item A1, only where the book has a second reading): `lines` compared, `notRead`, and `differs` (`line`, `pdfPage`, `text`, `read`: what each pass read, `kind`).
- `pageReviews` (review item A1, only where a page review lists the creature): `id`, `reviewedBy`, `reviewed`, `method`, and `findings` (`line`, `note`) for this creature.
- `verification` (review item A1): one facet per kind of evidence: `extraction` (complete, lines-removed-after-caption), `parse` (complete, unparsed), `roundTrip` (pass, fail), `checks` (pass, flag, hints), `secondSource` (match, explained, differs, none), `secondReading` (none, agree, partial when some lines had no text layer match, differs), `pageReview` (none, reviewed, findings), `rulings` (none, some, all). The validation checks every facet against the record; the summary counts them.
- `rulings`: DM rulings that settle review reasons of this creature (see DM rulings).
- `status`: `consistent` (no flag, nothing unparsed, every SRD difference explained), `review` with `reviewReasons` naming the line, check, erratum or adjustment, or `ruled` (every review reason settled by a DM ruling).

Damage dice are kept as printed text and are not yet structured; skills, challenge rating and level adjustment are not checked.

**Senses and defenses** (schema version 2): `senses` (the glossary senses blindsense, blindsight, darkvision and tremorsense with their range in feet, low-light vision and scent), `telepathy` (feet or null) and `defenses` (`damageReduction` with `amount`, `bypass` and `combine` and/or, `spellResistance`, `immunities`, `resistances` by energy type with amount, `vulnerabilities`, `fastHealing`, `regeneration`, `turnResistance`) are structured from the special quality entries, after errata. The entries themselves stay as printed. An entry that starts like one of these but does not fit its form ("Darkvision" without a range, two entries without a comma between them) is reported as unparsed. Languages and spell-like abilities are not stat block lines in the classic format; they get fields with the formats that print them.

**Attack damage** (`damageParts`, schema version 2): one part per weapon ("1d6+2/19–20, 1d6+1/19–20" gives two), each a list of components joined by `plus` or `and`: dice (`count`, `die`, `bonus`, optional `type`), a fixed amount (`fixed`, optional `type`), `alternatives` ("3d6 sonic or 3d6 electricity") or an `effect` named in words ("poison", "infernal wound"). Damage types are the five energy types and ability damage or drain ("Wisdom drain"); any other word with a number is not guessed. The first component may carry a `critical` (`threat`: the low end of the threat range, `multiplier`). A damage text whose parts do not render back exactly keeps only its text and is reported as unparsed; all 808 damage texts of the Monster Manual pilot are structured.

## Checks (review item 11)

**Rules by edition** (review item A4): the quoted check rules are the D&D 3.5 rules (`ruleSet` `dnd-3.5`). The build selects them by the import file's `edition`, which the preflight compares with the registered edition of the book (`src/rules-data/sourcebook-registry.json`); the creature file names them in `checkRules` (`ruleSet`, `mode`). A 3.5 book is checked in mode `rules`: a disagreement is a flag. A book of another known edition (Monster Manual II, D&D 3.0) is checked in mode `conversion-hints`: the 3.5 checks run, but a disagreement is a hint (`checks.hints`, what would differ under the 3.5 rules), never a flag, and every creature keeps the review reason "no check rules for edition 3.0" until 3.0 check rules exist. The classic 3.5 stat block format requires edition 3.5.

Each check states expected and printed values and the rule keys it used; every rule key has quoted sources. A flag never changes a value. Checks: average hit points; bonus hit points (Constitution per Hit Die, Toughness, construct size bonus); hit die by type; base attack by type; grapple (base attack, Strength, size, Improved Grapple); armor class total, size, Dexterity, touch and flat-footed; initiative (Dexterity, Improved Initiative); Fortitude, Reflex and Will by type (good or poor progression, animal Will, humanoid any one good save, elemental by element subtype, Great Fortitude, Lightning Reflexes, Iron Will; where several sets of good saves are allowed, one set is chosen for all three saves together); feat count (1 + 1 per 3 HD, bonus feats not counted, none without Intelligence); natural attack bonuses and damage (primary, secondary at −5 or −2 with Multiattack, Weapon Finesse, Weapon Focus, 1-1/2 × Strength bonus for a sole natural attack, 1/2 for secondary attacks, a Strength penalty in full (Rules Compendium p. 101), herbivore footnote attacks secondary); space and reach by size (swarms 10 ft./0 ft.).

Interpretations recorded in code: "the primary weapon or weapons is given first" is read as the leading attacks that share the first attack's bonus; an elemental with two element subtypes uses the good save of one of them, chosen jointly; manufactured weapon attacks and attacks with a footnote (other than animals) are skipped.

**Adjustments** are reviewed, creature-specific modifiers that the creature's own description says are already included in its statistics block. Each cites its page and changes only the expected value of the named checks: racial grapple bonuses (choker, squid, giant squid), the nightshades' desecrating aura (+2 on attacks, damage and saves, +2 hit points per HD), the nymph's unearthly grace, the derro's madness, the phasm's resilient and the night hag's heartstone. An adjustment marked as an interpretation sends the creature to review: the nightshades' printed grapple bonuses also carry the aura's +2, which the text does not name; "A grapple check is like a melee attack roll" (PHB p. 156) supports it, and the DM rules.

## Second reading (review item A1)

Calibrated on Monster Manual I (26 Dec 2026, the owner's PDF, SHA-256 a8ba647a…), where the SRD comparison shows which page lines the text layer got right. `node scripts/creatures/calibrate-second-reading.mjs` gives the full report.

- Reading: 283 pages (PDF pages 8–290, the creature chapters; the errata pages are not read), 39,759 lines, every reader line matched to a text layer line. One pass at 300 dpi read 151 of the 7,305 lines the SRD confirms differently (2.1 %, 68 in numbers); one at 400 dpi 159 (84 in numbers), on largely different lines. With both passes and the normalization below: 16 lines (0.2 %), 11 of them in digits or signs (0.15 %): "+1" read as "+4" by both passes (5), a leading "+" read as "4" (3), "(3–4)" read as "G4)", a challenge rating "5" read as "YS" and a type line read as dashes only. Run again with the script, the reading is byte for byte the same as the two single-pass runs.
- Normalized after calibration, each seen repeatedly on SRD-confirmed lines: the label's first letter lost or lowercased ("aves:"); the bonus feat superscript B read as ®, ’ or ?; quotes and asterisks; runs of dashes and the tilde; marks at the line ends (rules, frame edges; the hyphen of a word broken after a letter; a dash that can be a value or a minus sign is kept); and, on the OCR side only, old-style figures read as letters: "1dé" or "1dé6" for 1d6, "1ds" for 1d8, "Sth" for 5th, "sth" for 8th, "o ft." for 0 ft. Each maps a letter that cannot stand in that place to the digit it looks like, so a different digit still differs. A minus sign at the start of a line is never dropped.
- Not normalized, because it would hide real errors: "+1" read as "+4" and a leading "+" read as "4" ("+12/+17" read "412/417"). Where both passes read it so, the line differs and is a review reason in a book without a second source.
- Invented text layer errors (each digit of each SRD-confirmed line replaced by every other digit, each sign changed or dropped): 188,347 of 188,379 digit changes found and 13,167 of 13,170 sign changes (both 99.98 %). Not found are only the places where one pass misread that very character the same way: "1" changed to "4" 32 times (one pass read "+4" where the other read "+1") and a dropped minus sign 3 times (one pass lost it).
- The four text layer errors the SRD found are not visible to OCR: the three "(A uatic)" lines lack the q in the rendered page image as well (a defect of the PDF's font, checked on the rendered crops), and the Tiefling line takes in words of the table beside it, which OCR assigns to the same line box. Neither kind can be found by any reading of the page image; the type line parser reports the first as unparsed text, the round-trip and the checks may find the second.
- Creatures without an SRD stat block (21, built without the second source as a trial): every line read and agreeing; 14 consistent, 7 for review with check flags and unparsed text, the same kinds of reasons as in the creatures with an SRD block. They stay out of the committed file until they are taken into the import's scope.
- What it does not show: the second reading checks that the text layer says what the page image shows; it does not check the printed values against the rules (the checks do that) or the page against the book's intent (the errata and DM rulings do that).

## Page reviews (review item A1)

A page review is the owner's or DM's comparison of stat block lines with the printed page, for a sample of creatures. It is recorded in the import file under `pageReviews`: `id`, `reviewedBy` (owner or dm), `reviewed` (date), `method` (what was compared and how), `creatures` (ids) and optional `findings` (`target`, `line`, `note`: what the page shows). The build adds the review to each listed creature (facet `reviewed`); a finding is a review reason ("page review finding (<line>)", facet `findings`) until a DM ruling settles it. A review naming a creature that is not in the book file fails the build. Entries are recorded only from the reviewer's own words; none is recorded yet.

## DM rulings (CRE-003, review item A2)

Review cases are the DM's to decide. A decision is recorded in the `rulings` list of the import file, in the form the other rules data use for campaign rulings:

```json
{"id": "mm.ruling.iron-golem.base-attack", "target": "monster-manual.iron-golem",
 "reasons": ["check flag (base-attack)", "check flag (grapple)", "check flag (attack-1-1-bonus)"],
 "decision": "corrected", "corrections": [{"line": "Base Attack/Grapple", "text": "+13/+28"}],
 "basis": "campaign-ruling", "decidedBy": "owner", "decided": "2026-12-26", "issue": "CRE-003",
 "rule": "The decision in words."}
```

(The example shows the shape only; it is not a ruling.)

- `reasons` are the review reasons exactly as the build reports them in `reviewReasons`.
- `printed-stands`: the printed values stand; the flags stay recorded in `checks`.
- `corrected`: each correction replaces a line of the text the statistics are read from (the cited line keeps the printed text); the build reads, applies errata and checks again. The named reasons must be gone afterwards; a reason the correction introduces stays open.
- The status is `ruled` when every review reason is settled, otherwise `review` with the open reasons. The rulings are copied into the record.
- A ruling whose reason no longer occurs (a changed page, parser or erratum), whose target is not a pilot creature, or whose correction changes nothing or does not settle its reason fails the build; two rulings may not settle the same reason or correct the same line.
- Only the owner decides. `decidedBy` says how: `owner` for an individual decision recorded from the owner's own words; `owner-general-rule` for a recommendation carried out under the owner's general rule of 26 Dec 2026 ("Wenn du etwas ausdrücklich empfiehlst, frag mich nur, wenn du technisch an mich gebunden bist. Ansonsten einfach ausführen"), with `recommendedBy` naming who recommended it. The second kind is not an individual owner decision and is meant to be easy to change: replace or remove the entry and rebuild. `recommendedBy` is required for it and not allowed for `owner`.

## Precedence (CRE-002)

The import file records the precedence rule of the book's errata: `statistics-block` or `rules-text`. For the Monster Manual: "A monster's statistics block supersedes the descriptive text" (errata p. 329); Monster Manual II has the same rule. Monster Manual III has the opposite one: "the primary source (actual rules text) is correct and any secondary reference (such as in a monster's statistics block) is incorrect. Exceptions to the rule will be called out specifically."

What the rule changes in the workflow (defined 26 Dec 2026, review item A6):

- `statistics-block` (implemented): a check flag is a question for the DM. The printed value stands until a DM ruling; the creature is in review. Adjustments may only explain a printed value with the creature's own text.
- `rules-text` (Monster Manual III; not implemented): a disagreement between the statistics block and rules text is settled by the book's own errata in favour of the rules text. The build will therefore carry, for each flag whose expected value comes from a quoted rule or from the creature's own text, the rules value as a proposed correction; the creature stays in review until a DM ruling confirms the corrections (a confirmation may cover all proposed corrections of a book at once). Values the errata call out as exceptions keep the printed value. Flags that rest on an interpretation (CRE-005) get no proposed correction.
- The build refuses an import file whose precedence rule is not implemented, so a Monster Manual III import cannot run under the Monster Manual rule by mistake.

## SRD differences

After whitespace, dash, apostrophe and multiplication-sign normalization, a difference between the printed line and the SRD line is classified:

- `srd-editorial`: the SRD replaces product identity names (Outer Plane names, tanar'ri/baatezu/eladrin/guardinal subtypes, summon tanar'ri/baatezu, Otto) or drops a product identity organization (grimlock cult with a mind flayer). Printed line kept.
- `srd-wording`: both readings plausible and not used by a calculation (Perform (harp), "100 noncombatants" vs "100%"). Printed line kept.
- `srd-defect`: the SRD line is broken (athach merged rows, azer armor class cut off, tiger "Improved Natural Weapon"). Printed line kept.
- `text-layer`: the extracted text differs from the printed page (lost letter in "Aquatic", page tab words in the tiefling's abilities). The statistics use the corrected text, which must equal the SRD line; the cited line stays as extracted. Not compared with the page image.
- `printing`: the book misprints a name ("Stelathy", "Improved Initative", "Multiweapon", the 3.0 name "Expertise"). Same handling as text-layer.

A difference without a classification sends the creature to review; a reviewed entry that no longer matches a difference, or whose corrected text is not the SRD line, fails the build.

## Errata coverage

Every heading of the form "<creature> Monster Manual, page N" on the errata pages is listed in `errataHeadings` (38 headings) with its handling: statistics (applied), text (noted) or out of scope with a reason; the build counts the headings per page and fails on a difference. An errata or text errata target must be a pilot creature or be listed in `outOfScope` with a reason (gelatinous cube: interleaved block; lammasu: multi-column block); otherwise the build fails.

## Monster Manual pilot result (review item 12)

376 stat blocks found on pages 8–289; 290 single-column blocks read; 71 multi-column blocks, 9 blocks interleaved with another block in the text layer and 6 template or rules blocks not read. 269 creatures with an SRD stat block; 21 without one in the bundled SRD (excluded, listed in the file). 212 match the SRD line by line, 57 have only classified differences. Errata applied to 32 creatures (16 Weapon Finesse bonus feats, 2 replaced stat blocks, bat and spider swarm immunity, hellwasp swarm maneuverability, Change Shape for 10 creatures, the gibbering mouther's swallow whole); remaining descriptive-text errata noted for 21. **229 consistent, 40 ruled, 0 review** (the 40 review cases settled by 42 DM rulings of 26 Dec 2026, CRE-003; before the rulings 229 consistent and 40 review, 232 and 37 before structured special qualities). Second reading (two OCR passes of the owner's PDF): 251 creatures agree on every line, 18 have a line OCR read differently, which the SRD comparison covers. Checks: 4,829 pass, 31 flag, 173 skipped. The review cases are listed in `ARCANUM_RULES_ISSUES.md` (CRE-003). "Consistent" means no flag, nothing unparsed and every SRD difference explained; damage dice, skills, CR, LA, speed and special abilities are not checked, so it does not mean "verified".

## Not covered yet

Multi-column and interleaved blocks; templates; Monster Manual II–V, for which of the review's items (CRE-007) only the owner's or DM's sample page reviews remain, and a second reading for each book (MM II is D&D 3.0 and needs the Accessory Update, SRC-007; MM IV needs OCR normalization, SRC-008; MM III precedence differs, CRE-002); damage dice structure, skill totals, challenge rating and level adjustment checks; special attack and quality mechanics; any use in the app (DM combat tracker, companions, summoning, wild shape).

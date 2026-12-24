# Arcanum vs. D&D Beyond: gaps that matter at the table

Date: 24 December 2026. Basis: `main` at `43720ca` (Version 22E) plus the open
pull requests #8–#10, the code in `src/`, `ARCANUM_ARCHITECTURE_AUDIT.md`,
`ARCANUM_RULES_COVERAGE.md` and `ARCANUM_RULES_ISSUES.md` (FULL-001). The D&D
Beyond side lists only the player- and DM-facing capabilities commonly known
to exist there (character builder, sheet with dice, campaigns, encounters,
compendium, homebrew); it is a comparison of capabilities, not of content or
presentation, and no D&D Beyond material was used.

## What Arcanum already covers

- Character builder (point buy, elite array, manual scores), ordered multiclass
  levels, level-up dialog, HP rolls, skill points with historical INT and
  cross-class costs, feat picker with structured prerequisites for a first
  batch, prestige class entry checks (Duelist; more in PR #9).
- Character sheet: abilities, AC/touch/flat-footed with an inspector, saves,
  initiative, attacks, skills with task contexts, conditions (12), active
  effects with typed stacking, HP management, rest, spell slots and
  preparation, psionics, invocations, notes, print sheet, dice log.
- Inventory with equipment catalog, custom items, charges.
- Compendium (SRD + 15,017 sourcebook references) and the original PDFs behind
  the shared table password.
- Custom content (classes, items) and JSON import/export.

## Gaps, ordered by benefit at the table

| # | Gap | Why it matters at the table | Needs an owner decision? |
|---|---|---|---|
| 1 | **Shared, server-side characters and a party view for the DM.** Characters live only in each browser's `localStorage`; the DM cannot open players' sheets, nothing syncs between devices, a cleared browser loses the character. | This is the core of D&D Beyond's campaign feature and the most visible difference. | **Yes.** Needs a Cloudflare storage binding (D1 or KV) in the owner's account, a notion of who owns which character under the shared password (or per-player sign-in), and a migration path from the existing local saves. |
| 2 | **Encumbrance by weight.** The sheet summed item weight but did not apply carrying capacity, load, coin weight or their effects on speed, Dex cap, check penalties and running (FULL-001). | Affects speed, AC and skills of weak or heavily loaded characters every session; core PHB rule. | No. **Implemented on this branch** (see `ARCANUM_PROGRESS.md`). |
| 3 | **Experience points and level thresholds.** No XP field, no PHB Table 3–2 thresholds, no "ready to level" signal, no XP awards. | Every session ends with XP in 3.5. | Small decision: XP vs. milestone levelling for the group; the data itself is deterministic. |
| 4 | **Combat tracker for the DM** (initiative order, rounds, durations of effects and conditions). Effects have no duration clock. | Runs every fight; D&D Beyond offers an encounter/combat tool. | Partly: depends on #1 for player data; monsters beyond the Monster Manual are blocked until the import architecture review. |
| 5 | **Full-attack sequences**: two-weapon fighting penalties, natural attacks, flurry of blows, iterative attacks with off-hand. | Common for fighters, rangers, monks; currently manual. | No. Pure rules work (PHB combat chapter, monk class, Monster Manual natural attacks; pages to be verified). |
| 6 | **More conditions with automated effects** (dazzled, deafened, flat-footed, grappling, helpless, invisible, paralyzed, pinned, staggered, disabled/dying, energy drained, ...). Twelve exist today. | Conditions change numbers mid-fight. | No. DMG condition summary (pages to be verified). |
| 7 | **Spellcasting depth**: domain spells and domain slots (DOM-002), spell DCs per spell, metamagic slot adjustment, spell durations. | Clerics and wizards at every table. | No, but large; depends on spellcasting data review. |
| 8 | **Companions**: animal companion, familiar, special mount, cohort sheets. | Druids, rangers, wizards, paladins. | No, but needs a creature stat model (racial HD, natural armor channels MOD-002). |
| 9 | **Racial Hit Dice, level adjustment advancement, templates.** | Monstrous PCs (Savage Species); rarer at most tables. | No, but foundational for #8. |

## Why encumbrance was built first

The largest gap (#1) changes hosting, data ownership and access, which is the
owner's decision. Encumbrance is the most table-relevant gap that is fully
specified by the PHB and the Rules Compendium, can be verified against the
extracted pages, touches no files of the parallel pull requests except two
append-only documents and the build preflight, and preserves existing saves
(new fields are optional).

## Suggested next steps

1. Owner decision on shared storage and party view (#1).
2. XP tracking (#3) once the group's levelling style is known.
3. Full-attack sequences (#5) and the remaining PHB/DMG conditions (#6).

# Arcanum vs. D&D Beyond: gaps that matter at the table

First version: 24 December 2026 (basis `43720ca`, Version 22E). Revised the
same day after the owner's answers and a closer look at D&D Beyond. Basis of
this revision: `main` at `d72e3f4` (Version 22H, experience points) plus the
combat options work on this branch.

The comparison is of capabilities, not of content or presentation. No D&D
Beyond material was copied; the sources below are D&D Beyond's own public
announcements and help pages, read on 24 December 2026.

## Target picture (owner, 24 December 2026)

What sets D&D Beyond apart is that the group plays *through* the digital
character sheet, together, in one session:

- Each player plays from their own sheet. Players do not necessarily see each
  other's sheets; **only the DM sees every sheet**.
- **Everyone sees the rolls.**
- The DM has a **room in which to build and switch scenes**, with images and
  battle maps.

The owner's order: **finish the basics first** ("erstmal das Grundsätzliche
fertig bauen"), then the shared session. Shared storage is not started yet; the
plan for it is kept on hold.

## What D&D Beyond offers (researched)

| Area | What it does | Source |
|---|---|---|
| Character sheet sections | Actions (weapon and spell attacks, other actions), limited-use features with short/long rest resets, spells (manage/prepare, slots, save DC, attack bonus), inventory (with party inventory, encumbrance, currency), features and traits, proficiencies, notes, extras (companions, summoned creatures) | [Sheet Sections](https://dndbeyond-support.wizards.com/hc/en-us/articles/7747193946388-Sheet-Sections) |
| Overall product | Builder, digital sheet, digital dice that can be shared, Game Log, campaigns where the DM sees all sheets, encounter builder, monster rolling, content sharing, Maps VTT, mobile app | [What is D&D Beyond](https://www.dndbeyond.com/resources/1793-what-is-d-d-beyond) (Aug 2024) |
| Game Log | Rolls from sheets appear in real time for everyone in the campaign | [Game Log announcement](https://www.dndbeyond.com/posts/939-share-your-dice-results-with-the-brand-new-game?page=8) (Feb 2021) |
| Roll visibility | Each roll can go to Everyone, Self only, or the DM only | [Keep your rolls secret](https://www.dndbeyond.com/changelog/1013-keep-your-rolls-secret) (Jun 2021) |
| Encounters | Encounter builder with difficulty, automatic initiative, HP tracking, linked to the campaign, autosave; no condition tracking at launch | [Encounters for all users](https://www.dndbeyond.com/posts/1135-free-for-all-users-build-d-d-encounters-and-track) (Dec 2021) |
| Maps (VTT) | Maps, tokens from character sheets, fog of war, measuring, game log, initiative tracker synced with sheet HP, spectator mode; players join free | [Navigating Maps](https://www.dndbeyond.com/posts/1816-the-official-d-d-vtt-navigating-maps-on-d-d-beyond), [Combat tracking in Maps](https://www.dndbeyond.com/posts/1841-roll-for-initiative-combat-tracking-comes-to-the) (Oct 2024) |
| Maps roadmap | Ongoing improvements to the VTT | [The road ahead](https://www.dndbeyond.com/posts/2120-the-road-ahead-join-our-journey-to-improve-the?page=2) (Dec 2025) |

## What Arcanum already covers

- Character builder (point buy, elite array, manual scores), ordered multiclass
  levels, level-up dialog, HP rolls, skill points with historical INT and
  cross-class costs, feat picker with structured prerequisites for a first
  batch, prestige class entry checks.
- Character sheet: abilities, AC/touch/flat-footed with an inspector, saves,
  initiative, attacks with a roll inspector, skills with task contexts, twelve
  conditions, active effects with typed stacking, HP management, rest, spell
  slots and preparation with save DCs and cleric domain slots, psionics,
  invocations, manual per-day resources (Rage, turning, custom), notes, print
  sheet, local dice log.
- Experience points and level thresholds (Version 22H).
- Encumbrance by weight, opt-in per character because the group plays without
  it (`encumbrance.mode: 'apply'`; default is track only).
- **Combat options and full-attack sequences (this branch):** fighting
  defensively, total defense, Combat Expertise, Power Attack, charge,
  two-weapon fighting with the feat chain, flurry of blows, Rapid Shot, two-handed grip.
- **Conditions (this branch):** 27 conditions with automated effects on AC,
  attacks, initiative, skills, speed and which attacks are possible.
- Inventory with equipment catalog, custom items, charges.
- Compendium (SRD + sourcebook references) and the original PDFs behind the
  shared table password. Custom content and JSON import/export.

## Gaps, ordered: basics of the sheet first, then the shared session

### A. Still missing on the character sheet for play at the table

| # | Gap | Why it matters at the table | Owner decision? |
|---|---|---|---|
| A1 | **Full attack and combat options.** Two-weapon penalties, flurry of blows, Rapid Shot, Power Attack, Combat Expertise, fighting defensively, total defense and charge were manual. | Used by fighters, rangers, monks and most melee characters every round. | No. **Built on this branch.** Natural attacks remain open (need a creature/natural weapon model, see A5). |
| A2 | **More conditions with automated effects.** Twelve exist; missing among others: dazzled, deafened, flat-footed, grappling, helpless, invisible, paralyzed, pinned, staggered, disabled, dying, energy drained, cowering. | Conditions change numbers mid-fight. | No. **Built on this branch:** 15 new conditions with implied conditions and action limits (DMG pp. 300–301, PHB glossary, Rules Compendium p. 35); open points CND-001 to CND-005. Energy drain: negative levels with their penalties are built in the same pull request as A3 (NEG-001 to NEG-003). |
| A3 | **Class features with per-day uses that reset on rest.** Resources exist but are entered by hand; maximum uses (Rage, turn undead, smite evil, bardic music, wild shape, stunning fist) are not derived from class levels and abilities. | Every class with limited-use features; D&D Beyond derives these. | No. **Built (own pull request):** 13 PHB features with uses per day or week derived from levels, abilities and feats; restored by a full rest. Cleric domain powers with daily uses are derived too (13 PHB domains, RES-005). Prestige and supplement classes, domain powers that are not uses and feats from other books remain (RES-004). |
| A4 | **Spellcasting depth.** Domain spell lists (DOM-002), per-spell DCs with Spell Focus and racial bonuses, metamagic slot adjustment, spell durations, caster level checks. | Clerics, wizards and sorcerers at every table. | No, but large. **Per-spell save DCs built** (Spell Focus, Greater Spell Focus, gnome illusion; SDC-001 to SDC-004). **Domain spells and domain slots built** (22 PHB domains; DSP-001 to DSP-005). **Metamagic built** for the nine PHB feats (MM-001 to MM-005). **Caster level checks and worked-out durations built** (CLC-001, CLC-002, DUR-001 to DUR-003). **Spell touch attacks built** (TCH-001 to TCH-003). **Specialist wizard slots and prohibited schools built** (SPC-001, SPC-002, PRH-001 to PRH-003). **Spontaneous cure, inflict and summon nature's ally conversion built** (SPN-001 to SPN-004). **Domain +1 caster level built** for durations and the spell rows (DCL-001 to DCL-003). |
| A5 | **Companions and natural attacks.** Animal companion, familiar, special mount, cohort; natural weapons and their primary/secondary penalties. | Druids, rangers, wizards, paladins; monstrous PCs. | No, but needs a creature stat model (racial HD, natural armor channels MOD-002). |
| A6 | **Racial Hit Dice, level adjustment, templates.** | Rarer at this table; Savage Species is ignored by owner decision. | No, foundational for A5. |

### B. The shared session (after the basics)

| # | Gap | Why it matters | Owner decision? |
|---|---|---|---|
| B1 | **Shared, server-side characters.** Characters live in each browser's `localStorage`; nothing syncs and a cleared browser loses them. | Precondition for everything in B. | **Yes**: storage in the owner's Cloudflare account (D1 free tier: 5 M reads/day, 100 k writes/day, 5 GB, [pricing](https://developers.cloudflare.com/d1/platform/pricing/)), who owns which character, migration of local saves. Plan on hold: "Arcanum: shared characters and DM party view — plan" (Claude Doc). |
| B2 | **Shared game log.** Rolls from each sheet visible to everyone, with roll targets Everyone / Self / DM. | The owner's "everyone sees the rolls". | Depends on B1. |
| B3 | **DM party view.** The DM opens every sheet; players see only their own. | The owner's "only the DM sees other sheets". | Depends on B1; needs a DM role under the shared password. |
| B4 | **Combat tracker for the DM.** Initiative order, rounds, effect and condition durations, monster HP. | Runs every fight. | Depends on B1 for player data; monsters beyond the Monster Manual are blocked until the import architecture review. Review done 24 Dec 2026 (`ARCANUM_MONSTER_IMPORT_REVIEW.md`): a tracker with monster statistics needs a creature data model first (CRE-001). |
| B5 | **Scenes and battle maps.** DM room to build and switch scenes with images and maps, tokens. | The owner's target picture; D&D Beyond Maps. | Large; after B1–B4. Needs image storage (R2 already in use for PDFs). |

## Why combat options were built now

They are the most table-relevant remaining gap on the sheet that is fully
specified by the PHB, can be verified against the extracted pages, needs no
owner decision and preserves existing saves (the new `combatOptions` field is
optional). Encumbrance (built earlier) and experience points (Version 22H) are
done.

## Suggested next steps

1. Companions (A5) and racial Hit Dice and templates (A6) need a creature stat model (racial Hit Dice, natural armor, monster attacks). That model is the subject of the monster import architecture review, so A5 and A6 wait for its outcome instead of building a second model. Level adjustment already counts toward effective character level.
2. When the basics are in place: owner decision on shared storage (B1), then
   B2 and B3 together, then B4 and B5.

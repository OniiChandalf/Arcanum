# Arcanum 3.5

A browser character companion for the Revised 3.5 rules, inspired by the character-building and reference workflow of D&D Beyond.

## Play

Create a character from the collection screen, or select **Try an example** to explore a fifth-level wizard. The sheet has Combat, Spells, Skills, Features, Inventory, and Notes tabs. Changes save automatically in the current browser.

- Build characters with the seven core races and eleven core classes, an elite array, point buy, editable rolls, or manual ability scores.
- Allocate skills at each level with class and cross-class costs, historical Intelligence, and multiclass rank limits.
- Choose general and class bonus feats, equip items, apply typed effects, track conditions and resources, and roll from the sheet.
- Prepare and expend spells, or use shared slots for spontaneous casters. Spell slots, bonus spells, minimum ability scores, and save DCs use the 3.5 rules.
- Advance characters through level 20, including multiclass and SRD prestige-class progression.
- Search the SRD compendium and open full reference text. Add custom spells, feats, equipment, classes, or rules.
- Export individual characters or a complete backup, import them as new copies, print a sheet, and copy rolls for Discord.

This app works alongside a virtual tabletop and voice chat. It has no shared accounts, cloud character database, live party synchronization, or automatic Roll20/Discord connection. Export backups to transfer characters between devices. Clearing browser storage removes local saves.

## Rules coverage

The reference includes the openly licensed Revised 3.5 SRD. Non-SRD sourcebooks are not preloaded. Game content and licensing are recorded in `public/OPEN-GAME-LICENSE.txt`.

Automated calculations include ability and racial modifiers, class-table BAB and saves, HP, armor defenses, skill ranks and common synergies, regular spell slots, selected feat bonuses, weapon attacks, and typed effects. Many rules still require a DM ruling or manual tracking: feat and prestige-class prerequisites, alignment consequences, domains, wizard opposition schools, domain/specialist spell slots, metamagic, spontaneous conversion, known-spell limits, encumbrance, class-specific attack modes, critical threats, composite bows, double and two-weapon combat, ammunition, conditional racial bonuses, and target-dependent modifiers. Use notes, effects, resource trackers, and the linked reference text for these.

Custom classes support standard BAB and save progressions, hit dice, skills, and advancement of an existing spellcasting class. Irregular or new independent spellcasting progressions are not automatically defined by the custom-class form.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
```

React and Vite provide the interface. `src/rules.js` contains the rules model; the mathematical checks are in `tests/rules.test.js`. All game data is bundled with the application.

To regenerate the reference data, clone `https://github.com/olimot/srd-v3.5.git` into `.sources/srd`, install Beautiful Soup 4 in the Python environment, and run `python scripts/build-compendium.py`. The extractor keeps document content, removes scripts and unsafe markup, derives class tables and equipment mechanics, and preserves the Open Game License.

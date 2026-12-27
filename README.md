# Emberdeep — The Lantern Below

[![Play Emberdeep](assets/cover-lyra.svg)](https://mrchatam.github.io/emberdeep/)

## ▶ [Play it in your browser](https://mrchatam.github.io/emberdeep/)

No install, no account. A manhwa-styled dungeon crawler that runs as a static HTML5 game.

> **Fully AI-generated game project.** Emberdeep was built by AI coding agents — Google AI Studio Build (Gemini) for the main build, with later playtest fixes by Muse — under human direction, design feedback and testing by **Ali Mahmoudnia**. Code, systems, content and art direction were produced by AI agents; no part is presented as hand-written. It is published as an experiment in what agent-built games look like today: anyone can play it and inspect the source.

## The game

Descend **24 procedural floors** across **6 biomes**, battle **29 monster kinds** and **12 bosses**, wield **49 weapons**, and build your hero across **4 races, 5 classes and 20 class skills**.

- **Stat checks open the way** — push the boulder (STR), sneak past the ward (AGI), dispel the seal (INT). D20-style checks show their DC and odds before you commit.
- **Heroes with identity** — Dorian Ashguard, the horned-helm axe fighter; Lyra Sylvaris, the Moonwood Gale-Archer; and four more premade heroes, or build your own.
- **Companion + pet** — a companion fights beside you; bond a spirit pet at Mara's merchant stall when you have the gold.
- **Checkpoint lanterns** — light them to save. Death returns you to the last lit lantern and costs 20% of your gold, so push deeper at your own risk.
- **Boss Rush / Warden Trial** — warmup waves first: level up and gather relics before the Warden descends.
- **Loot that changes the fight** — weapons, skillbooks, rarity tiers, chests and barrels (gold lives in containers, not scattered on the floor), secrets, traps and hidden caches.

| The Warden | Stat check |
|---|---|
| ![Warden mode: facing the crowned Warden](assets/warden.svg) | ![Runelocked Strongbox d20 skill check](assets/skill-check.svg) |

![Dorian Ashguard in the Abyssal Reliquary](assets/dorian.svg)

## Controls

| Action | Input |
|---|---|
| Move | WASD / arrow keys |
| Aim | Mouse |
| Fast combo | Left click |
| Heavy guard-break | Right click |
| Class skills | Q / R |
| Dash | Shift |
| Dodge roll | C |
| Sneak | X |
| Skill check / interact | E |
| Equip | F |
| Pack / inventory | Tab |
| Mute | M |

Exact bindings are also shown in-game on the title screen and tutorial prompts. The tutorial teaches one thing at a time as you play.

## Modes

- **Explore** — the full descent: 24 floors, 6 biomes, 12 bosses, ending at the Warden.
- **Boss Rush / Warden Trial** — warmup waves to level up, then the Warden.
- **Continue** — resume from your last lit checkpoint lantern.

## Tech

- Static HTML5 + Canvas 2D, procedural generation with seeded floors, synthesized audio — no build step for the hosted version.
- Source lives in [`game/`](game/) as readable single-job modules; [`docs/index.html`](docs/index.html) is the single self-contained file served by GitHub Pages (assets inlined, works offline once loaded).
- The Vite/TypeScript wrapper at the repo root is the original AI Studio project shell.

## Development time

Rough estimate, not a timesheet: Emberdeep took **on the order of ten hours of combined human + agent work on 27 December 2026** — one intense day, from the first version in the small hours (Helsinki time) through the AI Studio build, playtesting, fixes and publishing that afternoon. Roughly **4–7 hours of that was human direction, feedback and testing** by Ali, plus a similar amount of **agent runtime** across Google AI Studio Build (Gemini) and Muse build/playtest/fix sessions. Individual agent runs ranged from minutes to about an hour; much of the human time was reviewing builds, correcting design intent, and testing, rather than writing code. Treat the total as an honest order-of-magnitude figure: a one-day experiment, not a months-long production.

## Credits

- **Direction, design feedback, testing:** Ali Mahmoudnia ([@mrchatam](https://github.com/mrchatam))
- **Main build:** Google AI Studio Build (Gemini)
- **Playtest fixes:** Muse (readability, tutorial, guidance, performance)

## License

[MIT](LICENSE)

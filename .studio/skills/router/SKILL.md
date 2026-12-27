---
name: studio-skill-router
description: Domain skill router for Emberdeep Studio (zero-build static Canvas2D dungeon crawler in game/).
---

# Emberdeep Studio Skill Router

| Domain | Module Path (`game/src/`) | Core Invariants |
| :--- | :--- | :--- |
| Config, RNG, Pools, Input | `core/config.js`, `core/random.js`, `core/pools.js`, `core/input.js` | Fixed `1/60s` step, `0.05s` frame clamp, exponential damping, isolated seeded streams, zero-GC pools, rolling FPS quality scaler, verb input buffer |
| Cyclic Dungeon & Entities | `world/dungeon.js`, `world/entities.js` | On-demand floors, cyclic ring+spokes+loops, wall-safe spawn solver, density budgets, 10 monster traits, 3-phase Warden boss |
| Combat, Director & Chemistry | `systems/combat-director.js`, `systems/chemistry.js`, `systems/combat.js` | Leak-proof attack tokens (`2/2/1`), bearing engagement slots, 7 weapon mechanisms, 5 elemental reactions, status effects, KO dissolve, gold-only-from-containers |
| Progression, Pathfinder & Tutorial | `systems/progression.js`, `systems/tutorial.js` | 1-of-3 stackable powers, 5 stats with world mechanics, 4-degree Pathfinder d20 checks (`Crit/Pass/Fail/Fumble`), zero soft-locks, 9-step demonstrated-action tutorial |
| Manhwa Art & Zero-Blur Renderer | `render/sprites.js`, `render/hall-art.js`, `render/character-art.js`, `render/world.js` | Pre-baked glow sprite atlas (no per-frame `shadowBlur`), pre-rendered static floor canvas, spatial culling, shaped telegraphs, NO floating world labels |
| Minimal HUD, Screens & DSP Audio | `ui/hud.js`, `ui/screens.js`, `audio/synth.js`, `main.js` | >= 85% unobstructed playfield, delayed-damage HP trail, compact status rings, mouse+keyboard modals, procedural bus/limiter Web Audio adaptive BGM |

# Emberdeep Studio Session State (`active.md`)

- **Project**: Emberdeep — The Lantern Below
- **Runtime Target**: Pure offline static HTML5 Canvas2D + Procedural Web Audio DSP inside `game/` (zero build step, zero network requests, works in desktop Chrome over `http://` and `file://`)
- **Active Milestone**: Complete studio overhaul from `emberdeep-v4-playable.html` into modular `game/` architecture
- **Key Overhaul Upgrades**:
  - Removed all Cindercrypt dead code/bloat
  - Split monolith into clean modular `game/src/` subsystems
  - Replaced per-frame `ctx.shadowBlur` storm with pre-baked glow sprite atlas + true zero-GC object pools + measured FPS quality scaler
  - Fixed Stat screen click crash (`ReferenceError: key`), dodge-roll afterimage NaN bug, and Tutorial Step 2 telegraph pacing
  - Upgraded Pathfinder skill checks to true 4 degrees of success (`Crit Success / Success / Failure / Crit Failure`)
  - Enforced strict "no floating world labels" manhwa readability, wall-safe spawning, and minimal HUD
- **Human Director Gate**: Awaiting final playtest & screenshot approval before any submission/posting.

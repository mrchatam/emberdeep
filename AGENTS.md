# Emberdeep Studio — Agent Operating Constitution (`AGENTS.md`)

> **Binding Router Rule**: Load `.studio/skills/router/SKILL.md` before modifying any gameplay, rendering, audio, or progression system in `game/`.

## Hard-Gate Compliance (Non-Negotiable)
1. **Zero-Build Static Distribution**: All playable runtime files live strictly inside `game/` (`game/index.html`, `game/styles/`, `game/src/`). Zero build step, zero external URLs, zero network requests, desktop Chrome (keyboard + mouse), works offline over both `http://` and `file://`.
2. **Budget Limits**: `game/` <= 993 files / 48 MiB, `game/index.html` <= 1 MiB.
3. **Judging Readiness**: Screenshots must be 3–4 authentic, unedited `1280×720` (<= 256 KiB) captures showing room architecture, character among monsters, explored minimap, health + inventory hotbar, and visible loot—with zero wall clipping and zero floating nameplate clutter.
4. **Governing Design Principle**: *Don't overwhelm* — measured frame rate, object pooling, spatial culling, pre-rendered static floors, calculated density budgets, calm->fight->reward->calm rhythm, step-gated tutorial on demonstrated action, minimal HUD, and no floating world labels.

## Studio Verification Pyramid
- **Tier 1 — Pure Logic Unit Tests**: `npm test` (`tests/emberdeep.test.ts` testing deterministic RNG, cyclic floor connectivity & wall-safe spawning, 4-degree Pathfinder d20 skill checks, elemental chemistry, combat director token invariants, and object pools).
- **Tier 2 — Browser Visual & Playtest QA**: Playwright CLI headless Chromium at `1280×720` verifying 60 FPS responsiveness, zero console/network errors, full interactive journeys (title -> play -> combat -> power -> stats -> check -> shop -> boss), and clean visual composition.
- **Tier 3 — Human Director Sign-Off**: Final approval before packaging `dossier.json` or posting.

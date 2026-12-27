---
name: combat-ai-chemistry
description: Frame-data combat, Attack Token Director, Flow Field + Context Steering, 4-Phase AI Director, 3-Phase Boss FSM, Elemental Chemistry, Hyperbolic Armor, and Bisection PRD.
---

# Combat Architecture, Group Enemy AI & RPG Math

1. **Frame-Data Combat & Telegraph Fairness**: Author every attack in `src/data/weapons.json` and `src/data/enemies.json` as `startupFrames`, `activeFrames`, `recoveryFrames`, `cancelFrames`. Light enemy chip attacks (`~10%` player HP) require `>= 0.30s` clear telegraph; heavy attacks (`>= 30%` HP) require `>= 0.70s` telegraph with distinct silhouette pullback and rising pitch cue.
2. **Coordinated Group Enemy AI (4 Layers)**:
   - **Leak-Proof Attack Tokens**: Per-category pools (`melee: 1`, `ranged: 2`, `heavy: 1`) scaled by `aggressionBudget`. Release on completion, stagger, or death, plus periodic leak audit.
   - **Bearing-Assigned Engagement Slots**: Distribute melee foes smoothly around the player so they encircle instead of stacking on one pixel.
   - **Shared Dijkstra Flow Field**: Cost Field (1 floor, 4 hazard, 255 wall) → Integration Field → bilinear Vector Field.
   - **Andrew Fray Context Steering**: 16-slot radial Interest Map + Danger Map with `max()` writes, peak selection (no averaging across obstacles), and temporal hysteresis blending.
3. **Four-Phase AI Director**: Track continuous Player Intensity `[0, 1]` and cycle `BUILD -> SUSTAIN (3-5s) -> FADE -> RELAX (15-20s or room advance)`.
4. **3-Phase Boss FSM (Ashbound Warden)**: Phase 1 (100%–65% HP: teaches Sweeping Cleave, Cinder Volley, Leap Slam), Phase 2 (65%–30% HP: roar + arena oil/brazier ignition + tighter combos), Phase 3 (<30% HP: Desperation cadence + radial shockwave) with celebratory 0.25x slow-mo kill beat.
5. **Systemic Elemental Chemistry (`EnvironmentalState`)**: Single surface/actor state lookup table (`Water+Lightning -> Electrified Stun`, `Water+Fire -> Steam Cloud`, `Water+Ice -> Frozen`, `Oil+Fire -> Ignition Burst`, `Lava+Water -> Rock Crust`, `Toxic+Water -> Purified`).
6. **RPG Math**: Hyperbolic armor `DR = armor / (armor + 100)` (constant +1% eHP per armor point), Additive Intra-Bucket / Multiplicative Inter-Bucket damage formula, and Bisection-Solved PRD (`C` solved to `1e-7` accuracy so actual proc rate matches nominal tooltip rate).

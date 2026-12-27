---
name: 3c-physics
description: Deterministic 60 Hz simulation, exponential damping, doorway corner nudging, swept CCD, 3-volume combat separation, and tactile input pipeline.
---

# 3C, Deterministic Simulation & Input Engineering

1. **Fixed-Timestep Accumulator (`Δt = 1/60s`)**: Clamp frame `rawDt <= 0.05s`, advance physics in strict `1/60s` steps, and render with alpha interpolation `prev * (1 - α) + curr * α`.
2. **Framerate-Independent Exponential Damping**: Never use `lerp(a, b, speed * dt)`. Always use `a + (b - a) * (1 - Math.exp(-lambda * dt))` for zero drift across 30/60/144/240 Hz.
3. **Seam-Free Wall Sliding & Doorway Corner Nudging**: Circle-vs-tile wall resolution with tangent projection. Cast two shoulder rays offset left/right of the movement vector; if exactly one shoulder ray clips a corner while the opposite shoulder is open, apply a perpendicular sliding nudge so players glide smoothly into doorways.
4. **Swept Continuous Collision Detection (Minkowski Slab CCD)**: Fast projectiles and dashes sweep `prevPos -> nextPos` against expanded wall AABBs to compute exact impact `t ∈ [0, 1]`, preventing tunneling above the 720 px/s discrete threshold.
5. **Strict Three-Volume Combat Separation**: Separate (a) compact foot World Collider, (b) tuned Hurtbox, and (c) Active-frame Attack Hitbox with a per-swing `hitTargets` Set guaranteeing max 1 hit per target per swing.
6. **Tactile Input Pipeline**: Scaled radial deadzone (`inner = 0.16`, `outer = 0.95`, response curve `p = 1.6`), 120 ms rolling input buffer, Dash-Cancel priority over attack recovery, diagonal vector normalization, and automatic KB/Mouse vs Gamepad glyph switching.

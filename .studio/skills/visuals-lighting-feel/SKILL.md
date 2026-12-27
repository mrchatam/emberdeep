---
name: visuals-lighting-feel
description: Value hierarchy readability (CIELAB ΔL* >= 25), 1px silhouettes, cool-slate + warm-amber 2D dynamic lighting, baked floor decals, lookahead + Trauma² camera, and FeelConfig juice.
---

# Visual Readability, Lighting & Quantified Game Feel

1. **Readability Engineering**: Value first, Saturation second, Hue third. Keep stone floors in a narrow desaturated dark slate band (`L* 18-30`), interactive props mid-contrast, and reserve bright luminance/saturation exclusively for the player, lethal enemy telegraphs, projectiles, and keys/pickups (`CIELAB ΔL* >= 25`).
2. **Silhouette Primacy**: Every actor uses distinct geometric silhouette language (cloaked delver with warm lantern vs hunched stalker vs angular cinder-archer vs broad iron juggernaut vs horned boss) plus crisp 1px contrasting outlines (boostable in Accessibility).
3. **2D Dynamic Lighting & Color-Temperature Contrast**: Cool slate ambient darkness (`#24303c`, never pure `#000000`) illuminated by warm amber (`#f97316`) wall torches, braziers, spells, and the player lantern with normal-shaded masonry bevels and shadowcasting visibility.
4. **Zero-Cost Baked Floor Decals**: Stamp scorch marks, ash rings, oil slick burns, and battle splatters permanently onto a room-sized offscreen canvas layer (`CLEAR_MODE_NEVER` equivalent) with zero ongoing entity cost.
5. **Camera & Quantified `FeelConfig`**: Exponentially damped follow + 12% aim lookahead + Squirrel Eiserloh Trauma² shake (applied strictly to camera offset, suppressed during dodge, scaled by Accessibility slider). Gate hitstop (50–100ms light / 133–200ms heavy, capped <250ms), knockback + Wall Slam bonus, area-preserving squash-and-stretch (`sx * sy = 1`), 3-frame white hit flash, weapon swing ribbons, dash afterimages, and zero-GC pooled particles inside `FeelConfig`.

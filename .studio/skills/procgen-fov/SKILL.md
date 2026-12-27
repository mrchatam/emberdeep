---
name: procgen-fov
description: Isolated seeded RNG streams, Cyclic Dungeon Generation, 47-tile Blob autotiling, Albert Ford Symmetric Shadowcasting FOV, and 500-Seed Acceptance Gate.
---

# Procedural Dungeon Generation & Visibility

1. **Isolated Seeded RNG Streams**: Derive independent deterministic PRNG streams (`floorGenRng`, `lootRng`, `combatRng`) via FNV-1a/Mulberry32 from `(masterSeed, floorDepth, streamTag)`. Fighting differently on Floor 1 must never alter Floor 2+ topology.
2. **Cyclic Dungeon Generation + MICC Combat Rooms**:
   - Build a macro cyclic room graph with a Start→Goal backbone loop, a directed `Key -> Lock` gate branch, a one-way return shortcut valve eliminating backtracking, a calm breather/shrine room, and a Boss Sanctum.
   - Stamp curated Modular Interior Connector-Based (MICC) room templates (pillars, tactical cover, elemental oil/water pools, environmental storytelling props) so combat always unfolds in fair arenas.
3. **47-Tile Blob Autotiling**: Fold 8-neighbor 256 bitmasks by masking diagonal corners against both adjacent cardinal neighbors (`NE &= N & E`, etc.), collapsing all 256 states cleanly onto 47 canonical tile variants.
4. **Albert Ford Symmetric Shadowcasting FOV**: Four 90-degree quadrants with exact rational slopes and controlled `roundTiesUp` / `roundTiesDown` guaranteeing `sees(A, B) === sees(B, A)` across all floor pairs and zero blind diagonal corners.
5. **500-Seed Acceptance Gate**: Assert across 500 seeds: 100% reachability, 0% key-behind-lock softlocks, safe arrival zone (0 enemies within 6 tiles of spawn), and deterministic layout hash reproducibility.

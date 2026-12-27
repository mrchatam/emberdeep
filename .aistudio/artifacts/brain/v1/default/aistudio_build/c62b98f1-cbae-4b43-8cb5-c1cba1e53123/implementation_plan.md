# Emberdeep — Full Audit, Balance & Micro-Detail Overhaul Plan

This plan addresses the early-game balance break you spotted (starting right beside an unguarded vault with two chests and an overpowered weapon) and elevates every visual, mechanical, biomechanical, and combat detail across the entire dungeon crawler so it plays, looks, and scores at a top-prize level.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All four preferences from your interview are locked in below. Review the plan and click **Proceed** to begin full implementation and verification, or request adjustments.

- **Confirmed — Separate Race & Class Selection**: Choose independently from **4 Playable Races** (Human, Sylvan Elf, Ironforge Dwarf, Ashenborn) and **5 Playable Classes** (Iron Vanguard, Shadowblade, Lantern Arcanist, Gale Ranger, Brawler Monk) before descending.
- **Confirmed — Combat Control Scheme**: **LMB** Fast 3-Hit Combo · **RMB** Heavy / Charged Strike · **Q** Signature Class Skill · **R** Ultimate Class Skill · **Shift** Dash · **C** Dodge Roll · **X / Ctrl** Sneak · **E** Interact / d20 Check · **F** Equip · **1–4** Consumables · **Tab** Pack.
- **Confirmed — Hybrid 5-Floor Biome Progression**: Combines rich dark-fantasy storytelling, distinct natural/elemental biomes, and dense environmental micro-details (moss, vines, spores, crystals, flooded channels, lava fissures, chains, bones, skeletons, fallen weapons, and native monster factions).
- **Confirmed — Strict Earned Progression + Difficulty Levels**: Far-room guarded vaults, strict floor-tiered loot tables, and **4 Difficulty Modes** (Pilgrim, Keeper, Vanguard, Abyssal).

---

## 0. Codebase Audit — Gaps Identified & Targeted Fixes

Before designing new systems, a full review of the live game surfaced six high-impact gaps:

1. **Broken Early-Game Loot Balance (Root Cause of Your Screenshot)**: The Treasure Vault room was picked uniformly from any non-start room—allowing it to spawn literally 1 doorway away from spawn, completely unguarded, holding a Gold Chest, a Runelocked Strongbox, *and* a high-damage weapon (e.g., 33 DMG Ossuary War Mace) on Floor 1.
2. **Flat Architectural Surfaces & Sparse Storytelling**: Floors rely on uniform dark grids and plain diamond carpets with almost no organic detail (no creeping moss, cracks, bones, skulls, fallen gear, rubble, hanging chains, lava fissures, or water caustics).
3. **Single-Button Combat Loop**: Only one basic attack exists; there is no light-combo vs. heavy-attack risk/reward, no unarmed/gauntlet combat style, and no class-specific third resource (Mana, Ki, Rage, Focus) powering active skills.
4. **Limited Character & Monster Identity**: Only 3 classes, zero playable races, only 5 basic monster types reused across all 5 floors with simple flat shapes and no progressive battle-damage visuals (wounds, ichor/blood trails, scorch/frost overlays, cracked armor).
5. **Single-Difficulty Accessibility Toggle**: Difficulty is limited to a single binary damage-reduction switch instead of structured risk/reward difficulty tiers.
6. **Subtle Visual & Physics Polish Ceiling**: Actors lack directional shadows reacting to torchlight, metallic specular shine on blades/chests/gold, weapon charge glints, footstep dust/squash-and-stretch, and distinct visual silhouettes for biome hazards and armor tiers.

---

## 1. Overview & Core Concept

- **What It Delivers**: A deeply atmospheric, offline top-down action dungeon crawler with handcrafted biome storytelling, meaningful character identity (Race × Class × Weapon Style × Elemental Chemistry), tactical fast/heavy/skill combat, earned progression pacing, and competition-grade visual clarity at a rock-solid 60 FPS.
- **Competition Alignment**: Directly maximizes every judging criterion—authentic complete-game readability at a glance (room architecture, hero among diverse monsters, explored minimap, HP/stamina/class-resource + gear/skill hotbar, glowing loot), escalating fun and build depth, crisp aimed combat feel, unforgettable torchlight-and-shadow art direction, and cleanly structured modular code.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Title Screen & Expedition Setup**:
   - Clean, atmospheric full-bleed key-art title screen with **Start Descent** and an **Expedition & Lineage** setup drawer.
   - Inside the drawer, pick **Expedition Mode** (Explore 5 Floors, Warden Trial, Endless, Daily Seed), **Difficulty** (Pilgrim, Keeper, Vanguard, Abyssal), **Race** (4 lineages with live stat/trait preview & portrait), and **Class** (5 callings showing starter weapon, third resource type, and `Q`/`R` skills).
2. **Calm Arrival -> Escalating Crawl -> Vault Triumph -> Boss Climax**:
   - **Entry Room**: Peaceful arrival hall with lit Lantern Checkpoint, 1 smashable wooden crate/barrel, and biome storytelling props (moss, flickering sconce, carved mosaic). Zero free chests or unguarded rare weapons.
   - **Exploration & Combat**: Fight native biome monsters using **LMB 3-hit combos**, **RMB heavy guard-breakers**, **Q/R class skills**, elemental terrain combos (Water, Oil, Toxic Spores, Magma), and **Pathfinder 4-degree d20 checks** on monoliths, strongboxes, obelisks, and cracked walls.
   - **Guarded Treasure Vault**: Positioned deep in the floor (never adjacent to spawn), defended by a Vault Champion, rewarding depth-appropriate gear rather than early power spikes.
   - **Floor Descent & Climax**: Slay the floor's **Gilded Guardian** (or biome champion) for the Brass Key, trade/heal at Mara's Stall & Lantern Shrine, descend through all 5 distinct biomes, and face the **3-Phase Warden** in the Obsidian Throne.

### 5-Floor Hybrid Biome & Monster Faction Design

| Floor | Biome Theme | Surface & Environmental Micro-Details | Native Monster Faction | Lighting & Ambient Mood |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Shadow Crypts** *(Mossy Ruined Sanctuary)* | Beveled indigo flagstones, creeping emerald moss along damp walls, cracked skulls, bone piles, tattered banners, iron sconces, water puddles | **Crypt Kin**: Moss Slime, Crypt Bat, Bone Sentinel, Skeleton Archer | Cool indigo-slate shadows + warm amber torchlight, drifting gold dust |
| **2** | **Overgrown Jungle Swamp** *(Sunken Vine Temple)* | Moss-carpeted jade stone, creeping roots & hanging jungle vines, glowing spore mushrooms, toxic bog pools, cracked idol statues | **Bog & Wild Kin**: Venom Spitter, Thorn Stalker, Fungal Brute, Swamp Witch | Deep emerald canopy gloom + warm amber lantern + cyan spore glow, drifting green pollen |
| **3** | **Crystal Catacombs** *(Flooded Astral Vault)* | Carved amethyst-teal marble, radiant crystal clusters with specular facets, shallow flooded channels, arcane floor circles, rusted knight remains | **Crystal & Revenant Kin**: Shard Golem, Shadow Wraith, Astral Cultist, Vault Halberdier | Midnight indigo-teal shadows + luminous crystal bounce light, floating arcane motes |
| **4** | **Lava Forge** *(Magma Core Foundry)* | Cracked obsidian-basalt slabs, glowing molten lava fissures & magma pools, iron anvils, hanging chains, charred skeletons & fallen blades | **Cinder & Demon Kin**: Magma Imp, Ashen Demon, Forge Brute, Pyre Warlock | Deep volcanic charcoal + blazing magma orange underglow, rising ember sparks |
| **5** | **Abyssal Obsidian Throne** *(The Warden's Sanctum)* | Inlaid crimson-gold obsidian flagstones, cracked void rifts, ceremonial brazier pillars, weapons/shields of fallen Keepers | **Royal Abyssal Guard & THE WARDEN** *(3-Phase Horned Monarch)* | Dramatic royal shadow + blazing golden braziers + crimson phase-3 frenzy light |

### Visual Identity, Shine, Shadow & Micro-Details

- **Aesthetic Direction**: Hand-inked dark-fantasy manhwa cel-shading with crisp high-contrast figure-ground separation (low-chroma textured floors/walls so cel-shaded heroes, monsters, telegraphs, and loot read instantly even in shrunk contact-sheet screenshots).
- **Lighting, Specular Shine & Directional Shadows**:
  - Real-time 2.5D raycast lantern visibility polygon casting crisp shadows behind walls and pillars.
  - Biome-tinted ambient darkness (never flat muddy black) paired with warm flickering torch/brazier pools and crystal/lava underglow.
  - **Directional Ground Shadows**: Actor and prop shadows shift subtly away from the player's lantern / nearest light source.
  - **Metallic & Wet Specular Glints**: Animated specular sheen sweeps across metallic weapons, armor pauldrons, gilded chests, gold coins, water ripples, crystal facets, and magma veins.
- **Character & Monster Micro-Details**:
  - **Playable Race Visuals**: Distinct ears, horns, braided beards, hair/hood styles, skin undertones, and subtle racial aura cues rendered both in-world and on the HUD portrait.
  - **Armor & Weapon Fidelity**: Visual body armor evolves cleanly across tiers (cloak -> quilted leather -> steel mail -> gilded plate), and all **8 weapon types** (`sword`, `spear`, `axe`, `mace`, `dagger`, `bow`, `staff`, `hand/gauntlets`) have bespoke world sprites, trail shapes, and inventory icons.
  - **Healthy -> Damaged -> Critical States**: Heroes and monsters visually show battle wear—armor cracks, blood/ichor drips, staggered posture and crimson edge pulse at low HP, frost rime when chilled, crackling sparks when shocked, flame licks when burning, and blue sweat drops when winded.
  - **Persistent Battlefield Decals**: Every fight permanently paints subtle storytelling onto the floor layer—crimson/green/violet splatter marks, charred scorch craters, shattered bone fragments, splintered barrel wood, and frost crystal fractures.
- **Physics & Movement Feel**:
  - Responsive weighted acceleration/deceleration, subtle squash-and-stretch on steps/attacks/landings, sprint dust puffs, recoil & forward micro-lunge on swings, hitstop freeze frames scaled to light vs. heavy vs. crit impacts, trauma-squared camera shake, and tactile wall-slam shockwaves.
- **HUD & Overlay Discipline**:
  - Unobstructed playfield (`>= 85%` open), zero floating world nameplates, zero pill clutter, crisp tabular figures.
  - **Top-Left Panel**: Race-and-Class portrait emblem, Awakening Rank (`E->S`), HP bar with delayed damage trail, Stamina bar, and the new **Third Class Resource Bar** (Mana / Ki / Rage / Focus) plus Dash diamonds and circular status rings.
  - **Bottom-Center Belt**: Equipped Weapon, Equipped Armor, **Q & R Active Class Skill Slots** (with live cooldown sweep & resource cost), and 4 Consumable slots (`1–4`).
  - **Top-Right**: High-contrast explored minimap (biome-tinted tiles, stairs, visible foes, vault/shrine cues), gold, key status, kills, difficulty badge, and mute/pause controls.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Earned Progression & Distance-Gated Vaults**
  - *Chosen Approach*: Enforce minimum room-distance placement for Treasure Vaults (`>= 45%` map span from spawn, never adjacent), guard every vault with a dedicated champion/pack, limit early vaults to a single chest or d20 strongbox, and strictly tier weapon/armor drops by floor depth (`Floor 1: Common/Uncommon`, `Floor 2–3: Rare`, `Floor 3–4: Epic`, `Floor 4–5: Legendary`).
  - *Why*: Eliminates instant power-spikes in Room 1 and makes every door, chest, shop visit, and floor descent feel earned and exciting.
  - *Alternatives Considered*: Removing vaults on Floor 1 completely—rejected because discovering a guarded vault deeper in Floor 1 is a signature dungeon-crawler thrill.

- **Decision 2 — Dual-Mode Attacks (LMB Fast / RMB Heavy) + 8 Weapon Mechanisms + Class Third Resource**
  - *Chosen Approach*: Keep `LMB` snappy for a 3-hit directional combo and bind `RMB` to a weapon-specific Heavy Attack (charge glint, guard-break vs. shielded tanks, heavier knockback/hitstop). Add `hand` (Martial Gauntlets / Unarmed) as the 8th weapon style. Pair each of the 5 classes with a thematic third resource (**Rage/Valor**, **Ki**, **Mana**, **Focus**) powering `Q` and `R` skills.
  - *Why*: Gives every weapon and class genuinely different rhythm and tactical depth without cluttering controls. Moving Sneak to `X/Ctrl` frees `Q` and `R` for muscle-memory skill casting while keeping `C` for Dodge Roll and `Shift` for Dash.

- **Decision 3 — 4 Structured Difficulty Levels**
  - *Chosen Approach*: **Pilgrim** (`0.72x` dmg taken, `0.85x` enemy HP), **Keeper** (`1.0x` standard), **Vanguard** (`1.2x` dmg taken, `1.25x` enemy HP, `+20%` gold & higher rarity), and **Abyssal** (`1.4x` dmg taken, `1.5x` enemy HP, extra elite traits, `+40%` gold & boosted relics).
  - *Why*: Lets casual players explore safely while rewarding skilled crawlers with higher tension and richer loot economy.

- **Decision 4 — Pre-Baked Static Biome Layers + Zero `shadowBlur`**
  - *Chosen Approach*: Bake dense static biome artistry (flagstone variation, moss clusters, roots, crystals, lava cracks, skulls, fallen weapons, rubble, carpets, cast wall shadows) onto the offscreen floor canvas once per floor, keeping per-frame rendering strictly to animated lighting, caustics, actors, and pooled zero-GC FX.
  - *Why*: Delivers rich handcrafted detail with zero framerate penalty and stays 100% compliant with the zero-build static offline competition gate.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System Architecture & Data Flow

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     MASTER GAME LOOP & STATE MACHINE                    │
│  Fixed 60Hz Sim · Difficulty Scaling · Checkpoint Save · Input Router   │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │                                     │
                ▼                                     ▼
┌───────────────────────────────┐     ┌───────────────────────────────────┐
│   WORLD & BIOME GENERATION    │     │     COMBAT, SKILLS & PHYSICS      │
│ • Cyclic Ring+Spoke Floor Gen │     │ • 8 Weapon Styles (incl. Hand)    │
│ • Distance-Gated Vault Solver │     │ • LMB 3-Hit Combo & RMB Heavy     │
│ • 5 Biome Decor & Hazard Gen  │     │ • Class 3rd Resource (MP/Ki/Rage) │
│ • Native Faction Spawner      │     │ • Q/R Active Class Skills         │
│ • Depth-Tiered Loot Roller    │     │ • Combat Director Token Fairness  │
│ • Symmetric Shadowcasting FOV │     │ • Elemental Chemistry & Statuses  │
└───────────────┬───────────────┘     └───────────────┬───────────────────┘
                │                                     │
                └──────────────────┬──────────────────┘
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    LAYERED CANVAS2D RENDER PIPELINE                     │
│  1. Pre-Baked Biome Static Floor & Wall Masonry + Storytelling Props    │
│  2. Persistent Battlefield Decal Layer (Blood, Scorch, Frost, Bones)    │
│  3. Animated Biome Surfaces (Water Caustics, Toxic Bog, Lava Veins)     │
│  4. Directional Shadows + Y-Sorted Race/Class Hero, Monsters & Loot     │
│  5. Pooled Zero-GC FX (Weapon Trails, Glints, Sparks, Dust, Rings)      │
│  6. Half-Res Raycast 2.5D Lightmap + Biome Ambient Tint + Embers        │
│  7. Minimal HUD (Portrait, HP/Stam/3rd Bar, Q/R Skills, Belt, Minimap)  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Core Data Entities & State

- **Lineage & Calling State (`Race × Class`)**: `player.raceId`, `player.classId`, `player.resource` (`type: 'rage' | 'ki' | 'mana' | 'focus'`, `current`, `max`, `regen`, `onHitGain`), `player.skillCd: { q, r }`, `player.comboStep`, `player.comboTimer`.
- **Attack State**: Distinguishes `mode: 'fast' | 'heavy'` with weapon-specific frame timings, reach/arc/projectile profiles, guard-break flags, and trail styles across all 8 weapon mechanisms.
- **Difficulty Profile**: `G.difficulty` (`pilgrim | keeper | vanguard | abyssal`) scaling monster HP, monster damage, elite trait frequency, gold yield, and loot rarity weight cleanly in one shared tuning table.
- **Biome Floor Descriptor**: `dungeon.biome` (`crypt | jungle | crystal | lava | throne`), `dungeon.decor[]` (moss, vines, bone piles, skulls, fallen gear, crystals, chains, cracks), `dungeon.surfaces[]` (`water | oil | bog | lava`), and `dungeon.vaultRoom` guaranteed distant and guarded.

### Interactive Component & State Mapping

- **Title & Setup Drawer**: Clicking Race, Class, Mode, or Difficulty updates live preview descriptors, starter stats, weapon silhouette, and resource badges; clicking **Start Descent** initializes seeded RNG streams, builds the player with merged Race + Class stats, and generates Floor 1.
- **Combat Inputs**:
  - `LMB` / `Space` -> buffers fast attack, advancing 3-step combo cadence and generating Rage/Focus on hit.
  - `RMB` -> buffers heavy attack, triggering glint windup, guard-break, heavy knockback/hitstop, and unique weapon heavy effects.
  - `Q` / `R` -> validates resource & cooldown, deducts Mana/Ki/Rage/Focus, fires bespoke class skill FX & hitboxes, and triggers audio feedback.
  - `Shift` / `C` / `X` -> Dash, Dodge Roll (with perfect-dodge slow-mo & afterimages), and Sneak toggle/hold for stealth backstabs.
- **Progression & Modals**: Level-ups open 1-of-3 Awakening Powers; `P` opens clickable/keyboard Stat Allocation; `E` opens 4-degree Pathfinder d20 Checks, Mara's Stall, Chests, Shrines, Checkpoints, or Stairs; `Tab` opens Keeper's Pack showing Race, Class, Skills, Gear, and Stats.
- **Verification Plan**: Expand the automated unit test suite to assert zero adjacent/unguarded vaults across 500 seeds, strict depth-tiered loot caps, all 4 races × 5 classes × 8 weapons, fast/heavy/skill resource mechanics, and zero hard-gate violations; then playtest and visually verify across live headless Chromium captures at `1280×720`.

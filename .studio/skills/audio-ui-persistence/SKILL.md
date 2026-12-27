---
name: audio-ui-persistence
description: Hierarchical Web Audio DSP with sidechain ducking & adaptive music, Blackboard reactive narrative, LIFO UI stack, Delayed Damage Trail HUD, Accessibility & God Mode, and split CRC-32 atomic persistence.
---

# Audio DSP, Narrative, UI/UX, Accessibility & Persistence

1. **Procedural Web Audio DSP**:
   - Bus hierarchy: `Music -> MusicDuck`, `SFX`, `Ambience`, `UI` → `Master DynamicsCompressor (Limiter)`.
   - Sidechain ducking: Heavy impacts and boss roars duck `MusicDuck` by `-6 dB` with crisp `12ms` attack and `220ms` release.
   - Multi-layer pitch-varied (`±8%`) SFX synthesizer for blade swings, flesh/armor impacts, wall slams, fire/lightning/steam reactions, footsteps, dash whoosh, key chimes, and boss telegraphs.
   - Adaptive procedural subterranean drone + dynamic combat pulse layer driven by AI Director state.
2. **Three-Layer Narrative**:
   - **Blackboard + Specificity-Scored Rules**: Track `runCount`, `deathCause`, `bossEncountered`, `roomsCleared`, `chemistryTriggered`, `godModeActive`; evaluate most-specific matching rule with once-only & cooldown guards for boss taunts and delve chronicles.
   - **Environmental Vignettes**: Extinguished campfires outside the boss gate, fallen skeletons near oil traps, ancient rune braziers marking shortcut valves.
3. **UI/UX Stack & Delayed Damage Trail HUD**:
   - Strict LIFO Screen Stack (`TITLE`, `PLAYING`, `PAUSED`, `SETTINGS`, `GAME_OVER`).
   - Full-bleed viewport (`>= 85%` unobstructed), zero `backdrop-filter` over canvas, pointer pass-through on HUD wrapper.
   - Delayed Damage Trail health bar: instant front bar snap + 260ms-paused bright trailing chip bar (resetting pause on consecutive hits), smooth Green→Yellow→Red ramp, 2.5 Hz low-HP pulse + non-color warning icon below 25%.
   - Zero-shame God Mode (starting at 20% damage resistance, +4% per death up to 80%, toggleable anytime), Screen Shake slider (`0–100%`), High-Contrast Outlines, Screen Flash toggle.
4. **Crash-Proof Split Persistence**:
   - `cindercrypt_run_save` (wiped on permadeath) vs `cindercrypt_profile_save` (Blackboard memory, unlocks, best runs, settings).
   - Integer `schemaVersion`, deterministic CRC-32 checksum, `.bak` rolling backup fallback on corruption.

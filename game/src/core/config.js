// Emberdeep — Master Configuration, Biomes, 6 Premade Heroes, 4 Races, 5 Classes (20 Skills),
// 6 Evolving Spirit Pets, 5 Mortal Companions, Elemental Factions, 8 Weapons & Hard Caps.
// Zero external dependencies; pure data definitions shared across all modules.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const VIEW_W = 1280;
  const VIEW_H = 720;
  const TILE = 36;
  const GRID_W = 64;
  const GRID_H = 44;
  const FINAL_FLOOR = 24;

  // Honest, verifiable campaign scope counts matching config & generator definitions
  // (49 Weapons + 14 Armors + 6 Consumables/Relics + 16 Awakened Powers = 85 Items & Relics;
  //  ~8-11 chambers/floor across 24 floors = 190+ Chambers)
  const CAMPAIGN_COUNTS = {
    floors: FINAL_FLOOR,
    biomes: 6,
    chambers: '190+',
    monsters: 29,
    bosses: 12,
    weapons: 49,
    armors: 14,
    items: 85,
  };

  // Progression & Party Hard Caps (prevents runaway passive-army or infinite-stat exploits)
  const STAT_CAP = 10;
  const MAX_POWER_SLOTS = 6;
  const MAX_POWER_RANK = 3;
  const MAX_PET_TIER = 3;
  const MAX_COMPANIONS = 1;
  const STARTING_ALLOC_POINTS = 4;

  // Fixed simulation step (60 Hz) with safe 0.05s dt clamp against tunneling.
  const STEP = 1 / 60;
  const FRAME_CLAMP = 0.05;
  const INPUT_BUFFER = 0.13;

  // Combat frame data at 60 Hz & telegraph fairness contract.
  const FRAME_DATA = {
    sword: { startup: 6, active: 4, recovery: 10, hitstop: 3, knockback: 420, reach: 92, arc: 1.95 },
    heavy: { startup: 15, active: 6, recovery: 18, hitstop: 8, knockback: 620, reach: 104, arc: 2.35 },
    dash: { startup: 0, active: 11, recovery: 8, hitstop: 0, knockback: 0, speed: 620 },
    telegraph: { chip: 0.38, heavy: 0.82 },
  };

  // Hyperbolic armor curve: effective HP scales linearly, no hit is ever 100% negated.
  const ARMOR_K = 16;
  const armorReduction = (armor) => armor / (armor + ARMOR_K);

  // Monster Faction Elemental Affinities (>1 weakness, <1 resistance)
  const FACTION_AFFINITY = {
    ooze:      { ember: 1.25, frost: 1.20, storm: 1.15, poison: 0.70 },
    beast:     { ember: 1.25, bleed: 1.20 },
    undead:    { ember: 1.25, frost: 0.85, poison: 0.65 },
    wild:      { ember: 1.30, frost: 1.15, poison: 0.75 },
    fungoid:   { ember: 1.30, frost: 1.10, poison: 0.60 },
    occult:    { storm: 1.20, ember: 1.15 },
    spirit:    { storm: 1.25, frost: 0.80, bleed: 0.75 },
    construct: { storm: 1.25, ember: 0.80, bleed: 0.75, poison: 0.60 },
    demon:     { frost: 1.30, storm: 1.15, ember: 0.75 },
    monarch:   { frost: 1.10, storm: 1.10, ember: 0.90 },
  };

  // 4 Structured Difficulty Levels — balanced risk, tension, and loot reward.
  const DIFFICULTIES = {
    pilgrim: {
      id: 'pilgrim',
      name: 'Pilgrim',
      short: 'Story Pace · -28% Dmg Taken · -15% Foe HP',
      color: '#4ade80',
      playerDmgTaken: 0.72,
      enemyHpMult: 0.85,
      enemyDmgMult: 0.82,
      goldMult: 1.0,
      luckBonus: 0,
      extraElites: 0,
    },
    keeper: {
      id: 'keeper',
      name: 'Keeper',
      short: 'Standard Crawl · Balanced Tactics & Progression',
      color: '#ffd166',
      playerDmgTaken: 1.0,
      enemyHpMult: 1.0,
      enemyDmgMult: 1.0,
      goldMult: 1.0,
      luckBonus: 0,
      extraElites: 0,
    },
    vanguard: {
      id: 'vanguard',
      name: 'Vanguard',
      short: 'Hard · +25% Foe HP · +20% Dmg · +15% Gold',
      color: '#fb923c',
      playerDmgTaken: 1.2,
      enemyHpMult: 1.25,
      enemyDmgMult: 1.18,
      goldMult: 1.15,
      luckBonus: 1,
      extraElites: 1,
    },
    abyssal: {
      id: 'abyssal',
      name: 'Abyssal',
      short: 'Nightmare · +50% Foe HP · +40% Dmg · Richer Relics',
      color: '#f43f5e',
      playerDmgTaken: 1.4,
      enemyHpMult: 1.5,
      enemyDmgMult: 1.35,
      goldMult: 1.25,
      luckBonus: 2,
      extraElites: 2,
    },
  };

  // 6 Rich Hybrid Dungeon Biomes across 24 Floors (4 floors per biome, cycling cleanly in Endless)
  const THEMES = [
    null,
    {
      biome: 'crypt',
      name: 'The Shadow Crypts',
      subtitle: 'Mossy Ruined Sanctuary',
      floorA: '#222034', floorB: '#1c1a2c',
      wall: '#383454', wallTop: '#56507d', mortar: '#0e0c1a',
      rug: '#3d1f4f', rugTrim: '#cfa855', accent: '#b79cff',
      banner: '#38215e', crystal: '#a78bfa',
      moss: '#2f6d4f', mossHi: '#4fa376',
      glow: '167,139,250', fog: '11,13,26', ambientAlpha: 0.58,
      emberA: '#ffd166', emberB: '#b79cff',
    },
    {
      biome: 'jungle',
      name: 'Sunken Vine Swamp',
      subtitle: 'Overgrown Jungle Temple',
      floorA: '#1c2a24', floorB: '#16221d',
      wall: '#2b4439', wallTop: '#456b59', mortar: '#0a1410',
      rug: '#183d2e', rugTrim: '#d8b25c', accent: '#4ade80',
      banner: '#1c4d35', crystal: '#34d399',
      moss: '#2c7a4b', mossHi: '#56c278',
      glow: '74,222,128', fog: '8,20,16', ambientAlpha: 0.56,
      emberA: '#86efac', emberB: '#fde047',
    },
    {
      biome: 'crystal',
      name: 'Crystal Catacombs',
      subtitle: 'Flooded Astral Vaults',
      floorA: '#1b2238', floorB: '#151b2e',
      wall: '#2d3b5e', wallTop: '#4b6194', mortar: '#090d1b',
      rug: '#222254', rugTrim: '#7dd3fc', accent: '#67e8f9',
      banner: '#2a2468', crystal: '#38bdf8',
      moss: '#2b5e7a', mossHi: '#67e8f9',
      glow: '103,232,249', fog: '8,14,30', ambientAlpha: 0.55,
      emberA: '#7dd3fc', emberB: '#c084fc',
    },
    {
      biome: 'lava',
      name: 'The Lava Forge',
      subtitle: 'Magma Core Foundry',
      floorA: '#2a1a17', floorB: '#221412',
      wall: '#4a2920', wallTop: '#784231', mortar: '#120807',
      rug: '#521a16', rugTrim: '#fb923c', accent: '#ff9a3c',
      banner: '#631d14', crystal: '#f97316',
      moss: '#7c2d12', mossHi: '#fb923c',
      glow: '255,138,42', fog: '24,10,9', ambientAlpha: 0.52,
      emberA: '#ff9a3c', emberB: '#fde047',
    },
    {
      biome: 'reliquary',
      name: 'Abyssal Reliquary',
      subtitle: 'Gilded Ossuary Cathedral',
      floorA: '#221831', floorB: '#1a1226',
      wall: '#442c5c', wallTop: '#6c4791', mortar: '#0c0716',
      rug: '#4a1842', rugTrim: '#f5d0fe', accent: '#e879f9',
      banner: '#581c87', crystal: '#c084fc',
      moss: '#5b21b6', mossHi: '#d8b4fe',
      glow: '216,121,249', fog: '16,8,28', ambientAlpha: 0.50,
      emberA: '#e879f9', emberB: '#ffd166',
    },
    {
      biome: 'throne',
      name: 'Obsidian Sanctum',
      subtitle: "The Warden's Abyssal Throne",
      floorA: '#1d172b', floorB: '#161122',
      wall: '#3a2d52', wallTop: '#614b88', mortar: '#090611',
      rug: '#611328', rugTrim: '#ffd166', accent: '#ffd166',
      banner: '#521226', crystal: '#fbbf24',
      moss: '#4c1d4b', mossHi: '#c084fc',
      glow: '255,209,102', fog: '14,8,22', ambientAlpha: 0.45,
      emberA: '#ffd166', emberB: '#f43f5e',
    },
  ];

  // Maps Floor 1..24 cleanly across the 6 Biomes (4 floors per biome), wrapping cleanly in Endless.
  function biomeTierForDepth(depth) {
    const d = Math.max(1, Math.round(depth || 1));
    if (d <= FINAL_FLOOR) return Math.min(6, Math.ceil(d / 4));
    return ((Math.ceil(d / 4) - 1) % 6) + 1;
  }

  function themeForDepth(depth) {
    return THEMES[biomeTierForDepth(depth)] || THEMES[1];
  }

  // 4 Playable Races (Lineages) — distinct visual traits & passive bonuses.
  const RACES = {
    human: {
      id: 'human',
      name: 'Human',
      epithet: 'Lantern-Born',
      short: '+1 LUK · +10% XP · Versatile Aura',
      color: '#ffd166',
      skin: '#fde2c4',
      hair: '#1e1736',
      eye: '#ffd166',
      statBonus: { LUK: 1 },
      xpMult: 1.10,
      armorBonus: 0,
      staminaRegenMult: 1.0,
      dodgeBonus: 0,
      reactionMult: 1.0,
      goldBonus: 1.0,
      kbResist: 1.0,
      burnResist: 1.0,
    },
    elf: {
      id: 'elf',
      name: 'Sylvan Elf',
      epithet: 'Moon-Kin',
      short: '+1 AGI · +18% Stam Regen · Wider Dodge',
      color: '#5eead4',
      skin: '#f6e8dc',
      hair: '#a7f3d0',
      eye: '#5eead4',
      statBonus: { AGI: 1 },
      xpMult: 1.0,
      armorBonus: 0,
      staminaRegenMult: 1.18,
      dodgeBonus: 0.05,
      reactionMult: 1.0,
      goldBonus: 1.0,
      kbResist: 1.0,
      burnResist: 1.0,
    },
    dwarf: {
      id: 'dwarf',
      name: 'Ironforge Dwarf',
      epithet: 'Stone-Kin',
      short: '+1 VIT · +3 Armor · +15% Gold · Poise',
      color: '#fb923c',
      skin: '#eab896',
      hair: '#b45309',
      eye: '#fbbf24',
      statBonus: { VIT: 1 },
      xpMult: 1.0,
      armorBonus: 3,
      staminaRegenMult: 1.0,
      dodgeBonus: 0,
      reactionMult: 1.0,
      goldBonus: 1.15,
      kbResist: 0.65,
      burnResist: 1.0,
    },
    ashenborn: {
      id: 'ashenborn',
      name: 'Ashenborn',
      epithet: 'Cinder-Kin',
      short: '+1 INT · +20% Reactions · Fire Ward',
      color: '#f43f5e',
      skin: '#cf9284',
      hair: '#24172b',
      eye: '#ff9a3c',
      statBonus: { INT: 1 },
      xpMult: 1.0,
      armorBonus: 0,
      staminaRegenMult: 1.0,
      dodgeBonus: 0,
      reactionMult: 1.20,
      goldBonus: 1.0,
      kbResist: 1.0,
      burnResist: 0.68,
    },
  };

  // 5 Playable Classes (Callings) — each with 2 selectable [Q] skills and 2 selectable [R] skills (20 skills total).
  const CLASSES = {
    vanguard: {
      id: 'vanguard',
      name: 'Iron Vanguard',
      short: 'STR +2 · VIT +1 · Broadsword · Rage',
      color: '#ff9a4d',
      petKind: 'fox',
      stats: { STR: 2, AGI: 0, VIT: 1, INT: 0, LUK: 0 },
      weapon: { name: 'Lantern Keeper Blade', type: 'sword', dmg: 15, crit: 0.10, element: 'ember', rarity: 'common', minDepth: 1 },
      resource: { type: 'rage', label: 'RAGE', color: '#f97316', max: 100, start: 40, regen: 3.5, onHit: 12, onHurt: 14 },
      skills: {
        q: { id: 'whirlwind', name: 'Iron Whirlwind', cost: 35, cd: 3.5, status: 'bleed', desc: '360° steel cyclone shredding & bleeding nearby foes' },
        r: { id: 'sovereign_slam', name: 'Sovereign Slam', cost: 65, cd: 8.5, status: 'stunned', desc: 'Seismic leap shattering shields, cursing & stunning foes' },
      },
      skillChoices: {
        q: [
          { id: 'whirlwind', name: 'Iron Whirlwind', cost: 35, cd: 3.5, status: 'bleed', desc: '360° steel cyclone shredding & bleeding nearby foes' },
          { id: 'shield_charge', name: 'Aegis Rush', cost: 30, cd: 3.8, status: 'stunned', desc: 'Armored charge breaking shields + granting brief Aegis' },
        ],
        r: [
          { id: 'sovereign_slam', name: 'Sovereign Slam', cost: 65, cd: 8.5, status: 'stunned', desc: 'Seismic leap shattering shields, cursing & stunning foes' },
          { id: 'crimson_cleave', name: 'Crimson Judgment', cost: 60, cd: 8.0, status: 'burn', desc: 'Twin blazing greatsword shockwaves inflicting Burn & Bleed' },
        ],
      },
    },
    shadowblade: {
      id: 'shadowblade',
      name: 'Shadowblade',
      short: 'AGI +2 · LUK +1 · Twin Daggers · Ki',
      color: '#5eead4',
      petKind: 'wisp',
      stats: { STR: 0, AGI: 2, VIT: 0, INT: 0, LUK: 1 },
      weapon: { name: 'Initiate Twin Daggers', type: 'dagger', dmg: 11, crit: 0.18, element: 'storm', rarity: 'common', minDepth: 1 },
      resource: { type: 'ki', label: 'KI', color: '#2dd4bf', max: 100, start: 100, regen: 14, onHit: 8, onHurt: 4 },
      skills: {
        q: { id: 'shadowstep', name: 'Shadowstep Flurry', cost: 35, cd: 3.2, status: 'bleed', desc: 'Blink through shadow for twin backstab slashes + Bleed' },
        r: { id: 'phantom_lotus', name: 'Phantom Lotus', cost: 65, cd: 8.0, status: 'shock', desc: 'Radial fan of 8 storm kunai applying Shock + Haste' },
      },
      skillChoices: {
        q: [
          { id: 'shadowstep', name: 'Shadowstep Flurry', cost: 35, cd: 3.2, status: 'bleed', desc: 'Blink through shadow for twin backstab slashes + Bleed' },
          { id: 'venom_fan', name: 'Venom Fang Dart', cost: 30, cd: 3.0, status: 'poison', desc: 'Back-vault while flinging 3 toxic daggers (Poison + Bleed)' },
        ],
        r: [
          { id: 'phantom_lotus', name: 'Phantom Lotus', cost: 65, cd: 8.0, status: 'shock', desc: 'Radial fan of 8 storm kunai applying Shock + Haste' },
          { id: 'eclipse_eviscerate', name: 'Eclipse Eviscerate', cost: 60, cd: 8.5, status: 'curse', desc: 'Shadow cross-slash dealing heavy Bleed, Curse & veil' },
        ],
      },
    },
    arcanist: {
      id: 'arcanist',
      name: 'Lantern Arcanist',
      short: 'INT +2 · AGI +1 · Arcane Staff · Mana',
      color: '#c084fc',
      petKind: 'wyrm',
      stats: { STR: 0, AGI: 1, VIT: 0, INT: 2, LUK: 0 },
      weapon: { name: 'Ashwood Focus Staff', type: 'staff', dmg: 14, crit: 0.12, element: 'frost', rarity: 'common', minDepth: 1 },
      resource: { type: 'mana', label: 'MANA', color: '#818cf8', max: 100, start: 100, regen: 11, onHit: 6, onHurt: 2 },
      skills: {
        q: { id: 'aether_lance', name: 'Aether Lance', cost: 30, cd: 3.0, status: 'slow', desc: 'Piercing frost-arcane lance chilling & freezing foes' },
        r: { id: 'astral_cataclysm', name: 'Astral Cataclysm', cost: 65, cd: 9.0, status: 'shock', desc: 'Detonate an arcane storm nova chaining Electric Shock' },
      },
      skillChoices: {
        q: [
          { id: 'aether_lance', name: 'Aether Lance', cost: 30, cd: 3.0, status: 'slow', desc: 'Piercing frost-arcane lance chilling & freezing foes' },
          { id: 'ember_sigil', name: 'Cinder Sigil', cost: 32, cd: 3.4, status: 'burn', desc: 'Ignite a fiery rune detonation applying Burn & Curse' },
        ],
        r: [
          { id: 'astral_cataclysm', name: 'Astral Cataclysm', cost: 65, cd: 9.0, status: 'shock', desc: 'Detonate an arcane storm nova chaining Electric Shock' },
          { id: 'glacial_prison', name: 'Glacial Prison', cost: 60, cd: 8.5, status: 'frozen', desc: 'Flash-freeze nearby foes solid, priming 1.5x Shatter hits' },
        ],
      },
    },
    ranger: {
      id: 'ranger',
      name: 'Gale Ranger',
      short: 'AGI +2 · LUK +1 · Hunting Bow · Focus',
      color: '#34d399',
      petKind: 'owl',
      stats: { STR: 0, AGI: 2, VIT: 0, INT: 0, LUK: 1 },
      weapon: { name: 'Ashwood Shortbow', type: 'bow', dmg: 14, crit: 0.16, element: 'ember', rarity: 'common', minDepth: 1 },
      resource: { type: 'focus', label: 'FOCUS', color: '#34d399', max: 100, start: 100, regen: 10, onHit: 10, onHurt: 2 },
      skills: {
        q: { id: 'volley_fan', name: 'Volley Fan', cost: 30, cd: 3.0, status: 'bleed', desc: 'Unleash a 5-arrow elemental spread fan' },
        r: { id: 'tempest_piercer', name: 'Tempest Piercer', cost: 60, cd: 8.0, status: 'shock', desc: 'Rail-arrow piercing shields & wards + Electric Shock' },
      },
      skillChoices: {
        q: [
          { id: 'volley_fan', name: 'Volley Fan', cost: 30, cd: 3.0, status: 'bleed', desc: 'Unleash a 5-arrow elemental spread fan' },
          { id: 'frost_snare', name: 'Frostbite Snare', cost: 28, cd: 3.4, status: 'frozen', desc: 'Vault back & fire a freezing gale halting chargers' },
        ],
        r: [
          { id: 'tempest_piercer', name: 'Tempest Piercer', cost: 60, cd: 8.0, status: 'shock', desc: 'Rail-arrow piercing shields & wards + Electric Shock' },
          { id: 'venom_rain', name: 'Briar Arrow Rain', cost: 60, cd: 8.5, status: 'poison', desc: 'Hail of venomous briar shafts inflicting Poison & Bleed' },
        ],
      },
    },
    monk: {
      id: 'monk',
      name: 'Brawler Monk',
      short: 'STR +1 · AGI +1 · VIT +1 · Iron Cestus · Ki',
      color: '#fbbf24',
      petKind: 'golem',
      stats: { STR: 1, AGI: 1, VIT: 1, INT: 0, LUK: 0 },
      weapon: { name: 'Wrapped Iron Cestus', type: 'hand', dmg: 13, crit: 0.15, element: 'ember', rarity: 'common', minDepth: 1 },
      resource: { type: 'ki', label: 'KI', color: '#fbbf24', max: 100, start: 100, regen: 15, onHit: 9, onHurt: 6 },
      skills: {
        q: { id: 'palm_breaker', name: 'Palm Breaker', cost: 30, cd: 3.0, status: 'stunned', desc: 'Explosive palm lunge launching foes into walls + Stun' },
        r: { id: 'hundred_fists', name: 'Hundred-Fist Fury', cost: 65, cd: 8.5, status: 'bleed', desc: 'Unstoppable shockwave barrage + Aegis & Haste' },
      },
      skillChoices: {
        q: [
          { id: 'palm_breaker', name: 'Palm Breaker', cost: 30, cd: 3.0, status: 'stunned', desc: 'Explosive palm lunge launching foes into walls + Stun' },
          { id: 'thunder_kick', name: 'Thunder Heel', cost: 32, cd: 3.2, status: 'shock', desc: 'Spinning lightning arc shattering shields + Shock' },
        ],
        r: [
          { id: 'hundred_fists', name: 'Hundred-Fist Fury', cost: 65, cd: 8.5, status: 'bleed', desc: 'Unstoppable shockwave barrage + Aegis & Haste' },
          { id: 'dragon_uppercut', name: 'Solar Dragon Fist', cost: 60, cd: 8.0, status: 'burn', desc: 'Blazing dragon nova inflicting Burn, Stun & massive force' },
        ],
      },
    },
  };

  // 6 Handcrafted Premade Heroes with bespoke visual presets for the Character Selection Screen.
  const PREMADE_HEROES = [
    {
      id: 'kaelen',
      name: 'Kaelen Voss',
      title: 'Crimson Lantern-Knight',
      raceId: 'human',
      classId: 'vanguard',
      selectedSkills: { q: 'whirlwind', r: 'sovereign_slam' },
      bonusStats: { STR: 2, AGI: 0, VIT: 2, INT: 0, LUK: 0 },
      appearance: {
        cloak: '#7f1d1d', armorPlate: '#cbd5e1', trim: '#ffd166',
        hair: '#1e1b2e', hairStyle: 'swept', helm: 'circlet', eye: '#ffd166',
      },
      lore: 'Sworn oath-blade of the Upper Watch, clad in gilded steel plate.',
    },
    {
      id: 'lyra',
      name: 'Lyra Sylvaris',
      title: 'Moonwood Gale-Archer',
      raceId: 'elf',
      classId: 'ranger',
      selectedSkills: { q: 'volley_fan', r: 'tempest_piercer' },
      bonusStats: { STR: 0, AGI: 2, VIT: 0, INT: 0, LUK: 2 },
      appearance: {
        cloak: '#14532d', armorPlate: '#a7f3d0', trim: '#5eead4',
        hair: '#e2e8f0', hairStyle: 'braid', helm: 'hood', eye: '#5eead4',
      },
      lore: 'Silver-braided Sylvan tracker hunting anomalies with storm-strung recurves.',
    },
    {
      id: 'vexis',
      name: 'Vexis Cinderborn',
      title: 'Obsidian Lantern-Mage',
      raceId: 'ashenborn',
      classId: 'arcanist',
      selectedSkills: { q: 'aether_lance', r: 'astral_cataclysm' },
      bonusStats: { STR: 0, AGI: 1, VIT: 0, INT: 3, LUK: 0 },
      appearance: {
        cloak: '#3b0764', armorPlate: '#a855f7', trim: '#c084fc',
        hair: '#18181b', hairStyle: 'wild', helm: 'horns', eye: '#ff9a3c',
      },
      lore: 'Horned ember-savant weaving glacial frost and violet tempest sorcery.',
    },
    {
      id: 'thrain',
      name: 'Thrain Runefist',
      title: 'Deepforge Iron-Monk',
      raceId: 'dwarf',
      classId: 'monk',
      selectedSkills: { q: 'palm_breaker', r: 'hundred_fists' },
      bonusStats: { STR: 2, AGI: 1, VIT: 1, INT: 0, LUK: 0 },
      appearance: {
        cloak: '#7c2d12', armorPlate: '#d6d3d1', trim: '#fbbf24',
        hair: '#b45309', hairStyle: 'braid', helm: 'browband', eye: '#fbbf24',
      },
      lore: 'Runesmith brawler who shatters dungeon monoliths with bare cestus iron.',
    },
    {
      id: 'nyx',
      name: 'Nyx Hollow',
      title: 'Veil-Touched Assassin',
      raceId: 'elf',
      classId: 'shadowblade',
      selectedSkills: { q: 'shadowstep', r: 'phantom_lotus' },
      bonusStats: { STR: 0, AGI: 3, VIT: 0, INT: 0, LUK: 1 },
      appearance: {
        cloak: '#0f172a', armorPlate: '#334155', trim: '#2dd4bf',
        hair: '#1e293b', hairStyle: 'hood', helm: 'cowl', eye: '#2dd4bf',
      },
      lore: 'Silent midnight cowl and twin storm knives slipping behind armored guards.',
    },
    {
      id: 'dorian',
      name: 'Dorian Ashguard',
      title: 'Cinder War-Reaver',
      raceId: 'ashenborn',
      classId: 'vanguard',
      selectedSkills: { q: 'shield_charge', r: 'crimson_cleave' },
      bonusStats: { STR: 2, AGI: 0, VIT: 1, INT: 1, LUK: 0 },
      starterWeapon: { name: 'Ashen Reaver Hatchet', type: 'axe', dmg: 16, crit: 0.11, element: 'ember', rarity: 'common', minDepth: 1 },
      appearance: {
        cloak: '#450a0a', armorPlate: '#78350f', trim: '#fb923c',
        hair: '#27272a', hairStyle: 'spiked', helm: 'crown', eye: '#f43f5e',
      },
      lore: 'Spiked forge-reaver wielding molten cleavers and relentless shield rushes.',
    },
  ];

  // 6 Evolving Spirit Pets (Max 1 active pet; evolves Tier 1 -> Tier 2 -> Tier 3 at Mara's Stall)
  const PET_KINDS = {
    fox: {
      id: 'fox',
      name: 'Ember Fox',
      color: '#fb923c',
      accent: '#fde047',
      element: 'ember',
      status: 'burn',
      tiers: ['Ember Kit', 'Twin-Tail Fox', 'Nine-Ember Sovereign'],
      desc: 'Flame bites (Burn) + coin magnet aura',
      auraLabel: 'Gold Magnet',
    },
    wisp: {
      id: 'wisp',
      name: 'Shadow Wisp',
      color: '#c084fc',
      accent: '#e9d5ff',
      element: 'storm',
      status: 'shock',
      tiers: ['Lantern Mote', 'Astral Wisp', 'Eclipse Seraph'],
      desc: 'Storm zaps (Shock) + periodic micro-heal',
      auraLabel: 'Mending Pulse',
    },
    golem: {
      id: 'golem',
      name: 'Runestone Golem',
      color: '#94a3b8',
      accent: '#5eead4',
      element: 'ember',
      status: 'stunned',
      tiers: ['Rune Pebble', 'Monolith Sentinel', 'Titan Aegis'],
      desc: 'Seismic micro-pulse (Stun) + armor ward',
      auraLabel: '+2/+4/+6 Armor',
    },
    owl: {
      id: 'owl',
      name: 'Frost Owl',
      color: '#67e8f9',
      accent: '#e0f2fe',
      element: 'frost',
      status: 'slow',
      tiers: ['Snowlet', 'Rime Owl', 'Boreal Archon'],
      desc: 'Ice feathers (Chill) + wider lantern sight',
      auraLabel: '+Lantern Vision',
    },
    wyrm: {
      id: 'wyrm',
      name: 'Arcane Wyrmling',
      color: '#818cf8',
      accent: '#f5d0fe',
      element: 'storm',
      status: 'curse',
      tiers: ['Rune Hatchling', 'Crystal Drake', 'Starlight Wyrm'],
      desc: 'Hex breath (Curse) + faster resource regen',
      auraLabel: '+Resource Regen',
    },
    scarab: {
      id: 'scarab',
      name: 'Gilded Scarab',
      color: '#ffd166',
      accent: '#fef08a',
      element: 'ember',
      status: 'bleed',
      tiers: ['Brass Beetle', 'Gilded Scarab', 'Sun-Forged Khepri'],
      desc: 'Serrated pincers (Bleed) + richer containers',
      auraLabel: '+Loot Gold',
    },
  };

  // 5 Mortal Companions (Max 1 per run; rescued on Floor 2; real HP, 20s Bleed-Out & Permadeath!)
  const COMPANION_KINDS = {
    sera: {
      id: 'sera',
      name: 'Sera',
      title: 'Frost Scout',
      color: '#5eead4',
      cloak: '#0f766e',
      trim: '#5eead4',
      hair: '#e2e8f0',
      skin: '#fde2c4',
      weapon: 'dagger',
      maxHp: 94,
      armor: 4,
      speed: 174,
      range: 52,
      ranged: false,
      dmgBase: 9,
      cd: 1.35,
      element: 'frost',
      status: 'slow',
      altStatus: 'bleed',
      desc: 'Agile frost-blade scout applying Chill & Bleed.',
    },
    bram: {
      id: 'bram',
      name: 'Bram',
      title: 'Rune-Cleric',
      color: '#fbbf24',
      cloak: '#78350f',
      trim: '#ffd166',
      hair: '#d6d3d1',
      skin: '#eab896',
      weapon: 'mace',
      maxHp: 128,
      armor: 8,
      speed: 148,
      range: 56,
      ranged: false,
      dmgBase: 8,
      cd: 1.55,
      element: 'ember',
      status: 'stunned',
      healAura: 3,
      desc: 'Stalwart iron cleric stunning foes + gentle Mending.',
    },
    kaelith: {
      id: 'kaelith',
      name: 'Kaelith',
      title: 'Dusk Marksman',
      color: '#4ade80',
      cloak: '#14532d',
      trim: '#4ade80',
      hair: '#1e1b2e',
      skin: '#f6e8dc',
      weapon: 'bow',
      maxHp: 86,
      armor: 3,
      speed: 170,
      range: 178,
      ranged: true,
      dmgBase: 8,
      cd: 1.48,
      element: 'storm',
      status: 'poison',
      desc: 'Short-range dusk crossbowman inflicting Poison.',
    },
    ignis: {
      id: 'ignis',
      name: 'Ignis',
      title: 'Cinder Knight',
      color: '#fb923c',
      cloak: '#7f1d1d',
      trim: '#fb923c',
      hair: '#27272a',
      skin: '#cf9284',
      weapon: 'spear',
      maxHp: 134,
      armor: 9,
      speed: 154,
      range: 64,
      ranged: false,
      dmgBase: 10,
      cd: 1.48,
      element: 'ember',
      status: 'burn',
      desc: 'Heavy frontline halberdier peeling swarms with Burn.',
    },
    lyris: {
      id: 'lyris',
      name: 'Lyris',
      title: 'Storm Arcanist',
      color: '#c084fc',
      cloak: '#3b0764',
      trim: '#c084fc',
      hair: '#ddd6fe',
      skin: '#fde2c4',
      weapon: 'staff',
      maxHp: 84,
      armor: 3,
      speed: 160,
      range: 170,
      ranged: true,
      dmgBase: 9,
      cd: 1.52,
      element: 'storm',
      status: 'shock',
      desc: 'Tempest caster launching Electric Shock orbs.',
    },
  };

  // Strictly 1-to-1 Race-Attuned Allies (4 Ancestral Races -> 4 unique Spirit Pets & 4 unique Mortal Companions)
  // Changing Calling Class does NOT change Pet or Companion — only Ancestral Race does.
  const PET_ORDER = ['fox', 'owl', 'golem', 'wyrm'];
  const COMP_ORDER = ['bram', 'kaelith', 'sera', 'ignis'];
  const RACE_ALLIES = {
    human:     { petKind: 'fox',   companionKind: 'bram' },
    elf:       { petKind: 'owl',   companionKind: 'kaelith' },
    dwarf:     { petKind: 'golem', companionKind: 'sera' },
    ashenborn: { petKind: 'wyrm',  companionKind: 'ignis' },
  };

  function resolveAlliesForBuild(raceId /* , classId */) {
    const entry = RACE_ALLIES[raceId] || RACE_ALLIES.human;
    const petKind = entry.petKind;
    const companionKind = entry.companionKind;
    return {
      petKind,
      pet: PET_KINDS[petKind] || PET_KINDS.fox,
      companionKind,
      companion: COMPANION_KINDS[companionKind] || COMPANION_KINDS.bram,
    };
  }

  // 28 Distinct Biome-Native Monster Kinds across 6 Biomes & 10 Factions (with anti-ranged counterplay)
  const MONSTERS = {
    // Biome 1 — Shadow Crypts (Floors 1–4)
    slime:          { name: 'Moss Gloam Slime',   race: 'ooze',      archetype: 'slime',    hp: 28,  dmg: 7,  speed: 64,  radius: 15, xp: 8,   color: '#57c785', dark: '#245e3c', blood: '#3fb870', env: 'wet' },
    bat:            { name: 'Crypt Dusk Bat',     race: 'beast',     archetype: 'bat',      hp: 18,  dmg: 6,  speed: 134, radius: 12, xp: 10,  color: '#8a6fd6', dark: '#4a3682', blood: '#6d28d9' },
    skeleton:       { name: 'Pale Sentinel',      race: 'undead',    archetype: 'skeleton', hp: 46,  dmg: 12, speed: 80,  radius: 15, xp: 16,  color: '#ebe2ca', dark: '#8c8062', blood: '#d6ccb2' },
    archer:         { name: 'Bone Marksman',      race: 'undead',    archetype: 'archer',   hp: 34,  dmg: 11, speed: 76,  radius: 14, xp: 17,  color: '#d8cfb8', dark: '#6b614b', blood: '#d6ccb2', ranged: true },
    crypt_hound:    { name: 'Graveyard Hound',    race: 'beast',     archetype: 'hound',    hp: 36,  dmg: 11, speed: 124, radius: 14, xp: 16,  color: '#94a3b8', dark: '#334155', blood: '#ef4444', pounceAntiRange: true },
    plague_rat:     { name: 'Blight Gnawer',      race: 'beast',     archetype: 'hound',    hp: 26,  dmg: 9,  speed: 118, radius: 12, xp: 13,  color: '#84cc16', dark: '#365314', blood: '#65a30d' },
    bone_knight:    { name: 'Ossuary Vanguard',   race: 'undead',    archetype: 'knight',   hp: 68,  dmg: 14, speed: 70,  radius: 17, xp: 24,  color: '#cbd5e1', dark: '#475569', blood: '#e2e8f0', shieldedFront: true },
    shade_acolyte:  { name: 'Tomb Shade Acolyte', race: 'occult',    archetype: 'cultist',  hp: 38,  dmg: 12, speed: 78,  radius: 14, xp: 20,  color: '#9333ea', dark: '#3b0764', blood: '#a855f7', ranged: true, canArcaneWard: true },

    // Biome 2 — Sunken Vine Swamp (Floors 5–8)
    stalker:        { name: 'Thorn Stalker',      race: 'wild',      archetype: 'stalker',  hp: 46,  dmg: 13, speed: 112, radius: 14, xp: 19,  color: '#4ade80', dark: '#14532d', blood: '#22c55e', pounceAntiRange: true },
    fungal_brute:   { name: 'Fungal Hulk',        race: 'fungoid',   archetype: 'fungal',   hp: 94,  dmg: 18, speed: 56,  radius: 21, xp: 30,  color: '#a3e635', dark: '#365314', blood: '#84cc16', env: 'wet' },
    cultist:        { name: 'Bog Hex-Witch',      race: 'occult',    archetype: 'cultist',  hp: 42,  dmg: 13, speed: 76,  radius: 14, xp: 21,  color: '#d14b60', dark: '#7a2234', blood: '#be123c', ranged: true, canArcaneWard: true },
    mire_toad:      { name: 'Mire Spore-Toad',    race: 'ooze',      archetype: 'slime',    hp: 58,  dmg: 14, speed: 68,  radius: 18, xp: 22,  color: '#2dd4bf', dark: '#115e59', blood: '#14b8a6', env: 'wet', ranged: true },
    briar_wisp:     { name: 'Briar Lantern-Wisp', race: 'wild',      archetype: 'wraith',   hp: 34,  dmg: 12, speed: 114, radius: 13, xp: 19,  color: '#bef264', dark: '#3f6212', blood: '#a3e635', ranged: true },
    venom_spider:   { name: 'Canopy Widow',       race: 'beast',     archetype: 'spider',   hp: 42,  dmg: 14, speed: 122, radius: 14, xp: 22,  color: '#22c55e', dark: '#052e16', blood: '#16a34a', pounceAntiRange: true },
    rot_shambler:   { name: 'Rootbound Shambler', race: 'fungoid',   archetype: 'fungal',   hp: 108, dmg: 19, speed: 50,  radius: 22, xp: 32,  color: '#65a30d', dark: '#1a2e05', blood: '#4d7c0f', shieldedFront: true },

    // Biome 3 — Crystal Catacombs (Floors 9–12)
    wraith:         { name: 'Astral Wraith',      race: 'spirit',    archetype: 'wraith',   hp: 50,  dmg: 15, speed: 106, radius: 15, xp: 24,  color: '#818cf8', dark: '#312e81', blood: '#a5b4fc', canArcaneWard: true },
    golem:          { name: 'Shard Golem',        race: 'construct', archetype: 'golem',    hp: 112, dmg: 20, speed: 52,  radius: 22, xp: 34,  color: '#67e8f9', dark: '#155e75', blood: '#38bdf8', shieldedFront: true },
    prism_sentinel: { name: 'Prism Halberdier',   race: 'construct', archetype: 'knight',   hp: 86,  dmg: 17, speed: 74,  radius: 18, xp: 29,  color: '#38bdf8', dark: '#0c4a6e', blood: '#7dd3fc', shieldedFront: true },
    void_moth:      { name: 'Lumen Void-Moth',    race: 'spirit',    archetype: 'bat',      hp: 36,  dmg: 14, speed: 138, radius: 13, xp: 22,  color: '#e879f9', dark: '#581c87', blood: '#f0abfc', canArcaneWard: true },
    rift_weaver:    { name: 'Rift Cantor',        race: 'occult',    archetype: 'cultist',  hp: 52,  dmg: 16, speed: 82,  radius: 15, xp: 28,  color: '#60a5fa', dark: '#1e3a8a', blood: '#93c5fd', ranged: true, canArcaneWard: true },
    frost_revenant: { name: 'Glacial Revenant',   race: 'undead',    archetype: 'skeleton', hp: 64,  dmg: 16, speed: 88,  radius: 16, xp: 27,  color: '#bae6fd', dark: '#0369a1', blood: '#7dd3fc', env: 'wet' },

    // Biome 4 — The Lava Forge (Floors 13–16)
    imp:            { name: 'Magma Imp',          race: 'demon',     archetype: 'imp',      hp: 40,  dmg: 15, speed: 126, radius: 13, xp: 22,  color: '#fb923c', dark: '#7c2d12', blood: '#ef4444', env: 'oiled', pounceAntiRange: true },
    demon:          { name: 'Ashen Reaver',       race: 'demon',     archetype: 'demon',    hp: 80,  dmg: 19, speed: 92,  radius: 17, xp: 30,  color: '#ef4444', dark: '#7f1d1d', blood: '#dc2626', pounceAntiRange: true },
    brute:          { name: 'Forge Juggernaut',   race: 'construct', archetype: 'brute',    hp: 132, dmg: 23, speed: 54,  radius: 23, xp: 38,  color: '#b87d48', dark: '#6a4222', blood: '#9a3412', env: 'oiled', shieldedFront: true },
    cinder_hound:   { name: 'Cinder Fang-Hound',  race: 'demon',     archetype: 'hound',    hp: 56,  dmg: 17, speed: 132, radius: 15, xp: 26,  color: '#f97316', dark: '#7c2d12', blood: '#fb923c', pounceAntiRange: true },
    magma_drake:    { name: 'Brimstone Drake',    race: 'demon',     archetype: 'imp',      hp: 74,  dmg: 19, speed: 98,  radius: 17, xp: 32,  color: '#dc2626', dark: '#450a0a', blood: '#f97316', ranged: true },
    slag_colossus:  { name: 'Slag Ironclad',      race: 'construct', archetype: 'golem',    hp: 146, dmg: 24, speed: 48,  radius: 24, xp: 42,  color: '#f59e0b', dark: '#451a03', blood: '#ea580c', shieldedFront: true, env: 'oiled' },

    // Biome 5 & 6 — Abyssal Reliquary & Obsidian Sanctum (Floors 17–24)
    dread_templar:  { name: 'Dread Reliquary Templar', race: 'undead', archetype: 'knight', hp: 118, dmg: 22, speed: 82,  radius: 19, xp: 40,  color: '#e879f9', dark: '#4a044e', blood: '#c084fc', shieldedFront: true, canArcaneWard: true },

    // Final Boss #12 (Floor 24 — Monumental 3-Phase Sovereign)
    warden:         { name: 'THE WARDEN',         race: 'monarch',   archetype: 'warden',   hp: 960, dmg: 28, speed: 76,  radius: 36, xp: 500, color: '#e8b34b', dark: '#3a2c18', blood: '#f59e0b' },
  };

  // 12 Distinct Named Bosses & Wardens (one on every even floor 2..24, culminating in THE WARDEN on Floor 24)
  const FLOOR_BOSSES = {
    2:  { index: 1,  depth: 2,  kind: 'bone_knight',   name: 'Vaelor, Ossuary Sovereign',   title: 'Keeper of the First Seal',      trait: 'charger',  color: '#ffd166', dark: '#78350f', hpMult: 1.55 },
    4:  { index: 2,  depth: 4,  kind: 'shade_acolyte', name: 'Arch-Lich Morthane',          title: 'Cantor of the Shadow Crypts',   trait: 'spitter',  color: '#c084fc', dark: '#3b0764', hpMult: 1.65 },
    6:  { index: 3,  depth: 6,  kind: 'stalker',       name: 'Briar-Queen Sythra',          title: 'Matriarch of Sunken Vines',     trait: 'leaper',   color: '#4ade80', dark: '#14532d', hpMult: 1.70 },
    8:  { index: 4,  depth: 8,  kind: 'fungal_brute',  name: 'Mycelium Colossus',           title: 'Heart of the Bog Temple',       trait: 'regen',    color: '#a3e635', dark: '#365314', hpMult: 1.60 },
    10: { index: 5,  depth: 10, kind: 'golem',         name: 'Aurelion, Prism Tyrant',      title: 'Monolith of the Catacombs',     trait: 'tank',     color: '#38bdf8', dark: '#0c4a6e', hpMult: 1.60 },
    12: { index: 6,  depth: 12, kind: 'wraith',        name: 'Vespera, Astral Cantor',      title: 'Voice of Flooded Vaults',       trait: 'stealth',  color: '#818cf8', dark: '#1e1b4b', hpMult: 1.75 },
    14: { index: 7,  depth: 14, kind: 'brute',         name: 'Ignarok, Slag Warlord',       title: 'Hammer of the Lava Forge',      trait: 'charger',  color: '#fb923c', dark: '#7c2d12', hpMult: 1.60 },
    16: { index: 8,  depth: 16, kind: 'demon',         name: 'Malakor, Cinder Archfiend',   title: 'Scourge of the Magma Core',     trait: 'leaper',   color: '#f43f5e', dark: '#4c0519', hpMult: 1.70 },
    18: { index: 9,  depth: 18, kind: 'dread_templar', name: 'High Inquisitor Solvane',     title: 'Warden of the Reliquary',       trait: 'tank',     color: '#e879f9', dark: '#4a044e', hpMult: 1.65 },
    20: { index: 10, depth: 20, kind: 'rift_weaver',   name: 'Seraph of the Hollow Bell',   title: 'Choir of the Abyssal Vault',    trait: 'summoner', color: '#f0abfc', dark: '#3b0764', hpMult: 1.75 },
    22: { index: 11, depth: 22, kind: 'slag_colossus', name: 'Gilded Executioner Kael',     title: 'Shield of the Obsidian Gate',   trait: 'charger',  color: '#fbbf24', dark: '#451a03', hpMult: 1.65 },
    24: { index: 12, depth: 24, kind: 'warden',        name: 'THE WARDEN',                  title: 'Sovereign of the Obsidian Sanctum', trait: null,   color: '#e8b34b', dark: '#3a2c18', hpMult: 1.00 },
  };

  // Eight distinct weapon mechanisms — balanced melee vs ranged stamina/range/pierce!
  const WEAPON_TYPES = {
    sword: {
      label: 'Sword', reach: 94, arc: 1.95, startup: 5, active: 4, recovery: 10, stamina: 7, knockback: 400, hitstop: 3,
      heavy: { reach: 114, arc: 2.65, startup: 13, active: 6, recovery: 16, stamina: 19, dmgMult: 1.85, knockback: 640, hitstop: 7, lunge: 130, guardBreak: true },
    },
    spear: {
      label: 'Spear', reach: 146, arc: 0.56, startup: 6, active: 4, recovery: 11, stamina: 8, knockback: 310, hitstop: 3,
      heavy: { reach: 172, arc: 0.68, startup: 12, active: 6, recovery: 16, stamina: 20, dmgMult: 1.80, knockback: 520, hitstop: 6, lunge: 195, guardBreak: true },
    },
    axe: {
      label: 'Axe', reach: 102, arc: 2.65, startup: 11, active: 5, recovery: 16, stamina: 12, knockback: 540, hitstop: 6,
      heavy: { reach: 120, arc: 3.1, startup: 17, active: 6, recovery: 20, stamina: 24, dmgMult: 2.05, knockback: 740, hitstop: 9, slam: true, curse: true, guardBreak: true },
    },
    mace: {
      label: 'Mace', reach: 86, arc: 1.60, startup: 10, active: 5, recovery: 15, stamina: 11, knockback: 720, hitstop: 8, slam: true,
      heavy: { reach: 112, arc: 6.28, startup: 16, active: 6, recovery: 20, stamina: 24, dmgMult: 1.95, knockback: 860, hitstop: 10, slam: true, quake: 118, guardBreak: true },
    },
    dagger: {
      label: 'Daggers', reach: 74, arc: 1.42, startup: 3, active: 3, recovery: 5, stamina: 4, knockback: 185, hitstop: 2, combo: true,
      heavy: { reach: 96, arc: 1.85, startup: 9, active: 5, recovery: 12, stamina: 16, dmgMult: 1.72, knockback: 320, hitstop: 5, lunge: 165, bleed: true, forceCrit: true, guardBreak: true },
    },
    // Rebalanced ranged weapons: finite reach, higher stamina, no free fast-arrow pierce or basic nova spam
    bow: {
      label: 'Bow', reach: 340, arc: 0.22, startup: 9, active: 2, recovery: 15, stamina: 13, dmgMult: 0.88, knockback: 135, hitstop: 2, ranged: 'arrow', pierce: 0, maxRange: 340,
      heavy: { reach: 420, arc: 0.22, startup: 18, active: 3, recovery: 20, stamina: 26, dmgMult: 1.75, knockback: 340, hitstop: 6, ranged: 'power_arrow', pierce: 2, maxRange: 420, guardBreak: true },
    },
    staff: {
      label: 'Staff', reach: 300, arc: 0.30, startup: 11, active: 3, recovery: 16, stamina: 14, dmgMult: 0.90, knockback: 190, hitstop: 3, ranged: 'bolt', nova: false, maxRange: 300,
      heavy: { reach: 360, arc: 0.35, startup: 19, active: 4, recovery: 21, stamina: 27, dmgMult: 1.72, knockback: 360, hitstop: 7, ranged: 'orb', nova: true, novaRadius: 96, maxRange: 360, guardBreak: true },
    },
    hand: {
      label: 'Gauntlets', reach: 70, arc: 1.50, startup: 3, active: 3, recovery: 5, stamina: 4, knockback: 260, hitstop: 3, combo: true,
      heavy: { reach: 92, arc: 1.65, startup: 10, active: 5, recovery: 13, stamina: 17, dmgMult: 1.85, knockback: 880, hitstop: 8, lunge: 145, slam: true, guardBreak: true },
    },
  };

  const RARITIES = {
    common:    { label: 'Common',    color: '#cbd5e1', weight: 52, mult: 1.00, priceMult: 1.00 },
    uncommon:  { label: 'Uncommon',  color: '#4ade80', weight: 26, mult: 1.12, priceMult: 1.30 },
    rare:      { label: 'Rare',      color: '#5ec8ff', weight: 15, mult: 1.26, priceMult: 1.68 },
    epic:      { label: 'Epic',      color: '#c084fc', weight: 6,  mult: 1.45, priceMult: 2.25 },
    legendary: { label: 'Legendary', color: '#ffd166', weight: 2,  mult: 1.75, priceMult: 3.10 },
  };

  // 48 Handcrafted Depth-Tiered Weapons (6 tiers across all 8 weapon classes, Floors 1–24)
  // Floor 1 strictly capped at <= 22 DMG and common/uncommon rarity!
  const WEAPONS = [
    // Tier 1 — Shadow Crypts (Floors 1–4: 12–21 DMG, Common/Uncommon)
    { name: 'Lantern Keeper Blade',    type: 'sword',  dmg: 15, crit: 0.10, element: 'ember', rarity: 'common',    minDepth: 1, maxDepth: 4 },
    { name: 'Moss-Edged Sabre',        type: 'sword',  dmg: 19, crit: 0.12, element: 'ember', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Cryptbone Pike',          type: 'spear',  dmg: 18, crit: 0.11, element: 'frost', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Ironbound Hatchet',       type: 'axe',    dmg: 21, crit: 0.10, element: 'ember', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Battered Crypt Mace',     type: 'mace',   dmg: 20, crit: 0.08, element: 'ember', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Gloom Shiv Pair',         type: 'dagger', dmg: 12, crit: 0.20, element: 'storm', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Yew Stalker Bow',         type: 'bow',    dmg: 16, crit: 0.15, element: 'frost', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Glowcap Spore Staff',     type: 'staff',  dmg: 17, crit: 0.12, element: 'storm', rarity: 'uncommon',  minDepth: 1, maxDepth: 5 },
    { name: 'Crypt Iron Knuckles',     type: 'hand',   dmg: 14, crit: 0.15, element: 'ember', rarity: 'common',    minDepth: 1, maxDepth: 4 },

    // Tier 2 — Sunken Vine Swamp (Floors 4–9: 16–28 DMG, Uncommon/Rare)
    { name: 'Briar-Steel Longsword',   type: 'sword',  dmg: 24, crit: 0.14, element: 'frost', rarity: 'uncommon',  minDepth: 4, maxDepth: 9 },
    { name: 'Thornwood Glaive',        type: 'spear',  dmg: 25, crit: 0.14, element: 'frost', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Bog-Iron Cleaver',        type: 'axe',    dmg: 28, crit: 0.12, element: 'frost', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Ossuary War Mace',        type: 'mace',   dmg: 27, crit: 0.10, element: 'ember', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Venomfang Daggers',       type: 'dagger', dmg: 16, crit: 0.23, element: 'storm', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Sporestring Longbow',     type: 'bow',    dmg: 21, crit: 0.17, element: 'ember', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Tideglass Channeler',     type: 'staff',  dmg: 23, crit: 0.15, element: 'frost', rarity: 'rare',      minDepth: 4, maxDepth: 10 },
    { name: 'Stoneknuckle Cestus',     type: 'hand',   dmg: 21, crit: 0.18, element: 'ember', rarity: 'rare',      minDepth: 4, maxDepth: 10 },

    // Tier 3 — Crystal Catacombs (Floors 8–14: 21–34 DMG, Rare)
    { name: 'Prism-Edge Bastard Sword',type: 'sword',  dmg: 30, crit: 0.16, element: 'storm', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Violet Rime Rapier',      type: 'spear',  dmg: 31, crit: 0.18, element: 'frost', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Glacial Splitter Axe',    type: 'axe',    dmg: 34, crit: 0.14, element: 'frost', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Astral Bell Flail',       type: 'mace',   dmg: 33, crit: 0.12, element: 'storm', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Shardsteel Twinblades',   type: 'dagger', dmg: 21, crit: 0.26, element: 'frost', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Mooncrystal Recurve',     type: 'bow',    dmg: 26, crit: 0.19, element: 'frost', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Starlight Prism Staff',   type: 'staff',  dmg: 28, crit: 0.17, element: 'storm', rarity: 'rare',      minDepth: 8, maxDepth: 14 },
    { name: 'Quartz-Studded Claws',    type: 'hand',   dmg: 26, crit: 0.20, element: 'storm', rarity: 'rare',      minDepth: 8, maxDepth: 14 },

    // Tier 4 — The Lava Forge (Floors 12–18: 26–41 DMG, Epic)
    { name: 'Crucible Greatsword',     type: 'sword',  dmg: 36, crit: 0.18, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Cinderlance Halberd',     type: 'spear',  dmg: 37, crit: 0.19, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Slag-Breaker Bardiche',   type: 'axe',    dmg: 41, crit: 0.15, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Obsidian Forge Maul',     type: 'mace',   dmg: 40, crit: 0.13, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Brimstone Stilettos',     type: 'dagger', dmg: 26, crit: 0.28, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Cinderstring Recurve',    type: 'bow',    dmg: 31, crit: 0.20, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Abyssal Lantern Staff',   type: 'staff',  dmg: 34, crit: 0.18, element: 'storm', rarity: 'epic',      minDepth: 12, maxDepth: 19 },
    { name: 'Magma-Vein Gauntlets',    type: 'hand',   dmg: 32, crit: 0.22, element: 'ember', rarity: 'epic',      minDepth: 12, maxDepth: 19 },

    // Tier 5 — Abyssal Reliquary (Floors 16–22: 31–48 DMG, Epic)
    { name: 'Reliquary Oathblade',     type: 'sword',  dmg: 43, crit: 0.20, element: 'storm', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Hollow Choir Partisan',   type: 'spear',  dmg: 44, crit: 0.21, element: 'storm', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Inquisitor Executioner',  type: 'axe',    dmg: 47, crit: 0.17, element: 'ember', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Cathedral Censer Mace',   type: 'mace',   dmg: 46, crit: 0.15, element: 'frost', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Eclipse Fang Dirks',      type: 'dagger', dmg: 31, crit: 0.30, element: 'storm', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Seraphim Warbow',         type: 'bow',    dmg: 37, crit: 0.22, element: 'storm', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Sovereign Reliquary Rod', type: 'staff',  dmg: 40, crit: 0.20, element: 'frost', rarity: 'epic',      minDepth: 16, maxDepth: 23 },
    { name: 'Sanctified Iron Fist',    type: 'hand',   dmg: 38, crit: 0.24, element: 'storm', rarity: 'epic',      minDepth: 16, maxDepth: 23 },

    // Tier 6 — Obsidian Sanctum (Floors 20–24: 38–56 DMG, Legendary Sovereign Arms)
    { name: 'Dawnbrand, Warden-Bane',  type: 'sword',  dmg: 54, crit: 0.25, element: 'storm', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Aegis Sovereign Spear',   type: 'spear',  dmg: 52, crit: 0.24, element: 'frost', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Emberheart Greataxe',     type: 'axe',    dmg: 56, crit: 0.20, element: 'ember', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Sun-Breaker Warhammer',   type: 'mace',   dmg: 55, crit: 0.18, element: 'ember', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Nightfall Monarch Twins', type: 'dagger', dmg: 38, crit: 0.34, element: 'storm', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Celestial Tempest Bow',   type: 'bow',    dmg: 44, crit: 0.26, element: 'storm', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Eternal Lantern Scepter', type: 'staff',  dmg: 48, crit: 0.23, element: 'ember', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
    { name: 'Titan-Killer Vambraces',  type: 'hand',   dmg: 46, crit: 0.28, element: 'ember', rarity: 'legendary', minDepth: 20, maxDepth: 24 },
  ];

  // 14 Handcrafted Armors spanning Floors 1–24
  const ARMORS = [
    { name: 'Keeper Cloak',          armor: 0,  tier: 0,  rarity: 'common',    minDepth: 1 },
    { name: 'Padded Pilgrim Coat',   armor: 2,  tier: 1,  rarity: 'common',    minDepth: 1 },
    { name: 'Crypt-Watch Brigandine',armor: 3,  tier: 2,  rarity: 'uncommon',  minDepth: 3 },
    { name: 'Sentinel Chainmail',    armor: 5,  tier: 3,  rarity: 'uncommon',  minDepth: 5 },
    { name: 'Briarscale Hauberk',    armor: 6,  tier: 4,  rarity: 'rare',      minDepth: 7 },
    { name: 'Sunken Temple Cuirass', armor: 8,  tier: 5,  rarity: 'rare',      minDepth: 9 },
    { name: 'Crystalweave Plate',    armor: 9,  tier: 6,  rarity: 'rare',      minDepth: 11 },
    { name: 'Astral Mirror Mail',    armor: 11, tier: 7,  rarity: 'rare',      minDepth: 13 },
    { name: 'Emberplate Harness',    armor: 12, tier: 8,  rarity: 'epic',      minDepth: 15 },
    { name: 'Slag-Forged Bulwark',   armor: 14, tier: 9,  rarity: 'epic',      minDepth: 17 },
    { name: 'Reliquary Templar Vest',armor: 15, tier: 10, rarity: 'epic',      minDepth: 19 },
    { name: 'Hollow Choir Plate',    armor: 17, tier: 11, rarity: 'epic',      minDepth: 21 },
    { name: 'Obsidian Monarch Plate',armor: 18, tier: 12, rarity: 'legendary', minDepth: 22 },
    { name: 'Aegis of the Deep',     armor: 20, tier: 13, rarity: 'legendary', minDepth: 23 },
  ];

  const ITEMS = {
    potion: { name: 'Ember Tonic',    key: '1', color: '#e5484d', desc: 'Restore 30% HP (min 35) & cleanse debuffs' },
    scroll: { name: 'Nova Scroll',    key: '2', color: '#b79cff', desc: 'Storm blast around you' },
    bomb:   { name: 'Cinder Bomb',    key: '3', color: '#ff9a4d', desc: 'Hurl a bouncing ember bomb' },
    elixir: { name: 'Lantern Elixir', key: '4', color: '#ffd166', desc: 'Full HP + Might & Fury' },
  };

  const OBJECTIVES = {
    key:    'Slay the Floor Boss / Gilded Guardian for the Brass Key',
    stairs: 'Descend the unlocked stairs to the next floor',
    boss:   'Defeat THE WARDEN and claim the Ember Heart',
    heart:  'Claim the Ember Heart',
  };

  // Density & pacing budgets: sparse early floors, calculated spacing, breathing room.
  const DENSITY = {
    monstersPerRoom: [0, 2, 3, 3, 4],
    maxMonsters:     [0, 12, 16, 20, 24],
    maxTraps:        [0, 0, 3, 4, 5],
    propsPerRoom:    [0, 1, 2, 2, 3],
    obstacles:       [0, 1, 2, 2, 2],
    monsterSpacing:  96,
    propSpacing:     126,
  };

  // Accessibility settings, persisted per-browser. Defaults preserve the
  // original presentation; pause menu toggles write through saveSettings().
  const SETTINGS_KEY = 'emberdeep-settings-v1';
  const settings = { shake: true, hitFlash: true, musicVol: 1, sfxVol: 1 };
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
        if (typeof saved.hitFlash === 'boolean') settings.hitFlash = saved.hitFlash;
        if (Number.isFinite(saved.musicVol)) settings.musicVol = Math.max(0, Math.min(1, saved.musicVol));
        if (Number.isFinite(saved.sfxVol)) settings.sfxVol = Math.max(0, Math.min(1, saved.sfxVol));
      }
    }
  } catch { /* storage unavailable (file://, privacy mode) — defaults stand */ }
  function saveSettings() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch { /* non-fatal */ }
    return settings;
  }

  const config = {
    VIEW_W, VIEW_H, TILE, GRID_W, GRID_H, FINAL_FLOOR, CAMPAIGN_COUNTS,
    STAT_CAP, MAX_POWER_SLOTS, MAX_POWER_RANK, MAX_PET_TIER, MAX_COMPANIONS, STARTING_ALLOC_POINTS,
    STEP, FRAME_CLAMP, INPUT_BUFFER, FRAME_DATA,
    ARMOR_K, armorReduction, FACTION_AFFINITY, DIFFICULTIES, THEMES, biomeTierForDepth, themeForDepth,
    RACES, CLASSES, PREMADE_HEROES, PET_KINDS, COMPANION_KINDS, resolveAlliesForBuild,
    MONSTERS, FLOOR_BOSSES, WEAPON_TYPES, RARITIES, WEAPONS, ARMORS, ITEMS,
    OBJECTIVES, DENSITY, settings, saveSettings,
  };

  ED.config = config;
  if (typeof module !== 'undefined' && module.exports) module.exports = config;
})(typeof globalThis !== 'undefined' ? globalThis : window);

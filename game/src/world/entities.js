// Emberdeep — Floor Population, Guarded Vaults, Depth-Tiered Loot, Mortal Companions,
// Biome Factions, Anti-Ranged Traits & Dynamic Randomized Merchant Stock
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config || (typeof require === 'function' ? require('../core/config.js') : null);
  const dng = ED.dungeon || (typeof require === 'function' ? require('./dungeon.js') : null);
  const {
    TILE, MONSTERS, FLOOR_BOSSES, DENSITY, WEAPONS, ARMORS, RARITIES, DIFFICULTIES,
    FINAL_FLOOR, PET_KINDS, COMPANION_KINDS, MAX_PET_TIER, biomeTierForDepth,
  } = cfg;
  const getBiomeTier = (d) => (biomeTierForDepth ? biomeTierForDepth(d) : Math.min(6, Math.max(1, Math.ceil((d || 1) / 4))));
  const { roomCenter, tileToWorld, randomFloorTile, findSafeFloorPos } = dng;

  let nextEntityId = 1;

  // 10 distinct monster traits introduced progressively by depth.
  const TRAIT_POOLS = [
    [],
    ['regen', 'charger'],
    ['regen', 'charger', 'spitter', 'leaper', 'tank'],
    ['splitter', 'spitter', 'leaper', 'stealth', 'charger', 'tank', 'sniper'],
    ['regen', 'splitter', 'spitter', 'leaper', 'stealth', 'charger', 'tank', 'sniper', 'summoner', 'healer'],
  ];

  function diffProfile(diffId) {
    return (DIFFICULTIES && DIFFICULTIES[diffId]) || (DIFFICULTIES && DIFFICULTIES.keeper) || {
      enemyHpMult: 1, enemyDmgMult: 1, goldMult: 1, luckBonus: 0, extraElites: 0,
    };
  }

  function createMonster(kind, x, y, depth, opts = {}) {
    const base = MONSTERS[kind] || MONSTERS.slime;
    const diff = diffProfile(opts.difficulty);
    // Smooth 24-floor scaling curve (~2.95x HP & ~2.26x DMG at Floor 24, zero runaway bloat)
    const scale = 1 + Math.max(0, depth - 1) * 0.085;
    const dmgScale = 1 + Math.max(0, depth - 1) * 0.055;
    const eliteMult = opts.boss ? 2.15 : (opts.elite ? 1.75 : 1);
    const maxHp = Math.round(base.hp * scale * eliteMult * (opts.hpMult || 1) * diff.enemyHpMult);
    const dmg = Math.round(base.dmg * dmgScale * (opts.boss ? 1.32 : opts.elite ? 1.22 : 1) * diff.enemyDmgMult);
    const radScale = opts.boss ? 1.38 : opts.elite ? 1.22 : 1;
    return {
      id: nextEntityId++,
      kind,
      archetype: base.archetype || kind,
      race: base.race || 'crypt',
      name: opts.name || base.name,
      boss: !!opts.boss,
      bossIndex: opts.bossIndex || 0,
      bossTitle: opts.bossTitle || '',
      x, y,
      vx: 0, vy: 0,
      radius: Math.round(base.radius * radScale),
      hp: maxHp,
      maxHp,
      dmg,
      speed: base.speed * (opts.speedMult || 1),
      xp: Math.round(base.xp * (opts.boss ? 4.2 : opts.elite ? 2.3 : 1)),
      color: opts.color || base.color,
      dark: opts.dark || base.dark,
      blood: base.blood || base.dark || base.color,
      rangedBase: !!base.ranged,
      shieldedFront: !!base.shieldedFront,
      pounceAntiRange: !!base.pounceAntiRange,
      canArcaneWard: !!base.canArcaneWard,
      wardTimer: 0,
      wardCd: 2.0,
      pounceCd: 0,
      elite: !!(opts.elite || opts.boss),
      keyBearer: !!opts.keyBearer,
      vaultGuard: !!opts.vaultGuard,
      trait: opts.trait || null,
      envState: base.env || null,
      envTimer: base.env ? 999 : 0,
      statuses: {},
      facing: 0,
      ai: 'idle',
      aiTimer: 0.4 + Math.random() * 0.5,
      windup: 0,
      windupMax: 0,
      windupKind: null,
      telegraphAngle: 0,
      telegraphTarget: null,
      cooldown: 0.6,
      hitFlash: 0,
      alert: false,
      phase: 1,
      aegisActive: false,
      emberPillars: [],
      eclipseBeams: [],
      blinkCd: 3.5,
      enragedTriggered: false,
      summonCooldown: 5,
      healCooldown: 4.5,
      stealthAlpha: opts.trait === 'stealth' ? 0.32 : 1,
      slotX: x,
      slotY: y,
    };
  }

  // Build one of the 5 Mortal Companions with full HP, armor, bleed-out timer & permadeath support
  function buildCompanion(kind, x, y, depth = 2) {
    const def = (COMPANION_KINDS && COMPANION_KINDS[kind]) || (COMPANION_KINDS && COMPANION_KINDS.sera) || {
      id: 'sera', name: 'Sera', title: 'Frost Scout', color: '#5eead4', cloak: '#0f766e',
      trim: '#5eead4', hair: '#e2e8f0', skin: '#fde2c4', weapon: 'dagger',
      maxHp: 94, armor: 4, speed: 174, range: 52, ranged: false, dmgBase: 9, cd: 1.35,
      element: 'frost', status: 'slow', altStatus: 'bleed',
    };
    const scaleHp = Math.round(def.maxHp + Math.max(0, depth - 2) * 16);
    return {
      kind: def.id,
      name: def.name,
      title: def.title,
      active: true,
      alive: true,
      x, y,
      vx: 0, vy: 0,
      radius: 13,
      hp: scaleHp,
      maxHp: scaleHp,
      armor: def.armor || 4,
      speed: def.speed || 165,
      range: def.range || 52,
      ranged: !!def.ranged,
      dmgBase: def.dmgBase || 9,
      cd: def.cd || 1.4,
      element: def.element || 'frost',
      status: def.status || 'slow',
      altStatus: def.altStatus || null,
      healAura: def.healAura || 0,
      color: def.color,
      cloak: def.cloak,
      trim: def.trim,
      hair: def.hair,
      skin: def.skin,
      weapon: def.weapon,
      downed: false,
      bleedTimer: 0,
      maxBleedTimer: 20,
      cooldown: 0,
      healCd: 4.0,
      hitFlash: 0,
      invuln: 0,
      facing: 0,
      statuses: {},
      keepsakePos: null,
    };
  }

  // 6-Biome Native Monster Rosters spanning all 27 non-warden monster kinds!
  function pickMonsterKind(rng, depth) {
    const tier = getBiomeTier(depth);
    if (tier === 1) {
      if (depth <= 1) return rng.pick(['slime', 'slime', 'bat', 'skeleton', 'archer', 'plague_rat']);
      return rng.pick(['slime', 'bat', 'skeleton', 'archer', 'crypt_hound', 'plague_rat', 'bone_knight', 'shade_acolyte']);
    }
    if (tier === 2) {
      return rng.pick(['stalker', 'fungal_brute', 'cultist', 'mire_toad', 'briar_wisp', 'venom_spider', 'rot_shambler']);
    }
    if (tier === 3) {
      return rng.pick(['wraith', 'golem', 'prism_sentinel', 'void_moth', 'rift_weaver', 'frost_revenant', 'archer']);
    }
    if (tier === 4) {
      return rng.pick(['imp', 'demon', 'brute', 'cinder_hound', 'magma_drake', 'slag_colossus', 'cultist']);
    }
    if (tier === 5) {
      return rng.pick(['dread_templar', 'dread_templar', 'rift_weaver', 'shade_acolyte', 'wraith', 'bone_knight', 'frost_revenant']);
    }
    return rng.pick(['dread_templar', 'demon', 'slag_colossus', 'magma_drake', 'prism_sentinel', 'rift_weaver', 'cinder_hound']);
  }

  const CLASS_WEAPON_AFFINITY = {
    vanguard:    { primary: 'sword',  types: ['sword', 'axe', 'mace', 'spear'] },
    shadowblade: { primary: 'dagger', types: ['dagger', 'sword'] },
    arcanist:    { primary: 'staff',  types: ['staff'] },
    ranger:      { primary: 'bow',    types: ['bow', 'spear'] },
    monk:        { primary: 'hand',   types: ['hand', 'spear'] },
  };

  const RACE_WEAPON_AFFINITY = {
    human:     { types: ['sword', 'spear'],            elements: [] },
    elf:       { types: ['bow', 'staff', 'dagger'],    elements: ['frost', 'storm'] },
    dwarf:     { types: ['axe', 'mace', 'hand'],       elements: ['ember'] },
    ashenborn: { types: ['sword', 'staff', 'axe'],     elements: ['ember'] },
  };

  function pickWeightedWeapon(rng, pool, player) {
    if (!player || (!player.classId && !player.raceId)) return { ...rng.pick(pool) };
    const clsAff = CLASS_WEAPON_AFFINITY[player.classId] || null;
    const raceAff = RACE_WEAPON_AFFINITY[player.raceId] || null;
    const activeType = player.weapon && player.weapon.type;
    let totalW = 0;
    const weights = pool.map((w) => {
      let wt = 1.0;
      if (clsAff) {
        if (w.type === clsAff.primary) wt += 4.5;
        else if (clsAff.types.includes(w.type)) wt += 2.2;
      }
      if (activeType && w.type === activeType) wt += 1.4;
      if (raceAff) {
        if (raceAff.types.includes(w.type)) wt += 1.6;
        if (w.element && raceAff.elements.includes(w.element)) wt += 0.9;
      }
      totalW += wt;
      return wt;
    });
    let roll = rng.next() * totalW;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return { ...pool[i] };
    }
    return { ...pool[pool.length - 1] };
  }

  // Strict depth-tiered loot roller across all 49 weapons (Floors 1–24; Floor 1 strictly <= 22 DMG & common/uncommon!)
  // Strongly biases toward the hero's Class, Race & current weapon style (~65-72% affinity) while keeping variety alive.
  function rollLootWeapon(rng, depth, luck = 0, player = null) {
    const clampedDepth = Math.max(1, Math.min(FINAL_FLOOR, Math.round(depth || 1)));
    const nonStarter = WEAPONS.slice(1);
    const eligible = nonStarter.filter((w) => {
      const minD = w.minDepth || 1;
      const maxD = w.maxDepth || FINAL_FLOOR;
      return clampedDepth >= minD && clampedDepth <= maxD;
    });
    const pool = eligible.length ? eligible : nonStarter.filter((w) => (w.minDepth || 1) <= clampedDepth);
    const finalPool = pool.length ? pool : nonStarter;
    if (luck > 0 && rng.chance(Math.min(0.45, luck * 0.08))) {
      const sorted = finalPool.slice().sort((a, b) => a.dmg - b.dmg);
      const topHalf = sorted.slice(Math.floor(sorted.length / 2));
      return pickWeightedWeapon(rng, topHalf, player);
    }
    return pickWeightedWeapon(rng, finalPool, player);
  }

  function rollLootArmor(rng, depth) {
    const d = Math.max(1, Math.min(FINAL_FLOOR, Math.round(depth || 1)));
    const eligible = ARMORS.filter((a, idx) => idx > 0 && (a.minDepth || 1) <= d);
    if (!eligible.length) return { ...ARMORS[1] };
    // Return top or near-top tier appropriate for this floor depth
    const pickIdx = Math.max(0, eligible.length - 1 - (eligible.length > 2 && rng && rng.chance(0.35) ? 1 : 0));
    return { ...eligible[pickIdx] };
  }

  function spacingOk(list, x, y, minDist) {
    for (let i = 0; i < list.length; i++) {
      if (Math.hypot(list[i].x - x, list[i].y - y) < minDist) return false;
    }
    return true;
  }

  // Balanced 4-Stage Warden Trial Gauntlet
  function buildWardenTrialWave(rng, dungeon, waveNum, playerPos = null, difficulty = 'keeper') {
    const room = dungeon.rooms[0];
    const center = tileToWorld(roomCenter(room));
    const safeOrigin = playerPos || tileToWorld(dungeon.start);
    const SAFE_PX = TILE * 5.5;
    const anchors = [
      [0, -220], [220, -140], [-220, -140], [220, 120],
      [-220, 120], [290, 0], [-290, 0], [0, -120],
    ];
    const pickPos = (idx, radius) => {
      for (let tries = 0; tries < anchors.length; tries++) {
        const [ox, oy] = anchors[(idx + tries) % anchors.length];
        const pos = findSafeFloorPos(dungeon, center.x + ox, center.y + oy, radius, room);
        if (Math.hypot(pos.x - safeOrigin.x, pos.y - safeOrigin.y) >= SAFE_PX) return pos;
      }
      return findSafeFloorPos(dungeon, center.x, center.y - 200, radius, room);
    };

    const spawned = [];
    if (waveNum === 1) {
      const roster = [
        { kind: 'slime', trait: null, xp: 20 },
        { kind: 'slime', trait: null, xp: 20 },
        { kind: 'skeleton', trait: null, xp: 24 },
        { kind: 'archer', trait: null, xp: 24 },
      ];
      roster.forEach((r, i) => {
        const pos = pickPos(i, 16);
        const m = createMonster(r.kind, pos.x, pos.y, 1, { trait: r.trait, hpMult: 0.92, difficulty });
        m.xp = r.xp;
        m.alert = true;
        spawned.push(m);
      });
    } else if (waveNum === 2) {
      const roster = [
        { kind: 'stalker', trait: 'leaper', xp: 28 },
        { kind: 'cultist', trait: 'spitter', xp: 30 },
        { kind: 'wraith', trait: 'stealth', xp: 26 },
        { kind: 'fungal_brute', trait: 'tank', xp: 34 },
        { kind: 'slime', trait: 'regen', xp: 24 },
      ];
      roster.forEach((r, i) => {
        const pos = pickPos(i, 18);
        const m = createMonster(r.kind, pos.x, pos.y, 2, { trait: r.trait, difficulty });
        m.xp = r.xp;
        m.alert = true;
        spawned.push(m);
      });
    } else if (waveNum === 3) {
      const roster = [
        { kind: 'demon', trait: 'charger', elite: true, xp: 48, name: 'Ashen Champion' },
        { kind: 'golem', trait: 'tank', elite: true, xp: 52, name: 'Crystal Bastion' },
        { kind: 'cultist', trait: 'sniper', elite: false, xp: 34 },
        { kind: 'wraith', trait: 'healer', elite: false, xp: 34 },
      ];
      roster.forEach((r, i) => {
        const pos = pickPos(i, r.elite ? 22 : 16);
        const m = createMonster(r.kind, pos.x, pos.y, 3, {
          trait: r.trait, elite: r.elite, name: r.name, hpMult: r.elite ? 0.9 : 1, difficulty,
        });
        m.xp = r.xp;
        m.alert = true;
        spawned.push(m);
      });
    } else {
      // THE WARDEN descends directly before the Northern Iron Throne Dais!
      const throneTarget = dungeon.arenaSpec && dungeon.arenaSpec.throneDais
        ? { x: dungeon.arenaSpec.throneDais.cx, y: dungeon.arenaSpec.throneDais.y + dungeon.arenaSpec.throneDais.h + 44 }
        : { x: center.x, y: center.y - 180 };
      const bossPos = findSafeFloorPos(dungeon, throneTarget.x, throneTarget.y, 38, room);
      const warden = createMonster('warden', bossPos.x, bossPos.y, FINAL_FLOOR, {
        name: 'THE WARDEN',
        boss: true,
        bossIndex: 12,
        bossTitle: 'Sovereign of the Obsidian Sanctum',
        elite: true,
        hpMult: 0.42,
        difficulty,
      });
      warden.phase = 1;
      warden.alert = true;
      spawned.push(warden);
    }
    return spawned;
  }

  function buildWardenTrialRewards(rng, dungeon, clearedWave, player = null) {
    const room = dungeon.rooms[0];
    const center = tileToWorld(roomCenter(room));
    const rewards = [];
    const dropDepth = clearedWave === 1 ? 6 : clearedWave === 2 ? 14 : 22;
    const rarity = clearedWave === 1 ? 'uncommon' : clearedWave === 2 ? 'rare' : 'legendary';

    const wPos = findSafeFloorPos(dungeon, center.x - 44, center.y, 14, room);
    rewards.push({
      id: nextEntityId++, kind: 'weapon', rarity, x: wPos.x, y: wPos.y, vx: 0, vy: 0, bob: 0,
      payload: rollLootWeapon(rng, dropDepth, clearedWave, player),
    });

    const aPos = findSafeFloorPos(dungeon, center.x + 44, center.y, 14, room);
    rewards.push({
      id: nextEntityId++, kind: 'armor', rarity, x: aPos.x, y: aPos.y, vx: 0, vy: 0, bob: 1.5,
      payload: rollLootArmor(rng, dropDepth),
    });

    const itemKind = clearedWave === 3 ? 'elixir' : 'potion';
    const iPos = findSafeFloorPos(dungeon, center.x, center.y + 42, 12, room);
    rewards.push({
      id: nextEntityId++, kind: 'item', rarity: 'uncommon', x: iPos.x, y: iPos.y, vx: 0, vy: 0, bob: 2.8,
      payload: itemKind,
    });

    if (clearedWave === 2) {
      const sPos = findSafeFloorPos(dungeon, center.x, center.y - 42, 12, room);
      rewards.push({
        id: nextEntityId++, kind: 'skillbook', rarity: 'epic', x: sPos.x, y: sPos.y, vx: 0, vy: 0, bob: 4.1,
        payload: { name: 'Trial Skillbook' },
      });
      const petPos = findSafeFloorPos(dungeon, center.x + 64, center.y - 36, 12, room);
      rewards.push({
        id: nextEntityId++, kind: 'pet_bond', rarity: 'legendary', x: petPos.x, y: petPos.y, vx: 0, vy: 0, bob: 5.2,
        payload: { name: 'Spirit Familiar Crest' },
      });
    } else if (clearedWave === 3) {
      const pPos = findSafeFloorPos(dungeon, center.x, center.y - 42, 12, room);
      rewards.push({
        id: nextEntityId++, kind: 'item', rarity: 'rare', x: pPos.x, y: pPos.y, vx: 0, vy: 0, bob: 4.1,
        payload: 'potion',
      });
    }
    return rewards;
  }

  function populateFloor(rng, dungeon, depth, mode, tutorialActive, difficulty = 'keeper', player = null, companion = null) {
    const isBossArena = mode === 'bossrush' || (depth >= FINAL_FLOOR && mode !== 'endless');
    const diff = diffProfile(difficulty);
    const monsters = [];
    const props = [];
    const traps = [];
    const obstacles = [];
    const loot = [];

    const startPos = tileToWorld(dungeon.start);

    if (isBossArena) {
      const center = tileToWorld(roomCenter(dungeon.rooms[0]));
      if (mode === 'bossrush') {
        monsters.push(...buildWardenTrialWave(rng, dungeon, 1, startPos, difficulty));
      } else {
        const throneTarget = dungeon.arenaSpec && dungeon.arenaSpec.throneDais
          ? { x: dungeon.arenaSpec.throneDais.cx, y: dungeon.arenaSpec.throneDais.y + dungeon.arenaSpec.throneDais.h + 44 }
          : { x: center.x, y: center.y - 175 };
        const bossPos = findSafeFloorPos(dungeon, throneTarget.x, throneTarget.y, 38, dungeon.rooms[0]);
        const warden = createMonster('warden', bossPos.x, bossPos.y, depth, {
          name: 'THE WARDEN',
          boss: true,
          bossIndex: 12,
          bossTitle: 'Sovereign of the Obsidian Sanctum',
          elite: true,
          hpMult: 0.45,
          difficulty,
        });
        warden.phase = 1;
        warden.alert = true;
        monsters.push(warden);
      }

      // Supply urns placed cleanly in the outer nave alcoves (wall-safe!)
      for (const [ox, oy] of [[-460, -140], [460, -140], [-460, 140], [460, 140]]) {
        const p = findSafeFloorPos(dungeon, center.x + ox, center.y + oy, 16, dungeon.rooms[0]);
        props.push({ id: nextEntityId++, kind: 'urn', x: p.x, y: p.y, radius: 14, hp: 1, maxHp: 1, broken: false });
      }
      return { monsters, props, traps, obstacles, loot };
    }

    const dIdx = depth === 1 ? 1 : Math.min(4, Math.max(2, Math.ceil(depth / 6)));
    const roomBudget = DENSITY.monstersPerRoom[dIdx];
    const floorCap = DENSITY.maxMonsters[dIdx] + diff.extraElites;
    const traitPool = TRAIT_POOLS[dIdx];
    const SAFE_ARRIVAL_PX = TILE * 6;
    const biomeTier = getBiomeTier(depth);

    const startCenter = roomCenter(dungeon.rooms[0]);
    const otherRooms = dungeon.rooms.slice(1).sort((a, b) => {
      const ac = roomCenter(a); const bc = roomCenter(b);
      return (Math.abs(ac.x - startCenter.x) + Math.abs(ac.y - startCenter.y)) -
        (Math.abs(bc.x - startCenter.x) + Math.abs(bc.y - startCenter.y));
    });

    // Entry room: Lantern Checkpoint + 1 smashable barrel
    const entryRoom = dungeon.rooms[0];
    const cpPos = findSafeFloorPos(dungeon, startPos.x - 56, startPos.y - 38, 18, entryRoom);
    props.push({
      id: nextEntityId++, kind: 'checkpoint', x: cpPos.x, y: cpPos.y,
      radius: 16, activated: depth === 1,
    });
    const entryBarrel = findSafeFloorPos(dungeon, startPos.x + 68, startPos.y + 34, 15, entryRoom);
    props.push({ id: nextEntityId++, kind: 'barrel', x: entryBarrel.x, y: entryBarrel.y, radius: 14, hp: 1, maxHp: 1, broken: false });

    // Key-bearing Floor Boss (on every even floor 2..22 — 11 Floor Bosses + THE WARDEN on Floor 24 = 12 Bosses!)
    // OR Key-bearing Gilded Guardian on odd floors!
    const guardianRoom = otherRooms[Math.max(0, otherRooms.length - 2)] || otherRooms[0];
    const gc = tileToWorld(roomCenter(guardianRoom));
    const gPos = findSafeFloorPos(dungeon, gc.x, gc.y, 26, guardianRoom);
    const bossSpec = FLOOR_BOSSES && FLOOR_BOSSES[depth] && depth < FINAL_FLOOR ? FLOOR_BOSSES[depth] : null;
    if (bossSpec) {
      monsters.push(createMonster(bossSpec.kind, gPos.x, gPos.y, depth, {
        name: bossSpec.name,
        boss: true,
        bossIndex: bossSpec.index,
        bossTitle: bossSpec.title,
        elite: true,
        keyBearer: true,
        color: bossSpec.color,
        dark: bossSpec.dark,
        trait: bossSpec.trait,
        hpMult: bossSpec.hpMult || 1.6,
        difficulty,
      }));
    } else {
      const gKinds = [null, 'bone_knight', 'fungal_brute', 'golem', 'demon', 'dread_templar', 'slag_colossus'];
      const guardianKind = depth === 1 ? 'skeleton' : (gKinds[biomeTier] || 'demon');
      monsters.push(createMonster(guardianKind, gPos.x, gPos.y, depth, {
        name: 'Gilded Guardian',
        elite: true,
        keyBearer: true,
        color: '#ffd166',
        dark: '#9b6b1c',
        trait: depth >= 2 ? 'charger' : null,
        difficulty,
      }));
    }

    let extraElitesLeft = diff.extraElites;

    otherRooms.forEach((room, idx) => {
      const rc = tileToWorld(roomCenter(room));

      // Breather room: Shrine + Mara's Dynamic Randomized Lantern Stall
      if (room === dungeon.breatherRoom) {
        const sPos = findSafeFloorPos(dungeon, rc.x - 44, rc.y, 18, room);
        props.push({ id: nextEntityId++, kind: 'shrine', x: sPos.x, y: sPos.y, radius: 18, used: false });
        const mPos = findSafeFloorPos(dungeon, rc.x + 48, rc.y, 18, room);
        props.push({
          id: nextEntityId++, kind: 'merchant', x: mPos.x, y: mPos.y, radius: 18,
          stock: buildMerchantStock(rng, depth, player, companion),
          stockSeed: rng.int(1, 999999),
        });
        return;
      }

      // Guarded Distance-Gated Treasure Vault
      if (room === dungeon.treasureRoom) {
        const cPos = findSafeFloorPos(dungeon, rc.x, rc.y, 18, room);
        props.push({ id: nextEntityId++, kind: 'chest', x: cPos.x, y: cPos.y, radius: 16, opened: false, tier: depth });

        if (depth >= 3) {
          const obPos = findSafeFloorPos(dungeon, rc.x - 54, rc.y + 34, 18, room);
          obstacles.push({
            id: nextEntityId++, kind: 'locked_chest', x: obPos.x, y: obPos.y, radius: 18,
            dc: 11 + Math.floor((depth - 1) * 0.45), resolved: false,
          });
        }

        const guardPos = findSafeFloorPos(dungeon, rc.x + 42, rc.y + 16, 20, room);
        if (Math.hypot(guardPos.x - startPos.x, guardPos.y - startPos.y) >= SAFE_ARRIVAL_PX) {
          const vKinds = [null, 'bone_knight', 'stalker', 'prism_sentinel', 'demon', 'dread_templar', 'slag_colossus'];
          const guardKind = depth === 1 ? 'skeleton' : (vKinds[biomeTier] || 'demon');
          monsters.push(createMonster(guardKind, guardPos.x, guardPos.y, depth, {
            name: 'Vault Sentinel',
            elite: depth >= 2,
            vaultGuard: true,
            trait: depth >= 2 ? 'tank' : 'charger',
            hpMult: depth === 1 ? 1.25 : 1.0,
            difficulty,
          }));
        }
      }

      // Companion rescue cage on Floor 2 (strictly 1 mortal companion rotated by Race × Class!)
      if (depth === 2 && idx === 1) {
        const cagePos = findSafeFloorPos(dungeon, rc.x + 36, rc.y - 26, 18, room);
        const pairedKind = player && player.companionKind ? player.companionKind : 'sera';
        props.push({
          id: nextEntityId++, kind: 'cage', x: cagePos.x, y: cagePos.y,
          radius: 18, opened: false, companionKind: pairedKind,
        });
      }

      // Calculated container density
      const propCount = depth === 1 ? 1 : DENSITY.propsPerRoom[dIdx];
      for (let p = 0; p < propCount; p++) {
        const tile = randomFloorTile(rng, dungeon, room);
        const raw = tileToWorld(tile);
        const safe = findSafeFloorPos(dungeon, raw.x, raw.y, 15, room);
        if (!spacingOk(props, safe.x, safe.y, DENSITY.propSpacing * 0.72)) continue;
        props.push({
          id: nextEntityId++,
          kind: rng.chance(0.55) ? 'barrel' : 'urn',
          x: safe.x, y: safe.y, radius: 13, hp: 1, maxHp: 1, broken: false,
        });
      }

      if (monsters.length >= floorCap) return;
      let count = room === guardianRoom ? 1 : (room === dungeon.treasureRoom ? (depth >= 2 ? 1 : 0) : rng.int(1, roomBudget));
      if (depth === 1 && tutorialActive && idx === 0) count = 1;
      if (depth === 1 && tutorialActive && idx === 1) count = 1;

      for (let m = 0; m < count && monsters.length < floorCap; m++) {
        const tile = randomFloorTile(rng, dungeon, room);
        const raw = tileToWorld(tile);
        const safe = findSafeFloorPos(dungeon, raw.x, raw.y, 18, room);
        if (Math.hypot(safe.x - startPos.x, safe.y - startPos.y) < SAFE_ARRIVAL_PX) continue;
        if (!spacingOk(monsters, safe.x, safe.y, DENSITY.monsterSpacing * 0.75)) continue;

        let kind = pickMonsterKind(rng, depth);
        let trait = traitPool.length && rng.chance(0.28 + depth * 0.08) ? rng.pick(traitPool) : null;
        let isElite = false;
        if (extraElitesLeft > 0 && idx >= 2 && rng.chance(0.35)) {
          isElite = true;
          extraElitesLeft--;
        }
        let opts = { trait, elite: isElite, difficulty };

        if (depth === 1 && tutorialActive && idx === 0) {
          kind = 'slime';
          opts = { trait: null, hpMult: 0.78, speedMult: 0.85, difficulty };
        } else if (depth === 1 && tutorialActive && idx === 1) {
          kind = 'skeleton';
          opts = { trait: 'charger', hpMult: 0.88, speedMult: 0.9, difficulty };
        }
        monsters.push(createMonster(kind, safe.x, safe.y, depth, opts));
      }
    });

    // Pathfinder world obstacles
    const obstacleBudget = DENSITY.obstacles[dIdx];
    const obKinds = ['boulder', 'rune_seal', 'cracked_wall'];
    for (let i = 0; i < obstacleBudget && i < otherRooms.length; i++) {
      const room = otherRooms[(i * 2 + 1) % otherRooms.length];
      if (room === dungeon.breatherRoom || room === dungeon.treasureRoom) continue;
      const tile = randomFloorTile(rng, dungeon, room);
      const raw = tileToWorld(tile);
      const safe = findSafeFloorPos(dungeon, raw.x, raw.y, 20, room);
      if (!spacingOk(obstacles, safe.x, safe.y, 140)) continue;
      obstacles.push({
        id: nextEntityId++,
        kind: obKinds[(i + depth) % obKinds.length],
        x: safe.x, y: safe.y, radius: 19,
        dc: 11 + (depth - 1) * 2,
        resolved: false,
      });
    }

    // Floor traps (from Floor 2+)
    const trapBudget = DENSITY.maxTraps[dIdx];
    const trapKinds = ['spike', 'dart', 'frost'];
    for (let t = 0; t < trapBudget; t++) {
      const room = rng.pick(otherRooms);
      if (room === dungeon.breatherRoom) continue;
      const tile = randomFloorTile(rng, dungeon, room);
      const raw = tileToWorld(tile);
      const safe = findSafeFloorPos(dungeon, raw.x, raw.y, 16, room);
      if (Math.hypot(safe.x - startPos.x, safe.y - startPos.y) < TILE * 5) continue;
      if (!spacingOk(traps, safe.x, safe.y, 120)) continue;
      traps.push({
        id: nextEntityId++,
        kind: rng.pick(trapKinds),
        x: safe.x, y: safe.y, radius: 16,
        armed: true, cooldown: 0, disarmed: false,
      });
    }

    return { monsters, props, traps, obstacles, loot };
  }

  // Dynamic Randomized Merchant Stock:
  // Prices scale monotonically with floor depth (1..24) × item rarity × power tier; enforces Max 1 Pet (T1->T2->T3).
  function priceWithRarity(base, depth, rarity = 'common') {
    const depthMult = 1 + Math.max(0, depth - 1) * 0.085;
    const rarMult = (RARITIES && RARITIES[rarity] && RARITIES[rarity].priceMult) || 1.0;
    return Math.max(18, Math.round(base * depthMult * rarMult));
  }

  function buildMerchantStock(rng, depth, player = null, companion = null) {
    const d = Math.max(1, Math.min(FINAL_FLOOR, Math.round(depth || 1)));
    const hasPet = !!(player && player.hasPet);
    const petKind = (player && player.petKind) || 'fox';
    const petTier = hasPet ? Math.max(1, Math.min(MAX_PET_TIER || 3, player.petTier || 1)) : 0;
    const petDef = (PET_KINDS && PET_KINDS[petKind]) || { name: 'Ember Fox', tiers: ['Tier I', 'Tier II', 'Tier III'], desc: 'Spirit companion' };

    const stock = [];

    // Slot 1 & 2: Randomized Supply Pool (Tonic always high-chance, plus random tactical items or Companion Salve!)
    const supplies = [
      { id: 'potion', label: 'Ember Tonic', price: priceWithRarity(24, d, 'common'), kind: 'item', item: 'potion', qty: 1, rarity: 'common', desc: 'Restore 30% HP (min 35) & cleanse debuffs' },
      { id: 'bomb',   label: 'Cinder Bomb x2', price: priceWithRarity(26, d, 'uncommon'), kind: 'item', item: 'bomb', qty: 2, rarity: 'uncommon', desc: 'Breach monoliths & scorch foes' },
      { id: 'scroll', label: 'Nova Scroll', price: priceWithRarity(28, d, 'uncommon'), kind: 'item', item: 'scroll', qty: 1, rarity: 'uncommon', desc: 'Unseal strongboxes & shock foes' },
      { id: 'elixir', label: 'Lantern Elixir', price: priceWithRarity(40, d, 'rare'), kind: 'item', item: 'elixir', qty: 1, rarity: 'rare', desc: 'Full HP, Resource + Might & Fury' },
    ];
    rng.shuffle(supplies);
    // Guarantee at least 1 healing tonic or companion salve in slot 1
    if (companion && companion.active && companion.alive && companion.hp < companion.maxHp) {
      stock.push({
        id: 'companion_salve',
        label: `Field Salve (${companion.name})`,
        price: priceWithRarity(24, d, 'uncommon'),
        kind: 'companion_heal',
        rarity: 'uncommon',
        desc: `Restore ${companion.name} to full HP + brief Aegis`,
      });
      stock.push(supplies[0]);
    } else {
      const tonic = supplies.find((s) => s.id === 'potion') || supplies[0];
      const other = supplies.find((s) => s.id !== tonic.id) || supplies[1];
      stock.push(tonic, other);
    }

    // Slot 3: Strictly Capped Pet Slot — Bond once if unowned, or Evolve T1->T2->T3 when owned, or Swap Familiar Egg at T3!
    if (!hasPet) {
      stock.push({
        id: 'pet_bond',
        label: `Bond: ${petDef.name}`,
        price: Math.max(55, priceWithRarity(55, d, 'rare')),
        kind: 'pet_bond',
        petKind,
        rarity: 'rare',
        desc: `${petDef.desc} (Max 1 Pet)`,
      });
    } else if (petTier < (MAX_PET_TIER || 3)) {
      const nextTier = petTier + 1;
      const nextTitle = (petDef.tiers && petDef.tiers[nextTier - 1]) || `${petDef.name} T${nextTier}`;
      const evoRar = nextTier === 2 ? 'rare' : 'epic';
      stock.push({
        id: 'pet_upgrade',
        label: `Evolve -> ${nextTitle}`,
        price: priceWithRarity(nextTier === 2 ? 56 : 78, d, evoRar),
        kind: 'pet_upgrade',
        targetTier: nextTier,
        rarity: evoRar,
        desc: `Tier ${petTier}->${nextTier}: Stronger strikes, faster CD & aura`,
      });
    } else {
      // Already Tier 3 MAX! Offer a randomized alternate Familiar Egg swap (keeps Tier 3, max 1 pet)
      const others = Object.keys(PET_KINDS || {}).filter((k) => k !== petKind);
      const swapKey = others.length ? rng.pick(others) : petKind;
      const swapDef = PET_KINDS[swapKey] || petDef;
      stock.push({
        id: 'pet_swap',
        label: `Familiar Egg: ${swapDef.name}`,
        price: priceWithRarity(50, d, 'rare'),
        kind: 'pet_swap',
        petKind: swapKey,
        rarity: 'rare',
        desc: `Swap active pet to ${swapDef.name} (keeps Tier 3)`,
      });
    }

    // Slot 4: Randomized Floor-Tiered Weapon biased toward player's Class & Race
    const w1 = rollLootWeapon(rng, Math.min(FINAL_FLOOR, d + (rng.chance(0.45) ? 1 : 0)), 1, player);
    const w1Price = priceWithRarity(38 + w1.dmg * 1.15, d, w1.rarity || 'common');
    stock.push({
      id: 'weapon_a',
      label: w1.name,
      price: w1Price,
      kind: 'weapon',
      weapon: w1,
      rarity: w1.rarity || 'common',
      desc: `${w1.dmg} DMG · ${w1.type.toUpperCase()} · ${(w1.element || 'ember').toUpperCase()}`,
    });

    // Slot 5: Randomized Armor Upgrade OR Second Distinct Weapon
    if (rng.chance(0.62)) {
      const a = rollLootArmor(rng, Math.min(FINAL_FLOOR, d + (rng.chance(0.3) ? 1 : 0)));
      const aPrice = priceWithRarity(36 + a.armor * 4.5, d, a.rarity || 'uncommon');
      stock.push({
        id: 'armor',
        label: a.name,
        price: aPrice,
        kind: 'armor',
        armor: a,
        rarity: a.rarity || 'uncommon',
        desc: `+${a.armor} Armor · Tier ${a.tier}`,
      });
    } else {
      let w2 = rollLootWeapon(rng, d, 2, player);
      for (let tries = 0; tries < 5 && w2.type === w1.type; tries++) {
        w2 = rollLootWeapon(rng, d, 2, player);
      }
      const w2Price = priceWithRarity(36 + w2.dmg * 1.1, d, w2.rarity || 'uncommon');
      stock.push({
        id: 'weapon_b',
        label: w2.name,
        price: w2Price,
        kind: 'weapon',
        weapon: w2,
        rarity: w2.rarity || 'uncommon',
        desc: `${w2.dmg} DMG · ${w2.type.toUpperCase()} · ${(w2.element || 'ember').toUpperCase()}`,
      });
    }

    // Slot 6: Max 1 Rare Skillbook per floor (if player still has uncapped stats) OR Lantern Elixir
    const statsAllCapped = player && player.stats && Object.values(player.stats).every((v) => v >= (cfg.STAT_CAP || 10));
    if (!statsAllCapped && rng.chance(0.72)) {
      stock.push({
        id: 'skillbook',
        label: 'Lantern Skillbook',
        price: priceWithRarity(46, d, 'rare'),
        kind: 'skillbook',
        rarity: 'rare',
        desc: '+1 Stat Point (Cap 10) + 40 XP · Max 1/floor',
      });
    } else {
      stock.push({
        id: 'elixir_spec',
        label: 'Lantern Elixir',
        price: priceWithRarity(42, d, 'rare'),
        kind: 'item',
        item: 'elixir',
        qty: 1,
        rarity: 'rare',
        desc: 'Full HP + Full Resource + Might & Fury',
      });
    }

    return stock;
  }

  const entities = {
    TRAIT_POOLS,
    createMonster,
    buildCompanion,
    pickMonsterKind,
    rollLootWeapon,
    rollLootArmor,
    buildWardenTrialWave,
    buildWardenTrialRewards,
    populateFloor,
    priceWithRarity,
    buildMerchantStock,
  };
  ED.entities = entities;
  if (typeof module !== 'undefined' && module.exports) module.exports = entities;
})(typeof globalThis !== 'undefined' ? globalThis : window);

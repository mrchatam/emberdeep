// Emberdeep — Master State Machine, Simulation Loop, Hero Creation (CharSelect),
// 6 Premade Heroes, 20 Skills, 6 Evolving Pets, 5 Mortal Companions (Bleed-Out & Permadeath),
// Biome Hazards, Weighted Movement Physics & Persistence.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const rnd = ED.random;
  const pools = ED.pools;
  const inp = ED.input;
  const dng = ED.dungeon;
  const dirMod = ED.director;
  const chem = ED.chemistry;
  const prog = ED.progression;
  const ent = ED.entities;
  const audio = ED.audio;
  const combat = ED.combat;
  const tut = ED.tutorial;
  const world = ED.world;
  const hud = ED.hud;
  const screens = ED.screens;

  const {
    VIEW_W, VIEW_H, TILE, GRID_W, GRID_H, STEP, FRAME_CLAMP, INPUT_BUFFER,
    ARMORS, RACES, CLASSES, PREMADE_HEROES, DIFFICULTIES, PET_KINDS, COMPANION_KINDS,
    FINAL_FLOOR, STAT_CAP, MAX_PET_TIER, STARTING_ALLOC_POINTS, resolveAlliesForBuild,
  } = cfg;
  const { dist, angleTo } = rnd;
  const { tileToWorld, moveActor, separateActors } = dng;

  const SAVE_KEY = 'emberdeep_checkpoint_v7';
  const CREATION_KEY = 'emberdeep_creation_v1';
  let canvas = null;
  let ctx = null;
  let G = null;
  let acc = 0;
  let lastTime = 0;

  function syncState(state) {
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.state = state;
    }
  }

  function hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch { return false; }
  }

  // ---- Character Selection State Helpers ----
  function makeCharSelectFromPreset(presetId = 'kaelen') {
    const preset = (PREMADE_HEROES && PREMADE_HEROES.find((h) => h.id === presetId)) || (PREMADE_HEROES && PREMADE_HEROES[0]) || {
      id: 'kaelen', name: 'Kaelen Voss', title: 'Crimson Lantern-Knight',
      raceId: 'human', classId: 'vanguard',
      selectedSkills: { q: 'whirlwind', r: 'sovereign_slam' },
      bonusStats: { STR: 2, AGI: 0, VIT: 2, INT: 0, LUK: 0 },
      appearance: { cloak: '#7f1d1d', armorPlate: '#cbd5e1', trim: '#ffd166', hair: '#1e1b2e', hairStyle: 'swept', helm: 'circlet', eye: '#ffd166' },
    };
    const bonus = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0, ...(preset.bonusStats || {}) };
    const spent = Object.values(bonus).reduce((a, b) => a + b, 0);
    return {
      step: 0,
      presetId: preset.id,
      name: preset.name,
      title: preset.title,
      raceId: preset.raceId,
      classId: preset.classId,
      selectedSkills: { ...(preset.selectedSkills || {}) },
      bonusStats: bonus,
      bonusPointsLeft: Math.max(0, (STARTING_ALLOC_POINTS || 4) - spent),
      appearance: { ...(preset.appearance || {}) },
      starterWeapon: preset.starterWeapon ? { ...preset.starterWeapon } : null,
    };
  }

  // Last-used creation choices: preselected next visit so the wizard is
  // click-through (or one "Begin descent") instead of re-picking everything.
  function loadCreationChoices() {
    try {
      const raw = localStorage.getItem(CREATION_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !RACES[d.raceId] || !CLASSES[d.classId]) return null;
      const cs = makeCharSelectFromPreset(d.presetId || 'kaelen');
      cs.raceId = d.raceId;
      cs.classId = d.classId;
      if (d.name) cs.name = d.name;
      if (d.title) cs.title = d.title;
      const cls = CLASSES[d.classId];
      const skillOk = (slot, id) => {
        const pool = (cls.skillOptions && cls.skillOptions[slot]) || [cls.skills[slot]];
        return pool.some((sk) => sk && sk.id === id);
      };
      if (d.selectedSkills && skillOk('q', d.selectedSkills.q)) cs.selectedSkills.q = d.selectedSkills.q;
      else cs.selectedSkills.q = cls.skills.q.id;
      if (d.selectedSkills && skillOk('r', d.selectedSkills.r)) cs.selectedSkills.r = d.selectedSkills.r;
      else cs.selectedSkills.r = cls.skills.r.id;
      if (d.bonusStats) {
        const bonus = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 };
        let spent = 0;
        for (const k of Object.keys(bonus)) {
          bonus[k] = Math.max(0, Math.min(STARTING_ALLOC_POINTS || 4, Math.round(d.bonusStats[k] || 0)));
          spent += bonus[k];
        }
        if (spent <= (STARTING_ALLOC_POINTS || 4)) {
          cs.bonusStats = bonus;
          cs.bonusPointsLeft = (STARTING_ALLOC_POINTS || 4) - spent;
        }
      }
      if (d.appearance) cs.appearance = { ...cs.appearance, ...d.appearance };
      cs.starterWeapon = d.starterWeapon || cs.starterWeapon;
      cs.step = 0;
      return {
        cs,
        mode: ['explore', 'bossrush', 'endless', 'daily'].includes(d.mode) ? d.mode : 'explore',
        difficulty: DIFFICULTIES[d.difficulty] ? d.difficulty : 'keeper',
      };
    } catch { return null; }
  }

  function saveCreationChoices() {
    if (!G || !G.charSelect) return;
    try {
      const cs = G.charSelect;
      localStorage.setItem(CREATION_KEY, JSON.stringify({
        presetId: cs.presetId, name: cs.name, title: cs.title,
        raceId: cs.raceId, classId: cs.classId,
        selectedSkills: cs.selectedSkills, bonusStats: cs.bonusStats,
        appearance: cs.appearance, starterWeapon: cs.starterWeapon,
        mode: G.selectedMode || 'explore', difficulty: G.difficulty || 'keeper',
      }));
    } catch { /* storage unavailable: creation still works with defaults */ }
  }

  function getCharSelectPreviewPlayer(cs) {
    const race = RACES[cs.raceId] || RACES.human;
    const cls = CLASSES[cs.classId] || CLASSES.vanguard;
    const stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 };
    for (const k of Object.keys(stats)) {
      const base = (cls.stats && cls.stats[k] ? cls.stats[k] : 0)
        + (race.statBonus && race.statBonus[k] ? race.statBonus[k] : 0)
        + (cs.bonusStats && cs.bonusStats[k] ? cs.bonusStats[k] : 0);
      stats[k] = Math.min(STAT_CAP || 10, base);
    }
    const allies = resolveAlliesForBuild(cs.raceId, cs.classId);
    return {
      name: cs.name || cls.name,
      presetId: cs.presetId,
      raceId: cs.raceId,
      classId: cs.classId,
      className: cls.name,
      selectedSkills: { ...(cs.selectedSkills || {}) },
      appearance: { ...(cs.appearance || {}) },
      petKind: allies.petKind,
      companionKind: allies.companionKind,
      hasPet: false,
      petTier: 0,
      level: 1,
      stats,
      powers: {},
      weapon: cs.starterWeapon ? { ...cs.starterWeapon } : { ...cls.weapon },
      armor: ARMORS[0],
      statuses: {},
      aim: 0.35,
      isMoving: false,
      sneaking: false,
      attack: { phase: 'none' },
      hitFlash: 0,
      invuln: 0,
    };
  }

  function saveCheckpoint() {
    if (!G || !G.player) return;
    try {
      const snap = {
        seed: G.seed,
        depth: G.depth,
        runMode: G.runMode,
        difficulty: G.difficulty || 'keeper',
        kills: G.kills,
        selectedRace: G.selectedRace || 'human',
        selectedClass: G.selectedClass || 'vanguard',
        selectedPet: G.selectedPet,
        player: {
          name: G.player.name,
          presetId: G.player.presetId,
          raceId: G.player.raceId || 'human',
          classId: G.player.classId || 'vanguard',
          className: G.player.className || 'Iron Vanguard',
          appearance: G.player.appearance ? { ...G.player.appearance } : null,
          selectedSkills: G.player.selectedSkills ? { ...G.player.selectedSkills } : null,
          hasPet: !!G.player.hasPet,
          petKind: G.player.petKind || 'fox',
          petTier: G.player.petTier || 0,
          companionKind: G.player.companionKind || 'sera',
          level: G.player.level,
          xp: G.player.xp,
          nextXp: G.player.nextXp,
          gold: G.player.gold,
          resource: G.player.resource || 0,
          statPoints: G.player.statPoints,
          stats: { ...G.player.stats },
          powers: { ...G.player.powers },
          items: { ...G.player.items },
          weapon: G.player.weapon,
          armor: G.player.armor,
        },
        companion: G.companion ? {
          active: !!G.companion.active,
          alive: G.companion.alive !== false,
          kind: G.companion.kind || G.player.companionKind || 'sera',
          hp: G.companion.hp,
          maxHp: G.companion.maxHp,
        } : null,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
      G.hasCheckpointSave = true;
    } catch { /* ignore private browsing storage errors */ }
  }

  function loadCheckpoint(applyDeathToll = false) {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const snap = JSON.parse(raw);
      startRun(snap.runMode || 'explore', snap.seed || 4242, snap.depth || 1, snap, applyDeathToll);
      return true;
    } catch { return false; }
  }

  function createPlayer(x, y, snap = null, applyDeathToll = false, classId = 'vanguard', raceId = 'human', csOverride = null) {
    const cls = CLASSES[classId] || CLASSES.vanguard;
    const race = RACES[raceId] || RACES.human;
    const allies = resolveAlliesForBuild(race.id, cls.id);
    const mergedStats = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 };
    for (const k of Object.keys(mergedStats)) {
      const sum = (cls.stats && cls.stats[k] ? cls.stats[k] : 0)
        + (race.statBonus && race.statBonus[k] ? race.statBonus[k] : 0)
        + (csOverride && csOverride.bonusStats && csOverride.bonusStats[k] ? csOverride.bonusStats[k] : 0);
      mergedStats[k] = Math.min(STAT_CAP || 10, sum);
    }

    const defaultSkills = {
      q: (csOverride && csOverride.selectedSkills && csOverride.selectedSkills.q) || (cls.skills && cls.skills.q && cls.skills.q.id),
      r: (csOverride && csOverride.selectedSkills && csOverride.selectedSkills.r) || (cls.skills && cls.skills.r && cls.skills.r.id),
    };

    const p = {
      x, y, vx: 0, vy: 0, moveVx: 0, moveVy: 0, stepTimer: 0, radius: 14,
      name: (csOverride && csOverride.name) || cls.name,
      presetId: (csOverride && csOverride.presetId) || 'kaelen',
      appearance: csOverride && csOverride.appearance ? { ...csOverride.appearance } : null,
      selectedSkills: defaultSkills,
      raceId: race.id,
      classId: cls.id,
      className: cls.name,
      hasPet: false,
      petKind: allies.petKind,
      petTier: 0,
      companionKind: allies.companionKind,
      hp: 100, maxHp: 100, _hpTrail: 100, _hpTrailHold: 0, _prd: {},
      stamina: 100, maxStamina: 100, staminaDelay: 0,
      resource: cls.resource ? cls.resource.start : 0,
      skillCd: { q: 0, r: 0 },
      comboStep: 0, comboTimer: 0,
      dashCharges: 2, dashRecharge: 0, dashTimer: 0, dashAngle: 0,
      dodgeTimer: 0, dodgeAngle: 0, dodgeGhostTimer: 0,
      invuln: 0, hitFlash: 0, aim: 0, isMoving: false, sneaking: false,
      swingDir: 1, swingCount: 0, secondWindUsed: false,
      hazardTick: 0,
      level: 1, xp: 0, nextXp: 40, gold: 0, hasKey: false,
      statPoints: 0,
      stats: mergedStats,
      powers: {},
      items: { potion: 3, scroll: 0, bomb: 0, elixir: 0 },
      weapon: (csOverride && csOverride.starterWeapon) ? { ...csOverride.starterWeapon } : { ...cls.weapon },
      armor: ARMORS[0],
      statuses: {},
      attack: { phase: 'none' },
    };

    if (snap && snap.player) {
      const sp = snap.player;
      p.name = sp.name || p.name;
      p.presetId = sp.presetId || p.presetId;
      p.appearance = sp.appearance ? { ...sp.appearance } : p.appearance;
      p.selectedSkills = sp.selectedSkills ? { ...sp.selectedSkills } : p.selectedSkills;
      p.raceId = sp.raceId || race.id;
      p.classId = sp.classId || cls.id;
      p.className = sp.className || cls.name;
      p.hasPet = !!sp.hasPet;
      p.petKind = sp.petKind || allies.petKind;
      p.petTier = sp.hasPet ? Math.max(1, Math.min(MAX_PET_TIER || 3, sp.petTier || 1)) : 0;
      p.companionKind = sp.companionKind || allies.companionKind;
      p.level = sp.level || 1;
      p.xp = sp.xp || 0;
      p.nextXp = sp.nextXp || 40;
      p.gold = applyDeathToll ? Math.floor((sp.gold || 0) * 0.8) : (sp.gold || 0);
      p.resource = sp.resource != null ? sp.resource : p.resource;
      p.statPoints = sp.statPoints || 0;
      p.stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0, ...(sp.stats || {}) };
      for (const k of Object.keys(p.stats)) p.stats[k] = Math.min(STAT_CAP || 10, p.stats[k] || 0);
      p.powers = { ...(sp.powers || {}) };
      p.items = { potion: 3, scroll: 0, bomb: 0, elixir: 0, ...(sp.items || {}) };
      if (sp.weapon) p.weapon = sp.weapon;
      if (sp.armor) p.armor = sp.armor;
    }

    const st = prog.buildStats(p);
    p.maxHp = st.maxHp;
    p.hp = st.maxHp;
    p._hpTrail = st.maxHp;
    p.maxStamina = st.maxStamina;
    p.stamina = st.maxStamina;
    p.dashCharges = prog.maxDashCharges(p);
    return p;
  }

  function bondSpiritPet(kind, tierOverride = null) {
    if (!G || !G.player) return;
    const p = G.player;
    const rawKey = typeof kind === 'string' ? kind : (kind && kind.petKind) || p.petKind || 'fox';
    const petKey = PET_KINDS[rawKey] ? rawKey : (p.petKind || 'fox');
    const petDef = PET_KINDS[petKey] || PET_KINDS.fox;

    // Strict Max 1 Pet cap: if already bonded with same kind, evolve instead of duplicating!
    if (p.hasPet && tierOverride == null && p.petKind === petKey) {
      return evolveSpiritPet();
    }

    const tier = tierOverride != null ? Math.max(1, Math.min(MAX_PET_TIER || 3, tierOverride)) : Math.max(1, p.petTier || 1);
    p.hasPet = true;
    p.petKind = petKey;
    p.petTier = tier;
    G.selectedPet = petKey;
    G.pet = {
      kind: petKey,
      tier,
      color: petDef.color,
      accent: petDef.accent || '#ffd166',
      x: p.x - 28,
      y: p.y + 12,
      cooldown: 0,
      healTimer: 4.0,
    };
    audio.playSfx('power');
    combat.emitRing(G, p.x, p.y, 92, petDef.color, 0.5);
    const title = (petDef.tiers && petDef.tiers[tier - 1]) || petDef.name;
    combat.emitFloater(G, p.x, p.y - 26, `BONDED: ${title.toUpperCase()}!`, petDef.color, true);
    combat.addLog(G, `${title} bonded to your Lantern! (${petDef.desc})`, petDef.color);
    return true;
  }

  function evolveSpiritPet() {
    if (!G || !G.player || !G.player.hasPet) return false;
    const p = G.player;
    const cur = Math.max(1, p.petTier || 1);
    if (cur >= (MAX_PET_TIER || 3)) return false;
    const nextTier = cur + 1;
    p.petTier = nextTier;
    const petDef = PET_KINDS[p.petKind] || PET_KINDS.fox;
    if (G.pet) G.pet.tier = nextTier;
    const title = (petDef.tiers && petDef.tiers[nextTier - 1]) || `${petDef.name} T${nextTier}`;
    audio.playSfx('power');
    combat.emitRing(G, p.x, p.y, 118, petDef.color, 0.55);
    combat.emitFloater(G, p.x, p.y - 28, `EVOLVED: ${title.toUpperCase()}!`, '#ffd166', true);
    combat.addLog(G, `${petDef.name} evolved to Tier ${nextTier}: ${title}!`, '#ffd166');
    return true;
  }

  function currentFovRadius() {
    const owlBonus = (G && G.pet && G.pet.kind === 'owl') ? Math.min(3, G.pet.tier || 1) : 0;
    return 7 + owlBonus;
  }

  function buildFloor(depth) {
    const floorRng = rnd.makeRng(G.seed * 131 + depth * 997);
    const dungeon = dng.generateFloor(floorRng, depth, G.runMode);
    const tutorialActive = G.tutorial && G.tutorial.active && depth === 1;
    const pop = ent.populateFloor(floorRng, dungeon, depth, G.runMode, tutorialActive, G.difficulty || 'keeper', G.player, G.companion);
    const startPos = tileToWorld(dungeon.start);

    G.depth = depth;
    G.dungeon = dungeon;
    G.monsters = pop.monsters;
    G.props = pop.props;
    G.traps = pop.traps;
    G.obstacles = pop.obstacles;
    G.loot = pop.loot;
    G.projectiles = [];
    G.bolts = [];
    G.fx.particles.clear();
    G.fx.rings.clear();
    G.fx.floaters.clear();
    G.fx.slashTrails.clear();
    G.fx.rollGhosts.clear();
    G.fx.koGhosts.clear();
    G.director.reset();

    G.player.x = startPos.x;
    G.player.y = startPos.y;
    G.player.vx = 0; G.player.vy = 0;
    G.player.moveVx = 0; G.player.moveVy = 0;
    G.player.hasKey = false;
    G.player.secondWindUsed = false;

    if (G.player.hasPet) {
      const petKey = G.player.petKind || G.selectedPet || 'fox';
      const petDef = PET_KINDS[petKey] || PET_KINDS.fox;
      const tier = Math.max(1, Math.min(MAX_PET_TIER || 3, G.player.petTier || 1));
      G.pet = {
        kind: petKey, tier, color: petDef.color, accent: petDef.accent || '#ffd166',
        x: startPos.x - 28, y: startPos.y + 12, cooldown: 0, healTimer: 4.0,
      };
    } else {
      G.pet = null;
    }

    // Companion persistence across floors: NEVER respawn a permanently dead companion!
    if (G.companion && G.companion.active && G.companion.alive !== false) {
      G.companion.x = startPos.x + 28;
      G.companion.y = startPos.y + 12;
      G.companion.vx = 0;
      G.companion.vy = 0;
      G.companion.downed = false;
      G.companion.bleedTimer = 0;
      G.companion.hp = Math.min(G.companion.maxHp, Math.max(18, Math.round(G.companion.hp + 20)));
      G.companion.statuses = {};
      G.companion.keepsakePos = null;
    } else if (G.companion && G.companion.alive === false) {
      G.companion.keepsakePos = null;
    }

    G.cam.x = startPos.x;
    G.cam.y = startPos.y;
    revealFog(G.dungeon, G.player.x, G.player.y, currentFovRadius());

    if (G.runMode === 'bossrush') {
      G.trial = { active: true, wave: 1, maxWaves: 4, intermission: 0, waveCleared: false, bossSpawned: false };
      combat.addLog(G, 'Warden Trial — warmup waves first: level up & earn relics before THE WARDEN descends!', '#ffd166');
    } else {
      G.trial = null;
      const th = cfg.themeForDepth ? cfg.themeForDepth(depth) : (cfg.THEMES[Math.min(cfg.THEMES.length - 1, depth)] || cfg.THEMES[1]);
      combat.addLog(G, `Entered Floor ${depth}/${FINAL_FLOOR}: ${th.name}`, th.accent || '#b79cff');
    }
  }

  function createGameShell(seed, mode = 'explore') {
    const last = loadCreationChoices();
    const cs = last ? last.cs : makeCharSelectFromPreset('kaelen');
    const allies = resolveAlliesForBuild(cs.raceId, cs.classId);
    return {
      mode: 'title',
      runMode: mode,
      selectedMode: mode,
      lastMode: last ? last.mode : null,
      difficulty: last ? last.difficulty : 'keeper',
      selectedRace: cs.raceId,
      selectedClass: cs.classId,
      selectedPet: allies.petKind,
      charSelect: cs,
      assistMode: false,
      titleOptionsOpen: false,
      trial: null,
      seed,
      depth: 1,
      time: 0,
      hitstop: 0,
      slowMo: 0,
      trauma: 0,
      kills: 0,
      rng: rnd.rngStreams(seed),
      fx: pools.createFxPools(),
      perf: pools.createPerfMonitor(),
      director: dirMod.createDirector(),
      tutorial: tut.createState(mode === 'explore'),
      cam: { x: VIEW_W / 2, y: VIEW_H / 2 },
      player: null,
      pet: null,
      companion: { active: false, alive: true, kind: allies.companionKind, name: allies.companion.name, x: 0, y: 0, hp: 94, maxHp: 94, downed: false, bleedTimer: 0, maxBleedTimer: 20, cooldown: 0, statuses: {}, keepsakePos: null },
      dungeon: null,
      monsters: [],
      props: [],
      traps: [],
      obstacles: [],
      loot: [],
      projectiles: [],
      bolts: [],
      log: [],
      nearHint: '',
      powerChoices: [],
      pendingStats: {},
      activeObstacle: null,
      checkResult: null,
      activeShop: null,
      uiHitboxes: [],
      hudHitboxes: [],
      hasCheckpointSave: hasSave(),
    };
  }

  function startRun(mode = 'explore', seedOverride = null, startDepth = 1, snap = null, applyDeathToll = false) {
    audio.unlock();
    const dailySeed = (() => {
      const d = new Date();
      return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    })();
    const seed = seedOverride != null ? seedOverride : (mode === 'daily' ? dailySeed : Math.floor(Math.random() * 900000 + 1000));
    const prevCs = (G && G.charSelect) ? { ...G.charSelect, bonusStats: { ...G.charSelect.bonusStats }, selectedSkills: { ...G.charSelect.selectedSkills }, appearance: { ...G.charSelect.appearance } } : makeCharSelectFromPreset('kaelen');
    const chosenRace = (snap && snap.selectedRace) || prevCs.raceId || (G && G.selectedRace) || 'human';
    const chosenClass = (snap && snap.selectedClass) || prevCs.classId || (G && G.selectedClass) || 'vanguard';
    const chosenDiff = (snap && snap.difficulty) || (G && G.difficulty) || 'keeper';
    const allies = resolveAlliesForBuild(chosenRace, chosenClass);
    const chosenPet = (snap && snap.selectedPet) || allies.petKind;
    const keepAssist = !!(G && G.assistMode);

    G = createGameShell(seed, mode);
    G.charSelect = prevCs;
    G.selectedRace = chosenRace;
    G.selectedClass = chosenClass;
    G.difficulty = DIFFICULTIES[chosenDiff] ? chosenDiff : 'keeper';
    G.selectedPet = chosenPet;
    G.assistMode = keepAssist;
    G.kills = (snap && snap.kills) || 0;
    G.player = createPlayer(0, 0, snap, applyDeathToll, chosenClass, chosenRace, snap ? null : prevCs);

    if (snap && snap.companion) {
      if (snap.companion.alive === false) {
        G.companion = { active: false, alive: false, kind: snap.companion.kind || allies.companionKind, name: (COMPANION_KINDS[snap.companion.kind] || COMPANION_KINDS.sera).name, hp: 0, maxHp: snap.companion.maxHp || 94, downed: false, bleedTimer: 0, statuses: {}, keepsakePos: null };
      } else if (snap.companion.active) {
        G.companion = ent.buildCompanion(snap.companion.kind || allies.companionKind, 0, 0, startDepth);
        G.companion.hp = Math.max(1, Math.min(G.companion.maxHp, snap.companion.hp || G.companion.maxHp));
      }
    }

    G.tutorial = tut.createState(mode === 'explore' && !snap && startDepth === 1);
    buildFloor(mode === 'bossrush' ? FINAL_FLOOR : startDepth);
    G.mode = 'playing';
    syncState('playing');
    if (canvas) canvas.focus();
  }

  function initTitleBackdrop(seed = 2026) {
    const firstBoot = !G;
    const prevCs = (G && G.charSelect) || null;
    const prevDiff = (G && G.difficulty) || 'keeper';
    const prevMode = (G && G.selectedMode) || 'explore';
    const prevAssist = !!(G && G.assistMode);
    G = createGameShell(seed, prevMode);
    if (firstBoot && G.lastMode) G.selectedMode = G.lastMode;
    if (prevCs) G.charSelect = prevCs;
    else { G.selectedRace = G.charSelect.raceId; G.selectedClass = G.charSelect.classId; }
    if (prevCs) {
      G.selectedRace = prevCs.raceId;
      G.selectedClass = prevCs.classId;
      G.difficulty = prevDiff;
    }
    G.assistMode = prevAssist;
    G.player = createPlayer(0, 0, null, false, G.charSelect.classId, G.charSelect.raceId, G.charSelect);
    G.tutorial = tut.createState(false);
    buildFloor(1);
    G.mode = 'title';
    syncState('title');
  }

  // ---- Symmetric Shadowcasting Fog Discovery ----
  function revealFog(dungeon, wx, wy, radiusTiles = 10) {
    const rad = Math.max(10, radiusTiles || 10);
    const cx = Math.floor(wx / TILE);
    const cy = Math.floor(wy / TILE);
    if (dungeon._fovX === cx && dungeon._fovY === cy && dungeon._fovR === rad && dungeon.visible) return;
    dungeon._fovX = cx;
    dungeon._fovY = cy;
    dungeon._fovR = rad;
    let changed = false;
    if (ED.fov && ED.fov.computeFov) {
      const vis = ED.fov.computeFov(dungeon.grid, cx, cy, rad);
      dungeon.visible = vis;
      for (let ty = Math.max(0, cy - rad); ty <= Math.min(GRID_H - 1, cy + rad); ty++) {
        for (let tx = Math.max(0, cx - rad); tx <= Math.min(GRID_W - 1, cx + rad); tx++) {
          if (vis[ty][tx] && !dungeon.explored[ty][tx]) {
            dungeon.explored[ty][tx] = true;
            changed = true;
          }
        }
      }
    } else {
      const vis = Array.from({ length: GRID_H }, () => new Array(GRID_W).fill(false));
      for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
        for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
          if (dx * dx + dy * dy > radiusTiles * radiusTiles) continue;
          const tx = cx + dx, ty = cy + dy;
          if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) continue;
          vis[ty][tx] = true;
          if (!dungeon.explored[ty][tx]) {
            dungeon.explored[ty][tx] = true;
            changed = true;
          }
        }
      }
      dungeon.visible = vis;
    }
    if (changed) dungeon._minimapDirty = true;
  }

  // ---- Dash, Dodge Roll & Consumables ----
  function triggerDash() {
    const p = G.player;
    if (p.dashCharges <= 0 || p.dashTimer > 0) return false;
    const dashCost = Math.round(22 * prog.buildStats(p).staminaCostScale);
    if (p.stamina < dashCost) {
      combat.emitFloater(G, p.x, p.y - 22, 'Low Stamina', '#5eead4');
      return false;
    }
    p.stamina = Math.max(0, p.stamina - dashCost);
    p.staminaDelay = 0.55;
    const mv = inp.moveVector();
    p.dashAngle = (mv.x || mv.y) ? Math.atan2(mv.y, mv.x) : p.aim;
    p.dashCharges--;
    p.dashTimer = cfg.FRAME_DATA.dash.active / 60;
    p.invuln = Math.max(p.invuln, 0.22);
    audio.playSfx('dash');
    combat.emitBurst(G, p.x, p.y, '#5eead4', 8, 120);
    tut.notify(G, 'dodge');
    return true;
  }

  function triggerDodgeRoll() {
    const p = G.player;
    if (p.dodgeTimer > 0 || p.stamina < 16) return false;
    p.stamina -= 16;
    p.staminaDelay = 0.55;
    const mv = inp.moveVector();
    p.dodgeAngle = (mv.x || mv.y) ? Math.atan2(mv.y, mv.x) : p.aim;
    p.dodgeTimer = 0.30;
    p.dodgeGhostTimer = 0;
    p.invuln = Math.max(p.invuln, 0.28);
    audio.playSfx('dash');
    tut.notify(G, 'dodge');
    return true;
  }

  function useConsumable(key) {
    const p = G.player;
    if (!p.items[key] || p.items[key] <= 0) {
      // Empty slot: visible feedback instead of silent nothing.
      G.slotFlash = { key, at: G.time || 0 };
      const names = { potion: 'Ember Tonic', scroll: 'Storm Scroll', bomb: 'Ember Bomb', elixir: 'Elixir' };
      combat.emitFloater(G, p.x, p.y - 24, `No ${names[key] || key} left!`, '#f43f5e', true);
      combat.addLog(G, `No ${names[key] || key} left — buy supplies from Mara's shop.`, '#f43f5e');
      audio.playSfx('swing');
      return false;
    }
    if (key === 'potion' && p.hp >= p.maxHp) {
      G.slotFlash = { key, at: G.time || 0 };
      combat.emitFloater(G, p.x, p.y - 24, 'HP already full', '#94a3b8', true);
      return false;
    }
    p.items[key]--;
    if (key === 'potion') {
      const bonus = prog.powerRank(p, 'alchemist_bag') * 20;
      const healMult = chem.healMultiplier ? chem.healMultiplier(p) : 1;
      // Tonic scales with max HP so it stays relevant as floors deepen:
      // max(35, 30% of max HP), plus Alchemist Pouch bonus.
      const baseHeal = Math.max(35, Math.round(p.maxHp * 0.30));
      const heal = Math.max(12, Math.round((baseHeal + bonus) * healMult));
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      const healed = Math.round(p.hp - before);
      chem.clearDebuffs(p);
      if (bonus > 0) chem.applyStatus(p, 'might', 6);
      audio.playSfx('pickup');
      combat.emitRing(G, p.x, p.y, 56, '#4ade80', 0.34);
      combat.emitFloater(G, p.x, p.y - 20, `+${healed} HP`, '#4ade80', true);
      combat.addLog(G, `Ember Tonic: +${healed} HP (${p.items.potion} left).`, '#4ade80');
    } else if (key === 'scroll') {
      audio.playSfx('reaction');
      combat.addTrauma(G, 0.32);
      combat.emitRing(G, p.x, p.y, 175, '#c084fc', 0.38);
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 175) {
          combat.applyDamageToMonster(G, m, 36 + G.depth * 8 + (p.stats.INT || 0) * 6, { element: 'storm', knockback: 380, ignoreShield: true, applyStatus: 'shock' });
        }
      }
    } else if (key === 'bomb') {
      audio.playSfx('swing');
      G.projectiles.push({
        from: 'player', kind: 'bomb',
        x: p.x + Math.cos(p.aim) * 18, y: p.y + Math.sin(p.aim) * 18,
        vx: Math.cos(p.aim) * 360, vy: Math.sin(p.aim) * 360,
        radius: 8, dmg: 44, color: '#ff9a4d', life: 0.95,
      });
    } else if (key === 'elixir') {
      p.hp = p.maxHp;
      const st = prog.buildStats(p);
      p.resource = st.resourceMax;
      chem.clearDebuffs(p);
      chem.applyStatus(p, 'might', 10);
      chem.applyStatus(p, 'fury', 10);
      chem.applyStatus(p, 'haste', 8);
      audio.playSfx('power');
      combat.emitRing(G, p.x, p.y, 95, '#ffd166', 0.45);
      combat.emitFloater(G, p.x, p.y - 24, 'ELIXIR SURGE!', '#ffd166', true);
    }
    return true;
  }

  // ---- Interactions: Chests, Shrines, Dynamic Shop, Checkpoint, Mortal Companion Cage/Revive, Obstacles ----
  function interactNearest() {
    const p = G.player;

    // Priority 1: Revive Bleeding-Out Companion!
    if (G.companion && G.companion.active && G.companion.alive && G.companion.downed && dist(p.x, p.y, G.companion.x, G.companion.y) < 64) {
      G.companion.downed = false;
      G.companion.bleedTimer = 0;
      G.companion.hp = Math.round(G.companion.maxHp * 0.55);
      G.companion.invuln = 1.5;
      chem.clearDebuffs(G.companion);
      audio.playSfx('pickup');
      combat.emitRing(G, G.companion.x, G.companion.y, 64, '#5eead4', 0.36);
      combat.emitFloater(G, G.companion.x, G.companion.y - 24, `REVIVED ${G.companion.name.toUpperCase()}!`, '#5eead4', true);
      combat.addLog(G, `Revived ${G.companion.name} at 55% HP!`, '#5eead4');
      return true;
    }

    for (const ob of G.obstacles) {
      if (!ob.resolved && dist(p.x, p.y, ob.x, ob.y) < 68) {
        G.activeObstacle = ob;
        G.checkResult = null;
        G.mode = 'check';
        return true;
      }
    }

    for (const prop of G.props) {
      if (prop.broken || dist(p.x, p.y, prop.x, prop.y) >= 64) continue;
      if (prop.kind === 'chest' && !prop.opened) {
        prop.opened = true;
        audio.playSfx('power');
        const diff = DIFFICULTIES[G.difficulty || 'keeper'] || DIFFICULTIES.keeper;
        const gold = Math.round((G.rng.loot.int(18, 30) + G.depth * 7) * (diff.goldMult || 1));
        combat.spawnGoldDrop(G, prop.x, prop.y + 12, gold);
        combat.spawnGearDrop(G, prop.x + 18, prop.y, 'weapon', ent.rollLootWeapon(G.rng.loot, G.depth, p.stats.LUK, p));
        combat.emitRing(G, prop.x, prop.y, 64, '#ffd166', 0.36);
        combat.addLog(G, 'Opened Treasure Chest!', '#ffd166');
        if (ED.barks) ED.barks.trigger(G, 'chest');
        return true;
      }
      if (prop.kind === 'shrine' && !prop.used) {
        prop.used = true;
        p.hp = p.maxHp;
        const st = prog.buildStats(p);
        p.resource = Math.max(p.resource || 0, Math.round(st.resourceMax * 0.6));
        chem.clearDebuffs(p);
        chem.applyStatus(p, 'regen', 8);
        chem.applyStatus(p, 'ward', 12);
        if (G.companion && G.companion.active && G.companion.alive && !G.companion.downed) {
          G.companion.hp = G.companion.maxHp;
          chem.clearDebuffs(G.companion);
        }
        audio.playSfx('power');
        combat.emitRing(G, prop.x, prop.y, 90, '#5eead4', 0.42);
        combat.addLog(G, 'Shrine of Lanterns restored full HP & Ward!', '#5eead4');
        if (ED.barks) ED.barks.trigger(G, 'shrine');
        return true;
      }
      if (prop.kind === 'merchant') {
        // Refresh dynamic randomized stock on first open so Pet Evolution & Companion Salve reflect live party state
        if (!prop._stockInitialized) {
          const shopRng = rnd.makeRng((prop.stockSeed || 1337) + G.depth * 97);
          prop.stock = ent.buildMerchantStock(shopRng, G.depth, G.player, G.companion);
          prop._stockInitialized = true;
        }
        G.activeShop = prop;
        G.mode = 'shop';
        tut.notify(G, 'key');
        return true;
      }
      if (prop.kind === 'checkpoint') {
        prop.activated = true;
        p.hp = p.maxHp;
        saveCheckpoint();
        audio.playSfx('power');
        combat.emitRing(G, prop.x, prop.y, 82, '#ffd166', 0.4);
        combat.emitFloater(G, prop.x, prop.y - 24, 'CHECKPOINT SAVED', '#ffd166', true);
        combat.addLog(G, 'Checkpoint saved. Death returns you here and costs 20% of your gold — progress since this lantern is lost.', '#ffd166');
        return true;
      }
      if (prop.kind === 'cage' && !prop.opened) {
        prop.opened = true;
        if (!G.companion || (!G.companion.active && G.companion.alive !== false)) {
          const compKind = prop.companionKind || p.companionKind || 'sera';
          G.companion = ent.buildCompanion(compKind, prop.x, prop.y + 18, G.depth);
          audio.playSfx('power');
          combat.emitRing(G, prop.x, prop.y, 75, G.companion.color, 0.4);
          combat.addLog(G, `Rescued ${G.companion.name} (${G.companion.title})! Guard their life well.`, G.companion.color);
        } else {
          combat.addLog(G, 'The cage is empty — you can only lead one mortal companion.', '#94a3b8');
        }
        return true;
      }
    }

    if (G.dungeon.stairs) {
      const sp = tileToWorld(G.dungeon.stairs);
      if (dist(p.x, p.y, sp.x, sp.y) < 52) {
        if (!p.hasKey) {
          combat.emitFloater(G, sp.x, sp.y - 20, 'NEEDS BRASS KEY', '#a78bfa');
        } else {
          audio.playSfx('power');
          saveCheckpoint();
          buildFloor(G.depth + 1);
        }
        return true;
      }
    }
    if (G.trial && G.trial.active && G.trial.waveCleared && G.trial.intermission > 0.25) {
      G.trial.intermission = 0.05;
      audio.playSfx('pickup');
      return true;
    }
    return false;
  }

  function equipNearestGear() {
    const p = G.player;
    for (let i = G.loot.length - 1; i >= 0; i--) {
      const it = G.loot[i];
      if ((it.kind !== 'weapon' && it.kind !== 'armor') || dist(p.x, p.y, it.x, it.y) >= 56) continue;
      if (it.kind === 'weapon') {
        const old = p.weapon;
        p.weapon = it.payload;
        it.payload = old;
        combat.addLog(G, `Equipped ${p.weapon.name} (${p.weapon.dmg} DMG)!`, '#ffd166');
      } else {
        const old = p.armor;
        p.armor = it.payload;
        it.payload = old;
        combat.addLog(G, `Equipped ${p.armor.name} (+${p.armor.armor} ARM)!`, '#5eead4');
      }
      audio.playSfx('pickup');
      return true;
    }
    return false;
  }

  // ---- Execute Pathfinder 4-Degree Skill Check Option ----
  function resolveCheckOption(opt) {
    const ob = G.activeObstacle;
    if (!ob) return;
    const p = G.player;
    tut.notify(G, 'check');

    if (!opt.skill && opt.costType) {
      if (opt.costType === 'item') {
        if ((p.items[opt.costKey] || 0) < (opt.costAmt || 1)) {
          audio.playSfx('dice_fail');
          return;
        }
        p.items[opt.costKey] -= (opt.costAmt || 1);
      } else if (opt.costType === 'gold') {
        if (p.gold < (opt.costAmt || 22)) {
          audio.playSfx('dice_fail');
          return;
        }
        p.gold -= (opt.costAmt || 22);
      }
      ob.resolved = true;
      const goldBase = 16 + G.depth * 7;
      if (ob.kind === 'rune_seal') {
        p.hp = p.maxHp;
        chem.applyStatus(p, 'ward', 12);
      } else {
        combat.spawnGoldDrop(G, ob.x, ob.y, goldBase);
        combat.spawnGearDrop(G, ob.x + 16, ob.y, 'weapon', ent.rollLootWeapon(G.rng.loot, G.depth, p.stats.LUK + 1, p));
      }
      audio.playSfx('power');
      G.checkResult = {
        roll: null,
        degreeLabel: 'RESOURCE BREACH',
        color: '#ffd166',
        summary: 'Your expended supplies cleanly overcome the obstacle — full cache unlocked without risking a fumble.',
      };
      return;
    }

    const res = prog.rollCheck(G.rng.combat, p, opt.skill, opt.dc);
    ob.resolved = true;
    const goldBase = 20 + G.depth * 8;

    let summary = '';
    if (res.degree === 'critSuccess') {
      audio.playSfx('power');
      combat.spawnGoldDrop(G, ob.x, ob.y, goldBase * 2);
      combat.spawnGearDrop(G, ob.x + 18, ob.y, 'skillbook', { name: 'Skillbook' });
      chem.applyStatus(p, 'might', 10);
      chem.applyStatus(p, 'fury', 10);
      summary = `Masterful! Double gold (${goldBase * 2}g), a Skillbook, plus Might & Fury buffs.`;
    } else if (res.degree === 'success') {
      audio.playSfx('dice_pass');
      combat.spawnGoldDrop(G, ob.x, ob.y, goldBase);
      if (ob.kind === 'rune_seal') {
        p.hp = p.maxHp;
        chem.applyStatus(p, 'ward', 10);
      } else {
        combat.spawnGearDrop(G, ob.x + 16, ob.y, 'weapon', ent.rollLootWeapon(G.rng.loot, G.depth, p.stats.LUK + 1, p));
      }
      summary = `Clean execution! Claimed ${goldBase}g and hidden treasure.`;
    } else if (res.degree === 'failure') {
      audio.playSfx('dice_fail');
      combat.spawnGoldDrop(G, ob.x, ob.y, Math.round(goldBase * 0.45));
      p.stamina = Math.max(0, p.stamina - 18);
      summary = 'The obstacle resists — you pry free a smaller cache at the cost of stamina.';
    } else {
      audio.playSfx('dice_fail');
      const recoil = Math.max(6, Math.round(p.maxHp * 0.10));
      p.hp = Math.max(1, p.hp - recoil);
      chem.applyStatus(p, 'slow', 4);
      combat.spawnGoldDrop(G, ob.x, ob.y, Math.round(goldBase * 0.3));
      summary = `Snapped under pressure! Lost ${recoil} HP & briefly Chilled, yet the cache still cracks open.`;
    }

    G.checkResult = {
      roll: res.roll,
      bonus: res.bonus,
      total: res.total,
      dc: res.dc,
      degreeLabel: res.meta.label,
      color: res.meta.color,
      summary,
    };
  }

  // ---- 6 Evolving Spirit Pets & 5 Mortal Companions AI (Balanced, Engaged-Nearby, Bleed-Out & Permadeath) ----
  function updateAllies(dt) {
    const p = G.player;
    const pet = G.pet;
    if (pet) {
      const tier = Math.max(1, Math.min(MAX_PET_TIER || 3, pet.tier || p.petTier || 1));
      pet.tier = tier;
      pet.cooldown = Math.max(0, pet.cooldown - dt);
      const targetX = p.x - Math.cos(p.aim) * 34;
      const targetY = p.y - Math.sin(p.aim) * 34;
      const d = dist(pet.x, pet.y, targetX, targetY);
      if (d > 14) {
        pet.x += (targetX - pet.x) * Math.min(1, dt * 5.2);
        pet.y += (targetY - pet.y) * Math.min(1, dt * 5.2);
      }
      if (pet.cooldown <= 0) {
        // Pets only engage alerted threats within 175px of the player (no off-screen solo clearing!)
        let foe = null, bestD = 175;
        for (const m of G.monsters) {
          if (m.hp > 0 && m.alert && dist(p.x, p.y, m.x, m.y) < 210) {
            const dm = dist(pet.x, pet.y, m.x, m.y);
            if (dm < bestD) { bestD = dm; foe = m; }
          }
        }
        if (foe) {
          pet.cooldown = Math.max(1.75, 2.85 - (tier - 1) * 0.38);
          const baseDmg = 5 + G.depth * 2 + tier * 2;
          if (pet.kind === 'fox') {
            combat.applyDamageToMonster(G, foe, baseDmg, {
              srcX: pet.x, srcY: pet.y, element: 'ember', applyStatus: 'burn', knockback: 90, fromAlly: true, noChain: true,
            });
          } else if (pet.kind === 'wisp') {
            G.bolts.push({ ax: pet.x, ay: pet.y, bx: foe.x, by: foe.y, life: 0.16, color: '#c4a8ff' });
            combat.applyDamageToMonster(G, foe, baseDmg - 1, {
              srcX: pet.x, srcY: pet.y, element: 'storm', applyStatus: 'shock', knockback: 60, fromAlly: true, noChain: true,
            });
            if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1 + tier);
          } else if (pet.kind === 'golem') {
            combat.emitRing(G, pet.x, pet.y, 68, '#94a3b8', 0.26);
            combat.applyDamageToMonster(G, foe, baseDmg + 1, {
              srcX: pet.x, srcY: pet.y, element: 'ember', applyStatus: tier >= 2 ? 'stunned' : null, knockback: 220, fromAlly: true, noChain: true,
            });
          } else if (pet.kind === 'owl') {
            G.bolts.push({ ax: pet.x, ay: pet.y, bx: foe.x, by: foe.y, life: 0.14, color: '#67e8f9' });
            combat.applyDamageToMonster(G, foe, baseDmg, {
              srcX: pet.x, srcY: pet.y, element: 'frost', applyStatus: 'slow', knockback: 75, fromAlly: true, noChain: true,
            });
          } else if (pet.kind === 'wyrm') {
            G.bolts.push({ ax: pet.x, ay: pet.y, bx: foe.x, by: foe.y, life: 0.18, color: '#818cf8' });
            combat.applyDamageToMonster(G, foe, baseDmg, {
              srcX: pet.x, srcY: pet.y, element: 'storm', applyStatus: 'curse', knockback: 70, fromAlly: true, noChain: true,
            });
          } else if (pet.kind === 'scarab') {
            combat.emitRing(G, foe.x, foe.y, 38, '#ffd166', 0.22);
            combat.applyDamageToMonster(G, foe, baseDmg + 1, {
              srcX: pet.x, srcY: pet.y, element: 'ember', applyStatus: 'bleed', knockback: 110, fromAlly: true, noChain: true,
            });
          }
        }
      }
    }

    // Mortal Companion AI, Status Tick, 20-Second Bleed-Out & Permadeath
    const comp = G.companion;
    if (!comp || !comp.active || comp.alive === false) return;

    comp.hitFlash = Math.max(0, (comp.hitFlash || 0) - dt);
    comp.invuln = Math.max(0, (comp.invuln || 0) - dt);

    // Bleed-Out State: 20s countdown — reach them & press [E] to revive, or lose them permanently!
    if (comp.downed) {
      comp.bleedTimer = Math.max(0, (comp.bleedTimer || 0) - dt);
      if (comp.bleedTimer <= 0) {
        comp.alive = false;
        comp.active = false;
        comp.downed = false;
        comp.keepsakePos = { x: comp.x, y: comp.y };
        audio.playSfx('hurt');
        combat.emitRing(G, comp.x, comp.y, 92, '#f43f5e', 0.55);
        combat.emitFloater(G, comp.x, comp.y - 26, `${(comp.name || 'ALLY').toUpperCase()} FALLEN`, '#f43f5e', true);
        combat.addLog(G, `${comp.name || 'Companion'} has fallen permanently. A Lantern Keepsake remains.`, '#f43f5e');
      }
      return;
    }

    // Knockback velocity decay
    if (Math.hypot(comp.vx || 0, comp.vy || 0) > 8) {
      moveActor(G.dungeon, comp, (comp.vx || 0) * dt, (comp.vy || 0) * dt);
      const drag = Math.exp(-9 * dt);
      comp.vx *= drag;
      comp.vy *= drag;
    }

    // Tick companion lingering debuffs (Burn, Poison, Bleed, Chill, Frozen, Shock, Curse)
    chem.tickStatuses(comp, dt, {
      onDot: (actor, dmg, id, color) => {
        actor.hp -= dmg;
        actor.restTimer = 0;
        actor.resting = false;
        combat.emitFloater(G, actor.x, actor.y - 16, `-${dmg}`, color);
        if (actor.hp <= 0) {
          actor.hp = 0;
          actor.downed = true;
          actor.bleedTimer = actor.maxBleedTimer || 20;
          combat.emitRing(G, actor.x, actor.y, 82, '#f43f5e', 0.45);
          combat.addLog(G, `${actor.name} collapsed from ${id}! Revive within 20s [E]!`, '#f43f5e');
        }
      },
      onHeal: (actor, amt) => {
        actor.hp = Math.min(actor.maxHp, actor.hp + amt);
      },
    });
    if (comp.downed) return;

    // Bram Rune-Cleric periodic gentle mending pulse
    if (comp.healAura) {
      comp.healCd = (comp.healCd || 4.0) - dt;
      if (comp.healCd <= 0) {
        comp.healCd = 5.5;
        if (p.hp < p.maxHp && dist(comp.x, comp.y, p.x, p.y) < 170) {
          p.hp = Math.min(p.maxHp, p.hp + comp.healAura);
          combat.emitRing(G, p.x, p.y, 38, '#4ade80', 0.25);
        }
        if (comp.hp < comp.maxHp) comp.hp = Math.min(comp.maxHp, comp.hp + comp.healAura);
      }
    }

    if (chem.hasStatus(comp, 'stunned') || chem.hasStatus(comp, 'frozen')) return;

    const prevCx = comp.x;
    const prevCy = comp.y;
    comp.cooldown = Math.max(0, (comp.cooldown || 0) - dt);
    const spd = (comp.speed || 165) * chem.speedMultiplier(comp);
    const distFromP = dist(comp.x, comp.y, p.x, p.y);

    // Companions stay near the player and only engage alerted threats within 230px of the player!
    let foe = null, bestD = 230;
    let nearestEnemyDist = Infinity;
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const dm = dist(comp.x, comp.y, m.x, m.y);
      if (dm < nearestEnemyDist) nearestEnemyDist = dm;
      if (distFromP < 260 && m.alert && dist(p.x, p.y, m.x, m.y) < 250 && dm < bestD) {
        bestD = dm;
        foe = m;
      }
    }

    if (foe) {
      comp.restTimer = 0;
      comp.resting = false;
      const a = angleTo(comp.x, comp.y, foe.x, foe.y);
      comp.facing = a;
      const desiredR = comp.ranged ? Math.max(95, (comp.range || 170) - 24) : (comp.range || 52) - 10;
      if (bestD > desiredR) {
        moveActor(G.dungeon, comp, Math.cos(a) * spd * dt, Math.sin(a) * spd * dt);
      } else if (comp.ranged && bestD < 82) {
        moveActor(G.dungeon, comp, -Math.cos(a) * spd * 0.75 * dt, -Math.sin(a) * spd * 0.75 * dt);
      }
      if (bestD <= (comp.range || 56) + foe.radius && comp.cooldown <= 0) {
        comp.cooldown = comp.cd || 1.4;
        const dmg = Math.round((comp.dmgBase || 9) + G.depth * 1.4);
        if (comp.ranged) {
          G.projectiles.push({
            from: 'ally',
            kind: comp.weapon === 'bow' ? 'arrow' : 'bolt',
            x: comp.x + Math.cos(a) * 14,
            y: comp.y + Math.sin(a) * 14,
            vx: Math.cos(a) * 480,
            vy: Math.sin(a) * 480,
            radius: 5.5,
            dmg,
            element: comp.element || 'storm',
            color: comp.color || '#4ade80',
            life: 0.65,
            maxDist: (comp.range || 175) + 45,
            traveled: 0,
            applyStatus: comp.status,
            altStatus: comp.altStatus,
          });
        } else {
          combat.applyDamageToMonster(G, foe, dmg, {
            srcX: comp.x, srcY: comp.y,
            element: comp.element || 'frost',
            applyStatus: comp.status,
            altStatus: comp.altStatus,
            knockback: 155,
            fromAlly: true,
            noChain: true,
          });
        }
      }
    } else if (distFromP > 54) {
      const a = angleTo(comp.x, comp.y, p.x, p.y);
      comp.facing = a;
      moveActor(G.dungeon, comp, Math.cos(a) * Math.min(200, spd * 1.1) * dt, Math.sin(a) * Math.min(200, spd * 1.1) * dt);
    }

    // Companion Out-of-Combat Rest Regeneration:
    // When standing still and far from enemies (>= 270px), companion catches breath & regens HP!
    const movedDist = Math.hypot(comp.x - prevCx, comp.y - prevCy);
    const farFromEnemies = nearestEnemyDist >= 270;
    const isStill = movedDist < 1.2 && !p.isMoving;
    const hasHarmfulDot = chem.hasStatus(comp, 'burn') || chem.hasStatus(comp, 'poison') || chem.hasStatus(comp, 'bleed');
    if (comp.hp < comp.maxHp && farFromEnemies && isStill && !foe && !hasHarmfulDot) {
      comp.restTimer = (comp.restTimer || 0) + dt;
      if (comp.restTimer >= 2.2) {
        comp.resting = true;
        comp.restTick = (comp.restTick || 0) + dt;
        if (comp.restTick >= 0.5) {
          comp.restTick = 0;
          const healAmt = Math.max(3, Math.round(comp.maxHp * 0.04));
          comp.hp = Math.min(comp.maxHp, comp.hp + healAmt);
          combat.emitBurst(G, comp.x, comp.y - 6, '#4ade80', 3, 42);
          if (Math.floor(comp.restTimer * 2) % 2 === 0) {
            combat.emitFloater(G, comp.x, comp.y - 20, `+${healAmt}`, '#4ade80');
          }
        }
      }
    } else {
      comp.restTimer = 0;
      comp.restTick = 0;
      comp.resting = false;
    }
  }

  // ---- Fixed-Timestep Simulation Step ----
  function stepSim(dt) {
    G.time += dt;
    tut.tick(G, dt);

    if (G.mode === 'title' || G.mode === 'charselect') {
      const sp = tileToWorld(G.dungeon.start);
      G.cam.x = sp.x - 190 + Math.cos(G.time * 0.22) * 20;
      G.cam.y = sp.y + Math.sin(G.time * 0.18) * 14;
      combat.updateFx(G, dt);
      return;
    }

    if (G.mode !== 'playing') return;

    if (G.hitstop > 0) {
      G.hitstop -= dt;
      combat.updateFx(G, dt * 0.35);
      return;
    }

    const simDt = G.slowMo > 0 ? dt * 0.35 : dt;
    if (G.slowMo > 0) G.slowMo = Math.max(0, G.slowMo - dt);

    const p = G.player;
    const st = prog.buildStats(p);
    p.maxHp = st.maxHp;
    p.maxStamina = st.maxStamina;
    p.invuln = Math.max(0, p.invuln - simDt);
    p.hitFlash = Math.max(0, p.hitFlash - simDt);

    if (!p.skillCd) p.skillCd = { q: 0, r: 0 };
    if (p.skillCd.q > 0) p.skillCd.q = Math.max(0, p.skillCd.q - simDt);
    if (p.skillCd.r > 0) p.skillCd.r = Math.max(0, p.skillCd.r - simDt);
    if (st.resourceRegen !== 0) {
      p.resource = Math.max(0, Math.min(st.resourceMax, (p.resource || 0) + st.resourceRegen * simDt));
    }

    const maxDash = prog.maxDashCharges(p);
    if (p.dashCharges < maxDash) {
      p.dashRecharge += simDt;
      const cd = Math.max(1.0, 2.2 - prog.powerRank(p, 'phantom_step') * 0.35);
      if (p.dashRecharge >= cd) {
        p.dashRecharge = 0;
        p.dashCharges++;
      }
    }

    if (p.staminaDelay > 0) p.staminaDelay -= simDt;
    else p.stamina = Math.min(p.maxStamina, p.stamina + st.staminaRegen * (chem.hasStatus(p, 'haste') ? 1.25 : 1) * simDt);

    // Tick player lingering statuses (fixed canonical 'burn'!)
    chem.tickStatuses(p, simDt, {
      dotScale: prog.dotScale(p),
      onDot: (actor, dmg, id, color) => {
        const finalDot = (id === 'burn' && st.burnResist) ? Math.max(1, Math.round(dmg * st.burnResist)) : dmg;
        actor.hp = Math.max(1, actor.hp - finalDot);
        combat.emitFloater(G, actor.x, actor.y - 18, `-${finalDot}`, color);
      },
      onHeal: (actor, amt) => {
        actor.hp = Math.min(actor.maxHp, actor.hp + amt);
      },
    });

    const zoom = (ED.world && ED.world.WORLD_ZOOM) || 1;
    const worldMx = G.cam.x + (inp.input.mouse.x - VIEW_W / 2) / zoom;
    const worldMy = G.cam.y + (inp.input.mouse.y - VIEW_H / 2) / zoom;
    p.aim = angleTo(p.x, p.y, worldMx, worldMy);

    p.sneaking = (inp.input.keys.has('x') || inp.input.keys.has('control')) && p.dashTimer <= 0 && p.dodgeTimer <= 0;
    if (p.sneaking) tut.notify(G, 'sneak');

    if (inp.consumeVerb('dash', G.time, INPUT_BUFFER)) triggerDash();
    if (inp.consumeVerb('dodge', G.time, INPUT_BUFFER)) triggerDodgeRoll();
    if (inp.consumeVerb('skillQ', G.time, INPUT_BUFFER)) combat.castClassSkill(G, 'q');
    if (inp.consumeVerb('skillR', G.time, INPUT_BUFFER)) combat.castClassSkill(G, 'r');
    if (inp.consumeVerb('heavy', G.time, INPUT_BUFFER) || inp.input.mouse.rightDown) {
      combat.startAttack(G, 'heavy');
    } else if (inp.consumeVerb('swing', G.time, INPUT_BUFFER) || inp.input.mouse.down) {
      combat.startAttack(G, 'fast');
    }

    const prevX = p.x, prevY = p.y;
    if (p.dashTimer > 0) {
      p.dashTimer -= simDt;
      moveActor(G.dungeon, p, Math.cos(p.dashAngle) * cfg.FRAME_DATA.dash.speed * simDt, Math.sin(p.dashAngle) * cfg.FRAME_DATA.dash.speed * simDt);
    } else if (p.dodgeTimer > 0) {
      p.dodgeTimer -= simDt;
      p.dodgeGhostTimer -= simDt;
      if (p.dodgeGhostTimer <= 0) {
        p.dodgeGhostTimer = 0.06;
        combat.emitRollGhost(G, p.x, p.y, Math.cos(p.aim) < 0 ? -1 : 1, '#5eead4');
      }
      moveActor(G.dungeon, p, Math.cos(p.dodgeAngle) * 390 * simDt, Math.sin(p.dodgeAngle) * 390 * simDt);
    } else {
      const mv = inp.moveVector();
      p.isMoving = !!(mv.x || mv.y);
      const speed = st.moveSpeed * chem.speedMultiplier(p) * (p.sneaking ? 0.58 : 1);
      const accel = 1 - Math.exp(-20 * simDt);
      p.moveVx = (p.moveVx || 0) + (mv.x * speed - (p.moveVx || 0)) * accel;
      p.moveVy = (p.moveVy || 0) + (mv.y * speed - (p.moveVy || 0)) * accel;
      moveActor(G.dungeon, p, (p.moveVx + p.vx) * simDt, (p.moveVy + p.vy) * simDt);
      const drag = Math.exp(-9 * simDt);
      p.vx *= drag; p.vy *= drag;
    }

    const moved = Math.hypot(p.x - prevX, p.y - prevY);
    if (moved > 0.2) {
      tut.notify(G, 'move', moved);
      revealFog(G.dungeon, p.x, p.y, currentFovRadius());
      p.stepTimer = (p.stepTimer || 0) + simDt;
      if (p.stepTimer > 0.26 && !p.sneaking && p.dashTimer <= 0) {
        p.stepTimer = 0;
        const th = cfg.themeForDepth ? cfg.themeForDepth(G.depth) : (cfg.THEMES[Math.min(cfg.THEMES.length - 1, Math.max(1, G.depth))] || cfg.THEMES[1]);
        combat.emitBurst(G, p.x, p.y + 12, th.emberA || '#cbd5e1', 2, 26);
      }
    }

    // Rebalanced Orbiting Lantern Wards (1/2/3 motes, close-range, non-crit, 0.95s ICD — no passive room wipe!)
    const wardRank = prog.powerRank(p, 'twin_lantern');
    if (wardRank > 0) {
      const motes = Math.min(3, wardRank);
      for (let i = 0; i < motes; i++) {
        const a = G.time * 3.1 + (i / motes) * Math.PI * 2;
        const mx = p.x + Math.cos(a) * 32;
        const my = p.y + Math.sin(a) * 22;
        for (const m of G.monsters) {
          if (m.hp > 0 && (!m._moteCd || G.time > m._moteCd) && dist(mx, my, m.x, m.y) < m.radius + 7) {
            m._moteCd = G.time + 0.95;
            combat.applyDamageToMonster(G, m, 5 + wardRank * 3, {
              srcX: mx, srcY: my, element: 'ember', knockback: 60, hitstop: 0, fromMote: true, fromAlly: true, noChain: true,
            });
          }
        }
      }
    }

    combat.updatePlayerAttack(G, simDt);
    combat.updateMonsters(G, simDt);
    if (ED.barks) ED.barks.tick(G, simDt);
    // Boss/key-bearer intro framing, once per monster.
    for (const m of G.monsters) {
      if (m.hp <= 0 || !(m.boss || m.keyBearer || m.kind === 'warden') || m._engageBanner) continue;
      if (m.alert || dist(p.x, p.y, m.x, m.y) < 380) {
        m._engageBanner = true;
        if (ED.barks) {
          ED.barks.showBanner(G, `⚔ ${(m.name || 'Guardian').toUpperCase()}`,
            m.kind === 'warden' ? 'Final Boss · 12/12' : m.boss ? `Floor Boss ${m.bossIndex || ''}/12 · holds the Brass Key` : 'Key Bearer · holds the Brass Key',
            m.color || '#ffd166');
          ED.barks.trigger(G, 'bossEngage');
        }
        audio.playSfx('boss');
      }
    }
    combat.updateProjectiles(G, simDt);
    updateAllies(simDt);

    const actors = [p, ...G.monsters.filter((m) => m.hp > 0)];
    if (G.companion && G.companion.active && G.companion.alive && !G.companion.downed) actors.push(G.companion);
    separateActors(G.dungeon, actors);

    // Interactive Elemental & Biome Hazard Surfaces (Canonical 'burn' + Mortal Companion hazard vulnerability!)
    if (p.hazardTick > 0) p.hazardTick -= simDt;
    const comp = G.companion && G.companion.active && G.companion.alive && !G.companion.downed ? G.companion : null;
    if (comp && comp.hazardTick > 0) comp.hazardTick -= simDt;

    if (G.dungeon.surfaces && G.dungeon.surfaces.length) {
      for (const surf of G.dungeon.surfaces) {
        for (const m of G.monsters) {
          if (m.hp <= 0) continue;
          const nx = (m.x - surf.x) / surf.rx;
          const ny = (m.y - surf.y) / surf.ry;
          if (nx * nx + ny * ny <= 1) {
            if (surf.kind === 'water' || surf.kind === 'bog') {
              m.envState = 'wet';
              m.envTimer = 4.5;
            } else if (surf.kind === 'oil') {
              m.envState = 'oiled';
              m.envTimer = 4.5;
            } else if (surf.kind === 'lava' && m.race !== 'demon' && !chem.hasStatus(m, 'burn')) {
              chem.applyStatus(m, 'burn', 2.8);
            }
          }
        }
        if (p.dashTimer <= 0 && p.dodgeTimer <= 0 && p.hazardTick <= 0) {
          const pnx = (p.x - surf.x) / surf.rx;
          const pny = (p.y - surf.y) / surf.ry;
          if (pnx * pnx + pny * pny <= 0.88) {
            if (surf.kind === 'lava') {
              p.hazardTick = 0.75;
              const lavaDmg = Math.max(3, Math.round((8 + G.depth * 2) * (st.burnResist || 1)));
              combat.damagePlayer(G, lavaDmg, surf.x, surf.y, 'burn');
            } else if (surf.kind === 'bog') {
              p.hazardTick = 1.1;
              chem.applyStatus(p, 'poison', 3.5);
              combat.emitFloater(G, p.x, p.y - 20, 'TOXIC BOG', '#84cc16');
            }
          }
        }
        if (comp && (comp.hazardTick || 0) <= 0) {
          const cnx = (comp.x - surf.x) / surf.rx;
          const cny = (comp.y - surf.y) / surf.ry;
          if (cnx * cnx + cny * cny <= 0.88) {
            if (surf.kind === 'lava') {
              comp.hazardTick = 0.9;
              combat.damageCompanion(G, 6 + G.depth * 2, surf.x, surf.y, 'burn');
            } else if (surf.kind === 'bog') {
              comp.hazardTick = 1.3;
              chem.applyStatus(comp, 'poison', 3.2);
            }
          }
        }
      }
    }

    // Traps check
    for (const tr of G.traps) {
      if (tr.disarmed) continue;
      if (tr.cooldown > 0) { tr.cooldown -= simDt; continue; }
      if (dist(p.x, p.y, tr.x, tr.y) < tr.radius + p.radius * 0.5) {
        tr.cooldown = 2.4;
        if (G.rng.combat.chance(prog.trapAvoidChance(p))) {
          combat.emitFloater(G, p.x, p.y - 20, 'LUK EVADE!', '#ffd166');
        } else {
          const stId = tr.kind === 'frost' ? 'slow' : tr.kind === 'dart' ? 'poison' : 'bleed';
          combat.damagePlayer(G, 10 + G.depth * 3, tr.x, tr.y, stId);
        }
      }
    }

    // Loot auto-pickup (Fox pet scales magnet radius with Evolution Tier 1-3!)
    const magnetR = G.pet && G.pet.kind === 'fox' ? (95 + (G.pet.tier || 1) * 25) : 54;
    for (let i = G.loot.length - 1; i >= 0; i--) {
      const it = G.loot[i];
      const d = dist(p.x, p.y, it.x, it.y);
      if (it.kind === 'gold' && d < magnetR && d > 18) {
        const a = angleTo(it.x, it.y, p.x, p.y);
        it.x += Math.cos(a) * 260 * simDt;
        it.y += Math.sin(a) * 260 * simDt;
      }
      if (d > 26) continue;
      if (it.kind === 'gold') {
        p.gold += it.amount;
        audio.playSfx('coin');
        combat.emitFloater(G, it.x, it.y, `+${it.amount}g`, '#ffd166');
        tut.notify(G, 'gold');
        G.loot.splice(i, 1);
      } else if (it.kind === 'key') {
        p.hasKey = true;
        audio.playSfx('power');
        combat.emitRing(G, p.x, p.y, 70, '#ffd166', 0.4);
        combat.addLog(G, 'Brass Key claimed! Descend the stairs.', '#ffd166');
        G.loot.splice(i, 1);
      } else if (it.kind === 'heart') {
        audio.playSfx('power');
        G.mode = 'victory';
        syncState('victory');
        G.loot.splice(i, 1);
      } else if (it.kind === 'skillbook') {
        p.statPoints++;
        combat.grantXp(G, 35);
        audio.playSfx('power');
        combat.emitFloater(G, p.x, p.y - 22, '+1 STAT POINT!', '#c084fc', true);
        G.loot.splice(i, 1);
      } else if (it.kind === 'pet_bond') {
        bondSpiritPet(it.payload || p.petKind || 'fox');
        G.loot.splice(i, 1);
      } else if (it.kind === 'item') {
        p.items[it.payload] = (p.items[it.payload] || 0) + 1;
        audio.playSfx('pickup');
        combat.emitFloater(G, it.x, it.y, `+1 ${cfg.ITEMS[it.payload].name}`, cfg.ITEMS[it.payload].color);
        G.loot.splice(i, 1);
      }
    }

    updateWardenTrial(simDt);
    G.nearHint = computeNearHint();
    combat.updateFx(G, simDt);
    world.updateCamera(G, simDt);

    const hasBoss = G.monsters.some((m) => m.kind === 'warden' && m.hp > 0);
    audio.updateBgm(simDt, G.director.pacing.intensity, hasBoss);
  }

  function updateWardenTrial(dt) {
    const tr = G.trial;
    if (!tr || !tr.active || tr.bossSpawned) return;
    const anyAlive = G.monsters.some((m) => m.hp > 0);
    if (!anyAlive && !tr.waveCleared) {
      tr.waveCleared = true;
      tr.intermission = tr.wave >= 3 ? 6.5 : 5.5;
      const rewards = ent.buildWardenTrialRewards(G.rng.loot, G.dungeon, tr.wave, G.player);
      G.loot.push(...rewards);
      const p = G.player;
      const healAmt = tr.wave >= 3 ? p.maxHp : (tr.wave === 2 ? 35 : 25);
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      p.stamina = p.maxStamina;
      audio.playSfx('power');
      combat.emitRing(G, p.x, p.y, 120, '#ffd166', 0.55);
      combat.emitFloater(G, p.x, p.y - 30, `WAVE ${tr.wave} CLEARED!`, '#ffd166', true);
      combat.addLog(
        G,
        tr.wave >= 3
          ? 'All 3 Vanguard waves defeated! Claim your Legendary relics — THE WARDEN awakens!'
          : `Wave ${tr.wave}/3 cleared! Relic cache dropped in center arena.`,
        '#ffd166'
      );
    } else if (tr.waveCleared) {
      tr.intermission -= dt;
      if (tr.intermission <= 0) {
        tr.wave++;
        tr.waveCleared = false;
        const nextFoes = ent.buildWardenTrialWave(G.rng.floor, G.dungeon, tr.wave, G.player, G.difficulty || 'keeper');
        G.monsters = G.monsters.filter((m) => m.hp > 0).concat(nextFoes);
        if (tr.wave >= 4) {
          tr.bossSpawned = true;
          combat.addTrauma(G, 0.55);
          combat.emitRing(G, G.player.x, G.player.y, 160, '#f43f5e', 0.65);
          combat.emitFloater(G, G.player.x, G.player.y - 32, 'THE WARDEN DESCENDS!', '#f43f5e', true);
          combat.addLog(G, 'THE WARDEN has entered the Obsidian Sanctum!', '#f43f5e');
        } else {
          combat.emitFloater(G, G.player.x, G.player.y - 28, `WAVE ${tr.wave}/3!`, '#ffd166', true);
          combat.addLog(G, `Warden Trial — Wave ${tr.wave}/3 begins!`, '#ffd166');
        }
        audio.playSfx('power');
      }
    }
  }

  function computeNearHint() {
    const p = G.player;
    if (G.companion && G.companion.active && G.companion.alive && G.companion.downed && dist(p.x, p.y, G.companion.x, G.companion.y) < 70) {
      return `[E] REVIVE ${G.companion.name.toUpperCase()} (${Math.ceil(G.companion.bleedTimer)}s left!)`;
    }
    for (const ob of G.obstacles) {
      if (!ob.resolved && dist(p.x, p.y, ob.x, ob.y) < 68) {
        return `[E] Inspect ${prog.obstacleSolutions(ob.kind, G.depth).title} (Pathfinder d20 Check)`;
      }
    }
    for (const prop of G.props) {
      if (prop.broken || dist(p.x, p.y, prop.x, prop.y) >= 64) continue;
      if (prop.kind === 'chest' && !prop.opened) return '[E] Open Treasure Chest';
      if (prop.kind === 'shrine' && !prop.used) return '[E] Pray at Lantern Shrine (Full HP + Ward)';
      if (prop.kind === 'merchant') return "[E] Trade at Mara's Lantern Stall";
      if (prop.kind === 'checkpoint' && !prop.activated) return '[E] Light Checkpoint & Save';
      if (prop.kind === 'cage' && !prop.opened) {
        const ck = prop.companionKind || p.companionKind || 'sera';
        const cDef = COMPANION_KINDS[ck] || COMPANION_KINDS.sera;
        return `[E] Rescue ${cDef.name} (${cDef.title})`;
      }
    }
    for (const it of G.loot) {
      if ((it.kind === 'weapon' || it.kind === 'armor') && dist(p.x, p.y, it.x, it.y) < 56) {
        return `[F] Equip ${it.payload.name} (${it.kind === 'weapon' ? `${it.payload.dmg} DMG` : `+${it.payload.armor} ARM`})`;
      }
    }
    if (G.dungeon.stairs) {
      const sp = tileToWorld(G.dungeon.stairs);
      if (dist(p.x, p.y, sp.x, sp.y) < 52) {
        return p.hasKey ? '[E] Descend to Next Floor' : 'Locked Stairs — Defeat the Gilded Guardian for the Brass Key';
      }
    }
    if (G.trial && G.trial.active && G.trial.waveCleared && G.trial.intermission > 0.25) {
      return G.trial.wave >= 3
        ? '[E] Summon THE WARDEN Now (or finish equipping relics)'
        : `[E] Start Wave ${G.trial.wave + 1} Early`;
    }
    return '';
  }

  // Dialogue safety: the sim already halts in every modal mode
  // (check/shop/power/stats/pack/paused), so nothing can damage the hero
  // while a modal is open. On close, grant 1s of invulnerability so an
  // enemy mid-swing beside the hero cannot land a free hit before the
  // player can react. A 4s re-grant cooldown stops pause/pack spam from
  // farming invulnerability.
  function resumePlaying() {
    const wasModal = G.mode !== 'playing';
    G.mode = 'playing';
    syncState('playing');
    if (wasModal && G.player && G.time - (G._modalGraceAt || -Infinity) >= 4) {
      G._modalGraceAt = G.time;
      G.player.invuln = Math.max(G.player.invuln || 0, 1.0);
    }
  }

  // ---- Input Handlers ----
  function handleUiActionInner(action, payload) {
    audio.unlock();
    if (action === 'open_charselect') {
      G.titleOptionsOpen = false;
      if (!G.charSelect) G.charSelect = makeCharSelectFromPreset('kaelen');
      G.charSelect.step = 0;
      G.mode = 'charselect';
      syncState('charselect');
    } else if (action === 'select_preset') {
      const prevStep = (G.charSelect && G.charSelect.step) || 0;
      G.charSelect = makeCharSelectFromPreset(payload);
      G.charSelect.step = prevStep;
      G.selectedRace = G.charSelect.raceId;
      G.selectedClass = G.charSelect.classId;
      G.selectedPet = resolveAlliesForBuild(G.charSelect.raceId, G.charSelect.classId).petKind;
      audio.playSfx('pickup');
    } else if (action === 'cs_cycle_preset') {
      if (PREMADE_HEROES && PREMADE_HEROES.length && G.charSelect) {
        const curIdx = Math.max(0, PREMADE_HEROES.findIndex((h) => h.id === G.charSelect.presetId));
        const nextIdx = (curIdx + (payload || 1) + PREMADE_HEROES.length) % PREMADE_HEROES.length;
        handleUiAction('select_preset', PREMADE_HEROES[nextIdx].id);
      }
    } else if (action === 'cs_set_step') {
      if (G.charSelect) {
        G.charSelect.step = Math.max(0, Math.min(4, Number(payload) || 0));
        audio.playSfx('pickup');
      }
    } else if (action === 'cs_next_step') {
      if (G.charSelect) {
        if ((G.charSelect.step || 0) < 4) {
          G.charSelect.step = (G.charSelect.step || 0) + 1;
          audio.playSfx('pickup');
        } else {
          startRun(G.selectedMode || 'explore');
        }
      }
    } else if (action === 'cs_prev_step') {
      if (G.charSelect) {
        if ((G.charSelect.step || 0) > 0) {
          G.charSelect.step = (G.charSelect.step || 0) - 1;
          audio.playSfx('pickup');
        } else {
          G.mode = 'title';
          syncState('title');
        }
      }
    } else if (action === 'cs_select_race') {
      if (RACES[payload] && G.charSelect) {
        G.charSelect.raceId = payload;
        G.selectedRace = payload;
        G.selectedPet = resolveAlliesForBuild(G.charSelect.raceId, G.charSelect.classId).petKind;
        audio.playSfx('pickup');
      }
    } else if (action === 'cs_select_class') {
      if (CLASSES[payload] && G.charSelect) {
        const cls = CLASSES[payload];
        const preset = PREMADE_HEROES && PREMADE_HEROES.find((h) => h.id === G.charSelect.presetId);
        G.charSelect.classId = payload;
        G.charSelect.starterWeapon = (preset && preset.classId === payload && preset.starterWeapon)
          ? { ...preset.starterWeapon }
          : null;
        G.charSelect.selectedSkills = {
          q: cls.skills.q.id,
          r: cls.skills.r.id,
        };
        G.selectedClass = payload;
        G.selectedPet = resolveAlliesForBuild(G.charSelect.raceId, G.charSelect.classId).petKind;
        audio.playSfx('pickup');
      }
    } else if (action === 'cs_select_skill') {
      if (G.charSelect && payload && payload.slot && payload.skillId) {
        G.charSelect.selectedSkills[payload.slot] = payload.skillId;
        audio.playSfx('pickup');
      }
    } else if (action === 'cs_stat_inc') {
      const cs = G.charSelect;
      if (cs && cs.bonusPointsLeft > 0) {
        const preview = getCharSelectPreviewPlayer(cs);
        if ((preview.stats[payload] || 0) < (STAT_CAP || 10)) {
          cs.bonusStats[payload] = (cs.bonusStats[payload] || 0) + 1;
          cs.bonusPointsLeft--;
          audio.playSfx('pickup');
        }
      }
    } else if (action === 'cs_stat_dec') {
      const cs = G.charSelect;
      if (cs && (cs.bonusStats[payload] || 0) > 0) {
        cs.bonusStats[payload]--;
        cs.bonusPointsLeft++;
        audio.playSfx('pickup');
      }
    } else if (action === 'cs_reset_stats') {
      if (G.charSelect) {
        G.charSelect.bonusStats = { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 };
        G.charSelect.bonusPointsLeft = STARTING_ALLOC_POINTS || 4;
      }
    } else if (action === 'quick_descend') {
      G.charSelect = makeCharSelectFromPreset('kaelen');
      startRun(G.selectedMode || 'explore');
    } else if (action === 'launch_descent') {
      startRun(G.selectedMode || 'explore');
    } else if (action === 'start_mode') {
      G.titleOptionsOpen = false;
      startRun(payload || G.selectedMode || 'explore');
    } else if (action === 'open_title_options') {
      G.titleOptionsOpen = true;
    } else if (action === 'close_title_options') {
      G.titleOptionsOpen = false;
    } else if (action === 'select_mode') {
      G.selectedMode = payload;
    } else if (action === 'select_difficulty') {
      if (DIFFICULTIES[payload]) G.difficulty = payload;
    } else if (action === 'select_race') {
      if (RACES[payload]) {
        G.selectedRace = payload;
        if (G.charSelect) G.charSelect.raceId = payload;
      }
    } else if (action === 'select_class') {
      if (CLASSES[payload]) {
        G.selectedClass = payload;
        if (G.charSelect) {
          G.charSelect.classId = payload;
          G.charSelect.selectedSkills = { q: CLASSES[payload].skills.q.id, r: CLASSES[payload].skills.r.id };
        }
        G.selectedPet = resolveAlliesForBuild(G.selectedRace, payload).petKind;
      }
    } else if (action === 'select_pet') {
      G.selectedPet = payload;
    } else if (action === 'toggle_assist') {
      G.assistMode = !G.assistMode;
    } else if (action === 'cast_skill') {
      if (G.mode === 'playing') combat.castClassSkill(G, payload || 'q');
    } else if (action === 'open_pack') {
      G.mode = 'pack';
      tut.notify(G, 'pack');
    } else if (action === 'continue_save') {
      loadCheckpoint(false);
    } else if (action === 'revive_checkpoint') {
      loadCheckpoint(true);
    } else if (action === 'restart') {
      startRun(G.runMode || 'explore');
    } else if (action === 'to_title') {
      initTitleBackdrop();
    } else if (action === 'resume' || action === 'close_modal') {
      G.pendingStats = {};
      resumePlaying();
    } else if (action === 'close_check') {
      G.activeObstacle = null;
      G.checkResult = null;
      resumePlaying();
    } else if (action === 'set_shake' || action === 'set_flash' || action === 'vol_music' || action === 'vol_sfx') {
      const st = cfg.settings;
      if (st) {
        if (action === 'set_shake') st.shake = !!payload;
        else if (action === 'set_flash') st.hitFlash = !!payload;
        else if (action === 'vol_music') st.musicVol = Math.max(0, Math.min(1, Math.round((st.musicVol + payload) * 10) / 10));
        else if (action === 'vol_sfx') st.sfxVol = Math.max(0, Math.min(1, Math.round((st.sfxVol + payload) * 10) / 10));
        if (cfg.saveSettings) cfg.saveSettings();
        if (audio.setVolumes) audio.setVolumes(st.musicVol, st.sfxVol);
        audio.playSfx('pickup');
      }
    } else if (action === 'toggle_mute') {
      audio.setMuted(!audio.isMuted());
    } else if (action === 'toggle_pause') {
      if (G.mode === 'paused') resumePlaying();
      else { G.mode = 'paused'; syncState(G.mode); }
    } else if (action === 'open_stats') {
      G.pendingStats = {};
      G.mode = 'stats';
    } else if (action === 'pick_power') {
      prog.applyPower(G.player, payload);
      audio.playSfx('power');
      tut.notify(G, 'power');
      resumePlaying();
    } else if (action === 'stat_inc') {
      if (G.player.statPoints > 0 && prog.canIncrementStat(G.player, payload)) {
        G.player.statPoints--;
        G.player.stats[payload] = (G.player.stats[payload] || 0) + 1;
        G.pendingStats[payload] = (G.pendingStats[payload] || 0) + 1;
        const st = prog.buildStats(G.player);
        G.player.maxHp = st.maxHp;
        G.player.hp = Math.min(G.player.maxHp, G.player.hp + (payload === 'VIT' ? 18 : 0));
        audio.playSfx('pickup');
        tut.notify(G, 'power');
      }
    } else if (action === 'stat_dec') {
      if ((G.pendingStats[payload] || 0) > 0) {
        G.pendingStats[payload]--;
        G.player.stats[payload]--;
        G.player.statPoints++;
      }
    } else if (action === 'run_check_option') {
      resolveCheckOption(payload);
    } else if (action === 'buy_shop') {
      const entry = G.activeShop && G.activeShop.stock[payload.idx];
      if (!entry || entry.sold || G.player.gold < payload.price) return;
      if (entry.kind === 'pet_bond' && G.player.hasPet) return;
      if (entry.kind === 'pet_upgrade' && (!G.player.hasPet || (G.player.petTier || 1) >= (MAX_PET_TIER || 3))) return;

      G.player.gold -= payload.price;
      entry.sold = true;
      audio.playSfx('coin');
      if (entry.kind === 'item') {
        G.player.items[entry.item] = (G.player.items[entry.item] || 0) + (entry.qty || 1);
      } else if (entry.kind === 'skillbook') {
        G.player.statPoints++;
        combat.grantXp(G, 40);
      } else if (entry.kind === 'pet_bond') {
        bondSpiritPet(entry.petKind || G.player.petKind || 'fox', 1);
      } else if (entry.kind === 'pet_upgrade') {
        evolveSpiritPet();
      } else if (entry.kind === 'pet_swap') {
        bondSpiritPet(entry.petKind, G.player.petTier || 3);
      } else if (entry.kind === 'companion_heal') {
        if (G.companion && G.companion.active && G.companion.alive) {
          G.companion.hp = G.companion.maxHp;
          G.companion.downed = false;
          G.companion.bleedTimer = 0;
          chem.clearDebuffs(G.companion);
          chem.applyStatus(G.companion, 'shield', 12);
          combat.emitRing(G, G.companion.x, G.companion.y, 58, '#4ade80', 0.36);
        }
      } else if (entry.kind === 'weapon') {
        G.player.weapon = entry.weapon;
      } else if (entry.kind === 'armor') {
        G.player.armor = entry.armor;
      }
      combat.addLog(G, `Purchased ${entry.label}!`, '#ffd166');
    } else if (action === 'use_item') {
      useConsumable(payload);
    }
  }

  function handleUiAction(action, payload) {
    handleUiActionInner(action, payload);
    // Persist creation choices as they change (not Quick Descend, which
    // deliberately bypasses the wizard and must not overwrite them).
    if (action.startsWith('cs_') || action === 'select_preset'
      || action === 'launch_descent'
      || ((action === 'select_mode' || action === 'select_difficulty') && G.mode === 'charselect')) {
      saveCreationChoices();
    }
  }

  function onPress(k) {
    audio.unlock();
    if (k === 'm') { audio.setMuted(!audio.isMuted()); return; }

    if (G.mode === 'title') {
      if (k === 'escape' && G.titleOptionsOpen) { G.titleOptionsOpen = false; return; }
      if (k === 'enter' || k === ' ') {
        if (G.titleOptionsOpen) G.titleOptionsOpen = false;
        else handleUiAction('open_charselect');
      }
      else if (k === '1') G.selectedMode = 'explore';
      else if (k === '2') G.selectedMode = 'bossrush';
      else if (k === '3') G.selectedMode = 'endless';
      else if (k === '4') G.selectedMode = 'daily';
      else if (k === 'c' && G.hasCheckpointSave) loadCheckpoint(false);
      return;
    }

    if (G.mode === 'charselect') {
      const step = (G.charSelect && G.charSelect.step) || 0;
      if (k === 'escape') { handleUiAction('cs_prev_step'); return; }
      if (k === 'enter') { handleUiAction('cs_next_step'); return; }
      if (k === 'arrowleft' && step === 0) { handleUiAction('cs_cycle_preset', -1); return; }
      if (k === 'arrowright' && step === 0) { handleUiAction('cs_cycle_preset', 1); return; }
      const idx = Number(k) - 1;
      if (step === 0 && idx >= 0 && PREMADE_HEROES && idx < PREMADE_HEROES.length) {
        handleUiAction('select_preset', PREMADE_HEROES[idx].id);
      }
      return;
    }

    if (G.mode === 'power') {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < G.powerChoices.length) handleUiAction('pick_power', G.powerChoices[idx].id);
      return;
    }

    if (G.mode === 'stats') {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < prog.STAT_KEYS.length) handleUiAction('stat_inc', prog.STAT_KEYS[idx]);
      else if (k === 'enter' || k === 'escape' || k === 'p') handleUiAction('close_modal');
      return;
    }

    if (G.mode === 'check') {
      if (G.checkResult) {
        if (k === 'enter' || k === ' ' || k === 'escape') handleUiAction('close_check');
        return;
      }
      const spec = prog.obstacleSolutions(G.activeObstacle.kind, G.depth);
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < spec.options.length) resolveCheckOption(spec.options[idx]);
      else if (k === 'escape') handleUiAction('close_modal');
      return;
    }

    if (G.mode === 'shop' || G.mode === 'pack') {
      if (k === 'escape' || (G.mode === 'pack' && k === 'tab')) handleUiAction('close_modal');
      else if (G.mode === 'pack' && k === 'p') handleUiAction('open_stats');
      return;
    }

    if (G.mode === 'paused') {
      if (k === 'escape') handleUiAction('resume');
      return;
    }

    if (G.mode === 'gameover' || G.mode === 'victory') {
      if (k === 'enter' || k === 'r') handleUiAction('restart');
      return;
    }

    if (k === ' ') inp.bufferVerb('swing', G.time);
    else if (k === 'q') inp.bufferVerb('skillQ', G.time);
    else if (k === 'r') inp.bufferVerb('skillR', G.time);
    else if (k === 'shift') inp.bufferVerb('dash', G.time);
    else if (k === 'c') inp.bufferVerb('dodge', G.time);
    else if (k === 'e') interactNearest();
    else if (k === 'f') equipNearestGear();
    else if (k === 'tab') { G.mode = 'pack'; tut.notify(G, 'pack'); }
    else if (k === 'p') { G.pendingStats = {}; G.mode = 'stats'; }
    else if (k === 'h') {
      if (G.tutorial && G.tutorial.active) tut.skip(G);
      else { G.mode = 'paused'; syncState('paused'); }
    }
    else if (k === 'escape') { G.mode = 'paused'; syncState('paused'); }
    else if (k === '1') useConsumable('potion');
    else if (k === '2') useConsumable('scroll');
    else if (k === '3') useConsumable('bomb');
    else if (k === '4') useConsumable('elixir');
  }

  function onClick() {
    audio.unlock();
    const m = inp.input.mouse;
    const boxes = G.mode === 'playing' ? G.hudHitboxes : G.uiHitboxes;
    if (boxes) {
      for (const b of boxes) {
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
          handleUiAction(b.action, b.payload !== undefined ? b.payload : b.item);
          return;
        }
      }
    }
    if (G.mode === 'playing') {
      inp.bufferVerb('swing', G.time);
    }
  }

  function onRightClick() {
    audio.unlock();
    if (G.mode === 'playing') {
      inp.bufferVerb('heavy', G.time);
    }
  }

  // ---- Main Render + rAF Loop ----
  function render() {
    world.renderWorld(ctx, G);
    if (G.mode !== 'title' && G.mode !== 'charselect') hud.renderHud(ctx, G);
    if (G.mode !== 'playing') screens.renderOverlay(ctx, G, inp.input.mouse);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastTime) lastTime = now;
    const rawMs = now - lastTime;
    lastTime = now;
    if (G && G.perf) G.perf.sample(rawMs);

    const dt = Math.min(FRAME_CLAMP, rawMs / 1000);
    acc += dt;
    while (acc >= STEP) {
      stepSim(STEP);
      acc -= STEP;
    }
    render();
  }

  function boot() {
    if (cfg.settings && audio.setVolumes) audio.setVolumes(cfg.settings.musicVol, cfg.settings.sfxVol);
    canvas = document.getElementById('game');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    inp.attachInput(canvas);
    inp.input.onPress = onPress;
    inp.input.onClick = onClick;
    inp.input.onRightClick = onRightClick;

    const byId = (id) => document.getElementById(id);
    const btnStart = byId('btn-start');
    if (btnStart) btnStart.addEventListener('click', () => handleUiAction('open_charselect'));
    const btnResume = byId('btn-resume');
    if (btnResume) btnResume.addEventListener('click', () => handleUiAction('resume'));
    const btnRestart = byId('btn-restart');
    if (btnRestart) btnRestart.addEventListener('click', () => handleUiAction('restart'));
    const btnMute = byId('btn-mute');
    if (btnMute) btnMute.addEventListener('click', () => handleUiAction('toggle_mute'));

    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get('seed') ? Number(params.get('seed')) : 2026;
    const modeParam = params.get('mode') || 'explore';
    const floorParam = params.get('floor') ? Math.max(1, Math.min(FINAL_FLOOR, Number(params.get('floor')))) : 1;

    if (params.get('autostart') === '1') {
      startRun(modeParam, seedParam, floorParam);
    } else {
      initTitleBackdrop(seedParam);
    }

    if (params.get('test') === '1' || params.get('shot')) {
      root.__emberdeep = {
        getState: () => G,
        startRun,
        buildFloor,
        stepSim,
        bondSpiritPet,
        evolveSpiritPet,
        getCharSelectPreviewPlayer,
        openModal: (m) => {
          if (m === 'charselect') { handleUiAction('open_charselect'); }
          else if (m === 'power') { G.powerChoices = prog.rollChoices(G.rng.loot, G.player, 3); G.mode = 'power'; }
          else if (m === 'stats') { G.player.statPoints = Math.max(2, G.player.statPoints); G.mode = 'stats'; }
          else if (m === 'check') { G.activeObstacle = G.obstacles[0] || { kind: 'boulder', x: G.player.x, y: G.player.y, resolved: false }; G.checkResult = null; G.mode = 'check'; }
          else if (m === 'shop') {
            G.activeShop = G.props.find((pr) => pr.kind === 'merchant') || { stock: ent.buildMerchantStock(G.rng.loot, G.depth, G.player, G.companion) };
            G.mode = 'shop';
          }
          else if (m === 'pack') { G.mode = 'pack'; }
          else if (m === 'boss') { startRun('explore', seedParam, FINAL_FLOOR); }
          else if (m === 'bossrush') { startRun('bossrush', seedParam); }
          else if (m === 'options') { G.mode = 'title'; G.titleOptionsOpen = true; }
        },
        handleUiAction,
        onPress,
      };
    }

    requestAnimationFrame(frame);
  }

  ED.main = { boot, startRun, syncState, getState: () => G, getCharSelectPreviewPlayer };
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

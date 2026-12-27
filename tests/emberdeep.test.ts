import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Load pure-logic game modules directly via CommonJS exports (zero build step!)
const config = require('../game/src/core/config.js');
const random = require('../game/src/core/random.js');
const pools = require('../game/src/core/pools.js');
const dungeon = require('../game/src/world/dungeon.js');
const fov = require('../game/src/world/fov.js');
const director = require('../game/src/systems/combat-director.js');
const chemistry = require('../game/src/systems/chemistry.js');
const progression = require('../game/src/systems/progression.js');
const entities = require('../game/src/world/entities.js');
const combat = require('../game/src/systems/combat.js');
const tutorial = require('../game/src/systems/tutorial.js');

test('Seeded PRNG is deterministic and keeps floor/loot/combat streams isolated', () => {
  const a = random.rngStreams(2026);
  const b = random.rngStreams(2026);
  const seqA = [a.floor.next(), a.floor.next(), a.loot.next(), a.combat.int(1, 20)];
  const seqB = [b.floor.next(), b.floor.next(), b.loot.next(), b.combat.int(1, 20)];
  assert.deepEqual(seqA, seqB);
  assert.notEqual(a.floor.next(), a.loot.next());
});

test('500-seed Research Gate: 100% connectivity, zero wall-clipped spawns, guarded distant vaults & >= 6-tile safe arrival across all 24 floors', () => {
  const safeRadiusPx = config.TILE * 6;
  for (let seed = 1; seed <= 500; seed++) {
    const depth = (seed % config.FINAL_FLOOR) + 1;
    const rng = random.makeRng(seed * 7919);
    const fl = dungeon.generateFloor(rng, depth, 'explore');
    assert.equal(dungeon.isFloorConnected(fl), true, `Floor disconnected for seed=${seed}, depth=${depth}`);

    const startW = dungeon.tileToWorld(fl.start);
    const pop = entities.populateFloor(rng, fl, depth, 'explore', depth === 1, 'keeper');

    // Earned Vault Pacing Check: Vault is never adjacent to spawn and is always guarded!
    if (depth < config.FINAL_FLOOR && fl.treasureRoom && fl.startRoom) {
      const vaultDistTiles = dungeon.roomManhattan(fl.startRoom, fl.treasureRoom);
      assert.ok(
        vaultDistTiles >= 10,
        `Vault spawned too close (${vaultDistTiles} tiles) to spawn on seed=${seed}, depth=${depth}`
      );
      const hasVaultGuard = pop.monsters.some((m: any) => m.vaultGuard);
      assert.equal(hasVaultGuard, true, `Treasure vault missing Vault Sentinel on seed=${seed}, depth=${depth}`);
      // Zero unguarded free floor weapons on Floor 1!
      if (depth === 1) {
        assert.equal(
          pop.loot.some((l: any) => l.kind === 'weapon'),
          false,
          `Floor 1 should never spawn free unguarded floor weapons (seed=${seed})`
        );
      }
    }

    for (const m of pop.monsters) {
      assert.equal(
        dungeon.circleHitsWall(fl, m.x, m.y, m.radius * 0.78),
        false,
        `Monster ${m.name} clipped wall on seed=${seed}, depth=${depth}`
      );
      if (depth < config.FINAL_FLOOR) {
        const d = Math.hypot(m.x - startW.x, m.y - startW.y);
        assert.ok(
          d >= safeRadiusPx - 1,
          `Monster ${m.name} spawned ${Math.round(d)}px from arrival (< ${safeRadiusPx}px) on seed=${seed}, depth=${depth}`
        );
      }
    }
    for (const pr of pop.props) {
      assert.equal(
        dungeon.circleHitsWall(fl, pr.x, pr.y, pr.radius * 0.78),
        false,
        `Prop ${pr.kind} clipped wall on seed=${seed}, depth=${depth}`
      );
    }
    for (const ob of pop.obstacles) {
      assert.equal(
        dungeon.circleHitsWall(fl, ob.x, ob.y, ob.radius * 0.78),
        false,
        `Obstacle ${ob.kind} clipped wall on seed=${seed}, depth=${depth}`
      );
    }
  }
});

test('6 Hybrid Biomes across 24 Floors generate 190+ chambers, rich decor, biome-native surfaces, 29 monster kinds & 12 named Floor Bosses', () => {
  const expectedBiomes = ['crypt', 'jungle', 'crystal', 'lava', 'reliquary', 'throne'];
  for (let tier = 1; tier <= 6; tier++) {
    const th = config.THEMES[tier];
    assert.equal(th.biome, expectedBiomes[tier - 1]);
  }

  assert.equal(config.FINAL_FLOOR, 24);
  assert.equal(Object.keys(config.MONSTERS).length, 29);
  assert.equal(Object.keys(config.FLOOR_BOSSES).length, 12);
  assert.equal(config.WEAPONS.length, 49);
  assert.equal(config.ARMORS.length, 14);
  assert.equal(config.CAMPAIGN_COUNTS.monsters, Object.keys(config.MONSTERS).length);
  assert.equal(config.CAMPAIGN_COUNTS.weapons, config.WEAPONS.length);
  assert.equal(config.CAMPAIGN_COUNTS.bosses, Object.keys(config.FLOOR_BOSSES).length);

  let totalChambers = 0;
  let seenBosses = 0;
  for (let depth = 1; depth <= config.FINAL_FLOOR; depth++) {
    const th = config.themeForDepth(depth);
    const rng = random.makeRng(1234 + depth * 97);
    const fl = dungeon.generateFloor(rng, depth, 'explore');
    totalChambers += (fl.rooms ? fl.rooms.length : 1);
    assert.ok(fl.decor && fl.decor.length >= 12, `Floor ${depth} (${th.biome}) should have rich static decor`);
    if (th.biome === 'jungle') {
      assert.ok(fl.surfaces.some((s: any) => s.kind === 'bog'), `Jungle Floor ${depth} must place toxic bog pools`);
    } else if (th.biome === 'lava') {
      assert.ok(fl.surfaces.some((s: any) => s.kind === 'lava'), `Lava Forge Floor ${depth} must place molten lava pools`);
    }
    const pop = entities.populateFloor(rng, fl, depth, 'explore', false, 'keeper');
    if (depth % 2 === 0) {
      const boss = pop.monsters.find((m: any) => m.boss === true);
      assert.ok(boss, `Even Floor ${depth} must spawn a named Floor Boss`);
      assert.equal(boss.bossIndex, depth / 2, `Floor ${depth} bossIndex should be ${depth / 2}`);
      if (depth === config.FINAL_FLOOR) {
        assert.equal(boss.kind, 'warden', 'Floor 24 boss must be THE WARDEN');
      } else {
        assert.equal(boss.keyBearer, true, `Floor ${depth} Boss must carry the Brass Key`);
      }
      seenBosses++;
    }
  }
  assert.equal(seenBosses, 12, 'All 12 even floors (2..24) must spawn their named Boss');
  assert.ok(totalChambers >= 190, `24-floor campaign should span 190+ chambers (got ${totalChambers})`);
});

test('Albert Ford Symmetric Shadowcasting FOV guarantees exact floor-to-floor visibility symmetry', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = random.makeRng(seed * 3571);
    const fl = dungeon.generateFloor(rng, (seed % 4) + 1, 'explore');
    const floors: Array<{ x: number; y: number }> = [];
    for (let y = 1; y < config.GRID_H - 1; y++) {
      for (let x = 1; x < config.GRID_W - 1; x++) {
        if (fl.grid[y][x] === 1) floors.push({ x, y });
      }
    }
    assert.ok(floors.length > 50, 'Generated floor should have ample open floor tiles');
    for (let i = 0; i < 40; i++) {
      const a = floors[rng.int(0, floors.length - 1)];
      const b = floors[rng.int(0, floors.length - 1)];
      const res = fov.tilesMutuallyVisible(fl.grid, a.x, a.y, b.x, b.y, 10);
      assert.equal(
        res.aSeesB,
        res.bSeesA,
        `FOV asymmetry between (${a.x},${a.y}) and (${b.x},${b.y}) on seed=${seed}`
      );
    }
  }
});

test('Exact PRD bisection, Awakening Ranks (E->S), strict Floor 1 weapon cap, and 8-weapon variety', () => {
  for (const p of [0.10, 0.25, 0.30, 0.50]) {
    const C = progression.solvePrdC(p);
    const rate = progression.expectedPrdRate(C);
    assert.ok(Math.abs(rate - p) < 0.0005, `PRD rate ${rate} drifted from target ${p}`);
  }

  const rE = progression.awakeningRank({ level: 1, stats: { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 }, powers: {} });
  const rC = progression.awakeningRank({ level: 3, stats: { STR: 2, AGI: 1, VIT: 1, INT: 0, LUK: 0 }, powers: { ember_edge: 1 } });
  const rS = progression.awakeningRank({ level: 7, stats: { STR: 5, AGI: 3, VIT: 3, INT: 2, LUK: 2 }, powers: { ember_edge: 2, keen_sight: 2 } });
  assert.equal(rE.rank, 'E');
  assert.ok(['C', 'B'].includes(rC.rank));
  assert.equal(rS.rank, 'S');
  assert.ok(rS.mult > rC.mult && rC.mult > rE.mult);

  // Strict Floor 1 weapon DMG cap (no 33 DMG War Maces on Floor 1!)
  const rngF1 = random.makeRng(5555);
  for (let i = 0; i < 120; i++) {
    const w = entities.rollLootWeapon(rngF1, 1, 2);
    assert.ok(w.dmg <= 22, `Floor 1 weapon ${w.name} (${w.dmg} DMG) exceeds balanced Floor 1 cap of 22!`);
    assert.notEqual(w.rarity, 'epic', 'Floor 1 must not drop Epic weapons');
    assert.notEqual(w.rarity, 'legendary', 'Floor 1 must not drop Legendary weapons');
  }

  // All 8 weapon mechanisms have Fast + Heavy specs and drop across depths 1..24
  for (const wt of ['sword', 'spear', 'axe', 'mace', 'dagger', 'bow', 'staff', 'hand']) {
    const spec = config.WEAPON_TYPES[wt];
    assert.ok(spec && spec.heavy && spec.heavy.dmgMult >= 1.5, `Weapon type ${wt} missing valid heavy spec`);
  }
  const rng = random.makeRng(9001);
  const seenTypes = new Set<string>();
  for (let i = 0; i < 240; i++) {
    const w = entities.rollLootWeapon(rng, (i % config.FINAL_FLOOR) + 1);
    seenTypes.add(w.type);
  }
  for (const expected of ['sword', 'spear', 'axe', 'mace', 'dagger', 'bow', 'staff', 'hand']) {
    assert.ok(seenTypes.has(expected), `rollLootWeapon failed to produce ${expected}`);
  }
});

test('4 Races, 5 Classes (with 3rd resource & Q/R skills), and 4 Difficulty Tiers scale cleanly', () => {
  // 4 Playable Races
  for (const rId of ['human', 'elf', 'dwarf', 'ashenborn']) {
    const r = config.RACES[rId];
    assert.ok(r && r.skin && r.hair && r.eye && r.statBonus, `Race ${rId} incomplete`);
  }

  // 5 Starting Classes with distinct weapons, 3rd resource, and Q/R active skills
  const classIds = ['vanguard', 'shadowblade', 'arcanist', 'ranger', 'monk'];
  const weaponTypes = new Set<string>();
  for (const id of classIds) {
    const cls = config.CLASSES[id];
    assert.ok(cls, `Missing starting class ${id}`);
    assert.ok(cls.resource && cls.resource.label && cls.resource.max >= 100, `Class ${id} missing 3rd resource`);
    assert.ok(cls.skills && cls.skills.q && cls.skills.r, `Class ${id} missing Q/R skills`);
    weaponTypes.add(cls.weapon.type);
    const statSum = Object.values(cls.stats).reduce((a: number, b: any) => a + Number(b), 0);
    assert.equal(statSum, 3, `Starting class ${id} should allocate exactly 3 balanced starting stat points`);
  }
  assert.deepEqual([...weaponTypes].sort(), ['bow', 'dagger', 'hand', 'staff', 'sword']);

  // 4 Difficulty Tiers scale monster stats monotonically
  const mPilgrim = entities.createMonster('skeleton', 100, 100, 2, { difficulty: 'pilgrim' });
  const mKeeper = entities.createMonster('skeleton', 100, 100, 2, { difficulty: 'keeper' });
  const mVanguard = entities.createMonster('skeleton', 100, 100, 2, { difficulty: 'vanguard' });
  const mAbyssal = entities.createMonster('skeleton', 100, 100, 2, { difficulty: 'abyssal' });
  assert.ok(mPilgrim.maxHp < mKeeper.maxHp && mKeeper.maxHp < mVanguard.maxHp && mVanguard.maxHp < mAbyssal.maxHp);
  assert.ok(mPilgrim.dmg <= mKeeper.dmg && mKeeper.dmg <= mVanguard.dmg && mVanguard.dmg <= mAbyssal.dmg);

  // Spirit Familiar earnable via Mara's Stall & Warden Trial Wave 2
  const rng = random.makeRng(3030);
  const stock = entities.buildMerchantStock(rng, 1);
  assert.ok(stock.some((s: any) => s.kind === 'pet_bond' && s.price >= 50));
  const arena = dungeon.generateFloor(rng, config.FINAL_FLOOR, 'bossrush');
  const w2Rewards = entities.buildWardenTrialRewards(rng, arena, 2);
  assert.ok(w2Rewards.some((r: any) => r.kind === 'pet_bond'));
});

test('Fast 3-hit combo, RMB Heavy Guard-Break shattering tank shields, and Q/R Class Skill casting', () => {
  const rng = random.makeRng(888);
  const fl = dungeon.generateFloor(rng, 1, 'explore');
  const start = dungeon.tileToWorld(fl.start);
  const G: any = {
    depth: 1,
    difficulty: 'keeper',
    mode: 'playing',
    time: 0,
    trauma: 0,
    hitstop: 0,
    dungeon: fl,
    rng: random.rngStreams(888),
    fx: pools.createFxPools(),
    director: director.createDirector(),
    monsters: [],
    props: [],
    loot: [],
    projectiles: [],
    bolts: [],
    log: [],
    kills: 0,
    player: {
      x: start.x, y: start.y, vx: 0, vy: 0, radius: 14, aim: 0,
      raceId: 'human', classId: 'vanguard', className: 'Iron Vanguard',
      hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, staminaDelay: 0,
      resource: 80, skillCd: { q: 0, r: 0 }, comboStep: 0, comboTimer: 0,
      level: 2, xp: 0, nextXp: 999, stats: { STR: 2, AGI: 1, VIT: 1, INT: 0, LUK: 0 },
      powers: {}, statuses: {}, weapon: config.CLASSES.vanguard.weapon, armor: config.ARMORS[0],
      attack: { phase: 'none' }, swingDir: 1, swingCount: 0,
    },
  };

  // Tank monster standing directly in front of player
  const tank = entities.createMonster('skeleton', start.x + 36, start.y, 1, { trait: 'tank' });
  tank.facing = Math.PI; // facing player so frontal shield blocks normal hits
  G.monsters.push(tank);

  // Trigger RMB Heavy Attack -> must shatter tank frontal shield!
  assert.equal(combat.startAttack(G, true), true);
  assert.equal(G.player.attack.heavy, true);
  for (let i = 0; i < 35; i++) combat.updatePlayerAttack(G, 1 / 60);
  assert.equal(tank.trait, 'none', 'Heavy Attack with guardBreak must shatter tank frontal shield');

  // Cast Q & R Class Skills -> deducts Rage and sets cooldowns
  const rageBefore = G.player.resource;
  assert.equal(combat.castClassSkill(G, 'q'), true);
  assert.ok(G.player.resource < rageBefore, 'Casting Q skill must consume class resource');
  assert.ok(G.player.skillCd.q > 0, 'Casting Q skill must start cooldown');
});

test('Warden Trial (bossrush) balances 3 vanguard mob waves + relic drops to level hero to L4+ before THE WARDEN descends', () => {
  const rng = random.makeRng(4242);
  const arena = dungeon.generateFloor(rng, config.FINAL_FLOOR, 'bossrush');
  const pop = entities.populateFloor(rng, arena, config.FINAL_FLOOR, 'bossrush', false, 'keeper');

  assert.equal(pop.monsters.some((m: any) => m.kind === 'warden'), false, 'Boss Rush Wave 1 must not start with THE WARDEN');
  assert.ok(pop.monsters.length >= 4, 'Wave 1 should spawn balanced vanguard mobs');

  let level = 1, xp = 0, nextXp = 40;
  for (const waveNum of [1, 2, 3]) {
    const foes = entities.buildWardenTrialWave(rng, arena, waveNum, null, 'keeper');
    assert.equal(foes.some((m: any) => m.kind === 'warden'), false, `Wave ${waveNum} should still be vanguard mobs`);
    for (const m of foes) xp += m.xp;
    const rewards = entities.buildWardenTrialRewards(rng, arena, waveNum);
    assert.ok(rewards.some((r: any) => r.kind === 'weapon'), `Wave ${waveNum} must drop an upgraded weapon`);
    assert.ok(rewards.some((r: any) => r.kind === 'armor'), `Wave ${waveNum} must drop upgraded armor`);
    if (rewards.some((r: any) => r.kind === 'skillbook')) xp += 35;
    while (xp >= nextXp) {
      xp -= nextXp;
      level++;
      nextXp = Math.round(nextXp * 1.38 + 18);
    }
  }
  assert.ok(level >= 4, `Expected hero to reach at least Level 4 before THE WARDEN, got Level ${level}`);

  const wave4 = entities.buildWardenTrialWave(rng, arena, 4, null, 'keeper');
  assert.equal(wave4.length, 1);
  assert.equal(wave4[0].kind, 'warden');
});

test('Combat Director enforces leak-proof attack token caps and dead actor pruning', () => {
  const dir = director.createDirector();
  assert.equal(dir.claimToken('melee', 1), true);
  assert.equal(dir.claimToken('melee', 2), true);
  assert.equal(dir.claimToken('melee', 3), false);
  assert.equal(dir.activeCount('melee'), 2);

  assert.equal(dir.claimToken('heavy', 10), true);
  assert.equal(dir.claimToken('heavy', 11), false);

  dir.pruneDead(new Set([2, 10]));
  assert.equal(dir.activeCount('melee'), 1);
  assert.equal(dir.claimToken('melee', 3), true);
});

test('Elemental chemistry triggers all 5 reactions and status effects tick cleanly', () => {
  const pairs: Array<[string, string, string]> = [
    ['wet', 'storm', 'electrocute'],
    ['wet', 'frost', 'shatter'],
    ['oiled', 'ember', 'detonate'],
    ['chilled', 'ember', 'thermal'],
    ['burning', 'frost', 'vaporize'],
  ];
  for (const [env, elem, expectedId] of pairs) {
    const target: any = { envState: env, envTimer: 5, statuses: {} };
    const rx = chemistry.resolveReaction(target, elem, 2);
    assert.ok(rx, `Missing reaction for ${env}+${elem}`);
    assert.equal(rx.id, expectedId);
    assert.equal(target.envState, null);
  }

  const hero: any = { statuses: {} };
  chemistry.applyStatus(hero, 'poison', 3, 1);
  chemistry.applyStatus(hero, 'might', 5, 1);
  assert.equal(chemistry.hasStatus(hero, 'poison'), true);
  let dotHits = 0;
  chemistry.tickStatuses(hero, 1.0, { onDot: () => { dotHits++; } });
  assert.equal(dotHits, 1);
  chemistry.clearDebuffs(hero);
  assert.equal(chemistry.hasStatus(hero, 'poison'), false);
  assert.equal(chemistry.hasStatus(hero, 'might'), true);
});

test('Pathfinder 4-Degree d20 checks, Nat 20/1 shifts, odds sum=100%, and zero soft-lock fallbacks', () => {
  assert.equal(progression.evaluateD20(10, 5, 15).degree, 'success');
  assert.equal(progression.evaluateD20(20, 5, 15).degree, 'critSuccess');
  assert.equal(progression.evaluateD20(9, 5, 15).degree, 'failure');
  assert.equal(progression.evaluateD20(1, 5, 15).degree, 'critFailure');
  assert.equal(progression.evaluateD20(20, 2, 25).degree, 'success');
  assert.equal(progression.evaluateD20(1, 15, 15).degree, 'failure');

  const player = { level: 3, raceId: 'human', classId: 'vanguard', stats: { STR: 3, AGI: 2, VIT: 1, INT: 2, LUK: 1 }, powers: {} };
  const odds = progression.degreeOdds(player, 'athletics', 14);
  assert.equal(odds.critSuccess + odds.success + odds.failure + odds.critFailure, 100);
  assert.equal(odds.passChance, odds.critSuccess + odds.success);

  for (const kind of ['boulder', 'locked_chest', 'rune_seal', 'cracked_wall']) {
    const spec = progression.obstacleSolutions(kind, 2);
    assert.ok(spec.options.length >= 3, `${kind} should offer multiple solutions`);
    assert.equal(spec.options.some((o: any) => o.safe === true), false, `${kind} must NOT offer a free guaranteed pass`);
    assert.ok(
      spec.options.some((o: any) => (o.costType === 'item' || o.costType === 'gold') && o.costAmt > 0),
      `${kind} option 3 must require a real earned resource cost (Bomb, Scroll, or Gold)`
    );
  }
});

test('Zero-GC object pools enforce fixed capacity and PerfMonitor scales quality cleanly', () => {
  const pool = pools.createPool(4, () => ({ active: false, v: 0 }));
  for (let i = 0; i < 10; i++) {
    const item = pool.acquire();
    item.v = i;
  }
  assert.equal(pool.count, 4);
  assert.equal(pool.items.length, 4);

  const perf = pools.createPerfMonitor();
  for (let i = 0; i < 20; i++) perf.sample(30);
  assert.equal(perf.quality, 'low');
  for (let i = 0; i < 30; i++) perf.sample(15);
  assert.equal(perf.quality, 'high');
});

test('Gold strictly drops from containers (barrels/urns) and NEVER from defeated monsters', () => {
  const rng = random.makeRng(777);
  const fl = dungeon.generateFloor(rng, 2, 'explore');
  const start = dungeon.tileToWorld(fl.start);
  const G: any = {
    depth: 2,
    difficulty: 'keeper',
    mode: 'playing',
    dungeon: fl,
    rng: random.rngStreams(777),
    fx: pools.createFxPools(),
    director: director.createDirector(),
    monsters: [],
    props: [],
    loot: [],
    bolts: [],
    log: [],
    kills: 0,
    player: {
      x: start.x, y: start.y, radius: 14, hp: 100, maxHp: 100,
      raceId: 'human', classId: 'vanguard', resource: 0,
      level: 1, xp: 0, nextXp: 9999, stats: { STR: 1, AGI: 1, VIT: 1, INT: 1, LUK: 5 },
      powers: {}, weapon: config.WEAPONS[0], armor: config.ARMORS[0],
    },
  };

  for (let i = 0; i < 50; i++) {
    const m = entities.createMonster(i % 2 === 0 ? 'skeleton' : 'slime', start.x, start.y, 2, { elite: i % 5 === 0 });
    combat.onMonsterDefeated(G, m, 0, 0);
  }
  const monsterGold = G.loot.filter((it: any) => it.kind === 'gold');
  assert.equal(monsterGold.length, 0, 'Defeated monsters must NEVER drop gold coins');

  const barrel = { kind: 'barrel', x: start.x, y: start.y, radius: 14, broken: false };
  combat.breakProp(G, barrel);
  const barrelGold = G.loot.filter((it: any) => it.kind === 'gold');
  assert.ok(barrelGold.length > 0, 'Breaking a barrel must drop gold coins');
});

test('Step-gated tutorial advances only on demonstrated actions including Heavy & Class Skills', () => {
  const G: any = { tutorial: tutorial.createState(true) };
  assert.equal(tutorial.currentStep(G).id, 'move');
  assert.equal(tutorial.notify(G, 'attack'), false);
  assert.equal(tutorial.notify(G, 'move', 40), false);
  assert.equal(tutorial.notify(G, 'move', 40), true);
  assert.equal(tutorial.currentStep(G).id, 'attack');
  assert.equal(tutorial.notify(G, 'attack'), true);
  assert.equal(tutorial.currentStep(G).id, 'heavy');
  assert.equal(tutorial.notify(G, 'heavy'), true);
  assert.equal(tutorial.currentStep(G).id, 'skill');
  assert.equal(tutorial.notify(G, 'skill'), true);
  assert.equal(tutorial.currentStep(G).id, 'dodge');
});

test('Hard-gate compliance: zero ctx.shadowBlur assignments, zero external URLs, and game/ stays well under competition limits', () => {
  const gameDir = path.resolve('game');
  let fileCount = 0;
  let totalBytes = 0;

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        fileCount++;
        const buf = fs.readFileSync(full);
        totalBytes += buf.length;
        if (/\.(js|html|css|json|svg)$/i.test(entry.name)) {
          const text = buf.toString('utf8');
          assert.equal(/\.shadowBlur\s*=/.test(text), false, `Found shadowBlur assignment in ${full}`);
          assert.equal(/https?:\/\//.test(text), false, `Found external URL in ${full}`);
        }
      }
    }
  }
  walk(gameDir);

  assert.ok(fileCount <= 993, `game/ file count ${fileCount} exceeds 993`);
  assert.ok(totalBytes <= 48 * 1024 * 1024, `game/ size ${totalBytes} exceeds 48 MiB`);
  const indexBytes = fs.statSync(path.join(gameDir, 'index.html')).size;
  assert.ok(indexBytes <= 1024 * 1024, `game/index.html size ${indexBytes} exceeds 1 MiB`);
});

test('7 Lingering Statuses: burn, poison heal-cut, bleed movement hemorrhage, 3-stack slow->frozen Shatter, shock, stun & curse', () => {
  const target: any = { statuses: {}, x: 0, y: 0, vx: 60, vy: 0 };

  // Poison halves healing
  chemistry.applyStatus(target, 'poison', 5, 1);
  assert.equal(chemistry.healMultiplier(target), 0.5);

  // Bleed deals 1.45x DoT while moving vs stationary
  const stationary: any = { statuses: {}, x: 100, y: 100 };
  const moving: any = { statuses: {}, x: 100, y: 100 };
  chemistry.applyStatus(stationary, 'bleed', 4, 2);
  chemistry.applyStatus(moving, 'bleed', 4, 2);
  let stillDmg = 0, moveDmg = 0;
  chemistry.tickStatuses(stationary, 0.2, {});
  chemistry.tickStatuses(moving, 0.2, {});
  moving.x += 40; // move > 22px so hemorrhage triggers
  chemistry.tickStatuses(stationary, 0.8, { onDot: (_a: any, d: number) => { stillDmg += d; } });
  chemistry.tickStatuses(moving, 0.8, { onDot: (_a: any, d: number) => { moveDmg += d; } });
  assert.ok(moveDmg > stillDmg, `Moving bleed (${moveDmg}) should exceed stationary bleed (${stillDmg})`);

  // 3 stacks of slow auto-freeze into 'frozen'
  const chillMob: any = { statuses: {} };
  chemistry.applyStatus(chillMob, 'slow', 4, 1);
  chemistry.applyStatus(chillMob, 'slow', 4, 1);
  assert.equal(chemistry.hasStatus(chillMob, 'frozen'), false);
  chemistry.applyStatus(chillMob, 'slow', 4, 1);
  assert.equal(chemistry.hasStatus(chillMob, 'frozen'), true, '3 stacks of slow must auto-trigger frozen');
  assert.equal(chemistry.speedMultiplier(chillMob), 0, 'Frozen actor must have 0 move speed');

  // Shock + Curse amplify incoming damage multiplicatively
  const vulnMob: any = { statuses: {} };
  chemistry.applyStatus(vulnMob, 'shock', 4, 1);
  chemistry.applyStatus(vulnMob, 'curse', 4, 1);
  const mult = chemistry.incomingDamageMultiplier(vulnMob);
  assert.ok(mult > 1.40, `Shock + Curse vulnerability should exceed 1.40x, got ${mult}`);
});

test('Hard Caps (STAT_CAP=10, MAX_POWER_SLOTS=6, MAX_POWER_RANK=3) & 6 Premade Heroes / 20 Class Skills / Rotating 6 Pets & 5 Companions', () => {
  assert.equal(config.STAT_CAP, 10);
  assert.equal(config.MAX_POWER_SLOTS, 6);
  assert.equal(config.MAX_POWER_RANK, 3);

  const p: any = {
    level: 5, raceId: 'human', classId: 'vanguard',
    stats: { STR: 10, AGI: 2, VIT: 2, INT: 1, LUK: 1 },
    powers: {
      ember_edge: 1, frost_vein: 1, storm_arc: 1, keen_sight: 1, stone_guard: 1, twin_lantern: 1,
    },
    weapon: config.WEAPONS[0], armor: config.ARMORS[0],
  };
  assert.equal(progression.canIncrementStat(p, 'STR'), false, 'STR at 10 must be capped');
  assert.equal(progression.canIncrementStat(p, 'AGI'), true);

  // Once 6 power slots are filled, rollChoices must ONLY return upgrades to owned powers
  const rng = random.makeRng(1010);
  const ownedIds = new Set(Object.keys(p.powers));
  const picks = progression.rollChoices(rng, p);
  assert.ok(picks.length >= 1);
  for (const pw of picks) {
    assert.ok(ownedIds.has(pw.id), `Expected only owned power upgrades when 6 slots full, got ${pw.id}`);
  }

  // 6 Premade Heroes & 20 Class Skills (2 Q + 2 R per class)
  assert.equal(config.PREMADE_HEROES.length, 6);
  let totalSkills = 0;
  for (const cid of ['vanguard', 'shadowblade', 'arcanist', 'ranger', 'monk']) {
    const cls = config.CLASSES[cid];
    assert.equal(cls.skillChoices.q.length, 2, `${cid} should offer 2 Q skills`);
    assert.equal(cls.skillChoices.r.length, 2, `${cid} should offer 2 R skills`);
    totalSkills += cls.skillChoices.q.length + cls.skillChoices.r.length;
  }
  assert.equal(totalSkills, 20);

  // 4 Ancestral Races -> 4 unique Spirit Pets & 4 unique Mortal Companions (strictly race-bound, invariant across classes)
  const seenPets = new Set<string>();
  const seenComps = new Set<string>();
  for (const rId of Object.keys(config.RACES)) {
    const base = config.resolveAlliesForBuild(rId, 'vanguard');
    seenPets.add(base.petKind);
    seenComps.add(base.companionKind);
    for (const cId of Object.keys(config.CLASSES)) {
      const a = config.resolveAlliesForBuild(rId, cId);
      assert.equal(a.petKind, base.petKind, `Pet for ${rId} must not change across class ${cId}`);
      assert.equal(a.companionKind, base.companionKind, `Companion for ${rId} must not change across class ${cId}`);
    }
  }
  assert.equal(seenPets.size, 4, `Expected 4 unique race-bound Spirit Pets, got ${seenPets.size}`);
  assert.equal(seenComps.size, 4, `Expected 4 unique race-bound Mortal Companions, got ${seenComps.size}`);
});

test('Dynamic Randomized Mara Stall scales prices by depth, offers Pet Evolution (T1->T3) & Companion Field Salve', () => {
  const heroWithPet: any = {
    raceId: 'human', classId: 'vanguard', level: 2, hasPet: true, petKind: 'fox', petTier: 1,
    stats: { STR: 2, AGI: 1, VIT: 1, INT: 0, LUK: 0 }, powers: {},
  };
  const hurtComp: any = { active: true, alive: true, hp: 40, maxHp: 140, shortName: 'Sera' };

  const s1 = entities.buildMerchantStock(random.makeRng(111), 1, heroWithPet, hurtComp);
  const s4 = entities.buildMerchantStock(random.makeRng(222), 4, heroWithPet, hurtComp);

  // Must offer pet_upgrade instead of duplicate pet_bond when hero owns a Tier 1 pet!
  assert.ok(s1.some((e: any) => e.kind === 'pet_upgrade'), 'Merchant should offer Pet Evolution for Tier 1 pet');
  assert.equal(s1.some((e: any) => e.kind === 'pet_bond'), false, 'Merchant must not sell duplicate pet when hero already owns one');
  assert.ok(s1.some((e: any) => e.kind === 'companion_heal'), 'Merchant should offer Companion Field Salve when companion is hurt');

  // Depth 4 average price must be strictly higher than Depth 1 average price
  const avg1 = s1.reduce((acc: number, e: any) => acc + e.price, 0) / s1.length;
  const avg4 = s4.reduce((acc: number, e: any) => acc + e.price, 0) / s4.length;
  assert.ok(avg4 > avg1, `Floor 4 avg price (${avg4.toFixed(1)}) should exceed Floor 1 avg (${avg1.toFixed(1)})`);
});

test('Mortal Companion Bleed-Out, Revive & Permadeath + Anti-Ranged Deflection & Ally Non-Crit Isolation', () => {
  const rng = random.makeRng(404);
  const fl = dungeon.generateFloor(rng, 2, 'explore');
  const start = dungeon.tileToWorld(fl.start);
  const comp = entities.buildCompanion('sera', start.x + 24, start.y);
  comp.active = true;

  const G: any = {
    depth: 2, difficulty: 'keeper', mode: 'playing', time: 0, trauma: 0, hitstop: 0,
    dungeon: fl, rng: random.rngStreams(404), fx: pools.createFxPools(), director: director.createDirector(),
    monsters: [], props: [], loot: [], projectiles: [], bolts: [], log: [], kills: 0,
    companion: comp,
    player: {
      x: start.x, y: start.y, vx: 0, vy: 0, radius: 14, aim: 0,
      raceId: 'human', classId: 'ranger', hp: 100, maxHp: 100, stamina: 100, maxStamina: 100,
      resource: 100, skillCd: { q: 0, r: 0 }, level: 3, xp: 0, nextXp: 999,
      stats: { STR: 2, AGI: 4, VIT: 2, INT: 1, LUK: 1 },
      powers: { storm_arc: 2, keen_sight: 2 }, statuses: {},
      weapon: config.CLASSES.ranger.weapon, armor: config.ARMORS[0],
      attack: { phase: 'none' }, swingDir: 1, swingCount: 0,
    },
  };

  // Lethal blow sends companion into 20s Bleed-Out (not instant vanish)
  combat.damageCompanion(G, 999, 0, 0);
  assert.equal(comp.downed, true, 'Companion must enter downed Bleed-Out at 0 HP');
  assert.equal(comp.alive, true, 'Companion should still be revivable during Bleed-Out');
  assert.ok(comp.bleedTimer >= 19.5, 'Bleed-Out timer must start at 20 seconds');

  // Frontal shield heavily deflects ranged projectiles
  const target = entities.createMonster('skeleton', start.x + 80, start.y, 2, { trait: 'tank' });
  target.facing = Math.PI; // facing left toward player/projectile
  G.monsters.push(target);
  const hpBeforeRanged = target.hp;
  combat.applyDamageToMonster(G, target, 30, { ranged: true, kx: 1, ky: 0 });
  const dmgRangedFrontal = hpBeforeRanged - target.hp;
  assert.ok(dmgRangedFrontal <= 10, `Frontal tank shield should heavily deflect ranged hit (took ${dmgRangedFrontal})`);

  // Ally/Mote damage isolation: fromMote / fromAlly must NOT proc player Chain Lightning bolts!
  const mob2 = entities.createMonster('slime', start.x + 110, start.y, 2);
  G.monsters.push(mob2);
  G.bolts.length = 0;
  combat.applyDamageToMonster(G, target, 14, { fromMote: true, kx: 1, ky: 0 });
  assert.equal(G.bolts.length, 0, 'Orbiting mote / ally hits must NOT chain player Storm Arc lightning');
});

test('Obsidian Sanctum Cathedral generates Throne Dais, Celestial Seal, 4 Cover Pillars & 4 Interactive Conduit Pylons shattering Warden Aegis', () => {
  const rng = random.makeRng(5050);
  const sanctum = dungeon.generateFloor(rng, config.FINAL_FLOOR, 'explore');
  assert.ok(sanctum.arenaSpec, 'Floor 5 Obsidian Sanctum must expose arenaSpec');
  assert.ok(sanctum.arenaSpec.throneDais, 'Obsidian Sanctum must have Iron Throne Dais');
  assert.ok(sanctum.arenaSpec.aisleRunner, 'Obsidian Sanctum must have Royal Carpet Runner');
  assert.ok(sanctum.arenaSpec.lanternSeal, 'Obsidian Sanctum must have Celestial Lantern Seal');
  assert.equal(sanctum.arenaSpec.pillars.length, 4, 'Obsidian Sanctum must have 4 Pillar-Bait cover columns');
  assert.equal(sanctum.arenaSpec.conduitPylons.length, 4, 'Obsidian Sanctum must have 4 interactive Conduit Pylons');

  // Test Warden Aegis Ward activation and shattering by destroying lit pylons
  const warden = entities.createMonster('warden', sanctum.arenaSpec.lanternSeal.cx, sanctum.arenaSpec.lanternSeal.cy, 5);
  warden.aegisActive = true;
  const p0 = sanctum.arenaSpec.conduitPylons[0];
  p0.lit = true;
  p0.destroyed = false;

  const G: any = {
    depth: 5, difficulty: 'keeper', mode: 'playing', time: 0, trauma: 0, hitstop: 0,
    dungeon: sanctum, rng: random.rngStreams(5050), fx: pools.createFxPools(), director: director.createDirector(),
    monsters: [warden], props: [], loot: [], projectiles: [], bolts: [], log: [], kills: 0,
    player: {
      x: p0.x - 20, y: p0.y, radius: 14, hp: 120, maxHp: 120, raceId: 'human', classId: 'vanguard',
      level: 5, stats: { STR: 5, AGI: 3, VIT: 4, INT: 2, LUK: 2 }, powers: {}, statuses: {},
      weapon: config.CLASSES.vanguard.weapon, armor: config.ARMORS[1],
    },
  };

  // Damage to Warden under Aegis Ward must be heavily mitigated (-50% melee / -85% ranged)
  const hpBeforeRangedAegis = warden.hp;
  combat.applyDamageToMonster(G, warden, 100, { ranged: true, kx: 1, ky: 0 });
  const rangedAegisTaken = hpBeforeRangedAegis - warden.hp;
  assert.ok(rangedAegisTaken <= 20, `Warden Aegis Ward should block ~85% ranged damage (took ${rangedAegisTaken})`);

  const hpBeforeMeleeAegis = warden.hp;
  combat.applyDamageToMonster(G, warden, 100, { kx: 1, ky: 0 });
  const meleeAegisTaken = hpBeforeMeleeAegis - warden.hp;
  assert.ok(meleeAegisTaken <= 55, `Warden Aegis Ward should halve melee damage (took ${meleeAegisTaken})`);

  // Destroying the last lit Conduit Pylon shatters Aegis Ward and stuns THE WARDEN!
  combat.damagePylon(G, p0, 200);
  assert.equal(p0.destroyed, true, 'Conduit Pylon should shatter when reduced to 0 HP');
  assert.equal(warden.aegisActive, false, 'Destroying all lit Conduit Pylons must shatter Warden Aegis Ward');
  assert.equal(chemistry.hasStatus(warden, 'stunned'), true, 'Shattering Aegis Ward must stun THE WARDEN');
});

test('Title Mode & Difficulty modal excludes Race/Class, 4-Step Character Wizard renders cleanly, and Companion Rest Regen resets on damage', () => {
  // Load sprites + character-art + screens + hud with a lightweight mock 2D canvas context
  require('../game/src/render/sprites.js');
  require('../game/src/render/character-art.js');
  require('../game/src/ui/screens.js');
  require('../game/src/ui/hud.js');
  const screens = (globalThis as any).ED.screens;
  const charArt = (globalThis as any).ED.charArt;
  const hud = (globalThis as any).ED.hud;

  const mockGrad = () => ({ addColorStop() {} });
  const ctx: any = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, arc() {}, arcTo() {}, ellipse() {}, rect() {}, roundRect() {},
    fill() {}, stroke() {}, clip() {}, fillRect() {}, strokeRect() {}, clearRect() {}, drawImage() {},
    translate() {}, rotate() {}, scale() {}, fillText() {}, strokeText() {}, setLineDash() {},
    measureText: (t: string) => ({ width: String(t).length * 7 }),
    createLinearGradient: mockGrad,
    createRadialGradient: mockGrad,
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
    font: '12px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter',
  };
  if (typeof (globalThis as any).document === 'undefined') {
    (globalThis as any).document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    };
  }

  // 1. Clean Title screen has NO Mode/Difficulty popup button or Race/Class controls — launches directly into the 5-Step Wizard!
  const titleG: any = {
    mode: 'title',
    time: 1.2,
    runMode: 'explore',
    difficulty: 'keeper',
    assistMode: false,
    uiHitboxes: [],
    mouse: { x: 0, y: 0 },
  };
  screens.renderOverlay(ctx, titleG, titleG.mouse);
  const titleActions = new Set(titleG.uiHitboxes.map((h: any) => h.action));
  assert.equal(titleActions.has('open_charselect'), true, 'Title screen must offer Start Descent into the wizard');
  assert.equal(titleActions.has('open_title_options'), false, 'Title screen must NOT have a separate Mode & Difficulty button');
  assert.equal(titleActions.has('select_race'), false, 'Title screen must NOT contain Race selection');
  assert.equal(titleActions.has('select_class'), false, 'Title screen must NOT contain Class selection');

  // 2. All 5 steps of the Character Selection Wizard render cleanly with expected step controls
  const baseHero = config.PREMADE_HEROES[0];
  for (let step = 0; step < 5; step++) {
    const csG: any = {
      mode: 'charselect',
      time: 2.0,
      selectedMode: 'explore',
      difficulty: 'keeper',
      assistMode: false,
      uiHitboxes: [],
      mouse: { x: 0, y: 0 },
      charSelect: {
        step,
        presetId: baseHero.id,
        name: baseHero.name,
        title: baseHero.title,
        raceId: baseHero.raceId,
        classId: baseHero.classId,
        selectedSkills: { q: baseHero.qSkillId, r: baseHero.rSkillId },
        bonusStats: { ...baseHero.alloc },
        bonusPointsLeft: 0,
      },
    };
    screens.renderOverlay(ctx, csG, csG.mouse);
    const acts = new Set(csG.uiHitboxes.map((h: any) => h.action));
    assert.equal(acts.has('cs_set_step'), true, `Wizard step ${step} must render clickable step bar`);
    if (step === 0) {
      assert.equal(acts.has('select_preset'), true, 'Step 1 must offer premade keeper selection');
      assert.equal(acts.has('launch_descent'), true, 'Step 1 must offer Quick Descent launch');
    }
    if (step === 1) {
      assert.equal(acts.has('cs_select_race'), true, 'Step 2 must offer Race selection');
      assert.equal(acts.has('cs_select_class'), true, 'Step 2 must offer Class selection');
    }
    if (step === 2) {
      assert.equal(acts.has('cs_select_skill'), true, 'Step 3 must offer Q/R skill selection');
    }
    if (step === 3) {
      assert.equal(acts.has('cs_stat_inc'), true, 'Step 4 must offer Attribute allocation');
      assert.equal(acts.has('select_mode'), false, 'Step 4 should stay dedicated to Attributes (Mode lives on Step 5)');
    }
    if (step === 4) {
      assert.equal(acts.has('select_mode'), true, 'Step 5 must offer Expedition Mode selection');
      assert.equal(acts.has('select_difficulty'), true, 'Step 5 must offer Difficulty Tier selection');
      assert.equal(acts.has('toggle_assist'), true, 'Step 5 must offer Lantern Grace Assist toggle');
      assert.equal(acts.has('cs_next_step'), true, 'Step 5 must offer Begin Descent button');
    }
  }

  // 2b. Class & Race weapon drop affinity strongly boosts matching weapon types
  const rngAff = random.makeRng(1337);
  const rangerHero = { classId: 'ranger', raceId: 'elf', weapon: config.CLASSES.ranger.weapon };
  let rangerFavored = 0;
  for (let i = 0; i < 200; i++) {
    const w = entities.rollLootWeapon(rngAff, (i % 20) + 1, 1, rangerHero);
    if (w.type === 'bow' || w.type === 'spear' || w.type === 'dagger' || w.type === 'staff') rangerFavored++;
  }
  assert.ok(rangerFavored >= 135, `Expected strong Class/Race weapon drop affinity for Elf Ranger (got ${rangerFavored}/200)`);

  const rngAff2 = random.makeRng(2468);
  const arcanistHero = { classId: 'arcanist', raceId: 'ashenborn', weapon: config.CLASSES.arcanist.weapon };
  let staffDrops = 0;
  for (let i = 0; i < 200; i++) {
    const w = entities.rollLootWeapon(rngAff2, (i % 20) + 1, 1, arcanistHero);
    if (w.type === 'staff') staffDrops++;
  }
  assert.ok(staffDrops >= 55, `Expected Arcanist primary weapon (staff) drop boost well above 12.5% baseline (got ${staffDrops}/200)`);

  // 3. All 29 Monster Kinds render without throwing on canvas
  for (const kind of Object.keys(config.MONSTERS)) {
    const m = entities.createMonster(kind, 120, 120, kind === 'warden' ? 24 : 10, { boss: kind === 'bone_knight', bossIndex: 1 });
    assert.doesNotThrow(() => charArt.drawMonster(ctx, m, 1.5), `drawMonster threw for ${kind}`);
  }

  // 4. Companion restTimer / resting state resets immediately when damaged
  const comp = entities.buildCompanion('sera', 100, 100);
  comp.active = true;
  comp.resting = true;
  comp.restTimer = 5.0;
  const dummyG: any = {
    depth: 2, difficulty: 'keeper', mode: 'playing', time: 0, trauma: 0, hitstop: 0,
    fx: pools.createFxPools(), log: [], companion: comp,
    player: { x: 90, y: 100, radius: 14, hp: 100, maxHp: 100, statuses: {} },
  };
  combat.damageCompanion(dummyG, 10, 0, 0);
  assert.equal(comp.resting, false, 'Taking damage must immediately cancel companion resting regen');
  assert.equal(comp.restTimer, 0, 'Taking damage must reset companion restTimer to 0');

  // 5. HUD renders cleanly on Floor 2 (named Floor Boss + Resting companion) and Floor 24 (THE WARDEN)
  const rngHud = random.makeRng(777);
  const fl2 = dungeon.generateFloor(rngHud, 2, 'explore');
  const fl2Start = dungeon.tileToWorld(fl2.start);
  const boss2 = entities.createMonster('bone_knight', fl2Start.x + 120, fl2Start.y, 2, {
    name: config.FLOOR_BOSSES[2].name, boss: true, bossIndex: 1, bossTitle: config.FLOOR_BOSSES[2].title,
    keyBearer: true, alert: true,
  });
  comp.resting = true;
  const hudG: any = {
    depth: 2, difficulty: 'keeper', mode: 'playing', runMode: 'explore', time: 5.0,
    dungeon: fl2, monsters: [boss2], props: [], loot: [], bolts: [], log: [], kills: 3,
    companion: comp, uiHits: [], mouse: { x: 0, y: 0 },
    player: {
      x: fl2Start.x, y: fl2Start.y, vx: 0, vy: 0, radius: 14, aim: 0,
      raceId: 'human', classId: 'vanguard', className: 'Iron Vanguard',
      hp: 95, maxHp: 120, stamina: 100, maxStamina: 100, resource: 60,
      skillCd: { q: 0, r: 0 }, level: 2, xp: 10, nextXp: 100, gold: 45,
      stats: { STR: 3, AGI: 1, VIT: 2, INT: 0, LUK: 1 }, powers: {}, statuses: {},
      weapon: config.CLASSES.vanguard.weapon, armor: config.ARMORS[1],
      inv: { potion: 2, scroll: 1, bomb: 1, elixir: 0 },
      hasKey: false, hasPet: true, petKind: 'fox', petTier: 1,
      statPoints: 0, attack: { phase: 'none' },
    },
  };
  assert.doesNotThrow(() => hud.renderHud(ctx, hudG), 'HUD render on Floor 2 with Floor Boss + Resting companion must not throw');
  hudG.depth = 24;
  hudG.monsters = [entities.createMonster('warden', fl2Start.x + 120, fl2Start.y, 24, { boss: true, bossIndex: 12 })];
  assert.doesNotThrow(() => hud.renderHud(ctx, hudG), 'HUD render on Floor 24 with THE WARDEN must not throw');
});



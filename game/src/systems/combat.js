// Emberdeep — Combat Engine: 8 Weapon Mechanisms (Fast 3-Hit Combo + RMB Heavy Guard-Break),
// 20 Selectable Q/R Class Skills, 7 Lingering Status Effects, Layered Multipliers,
// Anti-Ranged Monster Counterplay, Mortal Companion Bleed-Out & 3-Phase Obsidian Sanctum Warden.
// Gold strictly comes from chests, barrels, urns, and secret/check caches — NEVER loose coins from monsters.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config || (typeof require === 'function' ? require('../core/config.js') : null);
  const rnd = ED.random || (typeof require === 'function' ? require('../core/random.js') : null);
  const dng = ED.dungeon || (typeof require === 'function' ? require('../world/dungeon.js') : null);
  const chem = ED.chemistry || (typeof require === 'function' ? require('./chemistry.js') : null);
  const prog = ED.progression || (typeof require === 'function' ? require('./progression.js') : null);
  const ent = ED.entities || (typeof require === 'function' ? require('../world/entities.js') : null);

  const { FRAME_DATA, WEAPON_TYPES, DIFFICULTIES, FACTION_AFFINITY, armorReduction } = cfg;
  const { dist, angleTo, clamp } = rnd;
  const { moveActor, lineOfSight, circleHitsWall, findSafeFloorPos } = dng;

  // ---- Zero-GC Pooled FX Emitters ----
  function emitParticle(G, x, y, vx, vy, color, size = 3, life = 0.45, spark = false) {
    if (!G || !G.fx) return;
    const p = G.fx.particles.acquire();
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.floorY = y + 10;
    p.color = color; p.size = size; p.life = life; p.maxLife = life; p.spark = spark;
  }

  function emitBurst(G, x, y, color, count = 8, speed = 150, spark = false) {
    const scale = G.perf && G.perf.quality === 'low' ? 0.5 : G.perf && G.perf.quality === 'medium' ? 0.75 : 1;
    const n = Math.max(2, Math.round(count * scale));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const sp = speed * (0.45 + Math.random() * 0.75);
      emitParticle(G, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 28, color, 2.5 + Math.random() * 2.5, 0.28 + Math.random() * 0.25, spark);
    }
  }

  function emitRing(G, x, y, maxR, color, life = 0.34) {
    if (!G || !G.fx) return;
    const r = G.fx.rings.acquire();
    r.x = x; r.y = y; r.r = 10; r.maxR = maxR; r.color = color; r.life = life; r.maxLife = life;
  }

  let floaterSlot = 0;
  // Hero-anchored floaters (level-up, skill names, heals, damage taken)
  // stack in fixed vertical lanes above the hero instead of sharing one
  // band — simultaneous LEVEL UP + skill name + heal used to render as
  // unreadable overlapping text. Max 4 lanes; when full, a higher-priority
  // floater evicts the lowest-priority one, otherwise the new one is
  // dropped. Priority: level-up > damage taken > heal > skill/misc.
  // (Barks render in the HUD pill above the top lane.) Damage numbers on
  // monsters keep their wide spread around the target.
  const HERO_LANES = 4;
  const LANE_H = 25;
  function floaterPriority(text, big) {
    if (/^LEVEL \d/.test(text)) return 4;
    if (/^-\d+$/.test(text)) return 3;
    if (/^\+\d+/.test(text)) return 2;
    return big ? 1 : 0;
  }
  function emitFloater(G, x, y, text, color = '#fff', big = false) {
    if (!G || !G.fx) return;
    text = String(text);
    const p = G.player;
    const heroAnchored = !!(p && Math.abs(x - p.x) <= 44 && Math.abs(y - p.y) <= 44);
    if (heroAnchored) {
      const prio = floaterPriority(text, big);
      const active = [];
      G.fx.floaters.forEachActive((f) => { if (f.hero) active.push(f); });
      if (active.length >= HERO_LANES) {
        let worst = null;
        for (const f of active) if (!worst || f.prio < worst.prio) worst = f;
        if (!worst || prio <= worst.prio) return; // lanes full of more important text
        G.fx.floaters.release(worst);
        active.splice(active.indexOf(worst), 1);
      }
      const f = G.fx.floaters.acquire();
      f.hero = true; f.lane = active.length; f.prio = prio;
      f.x = p.x;
      // Stack above the highest current hero floater (they all rise at the
      // same speed, so lane separation is preserved for their lifetimes).
      f.y = active.length
        ? Math.min(...active.map((a) => a.y)) - LANE_H
        : p.y - 58;
      f.text = text; f.color = color; f.big = big;
      f.life = big ? 1.15 : 0.85;
      f.maxLife = f.life;
      return;
    }
    const f = G.fx.floaters.acquire();
    f.hero = false; f.lane = -1; f.prio = 0;
    const isNumber = /^-?[\d]/.test(text) || /^(CRIT|BACKSTAB)/.test(text);
    const spread = isNumber ? [-38, 38, -20, 20, 0][floaterSlot % 5] : [-10, 10, 0][floaterSlot % 3];
    const lift = isNumber ? (floaterSlot % 3) * 13 : 46 + (floaterSlot % 2) * 18;
    floaterSlot++;
    f.x = x + spread;
    f.y = y - 22 - lift;
    f.text = text;
    f.color = color;
    f.big = big;
    f.life = big ? 1.05 : 0.78;
    f.maxLife = f.life;
  }

  function emitSlashTrail(G, x, y, angle, dir, reach, color, style = 'arc', heavy = false) {
    if (!G || !G.fx) return;
    const t = G.fx.slashTrails.acquire();
    t.x = x; t.y = y; t.angle = angle; t.dir = dir; t.progress = 0; t.reach = reach;
    t.color = color; t.style = style; t.heavy = !!heavy;
    t.life = heavy ? 0.24 : 0.17;
    t.maxLife = t.life;
  }

  function emitRollGhost(G, x, y, face, color) {
    if (!G || !G.fx) return;
    const g = G.fx.rollGhosts.acquire();
    g.x = x; g.y = y; g.face = face; g.color = color; g.life = 0.26; g.maxLife = 0.26;
  }

  function emitKoGhost(G, m, kx, ky) {
    if (!G || !G.fx) return;
    const k = G.fx.koGhosts.acquire();
    k.kind = m.kind; k.x = m.x; k.y = m.y; k.radius = m.radius;
    k.color = m.color; k.dark = m.dark;
    k.vx = kx * 0.65; k.vy = ky * 0.65 - 30;
    k.spin = (Math.random() < 0.5 ? -1 : 1) * 7.5;
    k.life = 0.36; k.maxLife = 0.36;
  }

  function addTrauma(G, amount) {
    G.trauma = Math.min(1, (G.trauma || 0) + amount);
  }

  function addLog(G, text, color = '#e2e8f0') {
    if (!G.log) G.log = [];
    G.log.unshift({ text, color, time: 5.5 });
    if (G.log.length > 4) G.log.length = 4;
  }

  function sfx(name) {
    if (ED.audio) ED.audio.playSfx(name);
  }

  function notifyTutorial(G, ev) {
    if (ED.tutorial && ED.tutorial.notify) ED.tutorial.notify(G, ev);
  }

  function gainClassResource(p, amount) {
    if (!p || !amount) return;
    const st = prog.buildStats(p);
    p.resource = Math.min(st.resourceMax, (p.resource || 0) + amount);
  }

  function difficultyProfile(G) {
    if (G && G.difficulty && DIFFICULTIES && DIFFICULTIES[G.difficulty]) {
      return DIFFICULTIES[G.difficulty];
    }
    return (DIFFICULTIES && DIFFICULTIES.keeper) || { playerDmgTaken: 1, goldMult: 1, luckBonus: 0 };
  }

  function getActivePylons(G) {
    if (!G || !G.dungeon || !G.dungeon.arenaSpec || !G.dungeon.arenaSpec.conduitPylons) return [];
    return G.dungeon.arenaSpec.conduitPylons;
  }

  // ---- Interactive Lantern Conduit Pylon Damage (Obsidian Sanctum Phase II / III) ----
  function damagePylon(G, pylon, rawDmg) {
    if (!pylon || !pylon.lit || pylon.destroyed) return false;
    const dmg = Math.max(1, Math.round(rawDmg));
    pylon.hp = Math.max(0, pylon.hp - dmg);
    pylon.hitFlash = 0.16;
    sfx('hit');
    emitBurst(G, pylon.x, pylon.y, '#ffd166', 8, 165, true);
    emitFloater(G, pylon.x, pylon.y - 26, `${dmg}`, '#ffd166');
    if (pylon.hp <= 0) {
      pylon.destroyed = true;
      pylon.lit = false;
      sfx('guard_break');
      addTrauma(G, 0.34);
      emitRing(G, pylon.x, pylon.y, 115, '#ffd166', 0.42);
      emitBurst(G, pylon.x, pylon.y, '#c084fc', 18, 230, true);
      emitFloater(G, pylon.x, pylon.y - 30, 'PYLON SHATTERED!', '#ffd166', true);

      const remainingLit = getActivePylons(G).filter((pl) => pl.lit && !pl.destroyed);
      const warden = G.monsters && G.monsters.find((m) => m.kind === 'warden' && m.hp > 0);
      if (warden && remainingLit.length === 0 && warden.aegisActive) {
        warden.aegisActive = false;
        chem.applyStatus(warden, 'stunned', 2.2);
        emitRing(G, warden.x, warden.y, 165, '#5eead4', 0.5);
        emitFloater(G, warden.x, warden.y - warden.radius - 22, 'CONDUIT SHATTERED!', '#5eead4', true);
        addLog(G, "THE WARDEN's Aegis Ward shatters — strike while he is staggered!", '#5eead4');
        applyDamageToMonster(G, warden, 65, {
          pylonRecoil: true, ignoreShield: true, fromSkill: true, element: 'storm', hitstop: 6, knockback: 100,
        });
      }
    }
    return true;
  }

  // ---- Container Drops (Gold ONLY comes from barrels, urns, chests, and check caches) ----
  function spawnGoldDrop(G, x, y, amount) {
    const pos = findSafeFloorPos(G.dungeon, x, y, 10);
    const race = prog.raceDef(G.player);
    const diff = difficultyProfile(G);
    const scarabBonus = (G.pet && G.pet.kind === 'scarab') ? (1 + (G.pet.tier || 1) * 0.12) : 1;
    const finalAmt = Math.max(1, Math.round(amount * (race.goldBonus || 1) * (diff.goldMult || 1) * scarabBonus));
    G.loot.push({
      id: Math.random(),
      kind: 'gold',
      x: pos.x, y: pos.y,
      amount: finalAmt,
      bob: Math.random() * 6,
      color: '#ffd166',
    });
  }

  function spawnGearDrop(G, x, y, kind, payload) {
    const pos = findSafeFloorPos(G.dungeon, x, y, 12);
    G.loot.push({
      id: Math.random(),
      kind, // 'weapon' | 'armor' | 'item' | 'key' | 'skillbook' | 'heart' | 'pet_bond'
      x: pos.x, y: pos.y,
      payload,
      bob: Math.random() * 6,
      rarity: payload && payload.rarity ? payload.rarity : (kind === 'key' || kind === 'heart' || kind === 'skillbook' || kind === 'pet_bond' ? 'legendary' : 'rare'),
    });
  }

  function breakProp(G, prop) {
    if (prop.broken) return;
    prop.broken = true;
    sfx('break');
    emitBurst(G, prop.x, prop.y, prop.kind === 'barrel' ? '#c88d55' : '#a78bfa', 12, 145);
    if (ED.hallArt && ED.hallArt.stampDecal) {
      ED.hallArt.stampDecal(G.dungeon, prop.kind === 'barrel' ? 'wood' : 'rubble', prop.x, prop.y, 16, prop.kind === 'barrel' ? '#7c4a21' : '#5b4b8a');
    }
    const rng = G.rng.loot;
    const goldAmt = rng.int(4, 8) + G.depth * 2;
    spawnGoldDrop(G, prop.x, prop.y, goldAmt);
    if (rng.chance(0.22)) {
      spawnGearDrop(G, prop.x + 14, prop.y, 'item', rng.chance(0.65) ? 'potion' : 'bomb');
    }
  }

  // ---- Player Attacks: LMB Fast 3-Hit Combo & RMB Heavy Guard-Break across ALL 8 Weapons ----
  function startAttack(G, mode = 'fast') {
    const p = G.player;
    if (p.attack && p.attack.phase !== 'none') return false;
    const w = p.weapon;
    const baseSpec = WEAPON_TYPES[w.type] || WEAPON_TYPES.sword;
    const isHeavy = (mode === 'heavy' || mode === true) && !!baseSpec.heavy;
    const spec = isHeavy ? { ...baseSpec, ...baseSpec.heavy } : baseSpec;
    const stats = prog.buildStats(p);

    const stamCost = Math.max(3, Math.round(spec.stamina * stats.staminaCostScale));
    if (p.stamina < stamCost) {
      emitFloater(G, p.x, p.y - 10, 'WINDED', '#fb923c');
      return false;
    }
    p.stamina = Math.max(0, p.stamina - stamCost);
    p.staminaDelay = isHeavy ? 0.72 : 0.52;

    if (isHeavy) {
      p.comboStep = 0;
      p.comboTimer = 0;
      p.swingDir = -(p.swingDir || 1);
    } else {
      if ((p.comboTimer || 0) > 0 && (p.comboStep || 0) > 0 && (p.comboStep || 0) < 3) {
        p.comboStep++;
      } else {
        p.comboStep = 1;
      }
      p.comboTimer = 0.85;
      p.swingDir = p.comboStep === 2 ? -1 : 1;
    }
    p.swingCount = (p.swingCount || 0) + 1;

    const rate = stats.attackRate * (chem.hasStatus(p, 'haste') ? 1.18 : 1);
    const comboFinisher = !isHeavy && p.comboStep === 3;

    p.attack = {
      mode: isHeavy ? 'heavy' : 'fast',
      heavy: isHeavy,
      comboStep: p.comboStep || 0,
      comboFinisher,
      phase: 'startup',
      timer: (spec.startup / 60) / rate,
      startupDur: (spec.startup / 60) / rate,
      activeDur: (spec.active / 60) / rate,
      recoveryDur: (spec.recovery / 60) / rate,
      angle: p.aim,
      dir: p.swingDir,
      spec,
      weapon: w,
      hitIds: new Set(),
      fired: false,
    };
    p.sneaking = false;
    sfx(isHeavy ? 'heavy' : (w.type === 'hand' ? 'punch' : 'swing'));
    notifyTutorial(G, isHeavy ? 'heavy' : 'attack');
    return true;
  }

  function hitPylonsInRadius(G, cx, cy, radius, dmg) {
    for (const pl of getActivePylons(G)) {
      if (pl.lit && !pl.destroyed && dist(cx, cy, pl.x, pl.y) <= radius + (pl.radius || 18)) {
        damagePylon(G, pl, dmg);
      }
    }
  }

  // ---- Active Class Skills (All 20 Selectable Q/R Class Skills!) ----
  function castClassSkill(G, slot) {
    const p = G.player;
    const st = prog.buildStats(p);
    const skill = prog.resolveClassSkill ? prog.resolveClassSkill(p, slot) : (st.cls && st.cls.skills && st.cls.skills[slot]);
    if (!skill) return false;

    if (!p.skillCd) p.skillCd = { q: 0, r: 0 };
    if ((p.skillCd[slot] || 0) > 0) {
      emitFloater(G, p.x, p.y - 16, `${Math.ceil(p.skillCd[slot])}s`, '#94a3b8');
      return false;
    }
    if ((p.resource || 0) < skill.cost) {
      emitFloater(G, p.x, p.y - 16, `NEED ${skill.cost} ${st.resourceDef.label}`, st.resourceDef.color);
      return false;
    }

    p.resource = Math.max(0, p.resource - skill.cost);
    p.skillCd[slot] = skill.cd;
    p.sneaking = false;
    const skillDmg = Math.round(st.dmg * 1.42 * st.skillDmgMult);
    const elem = (p.weapon && p.weapon.element) || 'ember';
    const aim = p.aim || 0;

    sfx('skill');
    addTrauma(G, slot === 'r' ? 0.36 : 0.22);
    emitFloater(G, p.x, p.y - 28, skill.name.toUpperCase(), st.resourceDef.color, true);
    notifyTutorial(G, 'skill');

    if (skill.id === 'whirlwind') {
      emitRing(G, p.x, p.y, 134, '#f97316', 0.34);
      emitSlashTrail(G, p.x, p.y, aim, 1, 134, '#ff9a4d', 'whirl', true);
      hitPylonsInRadius(G, p.x, p.y, 134, Math.round(skillDmg * 1.15));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 134 + m.radius) {
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.15), {
            element: 'ember', knockback: 460, hitstop: 4, ignoreShield: true, fromSkill: true, applyStatus: 'bleed',
          });
        }
      }
      for (const prop of G.props) {
        if (!prop.broken && (prop.kind === 'barrel' || prop.kind === 'urn') && dist(p.x, p.y, prop.x, prop.y) < 134) breakProp(G, prop);
      }
    } else if (skill.id === 'shield_charge') {
      // Iron Vanguard Alt Q: Armored dash shattering shields + Aegis buff
      const sx = p.x, sy = p.y;
      moveActor(G.dungeon, p, Math.cos(aim) * 165, Math.sin(aim) * 165);
      p.invuln = Math.max(p.invuln, 0.38);
      chem.applyStatus(p, 'shield', 5.0);
      emitRollGhost(G, sx, sy, Math.cos(aim) < 0 ? -1 : 1, '#60a5fa');
      emitRing(G, p.x, p.y, 96, '#60a5fa', 0.34);
      hitPylonsInRadius(G, p.x, p.y, 96, Math.round(skillDmg * 1.25));
      for (const m of G.monsters) {
        if (m.hp > 0 && pointToSegmentDist(m.x, m.y, sx, sy, p.x, p.y) <= m.radius + 36) {
          chem.applyStatus(m, 'stunned', 1.25);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.25), {
            angle: aim, element: 'ember', knockback: 620, hitstop: 6, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'sovereign_slam') {
      moveActor(G.dungeon, p, Math.cos(aim) * 140, Math.sin(aim) * 140);
      p.invuln = Math.max(p.invuln, 0.35);
      emitRing(G, p.x, p.y, 168, '#ffd166', 0.45);
      emitBurst(G, p.x, p.y, '#ff9a4d', 18, 220, true);
      if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'scorch', p.x, p.y, 38, '#1a0c08');
      hitPylonsInRadius(G, p.x, p.y, 168, Math.round(skillDmg * 1.7));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 168 + m.radius) {
          chem.applyStatus(m, 'stunned', 1.5);
          chem.applyStatus(m, 'curse', 5.0);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.72), {
            element: 'ember', knockback: 680, hitstop: 8, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'crimson_cleave') {
      // Iron Vanguard Alt R: Twin blazing greatsword shockwaves inflicting Burn & Bleed
      emitSlashTrail(G, p.x, p.y, aim, 1, 130, '#f43f5e', 'arc', true);
      emitRing(G, p.x, p.y, 118, '#fb923c', 0.38);
      for (const off of [-0.22, 0.22]) {
        const a = aim + off;
        G.projectiles.push({
          from: 'player', kind: 'orb',
          x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 22,
          vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
          radius: 13, dmg: Math.round(skillDmg * 1.38), element: 'ember',
          color: '#fb923c', life: 0.72, maxDist: 340, traveled: 0,
          pierce: 4, ignoreShield: true, fromSkill: true, applyStatus: 'burn', altStatus: 'bleed',
        });
      }
    } else if (skill.id === 'shadowstep') {
      emitRollGhost(G, p.x, p.y, Math.cos(aim) < 0 ? -1 : 1, '#2dd4bf');
      let target = null, bestD = 250;
      for (const m of G.monsters) {
        if (m.hp <= 0) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        if (d < bestD && lineOfSight(G.dungeon, p.x, p.y, m.x, m.y)) { bestD = d; target = m; }
      }
      if (target) {
        const behind = findSafeFloorPos(G.dungeon, target.x + Math.cos(aim) * (target.radius + 22), target.y + Math.sin(aim) * (target.radius + 22), p.radius);
        p.x = behind.x; p.y = behind.y;
      } else {
        moveActor(G.dungeon, p, Math.cos(aim) * 145, Math.sin(aim) * 145);
      }
      p.invuln = Math.max(p.invuln, 0.36);
      emitRing(G, p.x, p.y, 92, '#5eead4', 0.28);
      emitSlashTrail(G, p.x, p.y, aim, 1, 96, '#5eead4', 'cross', true);
      hitPylonsInRadius(G, p.x, p.y, 105, Math.round(skillDmg * 1.2));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 105 + m.radius) {
          chem.applyStatus(m, 'bleed', 4.5);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.2), {
            element: 'storm', knockback: 220, hitstop: 5, backstab: true, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'venom_fan') {
      // Shadowblade Alt Q: Back-vault + 3 toxic daggers (Poison + Bleed)
      moveActor(G.dungeon, p, -Math.cos(aim) * 85, -Math.sin(aim) * 85);
      p.invuln = Math.max(p.invuln, 0.28);
      emitRing(G, p.x, p.y, 68, '#4ade80', 0.26);
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.17;
        G.projectiles.push({
          from: 'player', kind: 'arrow',
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 680, vy: Math.sin(a) * 680,
          radius: 6, dmg: Math.round(skillDmg * 0.92), element: 'storm',
          color: '#4ade80', life: 0.72, maxDist: 330, traveled: 0,
          pierce: 1, ignoreShield: true, fromSkill: true, applyStatus: 'poison', altStatus: 'bleed',
        });
      }
    } else if (skill.id === 'phantom_lotus') {
      chem.applyStatus(p, 'haste', 5);
      p.invuln = Math.max(p.invuln, 0.4);
      emitRing(G, p.x, p.y, 110, '#5eead4', 0.34);
      for (let i = 0; i < 8; i++) {
        const a = aim + (i / 8) * Math.PI * 2;
        G.projectiles.push({
          from: 'player', kind: 'arrow',
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 640, vy: Math.sin(a) * 640,
          radius: 6, dmg: Math.round(skillDmg * 1.12), element: 'storm',
          color: '#5eead4', life: 0.75, maxDist: 350, traveled: 0,
          pierce: 2, ignoreShield: true, fromSkill: true, applyStatus: 'shock',
        });
      }
    } else if (skill.id === 'eclipse_eviscerate') {
      // Shadowblade Alt R: Twin shadow-dash cross slash with heavy Bleed & Curse
      const sx = p.x, sy = p.y;
      moveActor(G.dungeon, p, Math.cos(aim) * 175, Math.sin(aim) * 175);
      p.invuln = Math.max(p.invuln, 0.46);
      emitRollGhost(G, sx, sy, Math.cos(aim) < 0 ? -1 : 1, '#a855f7');
      emitSlashTrail(G, p.x, p.y, aim, 1, 128, '#c084fc', 'cross', true);
      emitRing(G, p.x, p.y, 130, '#a855f7', 0.4);
      hitPylonsInRadius(G, p.x, p.y, 130, Math.round(skillDmg * 1.6));
      for (const m of G.monsters) {
        if (m.hp > 0 && (pointToSegmentDist(m.x, m.y, sx, sy, p.x, p.y) <= m.radius + 46 || dist(p.x, p.y, m.x, m.y) < 118 + m.radius)) {
          chem.applyStatus(m, 'bleed', 5.5, 2);
          chem.applyStatus(m, 'curse', 5.5);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.62), {
            element: 'storm', knockback: 260, hitstop: 7, backstab: true, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'aether_lance') {
      emitRing(G, p.x, p.y, 64, '#67e8f9', 0.28);
      G.projectiles.push({
        from: 'player', kind: 'power_arrow',
        x: p.x + Math.cos(aim) * 20, y: p.y + Math.sin(aim) * 20,
        vx: Math.cos(aim) * 760, vy: Math.sin(aim) * 760,
        radius: 10, dmg: Math.round(skillDmg * 1.32), element: 'frost',
        color: '#67e8f9', life: 0.85, maxDist: 420, traveled: 0,
        pierce: 4, nova: true, novaRadius: 84, ignoreShield: true, fromSkill: true, applyStatus: 'slow',
      });
    } else if (skill.id === 'ember_sigil') {
      // Arcanist Alt Q: Fiery rune detonation ahead of hero applying Burn & Curse
      const tx = p.x + Math.cos(aim) * 145;
      const ty = p.y + Math.sin(aim) * 145;
      const safe = findSafeFloorPos(G.dungeon, tx, ty, 14);
      emitRing(G, safe.x, safe.y, 122, '#ff9a4d', 0.4);
      emitBurst(G, safe.x, safe.y, '#fb923c', 18, 210, true);
      if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'scorch', safe.x, safe.y, 34, '#240f08');
      hitPylonsInRadius(G, safe.x, safe.y, 122, Math.round(skillDmg * 1.35));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(safe.x, safe.y, m.x, m.y) < 122 + m.radius) {
          chem.applyStatus(m, 'burn', 4.5, 2);
          chem.applyStatus(m, 'curse', 5.0);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.35), {
            element: 'ember', knockback: 310, hitstop: 5, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'astral_cataclysm') {
      emitRing(G, p.x, p.y, 205, '#c084fc', 0.5);
      emitBurst(G, p.x, p.y, '#c084fc', 20, 240, true);
      if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'frost', p.x, p.y, 44, '#818cf8');
      hitPylonsInRadius(G, p.x, p.y, 205, Math.round(skillDmg * 1.55));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 205 + m.radius) {
          chem.applyStatus(m, 'shock', 4.5);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.55), {
            element: 'storm', knockback: 380, hitstop: 6, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'glacial_prison') {
      // Arcanist Alt R: Flash-freeze nearby foes solid (sets up 1.5x Shatter!)
      emitRing(G, p.x, p.y, 195, '#67e8f9', 0.48);
      emitBurst(G, p.x, p.y, '#bae6fd', 22, 220, true);
      if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'frost', p.x, p.y, 48, '#67e8f9');
      hitPylonsInRadius(G, p.x, p.y, 195, Math.round(skillDmg * 1.45));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 195 + m.radius) {
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.38), {
            element: 'frost', knockback: 200, hitstop: 5, ignoreShield: true, fromSkill: true,
          });
          if (m.hp > 0) chem.applyStatus(m, 'frozen', 2.4);
        }
      }
    } else if (skill.id === 'volley_fan') {
      for (let i = -2; i <= 2; i++) {
        const a = aim + i * 0.14;
        G.projectiles.push({
          from: 'player', kind: 'arrow',
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 700, vy: Math.sin(a) * 700,
          radius: 5.5, dmg: Math.round(skillDmg * 0.82), element: elem,
          color: '#34d399', life: 0.72, maxDist: 360, traveled: 0,
          pierce: 1, fromSkill: true, applyStatus: 'bleed',
        });
      }
    } else if (skill.id === 'frost_snare') {
      // Ranger Alt Q: Vault back + freezing gale halting chargers
      moveActor(G.dungeon, p, -Math.cos(aim) * 95, -Math.sin(aim) * 95);
      p.invuln = Math.max(p.invuln, 0.30);
      emitRing(G, p.x, p.y, 92, '#67e8f9', 0.32);
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.22;
        G.projectiles.push({
          from: 'player', kind: 'arrow',
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 640, vy: Math.sin(a) * 640,
          radius: 7, dmg: Math.round(skillDmg * 0.95), element: 'frost',
          color: '#67e8f9', life: 0.72, maxDist: 350, traveled: 0,
          pierce: 1, ignoreShield: true, fromSkill: true, applyStatus: 'frozen',
        });
      }
    } else if (skill.id === 'tempest_piercer') {
      emitRing(G, p.x, p.y, 76, '#34d399', 0.32);
      G.projectiles.push({
        from: 'player', kind: 'power_arrow',
        x: p.x + Math.cos(aim) * 20, y: p.y + Math.sin(aim) * 20,
        vx: Math.cos(aim) * 900, vy: Math.sin(aim) * 900,
        radius: 9, dmg: Math.round(skillDmg * 1.8), element: 'storm',
        color: '#fde047', life: 0.9, maxDist: 460, traveled: 0,
        pierce: 6, nova: true, novaRadius: 92, ignoreShield: true, forceCrit: true, fromSkill: true, applyStatus: 'shock',
      });
    } else if (skill.id === 'venom_rain') {
      // Ranger Alt R: Briar hail around aimed target point inflicting Poison & Bleed
      const tx = p.x + Math.cos(aim) * 175;
      const ty = p.y + Math.sin(aim) * 175;
      const safe = findSafeFloorPos(G.dungeon, tx, ty, 16);
      emitRing(G, safe.x, safe.y, 150, '#4ade80', 0.48);
      emitBurst(G, safe.x, safe.y, '#86efac', 22, 230, true);
      hitPylonsInRadius(G, safe.x, safe.y, 150, Math.round(skillDmg * 1.48));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(safe.x, safe.y, m.x, m.y) < 150 + m.radius) {
          chem.applyStatus(m, 'poison', 6.0, 2);
          chem.applyStatus(m, 'bleed', 5.0, 2);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.48), {
            element: 'storm', knockback: 240, hitstop: 5, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'palm_breaker') {
      moveActor(G.dungeon, p, Math.cos(aim) * 120, Math.sin(aim) * 120);
      p.invuln = Math.max(p.invuln, 0.25);
      emitSlashTrail(G, p.x, p.y, aim, 1, 108, '#fbbf24', 'fist', true);
      emitRing(G, p.x + Math.cos(aim) * 34, p.y + Math.sin(aim) * 34, 88, '#fbbf24', 0.3);
      hitPylonsInRadius(G, p.x + Math.cos(aim) * 34, p.y + Math.sin(aim) * 34, 96, Math.round(skillDmg * 1.3));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 118 + m.radius) {
          chem.applyStatus(m, 'stunned', 1.1);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.3), {
            angle: aim, element: 'ember', knockback: 920, hitstop: 7, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'thunder_kick') {
      // Monk Alt Q: Spinning lightning arc breaking shields + Shock
      emitRing(G, p.x, p.y, 124, '#c084fc', 0.34);
      emitSlashTrail(G, p.x, p.y, aim, 1, 122, '#fde047', 'whirl', true);
      hitPylonsInRadius(G, p.x, p.y, 124, Math.round(skillDmg * 1.25));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 124 + m.radius) {
          chem.applyStatus(m, 'shock', 4.5);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.25), {
            element: 'storm', knockback: 540, hitstop: 5, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'hundred_fists') {
      chem.applyStatus(p, 'shield', 6);
      chem.applyStatus(p, 'haste', 5);
      p.invuln = Math.max(p.invuln, 0.45);
      emitRing(G, p.x, p.y, 152, '#fbbf24', 0.45);
      emitBurst(G, p.x, p.y, '#ffd166', 20, 220, true);
      hitPylonsInRadius(G, p.x, p.y, 152, Math.round(skillDmg * 1.65));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 152 + m.radius) {
          chem.applyStatus(m, 'bleed', 4.5);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.65), {
            element: 'ember', knockback: 620, hitstop: 7, forceCrit: true, ignoreShield: true, fromSkill: true,
          });
        }
      }
    } else if (skill.id === 'dragon_uppercut') {
      // Monk Alt R: Blazing dragon nova inflicting Burn, Stun & massive force
      moveActor(G.dungeon, p, Math.cos(aim) * 95, Math.sin(aim) * 95);
      p.invuln = Math.max(p.invuln, 0.42);
      emitRing(G, p.x, p.y, 162, '#fb923c', 0.46);
      emitBurst(G, p.x, p.y, '#ffd166', 24, 250, true);
      hitPylonsInRadius(G, p.x, p.y, 162, Math.round(skillDmg * 1.75));
      for (const m of G.monsters) {
        if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 162 + m.radius) {
          chem.applyStatus(m, 'burn', 5.0, 2);
          chem.applyStatus(m, 'stunned', 1.4);
          applyDamageToMonster(G, m, Math.round(skillDmg * 1.75), {
            angle: aim, element: 'ember', knockback: 860, hitstop: 8, ignoreShield: true, fromSkill: true,
          });
        }
      }
    }

    return true;
  }

  function firePlayerProjectile(G, p, angle, weapon, spec, isHeavy) {
    const kind = spec.ranged || 'arrow';
    const isArrow = kind === 'arrow' || kind === 'power_arrow';
    const isOrb = kind === 'orb';
    const speed = kind === 'power_arrow' ? 840 : isArrow ? 650 : isOrb ? 400 : 490;
    const baseDmg = prog.buildStats(p).dmg;
    const dmg = Math.round(baseDmg * (spec.dmgMult || 1));
    const maxDist = spec.maxRange || (isHeavy ? 410 : 330);
    G.projectiles.push({
      from: 'player',
      kind,
      x: p.x + Math.cos(angle) * 20,
      y: p.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: isOrb ? 12 : kind === 'power_arrow' ? 8 : isArrow ? 5 : 8,
      dmg,
      element: weapon.element || 'ember',
      color: isOrb ? '#c084fc' : kind === 'power_arrow' ? '#fde047' : isArrow ? '#ffd166' : '#c084fc',
      life: isHeavy ? 1.05 : 0.88,
      maxDist,
      traveled: 0,
      nova: !!spec.nova,
      novaRadius: spec.novaRadius || 84,
      pierce: spec.pierce ?? 0,
      ignoreShield: !!spec.guardBreak,
      heavy: !!isHeavy,
      ranged: true,
      knockback: spec.knockback || 185,
      hitstop: spec.hitstop || 2,
    });
  }

  function applyDamageToMonster(G, m, rawDmg, opts = {}) {
    if (!m || m.hp <= 0) return 0;
    const p = G.player;
    const rng = G.rng.combat;
    const stats = prog.buildStats(p);
    const isAlly = !!(opts.fromAlly || opts.fromMote);
    const isRanged = !!opts.ranged;
    let dmg = rawDmg;

    // 1. Warden Aegis Ward (Phase II/III active while Conduit Pylons are lit)
    if (m.kind === 'warden' && m.aegisActive && !opts.pylonRecoil) {
      if (isRanged && !opts.ignoreShield) {
        dmg = Math.max(1, Math.round(dmg * 0.15));
        emitBurst(G, m.x, m.y, '#ffd166', 8, 175, true);
        emitFloater(G, m.x, m.y - m.radius - 8, 'AEGIS WARD!', '#ffd166');
      } else {
        dmg = Math.max(1, Math.round(dmg * 0.50));
      }
    }

    // 2. Anti-Ranged Arcane Projectile Ward (Cultists & Wraiths)
    if (isRanged && m.wardTimer > 0 && !opts.ignoreShield) {
      dmg = Math.max(1, Math.round(dmg * 0.15));
      emitRing(G, m.x, m.y, m.radius + 20, '#c084fc', 0.24);
      emitFloater(G, m.x, m.y - m.radius, 'WARDED!', '#c084fc');
    }

    // 3. Frontal Shield Block (Tank trait + Golem / Forge Juggernaut frontal buckler vs ranged)
    const hasFrontShield = (m.trait === 'tank' || (isRanged && m.shieldedFront)) && !chem.hasStatus(m, 'stunned') && !chem.hasStatus(m, 'frozen');
    if (hasFrontShield) {
      if (opts.ignoreShield && m.trait === 'tank') {
        m.trait = 'none';
        chem.applyStatus(m, 'stunned', 0.85);
        sfx('guard_break');
        emitBurst(G, m.x, m.y, '#60a5fa', 12, 210, true);
        emitFloater(G, m.x, m.y - m.radius - 10, 'GUARD BREAK!', '#60a5fa', true);
      } else if (!opts.ignoreShield) {
        const incoming = angleTo(m.x, m.y, opts.srcX ?? p.x, opts.srcY ?? p.y);
        let diff = Math.abs(incoming - m.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.15) {
          dmg = Math.max(1, Math.round(dmg * (isRanged ? 0.25 : 0.35)));
          emitBurst(G, m.x, m.y, '#93c5fd', 7, 160, true);
          emitFloater(G, m.x, m.y - m.radius, isRanged ? 'DEFLECTED!' : 'BLOCKED (RMB)', '#60a5fa');
        }
      }
    }

    // 4. Anti-Sniper Gap-Closing Pounce when hit from afar by ranged shots!
    if (isRanged && !isAlly && m.kind !== 'warden' && (m.pounceAntiRange || m.trait === 'charger' || m.trait === 'leaper')) {
      const dToP = dist(m.x, m.y, p.x, p.y);
      if (dToP > 170 && dToP < 420 && (m.pounceCd || 0) <= 0 && m.windup <= 0 && !chem.hasStatus(m, 'stunned') && !chem.hasStatus(m, 'frozen')) {
        m.pounceCd = 4.2;
        m.windupKind = 'charge';
        m.windupMax = 0.44;
        m.windup = 0.44;
        m.telegraphAngle = angleTo(m.x, m.y, p.x, p.y);
        emitFloater(G, m.x, m.y - m.radius - 10, 'POUNCE!', '#f43f5e');
      }
    }

    // 5. Monster Faction Elemental Affinity (Weakness / Resistance)
    const element = opts.element || (!isAlly && p.weapon && p.weapon.element) || null;
    const affMap = FACTION_AFFINITY && m.race ? FACTION_AFFINITY[m.race] : null;
    const elemAff = (affMap && element && affMap[element]) || 1;
    if (elemAff !== 1) dmg = Math.max(1, Math.round(dmg * elemAff));

    // 6. Status Vulnerability & Buff Multipliers
    if (chem.hasStatus(m, 'shielded')) dmg = Math.max(1, Math.round(dmg * 0.65));
    const vulnMult = chem.incomingDamageMultiplier ? chem.incomingDamageMultiplier(m) : (chem.hasStatus(m, 'curse') ? 1.25 : 1);
    if (vulnMult !== 1) dmg = Math.round(dmg * vulnMult);

    // 7. Frozen Shatter Multiplier (1.50x burst when smashing a Frozen foe!)
    let shattered = false;
    if (chem.hasStatus(m, 'frozen') && !opts.fromMote && (!isRanged || opts.heavy || opts.fromSkill)) {
      chem.removeStatus(m, 'frozen');
      dmg = Math.round(dmg * 1.50);
      shattered = true;
      emitRing(G, m.x, m.y, 74, '#bae6fd', 0.34);
      emitBurst(G, m.x, m.y, '#67e8f9', 14, 215, true);
    }

    // 8. Player-Only Multipliers (Allies & Motes NEVER inherit player PRD crits or passive amps!)
    let backstab = false;
    let isCrit = false;
    if (isAlly) {
      if (m.kind === 'warden') dmg = Math.max(1, Math.round(dmg * 0.60));
    } else {
      if (chem.hasStatus(p, 'might')) dmg = Math.round(dmg * 1.28);
      if ((m.elite || m.kind === 'warden') && prog.powerRank(p, 'warden_slayer') > 0) {
        dmg = Math.round(dmg * (1 + prog.powerRank(p, 'warden_slayer') * 0.22));
      }
      if (opts.backstab) {
        backstab = true;
        dmg = Math.round(dmg * (1.70 + prog.powerRank(p, 'shadow_veil') * 0.55));
      }
      const critChance = stats.critChance + (chem.hasStatus(p, 'fury') ? 0.22 : 0) + (backstab ? 0.32 : 0);
      if (!p._prd) p._prd = {};
      isCrit = !!(opts.forceCrit || prog.prdRoll(rng, p._prd, 'crit', critChance));
      if (isCrit) dmg = Math.round(dmg * stats.critMult);
    }

    m.hp -= dmg;
    m.hitFlash = 0.14;
    m.alert = true;
    m.stealthAlpha = 1;

    // Build class 3rd resource on hero basic/heavy strikes
    if (!isAlly && !opts.fromSkill && stats.resourceDef && stats.resourceDef.onHit) {
      gainClassResource(p, stats.resourceDef.onHit * (opts.heavy ? 1.5 : 1));
    }

    // Knockback + STR wall-slam stun!
    const kbScale = isAlly ? 0.55 : prog.knockbackScale(p);
    const kb = (opts.knockback || 240) * kbScale * (m.kind === 'warden' ? 0.14 : (m.kind === 'brute' || m.kind === 'golem' || m.kind === 'fungal_brute') ? 0.42 : 1);
    const ka = opts.angle ?? angleTo(opts.srcX ?? p.x, opts.srcY ?? p.y, m.x, m.y);
    m.vx += Math.cos(ka) * kb;
    m.vy += Math.sin(ka) * kb;

    // Explicit lingering status application (skills, pets, companions, heavy weapons)
    const durScale = isAlly ? 0.85 : (1 + (p.stats.INT || 0) * 0.05);
    if (opts.applyStatus) chem.applyStatus(m, opts.applyStatus, 3.8 * durScale);
    if (opts.altStatus) chem.applyStatus(m, opts.altStatus, 3.5 * durScale);

    // Hero Power & Element natural lingering status riders (isolated from allies/motes!)
    if (!isAlly) {
      if (prog.powerRank(p, 'frost_vein') > 0) chem.applyStatus(m, 'slow', 3.0);
      if (prog.powerRank(p, 'ember_edge') > 0) chem.applyStatus(m, 'burn', 3.2);
      if (element === 'ember' && (opts.heavy || opts.comboFinisher || rng.chance(0.24))) chem.applyStatus(m, 'burn', 3.2);
      if (element === 'frost' && (opts.heavy || opts.comboFinisher || rng.chance(0.32))) chem.applyStatus(m, 'slow', 3.4);
      if (element === 'storm' && (opts.heavy || opts.comboFinisher || rng.chance(0.24))) chem.applyStatus(m, 'shock', 3.0);
      if ((isCrit || opts.comboFinisher) && p.weapon && (p.weapon.type === 'dagger' || p.weapon.type === 'axe')) {
        chem.applyStatus(m, 'bleed', 3.8);
      }
    }

    // Elemental Chemistry Reactions (Hero & Skills only; allies don't spam-detonate)
    if (element && !opts.fromMote) {
      const intStat = isAlly ? 0 : (p.stats.INT || 0);
      const rx = chem.resolveReaction(m, element, intStat);
      if (rx) {
        const raceMult = isAlly ? 0.6 : ((stats.race && stats.race.reactionMult) || 1);
        const rxDmg = Math.round(rx.damage * raceMult);
        m.hp -= rxDmg;
        sfx('reaction');
        addTrauma(G, isAlly ? 0.12 : 0.26);
        emitRing(G, m.x, m.y, rx.radius || 96, rx.color, 0.36);
        emitFloater(G, m.x, m.y - m.radius - 14, `${rx.label} +${rxDmg}`, rx.color, true);
        if (ED.hallArt && ED.hallArt.stampDecal) {
          ED.hallArt.stampDecal(G.dungeon, rx.id === 'shatter' ? 'frost' : 'scorch', m.x, m.y, rx.id === 'detonate' ? 32 : 22, rx.color);
        }
        if (rx.freeze) chem.applyStatus(m, 'frozen', rx.freeze);
        else if (rx.stun) chem.applyStatus(m, 'stunned', rx.stun);
        if (rx.dot) chem.applyStatus(m, rx.dot, 3.6);
        if (rx.aoe) {
          for (const other of G.monsters) {
            if (other !== m && other.hp > 0 && dist(m.x, m.y, other.x, other.y) < rx.aoe) {
              other.hp -= Math.round(rxDmg * 0.72);
              other.hitFlash = 0.12;
              if (other.hp <= 0) onMonsterDefeated(G, other, 0, 0);
            }
          }
        }
        if (rx.chain) chainLightning(G, m, Math.round(rxDmg * 0.65), rx.chain);
      }
    }

    // Storm Arc power (strictly Hero attacks!)
    if (!isAlly && !opts.noChain && prog.powerRank(p, 'storm_arc') > 0 && rng.chance(0.38 + prog.powerRank(p, 'storm_arc') * 0.14)) {
      chem.applyStatus(m, 'shock', 3.2);
      chainLightning(G, m, Math.round(dmg * 0.45), 1 + prog.powerRank(p, 'storm_arc'));
    }

    if ((isCrit || opts.heavy || shattered) && ED.hallArt && ED.hallArt.stampDecal) {
      ED.hallArt.stampDecal(G.dungeon, m.race === 'undead' ? 'bones' : 'splatter', m.x + Math.cos(ka) * 8, m.y + Math.sin(ka) * 8, m.radius * 0.7, m.blood || m.dark);
    }

    if (!isAlly) {
      G.hitstop = Math.max(G.hitstop, ((opts.hitstop || 3) + (isCrit ? 3 : 0)) / 60);
      addTrauma(G, isCrit ? 0.28 : opts.heavy ? 0.22 : 0.12);
      sfx(isCrit ? 'crit' : 'hit');
    }
    emitBurst(G, m.x, m.y, shattered ? '#bae6fd' : isCrit ? '#ffd166' : (m.blood || m.color), isCrit ? 12 : opts.heavy ? 10 : isAlly ? 4 : 7, isCrit ? 210 : 145, isCrit || opts.heavy);

    const tag = shattered ? `SHATTER ${dmg}!`
      : backstab ? `BACKSTAB ${dmg}`
      : isCrit ? `${dmg}!`
      : (elemAff > 1.15 && !isAlly) ? `${dmg} WEAK`
      : `${dmg}`;
    const col = shattered ? '#67e8f9' : isCrit ? '#ffd166' : opts.heavy ? '#ff9a4d' : isAlly ? '#cbd5e1' : '#f8fafc';
    emitFloater(G, m.x, m.y - m.radius, tag, col, isCrit || backstab || opts.heavy || shattered);

    if (G.director && !isAlly) G.director.reportAction(0.24);

    if (m.hp > 0 && !m.enragedTriggered && (m.elite || m.kind === 'brute' || m.kind === 'demon') && m.hp < m.maxHp * 0.35) {
      m.enragedTriggered = true;
      chem.applyStatus(m, 'enraged', 8);
      emitRing(G, m.x, m.y, 64, '#ef4444', 0.32);
      emitFloater(G, m.x, m.y - m.radius - 16, 'ENRAGED!', '#ef4444', true);
    }

    if (m.hp <= 0) onMonsterDefeated(G, m, Math.cos(ka) * kb, Math.sin(ka) * kb);
    return dmg;
  }

  function chainLightning(G, origin, dmg, bounces) {
    const hit = new Set([origin.id]);
    let cur = origin;
    for (let b = 0; b < bounces; b++) {
      let best = null;
      let bestD = 165;
      for (const m of G.monsters) {
        if (m.hp <= 0 || hit.has(m.id)) continue;
        const d = dist(cur.x, cur.y, m.x, m.y);
        if (d < bestD) { bestD = d; best = m; }
      }
      if (!best) break;
      hit.add(best.id);
      best.hp -= dmg;
      best.hitFlash = 0.12;
      chem.applyStatus(best, 'shock', 2.8);
      G.bolts.push({ ax: cur.x, ay: cur.y, bx: best.x, by: best.y, life: 0.18, color: '#c4a8ff' });
      emitFloater(G, best.x, best.y - best.radius, `${dmg}`, '#c4a8ff');
      if (best.hp <= 0) onMonsterDefeated(G, best, 0, 0);
      cur = best;
    }
  }

  // STRICT INVARIANT: Monsters NEVER drop gold coins.
  function onMonsterDefeated(G, m, kx = 0, ky = 0) {
    if (m._deadHandled) return;
    m._deadHandled = true;
    if (G.director) G.director.releaseAllFor(m.id);

    emitKoGhost(G, m, kx, ky);
    emitBurst(G, m.x, m.y, m.blood || m.color, 14, 185, true);
    if (ED.hallArt && ED.hallArt.stampDecal) {
      ED.hallArt.stampDecal(G.dungeon, m.race === 'undead' ? 'bones' : 'splatter', m.x, m.y, m.radius * 1.15, m.blood || m.dark || m.color);
    }
    addTrauma(G, m.kind === 'warden' ? 0.65 : m.elite ? 0.34 : 0.16);

    G.kills = (G.kills || 0) + 1;
    const p = G.player;

    const vamp = prog.powerRank(p, 'vampiric_wick');
    if (vamp > 0) {
      const healMult = chem.healMultiplier ? chem.healMultiplier(p) : 1;
      p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round(5 * vamp * healMult)));
    }

    if (m.trait === 'splitter' && !m._isSplitChild) {
      for (const off of [-22, 22]) {
        const sp = findSafeFloorPos(G.dungeon, m.x + off, m.y, 12);
        const child = ent.createMonster('slime', sp.x, sp.y, G.depth, { hpMult: 0.45, speedMult: 1.15, difficulty: G.difficulty });
        child._isSplitChild = true;
        child.radius = 11;
        child.alert = true;
        G.monsters.push(child);
      }
    }

    const race = prog.raceDef(p);
    grantXp(G, Math.round(m.xp * (race.xpMult || 1)));

    if (m.keyBearer || m.boss || m.kind === 'warden') {
      if (ED.barks) {
        ED.barks.showBanner(G,
          m.kind === 'warden' ? 'THE WARDEN FALLS' : `${(m.name || 'Guardian')} slain`,
          m.kind === 'warden' ? 'Claim the Ember Heart' : 'Brass Key dropped — claim it, then descend',
          m.color || '#ffd166');
        ED.barks.trigger(G, 'bossKill');
      }
    } else if (ED.barks) {
      if (G.kills === 1) ED.barks.trigger(G, 'firstKill');
      else if (G.kills % 5 === 0) ED.barks.trigger(G, 'killStreak');
    }

    if (m.keyBearer) {
      spawnGearDrop(G, m.x, m.y, 'key', { name: 'Brass Key' });
      if (G.depth === 1 && !p.hasPet) {
        spawnGearDrop(G, m.x + 22, m.y + 8, 'pet_bond', { name: 'Spirit Familiar Crest', petKind: p.petKind || 'fox' });
        addLog(G, 'The Gilded Guardian dropped the Brass Key & a Spirit Familiar Crest!', '#ffd166');
      } else {
        addLog(G, 'The Gilded Guardian dropped the Brass Key!', '#ffd166');
      }
      notifyTutorial(G, 'key');
    }

    if (m.kind === 'warden') {
      spawnGearDrop(G, m.x, m.y, 'heart', { name: 'Ember Heart' });
      addLog(G, 'THE WARDEN falls! Claim the Ember Heart!', '#ffd166');
      sfx('power');
      return;
    }

    const rng = G.rng.loot;
    const diff = difficultyProfile(G);
    const luckTot = (p.stats.LUK || 0) + (diff.luckBonus || 0);
    const dropBonus = luckTot * 0.025;
    if (m.elite) {
      spawnGearDrop(G, m.x + 16, m.y, 'weapon', ent.rollLootWeapon(rng, G.depth, luckTot, p));
      if (rng.chance(0.42)) spawnGearDrop(G, m.x - 16, m.y, 'skillbook', { name: 'Skillbook' });
    } else if (rng.chance(0.14 + dropBonus)) {
      const roll = rng.next();
      if (roll < 0.52) spawnGearDrop(G, m.x, m.y, 'item', rng.pick(['potion', 'scroll', 'bomb']));
      else if (roll < 0.78) spawnGearDrop(G, m.x, m.y, 'weapon', ent.rollLootWeapon(rng, G.depth, luckTot, p));
      else if (roll < 0.94) spawnGearDrop(G, m.x, m.y, 'armor', ent.rollLootArmor(rng, G.depth));
      else spawnGearDrop(G, m.x, m.y, 'skillbook', { name: 'Skillbook' });
    }
  }

  function grantXp(G, amount) {
    const p = G.player;
    p.xp += amount;
    while (p.xp >= p.nextXp) {
      p.xp -= p.nextXp;
      p.level++;
      p.nextXp = Math.round(p.nextXp * 1.38 + 18);
      p.statPoints = (p.statPoints || 0) + 2;
      const stats = prog.buildStats(p);
      p.maxHp = stats.maxHp;
      p.hp = Math.min(p.maxHp, p.hp + 26);
      sfx('power');
      emitRing(G, p.x, p.y, 92, '#ffd166', 0.48);
      emitFloater(G, p.x, p.y - 26, `LEVEL ${p.level}!`, '#ffd166', true);
      if (ED.barks) ED.barks.trigger(G, 'levelUp');
      G.powerChoices = prog.rollChoices(G.rng.loot, p, 3);
      addLog(G, G.powerChoices.length
        ? `Reached Level ${p.level}! Choose an Awakening Power.`
        : `Reached Level ${p.level}! +2 stat points [P].`, '#ffd166');
      if (G.powerChoices.length && G.mode === 'playing') {
        G.mode = 'power';
      }
    }
  }

  // ---- Mortal Companion Damage, 20s Bleed-Out & Permadeath ----
  function damageCompanion(G, rawDmg, srcX, srcY, statusId = null) {
    const comp = G && G.companion;
    if (!comp || !comp.active || !comp.alive || comp.downed || comp.invuln > 0 || G.mode !== 'playing') return false;
    const arm = (comp.armor || 4) + (chem.hasStatus(comp, 'shield') ? 6 : 0);
    const diff = difficultyProfile(G);
    const vuln = chem.incomingDamageMultiplier ? chem.incomingDamageMultiplier(comp) : 1;
    const reduced = Math.max(1, Math.round(rawDmg * (1 - armorReduction(arm)) * (diff.playerDmgTaken || 1) * vuln));
    comp.hp -= reduced;
    comp.hitFlash = 0.22;
    comp.invuln = 0.55;
    comp.restTimer = 0;
    comp.resting = false;
    emitBurst(G, comp.x, comp.y, '#f43f5e', 7, 130);
    emitFloater(G, comp.x, comp.y - 18, `-${reduced}`, '#fb7185');
    if (srcX != null && srcY != null) {
      const a = angleTo(srcX, srcY, comp.x, comp.y);
      comp.vx = (comp.vx || 0) + Math.cos(a) * 180;
      comp.vy = (comp.vy || 0) + Math.sin(a) * 180;
    }
    if (statusId) chem.applyStatus(comp, statusId, 3.8);

    if (comp.hp <= 0) {
      comp.hp = 0;
      comp.downed = true;
      comp.bleedTimer = comp.maxBleedTimer || 20;
      sfx('hurt');
      addTrauma(G, 0.25);
      emitRing(G, comp.x, comp.y, 88, '#f43f5e', 0.45);
      emitFloater(G, comp.x, comp.y - 26, `${(comp.name || 'ALLY').toUpperCase()} DOWN!`, '#f43f5e', true);
      addLog(G, `${comp.name || 'Companion'} is BLEEDING OUT! Reach them within ${Math.round(comp.bleedTimer)}s [E]!`, '#f43f5e');
    }
    return true;
  }

  function damagePlayer(G, rawDmg, srcX, srcY, statusId = null) {
    const p = G.player;
    if (p.invuln > 0 || G.mode !== 'playing') return false;

    const stats = prog.buildStats(p);
    const race = stats.race || {};
    const dodgeThresh = Math.max(0.08, 0.14 - (race.dodgeBonus || 0));

    if (p.dodgeTimer > 0 && p.dodgeTimer > dodgeThresh) {
      p.invuln = 0.45;
      G.slowMo = 0.24;
      gainClassResource(p, 16);
      sfx('perfect');
      emitRing(G, p.x, p.y, 90, '#5eead4', 0.34);
      emitFloater(G, p.x, p.y - 24, 'PERFECT DODGE!', '#5eead4', true);
      notifyTutorial(G, 'dodge');
      if (prog.powerRank(p, 'aegis_pulse') > 0) {
        for (const m of G.monsters) {
          if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 130) {
            chem.applyStatus(m, 'stunned', 1.5);
            applyDamageToMonster(G, m, 18 * prog.powerRank(p, 'aegis_pulse'), { ignoreShield: true });
          }
        }
      }
      return false;
    }

    const totalArmor = stats.armor + (chem.hasStatus(p, 'shield') ? 6 : 0);
    const diff = difficultyProfile(G);
    const diffMult = G.assistMode ? Math.min(0.72, diff.playerDmgTaken) : diff.playerDmgTaken;
    const burnResist = (statusId === 'burn' || statusId === 'burning') ? (race.burnResist || 1) : 1;
    const vuln = chem.incomingDamageMultiplier ? chem.incomingDamageMultiplier(p) : 1;
    const reduced = Math.max(1, Math.round(rawDmg * (1 - armorReduction(totalArmor)) * diffMult * burnResist * vuln));
    p.hp -= reduced;
    p._hpTrailHold = 0.28;
    p.invuln = 0.58;
    p.hitFlash = 0.22;
    if (stats.resourceDef && stats.resourceDef.onHurt) {
      gainClassResource(p, stats.resourceDef.onHurt);
    }
    addTrauma(G, 0.42);
    G.hitstop = Math.max(G.hitstop, 4 / 60);
    sfx('hurt');
    emitBurst(G, p.x, p.y, '#f43f5e', 10, 160);
    emitFloater(G, p.x, p.y - 20, `-${reduced}`, '#f43f5e', true);

    if (srcX != null && srcY != null) {
      const a = angleTo(srcX, srcY, p.x, p.y);
      const kbScale = race.kbResist || 1;
      p.vx += Math.cos(a) * 260 * kbScale;
      p.vy += Math.sin(a) * 260 * kbScale;
    }
    if (statusId) {
      chem.applyStatus(p, statusId, 4.0, 1, prog.debuffDurationScale(p));
    }

    if (p.hp <= 0 && !p.secondWindUsed && (p.stats.VIT || 0) >= 3) {
      p.secondWindUsed = true;
      p.hp = Math.round(p.maxHp * 0.35);
      p.invuln = 1.4;
      chem.applyStatus(p, 'shield', 5);
      emitRing(G, p.x, p.y, 110, '#4ade80', 0.45);
      emitFloater(G, p.x, p.y - 28, 'SECOND WIND!', '#4ade80', true);
      addLog(G, 'Vitality Second Wind saved you from death!', '#4ade80');
      return true;
    }

    if (p.hp > 0 && p.hp < p.maxHp * 0.3 && ED.barks) ED.barks.trigger(G, 'lowHp');

    if (p.hp <= 0) {
      p.hp = 0;
      G.mode = 'gameover';
      if (ED.main && ED.main.syncState) ED.main.syncState('gameover');
    }
    return true;
  }

  // ---- Tick Active Player Swing ----
  function updatePlayerAttack(G, dt) {
    const p = G.player;
    if ((p.comboTimer || 0) > 0) {
      p.comboTimer = Math.max(0, p.comboTimer - dt);
      if (p.comboTimer <= 0) p.comboStep = 0;
    }
    const atk = p.attack;
    if (!atk || atk.phase === 'none') return;
    atk.timer -= dt;

    if (atk.phase === 'startup' && atk.timer <= 0) {
      atk.phase = 'active';
      atk.timer = atk.activeDur;
      const isHeavy = atk.mode === 'heavy';

      if (!atk.spec.ranged) {
        let step = (isHeavy ? (atk.spec.lunge || 48) : (atk.comboFinisher ? 22 : 10)) * 0.36;
        for (const m of G.monsters) {
          if (m.hp <= 0) continue;
          const d = dist(p.x, p.y, m.x, m.y);
          const a = angleTo(p.x, p.y, m.x, m.y);
          let diff = Math.abs(a - atk.angle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < 0.65 && d < step + p.radius + m.radius) {
            step = Math.min(step, Math.max(0, d - (p.radius + m.radius + 4)));
          }
        }
        if (step > 0.5) moveActor(G.dungeon, p, Math.cos(atk.angle) * step, Math.sin(atk.angle) * step);
      }

      if (atk.spec.ranged) {
        if (!atk.fired) {
          atk.fired = true;
          firePlayerProjectile(G, p, atk.angle, atk.weapon, atk.spec, isHeavy);
        }
      } else {
        const elemColor = isHeavy ? '#ffd166'
          : atk.weapon.element === 'frost' ? '#67e8f9'
          : atk.weapon.element === 'storm' ? '#c4a8ff' : '#ffd166';
        const style = atk.weapon.type === 'spear' ? 'thrust'
          : atk.weapon.type === 'hand' ? 'fist'
          : atk.weapon.type === 'dagger' ? 'cross'
          : atk.spec.quake ? 'whirl' : 'arc';
        emitSlashTrail(G, p.x, p.y, atk.angle, atk.dir, atk.spec.reach * (atk.comboFinisher ? 1.12 : 1), elemColor, style, isHeavy);
        if (atk.spec.quake) {
          emitRing(G, p.x, p.y, atk.spec.quake, '#ff9a4d', 0.36);
          addTrauma(G, 0.32);
          if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'rubble', p.x, p.y, 30, '#475569');
        }
      }

      if (prog.powerRank(p, 'cinder_nova') > 0 && p.swingCount % 4 === 0) {
        emitRing(G, p.x, p.y, 125, '#fb923c', 0.32);
        for (const m of G.monsters) {
          if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 125) {
            applyDamageToMonster(G, m, 18 * prog.powerRank(p, 'cinder_nova'), { element: 'ember', knockback: 340, noChain: true });
          }
        }
      }
    }

    if (atk.phase === 'active') {
      if (!atk.spec) {
        const wType = (atk.weapon && atk.weapon.type) || (p.weapon && p.weapon.type) || 'sword';
        const wtDef = (cfg.WEAPON_TYPES && cfg.WEAPON_TYPES[wType]) || { reach: 66, arc: 1.6, knockback: 210, hitstop: 0.04, ranged: false };
        atk.spec = atk.mode === 'heavy' ? (wtDef.heavy || wtDef) : (wtDef.fast || wtDef);
      }
      if (!atk.hitIds) atk.hitIds = new Set();
      if (!atk.spec.ranged) {
        const isHeavy = atk.mode === 'heavy';
        const reach = atk.spec.reach * (atk.comboFinisher ? 1.12 : 1);
        const halfArc = (atk.spec.arc / 2) * (atk.comboFinisher ? 1.15 : 1);
        const stats = prog.buildStats(p);
        const heavyBonus = isHeavy ? (1 + prog.powerRank(p, 'breaker_blow') * 0.14) : 1;
        const hitDmg = Math.round(stats.dmg * (atk.spec.dmgMult || (atk.comboFinisher ? 1.28 : 1)) * heavyBonus);

        for (const m of G.monsters) {
          if (m.hp <= 0 || atk.hitIds.has(m.id)) continue;
          const d = dist(p.x, p.y, m.x, m.y);
          if (d > reach + m.radius) continue;
          const a = angleTo(p.x, p.y, m.x, m.y);
          let diff = Math.abs(a - atk.angle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= halfArc || d < m.radius + 24) {
            atk.hitIds.add(m.id);
            const behind = Math.abs(angleTo(m.x, m.y, p.x, p.y) - m.facing) > 1.8 && !m.alert;
            applyDamageToMonster(G, m, hitDmg, {
              angle: a,
              knockback: atk.spec.knockback * (atk.comboFinisher ? 1.25 : 1),
              hitstop: atk.spec.hitstop,
              element: atk.weapon.element,
              backstab: behind,
              heavy: isHeavy,
              comboFinisher: atk.comboFinisher,
              ignoreShield: !!atk.spec.guardBreak,
              forceCrit: !!atk.spec.forceCrit,
            });
            if (atk.spec.slam) {
              emitRing(G, m.x, m.y, 70, '#ff9a4d', 0.25);
              chem.applyStatus(m, 'stunned', isHeavy ? 1.1 : 0.55);
            }
            if (atk.spec.bleed) chem.applyStatus(m, 'bleed', 4.5);
            if (atk.spec.curse) chem.applyStatus(m, 'curse', 5.0);
          }
        }

        // Melee swings can shatter lit Obsidian Sanctum Conduit Pylons!
        for (const pl of getActivePylons(G)) {
          if (!pl.lit || pl.destroyed || atk.hitIds.has('pylon_' + pl.id)) continue;
          const d = dist(p.x, p.y, pl.x, pl.y);
          if (d <= reach + (pl.radius || 18)) {
            const a = angleTo(p.x, p.y, pl.x, pl.y);
            let diff = Math.abs(a - atk.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff <= halfArc + 0.3 || d < 36) {
              atk.hitIds.add('pylon_' + pl.id);
              damagePylon(G, pl, hitDmg);
            }
          }
        }

        for (const prop of G.props) {
          if (prop.broken || (prop.kind !== 'barrel' && prop.kind !== 'urn')) continue;
          if (dist(p.x, p.y, prop.x, prop.y) <= reach + prop.radius) {
            const a = angleTo(p.x, p.y, prop.x, prop.y);
            let diff = Math.abs(a - atk.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff <= halfArc + 0.35) breakProp(G, prop);
          }
        }
      }
      if (atk.timer <= 0) {
        atk.phase = 'recovery';
        atk.timer = atk.recoveryDur;
      }
    } else if (atk.phase === 'recovery' && atk.timer <= 0) {
      atk.phase = 'none';
    }
  }

  // Pick nearest living target between Hero & Mortal Companion
  function chooseMonsterTarget(G, m) {
    const p = G.player;
    const comp = G.companion;
    const dP = dist(m.x, m.y, p.x, p.y);
    if (comp && comp.active && comp.alive && !comp.downed) {
      const dC = dist(m.x, m.y, comp.x, comp.y);
      if (dC < dP - 18 && dC < 210) {
        return { actor: comp, isComp: true, dist: dC };
      }
    }
    return { actor: p, isComp: false, dist: dP };
  }

  // ---- Monster & 3-Phase Warden AI ----
  function updateMonsters(G, dt) {
    const p = G.player;
    const dir = G.director;
    const aliveIds = new Set();
    let activeCount = 0;
    let hasBoss = false;

    for (const m of G.monsters) {
      if (m.hp > 0) aliveIds.add(m.id);
    }
    if (dir) {
      dir.pruneDead(aliveIds);
      dir.assignSlots(G.monsters, p);
    }

    for (const pl of getActivePylons(G)) {
      if (pl.hitFlash > 0) pl.hitFlash = Math.max(0, pl.hitFlash - dt);
    }

    for (let i = G.monsters.length - 1; i >= 0; i--) {
      const m = G.monsters[i];
      if (m.hp <= 0) {
        G.monsters.splice(i, 1);
        continue;
      }

      if (m.kind === 'warden') hasBoss = true;
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      m.cooldown = Math.max(0, m.cooldown - dt);
      if (m.pounceCd > 0) m.pounceCd = Math.max(0, m.pounceCd - dt);
      if (m.wardTimer > 0) m.wardTimer = Math.max(0, m.wardTimer - dt);
      if (m.wardCd > 0) m.wardCd = Math.max(0, m.wardCd - dt);

      chem.tickStatuses(m, dt, {
        dotScale: prog.statusPotencyScale ? prog.statusPotencyScale(p) : 1,
        onDot: (actor, dmg, id, color) => {
          actor.hp -= dmg;
          emitFloater(G, actor.x, actor.y - actor.radius, `${dmg}`, color);
          if (actor.hp <= 0) onMonsterDefeated(G, actor, 0, 0);
        },
        onShockJolt: (actor) => {
          if (actor.windup > 0 && actor.kind !== 'warden') actor.windup += 0.12;
          emitBurst(G, actor.x, actor.y, '#c084fc', 3, 90, true);
        },
      });
      if (m.hp <= 0) continue;

      if (m.trait === 'regen' && m.hp < m.maxHp) {
        const hm = chem.healMultiplier ? chem.healMultiplier(m) : 1;
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.025 * hm * dt);
      }

      if (Math.hypot(m.vx, m.vy) > 10) {
        const hit = moveActor(G.dungeon, m, m.vx * dt, m.vy * dt);
        if ((hit.hitX || hit.hitY) && Math.hypot(m.vx, m.vy) > 220) {
          const slamDmg = prog.wallBreakDamage(p);
          m.hp -= slamDmg;
          chem.applyStatus(m, 'stunned', 0.95);
          emitRing(G, m.x, m.y, 46, '#ff9a4d', 0.25);
          emitBurst(G, m.x, m.y, '#cbd5e1', 8, 160);
          emitFloater(G, m.x, m.y - m.radius - 8, `WALL SLAM ${slamDmg}!`, '#ff9a4d', true);
          m.vx *= -0.25; m.vy *= -0.25;
          if (m.hp <= 0) { onMonsterDefeated(G, m, 0, 0); continue; }
        }
        const drag = Math.exp(-8.5 * dt);
        m.vx *= drag;
        m.vy *= drag;
      }

      if (chem.hasStatus(m, 'stunned') || chem.hasStatus(m, 'frozen')) {
        if (m.windup > 0) {
          m.windup = 0;
          if (dir) dir.releaseAllFor(m.id);
        }
        continue;
      }

      const dToP = dist(m.x, m.y, p.x, p.y);
      const detectRange = (p.sneaking ? 150 : 310) * (p.sneaking ? prog.sneakDetectionScale(p) : 1);
      if (!m.alert && dToP < detectRange && lineOfSight(G.dungeon, m.x, m.y, p.x, p.y)) {
        m.alert = true;
      }
      if (!m.alert) {
        if (m.trait === 'stealth') m.stealthAlpha = 0.28;
        continue;
      }
      activeCount++;
      if (m.trait === 'stealth') m.stealthAlpha = dToP < 145 ? 0.92 : 0.35;

      // Cultist / Wraith periodic Arcane Projectile Ward against ranged kiting
      if (m.canArcaneWard && m.wardTimer <= 0 && m.wardCd <= 0 && dToP > 140 && dToP < 340) {
        m.wardTimer = 2.6;
        m.wardCd = 7.5;
        emitRing(G, m.x, m.y, m.radius + 16, '#c084fc', 0.3);
      }

      if (m.kind === 'warden') {
        updateWarden(G, m, dt, dToP);
        continue;
      }

      if (m.trait === 'healer') {
        m.healCooldown -= dt;
        if (m.healCooldown <= 0) {
          let target = null;
          for (const ally of G.monsters) {
            if (ally !== m && ally.hp > 0 && ally.hp < ally.maxHp * 0.85 && dist(m.x, m.y, ally.x, ally.y) < 220) {
              target = ally; break;
            }
          }
          if (target) {
            m.healCooldown = 5.5;
            const hm = chem.healMultiplier ? chem.healMultiplier(target) : 1;
            const heal = Math.max(1, Math.round(target.maxHp * 0.22 * hm));
            target.hp = Math.min(target.maxHp, target.hp + heal);
            emitRing(G, target.x, target.y, 44, '#4ade80', 0.32);
            emitFloater(G, target.x, target.y - target.radius, `+${heal}`, '#4ade80');
          }
        }
      }

      if (m.trait === 'summoner') {
        m.summonCooldown -= dt;
        if (m.summonCooldown <= 0 && G.monsters.length < 22 && dToP < 340) {
          m.summonCooldown = 8.5;
          const sp = findSafeFloorPos(G.dungeon, m.x + (Math.random() - 0.5) * 60, m.y + (Math.random() - 0.5) * 60, 12);
          const bat = ent.createMonster('bat', sp.x, sp.y, G.depth, { hpMult: 0.65, difficulty: G.difficulty });
          bat.alert = true;
          G.monsters.push(bat);
          emitRing(G, sp.x, sp.y, 40, '#c084fc', 0.32);
        }
      }

      if (m.windup > 0) {
        m.windup -= dt;
        if (m.windup <= 0) {
          executeMonsterAttack(G, m);
          if (dir) dir.releaseAllFor(m.id);
        }
        continue;
      }

      const tgt = chooseMonsterTarget(G, m);
      const tActor = tgt.actor;
      const dToT = tgt.dist;
      const spd = m.speed * chem.speedMultiplier(m);
      const isRanged = m.rangedBase || m.kind === 'cultist' || m.kind === 'archer' || m.trait === 'spitter' || m.trait === 'sniper';
      const isSlammer = m.kind === 'brute' || m.kind === 'fungal_brute' || m.kind === 'golem';
      const feared = chem.hasStatus(m, 'feared');

      if (feared) {
        const away = angleTo(p.x, p.y, m.x, m.y);
        m.facing = away;
        moveActor(G.dungeon, m, Math.cos(away) * spd * dt, Math.sin(away) * spd * dt);
        continue;
      }

      const toT = angleTo(m.x, m.y, tActor.x, tActor.y);
      m.facing = toT;

      const cadence = dir ? dir.cadenceScale() : 1;
      const canSee = lineOfSight(G.dungeon, m.x, m.y, tActor.x, tActor.y);

      if (isRanged && dToT < 320 && canSee && m.cooldown <= 0) {
        if (!dir || dir.claimToken('ranged', m.id)) {
          m.windupKind = 'ranged';
          m.windupMax = m.trait === 'sniper' ? 0.72 : 0.54;
          m.windup = m.windupMax;
          m.telegraphAngle = toT;
          m.cooldown = 1.95 * cadence;
          continue;
        }
      } else if ((m.trait === 'charger' || m.trait === 'leaper' || m.kind === 'stalker' || m.kind === 'demon') && dToT > 85 && dToT < 245 && canSee && m.cooldown <= 0) {
        if (!dir || dir.claimToken('heavy', m.id)) {
          m.windupKind = 'charge';
          m.windupMax = FRAME_DATA.telegraph.heavy;
          m.windup = m.windupMax;
          m.telegraphAngle = toT;
          m.cooldown = 2.6 * cadence;
          continue;
        }
      } else if (isSlammer && dToT < 95 && m.cooldown <= 0) {
        if (!dir || dir.claimToken('heavy', m.id)) {
          m.windupKind = 'slam';
          m.windupMax = FRAME_DATA.telegraph.heavy;
          m.windup = m.windupMax;
          m.telegraphTarget = { x: m.x, y: m.y, r: 90 };
          m.cooldown = 2.4 * cadence;
          continue;
        }
      } else if (dToT < m.radius + (tActor.radius || 14) + 30 && m.cooldown <= 0) {
        if (!dir || dir.claimToken('melee', m.id)) {
          m.windupKind = 'melee';
          m.windupMax = FRAME_DATA.telegraph.chip;
          m.windup = m.windupMax;
          m.telegraphAngle = toT;
          m.cooldown = 1.25 * cadence;
          continue;
        }
      }

      let goalX = tgt.isComp ? tActor.x : (m.slotX ?? p.x);
      let goalY = tgt.isComp ? tActor.y : (m.slotY ?? p.y);
      if (isRanged && dToT < 125) {
        goalX = m.x - Math.cos(toT) * 90;
        goalY = m.y - Math.sin(toT) * 90;
      } else if (dToT > 210) {
        goalX = tActor.x;
        goalY = tActor.y;
      }
      const moveA = angleTo(m.x, m.y, goalX, goalY);
      moveActor(G.dungeon, m, Math.cos(moveA) * spd * dt, Math.sin(moveA) * spd * dt);
    }

    if (dir) dir.updatePacing(dt, activeCount, hasBoss);
  }

  function executeMonsterAttack(G, m) {
    const p = G.player;
    const comp = G.companion && G.companion.active && G.companion.alive && !G.companion.downed ? G.companion : null;
    const dmg = Math.round(m.dmg * (chem.hasStatus(m, 'enraged') ? 1.35 : 1));
    const kind = m.windupKind;
    m.windupKind = null;

    if (kind === 'melee') {
      const status = (m.kind === 'slime' || m.kind === 'fungal_brute') ? 'poison'
        : (m.kind === 'bat' || m.kind === 'stalker') ? 'bleed'
        : (m.kind === 'imp' || m.kind === 'demon') ? 'burn'
        : m.kind === 'wraith' ? 'slow' : null;
      const d = dist(m.x, m.y, p.x, p.y);
      const a = angleTo(m.x, m.y, p.x, p.y);
      let diff = Math.abs(a - m.telegraphAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (d <= m.radius + p.radius + 42 && diff < 1.15) {
        damagePlayer(G, dmg, m.x, m.y, status);
      } else if (d <= m.radius + p.radius + 95) {
        notifyTutorial(G, 'dodge');
      }
      if (comp) {
        const dc = dist(m.x, m.y, comp.x, comp.y);
        if (dc <= m.radius + (comp.radius || 13) + 42) damageCompanion(G, dmg, m.x, m.y, status);
      }
    } else if (kind === 'charge') {
      const len = m.kind === 'warden' ? 245 : 190;
      const sx = m.x, sy = m.y;
      const steps = m.kind === 'warden' ? 6 : 2;
      let hitWall = false;
      for (let s = 0; s < steps; s++) {
        const res = moveActor(G.dungeon, m, (Math.cos(m.telegraphAngle) * len) / steps, (Math.sin(m.telegraphAngle) * len) / steps);
        if (res.hitX || res.hitY) { hitWall = true; break; }
      }
      emitBurst(G, m.x, m.y, m.kind === 'warden' ? '#ffd166' : '#ef4444', 10, 150);

      // Pillar-Bait Stagger for THE WARDEN!
      if (m.kind === 'warden' && hitWall && dist(sx, sy, m.x, m.y) > 42) {
        chem.applyStatus(m, 'stunned', 1.8);
        sfx('guard_break');
        addTrauma(G, 0.42);
        emitRing(G, m.x, m.y, 118, '#ffd166', 0.42);
        emitBurst(G, m.x, m.y, '#cbd5e1', 18, 220, true);
        emitFloater(G, m.x, m.y - m.radius - 16, 'PILLAR CRASH! STAGGERED', '#ffd166', true);
        addLog(G, 'THE WARDEN crashed into stone — strike while staggered!', '#ffd166');
      }

      const stId = (m.kind === 'demon' || m.kind === 'warden') ? 'burn' : 'bleed';
      const hitDist = pointToSegmentDist(p.x, p.y, sx, sy, m.x, m.y);
      if (hitDist <= m.radius + p.radius + 8) {
        damagePlayer(G, Math.round(dmg * 1.25), sx, sy, stId);
      } else if (hitDist < 110) {
        notifyTutorial(G, 'dodge');
      }
      if (comp && pointToSegmentDist(comp.x, comp.y, sx, sy, m.x, m.y) <= m.radius + (comp.radius || 13) + 8) {
        damageCompanion(G, Math.round(dmg * 1.15), sx, sy, stId);
      }
    } else if (kind === 'slam') {
      const r = (m.telegraphTarget && m.telegraphTarget.r) || 88;
      emitRing(G, m.x, m.y, r, m.kind === 'golem' ? '#67e8f9' : m.kind === 'warden' ? '#ffd166' : '#ef4444', 0.34);
      addTrauma(G, 0.28);
      sfx('boss');
      const stId = m.kind === 'fungal_brute' ? 'poison' : m.kind === 'warden' ? 'burn' : 'slow';
      const d = dist(m.x, m.y, p.x, p.y);
      if (d <= r + p.radius * 0.6) {
        damagePlayer(G, Math.round(dmg * 1.35), m.x, m.y, stId);
      } else if (d < r + 70) {
        notifyTutorial(G, 'dodge');
      }
      if (comp && dist(m.x, m.y, comp.x, comp.y) <= r + (comp.radius || 13)) {
        damageCompanion(G, Math.round(dmg * 1.2), m.x, m.y, stId);
      }
    } else if (kind === 'ranged') {
      const sp = m.trait === 'sniper' ? 460 : m.kind === 'archer' ? 360 : 300;
      const count = m.trait === 'spitter' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const off = count === 1 ? 0 : (i - 1) * 0.24;
        const a = m.telegraphAngle + off;
        G.projectiles.push({
          from: 'monster',
          kind: m.kind === 'archer' ? 'arrow' : 'bolt',
          x: m.x + Math.cos(a) * (m.radius + 6),
          y: m.y + Math.sin(a) * (m.radius + 6),
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          radius: 6,
          dmg,
          color: m.kind === 'archer' ? '#ebe2ca' : m.trait === 'spitter' ? '#6ee787' : '#f43f5e',
          status: m.trait === 'spitter' ? 'poison' : m.kind === 'archer' ? 'bleed' : 'burn',
          life: 2.2,
        });
      }
    }
  }

  // ---- Upgraded 3-Phase THE WARDEN (Obsidian Sanctum Cathedral Boss) ----
  function updateWardenHazards(G, w, dt) {
    const p = G.player;
    const comp = G.companion && G.companion.active && G.companion.alive && !G.companion.downed ? G.companion : null;

    // 1. Telegraphed Ember Pillars
    if (w.emberPillars && w.emberPillars.length) {
      for (let i = w.emberPillars.length - 1; i >= 0; i--) {
        const ep = w.emberPillars[i];
        ep.timer -= dt;
        if (ep.timer <= 0) {
          sfx('reaction');
          addTrauma(G, 0.24);
          emitRing(G, ep.x, ep.y, ep.r, '#ff9a3c', 0.36);
          emitBurst(G, ep.x, ep.y, '#ffd166', 14, 210, true);
          if (ED.hallArt && ED.hallArt.stampDecal) ED.hallArt.stampDecal(G.dungeon, 'scorch', ep.x, ep.y, ep.r * 0.55, '#1c0a08');
          if (dist(p.x, p.y, ep.x, ep.y) <= ep.r) damagePlayer(G, Math.round(w.dmg * 1.15), ep.x, ep.y, 'burn');
          if (comp && dist(comp.x, comp.y, ep.x, ep.y) <= ep.r) damageCompanion(G, Math.round(w.dmg * 0.95), ep.x, ep.y, 'burn');
          w.emberPillars.splice(i, 1);
        }
      }
    }

    // 2. Phase III Eclipse Cross-Fissures
    if (w.eclipseBeams && w.eclipseBeams.length) {
      for (let i = w.eclipseBeams.length - 1; i >= 0; i--) {
        const bm = w.eclipseBeams[i];
        bm.timer -= dt;
        if (bm.timer <= 0) {
          sfx('boss');
          addTrauma(G, 0.32);
          const bx = bm.x + Math.cos(bm.angle) * bm.len;
          const by = bm.y + Math.sin(bm.angle) * bm.len;
          const ax = bm.x - Math.cos(bm.angle) * bm.len;
          const ay = bm.y - Math.sin(bm.angle) * bm.len;
          G.bolts.push({ ax, ay, bx, by, life: 0.28, color: '#f43f5e' });
          if (pointToSegmentDist(p.x, p.y, ax, ay, bx, by) <= bm.width) {
            damagePlayer(G, Math.round(w.dmg * 1.3), bm.x, bm.y, 'curse');
          }
          if (comp && pointToSegmentDist(comp.x, comp.y, ax, ay, bx, by) <= bm.width) {
            damageCompanion(G, Math.round(w.dmg * 1.05), bm.x, bm.y, 'curse');
          }
          w.eclipseBeams.splice(i, 1);
        }
      }
    }
  }

  function igniteConduitPylons(G, w, count) {
    const pylons = getActivePylons(G).filter((pl) => !pl.destroyed && !pl.lit);
    if (!pylons.length) return 0;
    let litNow = 0;
    // Pick opposite diagonals first when count >= 2
    const order = count >= 2 && pylons.length >= 4 ? [pylons[0], pylons[3]] : pylons.slice(0, count);
    for (const pl of order) {
      pl.lit = true;
      pl.hp = pl.maxHp || 85;
      litNow++;
      emitRing(G, pl.x, pl.y, 85, '#ffd166', 0.45);
    }
    if (litNow > 0) {
      w.aegisActive = true;
      addLog(G, `THE WARDEN links ${litNow} Lantern Pylon${litNow > 1 ? 's' : ''} — smash them to break his Aegis Ward!`, '#ffd166');
    }
    return litNow;
  }

  function updateWarden(G, w, dt, dToP) {
    const p = G.player;
    updateWardenHazards(G, w, dt);
    if (w.blinkCd > 0) w.blinkCd = Math.max(0, w.blinkCd - dt);

    const hpRatio = w.hp / w.maxHp;
    const nextPhase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;

    if (nextPhase > w.phase) {
      w.phase = nextPhase;
      w.windup = 0;
      w.cooldown = 0.85;
      sfx('boss');
      addTrauma(G, 0.52);
      emitRing(G, w.x, w.y, 195, w.phase === 3 ? '#f43f5e' : '#ffd166', 0.55);
      emitFloater(G, w.x, w.y - w.radius - 22, w.phase === 3 ? 'PHASE III · ABYSSAL ECLIPSE' : 'PHASE II · MOLTEN CONDUITS', w.phase === 3 ? '#f43f5e' : '#ffd166', true);
      addLog(G, w.phase === 3 ? 'THE WARDEN unleashes Phase III — Abyssal Eclipse!' : 'THE WARDEN enters Phase II — Molten Conduits!', w.phase === 3 ? '#f43f5e' : '#ffd166');
      if (w.phase === 2) {
        igniteConduitPylons(G, w, 2);
      } else if (w.phase === 3) {
        chem.applyStatus(w, 'enraged', 99);
        igniteConduitPylons(G, w, 1);
      }
    }

    if (w.windup > 0) {
      w.windup -= dt;
      if (w.windup <= 0) executeWardenAttack(G, w);
      return;
    }

    const toP = angleTo(w.x, w.y, p.x, p.y);
    w.facing = toP;
    const spd = w.speed * (1 + (w.phase - 1) * 0.20) * chem.speedMultiplier(w);
    moveActor(G.dungeon, w, Math.cos(toP) * spd * dt, Math.sin(toP) * spd * dt);

    if (w.cooldown > 0) return;

    // Phase III Anti-Kite Shadow-Step Blink!
    if (w.phase === 3 && dToP > 245 && (w.blinkCd || 0) <= 0) {
      w.blinkCd = 6.2;
      w.windupKind = 'blink_cleave';
      w.windupMax = 0.58;
      w.windup = 0.58;
      w.telegraphAngle = toP;
      w.telegraphTarget = findSafeFloorPos(G.dungeon, p.x - Math.cos(p.aim) * 58, p.y - Math.sin(p.aim) * 58, w.radius);
      w.cooldown = 1.2;
      emitFloater(G, w.x, w.y - w.radius - 14, 'SHADOW-STEP!', '#c084fc');
      return;
    }

    w.attackIdx = ((w.attackIdx || 0) + 1) % 4;
    if (dToP < 120 || w.attackIdx === 1) {
      w.windupKind = 'slam';
      w.windupMax = w.phase === 3 ? 0.62 : 0.78;
      w.windup = w.windupMax;
      w.telegraphTarget = { x: w.x, y: w.y, r: w.phase === 3 ? 136 : 114 };
      w.cooldown = w.phase === 3 ? 1.1 : 1.55;
    } else if (w.attackIdx === 0) {
      w.windupKind = 'charge';
      w.windupMax = w.phase === 3 ? 0.56 : 0.72;
      w.windup = w.windupMax;
      w.telegraphAngle = toP;
      w.cooldown = w.phase === 3 ? 1.15 : 1.65;
    } else if (w.attackIdx === 2 && w.phase >= 2) {
      w.windupKind = w.phase === 3 ? 'eclipse_cross' : 'ember_pillars';
      w.windupMax = 0.52;
      w.windup = 0.52;
      w.telegraphAngle = toP;
      w.cooldown = w.phase === 3 ? 1.35 : 1.65;
    } else {
      w.windupKind = 'fan';
      w.windupMax = 0.52;
      w.windup = 0.52;
      w.telegraphAngle = toP;
      w.cooldown = w.phase === 3 ? 1.05 : 1.45;
    }
  }

  function executeWardenAttack(G, w) {
    const p = G.player;
    const kind = w.windupKind;
    w.windupKind = null;
    if (kind === 'slam' || kind === 'charge') {
      w.windupKind = kind;
      executeMonsterAttack(G, w);
      if (w.phase >= 2 && kind === 'slam') {
        const count = w.phase === 3 ? 10 : 6;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          G.projectiles.push({
            from: 'monster', x: w.x, y: w.y,
            vx: Math.cos(a) * 285, vy: Math.sin(a) * 285,
            radius: 7, dmg: w.dmg, color: w.phase === 3 ? '#f43f5e' : '#ffd166', status: 'burn', life: 2.2,
          });
        }
      }
    } else if (kind === 'ember_pillars') {
      if (!w.emberPillars) w.emberPillars = [];
      const leadX = p.x + (p.moveVx || 0) * 0.45;
      const leadY = p.y + (p.moveVy || 0) * 0.45;
      for (const [tx, ty] of [[p.x, p.y], [leadX + 34, leadY - 24]]) {
        const pos = findSafeFloorPos(G.dungeon, tx, ty, 18);
        w.emberPillars.push({ x: pos.x, y: pos.y, r: 54, timer: 0.92, maxTimer: 0.92 });
      }
      sfx('skill');
    } else if (kind === 'eclipse_cross') {
      if (!w.eclipseBeams) w.eclipseBeams = [];
      const baseA = (G.time % 2 < 1) ? 0 : Math.PI / 4;
      w.eclipseBeams.push(
        { x: w.x, y: w.y, angle: baseA, len: 380, width: 24, timer: 0.85, maxTimer: 0.85 },
        { x: w.x, y: w.y, angle: baseA + Math.PI / 2, len: 380, width: 24, timer: 0.85, maxTimer: 0.85 }
      );
      if (!w.emberPillars) w.emberPillars = [];
      w.emberPillars.push({ x: p.x, y: p.y, r: 52, timer: 0.88, maxTimer: 0.88 });
      sfx('boss');
    } else if (kind === 'blink_cleave') {
      emitRing(G, w.x, w.y, 76, '#c084fc', 0.3);
      if (w.telegraphTarget) {
        w.x = w.telegraphTarget.x;
        w.y = w.telegraphTarget.y;
      }
      emitRing(G, w.x, w.y, 120, '#f43f5e', 0.36);
      sfx('boss');
      if (dist(w.x, w.y, p.x, p.y) <= 116) damagePlayer(G, Math.round(w.dmg * 1.25), w.x, w.y, 'bleed');
      const comp = G.companion && G.companion.active && G.companion.alive && !G.companion.downed ? G.companion : null;
      if (comp && dist(w.x, w.y, comp.x, comp.y) <= 116) damageCompanion(G, Math.round(w.dmg * 1.05), w.x, w.y, 'bleed');
    } else if (kind === 'fan') {
      const count = w.phase === 3 ? 5 : 3;
      const spread = 0.22;
      for (let i = 0; i < count; i++) {
        const a = w.telegraphAngle + (i - (count - 1) / 2) * spread;
        G.projectiles.push({
          from: 'monster', x: w.x + Math.cos(a) * 34, y: w.y + Math.sin(a) * 34,
          vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
          radius: 7, dmg: w.dmg, color: w.phase === 3 ? '#f43f5e' : '#fb923c', status: 'burn', life: 2.2,
        });
      }
    }
  }

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const lenSq = vx * vx + vy * vy || 1;
    const t = clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
    return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
  }

  // ---- Projectiles & Bouncing Cinder Bombs ----
  function updateProjectiles(G, dt) {
    const p = G.player;
    const comp = G.companion && G.companion.active && G.companion.alive && !G.companion.downed ? G.companion : null;
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const pr = G.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        if (pr.kind === 'bomb') detonateBomb(G, pr);
        G.projectiles.splice(i, 1);
        continue;
      }
      const stepX = pr.vx * dt;
      const stepY = pr.vy * dt;
      const nx = pr.x + stepX;
      const ny = pr.y + stepY;

      // Enforce finite range for player/ally projectiles (prevents off-screen sniping!)
      if (pr.maxDist) {
        pr.traveled = (pr.traveled || 0) + Math.hypot(stepX, stepY);
        if (pr.traveled >= pr.maxDist) {
          emitBurst(G, pr.x, pr.y, pr.color || '#ffd166', 4, 80, false);
          G.projectiles.splice(i, 1);
          continue;
        }
      }

      if (circleHitsWall(G.dungeon, nx, ny, pr.radius)) {
        if (pr.kind === 'bomb') {
          if (circleHitsWall(G.dungeon, nx, pr.y, pr.radius)) pr.vx *= -0.7;
          if (circleHitsWall(G.dungeon, pr.x, ny, pr.radius)) pr.vy *= -0.7;
          continue;
        }
        if (pr.nova) {
          emitRing(G, pr.x, pr.y, pr.novaRadius || 76, pr.color, 0.28);
        }
        emitBurst(G, pr.x, pr.y, pr.color, 6, 110, true);
        G.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind === 'bomb') {
        pr.x = nx; pr.y = ny;
        pr.vx *= Math.exp(-2.2 * dt);
        pr.vy *= Math.exp(-2.2 * dt);
        continue;
      }

      let removed = false;
      if (pr.from === 'player' || pr.from === 'ally') {
        if (!pr._hitIds) pr._hitIds = new Set();
        // Check lit Obsidian Sanctum Conduit Pylons first!
        for (const pl of getActivePylons(G)) {
          if (!pl.lit || pl.destroyed || pr._hitIds.has('pylon_' + pl.id)) continue;
          if (pointToSegmentDist(pl.x, pl.y, pr.x, pr.y, nx, ny) <= (pl.radius || 18) + pr.radius) {
            pr._hitIds.add('pylon_' + pl.id);
            damagePylon(G, pl, pr.dmg);
            if ((pr.pierce || 0) > 0) pr.pierce--;
            else { removed = true; break; }
          }
        }
        if (!removed) {
          for (const m of G.monsters) {
            if (m.hp <= 0 || pr._hitIds.has(m.id)) continue;
            if (pointToSegmentDist(m.x, m.y, pr.x, pr.y, nx, ny) <= m.radius + pr.radius) {
              pr._hitIds.add(m.id);
              applyDamageToMonster(G, m, pr.dmg, {
                angle: Math.atan2(pr.vy, pr.vx),
                srcX: pr.x, srcY: pr.y,
                element: pr.element,
                knockback: pr.knockback || 185,
                hitstop: pr.hitstop || 2,
                ignoreShield: !!pr.ignoreShield,
                forceCrit: !!pr.forceCrit,
                fromSkill: !!pr.fromSkill,
                fromAlly: pr.from === 'ally',
                noChain: pr.from === 'ally',
                heavy: !!pr.heavy,
                ranged: true,
                applyStatus: pr.applyStatus,
                altStatus: pr.altStatus,
              });
              if (pr.nova) {
                const nr = pr.novaRadius || 76;
                emitRing(G, m.x, m.y, nr, pr.color || '#c084fc', 0.28);
                for (const o of G.monsters) {
                  if (o !== m && o.hp > 0 && dist(m.x, m.y, o.x, o.y) < nr) {
                    applyDamageToMonster(G, o, Math.round(pr.dmg * 0.52), {
                      element: pr.element, noChain: true, fromSkill: !!pr.fromSkill, fromAlly: pr.from === 'ally',
                    });
                  }
                }
              }
              if ((pr.pierce || 0) > 0) {
                pr.pierce--;
              } else {
                removed = true;
                break;
              }
            }
          }
        }
        for (const prop of G.props) {
          if (prop.broken || (prop.kind !== 'barrel' && prop.kind !== 'urn')) continue;
          if (pointToSegmentDist(prop.x, prop.y, pr.x, pr.y, nx, ny) <= prop.radius + pr.radius) {
            breakProp(G, prop);
          }
        }
      } else {
        if (pointToSegmentDist(p.x, p.y, pr.x, pr.y, nx, ny) <= p.radius + pr.radius) {
          damagePlayer(G, pr.dmg, pr.x, pr.y, pr.status);
          removed = true;
        } else if (comp && pointToSegmentDist(comp.x, comp.y, pr.x, pr.y, nx, ny) <= (comp.radius || 13) + pr.radius) {
          damageCompanion(G, pr.dmg, pr.x, pr.y, pr.status);
          removed = true;
        }
      }

      pr.x = nx; pr.y = ny;
      if (removed) G.projectiles.splice(i, 1);
    }
  }

  function detonateBomb(G, pr) {
    sfx('reaction');
    addTrauma(G, 0.35);
    emitRing(G, pr.x, pr.y, 128, '#ff9a4d', 0.36);
    emitBurst(G, pr.x, pr.y, '#ff9a4d', 16, 220, true);
    if (ED.hallArt && ED.hallArt.stampDecal) {
      ED.hallArt.stampDecal(G.dungeon, 'scorch', pr.x, pr.y, 34, '#180c08');
    }
    hitPylonsInRadius(G, pr.x, pr.y, 128, 44 + G.depth * 10);
    for (const m of G.monsters) {
      if (m.hp > 0 && dist(pr.x, pr.y, m.x, m.y) < 128) {
        applyDamageToMonster(G, m, 44 + G.depth * 10, { element: 'ember', knockback: 460, ignoreShield: true, applyStatus: 'burn' });
      }
    }
    for (const prop of G.props) {
      if (!prop.broken && (prop.kind === 'barrel' || prop.kind === 'urn') && dist(pr.x, pr.y, prop.x, prop.y) < 128) {
        breakProp(G, prop);
      }
    }
  }

  // ---- Pooled FX Step ----
  function updateFx(G, dt) {
    const fx = G.fx;
    if (!fx) return;

    fx.particles.forEachActive((p) => {
      p.life -= dt;
      if (p.life <= 0) { fx.particles.release(p); return; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.y > p.floorY && p.vy > 0) {
        p.y = p.floorY;
        p.vy *= -0.35;
        p.vx *= 0.72;
      }
    });

    fx.rings.forEachActive((r) => {
      r.life -= dt;
      if (r.life <= 0) { fx.rings.release(r); return; }
      const t = 1 - r.life / r.maxLife;
      r.r = r.maxR * (1 - Math.pow(1 - t, 3));
    });

    fx.floaters.forEachActive((f) => {
      f.life -= dt;
      if (f.life <= 0) { fx.floaters.release(f); return; }
      f.y -= 36 * dt;
    });

    fx.slashTrails.forEachActive((t) => {
      t.life -= dt;
      if (t.life <= 0) { fx.slashTrails.release(t); return; }
      t.progress = 1 - t.life / t.maxLife;
    });

    fx.rollGhosts.forEachActive((g) => {
      g.life -= dt;
      if (g.life <= 0) { fx.rollGhosts.release(g); return; }
    });

    fx.koGhosts.forEachActive((k) => {
      k.life -= dt;
      if (k.life <= 0) { fx.koGhosts.release(k); return; }
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.vx *= Math.exp(-5 * dt);
      k.vy *= Math.exp(-5 * dt);
    });

    for (let i = G.bolts.length - 1; i >= 0; i--) {
      G.bolts[i].life -= dt;
      if (G.bolts[i].life <= 0) G.bolts.splice(i, 1);
    }
    for (let i = G.log.length - 1; i >= 0; i--) {
      G.log[i].time -= dt;
      if (G.log[i].time <= 0) G.log.splice(i, 1);
    }
  }

  const combat = {
    emitParticle, emitBurst, emitRing, emitFloater, emitSlashTrail, emitRollGhost, emitKoGhost,
    addTrauma, addLog, spawnGoldDrop, spawnGearDrop, breakProp, gainClassResource,
    startAttack, castClassSkill, applyDamageToMonster, onMonsterDefeated, grantXp,
    damagePlayer, damageCompanion, damagePylon,
    updatePlayerAttack, updateMonsters, updateProjectiles, updateFx,
  };
  ED.combat = combat;
  if (typeof module !== 'undefined' && module.exports) module.exports = combat;
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Emberdeep — Combat Director: Attack Token Pool, Engagement Slots & Intensity Pacing
// Prevents unfair simultaneous pile-ons while keeping combat kinetic and readable.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const DEFAULT_CAPS = { melee: 2, ranged: 2, heavy: 1 };

  function createDirector(caps = DEFAULT_CAPS) {
    const pools = {
      melee: new Set(),
      ranged: new Set(),
      heavy: new Set(),
    };
    const limits = {
      melee: caps.melee ?? DEFAULT_CAPS.melee,
      ranged: caps.ranged ?? DEFAULT_CAPS.ranged,
      heavy: caps.heavy ?? DEFAULT_CAPS.heavy,
    };

    // 4-phase intensity pacing: BUILD -> SUSTAIN -> FADE -> RELAX
    const pacing = {
      phase: 'RELAX',
      intensity: 0,
      timer: 0,
      recentCombat: 0,
      peakHold: 0,
    };

    function claimToken(type, actorId) {
      const set = pools[type];
      if (!set) return false;
      if (set.has(actorId)) return true;
      if (set.size >= limits[type]) return false;
      set.add(actorId);
      return true;
    }

    function releaseToken(type, actorId) {
      const set = pools[type];
      if (set) set.delete(actorId);
    }

    function releaseAllFor(actorId) {
      pools.melee.delete(actorId);
      pools.ranged.delete(actorId);
      pools.heavy.delete(actorId);
    }

    function pruneDead(aliveIds) {
      for (const type of ['melee', 'ranged', 'heavy']) {
        for (const id of pools[type]) {
          if (!aliveIds.has(id)) pools[type].delete(id);
        }
      }
    }

    function activeCount(type) {
      return pools[type] ? pools[type].size : 0;
    }

    function reset() {
      pools.melee.clear();
      pools.ranged.clear();
      pools.heavy.clear();
      pacing.phase = 'RELAX';
      pacing.intensity = 0;
      pacing.timer = 0;
      pacing.recentCombat = 0;
      pacing.peakHold = 0;
    }

    // Assign bearing-ordered engagement slots around the player so enemies form a readable ring.
    function assignSlots(monsters, player) {
      const engaged = [];
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        if (!m || m.hp <= 0 || m.kind === 'warden') continue;
        const d = Math.hypot(m.x - player.x, m.y - player.y);
        if (d < 360) {
          engaged.push({ m, angle: Math.atan2(m.y - player.y, m.x - player.x), d });
        }
      }
      if (!engaged.length) return;
      engaged.sort((a, b) => a.angle - b.angle);
      const count = engaged.length;
      const step = (Math.PI * 2) / Math.max(count, 4);
      const baseAngle = engaged[0].angle;
      for (let i = 0; i < count; i++) {
        const m = engaged[i].m;
        const ranged = m.kind === 'cultist' || m.trait === 'spitter' || m.trait === 'sniper' || m.trait === 'healer' || m.trait === 'summoner';
        const orbitR = ranged ? 210 : (m.radius + player.radius + 34);
        const a = baseAngle + i * step;
        m.slotX = player.x + Math.cos(a) * orbitR;
        m.slotY = player.y + Math.sin(a) * orbitR;
      }
    }

    function reportAction(amount = 0.22) {
      pacing.recentCombat = Math.min(1, pacing.recentCombat + amount);
    }

    function updatePacing(dt, activeMonsters, hasBoss) {
      const threat = hasBoss ? 1 : Math.min(1, activeMonsters / 5);
      pacing.recentCombat = Math.max(0, pacing.recentCombat - dt * 0.14);
      const target = Math.max(threat * 0.72, pacing.recentCombat);
      const rate = target > pacing.intensity ? 1.8 : 0.75;
      pacing.intensity += (target - pacing.intensity) * (1 - Math.exp(-rate * dt));
      pacing.timer += dt;

      if (hasBoss) {
        pacing.phase = 'SUSTAIN';
        pacing.intensity = Math.max(pacing.intensity, 0.85);
      } else if (pacing.intensity > 0.65) {
        pacing.peakHold += dt;
        pacing.phase = pacing.peakHold > 6 ? 'FADE' : 'SUSTAIN';
      } else if (pacing.intensity > 0.22) {
        pacing.peakHold = Math.max(0, pacing.peakHold - dt * 0.5);
        pacing.phase = target > pacing.intensity ? 'BUILD' : 'FADE';
      } else {
        pacing.peakHold = 0;
        pacing.phase = 'RELAX';
      }
      return pacing;
    }

    // In FADE/RELAX pacing windows, enemies pause slightly longer between strikes to give breathing room.
    function cadenceScale() {
      if (pacing.phase === 'FADE') return 1.25;
      if (pacing.phase === 'RELAX') return 1.15;
      return 1.0;
    }

    return {
      limits,
      pacing,
      claimToken,
      releaseToken,
      releaseAllFor,
      pruneDead,
      activeCount,
      assignSlots,
      reportAction,
      updatePacing,
      cadenceScale,
      reset,
    };
  }

  const director = { DEFAULT_CAPS, createDirector };
  ED.director = director;
  if (typeof module !== 'undefined' && module.exports) module.exports = director;
})(typeof globalThis !== 'undefined' ? globalThis : window);

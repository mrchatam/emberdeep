// Emberdeep — Elemental Chemistry & Lingering Status Effect Engine
// 5 elemental reactions + 6 player buffs + 7 lingering combat debuffs (Burn, Poison, Bleed, Chill->Frozen, Shock, Stun, Curse).
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const STATUS_DEFS = {
    // Player buffs
    might:    { label: 'Might',    kind: 'buff',    color: '#ff9a4d', icon: 'sword',   desc: '+28% attack damage' },
    haste:    { label: 'Haste',    kind: 'buff',    color: '#5eead4', icon: 'wing',    desc: '+25% speed & stamina regen' },
    shield:   { label: 'Aegis',    kind: 'buff',    color: '#60a5fa', icon: 'shield',  desc: '+6 bonus armor' },
    regen:    { label: 'Mending',  kind: 'buff',    color: '#4ade80', icon: 'heart',   desc: 'Restore 5 HP/s' },
    ward:     { label: 'Ward',     kind: 'buff',    color: '#c084fc', icon: 'ward',    desc: 'Halves elemental & DoT damage' },
    fury:     { label: 'Fury',     kind: 'buff',    color: '#ffd166', icon: 'flame',   desc: '+22% crit chance' },
    // 7 Lingering Combat Debuffs (shared cleanly across players, companions & monsters)
    poison:   { label: 'Poison',   kind: 'debuff',  color: '#6ee787', icon: 'drop',    dot: 4.6, healMult: 0.50 },
    burn:     { label: 'Burn',     kind: 'debuff',  color: '#fb923c', icon: 'flame',   dot: 6.8 },
    bleed:    { label: 'Bleed',    kind: 'debuff',  color: '#f43f5e', icon: 'slash',   dot: 5.2, moveBonus: 1.45 },
    slow:     { label: 'Chilled',  kind: 'debuff',  color: '#67e8f9', icon: 'snow',    speedMult: 0.62 },
    frozen:   { label: 'Frozen',   kind: 'debuff',  color: '#bae6fd', icon: 'snow',    speedMult: 0, shatterMult: 1.50 },
    shock:    { label: 'Shocked',  kind: 'debuff',  color: '#c084fc', icon: 'bolt',    dot: 4.2, vulnMult: 1.15 },
    curse:    { label: 'Cursed',   kind: 'debuff',  color: '#a855f7', icon: 'skull',   vulnMult: 1.25 },
    // Monster & Boss Combat States
    enraged:  { label: 'Enraged',  kind: 'monster', color: '#ef4444', icon: 'horns',   dmgMult: 1.35, speedMult: 1.28 },
    feared:   { label: 'Feared',   kind: 'monster', color: '#c084fc', icon: 'eye',     speedMult: 0.90 },
    shielded: { label: 'Barrier',  kind: 'monster', color: '#38bdf8', icon: 'shield',  armorBonus: 12 },
    stunned:  { label: 'Stunned',  kind: 'monster', color: '#fde047', icon: 'star',    speedMult: 0 },
  };

  const ENV_STATES = {
    wet:     { color: '#38bdf8', label: 'WET' },
    oiled:   { color: '#a16207', label: 'OILED' },
    chilled: { color: '#67e8f9', label: 'CHILLED' },
    burning: { color: '#fb923c', label: 'BURNING' },
    shocked: { color: '#c084fc', label: 'SHOCKED' },
  };

  // Reaction table: (existing envState, incoming element) -> reaction descriptor.
  const REACTIONS = {
    'wet+storm':     { id: 'electrocute', label: 'ELECTROCUTE!',   color: '#c4a8ff', bonus: 22, chain: 2, stun: 0.65, dot: 'shock', radius: 150 },
    'wet+frost':     { id: 'shatter',     label: 'SHATTER!',       color: '#67e8f9', bonus: 24, stun: 1.35, freeze: 1.4, radius: 90 },
    'oiled+ember':   { id: 'detonate',    label: 'DETONATE!',      color: '#ff9a4d', bonus: 30, aoe: 118, dot: 'burn' },
    'chilled+ember': { id: 'thermal',     label: 'THERMAL SHOCK!', color: '#ffd166', bonus: 28, armorShred: true, dot: 'curse', radius: 95 },
    'burning+frost': { id: 'vaporize',    label: 'VAPORIZE!',      color: '#e0f2fe', bonus: 26, stun: 0.55, blind: 2.0, radius: 110 },
  };

  function canonicalId(id) {
    if (id === 'burning') return 'burn';
    if (id === 'chilled') return 'slow';
    if (id === 'shocked') return 'shock';
    return id;
  }

  function elementToEnv(element) {
    if (element === 'ember') return 'burning';
    if (element === 'frost') return 'chilled';
    if (element === 'storm') return 'shocked';
    return null;
  }

  function resolveReaction(target, element, intBonus = 0) {
    if (!target || !element) return null;
    const prev = target.envState;
    const key = prev ? `${prev}+${element}` : null;
    const rx = key ? REACTIONS[key] : null;
    if (rx) {
      target.envState = null;
      target.envTimer = 0;
      return {
        ...rx,
        damage: Math.round(rx.bonus * (1 + intBonus * 0.14)),
      };
    }
    const nextEnv = elementToEnv(element);
    if (nextEnv) {
      target.envState = nextEnv;
      target.envTimer = 5.5;
    }
    return null;
  }

  function ensureMap(actor) {
    if (!actor.statuses) actor.statuses = {};
    return actor.statuses;
  }

  function applyStatus(actor, rawId, duration = 4, stacks = 1, durationScale = 1) {
    const id = canonicalId(rawId);
    const def = STATUS_DEFS[id];
    if (!actor || !def) return null;
    const map = ensureMap(actor);
    const isBoss = actor.kind === 'warden';
    // Bosses take shorter hard CC (stun/freeze) so they remain fair & dynamic
    const ccScale = (isBoss && (id === 'stunned' || id === 'frozen')) ? 0.55 : 1;
    const scaled = (def.kind === 'debuff' ? duration * durationScale : duration) * ccScale;
    const cur = map[id];
    if (cur) {
      cur.time = Math.max(cur.time, scaled);
      cur.maxTime = Math.max(cur.maxTime, scaled);
      cur.stacks = Math.min(3, cur.stacks + stacks);
    } else {
      map[id] = { id, time: scaled, maxTime: scaled, stacks: Math.min(3, stacks), tick: 0 };
    }

    // Stacking Chill to 3 stacks triggers Frozen encasement (setting up 1.5x Shatter!)
    if (id === 'slow' && map.slow.stacks >= 3 && !map.frozen) {
      delete map.slow;
      const freezeDur = isBoss ? 0.85 : 1.65;
      map.frozen = { id: 'frozen', time: freezeDur, maxTime: freezeDur, stacks: 1, tick: 0, justFroze: true };
      return map.frozen;
    }
    return map[id];
  }

  function removeStatus(actor, rawId) {
    const id = canonicalId(rawId);
    if (actor && actor.statuses && actor.statuses[id]) {
      delete actor.statuses[id];
      return true;
    }
    return false;
  }

  function hasStatus(actor, rawId) {
    const id = canonicalId(rawId);
    return !!(actor && actor.statuses && actor.statuses[id] && actor.statuses[id].time > 0);
  }

  function clearDebuffs(actor) {
    if (!actor || !actor.statuses) return 0;
    let cleared = 0;
    for (const id of Object.keys(actor.statuses)) {
      if (STATUS_DEFS[id] && STATUS_DEFS[id].kind === 'debuff') {
        delete actor.statuses[id];
        cleared++;
      }
    }
    return cleared;
  }

  function activeStatuses(actor) {
    if (!actor || !actor.statuses) return [];
    const list = [];
    for (const id of Object.keys(actor.statuses)) {
      const st = actor.statuses[id];
      if (st && st.time > 0 && STATUS_DEFS[id]) {
        list.push({ ...st, def: STATUS_DEFS[id] });
      }
    }
    return list;
  }

  function speedMultiplier(actor) {
    if (hasStatus(actor, 'stunned') || hasStatus(actor, 'frozen')) return 0;
    let mult = 1;
    if (hasStatus(actor, 'haste')) mult *= 1.25;
    if (hasStatus(actor, 'slow')) mult *= STATUS_DEFS.slow.speedMult;
    if (hasStatus(actor, 'enraged')) mult *= STATUS_DEFS.enraged.speedMult;
    return mult;
  }

  function incomingDamageMultiplier(actor) {
    let mult = 1;
    if (hasStatus(actor, 'curse')) mult *= STATUS_DEFS.curse.vulnMult;
    if (hasStatus(actor, 'shock')) mult *= STATUS_DEFS.shock.vulnMult;
    return mult;
  }

  function healMultiplier(actor) {
    return hasStatus(actor, 'poison') ? STATUS_DEFS.poison.healMult : 1;
  }

  function tickStatuses(actor, dt, opts = {}) {
    if (!actor) return;
    if (actor.envState && actor.envTimer > 0) {
      actor.envTimer -= dt;
      if (actor.envTimer <= 0) {
        actor.envState = null;
        actor.envTimer = 0;
      }
    }
    if (!actor.statuses) return;
    const dotScale = opts.dotScale ?? 1;
    const wardScale = hasStatus(actor, 'ward') ? 0.5 : 1;

    // Track movement distance for Bleed hemorrhage bonus
    const prevX = actor._stPrevX != null ? actor._stPrevX : actor.x;
    const prevY = actor._stPrevY != null ? actor._stPrevY : actor.y;
    const moved = (actor.x != null && actor.y != null) ? Math.hypot(actor.x - prevX, actor.y - prevY) : 0;
    actor._stMovedAcc = (actor._stMovedAcc || 0) + moved;
    actor._stPrevX = actor.x;
    actor._stPrevY = actor.y;

    for (const id of Object.keys(actor.statuses)) {
      const st = actor.statuses[id];
      const def = STATUS_DEFS[id];
      if (!st || !def) { delete actor.statuses[id]; continue; }
      st.time -= dt;
      st.tick += dt;

      if (def.dot && st.tick >= 0.75) {
        st.tick -= 0.75;
        let mult = 1;
        if (id === 'bleed' && (actor._stMovedAcc || 0) > 22) {
          mult = def.moveBonus || 1.45;
          actor._stMovedAcc = 0;
        }
        const dmg = Math.max(1, Math.round(def.dot * 0.75 * st.stacks * mult * dotScale * wardScale));
        if (opts.onDot) opts.onDot(actor, dmg, id, def.color);
        if (id === 'shock' && opts.onShockJolt) opts.onShockJolt(actor, dmg);
      }
      if (id === 'regen' && st.tick >= 0.5) {
        st.tick -= 0.5;
        const healAmt = Math.max(1, Math.round(3 * st.stacks * healMultiplier(actor)));
        if (opts.onHeal) opts.onHeal(actor, healAmt);
      }
      if (st.time <= 0) {
        delete actor.statuses[id];
      }
    }
  }

  const chemistry = {
    STATUS_DEFS,
    ENV_STATES,
    REACTIONS,
    canonicalId,
    elementToEnv,
    resolveReaction,
    applyStatus,
    removeStatus,
    hasStatus,
    clearDebuffs,
    activeStatuses,
    speedMultiplier,
    incomingDamageMultiplier,
    healMultiplier,
    tickStatuses,
  };
  ED.chemistry = chemistry;
  if (typeof module !== 'undefined' && module.exports) module.exports = chemistry;
})(typeof globalThis !== 'undefined' ? globalThis : window);

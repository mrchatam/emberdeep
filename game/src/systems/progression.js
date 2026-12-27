// Emberdeep — Anime Power Scaling (Ranks E->S), Hard Stat/Power Caps,
// Race Passives, 20 Selectable Class Skills, PRD Bisection & Pathfinder 4-Degree Checks
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config || (typeof require === 'function' ? require('../core/config.js') : null);

  const STAT_KEYS = ['STR', 'AGI', 'VIT', 'INT', 'LUK'];
  const STAT_CAP = (cfg && cfg.STAT_CAP) || 10;
  const MAX_POWER_SLOTS = (cfg && cfg.MAX_POWER_SLOTS) || 6;
  const MAX_POWER_RANK = (cfg && cfg.MAX_POWER_RANK) || 3;

  const STAT_INFO = {
    STR: { name: 'Strength',  color: '#ff9a4d', short: '+8% Melee Force · Heavy Knockback · +1 ARM / 3 STR' },
    AGI: { name: 'Agility',   color: '#5eead4', short: '+6.5% Bow/Dagger · +4% Atk Spd · +3.5% Move · Dash@4/8' },
    VIT: { name: 'Vitality',  color: '#4ade80', short: '+18 HP · +1 ARM · DoT Resist · Second Wind@3' },
    INT: { name: 'Intellect', color: '#b79cff', short: '+7% Staff · +12% Reactions/DoTs · +8% Skill DMG · Mana' },
    LUK: { name: 'Luck',      color: '#ffd166', short: '+3.5% Crit · +6% Crit DMG · Shop Discount · Trap Evade' },
  };

  // Anime-inspired Awakening Power Ranks (E -> D -> C -> B -> A -> S)
  const AWAKENING_RANKS = [
    { rank: 'E', title: 'Lantern Initiate',  minScore: 0,  color: '#94a3b8', mult: 1.00 },
    { rank: 'D', title: 'Ember Seeker',      minScore: 3,  color: '#5eead4', mult: 1.07 },
    { rank: 'C', title: 'Crypt Vanguard',    minScore: 7,  color: '#60a5fa', mult: 1.15 },
    { rank: 'B', title: 'Abyss Sovereign',   minScore: 12, color: '#c084fc', mult: 1.24 },
    { rank: 'A', title: 'Cinder Ascendant',  minScore: 17, color: '#fb923c', mult: 1.34 },
    { rank: 'S', title: 'Lantern Monarch',   minScore: 23, color: '#ffd166', mult: 1.46 },
  ];

  function raceDef(player) {
    const races = cfg && cfg.RACES;
    return (races && player && races[player.raceId]) || (races && races.human) || {
      id: 'human', name: 'Human', xpMult: 1.1, armorBonus: 0, staminaRegenMult: 1,
      dodgeBonus: 0, reactionMult: 1, goldBonus: 1, kbResist: 1, burnResist: 1,
    };
  }

  function classDef(player) {
    const classes = cfg && cfg.CLASSES;
    return (classes && player && classes[player.classId]) || (classes && classes.vanguard) || {
      id: 'vanguard', name: 'Iron Vanguard',
      resource: { type: 'rage', label: 'RAGE', color: '#f97316', max: 100, start: 40, regen: 3.5, onHit: 12, onHurt: 14 },
      skills: {
        q: { id: 'whirlwind', name: 'Iron Whirlwind', cost: 35, cd: 3.5, desc: '360° steel cyclone' },
        r: { id: 'sovereign_slam', name: 'Sovereign Slam', cost: 65, cd: 8.5, desc: 'Seismic leap slam' },
      },
    };
  }

  // Resolve the hero's chosen Q or R skill (supports custom skill loadout selection per class)
  function resolveClassSkill(player, slot) {
    const cls = classDef(player);
    const chosenId = player && player.selectedSkills && player.selectedSkills[slot];
    if (chosenId && cls.skillChoices && cls.skillChoices[slot]) {
      const found = cls.skillChoices[slot].find((s) => s.id === chosenId);
      if (found) return found;
    }
    return (cls.skills && cls.skills[slot]) || null;
  }

  function awakeningRank(player) {
    const lvl = (player && player.level) || 1;
    const powerRanks = Object.values((player && player.powers) || {}).reduce((a, b) => a + b, 0);
    const statSum = Object.values((player && player.stats) || {}).reduce((a, b) => a + b, 0);
    const score = (lvl - 1) * 2 + powerRanks * 2 + Math.floor(statSum * 0.75);
    let best = AWAKENING_RANKS[0];
    for (const tier of AWAKENING_RANKS) {
      if (score >= tier.minScore) best = tier;
    }
    return { ...best, score };
  }

  // ---- Pseudo-Random Distribution (PRD) via Exact Bisection ----
  const prdCache = new Map();

  function expectedPrdRate(C) {
    if (C <= 0) return 0;
    if (C >= 1) return 1;
    const maxN = Math.ceil(1 / C);
    let pNotYet = 1;
    let eN = 0;
    for (let n = 1; n <= maxN; n++) {
      const pHere = Math.min(1, n * C);
      const probTriggerAtN = pNotYet * pHere;
      eN += n * probTriggerAtN;
      pNotYet *= (1 - pHere);
      if (pNotYet <= 1e-12) break;
    }
    return eN > 0 ? 1 / eN : 0;
  }

  function solvePrdC(targetP) {
    const p = Math.max(0.01, Math.min(0.99, targetP));
    const key = Math.round(p * 1000);
    if (prdCache.has(key)) return prdCache.get(key);
    let lo = 0;
    let hi = p;
    for (let iter = 0; iter < 36; iter++) {
      const mid = (lo + hi) * 0.5;
      if (expectedPrdRate(mid) < p) lo = mid;
      else hi = mid;
    }
    const C = (lo + hi) * 0.5;
    prdCache.set(key, C);
    return C;
  }

  function prdRoll(rng, stateObj, bucketKey, targetP) {
    if (targetP <= 0) return false;
    if (targetP >= 1) return true;
    const C = solvePrdC(targetP);
    const n = (stateObj[bucketKey] || 0) + 1;
    const hit = rng.next() < Math.min(1, n * C);
    stateObj[bucketKey] = hit ? 0 : n;
    return hit;
  }

  const POWERS = [
    { id: 'ember_edge',    name: 'Ember Edge',      tag: 'EMBER',  color: '#ff9a4d', desc: '+14% weapon force & strikes ignite Burn' },
    { id: 'storm_arc',     name: 'Storm Arc',       tag: 'STORM',  color: '#c084fc', desc: 'Hero strikes chain lightning & apply Shock' },
    { id: 'frost_vein',    name: 'Frost Vein',      tag: 'FROST',  color: '#67e8f9', desc: 'Hero strikes stack Chill -> Frozen shatter' },
    { id: 'phantom_step',  name: 'Phantom Step',    tag: 'DASH',   color: '#5eead4', desc: '+1 dash charge & faster dash recovery' },
    { id: 'iron_will',     name: 'Iron Will',       tag: 'GUARD',  color: '#60a5fa', desc: '+20 Max HP & +3 armor immediately' },
    { id: 'vampiric_wick', name: 'Vampiric Wick',   tag: 'BLOOD',  color: '#f43f5e', desc: 'Restore 5 HP on every monster defeat' },
    { id: 'twin_lantern',  name: 'Lantern Wards',   tag: 'ARCANA', color: '#ffd166', desc: '1/2/3 close-range motes ward & scorch foes' },
    { id: 'breaker_blow',  name: 'Breaker Blow',    tag: 'FORCE',  color: '#fb923c', desc: '+35% knockback, heavy break & wall-slam' },
    { id: 'keen_sight',    name: 'Keen Sight',      tag: 'CRIT',   color: '#fde047', desc: '+10% PRD crit chance & +22% crit dmg' },
    { id: 'aegis_pulse',   name: 'Aegis Pulse',     tag: 'WARD',   color: '#38bdf8', desc: 'Perfect dodge unleashes a stun shockwave' },
    { id: 'cinder_nova',   name: 'Cinder Nova',     tag: 'BLAST',  color: '#f97316', desc: 'Every 4th strike triggers an ember nova' },
    { id: 'swift_draw',    name: 'Swift Draw',      tag: 'TEMPO',  color: '#34d399', desc: '+16% attack speed & -15% stamina cost' },
    { id: 'shadow_veil',   name: 'Shadow Veil',     tag: 'SNEAK',  color: '#a78bfa', desc: '+55% backstab force & stealthier footsteps' },
    { id: 'alchemist_bag', name: 'Alchemist Pouch', tag: 'BREW',   color: '#86efac', desc: 'Tonics grant Might & restore +20 more HP' },
    { id: 'warden_slayer', name: 'Warden-Slayer',   tag: 'HUNTER', color: '#facc15', desc: '+22% hero damage vs elites & THE WARDEN' },
    { id: 'spirit_surge',  name: 'Spirit Surge',    tag: 'SKILL',  color: '#818cf8', desc: '+25% Mana/Ki/Rage regen & +20% skill dmg' },
  ];

  const POWER_BY_ID = Object.fromEntries(POWERS.map((p) => [p.id, p]));

  function powerRank(player, id) {
    return (player && player.powers && player.powers[id]) || 0;
  }

  function ownedPowerCount(player) {
    if (!player || !player.powers) return 0;
    return Object.values(player.powers).filter((r) => r > 0).length;
  }

  function rollChoices(rng, player, count = 3) {
    const atSlotCap = ownedPowerCount(player) >= MAX_POWER_SLOTS;
    const pool = POWERS.filter((p) => {
      const r = powerRank(player, p.id);
      if (r >= MAX_POWER_RANK) return false;
      if (atSlotCap && r === 0) return false;
      return true;
    });
    const copy = pool.slice();
    rng.shuffle(copy);
    return copy.slice(0, count);
  }

  function applyPower(player, id) {
    if (!player.powers) player.powers = {};
    const cur = player.powers[id] || 0;
    if (cur >= MAX_POWER_RANK) return null;
    if (cur === 0 && ownedPowerCount(player) >= MAX_POWER_SLOTS) return null;
    player.powers[id] = cur + 1;
    if (id === 'iron_will') {
      player.maxHp += 20;
      player.hp = Math.min(player.maxHp, player.hp + 20);
    }
    return POWER_BY_ID[id];
  }

  function canIncrementStat(player, statKey) {
    if (!player || !STAT_KEYS.includes(statKey)) return false;
    return ((player.stats && player.stats[statKey]) || 0) < STAT_CAP;
  }

  function dominantStat(stats) {
    let best = 'STR';
    let bestVal = -1;
    for (const k of STAT_KEYS) {
      if ((stats[k] || 0) > bestVal) {
        bestVal = stats[k] || 0;
        best = k;
      }
    }
    return bestVal > 0 ? best : null;
  }

  // World-mechanic stat functions (all scale meaningfully up to STAT_CAP = 10)
  const knockbackScale = (player) => 1 + (player.stats.STR || 0) * 0.14 + powerRank(player, 'breaker_blow') * 0.35;
  const wallBreakDamage = (player) => 14 + (player.stats.STR || 0) * 9 + powerRank(player, 'breaker_blow') * 7;
  const sneakDetectionScale = (player) => Math.max(0.32, 1 - (player.stats.AGI || 0) * 0.09 - powerRank(player, 'shadow_veil') * 0.16);
  const dotScale = (player) => Math.max(0.42, 1 - (player.stats.VIT || 0) * 0.075);
  const debuffDurationScale = (player) => Math.max(0.48, 1 - (player.stats.VIT || 0) * 0.065);
  const statusPotencyScale = (player) => 1 + (player.stats.INT || 0) * 0.12;
  const identifiesGear = (player) => (player.stats.INT || 0) >= 2;
  const trapAvoidChance = (player) => Math.min(0.55, (player.stats.LUK || 0) * 0.07);
  const shopDiscount = (player) => Math.min(0.35, (player.stats.LUK || 0) * 0.045);
  const maxDashCharges = (player) => {
    const agi = (player.stats && player.stats.AGI) || 0;
    return Math.min(6, 2 + powerRank(player, 'phantom_step') + (agi >= 4 ? 1 : 0) + (agi >= 8 ? 1 : 0));
  };

  // Additive Intra-Bucket x Multiplicative Inter-Bucket scaling + Race Passives + Pet Aura + Class 3rd Resource
  function buildStats(player) {
    const raw = (player && player.stats) || { STR: 0, AGI: 0, VIT: 0, INT: 0, LUK: 0 };
    const s = {
      STR: Math.min(STAT_CAP, Math.max(0, raw.STR || 0)),
      AGI: Math.min(STAT_CAP, Math.max(0, raw.AGI || 0)),
      VIT: Math.min(STAT_CAP, Math.max(0, raw.VIT || 0)),
      INT: Math.min(STAT_CAP, Math.max(0, raw.INT || 0)),
      LUK: Math.min(STAT_CAP, Math.max(0, raw.LUK || 0)),
    };
    const w = player && player.weapon;
    const armorBase = player && player.armor ? player.armor.armor : 0;
    const rankInfo = awakeningRank(player);
    const race = raceDef(player);
    const cls = classDef(player);
    const resDef = cls.resource;
    const petTier = (player && player.hasPet) ? Math.max(1, Math.min(3, player.petTier || 1)) : 0;
    const petKind = player && player.petKind;

    // Weapon-specific stat synergy so STR, AGI, and INT each matter strongly
    let weaponScale = 1 + s.STR * 0.08;
    if (w && w.type === 'staff') weaponScale = 1 + s.INT * 0.075 + s.STR * 0.02;
    else if (w && w.type === 'bow') weaponScale = 1 + s.AGI * 0.065 + s.STR * 0.025;
    else if (w && w.type === 'dagger') weaponScale = 1 + s.AGI * 0.06 + s.STR * 0.04;

    const powerBucket = 1 + powerRank(player, 'ember_edge') * 0.14;
    const dmg = Math.round((w ? w.dmg : 15) * weaponScale * powerBucket * rankInfo.mult);

    const critChance = Math.min(0.75, (w ? w.crit : 0.10) + s.AGI * 0.020 + s.LUK * 0.035 + powerRank(player, 'keen_sight') * 0.10);
    const critMult = 1.65 + s.LUK * 0.06 + powerRank(player, 'keen_sight') * 0.22;
    const moveSpeed = 232 * (1 + s.AGI * 0.035);
    const attackRate = 1 + s.AGI * 0.040 + powerRank(player, 'swift_draw') * 0.16;
    const staminaCostScale = Math.max(0.52, 1 - powerRank(player, 'swift_draw') * 0.15 - s.AGI * 0.028);

    const petArmorBonus = (petTier > 0 && petKind === 'golem') ? petTier * 2 : 0;
    const armor = armorBase + (race.armorBonus || 0) + s.VIT + Math.floor(s.STR / 3) + powerRank(player, 'iron_will') * 3 + petArmorBonus;
    const maxHp = 100 + (((player && player.level) || 1) - 1) * 14 + s.VIT * 18 + powerRank(player, 'iron_will') * 20;
    const maxStamina = 100 + s.AGI * 6 + s.VIT * 8;
    const staminaRegen = (28 + s.VIT * 4.0 + s.AGI * 2.2) * (race.staminaRegenMult || 1);

    // Third class resource (MP scales with INT, Ki/Focus scale with AGI, Rage scales with STR/VIT)
    const surgeRank = powerRank(player, 'spirit_surge');
    const wyrmMult = (petTier > 0 && petKind === 'wyrm') ? (1 + petTier * 0.12) : 1;
    const resStatBonus = resDef.type === 'mana' ? s.INT * 12 : resDef.type === 'ki' || resDef.type === 'focus' ? s.AGI * 8 : (s.STR + s.VIT) * 5;
    const resourceMax = (resDef.max || 100) + resStatBonus;
    const resourceRegen = (resDef.regen || 8) * (1 + surgeRank * 0.25 + (resDef.type === 'mana' ? s.INT * 0.08 : s.AGI * 0.05)) * wyrmMult;
    const skillDmgMult = (1 + surgeRank * 0.20 + s.INT * 0.08 + (resDef.type === 'mana' ? 0 : (s.STR + s.AGI) * 0.035)) * rankInfo.mult;

    return {
      dmg,
      critChance,
      critMult,
      moveSpeed,
      attackRate,
      staminaCostScale,
      armor,
      maxHp,
      maxStamina,
      staminaRegen,
      resourceMax,
      resourceRegen,
      resourceDef: resDef,
      skillDmgMult,
      statusPotency: 1 + s.INT * 0.12,
      burnResist: race.burnResist || 1,
      race,
      cls,
      dominant: dominantStat(s),
      rank: rankInfo,
    };
  }

  // ---- Pathfinder 2e-style 4-Degree d20 Skill Check Engine ----
  const SKILLS = {
    athletics:  { name: 'Athletics',  stat: 'STR', verb: 'Heave / Smash' },
    thievery:   { name: 'Thievery',   stat: 'AGI', verb: 'Pick / Slip' },
    endurance:  { name: 'Endurance',  stat: 'VIT', verb: 'Withstand' },
    arcana:     { name: 'Arcana',     stat: 'INT', verb: 'Decipher' },
    perception: { name: 'Perception', stat: 'LUK', verb: 'Sense / Spot' },
  };

  const DEGREES = ['critFailure', 'failure', 'success', 'critSuccess'];
  const DEGREE_META = {
    critSuccess: { label: 'CRITICAL SUCCESS', color: '#ffd166', pass: true },
    success:     { label: 'SUCCESS',          color: '#4ade80', pass: true },
    failure:     { label: 'FAILURE',          color: '#fb923c', pass: false },
    critFailure: { label: 'CRITICAL FAILURE', color: '#f43f5e', pass: false },
  };

  function skillBonus(player, skillId) {
    const sk = SKILLS[skillId];
    if (!sk || !player) return 0;
    const statVal = Math.min(STAT_CAP, (player.stats && player.stats[sk.stat]) || 0);
    const levelBonus = Math.floor(((player.level || 1) - 1) / 2);
    const powerBonus = (skillId === 'thievery' ? powerRank(player, 'shadow_veil') * 2 : 0) +
      (skillId === 'athletics' ? powerRank(player, 'breaker_blow') * 2 : 0) +
      (skillId === 'perception' ? powerRank(player, 'keen_sight') * 2 : 0);
    return 2 + statVal * 2 + levelBonus + powerBonus;
  }

  function evaluateD20(roll, bonus, dc) {
    const total = roll + bonus;
    const margin = total - dc;
    let idx;
    if (margin >= 10) idx = 3;
    else if (margin >= 0) idx = 2;
    else if (margin <= -10) idx = 0;
    else idx = 1;

    if (roll === 20) idx = Math.min(3, idx + 1);
    else if (roll === 1) idx = Math.max(0, idx - 1);

    const degree = DEGREES[idx];
    return { roll, bonus, total, dc, margin, degree, pass: idx >= 2, meta: DEGREE_META[degree] };
  }

  function rollCheck(rng, player, skillId, dc) {
    const roll = rng.int(1, 20);
    const bonus = skillBonus(player, skillId);
    return { skillId, skill: SKILLS[skillId], ...evaluateD20(roll, bonus, dc) };
  }

  function degreeOdds(player, skillId, dc) {
    const bonus = skillBonus(player, skillId);
    const counts = { critSuccess: 0, success: 0, failure: 0, critFailure: 0 };
    for (let face = 1; face <= 20; face++) {
      counts[evaluateD20(face, bonus, dc).degree]++;
    }
    const critSuccess = Math.round((counts.critSuccess / 20) * 100);
    const success = Math.round((counts.success / 20) * 100);
    const failure = Math.round((counts.failure / 20) * 100);
    const critFailure = Math.round((counts.critFailure / 20) * 100);
    return { bonus, dc, critSuccess, success, failure, critFailure, passChance: critSuccess + success };
  }

  function obstacleSolutions(kind, depth = 1) {
    const baseDc = 12 + Math.min(6, (depth - 1) * 2);
    switch (kind) {
      case 'boulder':
        return {
          title: 'Fallen Monolith',
          subtitle: 'An optional relic cache sealed behind heavy stone.',
          options: [
            { id: 'push',  skill: 'athletics',  dc: baseDc,     label: 'Heave Monolith (STR)',     reward: 'Relic cache + weapon drop' },
            { id: 'lever', skill: 'perception', dc: baseDc + 1, label: 'Spot Fracture Seam (LUK)', reward: 'Shatter stone + bonus gold' },
            { id: 'blast', skill: null, dc: 0, costType: 'item', costKey: 'bomb', costAmt: 1,
              label: 'Blast with Cinder Bomb (1 Bomb)', reward: 'Consumes 1 Bomb · Guaranteed breach' },
          ],
        };
      case 'locked_chest':
        return {
          title: 'Runelocked Strongbox',
          subtitle: 'An iron strongbox sealed with twin wards.',
          options: [
            { id: 'pick',   skill: 'thievery', dc: baseDc,     label: 'Pick Tumblers (AGI)',       reward: 'Full treasure + tiered weapon' },
            { id: 'ward',   skill: 'arcana',   dc: baseDc + 1, label: 'Unravel Ward (INT)',        reward: 'Treasure + bonus skillbook' },
            { id: 'unseal', skill: null, dc: 0, costType: 'item', costKey: 'scroll', costAmt: 1,
              label: 'Shatter Seal (1 Nova Scroll)', reward: 'Consumes 1 Scroll · Guaranteed unlock' },
          ],
        };
      case 'rune_seal':
        return {
          title: 'Ancient Rune Obelisk',
          subtitle: 'Dormant lantern runes hum beneath the stone.',
          options: [
            { id: 'decipher', skill: 'arcana',    dc: baseDc,     label: 'Decipher Runes (INT)',   reward: 'Skillbook + Might & Ward' },
            { id: 'endure',   skill: 'endurance', dc: baseDc + 1, label: 'Channel Surge (VIT)',    reward: 'Restore full HP + Shield' },
            { id: 'tribute',  skill: null, dc: 0, costType: 'gold', costKey: 'gold', costAmt: 22,
              label: 'Offer Gold Tribute (22g)', reward: 'Spends 22g · Restore Full HP + Ward' },
          ],
        };
      case 'cracked_wall':
      default:
        return {
          title: 'Hollow Cracked Wall',
          subtitle: 'Drafts whisper behind fractured masonry.',
          options: [
            { id: 'smash', skill: 'athletics',  dc: baseDc - 1, label: 'Breach Wall (STR)',        reward: 'Secret gold stash + gear' },
            { id: 'probe', skill: 'perception', dc: baseDc,     label: 'Find Hidden Catch (LUK)',  reward: 'Secret stash + elixir' },
            { id: 'blast', skill: null, dc: 0, costType: 'item', costKey: 'bomb', costAmt: 1,
              label: 'Breach with Cinder Bomb (1 Bomb)', reward: 'Consumes 1 Bomb · Secret stash' },
          ],
        };
    }
  }

  const progression = {
    STAT_KEYS, STAT_CAP, MAX_POWER_SLOTS, MAX_POWER_RANK,
    STAT_INFO, AWAKENING_RANKS, POWERS, POWER_BY_ID, SKILLS, DEGREES, DEGREE_META,
    raceDef, classDef, resolveClassSkill, awakeningRank, expectedPrdRate, solvePrdC, prdRoll,
    powerRank, ownedPowerCount, rollChoices, applyPower, canIncrementStat, dominantStat,
    knockbackScale, wallBreakDamage, sneakDetectionScale, dotScale, debuffDurationScale, statusPotencyScale,
    identifiesGear, trapAvoidChance, shopDiscount, maxDashCharges,
    buildStats, skillBonus, evaluateD20, rollCheck, degreeOdds, obstacleSolutions,
  };
  ED.progression = progression;
  if (typeof module !== 'undefined' && module.exports) module.exports = progression;
})(typeof globalThis !== 'undefined' ? globalThis : window);

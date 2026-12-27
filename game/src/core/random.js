// Emberdeep — Deterministic Seeded PRNG & Math Utilities
// Isolated RNG streams keep floor layout, loot rolls, and combat dice independent.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  function makeRng(seed) {
    let state = (seed >>> 0) || 1;
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (lo, hi) => lo + next() * (hi - lo),
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
      shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
      },
    };
  }

  function tileHash(x, y, salt = 0) {
    let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // Frame-rate-independent exponential damping (Freya Holmer).
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const dampAngle = (a, b, rate, dt) => {
    let diff = (b - a) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * (1 - Math.exp(-rate * dt));
  };

  function rngStreams(seed) {
    return {
      floor: makeRng(seed * 100003 + 11),
      loot: makeRng(seed * 100003 + 7919),
      combat: makeRng(seed * 100003 + 104729),
    };
  }

  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

  const random = { makeRng, tileHash, clamp, lerp, damp, dampAngle, rngStreams, dist, angleTo };
  ED.random = random;
  if (typeof module !== 'undefined' && module.exports) module.exports = random;
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Emberdeep — Zero-GC Object Pools & Rolling Frame-Rate Quality Scaler
// Eliminates per-frame array allocations and smoothly adapts ambient FX to measured FPS.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  function createPool(capacity, factory) {
    const items = Array.from({ length: capacity }, factory);
    for (let i = 0; i < capacity; i++) items[i].active = false;
    let cursor = 0;
    let activeCount = 0;

    return {
      capacity,
      items,
      get count() { return activeCount; },
      acquire() {
        // Prefer an inactive slot; otherwise recycle oldest slot at cursor (ring buffer).
        for (let i = 0; i < capacity; i++) {
          const idx = (cursor + i) % capacity;
          if (!items[idx].active) {
            items[idx].active = true;
            cursor = (idx + 1) % capacity;
            activeCount++;
            return items[idx];
          }
        }
        const slot = items[cursor];
        cursor = (cursor + 1) % capacity;
        slot.active = true;
        return slot;
      },
      release(item) {
        if (item.active) {
          item.active = false;
          activeCount = Math.max(0, activeCount - 1);
        }
      },
      clear() {
        for (let i = 0; i < capacity; i++) items[i].active = false;
        cursor = 0;
        activeCount = 0;
      },
      forEachActive(fn) {
        for (let i = 0; i < capacity; i++) {
          if (items[i].active) fn(items[i], i);
        }
      },
    };
  }

  function createFxPools() {
    return {
      particles: createPool(220, () => ({
        active: false, x: 0, y: 0, vx: 0, vy: 0, floorY: 0,
        life: 0, maxLife: 1, color: '#fff', size: 3, spark: false,
      })),
      rings: createPool(24, () => ({
        active: false, x: 0, y: 0, r: 0, maxR: 80, life: 0, maxLife: 0.4, color: '#fff',
      })),
      floaters: createPool(24, () => ({
        active: false, x: 0, y: 0, text: '', color: '#fff', big: false, life: 0, maxLife: 0.9, hero: false, lane: -1, prio: 0,
      })),
      // Separate sword-arc trails and dodge-roll afterimages (fixes v4 NaN ghost bug!)
      slashTrails: createPool(14, () => ({
        active: false, x: 0, y: 0, angle: 0, dir: 1, progress: 0, reach: 96,
        color: '#8be9e2', life: 0, maxLife: 0.16,
      })),
      rollGhosts: createPool(12, () => ({
        active: false, x: 0, y: 0, face: 1, color: '#5eead4', life: 0, maxLife: 0.28,
      })),
      koGhosts: createPool(16, () => ({
        active: false, kind: 'slime', x: 0, y: 0, radius: 15, color: '#fff', dark: '#222',
        vx: 0, vy: 0, spin: 0, life: 0, maxLife: 0.36,
      })),
    };
  }

  // Rolling 30-frame window measuring real frame ms and scaling quality with hysteresis.
  function createPerfMonitor() {
    const samples = new Float32Array(30);
    let idx = 0;
    let filled = 0;
    let quality = 'high';
    let fps = 60;
    let avgMs = 16.6;

    return {
      get quality() { return quality; },
      get fps() { return fps; },
      get avgMs() { return avgMs; },
      sample(frameMs) {
        const clamped = Math.min(100, Math.max(4, frameMs));
        samples[idx] = clamped;
        idx = (idx + 1) % samples.length;
        if (filled < samples.length) filled++;
        let sum = 0;
        for (let i = 0; i < filled; i++) sum += samples[i];
        avgMs = sum / filled;
        fps = Math.round(1000 / avgMs);
        // Hysteresis prevents oscillating every frame between tiers.
        if (filled >= 15) {
          if (avgMs > 26) quality = 'low';
          else if (avgMs > 19 && quality === 'high') quality = 'medium';
          else if (avgMs < 17 && quality === 'medium') quality = 'high';
          else if (avgMs < 21 && quality === 'low') quality = 'medium';
        }
        return quality;
      },
      reset() {
        idx = 0; filled = 0; quality = 'high'; fps = 60; avgMs = 16.6;
      },
    };
  }

  const pools = { createPool, createFxPools, createPerfMonitor };
  ED.pools = pools;
  if (typeof module !== 'undefined' && module.exports) module.exports = pools;
})(typeof globalThis !== 'undefined' ? globalThis : window);

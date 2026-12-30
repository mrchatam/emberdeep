// Emberdeep — Reactive text barks + center-screen banners.
// Text only, no voice. Pools rotate without repeating until exhausted;
// a global cooldown keeps barks from spamming over telegraphs.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const POOLS = {
    firstKill: [
      'First one down. The lantern holds.',
      'It moved. I moved first.',
      'One shadow fewer.',
      'Steady hands. Keep walking.',
    ],
    killStreak: [
      'They keep coming. So do I.',
      'The dark is thinning.',
      'Another ember for the road.',
      'No rest yet — the stairs are waiting.',
      'That rhythm. Hold it.',
    ],
    lowHp: [
      'Too much blood. Tonic — now.',
      'I can hear my own heartbeat. Bad sign.',
      'Not here. Not in the dark.',
      'Lantern, stay lit. So will I.',
    ],
    levelUp: [
      'Something in me just caught fire.',
      'Stronger. The deep noticed.',
      'New strength, same lantern.',
      'I feel the ember grow.',
    ],
    bossEngage: [
      'There you are. I need that key.',
      'Big shadow. Bigger lantern.',
      'No running. It would only follow.',
      'Alright, guardian. Earn the name.',
    ],
    bossKill: [
      'Down. The key is mine.',
      'The lantern outlasts the lock.',
      'Rest now. I will take it from here.',
      'That door just got closer.',
    ],
    shrine: [
      'Warm light. I had forgotten.',
      'Breathe. Mend. Descend.',
      'The shrine remembers kindness.',
      'Whole again — for a while.',
    ],
    chest: [
      'Please be useful. Please be useful.',
      'Old locks, new luck.',
      'Someone hid this for a reason.',
      'Into the pack it goes.',
    ],
  };

  const PRIORITY = new Set(['bossEngage', 'bossKill', 'lowHp']);
  const COOLDOWN = 8; // seconds between barks, priority included
  const BARK_TTL = 3.2;
  const BANNER_TTL = 3.4;

  function state(G) {
    if (!G._barks) G._barks = { lastAt: -Infinity, idx: {}, current: null };
    return G._barks;
  }

  // Returns the bark text shown, or null if suppressed by cooldown/unknown event.
  function trigger(G, event) {
    if (!G || !POOLS[event]) return null;
    const st = state(G);
    const now = G.time || 0;
    if (now - st.lastAt < COOLDOWN) return null;
    const pool = POOLS[event];
    const i = st.idx[event] || 0;
    const text = pool[i % pool.length];
    st.idx[event] = i + 1;
    st.lastAt = now;
    st.current = {
      text, event,
      priority: PRIORITY.has(event),
      ttl: BARK_TTL, maxTtl: BARK_TTL,
      speaker: 'hero',
    };
    return text;
  }

  function showBanner(G, title, sub, color) {
    if (!G) return null;
    G.banner = {
      title: String(title || ''),
      sub: String(sub || ''),
      color: color || '#ffd166',
      ttl: BANNER_TTL, maxTtl: BANNER_TTL,
    };
    return G.banner;
  }

  // Tick bark/banner lifetimes; call only while playing so modals/pause
  // do not eat the display time.
  function tick(G, dt) {
    if (!G) return;
    const st = G._barks;
    if (st && st.current) {
      st.current.ttl -= dt;
      if (st.current.ttl <= 0) st.current = null;
    }
    if (G.banner) {
      G.banner.ttl -= dt;
      if (G.banner.ttl <= 0) G.banner = null;
    }
  }

  const barks = { trigger, showBanner, tick, POOLS, COOLDOWN };
  ED.barks = barks;
  if (typeof module !== 'undefined' && module.exports) module.exports = barks;
})(typeof globalThis !== 'undefined' ? globalThis : window);

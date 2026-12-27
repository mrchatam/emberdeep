// Emberdeep — Step-Gated Demonstrated-Action Tutorial (10 Steps, Skippable with H)
// Advances only when the player genuinely performs each mechanic; never overwhelms.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const STEPS = [
    { id: 'move',    event: 'move',    title: 'Move',        hint: 'Walk with WASD to explore the crypt' },
    { id: 'attack',  event: 'attack',  title: 'Fast Combo',  hint: 'Left-Click (or Space) for a 3-hit fast combo — builds class resource' },
    { id: 'heavy',   event: 'heavy',   title: 'Heavy Break', hint: 'Right-Click for a Heavy Attack — shatters shields & staggers foes' },
    { id: 'skill',   event: 'skill',   title: 'Class Skill', hint: 'Press Q or R to unleash your Class Skills using Rage, Ki, Mana, or Focus' },
    { id: 'dodge',   event: 'dodge',   title: 'Evade',       hint: 'Press C to Dodge-Roll or Shift to Dash cleanly out of red zones' },
    { id: 'gold',    event: 'gold',    title: 'Gather Gold', hint: 'Gold drops only from barrels, urns & chests — smash one and collect coins' },
    { id: 'power',   event: 'power',   title: 'Grow Strong', hint: 'Claim an Awakening Power on level-up or press P to assign Stat Points' },
    { id: 'pack',    event: 'pack',    title: 'Pack & Map',  hint: 'Press Tab to inspect your Keeper’s Pack and check the top-right minimap' },
    { id: 'sneak',   event: 'sneak',   title: 'Stealth',     hint: 'Hold X (or Ctrl) to sneak quietly — strike unaware foes for Backstab' },
    { id: 'explore', event: 'key',     title: 'Brass Key',   hint: 'Visit Mara’s Shop or defeat the Gilded Guardian for the Brass Key' },
  ];

  function createState(enabled = true) {
    return {
      active: !!enabled,
      step: 0,
      completed: false,
      movedDist: 0,
      bannerTimer: 0,
      lastCompletedTitle: '',
    };
  }

  function currentStep(G) {
    const t = G && G.tutorial;
    if (!t || !t.active || t.completed || t.step >= STEPS.length) return null;
    return STEPS[t.step];
  }

  function notify(G, eventName, amount = 0) {
    const t = G && G.tutorial;
    if (!t || !t.active || t.completed) return false;
    const cur = STEPS[t.step];
    if (!cur) return false;

    if (eventName === 'move' && cur.event === 'move') {
      t.movedDist += amount;
      if (t.movedDist < 72) return false;
    } else if (cur.event !== eventName) {
      if (eventName === 'key' && cur.id === 'explore') {
        // matches
      } else {
        return false;
      }
    }

    t.lastCompletedTitle = cur.title;
    t.bannerTimer = 2.4;
    t.step++;
    if (ED.audio) ED.audio.playSfx('pickup');
    if (t.step >= STEPS.length) {
      t.completed = true;
      t.active = false;
    }
    return true;
  }

  function skip(G) {
    if (!G || !G.tutorial) return;
    G.tutorial.active = false;
    G.tutorial.completed = true;
  }

  function tick(G, dt) {
    if (G && G.tutorial && G.tutorial.bannerTimer > 0) {
      G.tutorial.bannerTimer = Math.max(0, G.tutorial.bannerTimer - dt);
    }
  }

  const tutorial = { STEPS, createState, currentStep, notify, skip, tick };
  ED.tutorial = tutorial;
  if (typeof module !== 'undefined' && module.exports) module.exports = tutorial;
})(typeof globalThis !== 'undefined' ? globalThis : window);

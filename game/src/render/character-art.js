// Emberdeep — Dark-Fantasy Manhwa Cel-Shaded Character Renderer (6 Premade Presets, 4 Races, 8 Weapons),
// 6x3 Evolving Spirit Pets, 5 Mortal Companions (Bleed-Out & Keepsake), 13 Detailed Biome Monsters,
// All 7 Lingering Status VFX & Monumental 3-Phase THE WARDEN.
// Strictly zero ctx.shadowBlur and strictly zero floating world text nameplates.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const spr = ED.sprites;
  const chem = ED.chemistry;
  const prog = ED.progression;

  const { RACES, CLASSES } = cfg;
  const { drawGlow, roundRect, cel, dropShadow, directionalShadow, drawSpecularGlint, rimArc, runeCircle } = spr;

  // ---- Shared 7 Lingering Status Visual Overlays (Burn, Poison, Bleed, Chill, Frozen, Shock, Curse, Stun) ----
  function drawStatusVfx(ctx, actor, r, time) {
    if (!actor || !actor.statuses || !chem) return;
    const idSeed = actor.id || 17;

    if (chem.hasStatus(actor, 'curse')) {
      runeCircle(ctx, 0, r * 0.55, r + 9, '#a855f7', -time * 1.8, 0.58);
    }
    if (chem.hasStatus(actor, 'slow') && !chem.hasStatus(actor, 'frozen')) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = time * 1.4 + i * (Math.PI / 2);
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (chem.hasStatus(actor, 'frozen')) {
      // Faceted cyan ice crystal prison encasing the frozen actor (telegraphs 1.5x Shatter!)
      ctx.save();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -r - 9);
      ctx.lineTo(r + 6, -r * 0.35);
      ctx.lineTo(r + 4, r * 0.65);
      ctx.lineTo(0, r + 8);
      ctx.lineTo(-r - 4, r * 0.65);
      ctx.lineTo(-r - 6, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(0, -r - 6); ctx.lineTo(r * 0.35, -r * 0.2);
      ctx.stroke();
      ctx.restore();
    }
    if (chem.hasStatus(actor, 'burn')) {
      for (let i = 0; i < 3; i++) {
        const ph = (time * 5.2 + i * 2.1 + idSeed) % 1;
        const fx = Math.sin(time * 12 + i * 2.4 + idSeed) * (r * 0.55);
        const fy = r * 0.25 - ph * (r * 1.55);
        ctx.fillStyle = i === 0 ? '#fde047' : '#fb923c';
        ctx.globalAlpha = 0.9 * (1 - ph * 0.7);
        ctx.beginPath();
        ctx.moveTo(fx, fy - 5.5);
        ctx.quadraticCurveTo(fx + 4.5, fy, fx, fy + 4);
        ctx.quadraticCurveTo(fx - 4.5, fy, fx, fy - 5.5);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (chem.hasStatus(actor, 'poison')) {
      for (let i = 0; i < 3; i++) {
        const ph = (time * 2.2 + i * 0.33 + idSeed * 0.1) % 1;
        const px = Math.cos(time * 4 + i * 2.1 + idSeed) * (r * 0.62);
        const py = r * 0.3 - ph * (r * 1.4);
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.85 * (1 - ph * 0.6);
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (chem.hasStatus(actor, 'bleed')) {
      ctx.fillStyle = '#f43f5e';
      for (let i = 0; i < 3; i++) {
        const ph = (time * 3.1 + i * 0.35 + idSeed * 0.2) % 1;
        const bx = (i - 1) * (r * 0.48);
        const by = -r * 0.2 + ph * (r * 1.15);
        ctx.globalAlpha = 0.9 * (1 - ph * 0.5);
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.5);
        ctx.quadraticCurveTo(bx + 2.6, by + 1, bx, by + 3.2);
        ctx.quadraticCurveTo(bx - 2.6, by + 1, bx, by - 3.5);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (chem.hasStatus(actor, 'shock')) {
      // Jagged crackling electric arcs!
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 2; i++) {
        const a0 = time * 14 + i * Math.PI + idSeed;
        const x0 = Math.cos(a0) * (r + 2);
        const y0 = Math.sin(a0) * (r + 2);
        const x2 = Math.cos(a0 + 1.4) * (r + 3);
        const y2 = Math.sin(a0 + 1.4) * (r + 3);
        const mx = (x0 + x2) * 0.5 + Math.sin(time * 42 + i) * 5;
        const my = (y0 + y2) * 0.5 + Math.cos(time * 38 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(mx, my); ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    if (chem.hasStatus(actor, 'stunned')) {
      for (let i = 0; i < 3; i++) {
        const a = time * 6.5 + i * 2.09;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r * 0.72), -r - 7 + Math.sin(a) * 3.2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // ---- Shaped Directional Red Attack Telegraphs ----
  function drawTelegraph(ctx, m, time) {
    if (!m.windup || m.windup <= 0 || !m.windupMax) return;
    const progress = Math.min(1, Math.max(0, 1 - m.windup / m.windupMax));
    const pulse = 0.72 + Math.sin(time * 28) * 0.22;

    ctx.save();
    if (m.windupKind === 'charge') {
      ctx.translate(m.x, m.y);
      ctx.rotate(m.telegraphAngle);
      const len = m.kind === 'warden' ? 245 : 195;
      const w = m.radius * 1.18;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.07 + progress * 0.15})`;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.7);
      ctx.lineTo(len, -w * 0.95);
      ctx.lineTo(len + 18, 0);
      ctx.lineTo(len, w * 0.95);
      ctx.lineTo(0, w * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(248, 113, 113, ${0.14 + progress * 0.22})`;
      ctx.fillRect(0, -w * 0.55, len * progress, w * 1.1);
      ctx.strokeStyle = `rgba(254, 202, 202, ${0.55 + progress * 0.45})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (m.windupKind === 'slam') {
      const r = (m.telegraphTarget && m.telegraphTarget.r) || 92;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.06 + progress * 0.13})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(252, 165, 165, ${0.7 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, r * progress, 0, Math.PI * 2);
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (m.windupKind === 'blink_cleave' && m.telegraphTarget) {
      const tx = m.telegraphTarget.x, ty = m.telegraphTarget.y;
      ctx.beginPath();
      ctx.arc(tx, ty, 112, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(192, 132, 252, ${0.06 + progress * 0.13})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.75 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty, 112 * progress, 0, Math.PI * 2);
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (m.windupKind === 'melee') {
      const r = m.radius + 44;
      ctx.translate(m.x, m.y);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, m.telegraphAngle - 0.82, m.telegraphAngle + 0.82);
      ctx.closePath();
      ctx.fillStyle = `rgba(239, 68, 68, ${0.09 + progress * 0.17})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 202, 202, ${0.8 * pulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (m.windupKind === 'ranged' || m.windupKind === 'fan') {
      ctx.translate(m.x, m.y);
      ctx.rotate(m.telegraphAngle);
      const rays = m.windupKind === 'fan' ? (m.phase === 3 ? [-0.44, -0.22, 0, 0.22, 0.44] : [-0.22, 0, 0.22]) : [0];
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.45 + progress * 0.45})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      for (const a of rays) {
        ctx.beginPath();
        ctx.moveTo(m.radius, 0);
        ctx.lineTo(Math.cos(a) * 230, Math.sin(a) * 230);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    ctx.restore();
    ctx.save();
    const wy = m.y - m.radius - 22 - progress * 4;
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#18060a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m.x, wy - 9);
    ctx.lineTo(m.x + 8, wy + 5);
    ctx.lineTo(m.x - 8, wy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', m.x, wy);
    ctx.restore();
  }

  // ---- Distinct Handcrafted Weapon Renderer for ALL 8 Mechanisms ----
  function drawWeapon(ctx, weapon, swingOffset, heavyWindup = false, time = 0) {
    const type = weapon ? weapon.type : 'sword';
    const elem = weapon ? weapon.element : 'ember';
    const bladeCol = elem === 'frost' ? '#7dd3fc' : elem === 'storm' ? '#c4b5fd' : '#fde68a';
    const runeCol = elem === 'frost' ? '#38bdf8' : elem === 'storm' ? '#a855f7' : '#fb923c';
    const edgeCol = '#fffef5';

    ctx.save();
    ctx.rotate(swingOffset);

    if (heavyWindup) {
      drawGlow(ctx, type === 'hand' ? 16 : 28, 0, 26, '#ffd166', 0.48 + Math.sin(time * 30) * 0.16);
    }

    if (type === 'sword') {
      // Sculpted fuller blade + gilded crossguard + pommel gem
      ctx.beginPath();
      ctx.moveTo(11, -3); ctx.lineTo(36, -3.8); ctx.lineTo(46, 0); ctx.lineTo(36, 3.8); ctx.lineTo(11, 3);
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 1.9);
      ctx.fillStyle = edgeCol;
      ctx.fillRect(14, -2.1, 22, 1.3);
      ctx.fillStyle = runeCol;
      ctx.fillRect(15, -0.5, 16, 1.1);
      // Ornate guard & grip
      ctx.beginPath();
      ctx.moveTo(9, -8.5); ctx.lineTo(13, -6.5); ctx.lineTo(13, 6.5); ctx.lineTo(9, 8.5); ctx.lineTo(7, 0);
      ctx.closePath();
      cel(ctx, '#eab308', '#1a1004', 1.4);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(2, -2, 6, 4);
      ctx.fillStyle = runeCol;
      ctx.beginPath();
      ctx.arc(1.5, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (heavyWindup) drawSpecularGlint(ctx, 38, 0, 7.5, '#fffbeb', 0.95);
    } else if (type === 'spear') {
      ctx.fillStyle = '#7c4a21';
      ctx.strokeStyle = '#140b05';
      ctx.lineWidth = 1.4;
      ctx.fillRect(2, -2.2, 35, 4.4);
      ctx.strokeRect(2, -2.2, 35, 4.4);
      // Crimson silk tassel behind spearhead
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(35, 2); ctx.lineTo(29, 8); ctx.lineTo(34, 7); ctx.lineTo(37, 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(35, -5.8); ctx.lineTo(55, 0); ctx.lineTo(35, 5.8); ctx.lineTo(39, 0);
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 1.8);
      ctx.fillStyle = edgeCol;
      ctx.fillRect(39, -1, 10, 1.3);
      if (heavyWindup) drawSpecularGlint(ctx, 52, 0, 7.5, '#fffbeb', 0.95);
    } else if (type === 'axe') {
      ctx.fillStyle = '#6b3f1e';
      ctx.fillRect(4, -2.4, 30, 4.8);
      ctx.beginPath();
      ctx.moveTo(22, -2); ctx.quadraticCurveTo(38, -19, 43, -2);
      ctx.quadraticCurveTo(38, 17, 22, 2);
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 2);
      ctx.fillStyle = runeCol;
      ctx.beginPath();
      ctx.arc(31, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = edgeCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(33, 0, 8.2, -1.1, 1.1);
      ctx.stroke();
      if (heavyWindup) drawSpecularGlint(ctx, 39, -6, 8, '#fffbeb', 0.95);
    } else if (type === 'mace') {
      ctx.fillStyle = '#5c4028';
      ctx.fillRect(4, -2.4, 24, 4.8);
      // Flanged war-mace head
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rx = 31 + Math.cos(a) * 10.5;
        const ry = Math.sin(a) * 10.5;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
        const a2 = a + Math.PI / 6;
        ctx.lineTo(31 + Math.cos(a2) * 6.5, Math.sin(a2) * 6.5);
      }
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 1.9);
      ctx.fillStyle = runeCol;
      ctx.beginPath();
      ctx.arc(31, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (heavyWindup) drawSpecularGlint(ctx, 36, -4, 7.5, '#fffbeb', 0.95);
    } else if (type === 'dagger') {
      ctx.beginPath();
      ctx.moveTo(9, -2.4); ctx.lineTo(29, -0.5); ctx.lineTo(9, 2.8);
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 1.6);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(8, -5, 2.4, 10);
      // Offhand reverse-grip twin dagger
      ctx.beginPath();
      ctx.moveTo(5, 7); ctx.lineTo(23, 10.5); ctx.lineTo(5, 12);
      ctx.closePath();
      cel(ctx, bladeCol, '#0e0a1a', 1.4);
      if (heavyWindup) drawSpecularGlint(ctx, 27, 0, 6.5, '#fffbeb', 0.95);
    } else if (type === 'bow') {
      // Recurve warbow with horn tips & glowing nocked arrow
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(11, 0, 17, -1.18, 1.18);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(11, 0, 17, -1.18, -0.82);
      ctx.arc(11, 0, 17, 0.82, 1.18);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(17, -15); ctx.lineTo(heavyWindup ? 6 : 13, 0); ctx.lineTo(17, 15);
      ctx.stroke();
      ctx.strokeStyle = heavyWindup ? '#ffd166' : bladeCol;
      ctx.lineWidth = heavyWindup ? 2.5 : 1.7;
      ctx.beginPath();
      ctx.moveTo(heavyWindup ? 6 : 13, 0); ctx.lineTo(31, 0);
      ctx.stroke();
      if (heavyWindup) drawSpecularGlint(ctx, 32, 0, 7, '#fffbeb', 0.95);
    } else if (type === 'staff') {
      ctx.fillStyle = '#4c1d95';
      ctx.strokeStyle = '#0e061a';
      ctx.lineWidth = 1.4;
      ctx.fillRect(4, -2.2, 30, 4.4);
      ctx.strokeRect(4, -2.2, 30, 4.4);
      // Crescent cradle holding floating crystal focus
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(38, 0, 8, -1.2, 1.2, true);
      ctx.stroke();
      drawGlow(ctx, 39, 0, 13, bladeCol, 0.42);
      ctx.beginPath();
      ctx.arc(39, 0, 5.6, 0, Math.PI * 2);
      cel(ctx, bladeCol, '#140a24', 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(37.5, -1.8, 2, 0, Math.PI * 2);
      ctx.fill();
      if (heavyWindup) drawSpecularGlint(ctx, 39, 0, 8, '#e9d5ff', 0.95);
    } else if (type === 'hand') {
      const punch = swingOffset !== 0 ? 11 : 0;
      roundRect(ctx, 10 + punch, -12, 12, 9, 3);
      cel(ctx, bladeCol, '#0e0a1a', 1.8);
      roundRect(ctx, 8, 3, 12, 9, 3);
      cel(ctx, bladeCol, '#0e0a1a', 1.8);
      ctx.fillStyle = runeCol;
      ctx.fillRect(14 + punch, -10, 4, 5);
      ctx.fillRect(12, 5, 4, 5);
      ctx.fillStyle = edgeCol;
      ctx.fillRect(20 + punch, -10.5, 2, 6);
      ctx.fillRect(18, 4.5, 2, 6);
      if (heavyWindup) drawSpecularGlint(ctx, 21 + punch, -7.5, 7, '#fde68a', 0.95);
    }
    ctx.restore();
  }

  // ---- Core Layered Anime/Manhwa Hero Body (Shared by drawPlayer & 3x Character Select Preview) ----
  function drawHeroBody(ctx, p, time, opts = {}) {
    const race = RACES[p.raceId || 'human'] || RACES.human;
    const cls = CLASSES[p.classId || 'vanguard'] || CLASSES.vanguard;
    const app = p.appearance || {};
    const faceLeft = !!opts.faceLeft;
    const flash = !!opts.flash;
    const wounded = !!opts.wounded;
    const exhausted = !!opts.exhausted;
    const rankTier = opts.rankTier || 0;
    const moving = !!opts.moving;

    const armorVal = (p.armor && p.armor.armor) || 0;
    const cloakCol = flash ? '#fff' : (app.cloak || (armorVal >= 9 ? '#881337' : armorVal >= 4 ? '#1e3a8a' : '#2a224d'));
    const plateCol = flash ? '#fff' : (app.armorPlate || (armorVal >= 9 ? '#fde68a' : armorVal >= 4 ? '#cbd5e1' : '#64748b'));
    const trimCol = flash ? '#fff' : (app.trim || cls.color || '#ffd166');
    const hairCol = flash ? '#fff' : (app.hair || race.hair || '#1e1736');
    const hairStyle = app.hairStyle || 'swept';
    const helm = app.helm || 'circlet';
    const eyeCol = app.eye || race.eye || '#ffd166';

    // 1. Billowing layered cloak / anime scarf behind shoulders
    const sway = Math.sin(time * 8.5) * (3.2 + rankTier * 0.6);
    const scarfReach = 22 + rankTier * 2.2;
    ctx.beginPath();
    ctx.moveTo(faceLeft ? 7 : -7, -5);
    ctx.quadraticCurveTo(faceLeft ? scarfReach : -scarfReach, 2 + sway, faceLeft ? scarfReach + 2 : -(scarfReach + 2), 14 + sway * 0.7);
    ctx.lineTo(faceLeft ? 8 : -8, 16);
    ctx.closePath();
    cel(ctx, cloakCol, '#0b0714', 2);

    // Secondary bright scarf ribbon
    ctx.beginPath();
    ctx.moveTo(faceLeft ? 5 : -5, -4);
    ctx.quadraticCurveTo(faceLeft ? (scarfReach - 5) : -(scarfReach - 5), -1 + sway * 0.8, faceLeft ? (scarfReach - 2) : -(scarfReach - 2), 9 + sway * 0.5);
    ctx.lineTo(faceLeft ? 10 : -10, 10);
    ctx.closePath();
    cel(ctx, trimCol, '#0b0714', 1.6);

    // 2. Articulated Striding Greaves / Boots
    const stride = moving ? Math.sin(time * 13) * 3.8 : 0;
    roundRect(ctx, -7.5, 9 + stride * 0.5, 5.5, 7, 2);
    cel(ctx, '#1e1b2e', '#0b0714', 1.7);
    roundRect(ctx, 2, 9 - stride * 0.5, 5.5, 7, 2);
    cel(ctx, '#1e1b2e', '#0b0714', 1.7);
    ctx.fillStyle = trimCol;
    ctx.fillRect(-6.5, 11 + stride * 0.5, 3.5, 1.5);
    ctx.fillRect(3, 11 - stride * 0.5, 3.5, 1.5);

    // 3. Layered Tunic, Surcoat & Sculpted Breastplate
    ctx.beginPath();
    ctx.moveTo(-11.5, 12.5);
    ctx.lineTo(-9.5, -5);
    ctx.lineTo(9.5, -5);
    ctx.lineTo(11.5, 12.5);
    ctx.lineTo(4, 14);
    ctx.lineTo(0, 11.5);
    ctx.lineTo(-4, 14);
    ctx.closePath();
    cel(ctx, cloakCol, '#0b0714', 2.2);

    // Sculpted chestplate cuirass with specular bevel & central Lantern Emblem
    ctx.beginPath();
    ctx.moveTo(-7.5, -4); ctx.lineTo(7.5, -4); ctx.lineTo(6, 7); ctx.lineTo(0, 9.5); ctx.lineTo(-6, 7);
    ctx.closePath();
    cel(ctx, plateCol, '#0b0714', 1.7);
    if (!flash) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-5, -3, 4, 8);
      // Gilded belt & Lantern diamond clasp
      ctx.fillStyle = '#181024';
      ctx.fillRect(-8.5, 6.5, 17, 2.8);
      ctx.fillStyle = trimCol;
      ctx.beginPath();
      ctx.moveTo(0, -1.5); ctx.lineTo(3, 2); ctx.lineTo(0, 5.5); ctx.lineTo(-3, 2);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Layered Armored Shoulder Pauldrons
    const pauldronW = 4.5 + Math.min(3.4, rankTier * 0.7 + Math.floor((p.level || 1) / 3)) + (race.id === 'dwarf' ? 1.4 : 0);
    const pauldronFill = flash ? '#fff' : (rankTier >= 4 ? '#ffd166' : plateCol);
    ctx.beginPath();
    ctx.ellipse(-10, -3.5, pauldronW, 4.6, -0.32, 0, Math.PI * 2);
    ctx.ellipse(10, -3.5, pauldronW, 4.6, 0.32, 0, Math.PI * 2);
    cel(ctx, pauldronFill, '#0b0714', 1.8);
    if (!flash) {
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-10, -4.5, pauldronW * 0.72, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -4.5, pauldronW * 0.72, Math.PI * 1.15, Math.PI * 1.9);
      ctx.stroke();
    }

    if (wounded && !flash) {
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(1, 5); ctx.lineTo(-2, 9);
      ctx.stroke();
    }

    // 5. Race-Distinct Head, Pointed Ears, Horns, Beard & Custom Hair/Helm
    if (race.id === 'elf') {
      ctx.beginPath();
      ctx.moveTo(-8, -12.5); ctx.lineTo(-16, -17); ctx.lineTo(-8, -9);
      ctx.moveTo(8, -12.5); ctx.lineTo(16, -17); ctx.lineTo(8, -9);
      cel(ctx, flash ? '#fff' : race.skin, '#0b0714', 1.6);
    }

    // Back hair / braid silhouette for braided or wild styles
    if (hairStyle === 'braid') {
      ctx.beginPath();
      ctx.moveTo(faceLeft ? 7 : -7, -11);
      ctx.quadraticCurveTo(faceLeft ? 13 : -13, -3, faceLeft ? 11 : -11, 5);
      ctx.lineTo(faceLeft ? 7 : -7, 3);
      ctx.closePath();
      cel(ctx, hairCol, '#0b0714', 1.6);
    }

    // Head circle
    ctx.beginPath();
    ctx.arc(0, -12, 9.6, 0, Math.PI * 2);
    cel(ctx, flash ? '#fff' : race.skin, '#0b0714', 2.1);

    // Hair / Hood styling
    if (helm === 'hood' || helm === 'cowl' || hairStyle === 'hood') {
      ctx.beginPath();
      ctx.arc(0, -13, 11, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(10, -7);
      ctx.lineTo(6, -11);
      ctx.lineTo(-6, -11);
      ctx.lineTo(-10, -7);
      ctx.closePath();
      cel(ctx, cloakCol, '#0b0714', 2);
      rimArc(ctx, 0, -13, 9.4, Math.PI * 1.12, Math.PI * 1.88, trimCol, 1.5);
      if (helm === 'cowl' && !flash) {
        // Midnight assassin lower face mask
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, -10.5, 8.6, 0.12, Math.PI - 0.12);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Sculpted anime bangs
      ctx.beginPath();
      ctx.arc(0, -14, 10.4, Math.PI * 0.9, Math.PI * 2.1);
      if (hairStyle === 'spiked' || hairStyle === 'wild') {
        ctx.lineTo(11, -18); ctx.lineTo(6, -11); ctx.lineTo(2, -16);
        ctx.lineTo(-2, -10); ctx.lineTo(-6, -15); ctx.lineTo(-11, -18);
      } else {
        ctx.lineTo(8.5, -10); ctx.lineTo(3.5, -13.5); ctx.lineTo(-1.5, -9.5); ctx.lineTo(-8.5, -11.5);
      }
      ctx.closePath();
      cel(ctx, hairCol, '#0b0714', 2);
      rimArc(ctx, 0, -14, 8.6, Math.PI * 1.15, Math.PI * 1.78, 'rgba(255,245,215,0.45)', 1.5);
    }

    // Helm ornaments (Circlet / Crown / Browband)
    if (!flash && (helm === 'circlet' || helm === 'crown')) {
      ctx.fillStyle = trimCol;
      ctx.strokeStyle = '#181004';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7.5, -18); ctx.lineTo(-4, -22.5); ctx.lineTo(0, -19.5);
      ctx.lineTo(4, -22.5); ctx.lineTo(7.5, -18); ctx.lineTo(0, -16.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ashenborn curved obsidian horns
    if (race.id === 'ashenborn') {
      ctx.beginPath();
      ctx.moveTo(-7, -19); ctx.quadraticCurveTo(-16, -27, -10.5, -31); ctx.quadraticCurveTo(-8, -23, -4, -20);
      ctx.closePath();
      cel(ctx, '#27272a', '#09090b', 1.6);
      ctx.beginPath();
      ctx.moveTo(7, -19); ctx.quadraticCurveTo(16, -27, 10.5, -31); ctx.quadraticCurveTo(8, -23, 4, -20);
      ctx.closePath();
      cel(ctx, '#27272a', '#09090b', 1.6);
    }

    // Dwarf braided beard & forge browband
    if (race.id === 'dwarf') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-8.5, -17.5, 17, 2.5);
      ctx.beginPath();
      ctx.moveTo(-7.5, -8); ctx.lineTo(7.5, -8); ctx.lineTo(5.5, 2.5); ctx.lineTo(0, 5.5); ctx.lineTo(-5.5, 2.5);
      ctx.closePath();
      cel(ctx, hairCol, '#0b0714', 1.8);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-2.5, -0.5, 5, 2.2);
    }

    // Expressive glowing anime eyes with white specular glint
    const ex = faceLeft ? -2.8 : 2.8;
    ctx.fillStyle = '#0b0714';
    ctx.fillRect(ex - 4.2, -12.5, 3.3, 3.6);
    ctx.fillRect(ex + 1, -12.5, 3.3, 3.6);
    ctx.fillStyle = eyeCol;
    ctx.fillRect(ex - 3.5, -11.8, 2.1, 2.2);
    ctx.fillRect(ex + 1.6, -11.8, 2.1, 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex - 3.4, -12, 1.1, 1.1);
    ctx.fillRect(ex + 1.7, -12, 1.1, 1.1);

    if (exhausted) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(faceLeft ? 9 : -9, -16);
      ctx.quadraticCurveTo(faceLeft ? 12 : -12, -11, faceLeft ? 9 : -9, -9);
      ctx.quadraticCurveTo(faceLeft ? 6 : -6, -11, faceLeft ? 9 : -9, -16);
      ctx.fill();
    }
  }

  // ---- Pixel-Measured Per-Hero Skeleton Anchors (measured directly from normalized 160x160 full-body sprites) ----
  const HERO_RIG_ANCHORS = {
    vanguard: { headTop: 13, headX: -0.2, feet: 155, hipY: 96,  handR: [11.4, -12.8], handL: [-11.8, -12.8], hipX: 5.5, crownY: 0.4, headScale: 0.68, glove: '#475569', gloveHi: '#94a3b8' },
    rogue:    { headTop: 14, headX: -0.2, feet: 155, hipY: 99,  handR: [10.8, -12.8], handL: [-11.2, -12.8], hipX: 5.5, crownY: 0.2, headScale: 0.68, glove: '#2d243b', gloveHi: '#6d5a8a' },
    arcanist: { headTop: 14, headX: -0.2, feet: 155, hipY: 105, handR: [9.6,  -13.3], handL: [-10.0, -13.3], hipX: 5.2, crownY: 0.0, headScale: 0.64, glove: '#d6b89c', gloveHi: '#f1d6bc' },
    ranger:   { headTop: 13, headX: 0.2,  feet: 155, hipY: 101, handR: [10.8, -13.4], handL: [-10.8, -13.4], hipX: 5.5, crownY: 0.4, headScale: 0.68, glove: '#5c3d2e', gloveHi: '#8b5e3c' },
    monk:     { headTop: 5,  headX: -0.9, feet: 159, hipY: 97,  handR: [20.4, -32.6], handL: [-11.0, -32.6], hipX: 7.0, crownY: 0.6, headScale: 0.86, glove: '#b47b2b', gloveHi: '#eab308' },
    paladin:  { headTop: 4,  headX: -1.7, feet: 159, hipY: 100, handR: [12.4, -16.4], handL: [-15.8, -16.4], hipX: 5.5, crownY: 0.2, headScale: 0.78, glove: '#7f1d1d', gloveHi: '#d4a348' },
  };

  // Subtle hand-matched knuckle/gauntlet finger-clasp drawn OVER the weapon grip so hilts visibly pass THROUGH the hand!
  function drawGripClasp(ctx, anchor) {
    const col = (anchor && anchor.glove) || '#475569';
    const hi = (anchor && anchor.gloveHi) || '#94a3b8';
    ctx.save();
    roundRect(ctx, -1.7, -1.4, 3.4, 2.8, 1.0);
    cel(ctx, col, '#0b0714', 0.75);
    ctx.fillStyle = hi;
    ctx.fillRect(-0.9, -0.8, 1.8, 0.75);
    ctx.restore();
  }

  // ---- Smooth Continuous Attack Motion Curve (zero teleporting between attack phases!) ----
  function computeAttackKinematics(atk) {
    if (!atk || !atk.phase || atk.phase === 'none') {
      return { phase: 'none', swingOff: 0, lunge: 0, thrust: 0, activeAlpha: 0, dir: 1, heavy: false };
    }
    const dir = atk.dir || 1;
    const heavy = !!(atk.heavy || atk.mode === 'heavy');
    const spec = atk.spec || {};
    const amp = heavy ? 1.58 : 1.24;
    const timer = Math.max(0, atk.timer || 0);

    if (atk.phase === 'startup') {
      const dur = Math.max(0.05, spec.startup || (heavy ? 0.24 : 0.08));
      const p = Math.min(1, Math.max(0, 1 - timer / dur));
      const ease = p * p;
      return { phase: 'startup', swingOff: -amp * ease * dir, lunge: -4.5 * ease, thrust: -7 * ease, activeAlpha: 0, dir, heavy };
    }
    if (atk.phase === 'active') {
      const dur = Math.max(0.05, spec.active || (heavy ? 0.14 : 0.10));
      const p = Math.min(1, Math.max(0, 1 - timer / dur));
      // Snappy ease-out whip across the full strike arc (-amp -> +amp)
      const whip = 1 - Math.pow(1 - p, 3);
      const swingOff = (-amp + whip * (amp * 2.15)) * dir;
      return { phase: 'active', swingOff, lunge: (heavy ? 10.5 : 6.5) * Math.sin(p * Math.PI * 0.8 + 0.2), thrust: 18 * whip, activeAlpha: Math.sin(p * Math.PI), dir, heavy };
    }
    // recovery: smooth return from follow-through back to ready stance
    const dur = Math.max(0.06, spec.recovery || (heavy ? 0.26 : 0.13));
    const p = Math.min(1, Math.max(0, 1 - timer / dur));
    const settle = 1 - p * (2 - p);
    return { phase: 'recovery', swingOff: (amp * 1.15) * settle * dir, lunge: 3 * settle, thrust: 6 * settle, activeAlpha: 0, dir, heavy };
  }

  // ---- Clean Hand-Aligned Illustrated Weapon Renderer (All 8 Weapon Types, ZERO Crude Vector Circles!) ----
  function drawIllustratedWeapon(ctx, weapon, opts = {}) {
    const type = (weapon && weapon.type) || 'sword';
    const elem = (weapon && weapon.element) || 'ember';
    const wpnImg = ED.assets && ED.assets.getWeaponSprite ? ED.assets.getWeaponSprite(type) : null;
    const kin = opts.kin || { phase: 'none', swingOff: 0, thrust: 0, activeAlpha: 0, dir: 1, heavy: false };
    const heavyWindup = !!opts.heavyWindup;
    const time = opts.time || 0;
    const aim = opts.aim || 0;
    const isPreview = !!opts.isPreview;
    const faceLeft = !!opts.faceLeft;
    const anchor = opts.anchor || HERO_RIG_ANCHORS.vanguard;
    const moving = !!opts.moving;
    const walkPhase = opts.walkPhase || 0;

    if (!wpnImg) {
      drawWeapon(ctx, weapon, kin.swingOff, heavyWindup, time);
      return;
    }

    const elemCol = elem === 'frost' ? '#38bdf8' : elem === 'storm' ? '#c084fc' : '#fb923c';
    const nw = wpnImg.naturalWidth || 128;
    const nh = wpnImg.naturalHeight || 64;
    const aspect = nh / Math.max(1, nw);

    // Calibrated world sizes & exact pixel-measured grip pivot ratios (x=0 left pommel, x=1 right blade tip)
    const specMap = {
      sword:  { w: 41, gripX: 0.21, tipX: 0.88 },
      spear:  { w: 50, gripX: 0.36, tipX: 0.92 },
      axe:    { w: 40, gripX: 0.28, tipX: 0.80 },
      mace:   { w: 37, gripX: 0.26, tipX: 0.84 },
      dagger: { w: 23, gripX: 0.22, tipX: 0.88 },
      bow:    { w: 23, gripX: 0.72, tipX: 0.94 },
      staff:  { w: 48, gripX: 0.42, tipX: 0.90 },
      hand:   { w: 12.5, gripX: 0.34, tipX: 0.85 },
    };
    const sp = specMap[type] || specMap.sword;
    const dw = sp.w;
    const dh = Math.max(10, dw * aspect);

    // Parent hero rig already drives breathing squash & stride bob — keep zero independent vertical drift so weapons stay glued to hands!
    const idleBob = 0;
    const runSwing = moving ? Math.sin(walkPhase) * 2.1 : 0;
    const isAttacking = kin.phase !== 'none';

    // 1. TWIN CESTUS GAUNTLETS — mounted cleanly directly over hero's ACTUAL left & right fists!
    if (type === 'hand') {
      const fSign = faceLeft ? -1 : 1;
      const rX = anchor.handR[0] * fSign;
      const rY = anchor.handR[1] + idleBob;
      const lX = anchor.handL[0] * fSign;
      const lY = anchor.handL[1] - idleBob * 0.6;

      if (isAttacking && !isPreview) {
        const aimLeft = Math.cos(aim) < -0.05;
        ctx.save();
        ctx.translate(0, -19);
        ctx.rotate(aim);
        if (aimLeft) ctx.scale(1, -1);
        const mainPush = kin.dir >= 0 ? kin.thrust : -2;
        const offPush = kin.dir < 0 ? kin.thrust : -2;
        // Offhand fist
        ctx.save();
        ctx.translate(10 + offPush, -7.5);
        ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
        ctx.restore();
        // Striking fist + ki burst
        ctx.save();
        ctx.translate(12 + mainPush, 6.5);
        if (kin.activeAlpha > 0.05 || heavyWindup) {
          drawGlow(ctx, dw * 0.55, 0, 17, heavyWindup ? '#ffd166' : elemCol, 0.52);
        }
        ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
        if (heavyWindup) drawSpecularGlint(ctx, dw * 0.65, 0, 6.5, '#fffbeb', 0.95);
        ctx.restore();
        ctx.restore();
        return;
      }

      // Idle / Ready stance: fit snugly over left & right illustrated fists with subtle ki sheen!
      const idw = dw * 0.86;
      const idh = dh * 0.86;
      const drawFist = (fx, fy, flipX, rot) => {
        ctx.save();
        ctx.translate(fx, fy);
        drawGlow(ctx, 0, 0, 8.5, elemCol, 0.24 + Math.sin(time * 4.2) * 0.06);
        if (flipX) ctx.scale(-1, 1);
        ctx.rotate(rot);
        ctx.drawImage(wpnImg, -idw * 0.48, -idh / 2, idw, idh);
        ctx.restore();
      };
      drawFist(lX - runSwing * 0.45, lY, !faceLeft, -0.14 + Math.sin(time * 3.5) * 0.04);
      drawFist(rX + runSwing * 0.45, rY, faceLeft, -0.22 - Math.sin(time * 3.5) * 0.04);
      return;
    }

    // 2. TWIN ASSASSIN DAGGERS — gripped solidly inside BOTH left & right hands!
    if (type === 'dagger') {
      if (isAttacking && !isPreview) {
        const aimLeft = Math.cos(aim) < -0.05;
        ctx.save();
        ctx.translate(0, -16);
        ctx.rotate(aim);
        if (aimLeft) ctx.scale(1, -1);
        // Offhand counter-slash dagger
        ctx.save();
        ctx.translate(10 + kin.thrust * 0.35, -8.5);
        ctx.rotate(-kin.swingOff * 0.65);
        ctx.scale(0.88, -0.88);
        ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
        drawGripClasp(ctx, anchor);
        ctx.restore();
        // Main striking dagger
        ctx.save();
        ctx.translate(12 + kin.thrust * 0.55, 5.5);
        ctx.rotate(kin.swingOff);
        if (kin.activeAlpha > 0.05 || heavyWindup) {
          drawGlow(ctx, dw * 0.62, 0, 16, heavyWindup ? '#ffd166' : elemCol, 0.48);
        }
        ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
        drawGripClasp(ctx, anchor);
        ctx.restore();
        ctx.restore();
        return;
      }

      const fSign = faceLeft ? -1 : 1;
      // Left hand reverse-angled dagger gripped inside left palm
      ctx.save();
      ctx.translate(anchor.handL[0] * fSign - runSwing * 0.35, anchor.handL[1] + idleBob * 0.6);
      ctx.scale(-fSign, 1);
      ctx.rotate(0.42 + Math.sin(time * 3.2) * 0.05);
      ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
      drawGripClasp(ctx, anchor);
      ctx.restore();
      // Right hand forward-angled dagger gripped inside right palm
      ctx.save();
      ctx.translate(anchor.handR[0] * fSign + runSwing * 0.35, anchor.handR[1] + idleBob);
      ctx.scale(fSign, 1);
      ctx.rotate(-0.32 - Math.sin(time * 3.2) * 0.05);
      ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
      drawGripClasp(ctx, anchor);
      ctx.restore();
      return;
    }

    // 3. RECURVE WARBOW — wooden bow riser gripped directly inside the front hand!
    if (type === 'bow') {
      const aimAngle = isPreview ? -0.06 : aim;
      const aimLeft = Math.cos(aimAngle) < -0.05;
      const recoil = kin.phase === 'startup' ? -3.2 : kin.phase === 'active' ? -6.0 : kin.phase === 'recovery' ? -1.8 : 0;
      ctx.save();
      if (isPreview) {
        // Hold bow slightly forward & raised at front hand so fingers wrap around the curved wooden riser!
        ctx.translate(anchor.handR[0] + 2.4, anchor.handR[1] - 3.2 + idleBob);
      } else {
        ctx.translate(Math.cos(aimAngle) * 12.5, -16.5 + Math.sin(aimAngle) * 7 + idleBob * 0.45);
      }
      ctx.rotate(aimAngle);
      if (aimLeft) ctx.scale(1, -1);
      ctx.translate(recoil, 0);
      if (heavyWindup || kin.phase === 'startup') {
        drawGlow(ctx, 5, 0, 14, elemCol, 0.52);
      }
      ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
      // Matching leather/gauntlet fingers wrapped around bow riser!
      drawGripClasp(ctx, anchor);
      if (heavyWindup) drawSpecularGlint(ctx, dw * 0.25, 0, 6.5, '#fffbeb', 0.95);
      ctx.restore();
      return;
    }

    // 4. ALL MELEE & ARCANE WEAPONS (Sword, Spear, Axe, Mace, Staff)
    if (isAttacking && !isPreview) {
      // Dynamic combat swing / spear thrust pivoting smoothly around front hand & mouse aim!
      const aimLeft = Math.cos(aim) < -0.05;
      let extraPush = 0;
      let rot = kin.swingOff;
      if (type === 'spear') {
        extraPush = kin.thrust;
        rot = kin.swingOff * 0.16;
      } else if (type === 'staff') {
        extraPush = kin.phase === 'active' ? 7 : -2;
        rot = kin.swingOff * 0.48;
      } else {
        extraPush = kin.phase === 'active' ? 5.5 : -2;
      }

      ctx.save();
      ctx.translate(0, -16);
      ctx.rotate(aim);
      if (aimLeft) ctx.scale(1, -1);
      ctx.translate(11.5 + extraPush, 2);
      ctx.rotate(rot);

      const tipLocalX = dw * (sp.tipX - sp.gripX);
      if (heavyWindup) {
        drawGlow(ctx, tipLocalX, 0, 24, '#ffd166', 0.55 + Math.sin(time * 28) * 0.15);
      } else if (kin.activeAlpha > 0.05) {
        drawGlow(ctx, tipLocalX, 0, 20, elemCol, 0.45 * kin.activeAlpha);
      }
      ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
      drawGripClasp(ctx, anchor);
      if (heavyWindup) drawSpecularGlint(ctx, tipLocalX, 0, 7.5, '#fffbeb', 0.95);
      ctx.restore();
      return;
    }

    // Natural Heroic Carry Pose (Wizard Pedestal & Live World Idle/Walk):
    // Weapon hilt sits DEAD-CENTER inside the hero's front illustrated hand with matching fingers clasped over the grip!
    const fSign = faceLeft ? -1 : 1;
    const carryX = anchor.handR[0] * fSign + runSwing * 0.4;
    const carryY = anchor.handR[1] + idleBob;
    const baseTilt = type === 'staff' ? -0.84 : type === 'spear' ? -0.88 : type === 'axe' ? -0.44 : -0.48;
    const walkTilt = moving ? Math.sin(walkPhase) * 0.13 : Math.sin(time * 2.6) * 0.035;

    ctx.save();
    ctx.translate(carryX, carryY);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.rotate(baseTilt + walkTilt);
    const tipLocalX = dw * (sp.tipX - sp.gripX);
    if (type === 'staff' || type === 'mace') {
      drawGlow(ctx, tipLocalX, 0, 14, elemCol, 0.34 + Math.sin(time * 4.5) * 0.08);
    }
    ctx.drawImage(wpnImg, -dw * sp.gripX, -dh / 2, dw, dh);
    drawGripClasp(ctx, anchor);
    ctx.restore();
  }

  // ---- Pixel-Calibrated Modular 2D Articulated Hero Rig (Shared by Live World & Wizard Preview) ----
  // 100% Hand-Inked Parts Only: Articulated Illustrated Legs + Illustrated Torso + Hand-Inked Race Crown + Hand-Aligned Weapon!
  function drawModularHeroRig(ctx, p, time, opts = {}) {
    const parts = ED.assets && ED.assets.getHeroRigParts ? ED.assets.getHeroRigParts(p.classId, p.presetId) : null;
    if (!parts || !parts.full) return false;

    const race = RACES[p.raceId || 'human'] || RACES.human;
    const anchor = HERO_RIG_ANCHORS[parts.key] || HERO_RIG_ANCHORS.vanguard;
    const faceLeft = !!opts.faceLeft;
    const moving = !!opts.moving;
    const flash = !!opts.flash;
    const isPreview = !!opts.isPreview;
    const aim = opts.aim !== undefined ? opts.aim : (p.aim || 0);
    const kin = opts.kin || { phase: 'none', swingOff: 0, lunge: 0, thrust: 0, activeAlpha: 0, dir: 1, heavy: false };
    const heavyWindup = !!opts.heavyWindup;
    const vx = opts.vx || 0;
    const vy = opts.vy || 0;

    const hSize = 70;
    const scalePx = hSize / 160;
    // Align hero's boots accurately onto y = +16 (world ground shadow & Wizard pedestal!)
    const feetWorldY = 16;
    const bodyTopY = feetWorldY - anchor.feet * scalePx;
    const hipWorldY = bodyTopY + anchor.hipY * scalePx;
    const crownWorldY = bodyTopY + anchor.headTop * scalePx;

    const speed = Math.hypot(vx, vy);
    const moveBlend = moving ? Math.min(1, Math.max(0.65, speed / 210)) : 0;
    const walkPhase = time * 15.0;
    const legSwing = Math.sin(walkPhase) * 0.44 * moveBlend;
    const liftL = Math.max(0, -Math.cos(walkPhase)) * 3.8 * moveBlend;
    const liftR = Math.max(0, Math.cos(walkPhase)) * 3.8 * moveBlend;
    const runHop = moving ? -Math.abs(Math.sin(walkPhase)) * 2.8 * moveBlend : 0;
    const breatheY = moving ? 0 : Math.sin(time * 2.8) * 0.016;

    // Directional run lean + attack windup/lunge squash-stretch
    let bodyLean = moving ? Math.max(-0.12, Math.min(0.12, (vx / 260) * 0.11)) : 0;
    if (moving && Math.abs(vx) < 20) bodyLean = Math.sin(walkPhase) * 0.04;
    let sqX = 1, sqY = 1 + breatheY;
    if (kin.phase === 'startup') { sqX = 1.06; sqY = 0.94; }
    else if (kin.phase === 'active') { sqX = 0.95; sqY = 1.06; }

    const lx = Math.cos(aim) * kin.lunge;
    const ly = Math.sin(aim) * kin.lunge * 0.65;
    const raceImg = ED.assets && ED.assets.getRaceSprite ? ED.assets.getRaceSprite(race.id) : null;

    ctx.save();
    ctx.translate(lx, ly);

    // 1. Human Golden Lantern Halo sits cleanly BEHIND the head (refined proportion so it frames rather than swallows shoulders!)
    if (race.id === 'human' && raceImg && !flash) {
      const rw = 21.5;
      const rh = rw * ((raceImg.naturalHeight || 1) / Math.max(1, raceImg.naturalWidth || 1));
      const hx = (anchor.headX || 0) * (faceLeft ? -1 : 1);
      ctx.save();
      ctx.globalAlpha = (ctx.globalAlpha || 1) * 0.72;
      ctx.translate(hx, crownWorldY + 6.5 + runHop);
      ctx.drawImage(raceImg, -rw / 2, -rh * 0.56, rw, rh);
      ctx.restore();
    }

    // 2. Hero Body Rendering — Pixel-Perfect Unified Sprite at Rest, Real Hand-Inked Articulated Legs When Running!
    ctx.save();
    // Anchor squash/breathe at feet so boots NEVER float off the ground or pedestal!
    ctx.translate(0, feetWorldY);
    ctx.scale(sqX, sqY);
    ctx.translate(0, -feetWorldY);

    if (moving && parts.legL && parts.legR && parts.torso) {
      const fSign = faceLeft ? -1 : 1;
      const drawLeg = (legImg, hipX, swing, lift) => {
        ctx.save();
        ctx.translate(hipX * fSign, hipWorldY - lift);
        ctx.rotate(swing * fSign);
        if (faceLeft) ctx.scale(-1, 1);
        ctx.drawImage(legImg, -hSize / 2 - hipX, bodyTopY - hipWorldY, hSize, hSize);
        if (flash && ED.assets.drawFlashedSprite) {
          ED.assets.drawFlashedSprite(ctx, legImg, -hSize / 2 - hipX, bodyTopY - hipWorldY, hSize, hSize, '#ffffff', 0.80);
        }
        ctx.restore();
      };
      // Real hand-inked scissor-striding left & right legs!
      drawLeg(parts.legL, -anchor.hipX, legSwing, liftL);
      drawLeg(parts.legR,  anchor.hipX, -legSwing, liftR);

      // Upper body riding cleanly over hip joints with stride bounce & run lean
      ctx.save();
      ctx.translate(0, hipWorldY + runHop);
      ctx.rotate(bodyLean);
      if (faceLeft) ctx.scale(-1, 1);
      ctx.drawImage(parts.torso, -hSize / 2, bodyTopY - hipWorldY, hSize, hSize);
      if (flash && ED.assets.drawFlashedSprite) {
        ED.assets.drawFlashedSprite(ctx, parts.torso, -hSize / 2, bodyTopY - hipWorldY, hSize, hSize, '#ffffff', 0.80);
      }
      ctx.restore();
    } else {
      ctx.save();
      if (faceLeft) ctx.scale(-1, 1);
      ctx.drawImage(parts.full, -hSize / 2, bodyTopY, hSize, hSize);
      if (flash && ED.assets.drawFlashedSprite) {
        ED.assets.drawFlashedSprite(ctx, parts.full, -hSize / 2, bodyTopY, hSize, hSize, '#ffffff', 0.80);
      }
      ctx.restore();
    }

    // 3. Hand-Inked Ancestral Race Crown / Horns (per-hero head-scaled & seated snugly atop the hairline/brow — ZERO floating gap & ZERO eye overlap!)
    if (raceImg && race.id !== 'human' && !flash) {
      const hs = anchor.headScale || 0.68;
      const rw = (race.id === 'ashenborn' ? 28.5 : race.id === 'elf' ? 21.5 : 18.2) * hs;
      const rh = rw * ((raceImg.naturalHeight || 1) / Math.max(1, raceImg.naturalWidth || 1));
      const yBias = race.id === 'ashenborn' ? 1.5 : race.id === 'elf' ? 1.8 : 2.5;
      const anchorPivot = race.id === 'dwarf' ? 0.84 : race.id === 'ashenborn' ? 0.78 : 0.72;
      const hx = (anchor.headX || 0) * (faceLeft ? -1 : 1);
      ctx.save();
      ctx.translate(hx, crownWorldY + anchor.crownY + yBias + runHop);
      ctx.rotate(bodyLean * 0.7);
      if (faceLeft) ctx.scale(-1, 1);
      ctx.drawImage(raceImg, -rw / 2, -rh * anchorPivot, rw, rh);
      ctx.restore();
    }
    // 4. ALWAYS-VISIBLE Hand-Aligned Swappable Illustrated Weapon (drawn INSIDE the exact hero breathing/squash/stride transform for 100% hand lockstep!)
    ctx.save();
    if (moving && kin.phase === 'none') {
      ctx.translate(0, runHop);
      ctx.rotate(bodyLean * 0.65);
    }
    drawIllustratedWeapon(ctx, p.weapon, {
      kin,
      heavyWindup,
      time,
      aim,
      isPreview,
      faceLeft,
      anchor,
      moving,
      walkPhase,
    });
    ctx.restore();

    ctx.restore(); // end feet-anchored (sqX, sqY) body transform

    ctx.restore(); // end lunge transform
    return true;
  }

  // ---- Live Hero Renderer in World ----
  function drawPlayer(ctx, p, time) {
    const race = RACES[p.raceId || 'human'] || RACES.human;
    const cls = CLASSES[p.classId || 'vanguard'] || CLASSES.vanguard;
    const hpRatio = p.hp / Math.max(1, p.maxHp);
    const stamRatio = p.stamina / Math.max(1, p.maxStamina);
    const resMax = (cls.resource && cls.resource.max) || 100;
    const resRatio = (p.resource || 0) / Math.max(1, resMax);
    const wounded = hpRatio < 0.42;
    const exhausted = stamRatio < 0.25;
    const moving = Math.hypot(p.vx || 0, p.vy || 0) > 18 || p.isMoving;
    const faceLeft = Math.cos(p.aim || 0) < -0.1;

    const powerCount = Object.values(p.powers || {}).reduce((a, b) => a + b, 0);
    const rankInfo = prog.awakeningRank ? prog.awakeningRank(p) : { rank: 'E', color: '#ffd166' };
    const rankTier = Math.max(0, ['E', 'D', 'C', 'B', 'A', 'S'].indexOf(rankInfo.rank));
    const dom = prog.dominantStat(p.stats || {});
    const auraCol = rankTier >= 3 ? rankInfo.color
      : (dom === 'STR' ? '#ff9a4d' : dom === 'AGI' ? '#5eead4' : dom === 'INT' ? '#c084fc' : dom === 'VIT' ? '#4ade80' : '#ffd166');
    if (powerCount > 0 || rankTier >= 1) {
      runeCircle(ctx, p.x, p.y + 15, 20 + Math.min(10, rankTier * 2 + powerCount), auraCol, time, 0.30 + rankTier * 0.05);
    }

    if (resRatio >= 0.85 && cls.resource) {
      drawGlow(ctx, p.x, p.y, 26, cls.resource.color, 0.22 + Math.sin(time * 7) * 0.06);
    }

    const heavyWindup = !!(p.attack && (p.attack.heavy || p.attack.mode === 'heavy') && p.attack.phase === 'startup');
    if (heavyWindup) {
      runeCircle(ctx, p.x, p.y + 15, 27, '#ffd166', time * 3.5, 0.72);
    }

    // Crisp Hero Focal Ground Rim & Soft Contact Shadow (instant thumbnail-scale hero readability!)
    drawGlow(ctx, p.x, p.y + 8, 32, '#ffd166', 0.24);
    dropShadow(ctx, p.x, p.y + 16, race.id === 'dwarf' ? 17 : 15, 6.5, 0.62);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 138, 0.62)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, race.id === 'dwarf' ? 18 : 16, 7.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y + (p.sneaking ? 4 : 0));
    ctx.scale(1.15, 1.15); // readability: hero sprite +15% (visual only)
    if (race.id === 'dwarf') ctx.scale(1.09, 0.91);
    else if (race.id === 'elf') ctx.scale(0.95, 1.05);

    if (p.sneaking) ctx.globalAlpha = 0.72;
    if (p.dodgeTimer > 0) ctx.rotate((1 - p.dodgeTimer / 0.30) * Math.PI * 2 * (faceLeft ? -1 : 1));
    if (wounded) ctx.rotate(Math.sin(time * 7) * 0.04);

    const kin = computeAttackKinematics(p.attack);

    const renderedModular = drawModularHeroRig(ctx, p, time, {
      faceLeft,
      moving,
      flash: p.hitFlash > 0 && !(ED.config && ED.config.settings && ED.config.settings.hitFlash === false),
      aim: p.aim || 0,
      kin,
      heavyWindup,
      vx: p.vx || 0,
      vy: p.vy || 0,
    });

    if (!renderedModular) {
      const walkBob = moving ? Math.sin(time * (wounded ? 8 : 13)) * 2.2 : Math.sin(time * 3) * 0.9;
      ctx.translate(0, walkBob);
      drawHeroBody(ctx, p, time, { faceLeft, flash: p.hitFlash > 0 && !(ED.config && ED.config.settings && ED.config.settings.hitFlash === false), wounded, exhausted, rankTier, moving });
      ctx.save();
      ctx.rotate(p.aim || 0);
      drawWeapon(ctx, p.weapon, kin.swingOff, heavyWindup, time);
      ctx.restore();
    }

    drawStatusVfx(ctx, p, 15, time);
    ctx.restore();

    // Rebalanced Orbiting Lantern Wards (1/2/3 glowing motes matching combat.js & main.js!)
    const wardRank = prog.powerRank(p, 'twin_lantern');
    if (wardRank > 0) {
      const motes = Math.min(3, wardRank);
      for (let i = 0; i < motes; i++) {
        const a = time * 3.1 + (i / motes) * Math.PI * 2;
        const mx = p.x + Math.cos(a) * 32;
        const my = p.y + Math.sin(a) * 22;
        drawGlow(ctx, mx, my, 13, '#ffd166', 0.45);
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath();
        ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---- Large Live Animated Hero Pedestal Preview for the Character Selection Screen (Single Clean Pedestal!) ----
  function drawHeroPreview(ctx, x, y, scale, previewPlayer, time) {
    if (!previewPlayer) return;
    const race = RACES[previewPlayer.raceId || 'human'] || RACES.human;
    const cls = CLASSES[previewPlayer.classId || 'vanguard'] || CLASSES.vanguard;
    const trimCol = (previewPlayer.appearance && previewPlayer.appearance.trim) || cls.color || '#ffd166';
    const pedY = y + 48 * (scale / 3.2);
    const pedRx = 62 * (scale / 3.2);
    const pedRy = 18 * (scale / 3.2);

    ctx.save();
    // Single centered illuminated obsidian pedestal & rotating awakening sigil directly under boots!
    drawGlow(ctx, x, y - 4, 108 * (scale / 3.2), cls.color || trimCol, 0.25);
    runeCircle(ctx, x, pedY, pedRx * 1.12, race.color || trimCol, time * 0.65, 0.48);
    ctx.fillStyle = '#18122b';
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(x, pedY, pedRx, pedRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const hasParts = !!(ED.assets && ED.assets.getHeroRigParts && ED.assets.getHeroRigParts(previewPlayer.classId, previewPlayer.presetId));
    if (hasParts) {
      const rigScale = scale * 0.72;
      // Plant hero's boots (local y = +16) cleanly on top surface of pedestal (pedY - 2)!
      ctx.translate(x, pedY - 2 - 16 * rigScale);
      ctx.scale(rigScale, rigScale);
      if (race.id === 'dwarf') ctx.scale(1.09, 0.91);
      else if (race.id === 'elf') ctx.scale(0.95, 1.05);
      drawModularHeroRig(ctx, previewPlayer, time, {
        faceLeft: false,
        moving: false,
        flash: false,
        isPreview: true,
        aim: -0.14,
        kin: { phase: 'none', swingOff: 0, lunge: 0, thrust: 0, activeAlpha: 0, dir: 1, heavy: false },
        heavyWindup: false,
      });
    } else {
      const bob = Math.sin(time * 2.8) * 3.2;
      ctx.translate(x, y + bob - 6);
      ctx.scale(scale, scale);
      if (race.id === 'dwarf') ctx.scale(1.1, 0.94);
      else if (race.id === 'elf') ctx.scale(0.96, 1.05);

      drawHeroBody(ctx, previewPlayer, time, { faceLeft: false, flash: false, wounded: false, exhausted: false, rankTier: 2, moving: false });
      ctx.save();
      ctx.rotate(-0.22 + Math.sin(time * 2.2) * 0.08);
      drawWeapon(ctx, previewPlayer.weapon, 0, false, time);
      ctx.restore();
    }

    ctx.restore();
  }

  // ---- 13-Archetype Detailed Biome Monsters & Monumental 3-Phase THE WARDEN ----
  function drawMonster(ctx, m, time, lightX, lightY) {
    if (m.hp <= 0) return;

    drawTelegraph(ctx, m, time);

    const flash = m.hitFlash > 0 && !(ED.config && ED.config.settings && ED.config.settings.hitFlash === false);
    const fill = flash ? '#ffffff' : m.color;
    const dark = flash ? '#e2e8f0' : m.dark;
    const mSpeed = Math.hypot(m.vx || 0, m.vy || 0);
    const mMoving = mSpeed > 12;
    const windupProg = (m.windup > 0 && m.windupMax > 0) ? Math.min(1, 1 - m.windup / m.windupMax) : 0;
    const walkHop = mMoving ? -Math.abs(Math.sin(time * 10.5 + m.id)) * 4.2 : Math.sin(time * 4.2 + m.id) * 1.6;
    const r = m.radius;
    const damaged = m.hp < m.maxHp * 0.55;

    directionalShadow(ctx, m.x, m.y + r * 0.84, lightX, lightY, r * 1.02, r * 0.45, 0.58);
    // Subtle diegetic hostile footing ring so every monster reads instantly against dark stone even at thumbnail scale!
    if (m.kind !== 'warden') {
      ctx.save();
      ctx.strokeStyle = m.boss ? 'rgba(255, 209, 102, 0.55)' : m.elite ? 'rgba(251, 146, 60, 0.48)' : 'rgba(244, 63, 94, 0.30)';
      ctx.lineWidth = m.boss ? 2.0 : m.elite ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + r * 0.82, r * 0.96, r * 0.40, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(m.x, m.y + walkHop);
    if (m.kind !== 'warden') ctx.scale(1.15, 1.15); // readability: monster sprite +15% (visual only)
    if (m.trait === 'stealth') ctx.globalAlpha = m.stealthAlpha ?? 0.4;

    // Regal rotating Floor Boss crest halo beneath any named Floor Boss (Bosses 1–11)
    if (m.boss && m.kind !== 'warden') {
      drawGlow(ctx, 0, 2, r * 2.25, m.color || '#ffd166', 0.34);
      runeCircle(ctx, 0, r * 0.65, r + 13, m.color || '#ffd166', time * 1.4, 0.65);
    }

    const arch = m.archetype || m.kind;
    const monImg = ED.assets && ED.assets.getMonsterSprite ? ED.assets.getMonsterSprite(m) : null;

    if (m.kind === 'warden') {
      // MONUMENTAL 3-PHASE OBSIDIAN MONARCH — THE WARDEN
      const phase = m.phase || 1;
      const aura = phase === 3 ? '#f43f5e' : phase === 2 ? '#fb923c' : '#ffd166';
      drawGlow(ctx, 0, -6, 98, aura, 0.42 + (phase - 1) * 0.08);
      runeCircle(ctx, 0, 26, 58, aura, time * (1 + phase * 0.65), 0.68);

      if (monImg) {
        const wSize = 166;
        const breathe = 1 + Math.sin(time * 3.2) * 0.025;
        const faceL = Math.cos(m.facing || 0) < -0.1;
        const wCoilX = windupProg > 0 ? (1 + windupProg * 0.12) : (flash ? 0.91 : breathe);
        const wCoilY = windupProg > 0 ? (1 - windupProg * 0.10) : (flash ? 1.09 : breathe);
        const wLean = mMoving ? Math.sin(time * 7.5) * 0.055 : (windupProg > 0 ? -0.07 * (faceL ? -1 : 1) * windupProg : 0);
        ctx.save();
        ctx.rotate(wLean);
        ctx.scale(faceL ? -wCoilX : wCoilX, wCoilY);
        ctx.drawImage(monImg, -wSize / 2, -wSize * 0.72, wSize, wSize);
        if (flash && ED.assets.drawFlashedSprite) {
          ED.assets.drawFlashedSprite(ctx, monImg, -wSize / 2, -wSize * 0.72, wSize, wSize, '#fffbeb', 0.85);
        }
        ctx.restore();
      } else {
        // Billowing tattered crimson-obsidian royal mantle
        const capeWave = Math.sin(time * 5) * 4;
        ctx.beginPath();
        ctx.moveTo(-32, -22); ctx.lineTo(-48 + capeWave, 14); ctx.lineTo(-34, 34);
        ctx.lineTo(-16, 26); ctx.lineTo(0, 36); ctx.lineTo(16, 26);
        ctx.lineTo(34, 34); ctx.lineTo(48 - capeWave, 14); ctx.lineTo(32, -22);
        ctx.closePath();
        cel(ctx, flash ? '#7c2d12' : '#4c0519', '#09040e', 3);

        ctx.beginPath();
        ctx.moveTo(-42, -8); ctx.lineTo(-30, -28); ctx.lineTo(-14, -22); ctx.lineTo(-20, 4);
        ctx.closePath();
        cel(ctx, flash ? '#fff4cc' : '#261b38', '#08050f', 2.6);
        ctx.beginPath();
        ctx.moveTo(42, -8); ctx.lineTo(30, -28); ctx.lineTo(14, -22); ctx.lineTo(20, 4);
        ctx.closePath();
        cel(ctx, flash ? '#fff4cc' : '#261b38', '#08050f', 2.6);

        ctx.beginPath();
        ctx.moveTo(-22, -18); ctx.lineTo(22, -18); ctx.lineTo(17, 20); ctx.lineTo(0, 26); ctx.lineTo(-17, 20);
        ctx.closePath();
        cel(ctx, flash ? '#fff4cc' : '#1e1630', '#08050f', 2.8);
        drawGlow(ctx, 0, 1, 24, aura, 0.58);
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(8.5, 1); ctx.lineTo(0, 13); ctx.lineTo(-8.5, 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, -26, 14, 0, Math.PI * 2);
        cel(ctx, '#181126', '#08050f', 2.6);
        ctx.beginPath();
        ctx.moveTo(-11, -34); ctx.lineTo(-9, -46); ctx.lineTo(-4, -38);
        ctx.lineTo(0, -49); ctx.lineTo(4, -38); ctx.lineTo(9, -46); ctx.lineTo(11, -34);
        ctx.closePath();
        cel(ctx, '#eab308', '#140c02', 1.8);
      }

      // Active Conduit Aegis Ward Shield Ring (3 orbiting golden sigils!)
      if (m.aegisActive) {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.82)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, -6, r + 18, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const sa = time * 2.4 + (i / 3) * Math.PI * 2;
          const sx = Math.cos(sa) * (r + 18);
          const sy = -6 + Math.sin(sa) * (r + 18);
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 6.5); ctx.lineTo(sx + 5.5, sy); ctx.lineTo(sx, sy + 6.5); ctx.lineTo(sx - 5.5, sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (monImg) {
      // Hand-inked manhwa monster & Floor Boss sprite with dynamic walk-stride, windup coil & hit recoil physics!
      const baseSize = m.boss ? Math.max(92, r * 3.8) : Math.max(56, r * 3.55);
      const faceL = Math.cos(m.facing || 0) < -0.1;
      let sx = arch === 'slime' ? (1 + Math.sin(time * 7 + m.id) * 0.09) : 1;
      let sy = arch === 'slime' ? (2 - sx) : 1;
      if (windupProg > 0) {
        // Dramatic squash-coil right before lunging/striking!
        sx *= 1 + windupProg * 0.14;
        sy *= 1 - windupProg * 0.13;
      } else if (flash) {
        sx *= 0.88;
        sy *= 1.13;
      } else if (mMoving && arch !== 'slime') {
        const stepPulse = Math.abs(Math.sin(time * 10.5 + m.id)) * 0.05;
        sx *= 1 - stepPulse;
        sy *= 1 + stepPulse;
      }
      const hover = (arch === 'wraith' || arch === 'bat') ? Math.sin(time * 6 + m.id) * 4.2 : 0;
      const tilt = (arch === 'slime' || arch === 'wraith')
        ? 0
        : (mMoving ? Math.sin(time * 10.5 + m.id) * 0.11 : Math.sin(time * 3.8 + m.id) * 0.03);
      const coilBackX = windupProg > 0 ? -Math.cos(m.telegraphAngle || 0) * windupProg * 6 : 0;
      const coilBackY = windupProg > 0 ? -Math.sin(m.telegraphAngle || 0) * windupProg * 4 : 0;

      ctx.save();
      ctx.translate(coilBackX, hover + coilBackY);
      ctx.rotate(tilt);
      ctx.scale(faceL ? -sx : sx, sy);
      ctx.drawImage(monImg, -baseSize / 2, -baseSize * 0.70, baseSize, baseSize);
      if (flash && ED.assets.drawFlashedSprite) {
        ED.assets.drawFlashedSprite(ctx, monImg, -baseSize / 2, -baseSize * 0.70, baseSize, baseSize, '#ffffff', 0.85);
      }
      ctx.restore();
    } else if (arch === 'slime') {
      const sq = 1 + Math.sin(time * 7 + m.id) * 0.08;
      ctx.scale(sq, 2 - sq);
      ctx.beginPath();
      ctx.arc(0, 2, r, Math.PI, 0);
      ctx.lineTo(r, 9);
      ctx.quadraticCurveTo(0, 14, -r, 9);
      ctx.closePath();
      cel(ctx, fill, '#0c1f14', 2.4);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(0, 4, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(236, 253, 245, 0.55)';
      ctx.beginPath();
      ctx.arc(-5, -4, 3, 0, Math.PI * 2);
      ctx.arc(6, 2, 2, 0, Math.PI * 2);
      ctx.fill();
      rimArc(ctx, -3, -3, r * 0.58, Math.PI * 1.1, Math.PI * 1.65, 'rgba(255,255,255,0.65)', 2.1);
      ctx.fillStyle = '#0c1f14';
      ctx.fillRect(-5.5, -1, 3.2, 4.2);
      ctx.fillRect(2.8, -1, 3.2, 4.2);
    } else if (arch === 'bat') {
      const flap = Math.sin(time * 18 + m.id) * 8;
      ctx.beginPath();
      ctx.moveTo(0, -2); ctx.lineTo(-r * 1.85, -7 + flap); ctx.lineTo(-r * 1.1, 6 + flap * 0.3);
      ctx.lineTo(-r * 0.5, 2); ctx.lineTo(0, 5); ctx.lineTo(r * 0.5, 2);
      ctx.lineTo(r * 1.1, 6 + flap * 0.3); ctx.lineTo(r * 1.85, -7 + flap);
      ctx.closePath();
      cel(ctx, dark, '#0d0917', 2);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      cel(ctx, fill, '#0d0917', 2);
      ctx.beginPath();
      ctx.moveTo(-5, -5); ctx.lineTo(-8, -12); ctx.lineTo(-1, -7);
      ctx.moveTo(5, -5); ctx.lineTo(8, -12); ctx.lineTo(1, -7);
      cel(ctx, fill, '#0d0917', 1.4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-4, -2, 2.6, 2.6);
      ctx.fillRect(1.5, -2, 2.6, 2.6);
    } else if (arch === 'hound') {
      // Predatory quadrupedal Crypt Hound / Blight Gnawer / Cinder Fang-Hound
      const stride = Math.sin(time * 16 + m.id) * 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
      cel(ctx, fill, '#0d0917', 2.1);
      // Spine ridge & ears
      ctx.beginPath();
      ctx.moveTo(-6, -r * 0.55); ctx.lineTo(-10, -r * 1.15); ctx.lineTo(-2, -r * 0.72);
      ctx.moveTo(6, -r * 0.55); ctx.lineTo(10, -r * 1.15); ctx.lineTo(2, -r * 0.72);
      cel(ctx, dark, '#0d0917', 1.6);
      // Paws
      ctx.fillStyle = dark;
      ctx.fillRect(-r * 0.75, 5 + stride, 4.5, 6);
      ctx.fillRect(r * 0.35, 5 - stride, 4.5, 6);
      // Glowing predator eyes & fangs
      ctx.fillStyle = m.kind === 'cinder_hound' ? '#fef08a' : '#f43f5e';
      ctx.fillRect(-5, -4, 3.2, 2.6);
      ctx.fillRect(1.8, -4, 3.2, 2.6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-3.2, 2, 1.8, 3);
      ctx.fillRect(1.4, 2, 1.8, 3);
    } else if (arch === 'spider') {
      // Canopy Widow / Venom Arachnid with 6 articulated legs
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.4;
      const legWag = Math.sin(time * 18 + m.id) * 3;
      for (const side of [-1, 1]) {
        for (let l = -1; l <= 1; l++) {
          ctx.beginPath();
          ctx.moveTo(side * 4, l * 4);
          ctx.lineTo(side * (r + 5), l * 7 - 4 + (l === 0 ? legWag : -legWag));
          ctx.lineTo(side * (r + 9), l * 9 + 4);
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(0, 1, r * 0.8, 0, Math.PI * 2);
      cel(ctx, fill, '#052e16', 2.2);
      // Venom hourglass marking & 4 glowing eyes
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.moveTo(0, -2); ctx.lineTo(3.5, 3); ctx.lineTo(-3.5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-4.5, -5.5, 2.2, 2.2);
      ctx.fillRect(-1.4, -6.2, 2, 2);
      ctx.fillRect(0.6, -6.2, 2, 2);
      ctx.fillRect(2.5, -5.5, 2.2, 2.2);
    } else if (arch === 'knight') {
      // Armored Ossuary Vanguard / Prism Halberdier / Dread Reliquary Templar
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.35); ctx.lineTo(-r * 0.98, r * 0.92); ctx.lineTo(r * 0.98, r * 0.92); ctx.lineTo(r * 0.85, -r * 0.35);
      ctx.closePath();
      cel(ctx, dark, '#0b0714', 2.2);
      roundRect(ctx, -r * 0.72, -r * 0.3, r * 1.44, r * 1.05, 5);
      cel(ctx, fill, '#0b0714', 2.2);
      // Greathelm + Visor slit + Plume crest
      ctx.beginPath();
      ctx.arc(0, -r * 0.65, r * 0.58, 0, Math.PI * 2);
      cel(ctx, fill, '#0b0714', 2.2);
      ctx.fillStyle = '#0b0714';
      ctx.fillRect(-r * 0.42, -r * 0.74, r * 0.84, 3.6);
      ctx.fillStyle = m.boss ? '#ffd166' : (m.kind === 'dread_templar' ? '#f0abfc' : '#38bdf8');
      ctx.fillRect(-r * 0.32, -r * 0.71, r * 0.64, 2);
      // Halberd/Greatblade at side
      ctx.save();
      ctx.rotate(m.facing || 0);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(r * 0.55, -2, r * 1.15, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(r * 0.45, -6, 3, 12);
      ctx.restore();
    } else if (arch === 'skeleton' || arch === 'archer') {
      ctx.beginPath();
      ctx.moveTo(-9, -4); ctx.lineTo(-13, 14); ctx.lineTo(13, 14); ctx.lineTo(9, -4);
      ctx.closePath();
      cel(ctx, arch === 'archer' ? '#1e3a2f' : '#2e1d3b', '#0b0714', 1.8);
      roundRect(ctx, -8.5, -3, 17, 15, 4);
      cel(ctx, dark, '#0b0714', 2.1);
      ctx.strokeStyle = fill;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-5, 1); ctx.lineTo(5, 1);
      ctx.moveTo(-5, 5); ctx.lineTo(5, 5);
      ctx.moveTo(0, -1); ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -11, 9.6, 0, Math.PI * 2);
      cel(ctx, fill, '#0b0714', 2.2);
      ctx.fillStyle = '#180d1e';
      ctx.fillRect(-5.5, -13, 3.8, 3.8);
      ctx.fillRect(1.7, -13, 3.8, 3.8);
      ctx.fillStyle = m.keyBearer ? '#ffd166' : (arch === 'archer' ? '#4ade80' : '#f43f5e');
      ctx.fillRect(-4.4, -12, 2.2, 2.2);
      ctx.fillRect(2.4, -12, 2.2, 2.2);
      ctx.save();
      ctx.rotate(m.facing || 0);
      if (arch === 'archer') {
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(10, 0, 11, -1.1, 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(15, -10); ctx.lineTo(11, 0); ctx.lineTo(15, 10);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(10, -1.8, 16, 3.6);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(9, -5, 2.5, 10);
      }
      ctx.restore();
    } else if (arch === 'stalker') {
      ctx.beginPath();
      ctx.moveTo(-13, 13); ctx.lineTo(-11, -8); ctx.lineTo(0, -17); ctx.lineTo(11, -8); ctx.lineTo(13, 13);
      ctx.closePath();
      cel(ctx, fill, '#052e16', 2.2);
      ctx.beginPath();
      ctx.moveTo(-9, -11); ctx.lineTo(-16, -20); ctx.lineTo(-3, -15);
      ctx.moveTo(9, -11); ctx.lineTo(16, -20); ctx.lineTo(3, -15);
      cel(ctx, dark, '#052e16', 1.6);
      ctx.fillStyle = '#bef264';
      ctx.fillRect(-5.5, -7, 4, 2.6);
      ctx.fillRect(1.5, -7, 4, 2.6);
    } else if (arch === 'fungal') {
      roundRect(ctx, -13, -2, 26, 19, 6);
      cel(ctx, '#d6d3d1', '#1c1917', 2.4);
      ctx.beginPath();
      ctx.arc(0, -4, r * 1.08, Math.PI, 0);
      ctx.quadraticCurveTo(r * 0.92, 3, 0, 2);
      ctx.quadraticCurveTo(-r * 0.92, 3, -r * 1.08, -4);
      ctx.closePath();
      cel(ctx, fill, '#064e3b', 2.4);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-9, -12, 3.4, 0, Math.PI * 2);
      ctx.arc(8, -14, 2.8, 0, Math.PI * 2);
      ctx.arc(0, -19, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(-6, 3, 3.6, 3.2);
      ctx.fillRect(2.5, 3, 3.6, 3.2);
    } else if (arch === 'wraith') {
      drawGlow(ctx, 0, -2, 28, fill, 0.28);
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.quadraticCurveTo(15, -6, 12, 15);
      ctx.lineTo(5, 10); ctx.lineTo(0, 16); ctx.lineTo(-5, 10); ctx.lineTo(-12, 15);
      ctx.quadraticCurveTo(-15, -6, 0, -20);
      ctx.closePath();
      cel(ctx, fill, '#0f172a', 2.1);
      for (let i = 0; i < 2; i++) {
        const sa = time * 3.2 + i * Math.PI;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(Math.cos(sa) * 16, -4 + Math.sin(sa) * 6, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -7, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-4.2, -8, 3, 2.6);
      ctx.fillRect(1.4, -8, 3, 2.6);
    } else if (arch === 'golem') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, -r * 0.75); ctx.lineTo(0, -r * 1.08); ctx.lineTo(r * 0.88, -r * 0.75);
      ctx.lineTo(r * 0.98, r * 0.68); ctx.lineTo(0, r * 0.92); ctx.lineTo(-r * 0.98, r * 0.68);
      ctx.closePath();
      cel(ctx, fill, '#16102b', 2.6);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.65); ctx.lineTo(0, -r * 0.95); ctx.lineTo(0, 0); ctx.lineTo(-r * 0.75, 0);
      ctx.closePath();
      ctx.fill();
      drawGlow(ctx, 0, 0, 16, m.kind === 'slag_colossus' ? '#fb923c' : '#38bdf8', 0.35);
      ctx.fillStyle = m.kind === 'slag_colossus' ? '#fb923c' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(6.5, 0); ctx.lineTo(0, 9); ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fill();
    } else if (arch === 'imp') {
      const wing = Math.sin(time * 22 + m.id) * 5;
      ctx.beginPath();
      ctx.moveTo(-6, -2); ctx.lineTo(-19, -11 + wing); ctx.lineTo(-12, 5);
      ctx.moveTo(6, -2); ctx.lineTo(19, -11 + wing); ctx.lineTo(12, 5);
      cel(ctx, dark, '#1f0904', 1.8);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      cel(ctx, fill, '#1f0904', 2.1);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-5, -7); ctx.lineTo(-10, -16); ctx.lineTo(-2, -9);
      ctx.moveTo(5, -7); ctx.lineTo(10, -16); ctx.lineTo(2, -9);
      ctx.fill();
      ctx.fillRect(-4.2, -2, 2.8, 2.5);
      ctx.fillRect(1.4, -2, 2.8, 2.5);
    } else if (arch === 'demon') {
      drawGlow(ctx, 0, 0, 34, '#ef4444', 0.24);
      roundRect(ctx, -r * 0.9, -r * 0.74, r * 1.8, r * 1.54, 7);
      cel(ctx, fill, '#180407', 2.6);
      ctx.beginPath();
      ctx.moveTo(-10, -r * 0.65); ctx.quadraticCurveTo(-24, -r * 1.4, -12, -r * 1.5); ctx.lineTo(-6, -r * 0.72);
      ctx.moveTo(10, -r * 0.65); ctx.quadraticCurveTo(24, -r * 1.4, 12, -r * 1.5); ctx.lineTo(6, -r * 0.72);
      cel(ctx, '#27272a', '#09090b', 1.9);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-7, 0); ctx.lineTo(0, 7); ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-7.5, -9, 5.2, 3.4);
      ctx.fillRect(2.3, -9, 5.2, 3.4);
    } else if (arch === 'cultist') {
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(15, 15); ctx.lineTo(-15, 15);
      ctx.closePath();
      cel(ctx, fill, '#0d0917', 2.4);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, 12); ctx.lineTo(8, 12);
      ctx.stroke();
      ctx.fillStyle = '#0d0917';
      ctx.beginPath();
      ctx.arc(0, -7, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-3.8, -8, 2.6, 2.2);
      ctx.fillRect(1.2, -8, 2.6, 2.2);
    } else {
      // Forge Juggernaut / Brute
      roundRect(ctx, -r * 0.88, -r * 0.8, r * 1.76, r * 1.6, 8);
      cel(ctx, fill, '#0d0917', 2.6);
      ctx.fillStyle = dark;
      ctx.fillRect(-r * 0.7, -r * 0.25, r * 1.4, 7);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 4); ctx.lineTo(8, 4);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-7.5, -9.5, 4.8, 3.6);
      ctx.fillRect(2.7, -9.5, 4.8, 3.6);
    }

    if (damaged && !flash && arch !== 'slime') {
      ctx.strokeStyle = m.blood || '#ef4444';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -2); ctx.lineTo(0, 3); ctx.lineTo(r * 0.25, 7);
      ctx.stroke();
    }

    // All 7 Lingering Status VFX
    drawStatusVfx(ctx, m, r, time);

    // Diegetic Key/Vault Badges (ZERO floating world text!)
    if (m.keyBearer) {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#1a1004';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -r - 4); ctx.lineTo(-7, -r - 12); ctx.lineTo(0, -r - 7);
      ctx.lineTo(7, -r - 12); ctx.lineTo(9, -r - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (m.vaultGuard) {
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#1a1004';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r - 12); ctx.lineTo(6, -r - 6); ctx.lineTo(0, -r - 1); ctx.lineTo(-6, -r - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Anti-Ranged Frontal Steel Buckler (Tank trait OR Shielded-Front Golem/Brute)
    if (m.trait === 'tank' || m.shieldedFront) {
      ctx.save();
      ctx.rotate(m.facing || 0);
      ctx.strokeStyle = m.trait === 'tank' ? '#60a5fa' : '#cbd5e1';
      ctx.lineWidth = m.trait === 'tank' ? 4.4 : 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4.5, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5.5, -0.45, 0.45);
      ctx.stroke();
      ctx.restore();
    }

    // Anti-Ranged Arcane Projectile Ward Dome (Cultists / Wraiths)
    if (m.wardTimer > 0) {
      ctx.strokeStyle = '#c084fc';
      ctx.fillStyle = 'rgba(192, 132, 252, 0.16)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = time * 1.4 + (i / 6) * Math.PI * 2;
        const hx = Math.cos(a) * (r + 8);
        const hy = Math.sin(a) * (r + 8);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (chem.hasStatus(m, 'enraged')) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (chem.hasStatus(m, 'shielded')) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    if (m.kind !== 'warden' && m.hp < m.maxHp) {
      const bw = Math.max(24, r * 1.9);
      const bx = m.x - bw / 2;
      const by = m.y - r - 13;
      ctx.fillStyle = 'rgba(10,7,18,0.86)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = m.elite ? '#ffd166' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 4);
    }
  }

  // ---- 6 Fluidly Animated Modular Spirit Pets (True Flapping Wings, Bounding Fox + Whipping Tail, Undulating Wisp, Levitating Golem, Buzzing Scarab!) ----
  function drawPet(ctx, pet, time) {
    if (!pet) return;
    const tier = Math.max(1, Math.min(3, pet.tier || 1));
    const sc = 1 + (tier - 1) * 0.13;
    const vx = pet.vx || 0;
    const vy = pet.vy || 0;
    const speed = Math.hypot(vx, vy);
    const moving = speed > 14;
    const faceLeft = vx < -12;
    const parts = ED.assets && ED.assets.getPetParts ? ED.assets.getPetParts(pet.kind) : null;

    // Ground shadow breathes inversely with altitude
    const airKind = pet.kind === 'owl' || pet.kind === 'wyrm' || pet.kind === 'wisp' || pet.kind === 'golem' || pet.kind === 'scarab';
    const flapFreq = moving ? 17.5 : 12.0;
    const flapPhase = time * flapFreq;
    const altitude = pet.kind === 'fox'
      ? (moving ? Math.abs(Math.sin(time * 13.5)) * 5.2 : 0)
      : (airKind ? 5 + Math.sin(pet.kind === 'owl' || pet.kind === 'wyrm' ? flapPhase - 0.8 : time * 4.8) * 3.6 : 0);

    dropShadow(ctx, pet.x, pet.y + 11, (9.5 - altitude * 0.16) * sc, 3.8 * sc, 0.42);
    drawGlow(ctx, pet.x, pet.y - altitude, (18 + tier * 4.5), pet.color || '#fb923c', 0.28 + tier * 0.04);

    // Lightweight 6-node Verlet/inertia elemental flight ribbon trailing smoothly behind moving Spirit Pets!
    if (!pet._trail) pet._trail = [];
    const headX = pet.x;
    const headY = pet.y - altitude - 4;
    if (pet._trail.length === 0 || Math.hypot(pet._trail[0].x - headX, pet._trail[0].y - headY) > 60) {
      pet._trail = Array.from({ length: 6 }, () => ({ x: headX, y: headY }));
    } else {
      pet._trail[0].x = headX;
      pet._trail[0].y = headY;
      for (let i = 1; i < pet._trail.length; i++) {
        const prev = pet._trail[i - 1];
        const cur = pet._trail[i];
        cur.x += (prev.x - cur.x) * 0.34;
        cur.y += (prev.y - cur.y) * 0.34 + (pet.kind === 'fox' ? -0.25 : 0.12);
      }
    }
    if (moving || pet.kind === 'wisp' || pet.kind === 'wyrm' || pet.kind === 'owl') {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < pet._trail.length; i++) {
        const frac = 1 - i / pet._trail.length;
        ctx.strokeStyle = i <= 2 ? (pet.accent || '#fde68a') : (pet.color || '#fb923c');
        ctx.globalAlpha = frac * (moving ? 0.42 : 0.22);
        ctx.lineWidth = (4.8 * frac + 1.1) * sc;
        ctx.beginPath();
        ctx.moveTo(pet._trail[i - 1].x, pet._trail[i - 1].y);
        ctx.lineTo(pet._trail[i].x, pet._trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(pet.x, pet.y - altitude);
    ctx.scale(sc, sc);

    if (tier >= 3) {
      runeCircle(ctx, 0, 10 + altitude * 0.6, 14, pet.accent || '#ffd166', time * 2, 0.45);
    }

    if (parts && parts.body) {
      const bankTilt = Math.max(-0.24, Math.min(0.24, vx * 0.0014));

      if ((pet.kind === 'owl' || pet.kind === 'wyrm') && parts.wing) {
        // TRUE 2-WING FLAPPING FLIGHT ANIMATION (Frost Owl & Cinder Wyrm!)
        const bodySize = pet.kind === 'owl' ? 30 : 32;
        const wingW = pet.kind === 'owl' ? 28 : 30;
        const wingH = wingW * ((parts.wing.naturalHeight || 64) / Math.max(1, parts.wing.naturalWidth || 128));
        const flapSin = Math.sin(flapPhase);
        // Smooth asymmetric downstroke power + upstroke fold
        const wingAngle = flapSin * 0.68 - 0.12;
        const wingFoldY = 0.62 + Math.cos(flapPhase) * 0.36;

        ctx.save();
        ctx.rotate(bankTilt);
        if (faceLeft) ctx.scale(-1, 1);

        // Rear / Left Wing (behind torso shoulder)
        ctx.save();
        ctx.translate(-5, -8);
        ctx.scale(-1, 1);
        ctx.rotate(wingAngle * 0.92);
        ctx.scale(1, Math.max(0.32, wingFoldY));
        ctx.drawImage(parts.wing, -2, -wingH * 0.46, wingW, wingH);
        ctx.restore();

        // Torso & Head
        ctx.drawImage(parts.body, -bodySize / 2, -bodySize * 0.66, bodySize, bodySize);

        // Front / Right Wing (in front of torso shoulder)
        ctx.save();
        ctx.translate(4, -7);
        ctx.rotate(wingAngle);
        ctx.scale(1, Math.max(0.32, wingFoldY));
        ctx.drawImage(parts.wing, -2, -wingH * 0.46, wingW, wingH);
        ctx.restore();

        // Tier 2/3 Elemental Wingtip Sparkles
        if (tier >= 2) {
          const sparkCol = pet.kind === 'owl' ? '#bae6fd' : '#fde047';
          ctx.fillStyle = sparkCol;
          for (let i = 0; i < tier; i++) {
            const sa = time * 5 + i * 2.1;
            ctx.beginPath();
            ctx.arc(Math.cos(sa) * 15, -6 + Math.sin(sa * 1.4) * 8, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      if (pet.kind === 'fox' && parts.tail) {
        // BOUNDING GALLOP + FLUIDLY WHIPPING BLAZING FLAME TAIL (1 -> 2 -> 3 Tails by Tier!)
        const gallopPhase = time * 13.5;
        const gallopPitch = moving ? Math.cos(gallopPhase) * 0.16 : Math.sin(time * 3.2) * 0.03;
        const sqX = moving ? 1 + Math.sin(gallopPhase) * 0.09 : 1;
        const sqY = moving ? 1 - Math.sin(gallopPhase) * 0.07 : 1 + Math.sin(time * 3.2) * 0.025;
        const bodyW = 36;
        const bodyH = bodyW * ((parts.body.naturalHeight || 96) / Math.max(1, parts.body.naturalWidth || 112));
        const tailW = 24;
        const tailH = tailW * ((parts.tail.naturalHeight || 64) / Math.max(1, parts.tail.naturalWidth || 96));

        ctx.save();
        if (faceLeft) ctx.scale(-1, 1);
        ctx.rotate(gallopPitch);
        ctx.scale(sqX, sqY);

        // Whipping flame tail(s) anchored at fox rump (-11, -3), pointing backward (-X)
        const tails = tier;
        for (let t = 0; t < tails; t++) {
          const spread = (t - (tails - 1) / 2) * 0.34;
          const wag = Math.sin(time * (moving ? 14 : 6.5) + t * 1.1) * (moving ? 0.34 : 0.18);
          ctx.save();
          ctx.translate(-11, -4);
          ctx.scale(-1, 1); // root at left -> tail flows rearward behind fox!
          ctx.rotate(-0.25 + spread + wag);
          ctx.drawImage(parts.tail, -2, -tailH * 0.56, tailW, tailH);
          ctx.restore();
        }

        // Agile Fox Body
        ctx.drawImage(parts.body, -bodyW / 2, -bodyH * 0.65, bodyW, bodyH);
        ctx.restore();
        ctx.restore();
        return;
      }

      if (pet.kind === 'wisp') {
        // ETHEREAL SINUSOIDAL WEAVE + ORBITING ARCANE LIGHTNING MOTES!
        const weaveX = Math.sin(time * 4.2) * 2.5;
        const wSize = 36;
        const pulse = 1 + Math.sin(time * 6.5) * 0.05;
        ctx.save();
        ctx.translate(weaveX, 0);
        ctx.rotate(bankTilt * 1.2);
        ctx.scale((faceLeft ? -1 : 1) * pulse, 2 - pulse);
        ctx.drawImage(parts.body, -wSize / 2, -wSize * 0.62, wSize, wSize);
        ctx.restore();

        // Orbiting lightning sparks (1 -> 3 by Tier)
        for (let i = 0; i < tier + 1; i++) {
          const a = time * 4.6 + (i / (tier + 1)) * Math.PI * 2;
          const ox = Math.cos(a) * 16;
          const oy = -5 + Math.sin(a) * 6;
          ctx.fillStyle = i % 2 === 0 ? '#e9d5ff' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (pet.kind === 'golem') {
        // WEIGHTY LEVITATING OBSIDIAN-GOLD RUNE GOLEM + ORBITING FLOATING STONE PLATES!
        const gSize = 36;
        const hoverTilt = Math.sin(time * 2.8) * 0.05 + bankTilt * 0.6;
        ctx.save();
        ctx.rotate(hoverTilt);
        ctx.drawImage(parts.body, -gSize / 2, -gSize * 0.62, gSize, gSize);

        // Twin Floating Rune-Stone Orbiting Fists/Wards
        for (const side of [-1, 1]) {
          const fBob = Math.sin(time * 5.2 + (side > 0 ? Math.PI : 0)) * 3.5;
          ctx.save();
          ctx.translate(side * 18, -4 + fBob);
          ctx.rotate(side * 0.2);
          roundRect(ctx, -3.5, -4.5, 7, 9, 2);
          cel(ctx, '#27273a', '#09090b', 1.4);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(-1.5, -1.5, 3, 3);
          ctx.restore();
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      if (pet.kind === 'scarab' && parts.wing) {
        // HIGH-FREQUENCY BUZZING GOLDEN SUN SCARAB!
        const buzz = Math.sin(time * 36) * 0.45;
        const wingW = 19;
        const wingH = wingW * 0.55;
        ctx.save();
        ctx.rotate(bankTilt);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 4, -8);
          ctx.scale(side, 1);
          ctx.rotate(-0.35 + buzz);
          ctx.globalAlpha = 0.78;
          ctx.drawImage(parts.wing, -1, -wingH * 0.5, wingW, wingH);
          ctx.restore();
        }
        // Golden beetle core
        ctx.beginPath();
        ctx.ellipse(0, -4, 9.5, 11, 0, 0, Math.PI * 2);
        cel(ctx, '#eab308', '#1a1004', 1.8);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(4, -4); ctx.lineTo(0, 3); ctx.lineTo(-4, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.restore();
        return;
      }
    }

    const petImg = ED.assets && ED.assets.getPetSprite ? ED.assets.getPetSprite(pet.kind) : null;
    if (petImg) {
      const pSize = 40;
      ctx.drawImage(petImg, -pSize / 2, -pSize * 0.68, pSize, pSize);
      ctx.restore();
      return;
    }

    if (pet.kind === 'fox') {
      // 1 -> 2 -> 3 fanning flame tails!
      const tailCount = tier;
      for (let t = 0; t < tailCount; t++) {
        const ang = -0.5 + (t - (tailCount - 1) / 2) * 0.55 + Math.sin(time * 9 + t) * 0.18;
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-4, 2); ctx.quadraticCurveTo(-15, -4, -14, -11); ctx.quadraticCurveTo(-8, -5, -2, 1);
        ctx.closePath();
        cel(ctx, t % 2 === 0 ? '#fb923c' : '#fde047', '#1a0a05', 1.4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
      cel(ctx, '#fb923c', '#1a0a05', 1.8);
      ctx.beginPath();
      ctx.moveTo(-6, -4); ctx.lineTo(-9, -12); ctx.lineTo(-1, -7);
      ctx.moveTo(6, -4); ctx.lineTo(9, -12); ctx.lineTo(1, -7);
      cel(ctx, '#fb923c', '#1a0a05', 1.4);
      if (tier >= 2) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(0, -7); ctx.lineTo(2.4, -3.5); ctx.lineTo(0, -1.5); ctx.lineTo(-2.4, -3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(-3.4, -1, 2.2, 2.2);
      ctx.fillRect(1.4, -1, 2.2, 2.2);
    } else if (pet.kind === 'wisp') {
      // Orbiting arcane rings + seraph wings on Tier 2/3
      if (tier >= 2) {
        const flap = Math.sin(time * 12) * 3;
        ctx.beginPath();
        ctx.moveTo(-6, 0); ctx.lineTo(-16, -7 + flap); ctx.lineTo(-11, 4);
        ctx.moveTo(6, 0); ctx.lineTo(16, -7 + flap); ctx.lineTo(11, 4);
        cel(ctx, '#e9d5ff', '#160926', 1.3);
      }
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 4.5, time * 1.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      cel(ctx, '#c084fc', '#160926', 1.8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pet.kind === 'golem') {
      // Runestone Golem with floating runic fists & glowing core
      const fBob = Math.sin(time * 8) * 2;
      roundRect(ctx, -13, -2 + fBob, 4.5, 6, 2);
      cel(ctx, '#94a3b8', '#0d0917', 1.4);
      roundRect(ctx, 8.5, -2 - fBob, 4.5, 6, 2);
      cel(ctx, '#94a3b8', '#0d0917', 1.4);
      roundRect(ctx, -8, -8, 16, 16, 4);
      cel(ctx, tier >= 3 ? '#cbd5e1' : '#94a3b8', '#0d0917', 2);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(-4.5, -2.5, 9, 3);
      if (tier >= 2) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(0, -12); ctx.lineTo(4, -8); ctx.lineTo(-4, -8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (pet.kind === 'owl') {
      // Frost Owl with flapping wings & crystalline crest
      const flap = Math.sin(time * 13) * 5;
      ctx.beginPath();
      ctx.moveTo(-5, 0); ctx.lineTo(-16, -6 + flap); ctx.lineTo(-10, 5);
      ctx.moveTo(5, 0); ctx.lineTo(16, -6 + flap); ctx.lineTo(10, 5);
      cel(ctx, '#bae6fd', '#0c2738', 1.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 8.5, 0, 0, Math.PI * 2);
      cel(ctx, '#67e8f9', '#0c2738', 1.8);
      ctx.fillStyle = '#0c2738';
      ctx.fillRect(-4, -3, 2.6, 2.6);
      ctx.fillRect(1.5, -3, 2.6, 2.6);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, -1); ctx.lineTo(2, 2); ctx.lineTo(-2, 2);
      ctx.closePath();
      ctx.fill();
    } else if (pet.kind === 'wyrm') {
      // Arcane Wyrmling coiled body + crystal dorsal spines + wings
      const wag = Math.sin(time * 9) * 3;
      ctx.beginPath();
      ctx.moveTo(-4, 4); ctx.quadraticCurveTo(-13, 8 + wag, -14, 0);
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, -2); ctx.lineTo(-14, -10); ctx.lineTo(-7, 2);
      ctx.moveTo(5, -2); ctx.lineTo(14, -10); ctx.lineTo(7, 2);
      cel(ctx, '#c084fc', '#140a2c', 1.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 6.5, 0, 0, Math.PI * 2);
      cel(ctx, '#818cf8', '#140a2c', 1.8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-3.6, -2, 2.2, 2);
      ctx.fillRect(1.4, -2, 2.2, 2);
    } else {
      // Gilded Scarab with iridescent sun-carapace & solar halo
      if (tier >= 2) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -8, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 1, 8.2, 7.2, 0, 0, Math.PI * 2);
      cel(ctx, '#ffd166', '#332005', 1.8);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-3, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 5 Mortal Companions (Distinct Art, Micro HP Bar, 20s Bleed-Out Ring & Permadeath Keepsake) ----
  function drawCompanion(ctx, comp, time) {
    if (!comp) return;

    // If permanently fallen, render solemn Lantern Keepsake memorial marker on the floor!
    if (comp.alive === false && comp.keepsakePos) {
      const kx = comp.keepsakePos.x, ky = comp.keepsakePos.y;
      drawGlow(ctx, kx, ky, 22, '#ffd166', 0.24 + Math.sin(time * 3) * 0.06);
      ctx.save();
      ctx.translate(kx, ky);
      roundRect(ctx, -6, -8, 12, 14, 3);
      cel(ctx, '#272038', '#090612', 1.8);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (!comp.active) return;

    const bob = comp.downed ? 0 : Math.sin(time * 8) * 1.8;
    const flash = (comp.hitFlash || 0) > 0;
    const cloakCol = flash ? '#fff' : (comp.cloak || '#0f766e');
    const trimCol = flash ? '#fff' : (comp.trim || comp.color || '#5eead4');
    const hairCol = comp.hair || '#e2e8f0';
    const skinCol = flash ? '#fff' : (comp.skin || '#fde2c4');

    // Urgent crimson Bleed-Out countdown ring when downed!
    if (comp.downed) {
      const ratio = Math.max(0, (comp.bleedTimer || 0) / (comp.maxBleedTimer || 20));
      const pulse = 0.65 + Math.sin(time * 10) * 0.25;
      drawGlow(ctx, comp.x, comp.y, 34, '#f43f5e', 0.34 * pulse);
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(comp.x, comp.y + 4, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(comp.x, comp.y + 4, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    if (comp.resting && !comp.downed) {
      runeCircle(ctx, comp.x, comp.y + 12, 18, '#4ade80', time * 1.4, 0.55);
    }

    dropShadow(ctx, comp.x, comp.y + 13, 12, 5.5, 0.46);
    ctx.save();
    ctx.translate(comp.x, comp.y + bob + (comp.downed ? 5 : 0));
    if (comp.downed) ctx.scale(1.06, 0.72);

    const compImg = ED.assets && ED.assets.getCompanionSprite ? ED.assets.getCompanionSprite(comp.kind) : null;
    if (compImg) {
      const cSize = 60;
      const faceL = Math.cos(comp.facing || 0) < -0.1;
      ctx.save();
      if (faceL) ctx.scale(-1, 1);
      ctx.drawImage(compImg, -cSize / 2, -cSize * 0.68, cSize, cSize);
      if (flash && ED.assets.drawFlashedSprite) {
        ED.assets.drawFlashedSprite(ctx, compImg, -cSize / 2, -cSize * 0.68, cSize, cSize, '#ffffff', 0.8);
      }
      ctx.restore();
    } else {
      // Cloak & shoulder trim
      ctx.beginPath();
      ctx.moveTo(-9.5, 11.5); ctx.lineTo(-7.5, -4); ctx.lineTo(7.5, -4); ctx.lineTo(9.5, 11.5);
      ctx.closePath();
      cel(ctx, cloakCol, '#0b0714', 2);
      ctx.fillStyle = trimCol;
      ctx.fillRect(-5.5, -3, 11, 3);

      // Head & distinct companion hair/hood
      ctx.beginPath();
      ctx.arc(0, -10.5, 7.6, 0, Math.PI * 2);
      cel(ctx, skinCol, '#0b0714', 2);
      ctx.beginPath();
      ctx.arc(0, -12, 8.2, Math.PI * 0.9, Math.PI * 2.1);
      ctx.closePath();
      cel(ctx, comp.kind === 'sera' || comp.kind === 'kaelith' ? cloakCol : hairCol, '#0b0714', 1.7);
      ctx.fillStyle = '#0b0714';
      ctx.fillRect(-3.5, -11, 2.2, 2.4);
      ctx.fillRect(1.5, -11, 2.2, 2.4);

      if (!comp.downed) {
        ctx.save();
        ctx.rotate(comp.facing || 0);
        ctx.scale(0.76, 0.76);
        drawWeapon(ctx, { type: comp.weapon || 'dagger', element: comp.element || 'frost' }, 0, false, time);
        ctx.restore();
      }
    }

    drawStatusVfx(ctx, comp, 13, time);
    ctx.restore();

    // Clean micro HP bar when injured (so player can protect their mortal companion!)
    if (!comp.downed && comp.hp < comp.maxHp) {
      const bw = 28;
      const bx = comp.x - bw / 2;
      const by = comp.y - 25;
      ctx.fillStyle = 'rgba(10,7,18,0.86)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5.5);
      const ratio = Math.max(0, comp.hp / Math.max(1, comp.maxHp));
      ctx.fillStyle = ratio < 0.35 ? '#f43f5e' : '#4ade80';
      ctx.fillRect(bx, by, bw * ratio, 3.5);
    }
  }

  const charArt = {
    drawStatusVfx, drawTelegraph, drawWeapon, drawPlayer, drawHeroPreview,
    drawMonster, drawPet, drawCompanion,
  };
  ED.charArt = charArt;
  if (typeof module !== 'undefined' && module.exports) module.exports = charArt;
})(typeof globalThis !== 'undefined' ? globalThis : window);

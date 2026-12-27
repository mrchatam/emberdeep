// Emberdeep — Real-Time 2.5D Biome-Adaptive Torchlight, Visibility Polygon & Atmospheric Embers
// Uses per-biome ambient veil + luminous lava/crystal/mushroom pools + zero ctx.shadowBlur.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const dng = ED.dungeon;
  const spr = ED.sprites;

  const { VIEW_W, VIEW_H, TILE, THEMES } = cfg;
  const { isWall } = dng;
  const { drawGlow } = spr;

  const SCALE = 0.4; // perf: smaller lightmap, soft veil hides resolution
  const LW = Math.round(VIEW_W * SCALE);
  const LH = Math.round(VIEW_H * SCALE);
  let lightCanvas = null;
  let lightCtx = null;

  function ensureLightCanvas() {
    if (lightCanvas || typeof document === 'undefined') return lightCanvas;
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = LW;
    lightCanvas.height = LH;
    lightCtx = lightCanvas.getContext('2d');
    return lightCanvas;
  }

  function themeFor(depth) {
    return cfg.themeForDepth ? cfg.themeForDepth(depth) : (THEMES[Math.min(THEMES.length - 1, Math.max(1, depth))] || THEMES[1]);
  }

  // Fast 72-ray visibility polygon around the player lantern so pillars & corridors cast real shadows.
  function castLanternPoly(dungeon, ox, oy, maxR, rayCount = 72) {
    if (!Number.isFinite(ox) || !Number.isFinite(oy)) return [];
    const pts = [];
    const step = 10;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      let d = step;
      while (d < maxR) {
        const px = ox + dx * d;
        const py = oy + dy * d;
        if (isWall(dungeon, Math.floor(px / TILE), Math.floor(py / TILE))) {
          d += 24;
          break;
        }
        d += step;
      }
      const distFinal = Math.min(maxR, d);
      pts.push([ox + dx * distFinal, oy + dy * distFinal]);
    }
    return pts;
  }

  // Renders biome-tinted shadow veil with real wall-occluded lantern light, braziers, lava & crystals.
  function renderLighting(ctx, G, camX, camY, view, zoom = 1) {
    if (!ensureLightCanvas()) return;
    const p = G.player;
    const time = G.time || 0;
    const th = themeFor(G.depth);
    const quality = G.perf ? G.perf.quality : 'high';
    const isBoss = G.depth >= cfg.FINAL_FLOOR && G.runMode !== 'endless';
    const warden = G.monsters ? G.monsters.find((m) => m.kind === 'warden' && m.hp > 0) : null;
    const bossPhase = warden ? (warden.phase || 1) : 1;
    const owlBonus = (G.pet && G.pet.kind === 'owl') ? (G.pet.tier || 1) * 32 : 0;
    const flicker = Math.sin(time * 9.5) * 6 + Math.cos(time * 15.2) * 3;
    const lanternR = (isBoss ? 480 : 395) + owlBonus + flicker;

    // 1) Fill lightmap with rich warm-vs-cool biome chiaroscuro so torches & lantern carve dramatic islands of light!
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, LW, LH);
    let fogRgb = th.fog || '10,12,26';
    const baseAlpha = th.ambientAlpha != null ? Math.min(0.47, Math.max(0.38, th.ambientAlpha * 0.74)) : 0.42; // brightened ~13% for readability
    let fogAlpha = isBoss ? 0.34 : baseAlpha;
    if (isBoss && warden) {
      if (bossPhase === 2) {
        fogRgb = '32, 10, 14';
        fogAlpha = 0.42;
      } else if (bossPhase >= 3) {
        fogRgb = '24, 6, 34';
        fogAlpha = 0.46;
      }
    }
    lightCtx.fillStyle = fogRgb.startsWith('rgba') ? fogRgb : `rgba(${fogRgb}, ${fogAlpha})`;
    lightCtx.fillRect(0, 0, LW, LH);

    // 2) Carve out real wall-cast visibility polygon around the Keeper's lantern (zoom-aligned!)
    lightCtx.save();
    lightCtx.scale(SCALE * zoom, SCALE * zoom);
    lightCtx.translate(-camX, -camY);

    const rays = quality === 'low' ? 32 : quality === 'medium' ? 44 : 56; // perf: fewer lantern rays, polygon still smooth at veil scale
    const poly = castLanternPoly(G.dungeon, p.x, p.y, lanternR, rays);

    lightCtx.globalCompositeOperation = 'destination-out';
    lightCtx.save();
    lightCtx.beginPath();
    for (let i = 0; i < poly.length; i++) {
      if (i === 0) lightCtx.moveTo(poly[i][0], poly[i][1]);
      else lightCtx.lineTo(poly[i][0], poly[i][1]);
    }
    lightCtx.closePath();
    lightCtx.clip();

    const grad = lightCtx.createRadialGradient(p.x, p.y, 20, p.x, p.y, lanternR);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.88)');
    grad.addColorStop(0.8, 'rgba(0,0,0,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = grad;
    lightCtx.fillRect(p.x - lanternR, p.y - lanternR, lanternR * 2, lanternR * 2);
    lightCtx.restore();

    // 3) Carve light pools for visible torches, shrines, lava pools, crystals, mushrooms, Conduit Pylons & bosses
    const cutPool = (wx, wy, rad, strength = 0.85) => {
      if (!Number.isFinite(wx) || !Number.isFinite(wy) || !Number.isFinite(rad) || rad <= 6) return;
      if (wx < view.x0 - rad || wx > view.x1 + rad || wy < view.y0 - rad || wy > view.y1 + rad) return;
      const g = lightCtx.createRadialGradient(wx, wy, 6, wx, wy, rad);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.45})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      lightCtx.fill();
    };

    const exp = G.dungeon.explored;
    const vis = G.dungeon.visible;
    const isTileLit = (tx, ty) => {
      if (isBoss) return true;
      if (vis && vis[ty] && vis[ty][tx]) return true;
      return !!(exp && exp[ty] && exp[ty][tx]);
    };
    const isTileSeen = (tx, ty) => {
      if (isBoss) return true;
      return !!(vis && vis[ty] && vis[ty][tx]);
    };

    for (const t of G.dungeon.torches) {
      if (!isTileLit(t.x, t.y) && !isTileLit(t.x, t.y + 1)) continue;
      const tx = (t.x + 0.5) * TILE;
      const ty = (t.y + 0.72) * TILE;
      cutPool(tx, ty, 138 + Math.sin(time * 8 + t.phase) * 8, isTileSeen(t.x, t.y + 1) ? 0.9 : 0.48);
    }

    // Obsidian Sanctum Cathedral landmarks: Celestial Seal, Throne Dais & Lit Conduit Pylons
    if (G.dungeon.arenaSpec) {
      const spec = G.dungeon.arenaSpec;
      if (spec.lanternSeal) {
        const lsx = spec.lanternSeal.cx !== undefined ? spec.lanternSeal.cx : spec.lanternSeal.x;
        const lsy = spec.lanternSeal.cy !== undefined ? spec.lanternSeal.cy : spec.lanternSeal.y;
        cutPool(lsx, lsy, spec.lanternSeal.r * 1.45, 0.78);
      }
      if (spec.throneDais) {
        cutPool(spec.throneDais.cx, spec.throneDais.y + spec.throneDais.h * 0.5, 190, 0.85);
      }
      if (spec.conduitPylons) {
        for (const pl of spec.conduitPylons) {
          if (pl.destroyed) continue;
          cutPool(pl.x, pl.y, pl.lit ? 170 : 72, pl.lit ? 0.96 : 0.42);
        }
      }
    }

    // Luminous biome surfaces (lava pools glow vividly; bog pools cast eerie faint glow)
    if (G.dungeon.surfaces) {
      for (const s of G.dungeon.surfaces) {
        const stx = Math.floor(s.x / TILE), sty = Math.floor(s.y / TILE);
        if (!isTileLit(stx, sty)) continue;
        if (s.kind === 'lava') cutPool(s.x, s.y, s.rx * 2.2 + Math.sin(time * 4 + s.x) * 8, 0.88);
        else if (s.kind === 'bog') cutPool(s.x, s.y, s.rx * 1.4, 0.36);
      }
    }

    // Luminous biome decor (crystal spires, glowing mushrooms, lava cracks, braziers)
    if (G.dungeon.decor && quality !== 'low') {
      for (const d of G.dungeon.decor) {
        if (d.kind !== 'crystal' && d.kind !== 'mushroom' && d.kind !== 'lava_crack' && d.kind !== 'brazier_deco') continue;
        const dtx = Math.floor(d.x / TILE), dty = Math.floor(d.y / TILE);
        if (!isTileLit(dtx, dty)) continue;
        const rad = d.kind === 'brazier_deco' ? 92 : d.kind === 'crystal' ? 76 : 58;
        cutPool(d.x, d.y, rad, isTileSeen(dtx, dty) ? 0.62 : 0.32);
      }
    }

    for (const pr of G.props) {
      if (pr.broken) continue;
      const ptX = Math.floor(pr.x / TILE), ptY = Math.floor(pr.y / TILE);
      if (!isTileLit(ptX, ptY)) continue;
      if (pr.kind === 'checkpoint' && pr.activated) cutPool(pr.x, pr.y, 155, 0.94);
      else if (pr.kind === 'shrine' && !pr.used) cutPool(pr.x, pr.y, 138, 0.88);
      else if (pr.kind === 'merchant') cutPool(pr.x, pr.y, 148, 0.92);
    }
    if (G.dungeon.stairs && isTileLit(G.dungeon.stairs.x, G.dungeon.stairs.y)) {
      cutPool((G.dungeon.stairs.x + 0.5) * TILE, (G.dungeon.stairs.y + 0.5) * TILE, 132, 0.84);
    }
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const mtX = Math.floor(m.x / TILE), mtY = Math.floor(m.y / TILE);
      if (!isTileSeen(mtX, mtY)) continue;
      if (m.kind === 'warden' || m.boss || m.keyBearer || m.vaultGuard) {
        cutPool(m.x, m.y, m.kind === 'warden' ? 260 : m.boss ? 155 : 118, 0.94);
      }
    }
    // Luminous magic projectiles & rare floor loot pierce shadow pools cleanly!
    if (G.projectiles && quality === 'high') {
      for (const pr of G.projectiles) {
        cutPool(pr.x, pr.y, pr.kind === 'orb' ? 96 : 64, 0.72);
      }
    }
    if (G.loot && quality !== 'low') {
      for (const it of G.loot) {
        if (it.kind === 'gold') continue;
        const ltx = Math.floor(it.x / TILE), lty = Math.floor(it.y / TILE);
        if (!isTileLit(ltx, lty)) continue;
        cutPool(it.x, it.y, it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'key' ? 78 : 54, 0.68);
      }
    }

    lightCtx.restore();

    // 4) Blit rich biome shadow lightmap over the scene
    ctx.save();
    ctx.drawImage(lightCanvas, 0, 0, LW, LH, 0, 0, VIEW_W, VIEW_H);

    // 5) Multi-Layer Volumetric Warm Torchlight, Lantern Core & Combat Action Bloom (zero shadowBlur!, zoom-aligned!)
    if (quality !== 'low') {
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      ctx.globalCompositeOperation = 'screen';
      // Dual-layer Keeper Lantern wash: wide golden spill + warm inner core
      drawGlow(ctx, p.x, p.y, 225 + owlBonus * 0.45, '#ff9d2e', 0.22);
      if (quality === 'high') drawGlow(ctx, p.x, p.y - 4, 88, '#ffe08a', 0.16);

      const torchBloom = isBoss && warden && bossPhase >= 3 ? '#c084fc' :
        isBoss && warden && bossPhase === 2 ? '#ff6b2b' :
        th.biome === 'reliquary' ? '#e879f9' :
        th.biome === 'crystal' ? '#a78bfa' : th.biome === 'jungle' ? '#4ade80' : '#ff8f32';
      const torchCore = isBoss && warden && bossPhase >= 3 ? '#f5d0fe' :
        th.biome === 'crystal' ? '#e0e7ff' : th.biome === 'jungle' ? '#dcfce7' : '#ffe8a3';
      for (const t of G.dungeon.torches) {
        if (!isTileSeen(t.x, t.y) && !isTileSeen(t.x, t.y + 1)) continue;
        const tx = (t.x + 0.5) * TILE;
        const ty = (t.y + 0.72) * TILE;
        if (tx < view.x0 - 130 || tx > view.x1 + 130 || ty < view.y0 - 130 || ty > view.y1 + 130) continue;
        const pulse = 1 + Math.sin(time * 9 + t.phase) * 0.08;
        drawGlow(ctx, tx, ty + 6, 134 * pulse, torchBloom, 0.30);
        if (quality === 'high') drawGlow(ctx, tx, ty, 46 * pulse, torchCore, 0.22);
      }
      // Active combat slash arcs cast crisp elemental light flashes onto nearby stone!
      if (G.fx && G.fx.slashTrails) {
        G.fx.slashTrails.forEachActive((st) => {
          const sa = Math.max(0, st.life / st.maxLife);
          const sx = st.x + Math.cos(st.angle) * (st.reach * 0.52);
          const sy = st.y + Math.sin(st.angle) * (st.reach * 0.52);
          drawGlow(ctx, sx, sy, st.heavy ? 112 : 82, st.color || '#ffd166', sa * (st.heavy ? 0.42 : 0.28));
        });
      }
      if (G.projectiles) {
        for (const pr of G.projectiles) {
          drawGlow(ctx, pr.x, pr.y, pr.kind === 'orb' ? 68 : 42, pr.color || '#ffd166', 0.28);
        }
      }
      if (G.dungeon.arenaSpec && G.dungeon.arenaSpec.conduitPylons) {
        for (const pl of G.dungeon.arenaSpec.conduitPylons) {
          if (!pl.lit || pl.destroyed) continue;
          drawGlow(ctx, pl.x, pl.y - 16, 138, bossPhase >= 3 ? '#e879f9' : '#ff9a3c', 0.34);
        }
      }
      if (warden) {
        const wCol = bossPhase >= 3 ? '#e879f9' : bossPhase === 2 ? '#ff6b2b' : '#ffd166';
        drawGlow(ctx, warden.x, warden.y, 175, wCol, warden.aegisActive ? 0.36 : 0.24);
      }
      if (G.dungeon.surfaces) {
        for (const s of G.dungeon.surfaces) {
          if (s.kind !== 'lava') continue;
          const stx = Math.floor(s.x / TILE), sty = Math.floor(s.y / TILE);
          if (!isTileSeen(stx, sty)) continue;
          if (s.x < view.x0 - 110 || s.x > view.x1 + 110 || s.y < view.y0 - 110 || s.y > view.y1 + 110) continue;
          drawGlow(ctx, s.x, s.y, s.rx * 1.65, '#ff6b2b', 0.28);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  // Drifting biome-tinted atmospheric motes (gold dust, emerald pollen, crystal motes, rising magma sparks)
  function renderAmbientEmbers(ctx, time, quality = 'high', depth = 1) {
    if (quality === 'low') return;
    const th = themeFor(depth);
    const colA = th.emberA || '#ffd166';
    const colB = th.emberB || '#c4a8ff';
    const count = quality === 'medium' ? 10 : 16;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const seed = i * 97.31;
      const x = ((seed * 31.7 + time * (10 + (i % 5) * 3)) % (VIEW_W + 40)) - 20;
      const y = VIEW_H - (((seed * 53.1 + time * (18 + (i % 4) * 5)) % (VIEW_H + 40)) - 20);
      const a = 0.18 + Math.sin(time * 2.5 + seed) * 0.14;
      const r = 1.4 + (i % 3) * 0.7;
      ctx.globalAlpha = Math.max(0.04, a);
      ctx.fillStyle = i % 3 === 0 ? colB : colA;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const lighting = { castLanternPoly, renderLighting, renderAmbientEmbers };
  ED.lighting = lighting;
  if (typeof module !== 'undefined' && module.exports) module.exports = lighting;
})(typeof globalThis !== 'undefined' ? globalThis : window);

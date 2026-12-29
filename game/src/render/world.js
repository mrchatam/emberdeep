// Emberdeep — World Renderer: Camera Lookahead, Trauma^2 Shake, Y-Sort, Directional Shadows,
// Styled Fast/Heavy/Skill Slash Trails, Pooled FX & Biome-Adaptive Lantern Lighting
// Zero ctx.shadowBlur; frustum-culled for rock-solid 60 FPS even on software renderers.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const rnd = ED.random;
  const spr = ED.sprites;
  const hall = ED.hallArt;
  const char = ED.charArt;

  const { VIEW_W, VIEW_H, TILE, GRID_W, GRID_H } = cfg;
  const { damp, dist } = rnd;
  const { drawGlow, cel } = spr;

  // Closer tactical camera zoom so illustrated stonework & hand-inked characters fill ~85% of 1280x720
  const WORLD_ZOOM = 1.30;

  function updateCamera(G, dt) {
    const p = G.player;
    const lookDist = G.mode === 'playing' ? 38 : 0;
    const tx = p.x + Math.cos(p.aim || 0) * lookDist;
    const ty = p.y + Math.sin(p.aim || 0) * lookDist;
    G.cam.x = damp(G.cam.x, tx, 8.5, dt);
    G.cam.y = damp(G.cam.y, ty, 8.5, dt);

    const halfW = (VIEW_W / 2) / WORLD_ZOOM;
    const halfH = (VIEW_H / 2) / WORLD_ZOOM;
    const maxX = GRID_W * TILE - halfW;
    const maxY = GRID_H * TILE - halfH;
    G.cam.x = Math.max(halfW, Math.min(maxX, G.cam.x));
    G.cam.y = Math.max(halfH, Math.min(maxY, G.cam.y));

    G.trauma = Math.max(0, (G.trauma || 0) - dt * 1.65);
  }

  function renderWorld(ctx, G) {
    const time = G.time || 0;
    const th = hall.themeFor(G.depth);
    const shake = (cfg.settings && cfg.settings.shake === false) ? 0 : (G.trauma || 0) * (G.trauma || 0) * 14;
    const ox = shake ? (Math.sin(time * 73) * shake) : 0;
    const oy = shake ? (Math.cos(time * 89) * shake) : 0;
    const visW = VIEW_W / WORLD_ZOOM;
    const visH = VIEW_H / WORLD_ZOOM;
    const camX = Math.round(G.cam.x - visW / 2 + ox);
    const camY = Math.round(G.cam.y - visH / 2 + oy);
    const view = { x0: camX - 70, y0: camY - 70, x1: camX + visW + 70, y1: camY + visH + 70 };

    ctx.fillStyle = th.mortar;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.scale(WORLD_ZOOM, WORLD_ZOOM);
    ctx.translate(-camX, -camY);

    // 1) Blit pre-rendered static biome floor, decor & walls + persistent battlefield decals
    const staticLayer = hall.bakeStaticFloor(G.dungeon);
    if (staticLayer) {
      const sx = Math.max(0, camX);
      const sy = Math.max(0, camY);
      const sw = Math.min(staticLayer.width - sx, Math.ceil(visW) + 6);
      const sh = Math.min(staticLayer.height - sy, Math.ceil(visH) + 6);
      if (sw > 0 && sh > 0) {
        ctx.drawImage(staticLayer, sx, sy, sw, sh, sx, sy, sw, sh);
        if (G.dungeon._decalLayer) {
          ctx.drawImage(G.dungeon._decalLayer, sx, sy, sw, sh, sx, sy, sw, sh);
        }
      }
    }

    // True Fog-of-War & Live Line-of-Sight Helpers
    const isArena = G.runMode === 'bossrush' || (G.depth >= cfg.FINAL_FLOOR && G.runMode !== 'endless');
    const expGrid = G.dungeon.explored;
    const visGrid = G.dungeon.visible;
    const tileExplored = (tx, ty) => isArena || !!(expGrid && expGrid[ty] && expGrid[ty][tx]);
    const tileVisible = (tx, ty) => {
      if (isArena) return true;
      if (!visGrid) return tileExplored(tx, ty);
      if (visGrid[ty] && visGrid[ty][tx]) return true;
      return !!((visGrid[ty] && (visGrid[ty][tx - 1] || visGrid[ty][tx + 1])) ||
        (visGrid[ty - 1] && visGrid[ty - 1][tx]) || (visGrid[ty + 1] && visGrid[ty + 1][tx]));
    };
    const worldExplored = (wx, wy) => tileExplored(Math.floor(wx / TILE), Math.floor(wy / TILE));
    const worldVisible = (wx, wy) => tileVisible(Math.floor(wx / TILE), Math.floor(wy / TILE));

    // 2) Floor features: water/oil/bog/lava surfaces, portal stairs, traps & flickering torches
    if (G.dungeon.surfaces) {
      for (const surf of G.dungeon.surfaces) {
        if (surf.x < view.x0 - 80 || surf.x > view.x1 + 80 || surf.y < view.y0 - 80 || surf.y > view.y1 + 80) continue;
        if (!worldExplored(surf.x, surf.y)) continue;
        hall.drawSurface(ctx, surf, time);
      }
    }
    if (G.dungeon.stairs && tileExplored(G.dungeon.stairs.x, G.dungeon.stairs.y)) {
      hall.drawStairs(ctx, G.dungeon, G.player.hasKey, time);
    }
    for (const tr of G.traps) {
      if (tr.x >= view.x0 && tr.x <= view.x1 && tr.y >= view.y0 && tr.y <= view.y1 && worldExplored(tr.x, tr.y)) {
        hall.drawTrap(ctx, tr, time);
      }
    }
    hall.drawTorches(ctx, G.dungeon, time, view, isArena);

    const warden = G.monsters ? G.monsters.find((m) => m.kind === 'warden' && m.hp > 0) : null;
    if (warden && hall.drawWardenHazards) {
      hall.drawWardenHazards(ctx, warden, time);
    }

    // 3) Roll ghosts & KO dissolves behind actors
    if (G.fx) {
      G.fx.rollGhosts.forEachActive((g) => {
        const a = Math.max(0, g.life / g.maxLife) * 0.45;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 11, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      G.fx.koGhosts.forEachActive((k) => {
        const t = Math.max(0, k.life / k.maxLife);
        ctx.save();
        ctx.translate(k.x, k.y);
        ctx.rotate((1 - t) * k.spin);
        ctx.scale(t, t);
        ctx.globalAlpha = t * 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, k.radius * 0.85, 0, Math.PI * 2);
        cel(ctx, '#fff', k.color, 2.2);
        ctx.restore();
      });
    }

    // 4) Ground loot (explored tiles only)
    const p = G.player;
    for (const item of G.loot) {
      if (item.x < view.x0 || item.x > view.x1 || item.y < view.y0 || item.y > view.y1) continue;
      if (!worldExplored(item.x, item.y)) continue;
      const near = dist(p.x, p.y, item.x, item.y) < 54;
      hall.drawLoot(ctx, item, time, near);
    }

    // 5) Y-Sorted actors, props, obstacles, Conduit Pylons, pets & companion with lantern-cast directional shadows
    const drawList = [];
    if (G.dungeon.arenaSpec && G.dungeon.arenaSpec.conduitPylons && hall.drawConduitPylon) {
      for (const pl of G.dungeon.arenaSpec.conduitPylons) {
        drawList.push({ y: pl.y, draw: () => hall.drawConduitPylon(ctx, pl, warden, time) });
      }
    }
    for (const prop of G.props) {
      if (prop.broken || prop.x < view.x0 || prop.x > view.x1 || prop.y < view.y0 || prop.y > view.y1) continue;
      if (!worldExplored(prop.x, prop.y)) continue;
      const near = dist(p.x, p.y, prop.x, prop.y) < 64;
      drawList.push({ y: prop.y, draw: () => hall.drawProp(ctx, prop, time, near, p.x, p.y) });
    }
    for (const ob of G.obstacles) {
      if (ob.resolved || ob.x < view.x0 || ob.x > view.x1 || ob.y < view.y0 || ob.y > view.y1) continue;
      if (!worldExplored(ob.x, ob.y)) continue;
      const near = dist(p.x, p.y, ob.x, ob.y) < 68;
      drawList.push({ y: ob.y, draw: () => hall.drawObstacle(ctx, ob, time, near, p.x, p.y) });
    }
    for (const m of G.monsters) {
      if (m.hp <= 0 || m.x < view.x0 - 80 || m.x > view.x1 + 80 || m.y < view.y0 - 80 || m.y > view.y1 + 80) continue;
      if (!worldVisible(m.x, m.y)) continue;
      drawList.push({ y: m.y, draw: () => char.drawMonster(ctx, m, time, p.x, p.y) });
    }
    if (G.pet) drawList.push({ y: G.pet.y, draw: () => char.drawPet(ctx, G.pet, time) });
    if (G.companion && (G.companion.active || (G.companion.alive === false && G.companion.keepsakePos))) {
      const cy = G.companion.active ? G.companion.y : G.companion.keepsakePos.y;
      const nearDowned = G.companion.active && G.companion.downed && dist(p.x, p.y, G.companion.x, G.companion.y) < 76;
      drawList.push({
        y: cy,
        draw: () => {
          char.drawCompanion(ctx, G.companion, time);
          if (nearDowned && spr.drawKeyBadge) {
            spr.drawKeyBadge(ctx, G.companion.x, G.companion.y - 30, 'E', '#fb7185');
          }
        },
      });
    }
    drawList.push({ y: p.y, draw: () => char.drawPlayer(ctx, p, time) });

    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) drawList[i].draw();

    // 6) Projectiles (arrows, piercing power_arrows, arcane orbs, bombs, monster bolts)
    for (const pr of G.projectiles) {
      drawGlow(ctx, pr.x, pr.y, pr.kind === 'orb' ? 28 : pr.kind === 'bomb' ? 20 : 14, pr.color, 0.44);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'arrow' || pr.kind === 'power_arrow') {
        const isPow = pr.kind === 'power_arrow';
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = isPow ? '#fef08a' : '#fffbeb';
        ctx.fillRect(isPow ? -16 : -10, isPow ? -2.4 : -1.6, isPow ? 32 : 20, isPow ? 4.8 : 3.2);
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.moveTo(isPow ? 16 : 10, isPow ? -5.5 : -4);
        ctx.lineTo(isPow ? 25 : 17, 0);
        ctx.lineTo(isPow ? 16 : 10, isPow ? 5.5 : 4);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'orb') {
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        cel(ctx, pr.color, '#1e103c', 2.2);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -2, pr.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'bomb') {
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        cel(ctx, '#29223c', '#0d0917', 2);
        ctx.fillStyle = '#ff9a4d';
        ctx.beginPath();
        ctx.arc(4, -7, 3 + Math.sin(time * 24) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        cel(ctx, pr.color, '#0d0917', 1.6);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7) Bold Ink-Outlined Manhwa Weapon Slash Ribbons (arc, thrust, fist, cross, whirl), rings & particles
    if (G.fx) {
      G.fx.slashTrails.forEachActive((t) => {
        const a = Math.max(0, t.life / t.maxLife);
        const wMult = t.heavy ? 1.65 : 1.15;
        const style = t.style || 'arc';
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.globalAlpha = Math.min(1, a * 1.15);
        ctx.lineCap = 'round';

        if (style === 'thrust') {
          ctx.rotate(t.angle);
          // Dark ink silhouette backing
          ctx.strokeStyle = '#090612';
          ctx.lineWidth = (15 * a + 3) * wMult;
          ctx.beginPath();
          ctx.moveTo(10, 0); ctx.lineTo(t.reach * 1.02, 0);
          ctx.stroke();
          // Vivid elemental lance streak
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 10.5 * a * wMult;
          ctx.beginPath();
          ctx.moveTo(12, 0); ctx.lineTo(t.reach * 0.98, 0);
          ctx.stroke();
          // Pure white razor core
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.6 * a * wMult;
          ctx.beginPath();
          ctx.moveTo(16, 0); ctx.lineTo(t.reach * 1.04, 0);
          ctx.stroke();
        } else if (style === 'fist') {
          ctx.rotate(t.angle);
          ctx.strokeStyle = '#090612';
          ctx.lineWidth = (12 * a + 3) * wMult;
          ctx.beginPath();
          ctx.arc(t.reach * 0.42, 0, t.reach * 0.38, -0.92, 0.92);
          ctx.stroke();
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 8.5 * a * wMult;
          ctx.beginPath();
          ctx.arc(t.reach * 0.42, 0, t.reach * 0.38, -0.88, 0.88);
          ctx.stroke();
          ctx.strokeStyle = '#fffbeb';
          ctx.lineWidth = 3.2 * a * wMult;
          ctx.beginPath();
          ctx.arc(t.reach * 0.50, 0, t.reach * 0.44, -0.72, 0.72);
          ctx.stroke();
        } else if (style === 'whirl') {
          ctx.strokeStyle = '#090612';
          ctx.lineWidth = (17 * a + 3) * wMult;
          ctx.beginPath();
          ctx.arc(0, 0, t.reach * 0.78, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 12 * a * wMult;
          ctx.beginPath();
          ctx.arc(0, 0, t.reach * 0.78, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4 * a * wMult;
          ctx.beginPath();
          ctx.arc(0, 0, t.reach * 0.84, t.angle, t.angle + Math.PI * 1.65);
          ctx.stroke();
        } else if (style === 'cross') {
          for (const d of [-1, 1]) {
            const start = t.angle - 0.92 * d;
            const end = t.angle + 0.92 * d;
            const r = t.reach * (d > 0 ? 0.76 : 0.64);
            ctx.strokeStyle = '#090612';
            ctx.lineWidth = (13.5 * a + 2.5) * wMult;
            ctx.beginPath();
            ctx.arc(0, 0, r, Math.min(start, end), Math.max(start, end));
            ctx.stroke();
            ctx.strokeStyle = t.color;
            ctx.lineWidth = 9.5 * a * wMult;
            ctx.beginPath();
            ctx.arc(0, 0, r, Math.min(start, end), Math.max(start, end));
            ctx.stroke();
          }
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.2 * a * wMult;
          ctx.beginPath();
          ctx.arc(0, 0, t.reach * 0.80, t.angle - 0.88, t.angle + 0.88);
          ctx.stroke();
        } else {
          // Dramatic Manhwa Crescent Smear Slash (bold comic ink edge + vivid tapered arc + kinetic speed streaks + white razor edge!)
          const span = t.heavy ? 1.32 : 1.05;
          const a0 = t.angle - span * t.dir;
          const a1 = t.angle + span * t.dir;
          const lo = Math.min(a0, a1);
          const hi = Math.max(a0, a1);
          const rOuter = t.reach * 0.86;
          const rInner = t.reach * (t.heavy ? 0.40 : 0.50);

          // Luminous elemental glow wash behind crescent
          drawGlow(ctx, Math.cos(t.angle) * (rOuter * 0.72), Math.sin(t.angle) * (rOuter * 0.72), t.reach * (t.heavy ? 0.95 : 0.72), t.color, a * 0.34);

          // Filled crescent ribbon with punchy dark comic ink border
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, lo, hi, false);
          ctx.arc(0, 0, rInner, hi, lo, true);
          ctx.closePath();
          ctx.fillStyle = t.color;
          ctx.globalAlpha = a * 0.64;
          ctx.fill();
          ctx.globalAlpha = Math.min(1, a * 1.15);
          ctx.strokeStyle = '#090612';
          ctx.lineWidth = t.heavy ? 3.4 : 2.8;
          ctx.stroke();

          // Bright sweeping leading blade edge
          ctx.strokeStyle = t.color;
          ctx.lineWidth = (t.heavy ? 11 : 8) * a;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter * 0.96, lo + 0.06, hi - 0.06);
          ctx.stroke();

          // Razor pure-white anime highlight streak
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = (t.heavy ? 4.4 : 3.2) * a;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, lo + 0.12, hi - 0.12);
          ctx.stroke();

          // Twin inner kinetic speed-line arcs for visceral motion feel even in still screenshots!
          ctx.strokeStyle = '#fef3c7';
          ctx.globalAlpha = a * 0.78;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, (rOuter + rInner) * 0.56, lo + 0.20, hi - 0.20);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = a * 0.55;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, rInner + (rOuter - rInner) * 0.24, lo + 0.32, hi - 0.32);
          ctx.stroke();
        }
        ctx.restore();
      });

      G.fx.rings.forEachActive((r) => {
        const a = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3.5 * a + 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      G.fx.particles.forEachActive((pt) => {
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        if (pt.spark) {
          ctx.translate(pt.x, pt.y);
          ctx.rotate(Math.atan2(pt.vy, pt.vx));
          ctx.fillRect(-pt.size * 1.4, -1.2, pt.size * 2.8, 2.4);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (0.5 + a * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    for (const b of G.bolts) {
      ctx.save();
      const ba = Math.min(1, b.life * 6);
      const mx = (b.ax + b.bx) / 2 + Math.sin(time * 60 + b.ax) * 14;
      const my = (b.ay + b.by) / 2 + Math.cos(time * 54 + b.ay) * 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Wide outer elemental glow
      ctx.globalAlpha = ba * 0.42;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(b.ax, b.ay); ctx.lineTo(mx, my); ctx.lineTo(b.bx, b.by);
      ctx.stroke();
      // Crisp colored mid bolt
      ctx.globalAlpha = ba;
      ctx.lineWidth = 3.6;
      ctx.stroke();
      // White hot plasma core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // 7b) True Adventure Fog-of-War Shroud (crisp unexplored veil, atmospheric explored visibility)
    if (!isArena && expGrid) {
      const tx0 = Math.max(0, Math.floor(camX / TILE) - 1);
      const ty0 = Math.max(0, Math.floor(camY / TILE) - 1);
      const tx1 = Math.min(GRID_W - 1, Math.ceil((camX + visW) / TILE) + 1);
      const ty1 = Math.min(GRID_H - 1, Math.ceil((camY + visH) / TILE) + 1);
      for (let ty = ty0; ty <= ty1; ty++) {
        const expRow = expGrid[ty];
        const visRow = visGrid && visGrid[ty];
        for (let tx = tx0; tx <= tx1; tx++) {
          if (!expRow || !expRow[tx]) {
            ctx.fillStyle = '#070811';
            ctx.fillRect(tx * TILE, ty * TILE, TILE + 1, TILE + 1);
          } else if (visRow && !visRow[tx]) {
            ctx.fillStyle = 'rgba(7, 8, 17, 0.22)';
            ctx.fillRect(tx * TILE, ty * TILE, TILE + 1, TILE + 1);
          }
        }
      }
    }

    ctx.restore();

    // 8) Real-Time 2.5D Biome-Adaptive Lantern Visibility Polygon & Drifting Motes (zoom-aligned!)
    if (ED.lighting && ED.lighting.renderLighting) {
      ED.lighting.renderLighting(ctx, G, camX, camY, view, WORLD_ZOOM);
      ED.lighting.renderAmbientEmbers(ctx, time, G.perf ? G.perf.quality : 'high', G.depth);
    }

    // 9) Punchy Comic/Manhwa Ink-Outlined Floating Damage & CRIT Numbers ABOVE lighting
    if (G.fx) {
      ctx.save();
      ctx.scale(WORLD_ZOOM, WORLD_ZOOM);
      ctx.translate(-camX, -camY);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      G.fx.floaters.forEachActive((f) => {
        const ratio = Math.max(0, f.life / f.maxLife);
        const a = Math.min(1, ratio * 1.8);
        const popScale = ratio > 0.78 ? 1 + (ratio - 0.78) * 1.45 : 1;
        ctx.save();
        ctx.translate(f.x, f.y);
        if (popScale > 1.01) ctx.scale(popScale, popScale);
        ctx.globalAlpha = a;
        ctx.font = f.big ? '900 18.5px system-ui, -apple-system, sans-serif' : '800 13.5px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = '#07050f';
        ctx.lineWidth = f.big ? 4.8 : 3.6;
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      });
      ctx.restore();
    }

    // 10) Subtle atmospheric dungeon vignette + low-HP scarlet edge pulse
    drawVignette(ctx, G);
  }

  let cachedVignette = null;
  function getVignetteCanvas() {
    if (cachedVignette || typeof document === 'undefined') return cachedVignette;
    const c = document.createElement('canvas');
    c.width = VIEW_W;
    c.height = VIEW_H;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(6,4,14,0.40)');
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    cachedVignette = c;
    return c;
  }

  function drawVignette(ctx, G) {
    // Perf: fullscreen vignette blit is one of 3 huge drawImages/frame; skip at low quality.
    const vig = (G.perf && G.perf.quality === 'low') ? null : getVignetteCanvas();
    if (vig) ctx.drawImage(vig, 0, 0);

    const hpRatio = G.player.hp / Math.max(1, G.player.maxHp);
    if (hpRatio < 0.35 && G.mode === 'playing') {
      const pulse = (0.14 + Math.sin(G.time * 7) * 0.08) * (1 - hpRatio / 0.35);
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse * 2.2})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }
  }

  const world = { updateCamera, renderWorld, WORLD_ZOOM };
  ED.world = world;
  if (typeof module !== 'undefined' && module.exports) module.exports = world;
})(typeof globalThis !== 'undefined' ? globalThis : window);

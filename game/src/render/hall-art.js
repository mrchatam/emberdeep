// Emberdeep — Pre-Rendered 5-Biome Static Dungeon Layer, Environmental Storytelling Decor,
// Architecture, Props, Traps, Surfaces (Water/Oil/Bog/Lava) & 8-Mechanism Weapon Icons
// Strictly zero ctx.shadowBlur and strictly zero floating world text labels.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const rnd = ED.random;
  const dng = ED.dungeon;
  const spr = ED.sprites;

  const { TILE, GRID_W, GRID_H, THEMES, RARITIES } = cfg;
  const { tileHash } = rnd;
  const { FLOOR, WALL } = dng;
  const {
    drawGlow, roundRect, cel, dropShadow, directionalShadow,
    drawSpecularGlint, runeCircle, drawFlame, drawKeyBadge,
  } = spr;

  function themeFor(depth) {
    return cfg.themeForDepth ? cfg.themeForDepth(depth) : (THEMES[Math.min(THEMES.length - 1, Math.max(1, depth))] || THEMES[1]);
  }

  // ---- Static Environmental Storytelling Decor Baker ----
  function drawDecorItem(ctx, dec, th) {
    ctx.save();
    ctx.translate(dec.x, dec.y);
    ctx.rotate(dec.rot || 0);
    const s = dec.scale || 1;
    ctx.scale(s, s);

    switch (dec.kind) {
      case 'moss': {
        ctx.fillStyle = th.moss || '#365314';
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 8, 0.2, 0, Math.PI * 2);
        ctx.ellipse(7, 3, 7, 5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(-6, -3, 6, 4.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#65a30d';
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.ellipse(-2, -1, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'vines': {
        ctx.strokeStyle = th.moss || '#2f6e3d';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.bezierCurveTo(-4, -10, 4, 10, 15, 4);
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.globalAlpha = 0.68;
        for (const [lx, ly] of [[-7, -7], [0, 1], [8, 6], [3, -2]]) {
          ctx.beginPath();
          ctx.ellipse(lx, ly, 4, 2, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'roots': {
        ctx.strokeStyle = '#4a3525';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-15, -3); ctx.quadraticCurveTo(-3, -7, 13, 3);
        ctx.moveTo(-3, -4); ctx.quadraticCurveTo(4, 3, 9, 11);
        ctx.stroke();
        ctx.strokeStyle = '#6b4f3a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-13, -3.5); ctx.quadraticCurveTo(-3, -7.5, 11, 2);
        ctx.stroke();
        break;
      }
      case 'mushroom': {
        // Bioluminescent jungle spore cluster
        const glowCol = th.crystal || '#4ade80';
        ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        for (const [mx, my, mr] of [[-4, 2, 5.5], [5, 3, 4.2], [1, -4, 4.8]]) {
          ctx.fillStyle = '#d6d3d1';
          ctx.fillRect(mx - 1.2, my, 2.4, 5);
          ctx.beginPath();
          ctx.arc(mx, my, mr, Math.PI, 0);
          ctx.closePath();
          cel(ctx, glowCol, '#0a1f16', 1.4);
          ctx.fillStyle = '#ecfccb';
          ctx.beginPath();
          ctx.arc(mx - mr * 0.25, my - mr * 0.35, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'skull': {
        ctx.globalAlpha = 0.68;
        ctx.fillStyle = 'rgba(6,4,12,0.48)';
        ctx.beginPath();
        ctx.ellipse(1, 3.6, 5.6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Weathered ancient cranium + narrow cheekbone jaw (blends organically into dark crypt stone)
        ctx.beginPath();
        ctx.arc(0, -1.2, 4.4, Math.PI * 0.85, Math.PI * 2.15);
        ctx.lineTo(2.4, 3.0);
        ctx.lineTo(-2.4, 3.0);
        ctx.closePath();
        cel(ctx, '#857d70', '#16131a', 1.25);
        ctx.fillStyle = '#a39a8c';
        ctx.beginPath();
        ctx.ellipse(-1.1, -2.8, 1.8, 1.0, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#191520';
        ctx.fillRect(-2.4, -1.6, 1.6, 1.5);
        ctx.fillRect(0.8, -1.6, 1.6, 1.5);
        ctx.fillRect(-0.6, 0.7, 1.2, 1.1);
        ctx.globalAlpha = 1;
        break;
      }
      case 'bones': {
        // Weathered scattered femur & rib shards nestled in floor shadow
        ctx.globalAlpha = 0.56;
        ctx.strokeStyle = 'rgba(6,4,12,0.55)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-7.5, -2.5); ctx.lineTo(7.5, 4.2);
        ctx.moveTo(-5.5, 4.5); ctx.lineTo(5.8, -3.5);
        ctx.stroke();

        ctx.strokeStyle = '#7e766a';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(-7.5, -3.2); ctx.lineTo(7.5, 3.5);
        ctx.moveTo(-5.5, 3.8); ctx.lineTo(5.8, -4.2);
        ctx.stroke();

        ctx.fillStyle = '#999082';
        for (const [bx, by] of [[-7.5, -3.2], [7.5, 3.5], [-5.5, 3.8], [5.8, -4.2]]) {
          ctx.beginPath();
          ctx.arc(bx, by, 1.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'fallen_weapon': {
        // Weathered sword + cracked buckler left by a fallen delver
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-11, 5); ctx.lineTo(9, -8);
        ctx.stroke();
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, 1); ctx.lineTo(-4, 7);
        ctx.stroke();
        // Rusted shield beside it
        ctx.beginPath();
        ctx.arc(7, 4, 5.5, 0, Math.PI * 2);
        cel(ctx, '#475569', '#111827', 1.4);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(4, 2); ctx.lineTo(10, 7);
        ctx.stroke();
        break;
      }
      case 'crystal': {
        // Faceted glowing crystal spire cluster
        const col = th.crystal || th.accent || '#a78bfa';
        ctx.fillStyle = 'rgba(167, 139, 250, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        const shards = [
          { x: 0, y: 0, w: 5.5, h: 15, rot: 0 },
          { x: -6, y: 3, w: 4, h: 10, rot: -0.45 },
          { x: 6, y: 4, w: 3.8, h: 9, rot: 0.5 },
        ];
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.beginPath();
          ctx.moveTo(0, -sh.h);
          ctx.lineTo(sh.w, 0);
          ctx.lineTo(0, 4);
          ctx.lineTo(-sh.w, 0);
          ctx.closePath();
          cel(ctx, col, '#1e1136', 1.5);
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.moveTo(0, -sh.h + 1);
          ctx.lineTo(sh.w * 0.45, -1);
          ctx.lineTo(0, 1);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'rune_etch': {
        ctx.strokeStyle = th.crystal || th.accent || '#a78bfa';
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-6, -4); ctx.lineTo(6, 4);
        ctx.moveTo(6, -4); ctx.lineTo(-6, 4);
        ctx.moveTo(0, -8); ctx.lineTo(0, 8);
        ctx.stroke();
        break;
      }
      case 'lava_crack': {
        // Glowing magma fissure in basalt/obsidian floor
        ctx.strokeStyle = 'rgba(255, 107, 43, 0.35)';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, -5); ctx.lineTo(-3, 2); ctx.lineTo(5, -3); ctx.lineTo(14, 5);
        ctx.stroke();
        ctx.strokeStyle = '#ff6b2b';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        break;
      }
      case 'chains': {
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * 5, Math.sin(i) * 2.5, 3.6, 2.2, 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'anvil': {
        ctx.fillStyle = 'rgba(5,3,10,0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-11, -3); ctx.lineTo(12, -3); ctx.lineTo(8, 2);
        ctx.lineTo(5, 6); ctx.lineTo(-7, 6); ctx.lineTo(-6, 1);
        ctx.closePath();
        cel(ctx, '#52525b', '#09090b', 1.8);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(-8, -2.5, 16, 2);
        break;
      }
      case 'blood_old': {
        ctx.fillStyle = '#450a0a';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 6.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(8, 4, 2.5, 0, Math.PI * 2);
        ctx.arc(-7, -4, 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'brazier_deco': {
        const assets = ED.assets;
        const bImg = assets && assets.getPropSprite('brazier_deco');
        ctx.fillStyle = 'rgba(255, 138, 42, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        if (bImg) {
          ctx.drawImage(bImg, -16, -20, 32, 32);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          cel(ctx, '#27272a', '#09090b', 1.8);
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, 0, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      default: {
        // Rubble / broken stone chips
        ctx.fillStyle = th.wall || '#3f3f46';
        for (const [rx, ry, rr] of [[-5, 2, 3.5], [4, -2, 3], [0, 4, 2.4]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, rr, 0, Math.PI * 2);
          cel(ctx, th.wall || '#475569', th.mortar || '#09090b', 1.2);
        }
        break;
      }
    }
    ctx.restore();
  }

  // Pre-bake the entire static stone floor, carpets, wall masonry, creeping moss/vines & biome decor once per floor.
  function bakeStaticFloor(dungeon) {
    const assets = ED.assets;
    const tileVer = assets ? assets.tileVersion : 0;
    if (dungeon._staticLayer && dungeon._staticLayerVersion === tileVer) return dungeon._staticLayer;
    if (typeof document === 'undefined') return null;

    const c = dungeon._staticLayer || document.createElement('canvas');
    c.width = GRID_W * TILE;
    c.height = GRID_H * TILE;
    const ctx = c.getContext('2d');
    const th = themeFor(dungeon.depth);
    const biome = th.biome || 'crypt';
    const floorTex = assets ? assets.getTile(biome) : null;
    const wallTex = assets ? assets.getTile('wall') : null;

    // Abyss void background
    ctx.fillStyle = th.mortar;
    ctx.fillRect(0, 0, c.width, c.height);

    // 1) Floor flagstones — hand-inked illustrated seamless 4x4 tile blocks with biome color glazing
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (dungeon.grid[y][x] !== FLOOR) continue;
        const px = x * TILE;
        const py = y * TILE;
        const h = tileHash(x, y, dungeon.depth);
        const h2 = tileHash(x + 17, y + 31, dungeon.depth + 3);

        if (floorTex) {
          const slice = floorTex.naturalWidth / 4;
          const sx = (x % 4) * slice;
          const sy = (y % 4) * slice;
          ctx.drawImage(floorTex, sx, sy, slice, slice, px, py, TILE, TILE);
          // Subtle biome tint glaze for Reliquary (violet-rose) & Throne (obsidian-crimson)
          if (biome === 'reliquary') {
            ctx.fillStyle = 'rgba(134, 48, 168, 0.16)';
            ctx.fillRect(px, py, TILE, TILE);
          } else if (biome === 'throne') {
            ctx.fillStyle = 'rgba(42, 12, 24, 0.22)';
            ctx.fillRect(px, py, TILE, TILE);
          }
          // Micro stone brightness variation so adjacent 4x4 blocks blend organically
          if (h2 < 0.22) {
            ctx.fillStyle = 'rgba(4, 6, 14, 0.11)';
            ctx.fillRect(px, py, TILE, TILE);
          } else if (h2 > 0.80) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.fillRect(px, py, TILE, TILE);
          }
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? th.floorA : th.floorB;
          ctx.fillRect(px, py, TILE, TILE);

          if (h2 < 0.25) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
            ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
          } else if (h2 > 0.78) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
            ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
          }

          ctx.strokeStyle = th.mortar;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

          if (h < 0.32) {
            ctx.fillStyle = biome === 'crystal' ? 'rgba(196, 181, 253, 0.07)' : 'rgba(255, 255, 255, 0.045)';
            ctx.fillRect(px + 2, py + 2, TILE - 4, 2.5);
          }

          if (biome === 'jungle' && h > 0.65 && h < 0.78) {
            ctx.fillStyle = th.moss;
            ctx.globalAlpha = 0.36;
            ctx.fillRect(px + 1, py + TILE - 4, TILE * 0.48, 3);
            ctx.globalAlpha = 1;
          } else if (biome === 'lava' && h > 0.88) {
            ctx.strokeStyle = 'rgba(255, 107, 43, 0.32)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(px + 4, py + TILE - 2);
            ctx.lineTo(px + TILE - 6, py + TILE - 2);
            ctx.stroke();
          } else if (biome === 'crystal' && h > 0.84) {
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.22)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + 6); ctx.lineTo(px + 24, py + 28);
            ctx.stroke();
          }

          if (h > 0.84) {
            ctx.strokeStyle = 'rgba(6, 4, 12, 0.48)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(px + 5 + h * 10, py + 7);
            ctx.lineTo(px + 17, py + 18);
            ctx.lineTo(px + 26, py + 28);
            ctx.stroke();
          }
        }
      }
    }

    // 2) Ceremonial carpet / sanctuary inlays inside major rooms (or bespoke Obsidian Sanctum Cathedral)
    if (dungeon.arenaSpec) {
      drawObsidianSanctumFloor(ctx, dungeon.arenaSpec, th);
    } else {
      for (const room of dungeon.rooms) {
        if (room.w < 6 || room.h < 5) continue;
        const rx = (room.x + 1.35) * TILE;
        const ry = (room.y + 1.35) * TILE;
        const rw = (room.w - 2.7) * TILE;
        const rh = (room.h - 2.7) * TILE;
        const cx = rx + rw / 2;
        const cy = ry + rh / 2;
        const isSpecial = room === dungeon.treasureRoom || room === dungeon.bossRoom || room === dungeon.stairsRoom;

        // Ceremonial ancient tapestry / sanctuary stone inlay (subtle weathered trim so flagstones shine through!)
        ctx.fillStyle = th.rug;
        ctx.globalAlpha = floorTex ? (biome === 'jungle' ? 0.22 : 0.34) : (biome === 'jungle' ? 0.32 : 0.54);
        ctx.fillRect(rx, ry, rw, rh);
        // Subtle recessed ink shadow rim around the woven tapestry
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = 'rgba(5, 4, 12, 0.9)';
        ctx.lineWidth = 3.0;
        ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
        // Weathered antique gold/biome double thread border
        ctx.globalAlpha = isSpecial ? 0.46 : 0.32;
        ctx.strokeStyle = th.rugTrim;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
        ctx.globalAlpha = isSpecial ? 0.26 : 0.18;
        ctx.lineWidth = 1.0;
        ctx.strokeRect(rx + 9, ry + 9, rw - 18, rh - 18);

        // Corner brass corner rivets (quiet architectural grounding)
        ctx.fillStyle = th.rugTrim;
        ctx.globalAlpha = isSpecial ? 0.46 : 0.34;
        for (const [bx, by] of [[rx + 3.5, ry + 3.5], [rx + rw - 9.5, ry + 3.5], [rx + 3.5, ry + rh - 9.5], [rx + rw - 9.5, ry + rh - 9.5]]) {
          ctx.fillRect(bx, by, 6, 6);
        }

        // Concentric inlaid brass/arcane compass medallion in major & special chambers (zero per-frame FPS cost!)
        const medR = Math.min(rw, rh) * (isSpecial ? 0.35 : 0.27);
        if (medR >= 30) {
          ctx.save();
          ctx.strokeStyle = isSpecial ? (th.accent || th.rugTrim) : th.rugTrim;
          ctx.globalAlpha = isSpecial ? 0.40 : 0.24;
          ctx.lineWidth = isSpecial ? 1.8 : 1.3;
          ctx.beginPath();
          ctx.arc(cx, cy, medR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = isSpecial ? 0.28 : 0.17;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(cx, cy, medR * 0.72, 0, Math.PI * 2);
          ctx.stroke();

          // 8-point compass spokes
          for (let sp = 0; sp < 8; sp++) {
            const ang = (sp * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * (medR * 0.36), cy + Math.sin(ang) * (medR * 0.36));
            ctx.lineTo(cx + Math.cos(ang) * medR, cy + Math.sin(ang) * medR);
            ctx.stroke();
          }

          // Center woven diamond emblem
          ctx.beginPath();
          ctx.moveTo(cx, cy - medR * 0.42); ctx.lineTo(cx + medR * 0.42, cy);
          ctx.lineTo(cx, cy + medR * 0.42); ctx.lineTo(cx - medR * 0.42, cy);
          ctx.closePath();
          ctx.globalAlpha = isSpecial ? 0.42 : 0.28;
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }

    // 3) Elevated manhwa walls with 3D south-facing brick masonry, biome overhangs & floor ambient occlusion
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (dungeon.grid[y][x] !== WALL) continue;
        let adj = false;
        for (let dy = -1; dy <= 1 && !adj; dy++) {
          for (let dx = -1; dx <= 1 && !adj; dx++) {
            const ny = y + dy, nx = x + dx;
            if (ny >= 0 && ny < GRID_H && nx >= 0 && nx < GRID_W && dungeon.grid[ny][nx] === FLOOR) {
              adj = true;
            }
          }
        }
        if (!adj) continue;

        const px = x * TILE;
        const py = y * TILE;
        const southFloor = y + 1 < GRID_H && dungeon.grid[y + 1][x] === FLOOR;
        const wh = tileHash(x, y, 41 + dungeon.depth);

        // Top stone cap — deep recessed masonry so raised walls pop unmistakably against walkable floors!
        const capH = southFloor ? Math.round(TILE * 0.36) : TILE;
        if (wallTex) {
          const wSlice = wallTex.naturalWidth / 4;
          const wsx = (x % 4) * wSlice;
          const wsy = (y % 4) * wSlice;
          ctx.drawImage(wallTex, wsx, wsy, wSlice, southFloor ? wSlice * 0.38 : wSlice, px, py, TILE, capH);
          ctx.fillStyle = southFloor ? 'rgba(6, 7, 16, 0.70)' : 'rgba(5, 6, 14, 0.78)';
          ctx.fillRect(px, py, TILE, capH);
        } else {
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px, py, TILE, capH);
        }
        ctx.fillStyle = 'rgba(200, 215, 250, 0.08)';
        ctx.fillRect(px + 1, py + 1, TILE - 2, 1.5);

        if (southFloor) {
          const faceY = py + capH;
          const faceH = TILE - capH;
          // South masonry face — hand-inked rune-etched ashlar stone matching Title Keyart!
          if (wallTex) {
            const wSlice = wallTex.naturalWidth / 4;
            const wsx = ((x + 1) % 4) * wSlice;
            const wsy = ((y * 2 + 1) % 4) * wSlice;
            ctx.drawImage(wallTex, wsx, wsy, wSlice, wSlice * 0.68, px, faceY, TILE, faceH);
            // Subtle biome glaze so Jungle/Lava/Crystal/Reliquary walls harmonize with floor palette
            if (biome === 'jungle') {
              ctx.fillStyle = 'rgba(22, 78, 45, 0.24)';
              ctx.fillRect(px, faceY, TILE, faceH);
            } else if (biome === 'lava' || biome === 'throne') {
              ctx.fillStyle = 'rgba(92, 22, 16, 0.28)';
              ctx.fillRect(px, faceY, TILE, faceH);
            } else if (biome === 'reliquary') {
              ctx.fillStyle = 'rgba(88, 28, 135, 0.20)';
              ctx.fillRect(px, faceY, TILE, faceH);
            }
          } else {
            ctx.fillStyle = th.wall;
            ctx.fillRect(px, faceY, TILE, faceH);
            ctx.strokeStyle = 'rgba(6, 4, 12, 0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py + TILE * 0.72); ctx.lineTo(px + TILE, py + TILE * 0.72);
            ctx.moveTo(px + TILE * 0.5, py + TILE * 0.45); ctx.lineTo(px + TILE * 0.5, py + TILE * 0.72);
            ctx.moveTo(px + TILE * 0.25, py + TILE * 0.72); ctx.lineTo(px + TILE * 0.25, py + TILE);
            ctx.stroke();
          }

          // Deep 2.5D wall-to-floor ambient occlusion shadow onto walkable flagstones below
          const aoGrad = ctx.createLinearGradient(px, py + TILE, px, py + TILE + 15);
          aoGrad.addColorStop(0, 'rgba(4, 3, 10, 0.68)');
          aoGrad.addColorStop(1, 'rgba(4, 3, 10, 0)');
          ctx.fillStyle = aoGrad;
          ctx.fillRect(px, py + TILE, TILE, 15);

          // Crisp stone cornice rim highlight + dark ink base seam
          ctx.fillStyle = 'rgba(210, 224, 255, 0.22)';
          ctx.fillRect(px, faceY, TILE, 2);
          ctx.fillStyle = th.mortar;
          ctx.fillRect(px, faceY - 2, TILE, 2);
          ctx.fillRect(px, py + TILE - 2, TILE, 2.5);

          // Biome-native wall hangings: organic rounded moss tufts in Crypt & Jungle, crystal veins in Crystal, ember veins in Lava
          if ((biome === 'jungle' || (biome === 'crypt' && wh > 0.68)) && wh > 0.38) {
            const mx = px + 6 + Math.round(wh * 14);
            const my = faceY + 2;
            ctx.fillStyle = 'rgba(6, 10, 8, 0.45)';
            ctx.beginPath();
            ctx.ellipse(mx + 2, my + 4.5, 6.5, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = th.moss;
            ctx.globalAlpha = biome === 'jungle' ? 0.68 : 0.54;
            ctx.beginPath();
            ctx.arc(mx, my + 2, 4.2, 0, Math.PI * 2);
            ctx.arc(mx + 4.8, my + 3.2, 3.3, 0, Math.PI * 2);
            ctx.arc(mx - 3.6, my + 3.0, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = th.mossHi || '#4fa376';
            ctx.globalAlpha = 0.28;
            ctx.beginPath();
            ctx.arc(mx - 0.8, my + 1.2, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (biome === 'crystal' && wh > 0.68) {
            ctx.fillStyle = th.crystal || '#38bdf8';
            ctx.globalAlpha = 0.72;
            ctx.beginPath();
            ctx.moveTo(px + 18, py + TILE * 0.5);
            ctx.lineTo(px + 22, py + TILE * 0.78);
            ctx.lineTo(px + 14, py + TILE * 0.82);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (biome === 'lava' && wh > 0.72) {
            ctx.strokeStyle = '#ff6b2b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(px + 10, py + TILE * 0.52);
            ctx.lineTo(px + 16, py + TILE * 0.78);
            ctx.lineTo(px + 14, py + TILE - 2);
            ctx.stroke();
          }

          // Ornate Hanging Guild Banner with Gold Crossbar & Glowing Lantern Crest on south wall faces
          const bh = tileHash(x, y, 77);
          const uninterrupted = x > 2 && x < GRID_W - 2 && dungeon.grid[y][x - 1] === WALL && dungeon.grid[y][x + 1] === WALL;
          if (bh > 0.84 && uninterrupted) {
            // Metallic top mounting rod
            ctx.fillStyle = '#d4a348';
            ctx.fillRect(px + 6, py + 11, 24, 3);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(px + 6, py + 11, 24, 1);

            // Tapestry pennant body
            ctx.fillStyle = th.banner;
            ctx.beginPath();
            ctx.moveTo(px + 8, py + 14);
            ctx.lineTo(px + 28, py + 14);
            ctx.lineTo(px + 28, py + 35);
            ctx.lineTo(px + 18, py + 29);
            ctx.lineTo(px + 8, py + 35);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = th.rugTrim;
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Golden Lantern Crest diamond embroidered in center
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.moveTo(px + 18, py + 17.5);
            ctx.lineTo(px + 22, py + 22.5);
            ctx.lineTo(px + 18, py + 27);
            ctx.lineTo(px + 14, py + 22.5);
            ctx.closePath();
            ctx.fill();
          } else if (bh < 0.16 && uninterrupted) {
            // Carved Architectural Stone Pilaster with Glowing Biome Rune Diamond
            ctx.fillStyle = th.wallTop;
            ctx.fillRect(px + 11, py + 13, 14, 23);
            ctx.strokeStyle = 'rgba(6, 4, 12, 0.72)';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(px + 11.5, py + 13.5, 13, 22);
            // Glowing recessed rune gem
            const gemCol = th.crystal || th.accent || '#38bdf8';
            ctx.fillStyle = gemCol;
            ctx.beginPath();
            ctx.moveTo(px + 18, py + 18);
            ctx.lineTo(px + 21.5, py + 23.5);
            ctx.lineTo(px + 18, py + 29);
            ctx.lineTo(px + 14.5, py + 23.5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px + 17.2, py + 21.5, 1.6, 3.2);
          }
        }
        // 2.5D East/West & North perimeter wall-to-floor ambient occlusion + crisp cornice bevels
        if (x + 1 < GRID_W && dungeon.grid[y][x + 1] === FLOOR) {
          const eAo = ctx.createLinearGradient(px + TILE, py, px + TILE + 11, py);
          eAo.addColorStop(0, 'rgba(4, 3, 12, 0.52)');
          eAo.addColorStop(1, 'rgba(4, 3, 12, 0)');
          ctx.fillStyle = eAo;
          ctx.fillRect(px + TILE, py, 11, TILE);
          ctx.fillStyle = 'rgba(210, 224, 255, 0.14)';
          ctx.fillRect(px + TILE - 2, py, 1.5, capH);
        }
        if (x - 1 >= 0 && dungeon.grid[y][x - 1] === FLOOR) {
          const wAo = ctx.createLinearGradient(px, py, px - 11, py);
          wAo.addColorStop(0, 'rgba(4, 3, 12, 0.52)');
          wAo.addColorStop(1, 'rgba(4, 3, 12, 0)');
          ctx.fillStyle = wAo;
          ctx.fillRect(px - 11, py, 11, TILE);
          ctx.fillStyle = 'rgba(210, 224, 255, 0.14)';
          ctx.fillRect(px + 0.5, py, 1.5, capH);
        }
        if (y - 1 >= 0 && dungeon.grid[y - 1][x] === FLOOR) {
          const nAo = ctx.createLinearGradient(px, py, px, py - 8);
          nAo.addColorStop(0, 'rgba(4, 3, 12, 0.42)');
          nAo.addColorStop(1, 'rgba(4, 3, 12, 0)');
          ctx.fillStyle = nAo;
          ctx.fillRect(px, py - 8, TILE, 8);
        }
        // Wall block border
        ctx.strokeStyle = th.mortar;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      }
    }

    // 4) Bake rich biome environmental storytelling decor onto the static floor layer (zero per-frame draw cost!)
    if (dungeon.decor && dungeon.decor.length) {
      for (const dec of dungeon.decor) {
        drawDecorItem(ctx, dec, th);
      }
    }

    // 5) Re-stamp Obsidian Sanctum gilded pillar sockets cleanly on top of walls
    if (dungeon.arenaSpec && dungeon.arenaSpec.pillars) {
      for (const pl of dungeon.arenaSpec.pillars) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.52)';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(pl.tx * TILE - 3, pl.ty * TILE - 3, TILE + 6, TILE + 6);
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(pl.tx * TILE - 7, pl.ty * TILE - 7, TILE + 14, TILE + 14);
        ctx.restore();
      }
    }

    dungeon._staticLayer = c;
    dungeon._staticLayerVersion = tileVer;
    return c;
  }

  // Bespoke Obsidian Sanctum Cathedral Floor Baker (Throne Dais, Royal Runner, Celestial Lantern Seal)
  function drawObsidianSanctumFloor(ctx, spec, th) {
    ctx.save();

    // A) Royal Crimson-and-Gold Carpet Runner stretching from South Entrance to Throne Dais
    if (spec.aisleRunner) {
      const r = spec.aisleRunner;
      ctx.fillStyle = '#4c0c1b';
      ctx.globalAlpha = 0.86;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Gold double filigree side borders
      ctx.fillStyle = '#d4a348';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(r.x + 5, r.y, 4, r.h);
      ctx.fillRect(r.x + r.w - 9, r.y, 4, r.h);
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(r.x + 12, r.y, 1.5, r.h);
      ctx.fillRect(r.x + r.w - 13.5, r.y, 1.5, r.h);

      // Periodic woven golden diamond medallions along the runner
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 1;
      for (let yy = r.y + 42; yy < r.y + r.h - 32; yy += 64) {
        const cx = r.x + r.w / 2;
        ctx.beginPath();
        ctx.moveTo(cx, yy - 16);
        ctx.lineTo(cx + 22, yy);
        ctx.lineTo(cx, yy + 16);
        ctx.lineTo(cx - 22, yy);
        ctx.closePath();
        ctx.stroke();
      }
      // Golden fringe tassels on south edge
      ctx.fillStyle = '#ffd166';
      for (let tx = r.x + 4; tx < r.x + r.w - 4; tx += 7) {
        ctx.fillRect(tx, r.y + r.h, 3, 7);
      }
    }

    // B) Monumental Celestial Lantern Seal inlaid into the central sanctum floor
    if (spec.lanternSeal) {
      const cx = spec.lanternSeal.cx !== undefined ? spec.lanternSeal.cx : spec.lanternSeal.x;
      const cy = spec.lanternSeal.cy !== undefined ? spec.lanternSeal.cy : spec.lanternSeal.y;
      const r = spec.lanternSeal.r;
      ctx.save();
      ctx.translate(cx, cy);

      // Dark polished obsidian circular medallion
      ctx.fillStyle = 'rgba(12, 8, 22, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
      ctx.fill();

      // Concentric gold and crimson inlay rings
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // 8-point Celestial Lantern Compass Star
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const major = i % 2 === 0;
        const len = major ? r - 6 : r * 0.76;
        const w = major ? 12 : 7;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(w, -r * 0.22);
        ctx.lineTo(0, 0);
        ctx.lineTo(-w, -r * 0.22);
        ctx.closePath();
        ctx.fillStyle = major ? 'rgba(212, 163, 72, 0.28)' : 'rgba(185, 28, 28, 0.24)';
        ctx.fill();
        ctx.strokeStyle = major ? 'rgba(255, 209, 102, 0.6)' : 'rgba(248, 113, 113, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // 24 outer zodiacal rune ticks
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.46)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 11), Math.sin(a) * (r - 11));
        ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
        ctx.stroke();
      }

      // Central Lantern Emblem
      ctx.beginPath();
      ctx.moveTo(0, -24); ctx.lineTo(16, 0); ctx.lineTo(0, 24); ctx.lineTo(-16, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 138, 42, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // C) Elevated Northern Iron Throne Dais with 3 stepped tiers & Gothic Sovereign Throne
    if (spec.throneDais) {
      const d = spec.throneDais;
      // 3 Stepped Obsidian-and-Gold Tiers
      const tiers = [
        { pad: 0, fill: '#191426', trim: '#854d0e' },
        { pad: 14, fill: '#221b33', trim: '#ca8a04' },
        { pad: 28, fill: '#2b213f', trim: '#ffd166' },
      ];
      for (const t of tiers) {
        const x = d.x + t.pad;
        const y = d.y + t.pad * 0.45;
        const w = d.w - t.pad * 2;
        const h = d.h - t.pad * 0.9;
        ctx.fillStyle = t.fill;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = t.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        // Step drop shadow on south edge
        ctx.fillStyle = 'rgba(4, 2, 10, 0.48)';
        ctx.fillRect(x, y + h, w, 5);
      }

      // Flanking crimson velvet banners on the dais
      for (const sx of [d.cx - 88, d.cx + 88]) {
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(sx - 12, d.y + 8, 24, 52);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(sx - 12, d.y + 8, 24, 52);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(sx, d.y + 20); ctx.lineTo(sx + 6, d.y + 32); ctx.lineTo(sx, d.y + 44); ctx.lineTo(sx - 6, d.y + 32);
        ctx.closePath();
        ctx.fill();
      }

      // High-backed Gothic Iron & Gold Sovereign Throne at the north center
      const tx = d.cx;
      const ty = d.y + 36;
      // Throne shadow
      ctx.fillStyle = 'rgba(4, 2, 10, 0.6)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 20, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Jagged iron crown backrest
      ctx.beginPath();
      ctx.moveTo(tx - 26, ty + 16);
      ctx.lineTo(tx - 30, ty - 14);
      ctx.lineTo(tx - 18, ty - 28);
      ctx.lineTo(tx - 10, ty - 16);
      ctx.lineTo(tx, ty - 34);
      ctx.lineTo(tx + 10, ty - 16);
      ctx.lineTo(tx + 18, ty - 28);
      ctx.lineTo(tx + 30, ty - 14);
      ctx.lineTo(tx + 26, ty + 16);
      ctx.closePath();
      cel(ctx, '#1e1b2e', '#090710', 2.4);
      // Crimson velvet cushion + gilded armrests
      roundRect(ctx, tx - 18, ty - 2, 36, 18, 4);
      cel(ctx, '#991b1b', '#1a0505', 1.8);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(tx - 24, ty - 4, 7, 22);
      ctx.fillRect(tx + 17, ty - 4, 7, 22);
      // Glowing ember gem inset in backrest
      ctx.beginPath();
      ctx.moveTo(tx, ty - 22); ctx.lineTo(tx + 5, ty - 14); ctx.lineTo(tx, ty - 6); ctx.lineTo(tx - 5, ty - 14);
      ctx.closePath();
      cel(ctx, '#ff6b2b', '#2b0905', 1.2);
    }

    ctx.restore();
  }

  // Interactive Obsidian Sanctum Lantern Conduit Pylon (grants THE WARDEN Aegis Ward while lit!)
  function drawConduitPylon(ctx, pylon, warden, time) {
    if (!pylon) return;
    const { x, y, lit, destroyed, hp, maxHp, hitFlash } = pylon;

    // Crackling energy tether beam from lit pylon straight to THE WARDEN
    if (lit && !destroyed && warden && warden.hp > 0) {
      ctx.save();
      const pulse = 0.65 + Math.sin(time * 14 + x) * 0.25;
      const sx = x, sy = y - 22;
      const ex = warden.x, ey = warden.y - 6;
      const mx = (sx + ex) * 0.5 + Math.sin(time * 18 + y) * 14;
      const my = (sy + ey) * 0.5 + Math.cos(time * 15 + x) * 14;

      // Outer golden-crimson conduit ribbon
      ctx.strokeStyle = `rgba(255, 138, 42, ${0.42 * pulse})`;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      // Core hot plasma beam
      ctx.strokeStyle = `rgba(255, 243, 196, ${0.88 * pulse})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
      ctx.restore();
    }

    dropShadow(ctx, x, y + 14, 18, 8, 0.45);

    ctx.save();
    ctx.translate(x, y);

    if (destroyed) {
      // Shattered obsidian base rubble
      roundRect(ctx, -15, 2, 30, 12, 3);
      cel(ctx, '#272335', '#090710', 2);
      ctx.fillStyle = '#3f3852';
      ctx.beginPath();
      ctx.moveTo(-10, 4); ctx.lineTo(-4, -5); ctx.lineTo(4, 1); ctx.lineTo(10, -3); ctx.lineTo(12, 6); ctx.lineTo(-10, 6);
      ctx.closePath();
      cel(ctx, '#3f3852', '#090710', 1.5);
      ctx.restore();
      return;
    }

    if (lit) {
      drawGlow(ctx, 0, -14, 48, '#ff9a3c', 0.42 + Math.sin(time * 8) * 0.1);
      runeCircle(ctx, 0, 12, 26, '#ffd166', time * 1.9, 0.72);
    }

    // Stepped obsidian plinth
    roundRect(ctx, -16, 4, 32, 11, 3);
    cel(ctx, hitFlash > 0 ? '#ffffff' : '#262038', '#090710', 2.2);

    // Tall carved obelisk shaft
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.lineTo(-8, -22);
    ctx.lineTo(0, -30);
    ctx.lineTo(8, -22);
    ctx.lineTo(11, 5);
    ctx.closePath();
    cel(ctx, hitFlash > 0 ? '#fffbeb' : (lit ? '#3d284d' : '#2e2742'), '#090710', 2.2);

    // Gilded metal cradle arms
    ctx.strokeStyle = lit ? '#ffd166' : '#64748b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -12); ctx.lineTo(-13, -24);
    ctx.moveTo(10, -12); ctx.lineTo(13, -24);
    ctx.stroke();

    // Floating Lantern Crystal
    const bob = lit ? Math.sin(time * 6 + x) * 3.5 : 0;
    ctx.beginPath();
    ctx.moveTo(0, -39 + bob);
    ctx.lineTo(8, -26 + bob);
    ctx.lineTo(0, -14 + bob);
    ctx.lineTo(-8, -26 + bob);
    ctx.closePath();
    cel(ctx, lit ? '#ffd166' : '#475569', '#140b06', 1.8);
    if (lit) {
      drawSpecularGlint(ctx, 0, -27 + bob, 6, '#ffffff', 0.92);
    }

    // Compact Pylon HP bar while lit (and readable even at full HP so players know it's smashable!)
    if (lit && maxHp > 0) {
      const bw = 36;
      const ratio = Math.max(0, Math.min(1, hp / maxHp));
      ctx.fillStyle = 'rgba(8, 6, 16, 0.88)';
      ctx.fillRect(-bw / 2 - 1, -49, bw + 2, 6);
      ctx.fillStyle = ratio > 0.45 ? '#ffd166' : '#fb7185';
      ctx.fillRect(-bw / 2, -48, bw * ratio, 4);
    }

    ctx.restore();
  }

  // Telegraphed Obsidian Sanctum Ground Hazards: Molten Ember Pillars & Phase III Eclipse Cross-Fissures
  function drawWardenHazards(ctx, warden, time) {
    if (!warden || warden.hp <= 0) return;

    // 1) Telegraphed Molten Ember Pillars
    if (warden.emberPillars && warden.emberPillars.length) {
      for (const ep of warden.emberPillars) {
        const prog = Math.max(0, Math.min(1, 1 - ep.timer / Math.max(0.01, ep.maxTimer || 1.15)));
        ctx.save();
        ctx.translate(ep.x, ep.y);
        // Dark scorch warning circle
        ctx.fillStyle = `rgba(185, 28, 28, ${0.18 + prog * 0.34})`;
        ctx.beginPath();
        ctx.arc(0, 0, ep.r, 0, Math.PI * 2);
        ctx.fill();
        // Expanding inner detonation ring
        ctx.fillStyle = `rgba(255, 138, 42, ${0.22 + prog * 0.45})`;
        ctx.beginPath();
        ctx.arc(0, 0, ep.r * prog, 0, Math.PI * 2);
        ctx.fill();
        // Crisp outer danger perimeter
        ctx.strokeStyle = prog > 0.78 ? '#fffbeb' : '#ff6b2b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, ep.r, 0, Math.PI * 2);
        ctx.stroke();
        // Rotating rune cross inside
        ctx.rotate(time * 2.4);
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-ep.r * 0.55, 0); ctx.lineTo(ep.r * 0.55, 0);
        ctx.moveTo(0, -ep.r * 0.55); ctx.lineTo(0, ep.r * 0.55);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2) Telegraphed Phase III Abyssal Eclipse Cross-Fissures
    if (warden.eclipseBeams && warden.eclipseBeams.length) {
      for (const eb of warden.eclipseBeams) {
        const prog = Math.max(0, Math.min(1, 1 - eb.timer / Math.max(0.01, eb.maxTimer || 1.15)));
        const halfW = eb.halfW || 24;
        const len = eb.len || 520;
        ctx.save();
        ctx.translate(eb.cx, eb.cy);
        ctx.rotate(eb.angle);
        // Outer violet-crimson danger lane
        ctx.fillStyle = `rgba(147, 51, 234, ${0.18 + prog * 0.3})`;
        ctx.fillRect(-len, -halfW, len * 2, halfW * 2);
        // Inner filling incandescent stripe
        const innerW = halfW * prog;
        ctx.fillStyle = `rgba(244, 63, 94, ${0.28 + prog * 0.52})`;
        ctx.fillRect(-len, -innerW, len * 2, innerW * 2);
        // Crisp boundary rails
        ctx.strokeStyle = prog > 0.8 ? '#fdf4ff' : '#e879f9';
        ctx.lineWidth = 2;
        ctx.strokeRect(-len, -halfW, len * 2, halfW * 2);
        ctx.restore();
      }
    }
  }

  // Dynamic portal stairs (locked purple seal vs unlocked golden descent vortex).
  function drawStairs(ctx, dungeon, hasKey, time) {
    if (!dungeon.stairs) return;
    const x = (dungeon.stairs.x + 0.5) * TILE;
    const y = (dungeon.stairs.y + 0.5) * TILE;
    const col = hasKey ? '#ffd166' : '#a78bfa';

    drawGlow(ctx, x, y, hasKey ? 56 : 38, col, hasKey ? 0.36 : 0.22);
    runeCircle(ctx, x, y + 4, 28, col, time * (hasKey ? 1.8 : 0.6), 0.55);

    ctx.save();
    ctx.translate(x, y);
    roundRect(ctx, -20, -18, 40, 36, 8);
    cel(ctx, '#161124', '#0b0815', 2.4);

    // Stone steps descending into glow
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#322b4a' : '#241f38';
      ctx.fillRect(-15 + i * 2, -13 + i * 7, 30 - i * 4, 6);
    }

    if (!hasKey) {
      roundRect(ctx, -7, -2, 14, 11, 3);
      cel(ctx, '#cfa855', '#1a1004', 1.8);
      ctx.beginPath();
      ctx.arc(0, -2, 4.5, Math.PI, 0);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      drawGlow(ctx, 0, 0, 26, '#ffd166', 0.45 + Math.sin(time * 5) * 0.12);
      drawSpecularGlint(ctx, 0, -4, 7 + Math.sin(time * 6) * 2, '#fffbeb', 0.9);
    }
    ctx.restore();
  }

  function drawTorches(ctx, dungeon, time, view, ignoreFog = false) {
    const exp = dungeon.explored;
    const th = themeFor(dungeon.depth);
    const outer = th.biome === 'crystal' ? '#a78bfa' : th.biome === 'jungle' ? '#4ade80' : '#ff9a3c';
    const inner = th.biome === 'crystal' ? '#f5f3ff' : th.biome === 'jungle' ? '#ecfccb' : '#fff6cc';
    for (const t of dungeon.torches) {
      if (!ignoreFog && exp) {
        const seen = (exp[t.y] && exp[t.y][t.x]) || (exp[t.y + 1] && exp[t.y + 1][t.x]);
        if (!seen) continue;
      }
      const tx = (t.x + 0.5) * TILE;
      const ty = (t.y + 0.72) * TILE;
      if (tx < view.x0 - 80 || tx > view.x1 + 80 || ty < view.y0 - 80 || ty > view.y1 + 80) continue;
      const flick = 0.88 + Math.sin(time * 13 + t.phase) * 0.12;
      // Warm stone wall reflection spill behind wrought-iron sconce
      drawGlow(ctx, tx, ty - 2, 26 * flick, outer, 0.34);
      // Wrought-iron bracket & brazier cup mounted into south masonry
      ctx.fillStyle = '#0e0a18';
      ctx.fillRect(tx - 4.5, ty - 3, 9, 4);
      ctx.fillStyle = '#3f3652';
      ctx.fillRect(tx - 3.5, ty - 2, 7, 3);
      ctx.fillStyle = '#241e32';
      ctx.fillRect(tx - 2, ty + 1, 4, 7);
      ctx.fillStyle = '#d4a348';
      ctx.fillRect(tx - 4.5, ty - 3.5, 9, 1.5);
      // Animated layered flame
      drawFlame(ctx, tx, ty - 3, 0.82 * flick, time + t.phase, outer, inner);
    }
  }

  function drawTrap(ctx, trap, time) {
    if (trap.disarmed) return;
    ctx.save();
    ctx.translate(trap.x, trap.y);
    const active = trap.cooldown > 0;
    if (trap.kind === 'spike') {
      roundRect(ctx, -14, -14, 28, 28, 4);
      cel(ctx, '#262135', '#0d0917', 1.6);
      for (const [sx, sy] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
        ctx.fillStyle = active ? '#e2e8f0' : '#64748b';
        ctx.beginPath();
        ctx.moveTo(sx, sy - (active ? 8 : 3));
        ctx.lineTo(sx + 3.5, sy + 3);
        ctx.lineTo(sx - 3.5, sy + 3);
        ctx.closePath();
        ctx.fill();
      }
    } else if (trap.kind === 'frost') {
      runeCircle(ctx, 0, 2, 18, '#67e8f9', time * 1.2, active ? 0.8 : 0.45);
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      roundRect(ctx, -13, -13, 26, 26, 5);
      cel(ctx, active ? '#7f1d1d' : '#3a2b36', '#0d0917', 1.6);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawProp(ctx, prop, time, nearPlayer, lightX, lightY) {
    if (prop.broken) return;
    const { x, y, kind } = prop;
    directionalShadow(ctx, x, y + 10, lightX, lightY, prop.radius * 0.95, prop.radius * 0.42);
    ctx.save();
    ctx.translate(x, y);

    const assets = ED.assets;
    const pSprite = assets ? assets.getPropSprite(kind) : null;

    if (kind === 'barrel') {
      if (pSprite) {
        ctx.drawImage(pSprite, -18, -22, 36, 36);
      } else {
        roundRect(ctx, -11, -13, 22, 24, 6);
        cel(ctx, '#8c5a32', '#170d07', 2.2);
        ctx.fillStyle = 'rgba(255,230,190,0.22)';
        ctx.fillRect(-7, -11, 4, 20);
        ctx.fillStyle = '#57361d';
        ctx.fillRect(-10, -5, 20, 3);
        ctx.fillRect(-10, 4, 20, 3);
        ctx.fillStyle = '#cfa855';
        ctx.fillRect(-10, -6, 20, 1.5);
      }
    } else if (kind === 'urn') {
      // Hand-inked ceramic funerary urn with gilded rim, cel shading & ancient glaze glint
      ctx.beginPath();
      ctx.ellipse(0, 3, 10.5, 11.5, 0, 0, Math.PI * 2);
      cel(ctx, '#4c3f6e', '#100b1c', 2.2);
      // Right-side shadow crescent
      ctx.fillStyle = 'rgba(10, 6, 20, 0.38)';
      ctx.beginPath();
      ctx.ellipse(3.5, 3.5, 6.5, 9.8, 0.1, -1.1, 1.4);
      ctx.fill();
      // Decorative gilded band
      ctx.strokeStyle = '#c89e4a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-9.5, 1); ctx.quadraticCurveTo(0, 4.2, 9.5, 1);
      ctx.stroke();
      // Ceramic highlight
      ctx.fillStyle = 'rgba(220, 210, 255, 0.24)';
      ctx.beginPath();
      ctx.ellipse(-4.2, -1.2, 2.4, 5.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      // Flared urn neck & mouth
      ctx.beginPath();
      ctx.ellipse(0, -9.5, 7.2, 3.0, 0, 0, Math.PI * 2);
      cel(ctx, '#73619c', '#100b1c', 1.8);
      ctx.fillStyle = '#140d24';
      ctx.beginPath();
      ctx.ellipse(0, -9.5, 4.5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'chest') {
      if (!prop.opened) drawGlow(ctx, 0, 0, 34, '#ffd166', 0.30);
      if (pSprite) {
        if (prop.opened) ctx.globalAlpha = 0.56;
        ctx.drawImage(pSprite, -22, -25, 44, 44);
        ctx.globalAlpha = 1;
      } else {
        roundRect(ctx, -15, -11, 30, 21, 4);
        cel(ctx, prop.opened ? '#423020' : '#9a6526', '#160d05', 2.2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-15, -3, 30, 3);
        roundRect(ctx, -3, -5, 6, 7, 1.5);
        cel(ctx, '#ffd166', '#160d05', 1.4);
      }
      if (!prop.opened && Math.sin(time * 3 + x) > 0.4) {
        drawSpecularGlint(ctx, 9, -8, 5.2, '#fffbeb', 0.9);
      }
    } else if (kind === 'shrine') {
      const col = prop.used ? '#64748b' : '#5eead4';
      if (!prop.used) {
        drawGlow(ctx, 0, -6, 42, col, 0.38);
        runeCircle(ctx, 0, 12, 26, col, time, 0.56);
      }
      if (pSprite) {
        if (prop.used) ctx.globalAlpha = 0.52;
        ctx.drawImage(pSprite, -24, -34, 48, 48);
        ctx.globalAlpha = 1;
      } else {
        roundRect(ctx, -13, 2, 26, 10, 3);
        cel(ctx, '#475569', '#0d0917', 2);
        ctx.beginPath();
        ctx.moveTo(0, -24); ctx.lineTo(10, -4); ctx.lineTo(0, 4); ctx.lineTo(-10, -4);
        ctx.closePath();
        cel(ctx, col, '#0d0917', 2);
      }
      if (!prop.used) drawSpecularGlint(ctx, -1, -14, 4.8, '#ffffff', 0.85);
    } else if (kind === 'merchant') {
      drawGlow(ctx, 0, -4, 42, '#ffd166', 0.26);
      roundRect(ctx, -20, -22, 40, 14, 4);
      cel(ctx, '#7e22ce', '#12081e', 2.2);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-19, -11, 38, 3);
      ctx.beginPath();
      ctx.arc(0, -2, 9, 0, Math.PI * 2);
      cel(ctx, '#312e81', '#0d0917', 2);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-4, -3, 3, 2.5);
      ctx.fillRect(2, -3, 3, 2.5);
      roundRect(ctx, -18, 4, 36, 10, 3);
      cel(ctx, '#7c4a21', '#140b05', 2);
    } else if (kind === 'checkpoint') {
      if (prop.activated) drawGlow(ctx, 0, -6, 38, '#ff9a3c', 0.36);
      if (pSprite) {
        if (!prop.activated) ctx.globalAlpha = 0.62;
        ctx.drawImage(pSprite, -21, -28, 42, 42);
        ctx.globalAlpha = 1;
        if (prop.activated) drawFlame(ctx, 0, -14, 0.72, time, '#ff9a3c', '#fff7cc');
      } else {
        const col = prop.activated ? '#ffd166' : '#94a3b8';
        roundRect(ctx, -11, 2, 22, 10, 3);
        cel(ctx, '#475569', '#0d0917', 2);
        roundRect(ctx, -7, -14, 14, 16, 4);
        cel(ctx, '#29223c', '#0d0917', 2);
        if (prop.activated) {
          drawFlame(ctx, 0, -4, 0.85, time, '#ff9a3c', '#fff7cc');
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (kind === 'cage') {
      roundRect(ctx, -16, -16, 32, 30, 5);
      cel(ctx, '#1e1b2e', '#090710', 2.2);
      if (!prop.opened) {
        ctx.beginPath();
        ctx.arc(0, -3, 6.5, 0, Math.PI * 2);
        cel(ctx, '#fde68a', '#160d05', 1.6);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.2;
        for (const bx of [-10, -4, 4, 10]) {
          ctx.beginPath();
          ctx.moveTo(bx, -15); ctx.lineTo(bx, 13);
          ctx.stroke();
        }
      }
    }

    ctx.restore();

    if (nearPlayer && (kind === 'chest' && !prop.opened || kind === 'shrine' && !prop.used ||
        kind === 'merchant' || kind === 'checkpoint' && !prop.activated || kind === 'cage' && !prop.opened)) {
      drawKeyBadge(ctx, x, y - 28, 'E', '#ffd166');
    }
  }

  function drawObstacle(ctx, ob, time, nearPlayer, lightX, lightY) {
    if (ob.resolved) return;
    const { x, y, kind } = ob;
    directionalShadow(ctx, x, y + 12, lightX, lightY, 20, 9);
    ctx.save();
    ctx.translate(x, y);

    if (kind === 'boulder') {
      // Hand-inked faceted dungeon boulder with sunlit ridge, shadow planes & fissure lines
      ctx.beginPath();
      ctx.moveTo(-16, 8); ctx.lineTo(-17, -5); ctx.lineTo(-7, -16);
      ctx.lineTo(10, -14); ctx.lineTo(17, 0); ctx.lineTo(10, 11); ctx.lineTo(-8, 12);
      ctx.closePath();
      cel(ctx, '#4b5563', '#0b0814', 2.3);
      // Warm-cool top bevel facet
      ctx.fillStyle = '#6b778a';
      ctx.beginPath();
      ctx.moveTo(-14, -4); ctx.lineTo(-6, -14); ctx.lineTo(9, -12); ctx.lineTo(4, -2); ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      // Deep underside shadow facet
      ctx.fillStyle = 'rgba(10, 8, 20, 0.42)';
      ctx.beginPath();
      ctx.moveTo(4, -2); ctx.lineTo(16, 0); ctx.lineTo(9, 10); ctx.lineTo(-8, 11); ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      // Chiseled fracture & subtle edge highlight
      ctx.strokeStyle = 'rgba(12, 9, 20, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, 0); ctx.lineTo(2, -4); ctx.lineTo(9, 5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.38)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-12, -5); ctx.lineTo(-6, -13); ctx.lineTo(7, -11);
      ctx.stroke();
    } else if (kind === 'locked_chest') {
      drawGlow(ctx, 0, 0, 36, '#c084fc', 0.34);
      const lcImg = ED.assets && ED.assets.getPropSprite('locked_chest');
      if (lcImg) {
        ctx.drawImage(lcImg, -23, -26, 46, 46);
      } else {
        roundRect(ctx, -16, -12, 32, 22, 4);
        cel(ctx, '#4c1d95', '#0e071a', 2.4);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-15, -2, 30, 3);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-3.5, -5, 7, 8);
      }
      drawSpecularGlint(ctx, 9, -8, 5, '#f5d0fe', 0.9);
    } else if (kind === 'rune_seal') {
      // Hand-inked carved obsidian runestone obelisk on stepped stone plinth with bevel shading & pulsing glyph!
      const pulse = 0.75 + Math.sin(time * 3.6 + x) * 0.25;
      drawGlow(ctx, 0, -6, 36, '#a855f7', 0.32 * pulse);
      runeCircle(ctx, 0, 11, 21, '#b79cff', time * 1.1, 0.42);
      // Stepped ancient plinth base
      roundRect(ctx, -14, 6, 28, 8, 2.5);
      cel(ctx, '#312b42', '#090710', 2.0);
      ctx.fillStyle = 'rgba(180, 195, 230, 0.16)';
      ctx.fillRect(-12, 7, 24, 2);
      // Carved stone obelisk body
      ctx.beginPath();
      ctx.moveTo(-10.5, 8); ctx.lineTo(-8.5, -18); ctx.lineTo(0, -27); ctx.lineTo(8.5, -18); ctx.lineTo(10.5, 8);
      ctx.closePath();
      cel(ctx, '#38304d', '#090710', 2.2);
      // Left lit bevel facet + right shaded facet
      ctx.fillStyle = '#50466b';
      ctx.beginPath();
      ctx.moveTo(-9, 7); ctx.lineTo(-7.2, -17.5); ctx.lineTo(0, -25.5); ctx.lineTo(0, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(9, 6, 18, 0.36)';
      ctx.beginPath();
      ctx.moveTo(0, -25.5); ctx.lineTo(7.5, -17.5); ctx.lineTo(9.2, 7); ctx.lineTo(0, 7);
      ctx.closePath();
      ctx.fill();
      // Subtle weathered cracks
      ctx.strokeStyle = 'rgba(8, 6, 16, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-8, -4); ctx.lineTo(-3, -2);
      ctx.moveTo(8, -11); ctx.lineTo(4, -9);
      ctx.stroke();
      // Glowing etched arcane sigil with bright lavender core
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.55 * pulse})`;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(0, 2);
      ctx.moveTo(-4.5, -11); ctx.lineTo(4.5, -5);
      ctx.moveTo(-3.5, -3); ctx.lineTo(3.5, -10);
      ctx.stroke();
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Cracked masonry barrier with weathered ashlar blocks & glowing amber treasure fissure
      drawGlow(ctx, 0, 0, 26, '#ffd166', 0.24);
      roundRect(ctx, -16, -14, 32, 26, 3.5);
      cel(ctx, '#3f3852', '#090710', 2.2);
      // Layered stone course lines + cornice highlight
      ctx.fillStyle = 'rgba(200, 210, 240, 0.14)';
      ctx.fillRect(-14, -12, 28, 3);
      ctx.strokeStyle = 'rgba(10, 8, 18, 0.6)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-15, -2); ctx.lineTo(15, -2);
      ctx.moveTo(-3, -13); ctx.lineTo(-3, -2);
      ctx.moveTo(6, -2); ctx.lineTo(6, 11);
      ctx.stroke();
      // Glowing golden fissure
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -10); ctx.lineTo(1, -1); ctx.lineTo(-3, 8);
      ctx.moveTo(1, -1); ctx.lineTo(10, 4);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    if (nearPlayer) {
      drawKeyBadge(ctx, x, y - 30, 'E', '#c4a8ff');
    }
  }

  // Persistent Battlefield Decal Canvas (scorch, frost, race-tinted blood/ichor splatter, shattered bones, splinters, rubble)
  function ensureDecalLayer(dungeon) {
    if (dungeon._decalLayer) return dungeon._decalLayer;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = GRID_W * TILE;
    c.height = GRID_H * TILE;
    dungeon._decalLayer = c;
    return c;
  }

  function stampDecal(dungeon, kind, x, y, radius = 18, color = '#7f1d1d') {
    const layer = ensureDecalLayer(dungeon);
    if (!layer) return;
    const g = layer.getContext('2d');
    g.save();
    g.translate(x, y);
    if (kind === 'scorch') {
      g.fillStyle = 'rgba(12, 8, 10, 0.58)';
      g.beginPath();
      g.ellipse(0, 0, radius, radius * 0.72, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255, 138, 42, 0.35)';
      g.lineWidth = 2;
      g.stroke();
    } else if (kind === 'frost') {
      g.strokeStyle = 'rgba(103, 232, 249, 0.58)';
      g.lineWidth = 1.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * radius, Math.sin(a) * radius * 0.75);
        g.stroke();
      }
    } else if (kind === 'bones') {
      g.strokeStyle = '#8d8476';
      g.globalAlpha = 0.52;
      g.lineWidth = 1.9;
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const dx = (Math.random() - 0.5) * radius;
        const dy = (Math.random() - 0.5) * radius * 0.7;
        g.beginPath();
        g.moveTo(dx - Math.cos(a) * 4.2, dy - Math.sin(a) * 4.2);
        g.lineTo(dx + Math.cos(a) * 4.2, dy + Math.sin(a) * 4.2);
        g.stroke();
      }
    } else if (kind === 'wood' || kind === 'rubble') {
      g.fillStyle = kind === 'wood' ? '#6b4226' : '#57534e';
      g.globalAlpha = 0.65;
      for (let i = 0; i < 5; i++) {
        g.save();
        g.translate((Math.random() - 0.5) * radius, (Math.random() - 0.5) * radius * 0.7);
        g.rotate(Math.random() * Math.PI);
        g.fillRect(-4, -1.4, 8, 2.8);
        g.restore();
      }
    } else {
      // Blood / ichor / slime splatter
      g.globalAlpha = 0.44;
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(0, 0, radius * 0.75, radius * 0.5, Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = radius * (0.5 + Math.random() * 0.6);
        g.beginPath();
        g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.7, 1.8 + Math.random() * 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  // Animated interactive elemental & biome floor surfaces (Water, Oil, Toxic Bog, Molten Lava)
  function drawSurface(ctx, surf, time) {
    ctx.save();
    ctx.translate(surf.x, surf.y);
    if (surf.kind === 'water') {
      ctx.fillStyle = 'rgba(38, 128, 184, 0.44)';
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx, surf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const shimmer = Math.sin(time * 2.4 + surf.x * 0.05) * 6;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(shimmer - 8, -4, surf.rx * 0.34, 0.2, 2.2);
      ctx.stroke();
    } else if (surf.kind === 'bog') {
      // Bubbling toxic emerald swamp bog
      ctx.fillStyle = 'rgba(22, 101, 52, 0.62)';
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx, surf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Rising poison bubbles
      const b1 = (time * 1.4 + surf.x * 0.03) % 1;
      const b2 = (time * 1.1 + surf.y * 0.04 + 0.5) % 1;
      ctx.strokeStyle = `rgba(190, 242, 100, ${0.75 * (1 - b1)})`;
      ctx.beginPath();
      ctx.arc(-surf.rx * 0.25, -surf.ry * 0.1, 2 + b1 * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(190, 242, 100, ${0.75 * (1 - b2)})`;
      ctx.beginPath();
      ctx.arc(surf.rx * 0.28, surf.ry * 0.15, 2 + b2 * 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (surf.kind === 'lava') {
      // Pulsing molten magma pool with cooled basalt rim & yellow-hot core veins
      const pulse = 0.85 + Math.sin(time * 3.5 + surf.x * 0.02) * 0.15;
      drawGlow(ctx, 0, 0, surf.rx * 1.35, '#ff6b2b', 0.28 * pulse);
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx + 3, surf.ry + 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx, surf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(253, 224, 71, ${0.72 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(Math.sin(time * 1.5) * 4, 0, surf.rx * 0.55, surf.ry * 0.45, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx, surf.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Iridescent dark oil slick
      ctx.fillStyle = 'rgba(22, 18, 28, 0.74)';
      ctx.beginPath();
      ctx.ellipse(0, 0, surf.rx, surf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.32)';
      ctx.beginPath();
      ctx.ellipse(4, -2, surf.rx * 0.52, surf.ry * 0.42, 0.2, 0, Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Distinct silhouettes for ALL 8 weapon mechanisms (Sword, Spear, Axe, Mace, Dagger, Bow, Staff, Hand/Gauntlets)
  function drawWeaponIcon(ctx, weapon, rarColor, scale = 1) {
    const type = (weapon && weapon.type) || 'sword';
    const elem = weapon && weapon.element;
    const tipCol = elem === 'frost' ? '#7dd3fc' : elem === 'storm' ? '#c4b5fd' : elem === 'ember' ? '#ff9a4d' : rarColor;

    ctx.save();
    ctx.scale(scale, scale);
    if (type === 'sword') {
      ctx.rotate(-0.68);
      ctx.beginPath();
      ctx.moveTo(-2.5, -13); ctx.lineTo(0, -16); ctx.lineTo(2.5, -13); ctx.lineTo(3, 4); ctx.lineTo(-3, 4);
      ctx.closePath();
      cel(ctx, tipCol, '#0d0917', 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.8, -12, 1.4, 14);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-6.5, 4, 13, 2.6);
      ctx.fillRect(-1.5, 6.5, 3, 5);
    } else if (type === 'spear') {
      ctx.rotate(-0.68);
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(-1.6, -4, 3.2, 18);
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(5, -4); ctx.lineTo(0, -1); ctx.lineTo(-5, -4);
      ctx.closePath();
      cel(ctx, tipCol, '#0d0917', 1.6);
    } else if (type === 'axe') {
      ctx.rotate(-0.55);
      ctx.fillStyle = '#7c4a21';
      ctx.fillRect(-2, -10, 4, 22);
      ctx.beginPath();
      ctx.moveTo(1, -11); ctx.quadraticCurveTo(13, -13, 13, -1);
      ctx.quadraticCurveTo(8, 3, 1, 0);
      ctx.closePath();
      cel(ctx, tipCol, '#0d0917', 1.8);
    } else if (type === 'mace') {
      ctx.rotate(-0.55);
      ctx.fillStyle = '#6b472a';
      ctx.fillRect(-2, -3, 4, 15);
      ctx.beginPath();
      ctx.arc(0, -7, 7, 0, Math.PI * 2);
      cel(ctx, tipCol, '#0d0917', 1.8);
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(-2, -10, 4, 3);
    } else if (type === 'dagger') {
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.rotate(s * 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(3, 2); ctx.lineTo(-3, 2);
        ctx.closePath();
        cel(ctx, tipCol, '#0d0917', 1.4);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-4, 2, 8, 2);
        ctx.fillRect(-1.2, 4, 2.4, 4);
        ctx.restore();
      }
    } else if (type === 'bow') {
      ctx.rotate(-0.35);
      ctx.strokeStyle = '#c26d27';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(-2, 0, 12, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2.5, -11); ctx.lineTo(-1, 0); ctx.lineTo(2.5, 11);
      ctx.stroke();
      ctx.strokeStyle = tipCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(13, 0);
      ctx.stroke();
    } else if (type === 'staff') {
      ctx.rotate(-0.58);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(-1.8, -6, 3.6, 20);
      ctx.beginPath();
      ctx.arc(0, -10, 6.2, 0, Math.PI * 2);
      cel(ctx, tipCol, '#0d0917', 1.7);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.5, -11.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'hand') {
      // Spiked iron brawler gauntlets / cestus wraps
      roundRect(ctx, -9, -8, 18, 13, 4);
      cel(ctx, tipCol, '#0d0917', 1.7);
      // Knuckle studs
      ctx.fillStyle = '#fff5cc';
      for (const kx of [-5.5, -1.8, 1.8, 5.5]) {
        ctx.beginPath();
        ctx.arc(kx, -8.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Wrist wrap
      roundRect(ctx, -6, 5, 12, 5, 2);
      cel(ctx, '#7c2d12', '#0d0917', 1.4);
    }
    ctx.restore();
  }

  // Distinct glowing loot icons with rarity light pillars & metallic shine (zero world text labels!).
  function drawLoot(ctx, item, time, nearPlayer) {
    const bob = Math.sin(time * 4.2 + item.bob) * 3;
    const x = item.x;
    const y = item.y + bob;
    const rarColor = item.kind === 'gold' ? '#ffd166' :
      item.kind === 'key' || item.kind === 'heart' ? '#ffd166' :
      (RARITIES[item.rarity] ? RARITIES[item.rarity].color : '#5ec8ff');

    dropShadow(ctx, x, item.y + 10, 10, 4.5, 0.42);

    // Dramatic Vertical Rarity Light Pillars & Concentric Ground Halo (Cindervault / Diablo-grade loot clarity!)
    if (item.kind !== 'gold') {
      const isEpic = item.kind === 'heart' || item.kind === 'key' || item.kind === 'skillbook' ||
        item.rarity === 'legendary' || item.rarity === 'epic';
      const isGear = item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'pet_bond';
      const pulse = 0.85 + Math.sin(time * 4.5 + item.bob) * 0.15;
      const beamH = isEpic ? 68 : isGear ? 52 : 34;

      ctx.save();
      // Concentric glowing floor ring beneath the drop
      ctx.strokeStyle = rarColor;
      ctx.globalAlpha = (isEpic ? 0.65 : 0.45) * pulse;
      ctx.lineWidth = isEpic ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.ellipse(x, item.y + 9, isEpic ? 15 : 12, isEpic ? 6.5 : 5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Wide soft outer light shaft
      const gOuter = ctx.createLinearGradient(x, item.y + 8, x, item.y - beamH);
      gOuter.addColorStop(0, rarColor);
      gOuter.addColorStop(0.55, rarColor);
      gOuter.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (isEpic ? 0.36 : 0.26) * pulse;
      ctx.fillStyle = gOuter;
      ctx.fillRect(x - (isEpic ? 10 : 7), item.y - beamH, isEpic ? 20 : 14, beamH + 8);

      // Crisp bright inner core light beam
      const gCore = ctx.createLinearGradient(x, item.y + 6, x, item.y - beamH * 0.85);
      gCore.addColorStop(0, '#ffffff');
      gCore.addColorStop(0.35, rarColor);
      gCore.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (isEpic ? 0.68 : 0.48) * pulse;
      ctx.fillStyle = gCore;
      ctx.fillRect(x - 2.2, item.y - beamH * 0.85, 4.4, beamH * 0.85 + 6);

      // Rising sparkle motes inside the beam for gear & major relics
      if (isEpic || isGear) {
        for (let m = 0; m < 2; m++) {
          const mt = (time * 0.9 + item.bob * 0.3 + m * 0.5) % 1;
          const my = item.y + 4 - mt * (beamH * 0.8);
          const mx = x + Math.sin(time * 5 + m * 3.1 + item.bob) * 5;
          ctx.globalAlpha = (1 - mt) * 0.85;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mx - 1.2, my - 1.2, 2.4, 2.4);
        }
      }
      ctx.restore();
    }
    drawGlow(ctx, x, y, item.kind === 'gold' ? 16 : 28, rarColor, 0.42);

    ctx.save();
    ctx.translate(x, y);
    if (item.kind === 'gold') {
      // Gleaming 3-coin treasure cluster (instantly readable floor loot even in small contact-sheet thumbnails!)
      const coins = [[-4.5, 2.5], [4.2, 2.2], [0, -2.2]];
      for (const [cx, cy] of coins) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 4.8, 3.6, 0, 0, Math.PI * 2);
        cel(ctx, '#ffd166', '#2b1803', 1.6);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(cx - 1.4, cy - 1.5, 2.2, 1.4);
      }
      if (Math.sin(time * 4.5 + item.bob) > 0.35) {
        drawSpecularGlint(ctx, 1, -4.5, 4.2, '#fffbeb', 0.92);
      }
    } else if (item.kind === 'key') {
      ctx.beginPath();
      ctx.arc(-5, 0, 5, 0, Math.PI * 2);
      cel(ctx, '#ffd166', '#332005', 1.8);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(0, -1.8, 12, 3.6);
      ctx.fillRect(7, 1.5, 2.5, 4);
      ctx.fillRect(10, 1.5, 2.5, 3);
      drawSpecularGlint(ctx, -5, -3, 4, '#fffbeb', 0.9);
    } else if (item.kind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, -12); ctx.lineTo(10, 0); ctx.lineTo(0, 12); ctx.lineTo(-10, 0);
      ctx.closePath();
      cel(ctx, '#ff6b4a', '#2b0905', 2.2);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'skillbook') {
      roundRect(ctx, -8, -9, 16, 18, 2);
      cel(ctx, '#7c3aed', '#160a2c', 2);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-4, -3, 8, 2);
      ctx.fillRect(-4, 1, 6, 2);
    } else if (item.kind === 'weapon') {
      drawWeaponIcon(ctx, item.payload, rarColor, 1.08);
      if (Math.sin(time * 4 + item.bob) > 0.45) {
        drawSpecularGlint(ctx, 5, -6, 4.2, '#ffffff', 0.85);
      }
    } else if (item.kind === 'pet_bond') {
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      cel(ctx, '#fb923c', '#1a0a05', 2);
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'armor') {
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(9, -5); ctx.lineTo(7, 5); ctx.lineTo(0, 10); ctx.lineTo(-7, 5); ctx.lineTo(-9, -5);
      ctx.closePath();
      cel(ctx, rarColor, '#0d0917', 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-5, -5, 3, 7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 2, 7, 0, Math.PI * 2);
      cel(ctx, item.payload === 'potion' ? '#e5484d' : item.payload === 'bomb' ? '#ff9a4d' : '#b79cff', '#140a16', 1.8);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-2.5, -8, 5, 4);
    }
    ctx.restore();

    if (nearPlayer && (item.kind === 'weapon' || item.kind === 'armor')) {
      drawKeyBadge(ctx, x, y - 24, 'F', rarColor);
    }
  }

  const hallArt = {
    themeFor, bakeStaticFloor, ensureDecalLayer, stampDecal,
    drawSurface, drawWeaponIcon, drawStairs, drawTorches,
    drawTrap, drawProp, drawObstacle, drawLoot,
    drawConduitPylon, drawWardenHazards,
  };
  ED.hallArt = hallArt;
  if (typeof module !== 'undefined' && module.exports) module.exports = hallArt;
})(typeof globalThis !== 'undefined' ? globalThis : window);

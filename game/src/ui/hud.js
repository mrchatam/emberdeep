// Emberdeep — Minimal Manhwa HUD (<= 15% viewport footprint, >= 85% open playfield)
// Race-aware portrait, HP/Stamina/Class Resource bars, Q/R Skill slots with live cooldowns,
// biome-tinted explored minimap, difficulty badge, and 3-segment Warden boss bar.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const spr = ED.sprites;
  const chem = ED.chemistry;
  const prog = ED.progression;
  const dng = ED.dungeon;

  const { VIEW_W, VIEW_H, TILE, GRID_W, GRID_H, ITEMS, OBJECTIVES, THEMES, RACES, CLASSES, DIFFICULTIES, PET_KINDS, FINAL_FLOOR } = cfg;
  const { roundRect, cel, drawIcon } = spr;
  const { FLOOR } = dng;

  let minimapCanvas = null;

  function ensureMinimap(dungeon) {
    if (typeof document === 'undefined') return null;
    if (!minimapCanvas) {
      minimapCanvas = document.createElement('canvas');
      minimapCanvas.width = GRID_W * 3;
      minimapCanvas.height = GRID_H * 3;
    }
    if (!dungeon._minimapDirty) return minimapCanvas;
    const g = minimapCanvas.getContext('2d');
    const th = cfg.themeForDepth ? cfg.themeForDepth(dungeon.depth || 1) : (THEMES[Math.min(THEMES.length - 1, Math.max(1, dungeon.depth || 1))] || THEMES[1]);
    g.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (!dungeon.explored[y][x]) continue;
        if (dungeon.grid[y][x] === FLOOR) {
          g.fillStyle = th.biome === 'jungle' ? 'rgba(74, 222, 128, 0.36)'
            : th.biome === 'lava' ? 'rgba(251, 146, 60, 0.38)'
            : th.biome === 'crystal' ? 'rgba(196, 181, 253, 0.42)'
            : th.biome === 'reliquary' ? 'rgba(232, 121, 249, 0.42)'
            : 'rgba(183, 156, 255, 0.42)';
          g.fillRect(x * 3, y * 3, 3, 3);
        }
      }
    }
    dungeon._minimapDirty = false;
    return minimapCanvas;
  }

  function drawGoldCorners(ctx, x, y, w, h, color = 'rgba(255, 209, 102, 0.65)') {
    const len = 8;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(x + 2, y + len + 2); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + len + 2, y + 2);
    // Top-right
    ctx.moveTo(x + w - len - 2, y + 2); ctx.lineTo(x + w - 2, y + 2); ctx.lineTo(x + w - 2, y + len + 2);
    // Bottom-left
    ctx.moveTo(x + 2, y + h - len - 2); ctx.lineTo(x + 2, y + h - 2); ctx.lineTo(x + len + 2, y + h - 2);
    // Bottom-right
    ctx.moveTo(x + w - len - 2, y + h - 2); ctx.lineTo(x + w - 2, y + h - 2); ctx.lineTo(x + w - 2, y + h - len - 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawRacePortrait(ctx, cx, cy, raceId, rankColor, classId, presetId) {
    const race = RACES[raceId || 'human'] || RACES.human;
    const portraitImg = ED.assets && ED.assets.getPortrait ? ED.assets.getPortrait(classId, presetId) : null;

    if (portraitImg) {
      ctx.save();
      roundRect(ctx, cx - 24, cy - 24, 48, 48, 8);
      ctx.clip();
      ctx.drawImage(portraitImg, cx - 24, cy - 24, 48, 48);
      ctx.restore();
      roundRect(ctx, cx - 24, cy - 24, 48, 48, 8);
      ctx.strokeStyle = rankColor || '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      return;
    }

    roundRect(ctx, cx - 24, cy - 24, 48, 48, 8);
    cel(ctx, '#221a38', rankColor, 2);

    // Elf ears
    if (race.id === 'elf') {
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 2); ctx.lineTo(cx - 19, cy - 7); ctx.lineTo(cx - 10, cy + 2);
      ctx.moveTo(cx + 10, cy - 2); ctx.lineTo(cx + 19, cy - 7); ctx.lineTo(cx + 10, cy + 2);
      cel(ctx, race.skin, '#0d0917', 1.5);
    }

    // Head
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 12.5, 0, Math.PI * 2);
    cel(ctx, race.skin, '#0d0917', 1.8);

    // Hair / Hood
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 13.5, Math.PI * 0.9, Math.PI * 2.1);
    cel(ctx, race.hair, '#0d0917', 1.7);

    // Ashenborn horns
    if (race.id === 'ashenborn') {
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 11); ctx.quadraticCurveTo(cx - 18, cy - 20, cx - 12, cy - 22); ctx.lineTo(cx - 5, cy - 13);
      ctx.moveTo(cx + 9, cy - 11); ctx.quadraticCurveTo(cx + 18, cy - 20, cx + 12, cy - 22); ctx.lineTo(cx + 5, cy - 13);
      cel(ctx, '#27272a', '#09090b', 1.4);
    }

    // Dwarf beard & browband
    if (race.id === 'dwarf') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 10, cy - 9, 20, 2.5);
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 3); ctx.lineTo(cx + 9, cy + 3); ctx.lineTo(cx + 6, cy + 14);
      ctx.lineTo(cx, cy + 17); ctx.lineTo(cx - 6, cy + 14);
      ctx.closePath();
      cel(ctx, race.hair, '#0d0917', 1.5);
    }

    // Eyes
    ctx.fillStyle = race.eye || '#ffd166';
    ctx.fillRect(cx - 5.5, cy - 3.5, 3.5, 3);
    ctx.fillRect(cx + 2, cy - 3.5, 3.5, 3);
  }

  function renderHud(ctx, G) {
    const p = G.player;
    const hitboxes = [];
    const th = cfg.themeForDepth ? cfg.themeForDepth(G.depth) : (THEMES[Math.min(THEMES.length - 1, Math.max(1, G.depth))] || THEMES[1]);
    const cls = CLASSES[p.classId || 'vanguard'] || CLASSES.vanguard;
    const stNow = prog.buildStats(p);
    const diff = DIFFICULTIES[G.difficulty || 'keeper'] || DIFFICULTIES.keeper;

    // Soulslike Delayed Damage Trail
    if (p._hpTrail == null) p._hpTrail = p.hp;
    if (p._hpTrailHold > 0) {
      p._hpTrailHold = Math.max(0, p._hpTrailHold - 1 / 60);
    } else if (p._hpTrail > p.hp) {
      p._hpTrail = Math.max(p.hp, p._hpTrail - Math.max(0.4, (p._hpTrail - p.hp) * 0.14));
    } else {
      p._hpTrail = p.hp;
    }

    const rankInfo = prog.awakeningRank(p);
    const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
    const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#eab308' : '#ef4444';
    const lowPulse = hpRatio <= 0.25 ? (0.55 + Math.sin((G.time || 0) * Math.PI * 5) * 0.45) : 0;

    // =========================================================================
    // 1) TOP-LEFT: Race Portrait + Rank Crest + HP / Stamina / 3rd Resource + Dash
    // =========================================================================
    ctx.save();
    roundRect(ctx, 16, 14, 266, 94, 10);
    ctx.fillStyle = 'rgba(13, 10, 24, 0.86)';
    ctx.fill();
    ctx.strokeStyle = lowPulse > 0 ? `rgba(239, 68, 68, ${0.45 + lowPulse * 0.5})` : 'rgba(212, 163, 72, 0.48)';
    ctx.lineWidth = lowPulse > 0 ? 2 : 1.5;
    ctx.stroke();
    drawGoldCorners(ctx, 16, 14, 266, 94);

    drawRacePortrait(ctx, 48, 48, p.raceId, rankInfo.color, p.classId, p.presetId);

    // Awakening Rank Crest (E -> S) & Level badge
    roundRect(ctx, 20, 62, 20, 16, 4);
    cel(ctx, rankInfo.color, '#0d0917', 1.4);
    ctx.fillStyle = '#0d0917';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankInfo.rank, 30, 70.5);

    roundRect(ctx, 54, 62, 24, 16, 4);
    cel(ctx, '#1e1633', '#ffd166', 1.3);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`L${p.level}`, 66, 70.5);

    const bx = 84, bw = 186;
    // HP Bar with delayed damage trail
    roundRect(ctx, bx, 22, bw, 14, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fill();
    const trailW = Math.max(0, Math.min(1, p._hpTrail / Math.max(1, p.maxHp))) * bw;
    roundRect(ctx, bx, 22, trailW, 14, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    roundRect(ctx, bx, 22, hpRatio * bw, 14, 4);
    ctx.fillStyle = hpColor;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 9.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.strokeStyle = 'rgba(9,6,18,0.8)';
    ctx.lineWidth = 2.2;
    ctx.strokeText(`${Math.ceil(p.hp)} / ${p.maxHp}`, bx + bw - 5, 29.5);
    ctx.fillText(`${Math.ceil(p.hp)} / ${p.maxHp}`, bx + bw - 5, 29.5);

    // Stamina Bar
    roundRect(ctx, bx, 40, bw, 8, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fill();
    const stW = Math.max(0, Math.min(1, p.stamina / Math.max(1, p.maxStamina))) * bw;
    roundRect(ctx, bx, 40, stW, 8, 3);
    ctx.fillStyle = '#5eead4';
    ctx.fill();

    // Third Class Resource Bar (Rage / Ki / Mana / Focus)
    const resDef = stNow.resourceDef || cls.resource || { label: 'RAGE', color: '#f97316', max: 100 };
    const resLabel = (resDef.label || resDef.name || 'RAGE').toUpperCase();
    const resMax = Math.max(1, stNow.resourceMax || resDef.max || 100);
    const resVal = Math.max(0, Math.min(resMax, p.resource || 0));
    roundRect(ctx, bx, 52, bw, 12, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fill();
    roundRect(ctx, bx, 52, (resVal / resMax) * bw, 12, 3);
    ctx.fillStyle = resDef.color;
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(9,6,18,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeText(resLabel, bx + 4, 58.5);
    ctx.fillText(resLabel, bx + 4, 58.5);
    ctx.textAlign = 'right';
    ctx.strokeText(`${Math.floor(resVal)}/${resMax}`, bx + bw - 4, 58.5);
    ctx.fillText(`${Math.floor(resVal)}/${resMax}`, bx + bw - 4, 58.5);

    // XP Hairline
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, 68, bw, 2.5);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(bx, 68, bw * Math.min(1, p.xp / Math.max(1, p.nextXp)), 2.5);

    // Dash Charge Diamonds + Stat Points Alert
    const maxDash = prog.maxDashCharges(p);
    for (let i = 0; i < maxDash; i++) {
      const dx = bx + 8 + i * 16;
      const dy = 86;
      const ready = i < p.dashCharges;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ready ? '#5eead4' : 'rgba(148,163,184,0.28)';
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    }

    if (p.statPoints > 0) {
      const btn = { x: bx + 94, y: 77, w: 92, h: 18, action: 'open_stats' };
      hitboxes.push(btn);
      roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 5);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.fillStyle = '#180d05';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`+${p.statPoints} STATS [P]`, btn.x + btn.w / 2, btn.y + 9.5);
    }

    // Compact Party Vitality Strip (Evolving Pet + Mortal Companion HP / Bleed-Out / Fallen)
    let subY = 114;
    const hasPet = !!(G.pet && PET_KINDS && PET_KINDS[G.pet.kind]);
    const comp = G.companion;
    const showComp = !!(comp && (comp.active || comp.alive === false));
    if (hasPet || showComp) {
      const stripH = (hasPet && showComp) ? 44 : 24;
      roundRect(ctx, 16, subY, 266, stripH, 7);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.80)';
      ctx.fill();
      ctx.strokeStyle = (comp && comp.active && comp.downed)
        ? `rgba(251, 113, 133, ${0.55 + Math.sin((G.time || 0) * 10) * 0.4})`
        : 'rgba(183, 156, 255, 0.26)';
      ctx.lineWidth = (comp && comp.active && comp.downed) ? 1.8 : 1.1;
      ctx.stroke();

      let rowY = subY + 12;
      if (hasPet) {
        const pDef = PET_KINDS[G.pet.kind];
        ctx.fillStyle = pDef.color || '#ffd166';
        ctx.beginPath();
        ctx.arc(28, rowY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${pDef.name.toUpperCase()}`, 38, rowY);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`TIER ${G.pet.tier || 1}/3`, 272, rowY);
        rowY += 20;
      }

      if (showComp) {
        const cName = (comp.shortName || comp.name || 'ALLY').toUpperCase();
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        if (comp.alive === false) {
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'left';
          ctx.fillText(`${cName}`, 26, rowY);
          ctx.fillStyle = '#f43f5e';
          ctx.textAlign = 'right';
          ctx.fillText('FALLEN PERMANENTLY', 272, rowY);
        } else if (comp.downed) {
          const secs = Math.max(0, Math.ceil(comp.bleedTimer || 0));
          ctx.fillStyle = '#fb7185';
          ctx.textAlign = 'left';
          ctx.fillText(`${cName} BLEEDING OUT ${secs}s`, 26, rowY);
          ctx.fillStyle = '#ffd166';
          ctx.textAlign = 'right';
          ctx.fillText('[E] REVIVE', 272, rowY);
        } else {
          ctx.fillStyle = comp.resting ? '#4ade80' : (comp.color || '#5eead4');
          ctx.textAlign = 'left';
          ctx.fillText(comp.resting ? `${cName} +` : cName, 26, rowY);
          const barX2 = 92, barW2 = 124;
          const cFrac = Math.max(0, Math.min(1, comp.hp / Math.max(1, comp.maxHp)));
          roundRect(ctx, barX2, rowY - 4, barW2, 8, 3);
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fill();
          roundRect(ctx, barX2, rowY - 4, barW2 * cFrac, 8, 3);
          ctx.fillStyle = comp.resting ? '#4ade80' : cFrac > 0.45 ? '#5eead4' : cFrac > 0.25 ? '#eab308' : '#ef4444';
          ctx.fill();
          ctx.fillStyle = comp.resting ? '#86efac' : '#e2e8f0';
          ctx.textAlign = 'right';
          ctx.fillText(comp.resting ? 'RESTING' : `${Math.ceil(comp.hp)}/${comp.maxHp}`, 272, rowY);
        }
      }
      subY += stripH + 8;
    }

    // Compact Circular Status Icon Rings below top-left panel
    const statuses = chem.activeStatuses(p);
    for (let i = 0; i < Math.min(6, statuses.length); i++) {
      const st = statuses[i];
      const cx = 30 + i * 32;
      const cy = subY + 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.85)';
      ctx.fill();
      const frac = Math.max(0, Math.min(1, st.time / Math.max(0.1, st.maxTime)));
      ctx.beginPath();
      ctx.arc(cx, cy, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.strokeStyle = st.def.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawIcon(ctx, st.def.icon, cx, cy, 7.5, st.def.color);
    }

    // Compact Owned Power Pips row
    const owned = Object.entries(p.powers || {}).filter(([, r]) => r > 0);
    if (owned.length) {
      const py = statuses.length ? subY + 30 : subY + 2;
      for (let i = 0; i < Math.min(6, owned.length); i++) {
        const [pid, rank] = owned[i];
        const def = prog.POWER_BY_ID[pid];
        if (!def) continue;
        const px = 20 + i * 26;
        roundRect(ctx, px, py, 22, 20, 5);
        ctx.fillStyle = 'rgba(13, 10, 24, 0.82)';
        ctx.fill();
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = def.color;
        ctx.font = '800 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(def.tag.slice(0, 2) + (rank > 1 ? rank : ''), px + 11, py + 10.5);
      }
    }

    // =========================================================================
    // 2) TOP-CENTER: Slim Floor & Biome Strip (Floor X / 24) OR 12-Boss Health Bar
    // =========================================================================
    const warden = G.monsters.find((m) => m.kind === 'warden' && m.hp > 0);
    // Boss framing covers named floor bosses AND key-bearers (Gilded
    // Guardian on odd floors previously got no bar at all).
    const floorBoss = !warden ? G.monsters.find((m) => (m.boss || m.keyBearer) && m.hp > 0 && (m.alert || Math.hypot(m.x - p.x, m.y - p.y) < 380)) : null;

    // Objective target + BFS path, computed once for pill + minimap.
    const objMonster = G.monsters.find((m) => m.hp > 0 && (m.keyBearer || m.boss));
    const objTarget = p.hasKey && G.dungeon.stairs
      ? { x: (G.dungeon.stairs.x + 0.5) * TILE, y: (G.dungeon.stairs.y + 0.5) * TILE, kind: 'stairs' }
      : (objMonster ? { x: objMonster.x, y: objMonster.y, kind: 'boss', monster: objMonster } : null);
    let objFound = null, objWaypoint = null, objDispDist = null;
    if (objTarget && dng && dng.findPath) {
      const ptx2 = Math.floor(p.x / TILE), pty2 = Math.floor(p.y / TILE);
      const ttx = Math.floor(objTarget.x / TILE), tty = Math.floor(objTarget.y / TILE);
      const cacheKey = `${ptx2},${pty2}->${ttx},${tty}`;
      if (!G._objPath || G._objPath.key !== cacheKey) {
        G._objPath = { key: cacheKey, found: dng.findPath(G.dungeon, ptx2, pty2, ttx, tty) };
      }
      objFound = G._objPath.found;
      if (objFound) {
        objWaypoint = dng.objectiveWaypoint ? dng.objectiveWaypoint(G.dungeon, objFound, ptx2, pty2) : null;
        // Hysteresis: a moving boss made the distance oscillate; only
        // update the displayed number on a real change or after 0.75s.
        const nowT = G.time || 0;
        if (!G._objDisp || G._objDisp.kind !== objTarget.kind ||
            Math.abs(objFound.distance - G._objDisp.value) >= 2 ||
            nowT - G._objDisp.at > 0.75) {
          G._objDisp = { kind: objTarget.kind, value: objFound.distance, at: nowT };
        }
        objDispDist = G._objDisp.value;
      }
    }
    if (warden) {
      const bw2 = 456;
      const bx2 = (VIEW_W - bw2) / 2;
      const hasAegis = !!warden.aegisActive;
      roundRect(ctx, bx2 - 12, 12, bw2 + 24, hasAegis ? 66 : 48, 10);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.86)';
      ctx.fill();
      ctx.strokeStyle = hasAegis ? '#ff9a3c' : warden.phase >= 3 ? '#e879f9' : '#ffd166';
      ctx.lineWidth = hasAegis ? 2 : 1.5;
      ctx.stroke();

      const phaseNames = ['PHASE I · IRON SOVEREIGN', 'PHASE II · MOLTEN CONDUITS', 'PHASE III · ABYSSAL ECLIPSE'];
      ctx.fillStyle = warden.phase >= 3 ? '#f0abfc' : warden.phase === 2 ? '#fb923c' : '#ffd166';
      ctx.font = '900 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`FINAL BOSS 12/12  ·  THE WARDEN  ·  ${phaseNames[(warden.phase || 1) - 1] || phaseNames[0]}`, VIEW_W / 2, 26);

      roundRect(ctx, bx2, 36, bw2, 12, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fill();
      const frac = Math.max(0, warden.hp / warden.maxHp);
      roundRect(ctx, bx2, 36, bw2 * frac, 12, 4);
      ctx.fillStyle = hasAegis ? '#fbbf24' : warden.phase === 3 ? '#e879f9' : warden.phase === 2 ? '#fb923c' : '#ffd166';
      ctx.fill();
      ctx.fillStyle = '#0d0917';
      ctx.fillRect(bx2 + bw2 * 0.33, 36, 2, 12);
      ctx.fillRect(bx2 + bw2 * 0.66, 36, 2, 12);

      if (hasAegis) {
        const pulse = 0.72 + Math.sin((G.time || 0) * 10) * 0.28;
        ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.fillText('AEGIS WARD ACTIVE  ·  SMASH LIT CONDUIT PYLONS TO SHATTER!', VIEW_W / 2, 62);
      }
    } else if (floorBoss) {
      const bw2 = 440;
      const bx2 = (VIEW_W - bw2) / 2;
      roundRect(ctx, bx2 - 12, 12, bw2 + 24, 52, 10);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.86)';
      ctx.fill();
      ctx.strokeStyle = floorBoss.color || '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = floorBoss.color || '#ffd166';
      ctx.font = '900 11.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(floorBoss.boss
        ? `BOSS ${floorBoss.bossIndex || 1}/12  ·  ${floorBoss.name.toUpperCase()}`
        : `⚔ ${floorBoss.name.toUpperCase()}  ·  KEY BEARER`, VIEW_W / 2, 25);

      roundRect(ctx, bx2, 36, bw2, 11, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fill();
      const frac = Math.max(0, floorBoss.hp / floorBoss.maxHp);
      roundRect(ctx, bx2, 36, bw2 * frac, 11, 4);
      ctx.fillStyle = floorBoss.color || '#ffd166';
      ctx.fill();
      ctx.fillStyle = '#0d0917';
      ctx.fillRect(bx2 + bw2 * 0.5, 36, 2, 11);
    } else if (G.trial && G.trial.active) {
      const alive = G.monsters.filter((m) => m.hp > 0).length;
      const pillW = 540;
      const px2 = (VIEW_W - pillW) / 2;
      roundRect(ctx, px2, 14, pillW, 42, 8);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.82)';
      ctx.fill();
      ctx.strokeStyle = G.trial.waveCleared ? '#ffd166' : 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 10.5px system-ui, sans-serif';
      const stageNames = ['INITIATE PROVING', 'CRUCIBLE OF STEEL', 'VANGUARD OF THE WARDEN', 'THE WARDEN'];
      ctx.fillText(`WARDEN TRIAL · WAVE ${Math.min(3, G.trial.wave)}/3 · ${stageNames[G.trial.wave - 1] || 'FINALE'}`, VIEW_W / 2, 27);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 12px system-ui, sans-serif';
      if (G.trial.waveCleared) {
        const secs = Math.max(1, Math.ceil(G.trial.intermission));
        const nextLabel = G.trial.wave >= 3 ? `THE WARDEN descends in ${secs}s` : `Wave ${G.trial.wave + 1} in ${secs}s`;
        ctx.fillText(`Relics Dropped! Equip [F] · ${nextLabel}  ([E] Ready)`, VIEW_W / 2, 44);
      } else {
        ctx.fillText(`Warmup waves — level up & earn relics before THE WARDEN (${alive} remaining)`, VIEW_W / 2, 44);
      }
    } else {
      const obj = G.depth >= FINAL_FLOOR && G.runMode !== 'endless'
        ? OBJECTIVES.heart
        : p.hasKey ? OBJECTIVES.stairs : OBJECTIVES.key;
      const floorLabel = G.runMode === 'endless'
        ? `FLOOR ${G.depth} · ENDLESS`
        : `FLOOR ${G.depth} / ${FINAL_FLOOR}`;
      const pillW = 420;
      const px2 = (VIEW_W - pillW) / 2;
      roundRect(ctx, px2, 14, pillW, 40, 8);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(183, 156, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = th.accent;
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${floorLabel} · ${th.name.toUpperCase()} · ${diff.name.toUpperCase()}`, VIEW_W / 2, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 12px system-ui, sans-serif';
      // Direction hint: arrow aims at the next doorway/turn node on the
      // BFS path (not through walls), distance is path tiles, and the
      // marker never blanks at close range.
      let objText = obj;
      if (objTarget && objFound) {
        const dirs = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
        const wp = objWaypoint;
        const aimX = wp ? (wp.x + 0.5) * TILE : objTarget.x;
        const aimY = wp ? (wp.y + 0.5) * TILE : objTarget.y;
        const arrow = dirs[Math.round(((Math.atan2(aimY - p.y, aimX - p.x) * 180 / Math.PI) + 360) / 45) % 8];
        const state = dng.markerState ? dng.markerState(objFound.distance) : 'route';
        objText = state === 'here'
          ? `${obj}  ${arrow} ${objDispDist}t · here`
          : `${obj}  ${arrow} ${objDispDist}t`;
      } else if (objTarget) {
        const dx = objTarget.x - p.x, dy = objTarget.y - p.y;
        const distTiles = Math.round(Math.hypot(dx, dy) / TILE);
        const dirs = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
        const arrow = dirs[Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) + 360) / 45) % 8];
        objText = `${obj}  ${arrow} ${distTiles}t${distTiles <= 3 ? ' · here' : ''}`;
      }
      ctx.fillText(objText, VIEW_W / 2, 42);
    }

    // =========================================================================
    // 3) TOP-RIGHT: Offscreen-Cached Biome Minimap + Gold/Key/Kills + Mute/Pause
    // =========================================================================
    const MM = 3; // px per tile (was 2 — minimap 50% larger)
    const mmW = GRID_W * MM;
    const mmH = GRID_H * MM;
    const mmX = VIEW_W - mmW - 22;
    const mmY = 16;

    roundRect(ctx, mmX - 8, mmY - 6, mmW + 16, mmH + 38, 10);
    ctx.fillStyle = 'rgba(13, 10, 24, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 72, 0.44)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawGoldCorners(ctx, mmX - 8, mmY - 6, mmW + 16, mmH + 38);

    const mm = ensureMinimap(G.dungeon);
    if (mm) ctx.drawImage(mm, mmX, mmY);

    if (G.dungeon.stairs) {
      // Objective markers always show on the minimap (routing aid, not
      // fog-of-war content): stairs square, boss/key diamond, door dot.
      const st = G.dungeon.stairs;
      ctx.fillStyle = p.hasKey ? '#ffd166' : '#a78bfa';
      ctx.fillRect(mmX + st.x * MM - 3, mmY + st.y * MM - 3, 7, 7);
      ctx.strokeStyle = '#0d0917'; ctx.lineWidth = 1;
      ctx.strokeRect(mmX + st.x * MM - 3, mmY + st.y * MM - 3, 7, 7);
    }
    if (objTarget && objTarget.kind === 'boss') {
      const bx = mmX + Math.floor(objTarget.x / TILE) * MM + 1.5;
      const by = mmY + Math.floor(objTarget.y / TILE) * MM + 1.5;
      const pulse = 4.5 + Math.sin((G.time || 0) * 5) * 1.2;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(bx, by - pulse); ctx.lineTo(bx + pulse, by);
      ctx.lineTo(bx, by + pulse); ctx.lineTo(bx - pulse, by);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0d0917'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (objWaypoint && (objWaypoint.kind === 'doorway' || objWaypoint.kind === 'turn')) {
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(mmX + objWaypoint.x * MM + 1.5, mmY + objWaypoint.y * MM + 1.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0d0917'; ctx.lineWidth = 1; ctx.stroke();
    }
    const visMap = G.dungeon.visible;
    const isArenaMap = G.runMode === 'bossrush' || (G.depth >= FINAL_FLOOR && G.runMode !== 'endless');
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const tx = Math.floor(m.x / TILE), ty = Math.floor(m.y / TILE);
      const seen = isArenaMap || (visMap ? (visMap[ty] && visMap[ty][tx]) : (G.dungeon.explored[ty] && G.dungeon.explored[ty][tx]));
      if (seen) {
        ctx.fillStyle = m.keyBearer ? '#ffd166' : m.vaultGuard ? '#f59e0b' : '#ef4444';
        ctx.fillRect(mmX + tx * MM - 1.5, mmY + ty * MM - 1.5, m.keyBearer ? 6 : 3.5, m.keyBearer ? 6 : 3.5);
      }
    }
    if (G.dungeon.arenaSpec && G.dungeon.arenaSpec.conduitPylons) {
      for (const pl of G.dungeon.arenaSpec.conduitPylons) {
        if (!pl.lit || pl.destroyed) continue;
        const px = Math.floor(pl.x / TILE), py = Math.floor(pl.y / TILE);
        ctx.fillStyle = '#ff9a3c';
        ctx.fillRect(mmX + px * MM - 2.5, mmY + py * MM - 2.5, 5.5, 5.5);
      }
    }
    // Guidance markers on explored tiles: merchant (gold $), checkpoint (amber), shrine (violet)
    for (const pr of G.props) {
      if (pr.broken) continue;
      const kind = pr.kind;
      if (kind !== 'merchant' && kind !== 'checkpoint' && kind !== 'shrine') continue;
      const mtx = Math.floor(pr.x / TILE), mty = Math.floor(pr.y / TILE);
      if (!isArenaMap && !(G.dungeon.explored[mty] && G.dungeon.explored[mty][mtx])) continue;
      ctx.fillStyle = kind === 'merchant' ? '#ffd166' : kind === 'checkpoint' ? '#f59e0b' : '#c084fc';
      ctx.beginPath();
      ctx.arc(mmX + mtx * MM + 1.5, mmY + mty * MM + 1.5, kind === 'merchant' ? 3.6 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0d0917'; ctx.lineWidth = 1; ctx.stroke();
    }
    const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(mmX + ptx * MM - 3, mmY + pty * MM - 3, 6.5, 6.5);

    const cy = mmY + mmH + 17;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(mmX + 5, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillText(`${p.gold}g`, mmX + 13, cy + 0.5);

    ctx.fillStyle = p.hasKey ? '#4ade80' : '#94a3b8';
    ctx.fillText(p.hasKey ? 'KEY OK' : 'NO KEY', mmX + 52, cy + 0.5);

    drawIcon(ctx, 'sword', mmX + mmW - 22, cy, 6.5, '#cbd5e1');
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'right';
    ctx.fillText(`${G.kills}`, mmX + mmW, cy + 0.5);

    const muteBtn = { x: mmX - 78, y: 14, w: 30, h: 28, action: 'toggle_mute' };
    const pauseBtn = { x: mmX - 44, y: 14, w: 30, h: 28, action: 'toggle_pause' };
    hitboxes.push(muteBtn, pauseBtn);
    const muted = ED.audio && ED.audio.isMuted();
    for (const b of [muteBtn, pauseBtn]) {
      roundRect(ctx, b.x, b.y, b.w, b.h, 6);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.80)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(183, 156, 255, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const cx2 = b.x + b.w / 2;
      const cy2 = b.y + b.h / 2;
      ctx.strokeStyle = '#e2e8f0';
      ctx.fillStyle = '#e2e8f0';
      ctx.lineWidth = 1.8;
      if (b.action === 'toggle_mute') {
        ctx.beginPath();
        ctx.moveTo(cx2 - 7, cy2 - 3); ctx.lineTo(cx2 - 3, cy2 - 3);
        ctx.lineTo(cx2 + 1, cy2 - 6); ctx.lineTo(cx2 + 1, cy2 + 6);
        ctx.lineTo(cx2 - 3, cy2 + 3); ctx.lineTo(cx2 - 7, cy2 + 3);
        ctx.closePath();
        ctx.fill();
        if (muted) {
          ctx.strokeStyle = '#f43f5e';
          ctx.beginPath();
          ctx.moveTo(cx2 + 4, cy2 - 4); ctx.lineTo(cx2 + 9, cy2 + 4);
          ctx.moveTo(cx2 + 9, cy2 - 4); ctx.lineTo(cx2 + 4, cy2 + 4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(cx2 + 2, cy2, 4.5, -0.7, 0.7);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx2 + 2, cy2, 7.5, -0.65, 0.65);
          ctx.stroke();
        }
      } else {
        ctx.fillRect(cx2 - 5, cy2 - 6, 3.5, 12);
        ctx.fillRect(cx2 + 1.5, cy2 - 6, 3.5, 12);
      }
    }

    // =========================================================================
    // 3b) Boss nameplate (screen-space, above the boss), center banner, bark
    // =========================================================================
    {
      const zoom = (ED.world && ED.world.WORLD_ZOOM) || 1.3;
      const toScreen = (wx, wy) => ({
        x: VIEW_W / 2 + (wx - G.cam.x) * zoom,
        y: VIEW_H / 2 + (wy - G.cam.y) * zoom,
      });
      const plateBoss = warden || floorBoss;
      if (plateBoss && G.mode === 'playing') {
        const sp = toScreen(plateBoss.x, plateBoss.y);
        if (sp.x > -80 && sp.x < VIEW_W + 80 && sp.y > 40 && sp.y < VIEW_H + 40) {
          const label = `⚔ ${(plateBoss.name || 'Boss').toUpperCase()}`;
          ctx.font = '900 12px Georgia, serif';
          const tw = ctx.measureText(label).width;
          const pw = Math.max(120, tw + 24);
          const px3 = sp.x - pw / 2, py3 = sp.y - 86;
          roundRect(ctx, px3, py3, pw, 34, 7);
          ctx.fillStyle = 'rgba(13, 10, 24, 0.88)';
          ctx.fill();
          ctx.strokeStyle = plateBoss.color || '#ffd166';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = plateBoss.color || '#ffd166';
          ctx.textAlign = 'center';
          ctx.fillText(label, sp.x, py3 + 13);
          const frac3 = Math.max(0, Math.min(1, plateBoss.hp / Math.max(1, plateBoss.maxHp)));
          roundRect(ctx, px3 + 8, py3 + 21, pw - 16, 7, 3);
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fill();
          if (frac3 > 0) {
            roundRect(ctx, px3 + 8, py3 + 21, (pw - 16) * frac3, 7, 3);
            ctx.fillStyle = plateBoss.color || '#ffd166';
            ctx.fill();
          }
        }
      }
      if (G.banner && G.mode === 'playing') {
        const b = G.banner;
        const alpha = Math.max(0, Math.min(1, b.ttl / 0.5, (b.maxTtl - b.ttl) / 0.25 + 0.2));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = '900 30px Georgia, serif';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 5;
        ctx.strokeText(b.title, VIEW_W / 2, 118);
        ctx.fillStyle = b.color || '#ffd166';
        ctx.fillText(b.title, VIEW_W / 2, 118);
        if (b.sub) {
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.strokeText(b.sub, VIEW_W / 2, 142);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(b.sub, VIEW_W / 2, 142);
        }
        ctx.restore();
      }
      const bark = G._barks && G._barks.current;
      if (bark && G.mode === 'playing') {
        const sp = toScreen(p.x, p.y);
        const alpha = Math.max(0, Math.min(1, bark.ttl / 0.6));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'italic 600 13px Georgia, serif';
        const tw = ctx.measureText(bark.text).width;
        const bw3 = tw + 26, bh3 = 26;
        const bx3 = Math.max(8, Math.min(VIEW_W - bw3 - 8, sp.x - bw3 / 2));
        // Sit above the hero floater lanes (top lane ~173px up on screen)
        // so bark text never covers LEVEL/skill/heal floaters.
        let heroLanes = 0;
        if (G.fx && G.fx.floaters) G.fx.floaters.forEachActive((f) => { if (f.hero) heroLanes = Math.max(heroLanes, f.lane + 1); });
        let by3 = Math.max(70, sp.y - 104 - heroLanes * 34);
        if (G.banner) by3 = Math.max(by3, 152); // never cover the boss banner text
        roundRect(ctx, bx3, by3, bw3, bh3, 13);
        ctx.fillStyle = 'rgba(13, 10, 24, 0.82)';
        ctx.fill();
        ctx.strokeStyle = bark.priority ? 'rgba(255, 209, 102, 0.75)' : 'rgba(183, 156, 255, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'center';
        ctx.fillText(bark.text, bx3 + bw3 / 2, by3 + 17);
        ctx.restore();
      }
    }

    // =========================================================================
    // 4) BOTTOM-CENTER: Gear (Weapon + Armor) · Q/R Class Skills · 1–4 Consumables
    // =========================================================================
    const slotW = 44, gap = 6;
    const keys = ['potion', 'scroll', 'bomb', 'elixir'];
    // Total belt width: 8 slots (Weapon, Armor, Q, R, 1, 2, 3, 4) + 2 dividers
    const barW = 8 * slotW + 7 * gap + 18;
    const barX = Math.round((VIEW_W - barW) / 2);
    const barY = VIEW_H - 60;

    // Active Weapon & Armor micro-tag directly above inventory belt
    roundRect(ctx, barX - 8, barY - 22, barW + 16, 17, 5);
    ctx.fillStyle = 'rgba(13, 10, 24, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 9.8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${p.weapon.name} (${stNow.dmg} DMG · ${p.weapon.type.toUpperCase()})  ·  ${p.armor.name} (${stNow.armor} ARM)  ·  [Tab] Pack`,
      VIEW_W / 2,
      barY - 13.5
    );

    // Slot 0: Equipped Weapon
    let curX = barX;
    const wRar = cfg.RARITIES[p.weapon.rarity] ? cfg.RARITIES[p.weapon.rarity].color : '#ffd166';
    hitboxes.push({ x: curX, y: barY, w: slotW, h: 44, action: 'open_pack' });
    roundRect(ctx, curX, barY, slotW, 44, 8);
    ctx.fillStyle = 'rgba(20, 15, 36, 0.90)';
    ctx.fill();
    ctx.strokeStyle = wRar;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (ED.hallArt && ED.hallArt.drawWeaponIcon) {
      ctx.save();
      ctx.translate(curX + slotW / 2, barY + 22);
      ED.hallArt.drawWeaponIcon(ctx, p.weapon, wRar, 0.9);
      ctx.restore();
    }
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${stNow.dmg}`, curX + slotW - 4, barY + 37);

    // Slot 1: Equipped Armor
    curX += slotW + gap;
    hitboxes.push({ x: curX, y: barY, w: slotW, h: 44, action: 'open_pack' });
    roundRect(ctx, curX, barY, slotW, 44, 8);
    ctx.fillStyle = 'rgba(20, 15, 36, 0.90)';
    ctx.fill();
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawIcon(ctx, 'shield', curX + slotW / 2, barY + 20, 12, '#60a5fa');
    ctx.fillStyle = '#93c5fd';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${stNow.armor}`, curX + slotW - 4, barY + 37);

    // Divider 1
    curX += slotW + gap;
    ctx.fillStyle = 'rgba(183, 156, 255, 0.25)';
    ctx.fillRect(curX + 2, barY + 6, 1.5, 32);
    curX += 9;

    // Slots 2 & 3: Q & R Active Class Skills (resolved from player's selected skill loadout!)
    const qDef = prog.resolveClassSkill ? prog.resolveClassSkill(p, 'q') : (cls.skills && cls.skills.q);
    const rDef = prog.resolveClassSkill ? prog.resolveClassSkill(p, 'r') : (cls.skills && cls.skills.r);
    const skillSlots = [
      { key: 'q', label: 'Q', def: qDef, icon: 'bolt', action: 'cast_skill', payload: 'q' },
      { key: 'r', label: 'R', def: rDef, icon: 'star', action: 'cast_skill', payload: 'r' },
    ];
    for (const sk of skillSlots) {
      const def = sk.def || { name: 'Skill', cost: 25, cd: 5 };
      const cdLeft = (p.skillCd && p.skillCd[sk.key]) || 0;
      const ready = cdLeft <= 0 && resVal >= def.cost;
      hitboxes.push({ x: curX, y: barY, w: slotW, h: 44, action: sk.action, payload: sk.payload });
      roundRect(ctx, curX, barY, slotW, 44, 8);
      ctx.fillStyle = ready ? 'rgba(26, 19, 48, 0.92)' : 'rgba(14, 11, 24, 0.65)';
      ctx.fill();
      ctx.strokeStyle = ready ? resDef.color : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = ready ? 1.9 : 1.2;
      ctx.stroke();

      drawIcon(ctx, sk.icon, curX + slotW / 2, barY + 21, 11, ready ? resDef.color : '#64748b');

      // Cooldown curtain overlay
      if (cdLeft > 0) {
        const frac = Math.min(1, cdLeft / Math.max(0.5, def.cd));
        ctx.fillStyle = 'rgba(9, 6, 18, 0.68)';
        ctx.fillRect(curX + 2, barY + 2 + (1 - frac) * 40, slotW - 4, frac * 40);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.ceil(cdLeft)}`, curX + slotW / 2, barY + 23);
      }

      // Key badge & resource cost
      ctx.fillStyle = ready ? '#ffffff' : '#94a3b8';
      ctx.font = '900 9px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(sk.label, curX + 5, barY + 10.5);

      ctx.fillStyle = resVal >= def.cost ? resDef.color : '#f43f5e';
      ctx.font = '800 8.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${def.cost}`, curX + slotW - 4, barY + 37);

      curX += slotW + gap;
    }

    // Divider 2
    ctx.fillStyle = 'rgba(183, 156, 255, 0.25)';
    ctx.fillRect(curX + 2, barY + 6, 1.5, 32);
    curX += 9;

    // Slots 4–7: Consumables (1–4)
    keys.forEach((k) => {
      const count = (p.items && p.items[k]) || 0;
      const item = ITEMS[k];
      hitboxes.push({ x: curX, y: barY, w: slotW, h: 44, action: 'use_item', item: k });
      roundRect(ctx, curX, barY, slotW, 44, 8);
      ctx.fillStyle = count > 0 ? 'rgba(16, 12, 30, 0.88)' : 'rgba(16, 12, 30, 0.50)';
      ctx.fill();
      ctx.strokeStyle = count > 0 ? item.color : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = count > 0 ? 1.8 : 1.1;
      ctx.stroke();

      ctx.fillStyle = count > 0 ? item.color : '#475569';
      ctx.beginPath();
      ctx.arc(curX + slotW / 2, barY + 21, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.key, curX + 5, barY + 10.5);

      ctx.fillStyle = count > 0 ? '#fff' : '#64748b';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`x${count}`, curX + slotW - 4, barY + 37);
      // Empty-slot press feedback: red flash border + shake offset
      if (G.slotFlash && G.slotFlash.key === k && (G.time || 0) - G.slotFlash.at < 0.45) {
        const age = (G.time || 0) - G.slotFlash.at;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${Math.max(0, 1 - age / 0.45)})`;
        ctx.lineWidth = 2.4;
        roundRect(ctx, curX + Math.sin(age * 60) * 2, barY, slotW, 44, 8);
        ctx.stroke();
        ctx.restore();
      }
      curX += slotW + gap;
    });

    // =========================================================================
    // 5) BOTTOM-LEFT: Auto-Sized Tutorial Step OR 2-Line Fading Event Log (zero overlap with belt!)
    // =========================================================================
    const maxLeftW = Math.max(260, barX - 28);
    const tutStep = ED.tutorial && ED.tutorial.currentStep(G);
    if (tutStep && G.mode === 'playing') {
      ctx.font = '600 11.5px system-ui, sans-serif';
      const hintW = ctx.measureText(tutStep.hint).width;
      const boxW = Math.min(maxLeftW, Math.max(300, hintW + 24));
      roundRect(ctx, 16, VIEW_H - 62, boxW, 46, 8);
      ctx.fillStyle = 'rgba(13, 10, 24, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#5eead4';
      ctx.font = '800 9.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`GUIDE ${G.tutorial.step + 1}/${ED.tutorial.STEPS.length} · ${tutStep.title.toUpperCase()}   [H] SKIP`, 26, VIEW_H - 46);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(tutStep.hint, 26, VIEW_H - 28, boxW - 20);
    } else if (G.log && G.log.length) {
      const lines = G.log.slice(0, 2);
      lines.forEach((entry, idx) => {
        const alpha = Math.min(1, entry.time);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '600 11.5px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 3;
        const ly = VIEW_H - 22 - idx * 17;
        ctx.strokeText(entry.text, 20, ly, maxLeftW);
        ctx.fillStyle = entry.color || '#f8fafc';
        ctx.fillText(entry.text, 20, ly, maxLeftW);
        ctx.restore();
      });
    }

    // Single-line proximity interact banner above hotbar
    if (G.nearHint && G.mode === 'playing') {
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090612';
      ctx.lineWidth = 3.2;
      ctx.strokeText(G.nearHint, VIEW_W / 2, barY - 37);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(G.nearHint, VIEW_W / 2, barY - 37);
    }

    // =========================================================================
    // 6) BOTTOM-RIGHT: Quiet Single-Line Controls Legend (clears belt right edge!)
    // =========================================================================
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('LMB Fast · RMB Heavy · Q/R Skills · Shift/C Evade · X Sneak · E/F · Tab', VIEW_W - 16, VIEW_H - 18, Math.max(260, VIEW_W - (barX + barW) - 34));

    ctx.restore();
    G.hudHitboxes = hitboxes;
  }

  const hud = { renderHud };
  ED.hud = hud;
  if (typeof module !== 'undefined' && module.exports) module.exports = hud;
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Emberdeep — Title Screen & In-Game Modals
// Includes Race (4), Class (5), Difficulty (4), Mode (4), Power, Stats, d20 Check, Shop, Pack, Pause & End
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config;
  const spr = ED.sprites;
  const prog = ED.progression;

  const { VIEW_W, VIEW_H, RACES, CLASSES, DIFFICULTIES, PET_KINDS, COMPANION_KINDS, PREMADE_HEROES, RARITIES, STAT_CAP, MAX_POWER_SLOTS, MAX_POWER_RANK, FINAL_FLOOR, CAMPAIGN_COUNTS, WEAPONS, ARMORS, MONSTERS, FLOOR_BOSSES, resolveAlliesForBuild } = cfg;
  const { roundRect, cel, drawGlow, runeCircle } = spr;

  function drawBackdrop(ctx, alpha = 0.64) {
    ctx.fillStyle = `rgba(9, 6, 18, ${alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawButton(ctx, hitboxes, rect, label, opts = {}) {
    const hovered = opts.mouse &&
      opts.mouse.x >= rect.x && opts.mouse.x <= rect.x + rect.w &&
      opts.mouse.y >= rect.y && opts.mouse.y <= rect.y + rect.h;
    hitboxes.push({ ...rect, action: opts.action, payload: opts.payload });

    ctx.save();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, opts.r || 8);
    ctx.fillStyle = opts.disabled ? 'rgba(30,27,46,0.5)' :
      opts.primary ? (hovered ? '#ffe082' : '#ffd166') :
      (hovered ? 'rgba(91, 80, 130, 0.85)' : 'rgba(26, 20, 44, 0.90)');
    ctx.fill();
    ctx.strokeStyle = opts.disabled ? 'rgba(148,163,184,0.2)' :
      opts.primary ? '#fff3c4' : (opts.accent || 'rgba(183, 156, 255, 0.55)');
    ctx.lineWidth = opts.primary ? 2 : 1.4;
    ctx.stroke();

    ctx.fillStyle = opts.disabled ? '#64748b' : (opts.primary ? '#140c04' : '#f8fafc');
    ctx.font = opts.font || (opts.primary ? '900 15px system-ui, sans-serif' : '700 13px system-ui, sans-serif');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
    ctx.restore();
  }

  // Preload bespoke static Emberdeep title key art from inside game/assets/ (zero external URLs!)
  let titleArtImg = null;
  let titleArtLoaded = false;
  if (typeof Image !== 'undefined') {
    titleArtImg = new Image();
    titleArtImg.onload = () => { titleArtLoaded = true; };
    titleArtImg.src = './assets/title-keyart.jpg';
  }

  function drawTrackedText(ctx, text, x, y, tracking) {
    let cx = x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + tracking;
    }
    return cx - tracking;
  }

  // ---- Pixel-Perfect Editorial Title Screen + Full Race/Class/Difficulty/Mode Loadout Modal ----
  function renderTitle(ctx, G, mouse) {
    const hitboxes = [];
    const time = G.time || 0;

    ctx.fillStyle = '#06070c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (titleArtImg && titleArtLoaded) {
      const iw = titleArtImg.naturalWidth || VIEW_W;
      const ih = titleArtImg.naturalHeight || VIEW_H;
      const scale = Math.max(VIEW_W / iw, VIEW_H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = VIEW_W - dw;
      const dy = (VIEW_H - dh) * 0.5;
      ctx.drawImage(titleArtImg, dx, dy, dw, dh);

      const leftFade = ctx.createLinearGradient(0, 0, VIEW_W * 0.54, 0);
      leftFade.addColorStop(0, '#06070c');
      leftFade.addColorStop(0.58, 'rgba(6, 7, 12, 0.96)');
      leftFade.addColorStop(0.84, 'rgba(6, 7, 12, 0.42)');
      leftFade.addColorStop(1, 'rgba(6, 7, 12, 0)');
      ctx.fillStyle = leftFade;
      ctx.fillRect(0, 0, VIEW_W * 0.58, VIEW_H);

      const flicker = Math.sin(time * 5.2) * 0.04 + Math.cos(time * 8.7) * 0.025;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawGlow(ctx, VIEW_W * 0.728, VIEW_H * 0.285, 130, '#ff9830', 0.16 + flicker);
      drawGlow(ctx, VIEW_W * 0.672, VIEW_H * 0.635, 92, '#ffd166', 0.14 + flicker * 0.8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, VIEW_W * 0.7, 0);
      grad.addColorStop(0, 'rgba(6, 7, 12, 0.96)');
      grad.addColorStop(0.6, 'rgba(8, 10, 18, 0.88)');
      grad.addColorStop(1, 'rgba(8, 10, 18, 0.25)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    if (ED.lighting && ED.lighting.renderAmbientEmbers) {
      ED.lighting.renderAmbientEmbers(ctx, time, 'high', 1);
    }

    const botFade = ctx.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H);
    botFade.addColorStop(0, 'rgba(6, 7, 12, 0)');
    botFade.addColorStop(1, 'rgba(6, 7, 12, 0.88)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, VIEW_H - 90, VIEW_W, 90);

    // 2) Left-Aligned Vertically Balanced Hero Lockup
    const lx = 78;
    const cy = 308;

    drawGlow(ctx, lx + 24, cy + 4, 48, '#f59e0b', 0.22 + Math.sin(time * 4) * 0.04);
    ctx.save();
    ctx.translate(lx + 24, cy + 4);
    ctx.beginPath();
    ctx.moveTo(0, -34); ctx.lineTo(22, -16); ctx.lineTo(18, 22);
    ctx.lineTo(0, 32); ctx.lineTo(-18, 22); ctx.lineTo(-22, -16);
    ctx.closePath();
    ctx.fillStyle = '#0c0f18';
    ctx.fill();
    ctx.strokeStyle = '#e58a15';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -25); ctx.lineTo(14, -12); ctx.lineTo(11, 16);
    ctx.lineTo(0, 23); ctx.lineTo(-11, 16); ctx.lineTo(-14, -12);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(8, 0, 0, 12);
    ctx.quadraticCurveTo(-8, 0, 0, -14);
    ctx.closePath();
    ctx.fillStyle = '#ff9d2e';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.quadraticCurveTo(4, 2, 0, 9);
    ctx.quadraticCurveTo(-4, 2, 0, -7);
    ctx.closePath();
    ctx.fillStyle = '#fff7d6';
    ctx.fill();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-16, 29); ctx.lineTo(16, 29);
    ctx.stroke();
    ctx.restore();

    const titleX = lx + 68;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px Georgia, "Times New Roman", serif';
    ctx.fillStyle = '#f8fafc';
    const endX = drawTrackedText(ctx, 'EMBERDEEP', titleX, cy - 2, 5.5);

    const ruleY = cy + 25;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(titleX + 4, ruleY);
    ctx.lineTo(endX - 4, ruleY);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(titleX - 1, ruleY); ctx.lineTo(titleX + 4, ruleY - 3.2);
    ctx.lineTo(titleX + 9, ruleY); ctx.lineTo(titleX + 4, ruleY + 3.2);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(endX + 1, ruleY); ctx.lineTo(endX - 4, ruleY - 3.2);
    ctx.lineTo(endX - 9, ruleY); ctx.lineTo(endX - 4, ruleY + 3.2);
    ctx.closePath(); ctx.fill();

    ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    drawTrackedText(ctx, 'THE LANTERN BELOW', titleX + 1, cy + 46, 3.2);
    ctx.restore();

    // 3) Clean Single Primary Action Column (Mode & Difficulty live in Wizard Step 5!)
    const btnY = cy + 94;
    const startRect = { x: lx, y: btnY, w: 320, h: 52 };

    const startHover = mouse &&
      mouse.x >= startRect.x && mouse.x <= startRect.x + startRect.w &&
      mouse.y >= startRect.y && mouse.y <= startRect.y + startRect.h;
    hitboxes.push({ ...startRect, action: 'open_charselect', payload: G.selectedMode || 'explore' });
    ctx.save();
    roundRect(ctx, startRect.x, startRect.y, startRect.w, startRect.h, 7);
    const ctaGrad = ctx.createLinearGradient(0, startRect.y, 0, startRect.y + startRect.h);
    ctaGrad.addColorStop(0, startHover ? '#fbbf24' : '#f09418');
    ctaGrad.addColorStop(1, startHover ? '#d97706' : '#c96f0c');
    ctx.fillStyle = ctaGrad;
    ctx.fill();
    ctx.strokeStyle = startHover ? '#fef3c7' : '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#140b03';
    ctx.font = '800 14.5px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START DESCENT', startRect.x + startRect.w / 2, startRect.y + startRect.h / 2 + 0.5);
    ctx.restore();

    // Secondary quick-start: straight in as the default hero, no wizard.
    {
      const quickRect = { x: lx, y: btnY + 62, w: 320, h: 40 };
      const quickHover = mouse &&
        mouse.x >= quickRect.x && mouse.x <= quickRect.x + quickRect.w &&
        mouse.y >= quickRect.y && mouse.y <= quickRect.y + quickRect.h;
      hitboxes.push({ ...quickRect, action: 'quick_descend' });
      ctx.save();
      roundRect(ctx, quickRect.x, quickRect.y, quickRect.w, quickRect.h, 7);
      ctx.fillStyle = quickHover ? 'rgba(38, 28, 64, 0.94)' : 'rgba(13, 17, 28, 0.86)';
      ctx.fill();
      ctx.strokeStyle = quickHover ? 'rgba(255, 209, 102, 0.85)' : 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = quickHover ? '#fef3c7' : '#e2e8f0';
      ctx.font = '700 12.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Quick Descend as Kaelen', quickRect.x + quickRect.w / 2, quickRect.y + quickRect.h / 2 + 0.5);
      ctx.restore();
    }

    if (G.hasCheckpointSave) {
      const contRect = { x: lx, y: btnY + 112, w: 320, h: 40 };
      const contHover = mouse &&
        mouse.x >= contRect.x && mouse.x <= contRect.x + contRect.w &&
        mouse.y >= contRect.y && mouse.y <= contRect.y + contRect.h;
      hitboxes.push({ ...contRect, action: 'continue_save' });
      ctx.save();
      roundRect(ctx, contRect.x, contRect.y, contRect.w, contRect.h, 7);
      ctx.fillStyle = contHover ? 'rgba(28, 34, 52, 0.94)' : 'rgba(13, 17, 28, 0.86)';
      ctx.fill();
      ctx.strokeStyle = contHover ? 'rgba(245, 158, 11, 0.80)' : 'rgba(245, 158, 11, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = contHover ? '#fef3c7' : '#e2e8f0';
      ctx.font = '600 12.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Continue from Checkpoint  [C]', contRect.x + contRect.w / 2, contRect.y + contRect.h / 2 + 0.5);
      ctx.restore();
    }

    // Subtle unboxed Expedition Codex scope line
    const whisperY = btnY + (G.hasCheckpointSave ? 170 : 124);
    const wCount = WEAPONS ? WEAPONS.length : 49;
    const mCount = MONSTERS ? Object.keys(MONSTERS).length : 29;
    const bCount = FLOOR_BOSSES ? Object.keys(FLOOR_BOSSES).length : 12;
    const itemCount = (CAMPAIGN_COUNTS && CAMPAIGN_COUNTS.items) || (wCount + (ARMORS ? ARMORS.length : 14) + 22);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.86)';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('Build your Keeper, skills, mode & difficulty step by step.', lx + 1, whisperY);

    ctx.fillStyle = 'rgba(212, 163, 72, 0.90)';
    ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${FINAL_FLOOR || 24} Floors  ·  190+ Chambers  ·  ${mCount} Monster Kinds  ·  ${bCount} Bosses  ·  ${wCount} Weapons  ·  ${itemCount} Items & Relics`,
      lx + 1,
      whisperY + 23
    );
    ctx.restore();

    // 4) Single Centered Minimal Controls Strip Along Bottom Edge
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.font = '500 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      'WASD Move  ·  LMB Fast Combo  ·  RMB Heavy Break  ·  Q/R Class Skills  ·  Shift Dash  ·  C Roll  ·  X Sneak  ·  E Check  ·  Tab Pack',
      VIEW_W / 2,
      VIEW_H - 40
    );
    // Honest provenance disclosure (matches README wording)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      'Emberdeep — a fully AI-generated game project by Ali Mahmoudnia · built by AI coding agents under human direction',
      VIEW_W / 2,
      VIEW_H - 18
    );
    ctx.restore();

    G.uiHitboxes = hitboxes;
  }

  // ---- Sleek Multi-Step Character Creation Wizard (5 Focused Steps, Generous Whitespace, Zero Clutter) ----
  function renderCharSelect(ctx, G, mouse) {
    const hitboxes = [];
    const time = G.time || 0;
    const cs = G.charSelect || {
      step: 0,
      presetId: 'kaelen', name: 'Kaelen Voss', title: 'Crimson Lantern-Knight',
      raceId: G.selectedRace || 'human', classId: G.selectedClass || 'vanguard',
      selectedSkills: { q: 'whirlwind', r: 'sovereign_slam' },
      bonusStats: { STR: 2, AGI: 0, VIT: 2, INT: 0, LUK: 0 },
      bonusPointsLeft: 0, appearance: {},
    };
    const step = Math.max(0, Math.min(4, cs.step || 0));
    const preview = (ED.main && ED.main.getCharSelectPreviewPlayer)
      ? ED.main.getCharSelectPreviewPlayer(cs)
      : {
          presetId: cs.presetId, name: cs.name, raceId: cs.raceId, classId: cs.classId,
          stats: { STR: 2, AGI: 1, VIT: 2, INT: 0, LUK: 0 },
          powers: {}, weapon: CLASSES[cs.classId || 'vanguard'].weapon,
          armor: cfg.ARMORS[0], appearance: cs.appearance || {},
        };
    const pStats = prog.buildStats(preview);
    const race = RACES[cs.raceId] || RACES.human;
    const cls = CLASSES[cs.classId] || CLASSES.vanguard;
    const allies = resolveAlliesForBuild ? resolveAlliesForBuild(cs.raceId, cs.classId) : { petKind: 'fox', companionKind: 'sera' };
    const petDef = (PET_KINDS && PET_KINDS[allies.petKind]) || PET_KINDS.fox;
    const compDef = (COMPANION_KINDS && COMPANION_KINDS[allies.companionKind]) || {
      id: 'sera', name: 'Sera', title: 'Frost Scout', color: '#5eead4',
      desc: 'Agile frost-blade scout applying Chill & Bleed.', maxHp: 94,
    };
    const presetObj = (PREMADE_HEROES && PREMADE_HEROES.find((h) => h.id === cs.presetId)) || (PREMADE_HEROES && PREMADE_HEROES[0]) || { lore: '' };
    const rName = (cls.resource && (cls.resource.label || cls.resource.name)) || 'ENERGY';

    // 1) Calm Deep Obsidian Sanctuary Background (60% restful negative space)
    const bgGrad = ctx.createRadialGradient(VIEW_W * 0.36, VIEW_H * 0.42, 40, VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.78);
    bgGrad.addColorStop(0, '#18122b');
    bgGrad.addColorStop(0.55, '#0b0916');
    bgGrad.addColorStop(1, '#05050a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (ED.lighting && ED.lighting.renderAmbientEmbers) {
      ED.lighting.renderAmbientEmbers(ctx, time, 'medium', 24);
    }

    // 2) Clean Top Editorial 5-Step Stepper Bar (y: 0..80)
    ctx.fillStyle = 'rgba(8, 6, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, 80);
    ctx.fillStyle = 'rgba(212, 163, 72, 0.22)';
    ctx.fillRect(0, 80, VIEW_W, 1);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 14px Georgia, "Times New Roman", serif';
    drawTrackedText(ctx, 'EMBERDEEP', 36, 40, 2.4);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`Step ${step + 1} of 5`, VIEW_W - 36, 40);
    ctx.restore();

    const stepDefs = [
      { id: 0, num: '01', label: 'Choose Keeper' },
      { id: 1, num: '02', label: 'Lineage & Calling' },
      { id: 2, num: '03', label: 'Class Skills' },
      { id: 3, num: '04', label: 'Attributes' },
      { id: 4, num: '05', label: 'Mode & Difficulty' },
    ];
    const tabW = 166;
    const totalTabW = stepDefs.length * tabW;
    const tabX0 = Math.round((VIEW_W - totalTabW) / 2);

    stepDefs.forEach((sd, i) => {
      const tx = tabX0 + i * tabW;
      const isActive = step === sd.id;
      const isDone = step > sd.id;
      const hov = mouse && mouse.x >= tx && mouse.x <= tx + tabW && mouse.y >= 10 && mouse.y <= 76;
      hitboxes.push({ x: tx, y: 10, w: tabW, h: 66, action: 'cs_set_step', payload: sd.id });

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isActive ? '#ffd166' : isDone ? '#4ade80' : hov ? '#cbd5e1' : '#64748b';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillText(isDone ? `${sd.num} · DONE` : sd.num, tx + tabW / 2, 27);

      ctx.fillStyle = isActive ? '#f8fafc' : hov ? '#e2e8f0' : '#94a3b8';
      ctx.font = isActive ? '700 13.5px Georgia, serif' : '500 13px system-ui, sans-serif';
      ctx.fillText(sd.label, tx + tabW / 2, 49);

      if (isActive) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(tx + 24, 77, tabW - 48, 3);
      }
      ctx.restore();
    });

    // =========================================================================
    // 3) STEP CONTENT AREA (y: 96..626 — Huge Open Editorial Stage)
    // =========================================================================
    if (step === 0) {
      // ---- STEP 1: CHOOSE YOUR KEEPER (Hero Spotlight + Clean Horizontal 6-Hero Dock) ----
      const stageCx = 350;
      const stageCy = 294;

      if (ED.charArt && ED.charArt.drawHeroPreview) {
        ED.charArt.drawHeroPreview(ctx, stageCx, stageCy, 3.35, preview, time);
      }

      // Open unboxed right-hand editorial profile
      const infoX = 548;
      const infoW = 636;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = cls.color || '#ffd166';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText((cs.title || race.epithet).toUpperCase(), infoX, 152);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 36px Georgia, "Times New Roman", serif';
      ctx.fillText(cs.name || `${race.name} ${cls.name}`, infoX, 192, infoW);

      // Clean typographic metadata (zero pills!)
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 13.5px system-ui, sans-serif';
      ctx.fillText(
        `${race.name}  ·  ${cls.name}  ·  ${preview.weapon.name}  ·  ${rName}`,
        infoX, 232, infoW
      );

      // Hairline divider
      ctx.fillStyle = 'rgba(212, 163, 72, 0.28)';
      ctx.fillRect(infoX, 256, infoW, 1);

      // Lore excerpt
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 14px system-ui, -apple-system, sans-serif';
      drawWrappedTextLeft(ctx, presetObj.lore || `${race.short} — ${cls.short}`, infoX, 282, infoW - 20, 22);

      // Key Highlights (Weapon + Allies, unboxed)
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.fillText('STARTER ARSENAL & ATTUNED ALLIES', infoX, 344);

      ctx.fillStyle = '#fef3c7';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(
        `${preview.weapon.name} (${pStats.dmg} DMG · ${preview.weapon.element.toUpperCase()})   ·   ${petDef.name} (bond at Mara's merchant stall with gold)   ·   ${compDef.name} (${compDef.title})`,
        infoX, 368, infoW
      );

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText(
        `Base Stats:  ${pStats.maxHp} HP  ·  ${pStats.armor} Armor  ·  ${Math.round(pStats.critChance * 100)}% Crit  ·  ${Math.round(pStats.moveSpeed)} Speed`,
        infoX, 394, infoW
      );
      ctx.restore();

      // Fast-forward: every step has preselected defaults (last-used choices
      // when available), so one click here starts the run — customizing the
      // remaining steps is optional, never forced.
      drawButton(ctx, hitboxes, { x: infoX, y: 418, w: 264, h: 44 }, `Begin descent as ${(cs.name || 'Keeper').split(' ')[0]}  →`, {
        action: 'launch_descent', mouse, r: 7, primary: true,
        font: '800 13.5px system-ui, sans-serif',
      });
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11.5px system-ui, sans-serif';
      ctx.fillText('Defaults preselected — or step through to customize lineage, skills, attributes, mode.', infoX + 2, 476, infoW);
      ctx.restore();

      // Bottom Horizontal 6-Keeper Dock
      const dockY = 496;
      const cardW = 166, cardH = 112, gap = 12;
      const heroes = (PREMADE_HEROES || []).slice(0, 6);
      const totalDockW = heroes.length * cardW + (heroes.length - 1) * gap;
      const dockX0 = Math.round((VIEW_W - totalDockW) / 2);

      // Flanking < and > arrows
      drawButton(ctx, hitboxes, { x: dockX0 - 52, y: dockY + 34, w: 38, h: 44 }, '‹', {
        action: 'cs_cycle_preset', payload: -1, mouse, r: 7, font: '700 22px system-ui, sans-serif',
      });
      drawButton(ctx, hitboxes, { x: dockX0 + totalDockW + 14, y: dockY + 34, w: 38, h: 44 }, '›', {
        action: 'cs_cycle_preset', payload: 1, mouse, r: 7, font: '700 22px system-ui, sans-serif',
      });

      heroes.forEach((h, i) => {
        const cx = dockX0 + i * (cardW + gap);
        const sel = cs.presetId === h.id;
        const hov = mouse && mouse.x >= cx && mouse.x <= cx + cardW && mouse.y >= dockY && mouse.y <= dockY + cardH;
        hitboxes.push({ x: cx, y: dockY, w: cardW, h: cardH, action: 'select_preset', payload: h.id });

        roundRect(ctx, cx, dockY, cardW, cardH, 10);
        ctx.fillStyle = sel ? 'rgba(38, 28, 64, 0.94)' : hov ? 'rgba(24, 19, 44, 0.90)' : 'rgba(14, 11, 26, 0.84)';
        ctx.fill();
        ctx.strokeStyle = sel ? '#ffd166' : hov ? 'rgba(255, 209, 102, 0.45)' : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = sel ? 2 : 1.1;
        ctx.stroke();

        const app = h.appearance || {};
        const hRace = RACES[h.raceId] || RACES.human;
        const hCls = CLASSES[h.classId] || CLASSES.vanguard;

        // Clean centered hand-inked illustrated medallion portrait
        const pImg = ED.assets && ED.assets.getPortrait ? ED.assets.getPortrait(h.classId, h.id) : null;
        const pCx = cx + cardW / 2;
        const pCy = dockY + 36;
        const pRad = 21;
        if (pImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pCx, pCy, pRad, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(pImg, pCx - pRad, pCy - pRad, pRad * 2, pRad * 2);
          ctx.restore();
          ctx.beginPath();
          ctx.arc(pCx, pCy, pRad, 0, Math.PI * 2);
          ctx.strokeStyle = sel ? '#ffd166' : (hCls.color || '#cfa855');
          ctx.lineWidth = sel ? 2.2 : 1.5;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(pCx, pCy, 17, 0, Math.PI * 2);
          cel(ctx, app.cloak || '#241a3e', app.trim || '#ffd166', 1.6);
          ctx.beginPath();
          ctx.arc(pCx, pCy, 10, 0, Math.PI * 2);
          cel(ctx, hRace.skin, '#0b0714', 1.3);
          ctx.beginPath();
          ctx.arc(pCx, pCy - 3, 10.6, Math.PI * 0.9, Math.PI * 2.1);
          cel(ctx, app.hair || hRace.hair, '#0b0714', 1.2);
          ctx.fillStyle = app.eye || hRace.eye || '#ffd166';
          ctx.fillRect(pCx - 4, pCy - 1, 2.5, 2);
          ctx.fillRect(pCx + 1.5, pCy - 1, 2.5, 2);
        }

        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillStyle = sel ? '#ffd166' : '#64748b';
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.fillText(`${i + 1}`, cx + 10, dockY + 14);

        ctx.textAlign = 'center';
        ctx.fillStyle = sel ? '#fef3c7' : '#f1f5f9';
        ctx.font = '700 13px Georgia, serif';
        ctx.fillText(h.name.split(' ')[0], cx + cardW / 2, dockY + 72, cardW - 14);

        ctx.fillStyle = hCls.color || '#94a3b8';
        ctx.font = '600 10.5px system-ui, sans-serif';
        ctx.fillText(hCls.name, cx + cardW / 2, dockY + 92, cardW - 14);
        ctx.restore();
      });

    } else if (step === 1) {
      // ---- STEP 2: ANCESTRAL LINEAGE & CALLING CLASS (Clean 2-Column Stage) ----
      const leftCx = 276;
      const stageCy = 270;
      if (ED.charArt && ED.charArt.drawHeroPreview) {
        ED.charArt.drawHeroPreview(ctx, leftCx, stageCy, 2.95, preview, time);
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px Georgia, serif';
      ctx.fillText(cs.name || `${race.name} ${cls.name}`, leftCx, 368);
      ctx.fillStyle = cls.color || '#ffd166';
      ctx.font = '600 12.5px system-ui, sans-serif';
      ctx.fillText(`${race.name}  ·  ${cls.name}`, leftCx, 392);
      ctx.restore();

      // Open Attuned Allies preview beneath pedestal (no heavy box nesting)
      ctx.fillStyle = 'rgba(212, 163, 72, 0.20)';
      ctx.fillRect(88, 418, 376, 1);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5eead4';
      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.fillText('ATTUNED ALLIES (BY RACE) · PET BONDS AT MERCHANT', 88, 438);
      ctx.restore();

      // Spirit Pet preview (left half)
      if (ED.charArt && ED.charArt.drawPet) {
        ctx.save();
        ctx.translate(122, 494);
        ctx.scale(1.45, 1.45);
        ED.charArt.drawPet(ctx, { kind: petDef.id, x: 0, y: 0, tier: 1 }, time);
        ctx.restore();
      }
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillText('SPIRIT PET (T1→T3) · BOND AT MERCHANT WITH GOLD', 160, 474);
      ctx.fillStyle = petDef.color || '#ffd166';
      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.fillText(petDef.name, 160, 493);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 11px system-ui, sans-serif';
      drawWrappedTextLeft(ctx, petDef.desc, 160, 511, 290, 15);
      ctx.restore();

      // Mortal Companion preview (below pet, crisp & readable)
      if (ED.charArt && ED.charArt.drawCompanion) {
        ctx.save();
        ctx.translate(122, 574);
        ctx.scale(1.22, 1.22);
        ED.charArt.drawCompanion(ctx, {
          active: true, alive: true, downed: false, kind: compDef.id,
          x: 0, y: 0, hp: compDef.maxHp || 94, maxHp: compDef.maxHp || 94,
          name: compDef.name,
        }, time);
        ctx.restore();
      }
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fb7185';
      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillText('MORTAL COMPANION · FLOOR 2 RESCUE', 160, 554);
      ctx.fillStyle = compDef.color || '#5eead4';
      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.fillText(`${compDef.name}, ${compDef.title}`, 160, 573);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.fillText(`${compDef.maxHp || 94} HP · Rest Regen out of combat · 20s Bleed-Out`, 160, 592, 308);
      ctx.restore();

      // Right Column: Spacious Race & Class Selectors
      const rightX = 524, rightW = 676;
      let yCur = 132;

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfa855';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('ANCESTRAL RACE  ·  APPEARANCE & PASSIVE TRAITS', rightX, yCur);
      ctx.restore();
      yCur += 18;

      const raceKeys = ['human', 'elf', 'dwarf', 'ashenborn'];
      const rBtnW = (rightW - 30) / 4;
      raceKeys.forEach((rk, i) => {
        const rDef = RACES[rk];
        const sel = cs.raceId === rk;
        const bx = rightX + i * (rBtnW + 10);
        const hov = mouse && mouse.x >= bx && mouse.x <= bx + rBtnW && mouse.y >= yCur && mouse.y <= yCur + 74;
        hitboxes.push({ x: bx, y: yCur, w: rBtnW, h: 74, action: 'cs_select_race', payload: rk });

        roundRect(ctx, bx, yCur, rBtnW, 74, 9);
        ctx.fillStyle = sel ? 'rgba(38, 28, 64, 0.94)' : hov ? 'rgba(26, 20, 48, 0.90)' : 'rgba(15, 12, 28, 0.82)';
        ctx.fill();
        ctx.strokeStyle = sel ? rDef.color : hov ? 'rgba(255,255,255,0.28)' : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = sel ? 2 : 1.1;
        ctx.stroke();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = sel ? rDef.color : '#f8fafc';
        ctx.font = '700 14px Georgia, serif';
        ctx.fillText(rDef.name, bx + rBtnW / 2, yCur + 28);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(rDef.epithet, bx + rBtnW / 2, yCur + 50);
        ctx.restore();
      });

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = race.color;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`${race.name} Trait:  ${race.short}`, rightX + 2, yCur + 98, rightW - 4);
      ctx.restore();

      // Generous vertical separation
      yCur += 140;
      ctx.fillStyle = 'rgba(212, 163, 72, 0.18)';
      ctx.fillRect(rightX, yCur - 18, rightW, 1);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfa855';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('CALLING CLASS  ·  WEAPON, RESOURCE & COMBAT STYLE', rightX, yCur);
      ctx.restore();
      yCur += 18;

      const classKeys = ['vanguard', 'shadowblade', 'arcanist', 'ranger', 'monk'];
      const cBtnW = (rightW - 40) / 5;
      classKeys.forEach((ck, i) => {
        const cDef = CLASSES[ck];
        const sel = cs.classId === ck;
        const bx = rightX + i * (cBtnW + 10);
        const hov = mouse && mouse.x >= bx && mouse.x <= bx + cBtnW && mouse.y >= yCur && mouse.y <= yCur + 86;
        hitboxes.push({ x: bx, y: yCur, w: cBtnW, h: 86, action: 'cs_select_class', payload: ck });

        roundRect(ctx, bx, yCur, cBtnW, 86, 9);
        ctx.fillStyle = sel ? 'rgba(38, 28, 64, 0.94)' : hov ? 'rgba(26, 20, 48, 0.90)' : 'rgba(15, 12, 28, 0.82)';
        ctx.fill();
        ctx.strokeStyle = sel ? cDef.color : hov ? 'rgba(255,255,255,0.28)' : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = sel ? 2 : 1.1;
        ctx.stroke();

        if (ED.hallArt && ED.hallArt.drawWeaponIcon) {
          const cardWeapon = (presetObj && presetObj.classId === ck && presetObj.starterWeapon) ? presetObj.starterWeapon : cDef.weapon;
          ctx.save();
          ctx.translate(bx + cBtnW / 2, yCur + 28);
          ED.hallArt.drawWeaponIcon(ctx, cardWeapon, sel ? cDef.color : '#cbd5e1', 0.85);
          ctx.restore();
        }
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = sel ? cDef.color : '#f8fafc';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.fillText(cDef.name, bx + cBtnW / 2, yCur + 58, cBtnW - 10);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.fillText((cDef.resource && cDef.resource.label) || 'ENERGY', bx + cBtnW / 2, yCur + 74);
        ctx.restore();
      });

      // Clean unboxed class breakdown below
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = cls.color;
      ctx.font = '700 14px Georgia, serif';
      ctx.fillText(`${cls.name}`, rightX + 2, yCur + 114);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 13px system-ui, sans-serif';
      const clsShort = (preview.weapon && preview.weapon.type === 'axe') ? cls.short.replace('Broadsword', 'Battle Axe') : cls.short;
      ctx.fillText(`${clsShort}  ·  Starter: ${preview.weapon.name} (${preview.weapon.dmg} DMG)`, rightX + 2, yCur + 138, rightW - 4);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText('Your chosen class unlocks 2 Primary [Q] and 2 Signature [R] skills in the next step.', rightX + 2, yCur + 162);
      ctx.restore();

    } else if (step === 2) {
      // ---- STEP 3: CLASS SKILLS (Centered, Spacious 2×2 Showcase) ----
      const areaX = 140;
      const areaW = VIEW_W - 280; // 1000px centered canvas

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = cls.color || '#ffd166';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(`${cls.name.toUpperCase()}  ·  ${rName} LOADOUT`, VIEW_W / 2, 118);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 26px Georgia, serif';
      ctx.fillText('Select Your Combat Skills', VIEW_W / 2, 148);
      ctx.restore();

      const qChoices = (cls.skillChoices && cls.skillChoices.q) || [cls.skills.q];
      const rChoices = (cls.skillChoices && cls.skillChoices.r) || [cls.skills.r];
      const chosenQ = (cs.selectedSkills && cs.selectedSkills.q) || (qChoices[0] && qChoices[0].id);
      const chosenR = (cs.selectedSkills && cs.selectedSkills.r) || (rChoices[0] && rChoices[0].id);

      const drawSkillStepRow = (slotKey, heading, choices, chosenId, rowY) => {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#cfa855';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillText(heading, areaX, rowY);
        ctx.restore();

        const cardW = (areaW - 28) / 2;
        const cardH = 152;
        choices.slice(0, 2).forEach((sk, idx) => {
          const cx = areaX + idx * (cardW + 28);
          const cy = rowY + 18;
          const active = chosenId === sk.id;
          const hov = mouse && mouse.x >= cx && mouse.x <= cx + cardW && mouse.y >= cy && mouse.y <= cy + cardH;
          hitboxes.push({ x: cx, y: cy, w: cardW, h: cardH, action: 'cs_select_skill', payload: { slot: slotKey, skillId: sk.id } });

          roundRect(ctx, cx, cy, cardW, cardH, 12);
          ctx.fillStyle = active ? 'rgba(40, 29, 68, 0.94)' : hov ? 'rgba(26, 20, 48, 0.90)' : 'rgba(15, 12, 28, 0.82)';
          ctx.fill();
          ctx.strokeStyle = active ? '#ffd166' : hov ? 'rgba(255, 209, 102, 0.48)' : 'rgba(148, 163, 184, 0.18)';
          ctx.lineWidth = active ? 2.2 : 1.1;
          ctx.stroke();

          ctx.save();
          ctx.textAlign = 'left';
          ctx.fillStyle = active ? '#ffd166' : '#f8fafc';
          ctx.font = '700 20px Georgia, serif';
          ctx.fillText(sk.name, cx + 26, cy + 36, cardW - 110);

          if (active) {
            ctx.textAlign = 'right';
            ctx.fillStyle = '#4ade80';
            ctx.font = '800 11px system-ui, sans-serif';
            ctx.fillText('EQUIPPED', cx + cardW - 24, cy + 34);
          }

          ctx.textAlign = 'left';
          ctx.fillStyle = (cls.resource && cls.resource.color) || '#5eead4';
          ctx.font = '700 12px system-ui, sans-serif';
          const statusTxt = sk.status ? `  ·  Inflicts ${sk.status.toUpperCase()}` : '';
          ctx.fillText(`${sk.cost} ${rName}  ·  ${sk.cd}s Cooldown${statusTxt}`, cx + 26, cy + 66, cardW - 52);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '500 13.5px system-ui, sans-serif';
          drawWrappedTextLeft(ctx, sk.desc, cx + 26, cy + 96, cardW - 52, 20);
          ctx.restore();
        });
      };

      drawSkillStepRow('q', '[Q] PRIMARY SKILL  ·  CHOOSE 1', qChoices, chosenQ, 194);
      drawSkillStepRow('r', '[R] SIGNATURE SKILL  ·  CHOOSE 1', rChoices, chosenR, 404);

    } else if (step === 3) {
      // ---- STEP 4: DEDICATED STARTING ATTRIBUTES ----
      const leftCx = 270;
      const stageCy = 232;
      drawGlow(ctx, leftCx, stageCy, 96, cls.color || '#ffd166', 0.22);
      ctx.beginPath();
      ctx.ellipse(leftCx, stageCy + 46, 54, 15, 0, 0, Math.PI * 2);
      cel(ctx, '#1e1734', '#ffd166', 1.4);
      if (ED.charArt && ED.charArt.drawHeroPreview) {
        ED.charArt.drawHeroPreview(ctx, leftCx, stageCy + 6, 2.55, preview, time);
      }

      const qSkill = prog.resolveClassSkill ? prog.resolveClassSkill(preview, 'q') : cls.skills.q;
      const rSkill = prog.resolveClassSkill ? prog.resolveClassSkill(preview, 'r') : cls.skills.r;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px Georgia, serif';
      ctx.fillText(cs.name || `${race.name} ${cls.name}`, leftCx, 318);
      ctx.fillStyle = cls.color || '#ffd166';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`${race.name} ${cls.name}  ·  ${preview.weapon.name}`, leftCx, 342);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11.5px system-ui, sans-serif';
      ctx.fillText(`[Q] ${qSkill.name}  ·  [R] ${rSkill.name}`, leftCx, 364);
      ctx.restore();

      // Open unboxed 2×3 Derived Combat Metrics
      ctx.fillStyle = 'rgba(212, 163, 72, 0.20)';
      ctx.fillRect(88, 392, 364, 1);

      const metrics = [
        { k: 'DAMAGE', v: `${pStats.dmg}`, c: '#fb923c' },
        { k: 'MAX HP', v: `${pStats.maxHp}`, c: '#4ade80' },
        { k: 'ARMOR',  v: `${pStats.armor}`, c: '#60a5fa' },
        { k: 'CRIT',   v: `${Math.round(pStats.critChance * 100)}%`, c: '#ffd166' },
        { k: 'SPEED',  v: `${Math.round(pStats.moveSpeed)}`, c: '#5eead4' },
        { k: rName,    v: `${pStats.resourceMax}`, c: (cls.resource && cls.resource.color) || '#c084fc' },
      ];
      metrics.forEach((m, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const mx = 148 + col * 122;
        const my = 432 + row * 74;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillText(m.k, mx, my);
        ctx.fillStyle = m.c;
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText(m.v, mx, my + 24);
        ctx.restore();
      });

      // Right Column: Ultra-Spacious 5-Row Dedicated Attribute Allocator
      const rightX = 524, rightW = 676;
      const cap = STAT_CAP || 10;

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfa855';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(`STARTING ATTRIBUTES  ·  HARD CAP ${cap}`, rightX, 140);

      ctx.textAlign = 'right';
      ctx.fillStyle = cs.bonusPointsLeft > 0 ? '#5eead4' : '#94a3b8';
      ctx.font = '800 13.5px system-ui, sans-serif';
      ctx.fillText(`${cs.bonusPointsLeft} Points Remaining`, rightX + rightW - 92, 140);
      ctx.restore();

      drawButton(ctx, hitboxes, { x: rightX + rightW - 76, y: 126, w: 76, h: 28 }, 'RESET', {
        action: 'cs_reset_stats', mouse, r: 5, font: '800 10.5px system-ui, sans-serif',
      });

      prog.STAT_KEYS.forEach((k, idx) => {
        const info = prog.STAT_INFO[k];
        const ry = 172 + idx * 80;
        const val = preview.stats[k] || 0;
        const added = (cs.bonusStats && cs.bonusStats[k]) || 0;

        // Clean hairline separator
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(rightX, ry + 68, rightW, 1);

        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillStyle = info.color;
        ctx.font = '800 17px system-ui, sans-serif';
        ctx.fillText(k, rightX + 4, ry + 24);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 12.5px system-ui, sans-serif';
        ctx.fillText(info.short, rightX + 68, ry + 22, rightW - 246);

        // Clean progress bar showing current/cap
        const barW = 280;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(rightX + 68, ry + 42, barW, 5);
        ctx.fillStyle = info.color;
        ctx.fillRect(rightX + 68, ry + 42, barW * (val / cap), 5);
        ctx.restore();

        drawButton(ctx, hitboxes, { x: rightX + rightW - 156, y: ry + 16, w: 34, h: 34 }, '−', {
          action: 'cs_stat_dec', payload: k, disabled: added <= 0, mouse, r: 6, font: '800 17px system-ui, sans-serif',
        });

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = val >= cap ? '#ffd166' : added > 0 ? '#5eead4' : '#f8fafc';
        ctx.font = '800 16px system-ui, sans-serif';
        ctx.fillText(`${val}/${cap}`, rightX + rightW - 94, ry + 34);
        ctx.restore();

        drawButton(ctx, hitboxes, { x: rightX + rightW - 66, y: ry + 16, w: 34, h: 34 }, '+', {
          action: 'cs_stat_inc', payload: k, disabled: cs.bonusPointsLeft <= 0 || val >= cap, mouse, r: 6, accent: info.color, font: '800 17px system-ui, sans-serif',
        });
      });

    } else if (step === 4) {
      // =========================================================================
      // STEP 5: DEDICATED EXPEDITION MODE & DIFFICULTY (Rich Cards + Explanations)
      // =========================================================================
      const padX = 56;
      const totalW = VIEW_W - padX * 2;
      const gap = 16;
      const cardW = (totalW - gap * 3) / 4;

      // Section 1: Expedition Mode
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfa855';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('CHOOSE EXPEDITION MODE', padX, 114);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText(`Keeper Ready: ${cs.name} (${race.name} ${cls.name})`, padX + 210, 114);
      ctx.restore();

      const modeCards = [
        {
          id: 'explore',
          tag: 'FULL CAMPAIGN',
          name: 'Explore',
          sub: `${FINAL_FLOOR || 24} Floors · 6 Biomes · 12 Bosses`,
          color: '#f59e0b',
          desc: 'Descend 24 handcrafted floors and 190+ chambers, uncover guarded vaults, recruit your companion, and confront THE WARDEN.',
        },
        {
          id: 'bossrush',
          tag: 'ARENA GAUNTLET',
          name: 'Warden Trial',
          sub: '3 Vanguard Waves → THE WARDEN',
          color: '#f43f5e',
          desc: 'Skip exploration: warmup waves in the Obsidian Sanctum to level up and earn relics, then THE WARDEN descends. Use the waves — arrive at the boss stronger.',
        },
        {
          id: 'endless',
          tag: 'INFINITE SCALING',
          name: 'Endless Descent',
          sub: 'Uncapped Floors · Cycling Biomes',
          color: '#c084fc',
          desc: 'Push your build as deep as it can survive. Biomes cycle infinitely with tougher champions, higher loot tiers, and escalating rewards.',
        },
        {
          id: 'daily',
          tag: 'SHARED CHALLENGE',
          name: 'Daily Seed',
          sub: 'Deterministic Calendar Dungeon',
          color: '#38bdf8',
          desc: 'Everyone delves the exact same dungeon layout, bosses, shrines, and treasure rooms generated from today’s date.',
        },
      ];

      const modeY = 128;
      const modeH = 162;
      modeCards.forEach((m, i) => {
        const cx = padX + i * (cardW + gap);
        const sel = (G.selectedMode || 'explore') === m.id;
        const hov = mouse && mouse.x >= cx && mouse.x <= cx + cardW && mouse.y >= modeY && mouse.y <= modeY + modeH;
        hitboxes.push({ x: cx, y: modeY, w: cardW, h: modeH, action: 'select_mode', payload: m.id });

        roundRect(ctx, cx, modeY, cardW, modeH, 10);
        cel(ctx, sel ? 'rgba(34, 24, 52, 0.94)' : hov ? 'rgba(22, 18, 36, 0.90)' : 'rgba(13, 12, 24, 0.82)',
          sel ? m.color : hov ? 'rgba(212, 163, 72, 0.48)' : 'rgba(148, 163, 184, 0.22)', sel ? 2.2 : 1.1);

        // Top accent bar
        ctx.fillStyle = sel ? m.color : 'rgba(148, 163, 184, 0.20)';
        ctx.fillRect(cx + 14, modeY + 1, cardW - 28, 3);

        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillStyle = m.color;
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.fillText(m.tag, cx + 16, modeY + 24);

        if (sel) {
          ctx.textAlign = 'right';
          ctx.fillStyle = m.color;
          ctx.font = '800 10px system-ui, sans-serif';
          ctx.fillText('✓ SELECTED', cx + cardW - 16, modeY + 24);
          ctx.textAlign = 'left';
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 18px Georgia, "Times New Roman", serif';
        ctx.fillText(m.name, cx + 16, modeY + 50);

        ctx.fillStyle = '#ffd166';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(m.sub, cx + 16, modeY + 70, cardW - 32);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px system-ui, sans-serif';
        drawWrappedTextLeft(ctx, m.desc, cx + 16, modeY + 94, cardW - 32, 16.5);
        ctx.restore();
      });

      // Section 2: Difficulty Tier
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfa855';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('CHOOSE DIFFICULTY TIER', padX, 322);
      ctx.restore();

      const diffCards = [
        {
          id: 'pilgrim',
          tag: 'STORY PACE',
          stats: '-28% DMG Taken · -15% Foe HP',
          desc: 'Forgiving combat with gentler enemy strikes and lower monster health. Ideal for exploring all 6 biomes and learning combos.',
        },
        {
          id: 'keeper',
          tag: 'RECOMMENDED',
          stats: 'Balanced Combat · Standard Loot',
          desc: 'The intended tactical Emberdeep crawl. Rewards careful dodging, heavy guard-breaks, elemental chemistry, and smart gear choices.',
        },
        {
          id: 'vanguard',
          tag: 'HARD',
          stats: '+25% Foe HP · +20% DMG · +15% Gold',
          desc: 'Deadlier foes, +1 extra Elite champion per floor, and +1 Bonus Luck. Built for players who master class skills and parry timing.',
        },
        {
          id: 'abyssal',
          tag: 'NIGHTMARE',
          stats: '+50% Foe HP · +40% DMG · +25% Gold',
          desc: 'Relentless abyssal threat with +2 extra Elites per floor and +2 Bonus Luck for richer relic drops. Every mistake is punished.',
        },
      ];

      const diffY = 336;
      const diffH = 172;
      diffCards.forEach((dc, i) => {
        const dDef = DIFFICULTIES[dc.id];
        const cx = padX + i * (cardW + gap);
        const sel = (G.difficulty || 'keeper') === dc.id;
        const hov = mouse && mouse.x >= cx && mouse.x <= cx + cardW && mouse.y >= diffY && mouse.y <= diffY + diffH;
        hitboxes.push({ x: cx, y: diffY, w: cardW, h: diffH, action: 'select_difficulty', payload: dc.id });

        roundRect(ctx, cx, diffY, cardW, diffH, 10);
        cel(ctx, sel ? 'rgba(34, 24, 52, 0.94)' : hov ? 'rgba(22, 18, 36, 0.90)' : 'rgba(13, 12, 24, 0.82)',
          sel ? dDef.color : hov ? 'rgba(212, 163, 72, 0.48)' : 'rgba(148, 163, 184, 0.22)', sel ? 2.2 : 1.1);

        ctx.fillStyle = sel ? dDef.color : 'rgba(148, 163, 184, 0.20)';
        ctx.fillRect(cx + 14, diffY + 1, cardW - 28, 3);

        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillStyle = dDef.color;
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.fillText(dc.tag, cx + 16, diffY + 24);

        if (sel) {
          ctx.textAlign = 'right';
          ctx.fillStyle = dDef.color;
          ctx.font = '800 10px system-ui, sans-serif';
          ctx.fillText('✓ ACTIVE', cx + cardW - 16, diffY + 24);
          ctx.textAlign = 'left';
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 18px Georgia, "Times New Roman", serif';
        ctx.fillText(dDef.name, cx + 16, diffY + 50);

        ctx.fillStyle = dDef.color;
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText(dc.stats, cx + 16, diffY + 72, cardW - 32);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px system-ui, sans-serif';
        drawWrappedTextLeft(ctx, dc.desc, cx + 16, diffY + 96, cardW - 32, 16.5);
        ctx.restore();
      });

      // Section 3: Lantern Grace Assist Strip
      const assistY = 532;
      const assistH = 64;
      const assistOn = !!G.assistMode;
      const assistHov = mouse && mouse.x >= padX && mouse.x <= padX + totalW && mouse.y >= assistY && mouse.y <= assistY + assistH;
      hitboxes.push({ x: padX, y: assistY, w: totalW, h: assistH, action: 'toggle_assist' });

      roundRect(ctx, padX, assistY, totalW, assistH, 10);
      cel(ctx, assistOn ? 'rgba(20, 42, 34, 0.90)' : assistHov ? 'rgba(22, 18, 36, 0.90)' : 'rgba(13, 12, 24, 0.80)',
        assistOn ? '#4ade80' : assistHov ? 'rgba(212, 163, 72, 0.45)' : 'rgba(148, 163, 184, 0.22)', assistOn ? 1.8 : 1.1);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = assistOn ? '#4ade80' : '#f8fafc';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText('Lantern Grace Assist', padX + 22, assistY + 26);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText('Optional accessibility ward: reduces all incoming damage by 28% across any mode or difficulty without locking bosses, drops, or progression.', padX + 22, assistY + 46, totalW - 190);

      // Clean ON/OFF status badge on right
      const pillX = padX + totalW - 134, pillY = assistY + 16, pillW = 112, pillH = 32;
      roundRect(ctx, pillX, pillY, pillW, pillH, 6);
      cel(ctx, assistOn ? '#166534' : 'rgba(30, 41, 59, 0.85)', assistOn ? '#4ade80' : 'rgba(148, 163, 184, 0.35)', 1.2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = assistOn ? '#dcfce7' : '#94a3b8';
      ctx.font = '800 11.5px system-ui, sans-serif';
      ctx.fillText(assistOn ? 'GRACE: ON' : 'GRACE: OFF', pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      ctx.restore();
    }

    // =========================================================================
    // 4) CLEAN BOTTOM WIZARD FOOTER (Back · Step Hint · Primary Next/Launch CTA)
    // =========================================================================
    ctx.fillStyle = 'rgba(8, 6, 16, 0.80)';
    ctx.fillRect(0, 636, VIEW_W, 84);
    ctx.fillStyle = 'rgba(212, 163, 72, 0.20)';
    ctx.fillRect(0, 636, VIEW_W, 1);

    const backLabel = step === 0 ? '← Back to Title  [Esc]' : '← Previous Step  [Esc]';
    drawButton(ctx, hitboxes, { x: 36, y: 656, w: 196, h: 44 }, backLabel, {
      action: 'cs_prev_step', mouse, r: 7, font: '600 13px system-ui, sans-serif',
    });

    const stepHints = [
      'Use [1–6] or ‹ › arrows to preview 6 handcrafted Keepers',
      'Mix any Ancestral Race and Calling Class — Allies & weapon drops adapt dynamically',
      'Pick 1 Primary [Q] and 1 Signature [R] skill for your build',
      'Allocate your 4 starting attribute points (Hard Cap 10 per stat)',
      'Select your expedition mode & difficulty tier, then begin your descent',
    ];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12px system-ui, sans-serif';
    ctx.fillText(stepHints[step] || '', VIEW_W / 2, 678);
    ctx.restore();

    const nextLabels = [
      'Next: Lineage & Calling  →',
      'Next: Class Skills  →',
      'Next: Attributes  →',
      'Next: Mode & Difficulty  →',
      'DESCEND INTO EMBERDEEP  [Enter]',
    ];
    if (step > 0 && step < 4) {
      drawButton(ctx, hitboxes, { x: 248, y: 656, w: 176, h: 44 }, 'Begin descent  →', {
        action: 'launch_descent', mouse, r: 7,
        accent: 'rgba(255, 209, 102, 0.55)',
        font: '700 12.5px system-ui, sans-serif',
      });
    }
    const nextW = step === 4 ? 296 : 244;
    drawButton(ctx, hitboxes, { x: VIEW_W - 36 - nextW, y: 656, w: nextW, h: 44 }, nextLabels[step], {
      primary: true, action: 'cs_next_step', mouse, r: 8,
      font: step === 4 ? '900 13.5px Georgia, "Times New Roman", serif' : '800 13px system-ui, sans-serif',
    });

    G.uiHitboxes = hitboxes;
  }

  // ---- 1-of-3 Power Awakening Modal ----
  function renderPowerModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.72);
    const cx = VIEW_W / 2;

    const usedSlots = prog.ownedPowerCount ? prog.ownedPowerCount(G.player) : Object.values(G.player.powers || {}).filter((r) => r > 0).length;
    const maxSlots = MAX_POWER_SLOTS || 6;
    const maxRank = MAX_POWER_RANK || 3;

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('AWAKEN A LANTERN POWER', cx, 130);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Choose 1 of 3 powers (Press 1, 2, or 3)  ·  Power Slots: ${usedSlots}/${maxSlots}  ·  Max Rank: ${maxRank}`, cx, 164);

    const choices = G.powerChoices || [];
    const cw = 264, ch = 270, gap = 24;
    const x0 = cx - (choices.length * cw + Math.max(0, choices.length - 1) * gap) / 2;
    const y0 = 204;

    choices.forEach((pw, i) => {
      const rx = x0 + i * (cw + gap);
      const hovered = mouse && mouse.x >= rx && mouse.x <= rx + cw && mouse.y >= y0 && mouse.y <= y0 + ch;
      hitboxes.push({ x: rx, y: y0, w: cw, h: ch, action: 'pick_power', payload: pw.id });

      roundRect(ctx, rx, y0, cw, ch, 12);
      ctx.fillStyle = hovered ? '#282047' : '#19132e';
      ctx.fill();
      ctx.strokeStyle = hovered ? '#ffd166' : pw.color;
      ctx.lineWidth = hovered ? 2.6 : 1.8;
      ctx.stroke();

      roundRect(ctx, rx + 18, y0 + 18, 72, 22, 6);
      ctx.fillStyle = pw.color;
      ctx.fill();
      ctx.fillStyle = '#0d0917';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pw.tag, rx + 54, y0 + 29.5);

      const rank = prog.powerRank(G.player, pw.id);
      ctx.fillStyle = rank > 0 ? '#ffd166' : '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(rank > 0 ? `UPGRADE R${rank + 1}/${maxRank}` : `NEW · R1/${maxRank}`, rx + cw - 18, y0 + 29.5);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pw.name, rx + cw / 2, y0 + 104);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 13px system-ui, sans-serif';
      drawWrappedText(ctx, pw.desc, rx + cw / 2, y0 + 150, cw - 36, 20);

      roundRect(ctx, rx + 26, y0 + ch - 52, cw - 52, 34, 7);
      ctx.fillStyle = hovered ? '#ffd166' : 'rgba(255, 209, 102, 0.16)';
      ctx.fill();
      ctx.fillStyle = hovered ? '#140c04' : '#ffd166';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText(`SELECT [${i + 1}]`, rx + cw / 2, y0 + ch - 34.5);
    });

    G.uiHitboxes = hitboxes;
  }

  // ---- Stat Allocation Screen (Hard Cap /10) ----
  function renderStatsModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.72);
    const w = 660, h = 456;
    const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
    const cap = STAT_CAP || 10;

    roundRect(ctx, x, y, w, h, 14);
    cel(ctx, '#161129', '#b79cff', 2);

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASSIGN KEEPER ATTRIBUTES', VIEW_W / 2, y + 38);

    const p = G.player;
    ctx.fillStyle = p.statPoints > 0 ? '#5eead4' : '#94a3b8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`Unspent Stat Points: ${p.statPoints}   ·   Attribute Cap: ${cap}   (Click + / - or press 1–5)`, VIEW_W / 2, y + 66);

    prog.STAT_KEYS.forEach((k, idx) => {
      const info = prog.STAT_INFO[k];
      const ry = y + 96 + idx * 54;
      roundRect(ctx, x + 28, ry, w - 56, 44, 8);
      ctx.fillStyle = 'rgba(34, 27, 58, 0.85)';
      ctx.fill();

      ctx.fillStyle = info.color;
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${idx + 1}. ${k}`, x + 42, ry + 18);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.fillText(info.short, x + 42, ry + 34, w - 245);

      const val = p.stats[k] || 0;
      const pending = (G.pendingStats && G.pendingStats[k]) || 0;
      const atCap = val >= cap;

      drawButton(ctx, hitboxes, { x: x + w - 186, y: ry + 8, w: 30, h: 28 }, '-', {
        action: 'stat_dec', payload: k, disabled: pending <= 0, mouse,
      });

      ctx.fillStyle = atCap ? '#ffd166' : '#f8fafc';
      ctx.font = '900 14.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(atCap ? `${val}/${cap} MAX` : `${val}/${cap}`, x + w - 122, ry + 23);

      drawButton(ctx, hitboxes, { x: x + w - 84, y: ry + 8, w: 30, h: 28 }, '+', {
        action: 'stat_inc', payload: k, disabled: p.statPoints <= 0 || atCap, mouse, accent: info.color,
      });
    });

    drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 110, y: y + h - 60, w: 220, h: 42 }, 'CONFIRM & RESUME [Enter]', {
      primary: true, action: 'close_modal', mouse,
    });

    G.uiHitboxes = hitboxes;
  }

  // ---- Pathfinder 4-Degree d20 Skill Check Modal ----
  function renderCheckModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.72);
    const ob = G.activeObstacle;
    if (!ob) return;
    const spec = prog.obstacleSolutions(ob.kind, G.depth);

    const w = 680, h = 440;
    const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
    roundRect(ctx, x, y, w, h, 14);
    cel(ctx, '#161129', '#c4a8ff', 2);

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.title.toUpperCase(), VIEW_W / 2, y + 38);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(spec.subtitle, VIEW_W / 2, y + 66);

    if (G.checkResult) {
      const res = G.checkResult;
      roundRect(ctx, x + 60, y + 102, w - 120, 210, 12);
      ctx.fillStyle = 'rgba(28, 22, 50, 0.92)';
      ctx.fill();
      ctx.strokeStyle = res.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = res.color;
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(res.degreeLabel, VIEW_W / 2, y + 144);

      if (res.roll != null) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.fillText(`d20 (${res.roll}) + ${res.bonus} = ${res.total}   vs   DC ${res.dc}`, VIEW_W / 2, y + 188);
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 14px system-ui, sans-serif';
      drawWrappedText(ctx, res.summary, VIEW_W / 2, y + 236, w - 170, 22);

      drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 110, y: y + h - 66, w: 220, h: 42 }, 'CONTINUE [Enter]', {
        primary: true, action: 'close_check', mouse,
      });
    } else {
      spec.options.forEach((opt, i) => {
        const ry = y + 96 + i * 86;
        const rect = { x: x + 36, y: ry, w: w - 72, h: 74 };
        const canAfford = !opt.costType || (
          opt.costType === 'item'
            ? (G.player.items[opt.costKey] || 0) >= (opt.costAmt || 1)
            : G.player.gold >= (opt.costAmt || 20)
        );
        const hovered = canAfford && mouse && mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
        if (canAfford) hitboxes.push({ ...rect, action: 'run_check_option', payload: opt });

        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
        ctx.fillStyle = !canAfford ? 'rgba(20, 17, 32, 0.56)' : (hovered ? '#2c234d' : '#1f1838');
        ctx.fill();
        ctx.strokeStyle = !canAfford ? 'rgba(148, 163, 184, 0.22)' : (hovered ? '#ffd166' : (opt.costType ? '#ffd166' : '#b79cff'));
        ctx.lineWidth = hovered ? 2.2 : 1.4;
        ctx.stroke();

        ctx.fillStyle = canAfford ? '#f8fafc' : '#64748b';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`[${i + 1}]  ${opt.label}`, rect.x + 18, rect.y + 24);

        ctx.fillStyle = canAfford ? '#cbd5e1' : '#475569';
        ctx.font = '500 12px system-ui, sans-serif';
        ctx.fillText(opt.reward, rect.x + 18, rect.y + 46);

        ctx.textAlign = 'right';
        if (opt.skill) {
          const odds = prog.degreeOdds(G.player, opt.skill, opt.dc);
          ctx.fillStyle = '#ffd166';
          ctx.font = '800 12px system-ui, sans-serif';
          ctx.fillText(`DC ${opt.dc}  ·  Bonus +${odds.bonus}  ·  Pass ${odds.passChance}%`, rect.x + rect.w - 18, rect.y + 24);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillText(`Crit ${odds.critSuccess}% · Pass ${odds.success}% · Fail ${odds.failure}% · Fumble ${odds.critFailure}%`, rect.x + rect.w - 18, rect.y + 46);
        } else {
          const itemLabel = opt.costType === 'gold'
            ? `${opt.costAmt}g`
            : `${opt.costAmt} ${(cfg.ITEMS[opt.costKey] && cfg.ITEMS[opt.costKey].name) || opt.costKey}`;
          ctx.fillStyle = canAfford ? '#4ade80' : '#f43f5e';
          ctx.font = '800 12px system-ui, sans-serif';
          ctx.fillText(canAfford ? `READY · SPENDS ${itemLabel.toUpperCase()}` : `NEEDS ${itemLabel.toUpperCase()}`, rect.x + rect.w - 18, rect.y + 28);
          ctx.fillStyle = '#64748b';
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillText(canAfford ? 'Tactical supply bypass' : 'Buy at Mara or roll above', rect.x + rect.w - 18, rect.y + 48);
        }
      });

      drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 80, y: y + h - 56, w: 160, h: 36 }, 'STEP BACK [Esc]', {
        action: 'close_modal', mouse,
      });
    }

    G.uiHitboxes = hitboxes;
  }

  // ---- Mara's Dynamic Lantern Shop Modal (Rarity-Colored, Depth-Priced, Pet Upgrades & Salves) ----
  function renderShopModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.72);
    const shop = G.activeShop;
    if (!shop) return;
    const disc = prog.shopDiscount(G.player);
    const w = 708, h = 472;
    const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;

    roundRect(ctx, x, y, w, h, 14);
    cel(ctx, '#161129', '#ffd166', 2);

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`MARA'S LANTERN STALL  ·  FLOOR ${G.depth}`, VIEW_W / 2, y + 36);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`Your Gold: ${G.player.gold}g` + (disc > 0 ? `  (LUK Discount -${Math.round(disc * 100)}%)` : '') + '  ·  Stock rotates each floor', VIEW_W / 2, y + 64);

    shop.stock.slice(0, 6).forEach((entry, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bw = 312, bh = 90;
      const bx = x + 30 + col * (bw + 24);
      const by = y + 90 + row * (bh + 14);
      const price = Math.max(5, Math.round(entry.price * (1 - disc)));
      const canBuy = !entry.sold && G.player.gold >= price;
      const rarDef = (RARITIES && entry.rarity && RARITIES[entry.rarity]) || null;
      const accent = entry.kind === 'pet_upgrade' ? '#ff9a3c'
        : entry.kind === 'companion_heal' ? '#4ade80'
        : rarDef ? rarDef.color : '#ffd166';

      roundRect(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = entry.sold ? 'rgba(20,17,32,0.45)' : 'rgba(30, 23, 52, 0.92)';
      ctx.fill();
      ctx.strokeStyle = entry.sold ? 'rgba(148,163,184,0.18)' : (canBuy ? accent : 'rgba(148,163,184,0.32)');
      ctx.lineWidth = canBuy && !entry.sold ? 1.8 : 1.2;
      ctx.stroke();

      ctx.fillStyle = entry.sold ? '#64748b' : '#f8fafc';
      ctx.font = '800 13.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(entry.label, bx + 14, by + 22, bw - 92);

      // Rarity / Special Tag
      if (rarDef || entry.kind === 'pet_upgrade' || entry.kind === 'companion_heal') {
        const tag = entry.kind === 'pet_upgrade' ? 'EVOLVE'
          : entry.kind === 'companion_heal' ? 'SALVE'
          : String((rarDef && (rarDef.label || rarDef.name)) || entry.rarity || '').toUpperCase();
        ctx.fillStyle = entry.sold ? '#475569' : accent;
        ctx.font = '900 9.5px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(tag, bx + bw - 12, by + 22);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(entry.desc, bx + 14, by + 44, bw - 28);

      drawButton(ctx, hitboxes, { x: bx + 14, y: by + 56, w: bw - 28, h: 25 }, entry.sold ? 'SOLD OUT' : `BUY · ${price}g`, {
        action: 'buy_shop', payload: { idx: i, price }, disabled: !canBuy, mouse, accent, font: '800 11px system-ui, sans-serif',
      });
    });

    drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 90, y: y + h - 52, w: 180, h: 36 }, 'LEAVE STALL [Esc]', {
      action: 'close_modal', mouse,
    });
    G.uiHitboxes = hitboxes;
  }

  // ---- Keeper's Pack Modal (Race, Class, Difficulty, Gear, Chosen Q/R Skills, Caps, Powers, Allies) ----
  function renderPackModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.72);
    const p = G.player;
    const st = prog.buildStats(p);
    const race = RACES[p.raceId || 'human'] || RACES.human;
    const cls = CLASSES[p.classId || 'vanguard'] || CLASSES.vanguard;
    const diff = DIFFICULTIES[G.difficulty || 'keeper'] || DIFFICULTIES.keeper;
    const qSkill = prog.resolveClassSkill ? prog.resolveClassSkill(p, 'q') : cls.skills.q;
    const rSkill = prog.resolveClassSkill ? prog.resolveClassSkill(p, 'r') : cls.skills.r;
    const w = 730, h = 486;
    const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;

    roundRect(ctx, x, y, w, h, 14);
    cel(ctx, '#161129', '#5eead4', 2);

    const rank = st.rank || prog.awakeningRank(p);
    ctx.fillStyle = '#5eead4';
    ctx.font = '900 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name ? `${p.name.toUpperCase()}  ·  KEEPER'S PACK` : "KEEPER'S PACK", VIEW_W / 2, y + 32);

    ctx.fillStyle = rank.color;
    ctx.font = '800 11.5px system-ui, sans-serif';
    const graceTag = G.assistMode ? ' · GRACE ON' : '';
    ctx.fillText(
      `${race.name.toUpperCase()} ${cls.name.toUpperCase()}  ·  RANK ${rank.rank} (${rank.title.toUpperCase()})  ·  ${diff.name.toUpperCase()}${graceTag}`,
      VIEW_W / 2,
      y + 54
    );

    // Left Column: Gear, Combat Stats & Attributes
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.fillText('EQUIPPED GEAR', x + 30, y + 84);

    roundRect(ctx, x + 30, y + 94, 44, 44, 8);
    ctx.fillStyle = 'rgba(30, 23, 52, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (ED.hallArt && ED.hallArt.drawWeaponIcon) {
      ctx.save();
      ctx.translate(x + 52, y + 116);
      ED.hallArt.drawWeaponIcon(ctx, p.weapon, '#ffd166', 1.15);
      ctx.restore();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillText(`${p.weapon.name}`, x + 84, y + 110);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11.5px system-ui, sans-serif';
    ctx.fillText(`${p.weapon.type.toUpperCase()} · Base ${p.weapon.dmg} · Eff ${st.dmg} DMG · ${p.weapon.element.toUpperCase()}`, x + 84, y + 130);

    const resName = (cls.resource && (cls.resource.label || cls.resource.name)) || 'RAGE';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillText(`Armor: ${p.armor.name}`, x + 30, y + 158);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11.5px system-ui, sans-serif';
    ctx.fillText(`Armor ${st.armor} · Crit ${Math.round(st.critChance * 100)}% · Spd ${Math.round(st.moveSpeed)} · ${resName} ${Math.floor(p.resource || 0)}/${st.resourceMax}`, x + 30, y + 178);

    // Chosen Class Skills & Racial Trait
    ctx.fillStyle = cls.color;
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.fillText('ARMED CLASS SKILLS & LINEAGE', x + 30, y + 208);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 11px system-ui, sans-serif';
    const leftMaxW = 348;
    ctx.fillText(`[Q] ${qSkill.name} (${qSkill.cost} ${resName}): ${qSkill.desc}`, x + 30, y + 228, leftMaxW);
    ctx.fillText(`[R] ${rSkill.name} (${rSkill.cost} ${resName}): ${rSkill.desc}`, x + 30, y + 247, leftMaxW);
    ctx.fillStyle = race.color;
    ctx.fillText(`Race Trait (${race.name}): ${race.short}`, x + 30, y + 267, leftMaxW);

    // Attributes summary with /10 cap
    const cap = STAT_CAP || 10;
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(`ATTRIBUTES (CAP ${cap})`, x + 30, y + 298);
    prog.STAT_KEYS.forEach((k, idx) => {
      const v = p.stats[k] || 0;
      ctx.fillStyle = prog.STAT_INFO[k].color;
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText(`${k}: ${v}/${cap}`, x + 30 + (idx % 3) * 112, y + 322 + Math.floor(idx / 3) * 24);
    });

    if (p.statPoints > 0) {
      drawButton(ctx, hitboxes, { x: x + 30, y: y + 370, w: 224, h: 34 }, `SPEND ${p.statPoints} STAT POINTS [P]`, {
        primary: true, action: 'open_stats', mouse, font: '800 12px system-ui, sans-serif',
      });
    }

    // Right Column: Owned Powers (capped /6) & Allies
    const rx = x + 398;
    const owned = Object.entries(p.powers || {}).filter(([, r]) => r > 0);
    ctx.fillStyle = '#c4a8ff';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(`AWAKENED POWERS (${owned.length}/${MAX_POWER_SLOTS || 6})`, rx, y + 84);
    if (!owned.length) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText('Defeat monsters to level up & awaken powers.', rx, y + 108);
    } else {
      owned.slice(0, 6).forEach(([pid, rankVal], i) => {
        const def = prog.POWER_BY_ID[pid];
        if (!def) return;
        ctx.fillStyle = def.color;
        ctx.font = '700 12.5px system-ui, sans-serif';
        ctx.fillText(`${def.name} (Rank ${rankVal}/${MAX_POWER_RANK || 3})`, rx, y + 108 + i * 24);
      });
    }

    ctx.fillStyle = '#5eead4';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('EXPEDITION ALLIES (MAX 1 PET · MAX 1 ALLY)', rx, y + 298);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 11.5px system-ui, sans-serif';
    const petDef = G.pet && PET_KINDS[G.pet.kind];
    const petTier = G.pet ? (G.pet.tier || 1) : 0;
    const petLine = petDef
      ? `${petDef.name} · Tier ${petTier}/3${petDef.tierNames && petDef.tierNames[petTier - 1] ? ` (${petDef.tierNames[petTier - 1]})` : ''}`
      : 'None yet — bond at Mara the merchant with gold';
    ctx.fillText(`Pet: ${petLine}`, rx, y + 322, 308);

    const comp = G.companion;
    let compLine = 'Unrescued (Floor 2 Cage)';
    let compCol = '#94a3b8';
    if (comp) {
      const cName = comp.shortName || comp.name || 'Companion';
      if (comp.alive === false) {
        compLine = `${cName} · FALLEN PERMANENTLY`;
        compCol = '#f43f5e';
      } else if (comp.active && comp.downed) {
        compLine = `${cName} · BLEEDING OUT (${Math.ceil(comp.bleedTimer || 0)}s)`;
        compCol = '#fb7185';
      } else if (comp.active) {
        compLine = `${cName} · ${Math.ceil(comp.hp)}/${comp.maxHp} HP`;
        compCol = '#5eead4';
      } else {
        compLine = `${cName} · Caged on Floor 2`;
      }
    }
    ctx.fillStyle = compCol;
    ctx.fillText(`Companion: ${compLine}`, rx, y + 346, 308);

    drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 90, y: y + h - 52, w: 180, h: 36 }, 'CLOSE PACK [Tab]', {
      action: 'close_modal', mouse,
    });
    G.uiHitboxes = hitboxes;
  }

  // ---- Pause, Victory & Game Over Overlays ----
  function renderSimpleModal(ctx, G, mouse) {
    const hitboxes = [];
    drawBackdrop(ctx, 0.74);
    const isWin = G.mode === 'victory';
    const isPause = G.mode === 'paused';
    const w = isPause ? 620 : 440, h = isPause ? 592 : 300;
    const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;

    roundRect(ctx, x, y, w, h, 14);
    cel(ctx, '#161129', isWin ? '#ffd166' : isPause ? '#b79cff' : '#f43f5e', 2.2);

    ctx.textAlign = 'center';
    ctx.fillStyle = isWin ? '#ffd166' : isPause ? '#f8fafc' : '#f43f5e';
    ctx.font = '900 28px Georgia, serif';
    ctx.fillText(isWin ? 'THE LANTERN ENDURES' : isPause ? 'PAUSED' : 'EXTINGUISHED', VIEW_W / 2, y + 46);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`Floor ${G.depth} · Level ${G.player.level} · ${G.kills} Slain · ${G.player.gold}g`, VIEW_W / 2, y + (isPause ? 74 : 102));
    if (!isWin && !isPause) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11.5px system-ui, sans-serif';
      ctx.fillText(G.hasCheckpointSave
        ? 'Revive at your last lit checkpoint — death toll: 20% of gold.'
        : 'No checkpoint lit — light Lantern Checkpoints to save your run.',
        VIEW_W / 2, y + 122);
    }

    if (isPause) {
      const st = (cfg.settings) || { shake: true, hitFlash: true, musicVol: 1, sfxVol: 1 };
      const lx = x + 36, rx = x + w - 36;
      let ry = y + 100;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('ACCESSIBILITY & AUDIO', lx, ry);
      ry += 14;
      const row = (label, valueLabel, action, payload) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(label, lx, ry + 17);
        drawButton(ctx, hitboxes, { x: rx - 132, y: ry, w: 132, h: 30 }, valueLabel, {
          action, payload, mouse, font: '800 12px system-ui, sans-serif',
        });
        ry += 40;
      };
      row('Screen shake', st.shake ? 'ON' : 'OFF', 'set_shake', !st.shake);
      row('Hit flash', st.hitFlash ? 'ON' : 'OFF', 'set_flash', !st.hitFlash);
      const volRow = (label, vol, action) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(label, lx, ry + 17);
        drawButton(ctx, hitboxes, { x: rx - 132, y: ry, w: 36, h: 30 }, '−', {
          action, payload: -0.1, mouse, font: '900 15px system-ui, sans-serif',
        });
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.fillText(`${Math.round(vol * 100)}%`, rx - 66, ry + 17);
        drawButton(ctx, hitboxes, { x: rx - 36, y: ry, w: 36, h: 30 }, '+', {
          action, payload: 0.1, mouse, font: '900 15px system-ui, sans-serif',
        });
        ry += 40;
      };
      volRow('Music volume', st.musicVol, 'vol_music');
      volRow('SFX volume', st.sfxVol, 'vol_sfx');

      ry += 6;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('CONTROLS', lx, ry);
      ry += 8;
      const controls = [
        ['WASD', 'Move'], ['Mouse', 'Aim'],
        ['LMB / Space', 'Fast combo'], ['RMB', 'Heavy break'],
        ['Q / R', 'Class skills'], ['Shift / C', 'Dash / dodge roll'],
        ['X (hold)', 'Sneak'], ['E', 'Interact / skill check'],
        ['F', 'Equip gear'], ['1–4', 'Consumables (1 = potion)'],
        ['Tab', 'Pack'], ['P', 'Stat points'],
        ['H', 'Skip guide / help'], ['M', 'Mute'], ['Esc', 'Pause'],
      ];
      ctx.font = '600 12px system-ui, sans-serif';
      controls.forEach(([key, what], i) => {
        const colX = lx + (i % 2) * ((w - 72) / 2);
        const lineY = ry + 18 + Math.floor(i / 2) * 21;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5eead4';
        ctx.fillText(key, colX, lineY);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(what, colX + 92, lineY);
      });
      ry += 18 + Math.ceil(controls.length / 2) * 21 + 14;

      drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 230, y: ry, w: 220, h: 42 }, 'RESUME [Esc]', {
        primary: true, action: 'resume', mouse,
      });
      drawButton(ctx, hitboxes, { x: VIEW_W / 2 + 10, y: ry, w: 220, h: 42 }, 'RETURN TO TITLE', {
        action: 'to_title', mouse,
      });
    } else {
      if (!isWin && G.hasCheckpointSave) {
        drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 125, y: y + 134, w: 250, h: 40 }, 'REVIVE AT CHECKPOINT (-20% Gold)', {
          primary: true, action: 'revive_checkpoint', mouse, font: '800 12px system-ui, sans-serif',
        });
      }
      drawButton(ctx, hitboxes, {
        x: VIEW_W / 2 - 115, y: (!isWin && G.hasCheckpointSave) ? y + 186 : y + 144, w: 230, h: 42,
      }, 'NEW EXPEDITION [Enter]', {
        primary: isWin || !G.hasCheckpointSave, action: 'restart', mouse,
      });
      drawButton(ctx, hitboxes, { x: VIEW_W / 2 - 115, y: y + 238, w: 230, h: 36 }, 'TITLE SCREEN', {
        action: 'to_title', mouse,
      });
    }

    G.uiHitboxes = hitboxes;
  }

  function drawWrappedText(ctx, text, cx, y, maxW, lineH) {
    const words = String(text).split(' ');
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, curY);
        line = words[i];
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, curY);
  }

  function drawWrappedTextLeft(ctx, text, x, y, maxW, lineH) {
    const words = String(text || '').split(' ');
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
  }

  function renderOverlay(ctx, G, mouse) {
    G.uiHitboxes = [];
    if (G.mode === 'title') renderTitle(ctx, G, mouse);
    else if (G.mode === 'charselect') renderCharSelect(ctx, G, mouse);
    else if (G.mode === 'power') renderPowerModal(ctx, G, mouse);
    else if (G.mode === 'stats') renderStatsModal(ctx, G, mouse);
    else if (G.mode === 'check') renderCheckModal(ctx, G, mouse);
    else if (G.mode === 'shop') renderShopModal(ctx, G, mouse);
    else if (G.mode === 'pack') renderPackModal(ctx, G, mouse);
    else if (G.mode === 'paused' || G.mode === 'gameover' || G.mode === 'victory') renderSimpleModal(ctx, G, mouse);
  }

  const screens = { renderOverlay };
  ED.screens = screens;
  if (typeof module !== 'undefined' && module.exports) module.exports = screens;
})(typeof globalThis !== 'undefined' ? globalThis : window);

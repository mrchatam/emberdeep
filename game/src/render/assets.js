// Emberdeep — Offline Hand-Inked Manhwa Illustrated Asset Loader
// Zero external URLs, zero fetch, zero getImageData — works completely offline (local server or file protocol).
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const MANIFEST = {
    tiles: {
      crypt: './assets/tiles/crypt.jpg',
      jungle: './assets/tiles/jungle.jpg',
      lava: './assets/tiles/lava.jpg',
      crystal: './assets/tiles/crystal.jpg',
      wall: './assets/tiles/wall.jpg',
    },
    portraits: {
      vanguard: './assets/portraits/vanguard.jpg',
      rogue: './assets/portraits/rogue.jpg',
      arcanist: './assets/portraits/arcanist.jpg',
      ranger: './assets/portraits/ranger.jpg',
      monk: './assets/portraits/monk.jpg',
      paladin: './assets/portraits/paladin.jpg',
    },
    sprites: {
      hero_vanguard: './assets/sprites/hero_vanguard.png',
      hero_vanguard_torso: './assets/sprites/hero_vanguard_torso.png',
      hero_vanguard_legL: './assets/sprites/hero_vanguard_legL.png',
      hero_vanguard_legR: './assets/sprites/hero_vanguard_legR.png',
      hero_rogue: './assets/sprites/hero_rogue.png',
      hero_rogue_torso: './assets/sprites/hero_rogue_torso.png',
      hero_rogue_legL: './assets/sprites/hero_rogue_legL.png',
      hero_rogue_legR: './assets/sprites/hero_rogue_legR.png',
      hero_arcanist: './assets/sprites/hero_arcanist.png',
      hero_arcanist_torso: './assets/sprites/hero_arcanist_torso.png',
      hero_arcanist_legL: './assets/sprites/hero_arcanist_legL.png',
      hero_arcanist_legR: './assets/sprites/hero_arcanist_legR.png',
      hero_ranger: './assets/sprites/hero_ranger.png',
      hero_ranger_torso: './assets/sprites/hero_ranger_torso.png',
      hero_ranger_legL: './assets/sprites/hero_ranger_legL.png',
      hero_ranger_legR: './assets/sprites/hero_ranger_legR.png',
      hero_monk: './assets/sprites/hero_monk.png',
      hero_monk_torso: './assets/sprites/hero_monk_torso.png',
      hero_monk_legL: './assets/sprites/hero_monk_legL.png',
      hero_monk_legR: './assets/sprites/hero_monk_legR.png',
      hero_paladin: './assets/sprites/hero_paladin.png',
      hero_paladin_torso: './assets/sprites/hero_paladin_torso.png',
      hero_paladin_legL: './assets/sprites/hero_paladin_legL.png',
      hero_paladin_legR: './assets/sprites/hero_paladin_legR.png',
      wpn_sword: './assets/sprites/wpn_sword.png',
      wpn_spear: './assets/sprites/wpn_spear.png',
      wpn_axe: './assets/sprites/wpn_axe.png',
      wpn_mace: './assets/sprites/wpn_mace.png',
      wpn_dagger: './assets/sprites/wpn_dagger.png',
      wpn_bow: './assets/sprites/wpn_bow.png',
      wpn_staff: './assets/sprites/wpn_staff.png',
      wpn_hand: './assets/sprites/wpn_hand.png',
      race_human: './assets/sprites/race_human.png',
      race_elf: './assets/sprites/race_elf.png',
      race_dwarf: './assets/sprites/race_dwarf.png',
      race_ashenborn: './assets/sprites/race_ashenborn.png',
      pet_fox: './assets/sprites/pet_fox.png',
      pet_owl: './assets/sprites/pet_owl.png',
      pet_owl_body: './assets/sprites/pet_owl_body.png',
      pet_owl_wing: './assets/sprites/pet_owl_wing.png',
      pet_wyrm_body: './assets/sprites/pet_wyrm_body.png',
      pet_wyrm_wing: './assets/sprites/pet_wyrm_wing.png',
      pet_fox_body: './assets/sprites/pet_fox_body.png',
      pet_fox_tail: './assets/sprites/pet_fox_tail.png',
      pet_wisp_body: './assets/sprites/pet_wisp_body.png',
      pet_golem_body: './assets/sprites/pet_golem_body.png',
      comp_scout: './assets/sprites/comp_scout.png',
      comp_acolyte: './assets/sprites/comp_acolyte.png',
      comp_kaelith: './assets/sprites/comp_kaelith.png',
      comp_ignis: './assets/sprites/comp_ignis.png',
      comp_lyris: './assets/sprites/comp_lyris.png',
      mon_skel: './assets/sprites/mon_skel.png',
      mon_cultist: './assets/sprites/mon_cultist.png',
      mon_slime: './assets/sprites/mon_slime.png',
      mon_demon: './assets/sprites/mon_demon.png',
      mon_golem: './assets/sprites/mon_golem.png',
      mon_wraith: './assets/sprites/mon_wraith.png',
      mon_spider: './assets/sprites/mon_spider.png',
      mon_gargoyle: './assets/sprites/mon_gargoyle.png',
      prop_chest: './assets/sprites/prop_chest.png',
      prop_brazier: './assets/sprites/prop_brazier.png',
      prop_shrine: './assets/sprites/prop_shrine.png',
      prop_barrel: './assets/sprites/prop_barrel.png',
      boss_warden: './assets/sprites/boss_warden.png',
    },
  };

  const cache = { tiles: {}, portraits: {}, sprites: {} };
  let tileVersion = 0;
  let totalCount = 0;
  let loadedCount = 0;

  function loadImage(url, onDone) {
    if (typeof Image === 'undefined') return null;
    totalCount++;
    const img = new Image();
    img._ready = false;
    img.onload = () => {
      img._ready = true;
      loadedCount++;
      if (onDone) onDone(img);
    };
    img.onerror = () => {
      img._ready = false;
    };
    img.src = url;
    return img;
  }

  function init() {
    if (typeof Image === 'undefined') return;
    for (const [k, url] of Object.entries(MANIFEST.tiles)) {
      cache.tiles[k] = loadImage(url, () => { tileVersion++; });
    }
    for (const [k, url] of Object.entries(MANIFEST.portraits)) {
      cache.portraits[k] = loadImage(url);
    }
    for (const [k, url] of Object.entries(MANIFEST.sprites)) {
      cache.sprites[k] = loadImage(url);
    }
  }

  function isReady(img) {
    return !!(img && img._ready && img.naturalWidth > 0);
  }

  function getTile(biome) {
    const map = {
      crypt: 'crypt',
      reliquary: 'crypt',
      jungle: 'jungle',
      crystal: 'crystal',
      lava: 'lava',
      throne: 'lava',
      wall: 'wall',
    };
    const key = map[biome] || 'crypt';
    const img = cache.tiles[key];
    return isReady(img) ? img : null;
  }

  function getSprite(key) {
    const img = cache.sprites[key];
    return isReady(img) ? img : null;
  }

  function getPortrait(classId, presetId) {
    if (presetId === 'dorian' && (!classId || classId === 'vanguard')) {
      const pImg = cache.portraits.paladin;
      if (isReady(pImg)) return pImg;
    }
    const map = {
      vanguard: 'vanguard',
      shadowblade: 'rogue',
      rogue: 'rogue',
      monk: 'monk',
      arcanist: 'arcanist',
      ranger: 'ranger',
    };
    const img = cache.portraits[map[classId] || 'vanguard'];
    return isReady(img) ? img : null;
  }

  function getHeroKey(classId, presetId) {
    if (presetId === 'dorian' && (!classId || classId === 'vanguard')) return 'paladin';
    const map = {
      vanguard: 'vanguard',
      shadowblade: 'rogue',
      rogue: 'rogue',
      monk: 'monk',
      arcanist: 'arcanist',
      ranger: 'ranger',
    };
    return map[classId] || 'vanguard';
  }

  function getHeroSprite(classId, presetId) {
    return getSprite('hero_' + getHeroKey(classId, presetId));
  }

  function getHeroRigParts(classId, presetId) {
    const key = getHeroKey(classId, presetId);
    const full = getSprite('hero_' + key);
    if (!full) return null;
    return {
      key,
      full,
      torso: getSprite('hero_' + key + '_torso') || full,
      legL: getSprite('hero_' + key + '_legL'),
      legR: getSprite('hero_' + key + '_legR'),
    };
  }

  function getRaceSprite(raceId) {
    const map = {
      human: 'race_human',
      elf: 'race_elf',
      dwarf: 'race_dwarf',
      ashenborn: 'race_ashenborn',
    };
    return map[raceId] ? getSprite(map[raceId]) : null;
  }

  function getWeaponSprite(weaponType) {
    const map = {
      sword: 'wpn_sword',
      spear: 'wpn_spear',
      axe: 'wpn_axe',
      mace: 'wpn_mace',
      dagger: 'wpn_dagger',
      bow: 'wpn_bow',
      staff: 'wpn_staff',
      hand: 'wpn_hand',
    };
    return getSprite(map[weaponType] || 'wpn_sword');
  }

  function getPetSprite(petKind) {
    if (petKind === 'owl') return getSprite('pet_owl_body') || getSprite('pet_owl');
    if (petKind === 'wyrm') return getSprite('pet_wyrm_body');
    if (petKind === 'wisp') return getSprite('pet_wisp_body');
    if (petKind === 'golem') return getSprite('pet_golem_body');
    return getSprite('pet_fox_body') || getSprite('pet_fox');
  }

  function getPetParts(petKind) {
    if (petKind === 'owl') {
      return { kind: 'owl', body: getSprite('pet_owl_body'), wing: getSprite('pet_owl_wing') };
    }
    if (petKind === 'wyrm') {
      return { kind: 'wyrm', body: getSprite('pet_wyrm_body'), wing: getSprite('pet_wyrm_wing') };
    }
    if (petKind === 'fox') {
      return { kind: 'fox', body: getSprite('pet_fox_body'), tail: getSprite('pet_fox_tail') };
    }
    if (petKind === 'wisp') {
      return { kind: 'wisp', body: getSprite('pet_wisp_body') };
    }
    if (petKind === 'golem') {
      return { kind: 'golem', body: getSprite('pet_golem_body') };
    }
    if (petKind === 'scarab') {
      return { kind: 'scarab', body: getSprite('pet_golem_body'), wing: getSprite('pet_wyrm_wing') };
    }
    return { kind: 'fox', body: getSprite('pet_fox_body'), tail: getSprite('pet_fox_tail') };
  }

  function getCompanionSprite(compKind) {
    if (compKind === 'sera') return getSprite('comp_scout');
    if (compKind === 'bram') return getSprite('comp_acolyte');
    if (compKind === 'kaelith') return getSprite('comp_kaelith') || getSprite('comp_scout');
    if (compKind === 'ignis') return getSprite('comp_ignis') || getSprite('comp_scout');
    if (compKind === 'lyris') return getSprite('comp_lyris') || getSprite('comp_acolyte');
    return getSprite('comp_scout');
  }

  function getMonsterSprite(m) {
    if (!m) return null;
    if (m.kind === 'warden') return getSprite('boss_warden');
    const arch = m.archetype || m.kind;
    switch (arch) {
      case 'slime':
        return getSprite('mon_slime');
      case 'skeleton':
      case 'archer':
      case 'knight':
        return getSprite('mon_skel');
      case 'cultist':
        return getSprite('mon_cultist');
      case 'demon':
      case 'imp':
      case 'brute':
        return getSprite('mon_demon');
      case 'golem':
      case 'fungal':
        return getSprite('mon_golem');
      case 'wraith':
        return getSprite('mon_wraith');
      case 'spider':
      case 'stalker':
        return getSprite('mon_spider');
      case 'bat':
      case 'hound':
        return getSprite('mon_gargoyle');
      default:
        return getSprite('mon_skel');
    }
  }

  function getPropSprite(kind) {
    const map = {
      chest: 'prop_chest',
      locked_chest: 'prop_chest',
      brazier: 'prop_brazier',
      brazier_deco: 'prop_brazier',
      checkpoint: 'prop_brazier',
      shrine: 'prop_shrine',
      barrel: 'prop_barrel',
    };
    return map[kind] ? getSprite(map[kind]) : null;
  }

  // Reusable scratch canvas for crisp white hit-flash silhouettes (offline safe — never calls getImageData)
  let flashCanvas = null;
  let flashCtx = null;

  function drawFlashedSprite(ctx, img, dx, dy, dw, dh, tint = '#ffffff', alpha = 0.85) {
    if (typeof document === 'undefined' || !isReady(img)) return;
    if (!flashCanvas) {
      flashCanvas = document.createElement('canvas');
      flashCanvas.width = 256;
      flashCanvas.height = 256;
      flashCtx = flashCanvas.getContext('2d');
    }
    const sw = Math.min(256, Math.max(64, Math.ceil(Math.abs(dw))));
    const sh = Math.min(256, Math.max(64, Math.ceil(Math.abs(dh))));
    flashCtx.globalCompositeOperation = 'source-over';
    flashCtx.clearRect(0, 0, sw, sh);
    flashCtx.drawImage(img, 0, 0, sw, sh);
    flashCtx.globalCompositeOperation = 'source-in';
    flashCtx.fillStyle = tint;
    flashCtx.fillRect(0, 0, sw, sh);
    flashCtx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.globalAlpha = (ctx.globalAlpha || 1) * alpha;
    ctx.drawImage(flashCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }

  init();

  const assets = {
    MANIFEST,
    getTile,
    getSprite,
    getPortrait,
    getHeroKey,
    getHeroSprite,
    getHeroRigParts,
    getRaceSprite,
    getWeaponSprite,
    getPetSprite,
    getPetParts,
    getCompanionSprite,
    getMonsterSprite,
    getPropSprite,
    drawFlashedSprite,
    get tileVersion() { return tileVersion; },
    get readyRatio() { return totalCount ? loadedCount / totalCount : 1; },
  };

  ED.assets = assets;
  if (typeof module !== 'undefined' && module.exports) module.exports = assets;
})(typeof globalThis !== 'undefined' ? globalThis : window);

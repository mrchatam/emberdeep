// Emberdeep — Offline Web Audio Procedural Synth & Adaptive Biome D-Minor BGM
// Zero external files: Music Bus + SFX Bus -> DynamicsCompressor Limiter with sidechain ducking.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  let ctx = null;
  let masterGain = null;
  let musicBus = null;
  let sfxBus = null;
  let noiseBuf = null;
  let muted = false;
  let musicVol = 1;
  let sfxVol = 1;
  let bgmTimer = 0;
  let bgmStep = 0;
  let lastPitchIdx = -1;

  // D natural minor pentatonic & harmonic bass frequencies (Hz)
  const BASS_NOTES = [73.42, 73.42, 87.31, 65.41, 73.42, 98.00, 82.41, 65.41];
  const ARP_NOTES  = [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 349.23];
  const BOSS_ARP   = [293.66, 311.13, 440.00, 466.16, 587.33, 466.16, 440.00, 329.63];

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 12;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.24 * musicVol;
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.78 * sfxVol;

      musicBus.connect(limiter);
      sfxBus.connect(limiter);
      limiter.connect(masterGain);
      masterGain.connect(ctx.destination);

      const len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(next) {
    muted = !!next;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03);
    }
    return muted;
  }

  function isMuted() { return muted; }

  function setVolumes(music, sfx) {
    if (Number.isFinite(music)) musicVol = Math.max(0, Math.min(1, music));
    if (Number.isFinite(sfx)) sfxVol = Math.max(0, Math.min(1, sfx));
    if (ctx && musicBus) musicBus.gain.setTargetAtTime(0.24 * musicVol, ctx.currentTime, 0.03);
    if (ctx && sfxBus) sfxBus.gain.setTargetAtTime(0.78 * sfxVol, ctx.currentTime, 0.03);
    return { musicVol, sfxVol };
  }

  function getVolumes() { return { musicVol, sfxVol }; }

  function duckMusic(amount = 0.45, hold = 0.24) {
    if (!ctx || !musicBus || muted) return;
    const now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setTargetAtTime(0.24 * musicVol * (1 - amount), now, 0.015);
    musicBus.gain.setTargetAtTime(0.24 * musicVol, now + hold, 0.14);
  }

  function nextVariation() {
    const vars = [0.94, 0.98, 1.02, 1.06, 1.10];
    let idx = Math.floor(Math.random() * vars.length);
    if (idx === lastPitchIdx) idx = (idx + 1) % vars.length;
    lastPitchIdx = idx;
    return vars[idx];
  }

  function tone(freq, dur, type = 'triangle', vol = 0.2, slideTo = null, bus = 'sfx') {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(bus === 'music' ? musicBus : sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, cutoff = 1600, vol = 0.22, q = 1.2) {
    if (!ctx || !noiseBuf || muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(cutoff, now);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(sfxBus);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function playSfx(name) {
    if (!ctx || muted) return;
    const v = nextVariation();
    switch (name) {
      case 'swing':
        noiseBurst(0.09, 1750 * v, 0.16, 1.8);
        tone(220 * v, 0.08, 'triangle', 0.10, 95);
        break;
      case 'punch':
        noiseBurst(0.06, 860 * v, 0.20, 1.4);
        tone(175 * v, 0.07, 'sine', 0.18, 65);
        break;
      case 'heavy':
        duckMusic(0.35, 0.20);
        noiseBurst(0.16, 1100 * v, 0.24, 1.1);
        tone(165 * v, 0.17, 'sawtooth', 0.18, 62);
        tone(330 * v, 0.10, 'triangle', 0.12, 480);
        break;
      case 'skill':
        duckMusic(0.42, 0.26);
        tone(330 * v, 0.16, 'triangle', 0.20, 660);
        tone(495 * v, 0.22, 'sine', 0.18, 880);
        noiseBurst(0.14, 2400, 0.18, 1.5);
        break;
      case 'guard_break':
        duckMusic(0.45, 0.24);
        noiseBurst(0.14, 2800 * v, 0.24, 2.0);
        tone(680 * v, 0.14, 'square', 0.16, 220);
        tone(140, 0.18, 'sawtooth', 0.20, 55);
        break;
      case 'hit':
        noiseBurst(0.07, 920 * v, 0.24, 1.0);
        tone(145 * v, 0.09, 'sawtooth', 0.18, 52);
        break;
      case 'crit':
        duckMusic(0.45, 0.22);
        noiseBurst(0.11, 2400 * v, 0.24, 1.4);
        tone(520 * v, 0.14, 'triangle', 0.22, 880);
        tone(130, 0.16, 'sawtooth', 0.20, 48);
        break;
      case 'reaction':
        duckMusic(0.5, 0.28);
        tone(392, 0.18, 'sawtooth', 0.18, 784);
        tone(587.33, 0.22, 'triangle', 0.18, 1174);
        noiseBurst(0.16, 2200, 0.20, 1.2);
        break;
      case 'hurt':
        duckMusic(0.5, 0.26);
        tone(140, 0.18, 'sawtooth', 0.26, 55);
        noiseBurst(0.14, 620, 0.24, 0.9);
        break;
      case 'dash':
        noiseBurst(0.11, 2400 * v, 0.15, 2.2);
        tone(310 * v, 0.09, 'sine', 0.10, 520);
        break;
      case 'perfect':
        duckMusic(0.4, 0.20);
        tone(587.33, 0.12, 'sine', 0.20, 880);
        tone(880, 0.18, 'triangle', 0.16, 1174);
        break;
      case 'coin':
        tone(988 * v, 0.07, 'sine', 0.14, 1318);
        break;
      case 'pickup':
        tone(440, 0.09, 'triangle', 0.16, 659);
        setTimeout(() => tone(659, 0.12, 'triangle', 0.16, 880), 65);
        break;
      case 'power':
        duckMusic(0.4, 0.32);
        tone(293.66, 0.16, 'triangle', 0.18, 440);
        setTimeout(() => tone(440, 0.16, 'triangle', 0.18, 587.33), 85);
        setTimeout(() => tone(587.33, 0.26, 'sine', 0.20, 880), 170);
        break;
      case 'dice_pass':
        tone(523.25, 0.11, 'triangle', 0.18);
        setTimeout(() => tone(659.25, 0.14, 'triangle', 0.18), 75);
        setTimeout(() => tone(783.99, 0.22, 'sine', 0.20), 150);
        break;
      case 'dice_fail':
        tone(246.94, 0.16, 'sawtooth', 0.16, 185);
        setTimeout(() => tone(174.61, 0.22, 'sawtooth', 0.14, 130), 110);
        break;
      case 'boss':
        duckMusic(0.6, 0.4);
        tone(73.42, 0.35, 'sawtooth', 0.24, 48);
        noiseBurst(0.28, 420, 0.22, 0.8);
        break;
      case 'break':
        noiseBurst(0.11, 740 * v, 0.22, 0.9);
        tone(120 * v, 0.08, 'square', 0.12, 60);
        break;
      case 'step':
        noiseBurst(0.03, 520 * v, 0.045, 1.5);
        break;
      default:
        tone(440 * v, 0.08, 'triangle', 0.12);
    }
  }

  function updateBgm(dt, intensity = 0, isBoss = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const tempo = isBoss ? 142 : (104 + intensity * 26);
    const stepDur = 60 / tempo / 4;
    bgmTimer += dt;
    if (bgmTimer < stepDur) return;
    bgmTimer -= stepDur;

    const s = bgmStep % 16;
    const bar = Math.floor(bgmStep / 16) % 8;
    bgmStep++;

    if (s === 0 || s === 8) {
      const bass = BASS_NOTES[bar];
      tone(bass, stepDur * 3.4, isBoss ? 'sawtooth' : 'triangle', 0.24 + intensity * 0.14, null, 'music');
    }
    if ((s % 2 === 0 && (intensity > 0.18 || s % 4 === 0)) || (isBoss && s % 2 === 0)) {
      const notes = isBoss ? BOSS_ARP : ARP_NOTES;
      const n = notes[(s / 2 + bar) % notes.length];
      tone(n, stepDur * 1.6, 'triangle', 0.08 + intensity * 0.12, null, 'music');
    }
    if (intensity > 0.45 || isBoss) {
      if (s === 4 || s === 12) tone(110, 0.06, 'sine', 0.16, 46, 'music');
      if (isBoss && (s === 2 || s === 6 || s === 10 || s === 14)) {
        tone(146.83, 0.05, 'sawtooth', 0.10, 110, 'music');
      }
    }
  }

  const audio = { unlock, setMuted, isMuted, setVolumes, getVolumes, duckMusic, playSfx, updateBgm };
  ED.audio = audio;
  if (typeof module !== 'undefined' && module.exports) module.exports = audio;
})(typeof globalThis !== 'undefined' ? globalThis : window);

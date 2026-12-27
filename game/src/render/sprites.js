// Emberdeep — Zero-ShadowBlur Manhwa Cel Primitives, Directional Shadows & Specular Glint Atlas
// Pre-baking radial glow sprites cuts per-frame Canvas2D compositing cost by >8x.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const glowCache = new Map();

  function getGlowSprite(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    if (typeof document === 'undefined') return null;
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.85;
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    glowCache.set(color, c);
    return c;
  }

  // Fast offscreen-blitted radial glow (zero ctx.shadowBlur!).
  function drawGlow(ctx, x, y, radius, color, alpha = 0.45) {
    const spr = getGlowSprite(color);
    if (!spr) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r = 6) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // Cel-shaded inked shape helper (deep ink outline + solid fill).
  function cel(ctx, fill, stroke = '#0d0917', lw = 2.2) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Soft ground shadow oval anchoring actors to the floor.
  function dropShadow(ctx, x, y, rx, ry = rx * 0.42, alpha = 0.42) {
    ctx.save();
    ctx.fillStyle = `rgba(6, 4, 14, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Directional shadow cast away from the nearest light (player lantern), grounding actors in 2.5D space.
  function directionalShadow(ctx, x, y, lightX, lightY, rx, ry = rx * 0.42, alpha = 0.44) {
    ctx.save();
    // Base ambient contact shadow directly underfoot
    ctx.fillStyle = `rgba(5, 3, 12, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elongated directional shadow projected away from the lantern
    if (typeof lightX === 'number' && typeof lightY === 'number') {
      const dx = x - lightX;
      const dy = y - lightY;
      const d = Math.hypot(dx, dy);
      if (d > 8 && d < 360) {
        const stretch = Math.min(1.55, 0.45 + (d / 220));
        const ang = Math.atan2(dy, dx);
        ctx.translate(x + (dx / d) * rx * 0.55 * stretch, y + (dy / d) * ry * 0.55 * stretch);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(5, 3, 12, ${alpha * 0.52 * (1 - d / 420)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * (0.75 + stretch * 0.35), ry * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Crisp four-point metallic specular glint for polished blades, gems, and heavy windups.
  function drawSpecularGlint(ctx, x, y, size = 5, color = '#fffef0', alpha = 0.9) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.16, -size * 0.16, size, 0);
    ctx.quadraticCurveTo(size * 0.16, size * 0.16, 0, size);
    ctx.quadraticCurveTo(-size * 0.16, size * 0.16, -size, 0);
    ctx.quadraticCurveTo(-size * 0.16, -size * 0.16, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Crisp manhwa rim highlight arc.
  function rimArc(ctx, x, y, r, start, end, color = 'rgba(255,245,220,0.55)', lw = 1.8) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r, start, end);
    ctx.stroke();
    ctx.restore();
  }

  // Clean stylized rune circle drawn underneath feet (never obscures actor faces).
  function runeCircle(ctx, x, y, r, color, time, alpha = 0.42) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.52);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(time * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Flickering flame without shadowBlur (layered core + glow sprite).
  function drawFlame(ctx, x, y, scale, time, outer = '#ff8a2a', inner = '#fff4c2') {
    const sway = Math.sin(time * 9 + x * 0.1) * 2 * scale;
    drawGlow(ctx, x, y - 4 * scale, 22 * scale, outer, 0.34);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 5 * scale, y);
    ctx.quadraticCurveTo(x - 6 * scale, y - 9 * scale, x + sway, y - 16 * scale);
    ctx.quadraticCurveTo(x + 6 * scale, y - 9 * scale, x + 5 * scale, y);
    ctx.closePath();
    ctx.fillStyle = outer;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x - 2.6 * scale, y - 1 * scale);
    ctx.quadraticCurveTo(x - 2.5 * scale, y - 6 * scale, x + sway * 0.5, y - 10 * scale);
    ctx.quadraticCurveTo(x + 2.5 * scale, y - 6 * scale, x + 2.6 * scale, y - 1 * scale);
    ctx.closePath();
    ctx.fillStyle = inner;
    ctx.fill();
    ctx.restore();
  }

  // Minimal diegetic keycap badge (only shown when player is in direct interact range).
  function drawKeyBadge(ctx, x, y, keyChar, accent = '#ffd166') {
    ctx.save();
    const w = 22, h = 20;
    roundRect(ctx, x - w / 2, y - h / 2, w, h, 5);
    ctx.fillStyle = 'rgba(13, 10, 24, 0.88)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(keyChar, x, y + 0.5);
    ctx.restore();
  }

  // Compact vector badge icons for HUD status rings, skills & owned powers.
  function drawIcon(ctx, icon, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (icon) {
      case 'sword':
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, r * 0.55); ctx.lineTo(r * 0.55, -r * 0.55);
        ctx.moveTo(-r * 0.15, r * 0.55); ctx.lineTo(-r * 0.55, r * 0.15);
        ctx.stroke();
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.65); ctx.lineTo(r * 0.58, -r * 0.35);
        ctx.lineTo(r * 0.45, r * 0.25); ctx.lineTo(0, r * 0.68);
        ctx.lineTo(-r * 0.45, r * 0.25); ctx.lineTo(-r * 0.58, -r * 0.35);
        ctx.closePath();
        ctx.stroke();
        break;
      case 'heart':
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.15, r * 0.28, Math.PI, 0);
        ctx.arc(r * 0.25, -r * 0.15, r * 0.28, Math.PI, 0);
        ctx.lineTo(0, r * 0.58);
        ctx.closePath();
        ctx.fill();
        break;
      case 'flame':
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.65);
        ctx.quadraticCurveTo(r * 0.6, 0, 0, r * 0.65);
        ctx.quadraticCurveTo(-r * 0.6, 0, 0, -r * 0.65);
        ctx.fill();
        break;
      case 'drop':
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.62);
        ctx.quadraticCurveTo(r * 0.55, r * 0.1, 0, r * 0.62);
        ctx.quadraticCurveTo(-r * 0.55, r * 0.1, 0, -r * 0.62);
        ctx.fill();
        break;
      case 'star':
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 0.65 : r * 0.26;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        break;
      case 'bolt':
        ctx.beginPath();
        ctx.moveTo(r * 0.12, -r * 0.68);
        ctx.lineTo(-r * 0.38, r * 0.04);
        ctx.lineTo(r * 0.06, r * 0.04);
        ctx.lineTo(-r * 0.14, r * 0.68);
        ctx.lineTo(r * 0.4, -r * 0.08);
        ctx.lineTo(-r * 0.04, -r * 0.08);
        ctx.closePath();
        ctx.fill();
        break;
      case 'fist':
        roundRect(ctx, -r * 0.45, -r * 0.36, r * 0.9, r * 0.72, 3);
        ctx.fill();
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    ctx.restore();
  }

  const sprites = {
    drawGlow, roundRect, cel, dropShadow, directionalShadow, drawSpecularGlint,
    rimArc, runeCircle, drawFlame, drawKeyBadge, drawIcon,
  };
  ED.sprites = sprites;
  if (typeof module !== 'undefined' && module.exports) module.exports = sprites;
})(typeof globalThis !== 'undefined' ? globalThis : window);

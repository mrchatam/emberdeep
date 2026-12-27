// Emberdeep — Unified Input Hub with Verb Buffering (Fast/Heavy/Skills/Dash/Dodge) & Aspect-Safe Mouse Projection
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});

  const input = {
    keys: new Set(),
    mouse: { x: 640, y: 360, down: false, rightDown: false },
    onPress: null,
    onClick: null,
    onRightClick: null,
  };

  const verbBuffer = {
    swing: -Infinity,
    heavy: -Infinity,
    skillQ: -Infinity,
    skillR: -Infinity,
    dash: -Infinity,
    dodge: -Infinity,
  };

  function bufferVerb(verb, now) {
    verbBuffer[verb] = now;
  }

  function consumeVerb(verb, now, windowSeconds) {
    if (now - verbBuffer[verb] <= windowSeconds) {
      verbBuffer[verb] = -Infinity;
      return true;
    }
    return false;
  }

  function peekVerb(verb, now, windowSeconds) {
    return now - verbBuffer[verb] <= windowSeconds;
  }

  function clearInputs() {
    input.keys.clear();
    input.mouse.down = false;
    input.mouse.rightDown = false;
  }

  // Maps client CSS coordinates into exact 1280x720 canvas space accounting for object-fit: contain letterboxing.
  function projectPointer(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: canvas.width / 2, y: canvas.height / 2 };
    const canvasAspect = canvas.width / canvas.height;
    const rectAspect = rect.width / rect.height;
    let drawW = rect.width;
    let drawH = rect.height;
    let offX = 0;
    let offY = 0;
    if (rectAspect > canvasAspect) {
      drawW = rect.height * canvasAspect;
      offX = (rect.width - drawW) / 2;
    } else {
      drawH = rect.width / canvasAspect;
      offY = (rect.height - drawH) / 2;
    }
    const nx = ((clientX - rect.left - offX) / drawW) * canvas.width;
    const ny = ((clientY - rect.top - offY) / drawH) * canvas.height;
    return {
      x: Math.max(0, Math.min(canvas.width, nx)),
      y: Math.max(0, Math.min(canvas.height, ny)),
    };
  }

  function attachInput(canvas) {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
        e.preventDefault();
      }
      if (!e.repeat && input.onPress) input.onPress(k);
      input.keys.add(k);
    });
    window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInputs();
    });
    canvas.addEventListener('mousemove', (e) => {
      const pt = projectPointer(canvas, e.clientX, e.clientY);
      input.mouse.x = pt.x;
      input.mouse.y = pt.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const pt = projectPointer(canvas, e.clientX, e.clientY);
      input.mouse.x = pt.x;
      input.mouse.y = pt.y;
      if (e.button === 0) {
        input.mouse.down = true;
        if (input.onClick) input.onClick();
      } else if (e.button === 2) {
        input.mouse.rightDown = true;
        if (input.onRightClick) input.onRightClick();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) input.mouse.down = false;
      if (e.button === 2) input.mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function moveVector() {
    const k = input.keys;
    let x = 0;
    let y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  const inputMod = {
    input, bufferVerb, consumeVerb, peekVerb, clearInputs,
    projectPointer, attachInput, moveVector,
  };
  ED.input = inputMod;
  if (typeof module !== 'undefined' && module.exports) module.exports = inputMod;
})(typeof globalThis !== 'undefined' ? globalThis : window);

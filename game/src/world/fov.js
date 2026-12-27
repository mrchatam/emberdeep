// Emberdeep — Albert Ford Symmetric Shadowcasting Field of View
// Guarantees 100% floor-to-floor visibility symmetry, expansive walls, and zero blind diagonal corners.
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config || (typeof require === 'function' ? require('../core/config.js') : null);
  const { GRID_W, GRID_H } = cfg;

  const roundTiesUp = (n) => Math.floor(n + 0.5);
  const roundTiesDown = (n) => Math.ceil(n - 0.5);

  function transformQuad(quad, ox, oy, depth, col) {
    if (quad === 0) return [ox + col, oy - depth]; // North
    if (quad === 1) return [ox + col, oy + depth]; // South
    if (quad === 2) return [ox + depth, oy + col]; // East
    return [ox - depth, oy + col];                 // West
  }

  function isSymmetric(depth, col, startSlope, endSlope) {
    return col >= depth * startSlope && col <= depth * endSlope;
  }

  // Exact symmetric shadowcasting over 4 quadrants using rational-safe floating slopes.
  function computeFov(grid, ox, oy, radius = 8) {
    const visible = Array.from({ length: GRID_H }, () => new Uint8Array(GRID_W));
    const r2 = radius * radius;
    const inBounds = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
    const isOpaque = (x, y) => !inBounds(x, y) || grid[y][x] === 0;

    if (inBounds(ox, oy)) visible[oy][ox] = 1;

    function scan(quad, depth, startSlope, endSlope) {
      if (depth > radius || startSlope > endSlope) return;
      const minCol = roundTiesUp(depth * startSlope);
      const maxCol = roundTiesDown(depth * endSlope);
      let prevWall = false;
      let curStart = startSlope;

      for (let col = minCol; col <= maxCol; col++) {
        const [tx, ty] = transformQuad(quad, ox, oy, depth, col);
        const within = (tx - ox) * (tx - ox) + (ty - oy) * (ty - oy) <= r2;
        const wall = isOpaque(tx, ty);

        if (within && (wall || isSymmetric(depth, col, curStart, endSlope))) {
          if (inBounds(tx, ty)) visible[ty][tx] = 1;
        }

        if (prevWall && !wall) {
          curStart = (2 * col - 1) / (2 * depth);
        }
        if (!prevWall && wall && col > minCol) {
          const nextEnd = (2 * col - 1) / (2 * depth);
          scan(quad, depth + 1, curStart, nextEnd);
        }
        prevWall = wall;
      }

      if (!prevWall) {
        scan(quad, depth + 1, curStart, endSlope);
      }
    }

    for (let q = 0; q < 4; q++) {
      scan(q, 1, -1, 1);
    }
    return visible;
  }

  // Convenience check for symmetric visibility between two tile coordinates (for AI & unit tests).
  function tilesMutuallyVisible(grid, ax, ay, bx, by, radius = 9) {
    const vA = computeFov(grid, ax, ay, radius);
    const vB = computeFov(grid, bx, by, radius);
    return {
      aSeesB: !!(vA[by] && vA[by][bx]),
      bSeesA: !!(vB[ay] && vB[ay][ax]),
    };
  }

  const fov = { computeFov, tilesMutuallyVisible };
  ED.fov = fov;
  if (typeof module !== 'undefined' && module.exports) module.exports = fov;
})(typeof globalThis !== 'undefined' ? globalThis : window);

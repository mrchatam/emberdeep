// Emberdeep — Cyclic Dungeon Generation, Obsidian Sanctum Cathedral Arena,
// Distance-Gated Vaults, Biome Storytelling Decor & Substep Physics
(function (root) {
  'use strict';
  const ED = (root.ED = root.ED || {});
  const cfg = ED.config || (typeof require === 'function' ? require('../core/config.js') : null);
  const { TILE, GRID_W, GRID_H, FINAL_FLOOR, THEMES, themeForDepth } = cfg;
  const getTheme = (d) => (themeForDepth ? themeForDepth(d) : (THEMES[Math.min(THEMES.length - 1, Math.max(1, d))] || THEMES[1]));

  const WALL = 0;
  const FLOOR = 1;

  function carve(grid, room) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        grid[y][x] = FLOOR;
      }
    }
  }

  const overlaps = (a, b, pad) =>
    a.x - pad < b.x + b.w && a.x + a.w + pad > b.x &&
    a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;

  function roomCenter(room) {
    return { x: Math.floor(room.x + room.w / 2), y: Math.floor(room.y + room.h / 2) };
  }

  function roomManhattan(a, b) {
    const ca = roomCenter(a);
    const cb = roomCenter(b);
    return Math.abs(ca.x - cb.x) + Math.abs(ca.y - cb.y);
  }

  function farthestRoom(rooms, from) {
    return rooms.reduce((best, r) => {
      const d = roomManhattan(r, from);
      return d > best.d ? { room: r, d } : best;
    }, { room: from, d: -1 }).room;
  }

  // Strictly select Treasure Vault from distant rooms (>= 45% of max distance from start, NEVER adjacent!)
  function pickDistantRoom(rng, rooms, start, exclude, minFrac = 0.45) {
    const pool = rooms.filter((r) => !exclude.includes(r));
    if (!pool.length) return rooms[rooms.length - 1];
    const maxDist = Math.max(1, ...rooms.map((r) => roomManhattan(r, start)));
    const sorted = pool.slice().sort((a, b) => roomManhattan(b, start) - roomManhattan(a, start));
    const distant = sorted.filter((r) => roomManhattan(r, start) >= Math.max(12, maxDist * minFrac));
    if (distant.length) return rng.pick(distant);
    return sorted[0];
  }

  function pickMidRoom(rng, rooms, start, exclude) {
    const pool = rooms.filter((r) => !exclude.includes(r));
    if (!pool.length) return rooms[rooms.length - 1];
    const sorted = pool.slice().sort((a, b) => roomManhattan(b, start) - roomManhattan(a, start));
    const startIdx = Math.min(sorted.length - 1, Math.max(1, Math.floor(sorted.length * 0.35)));
    const endIdx = Math.min(sorted.length, Math.max(startIdx + 1, Math.ceil(sorted.length * 0.78)));
    return rng.pick(sorted.slice(startIdx, endIdx));
  }

  function corridor(rng, grid, a, b) {
    let { x, y } = a;
    const horizontalFirst = rng.chance(0.5);
    const carveH = () => {
      while (x !== b.x) {
        grid[y][x] = FLOOR;
        if (y + 1 < GRID_H - 1) grid[y + 1][x] = FLOOR;
        x += Math.sign(b.x - x);
      }
    };
    const carveV = () => {
      while (y !== b.y) {
        grid[y][x] = FLOOR;
        if (x + 1 < GRID_W - 1) grid[y][x + 1] = FLOOR;
        y += Math.sign(b.y - y);
      }
    };
    if (horizontalFirst) { carveH(); carveV(); } else { carveV(); carveH(); }
    grid[y][x] = FLOOR;
  }

  function scatterRooms(rng, grid, rooms) {
    const target = rng.int(11, 14);
    for (let attempt = 0; attempt < 420 && rooms.length < target; attempt++) {
      const w = rng.int(7, 13);
      const h = rng.int(6, 10);
      const room = {
        x: rng.int(2, GRID_W - w - 2),
        y: rng.int(2, GRID_H - h - 2),
        w, h, kind: 'room',
      };
      if (rooms.some((r) => overlaps(r, room, 2))) continue;
      carve(grid, room);
      rooms.push(room);
    }
  }

  // Cyclic topology: outer backbone ring ordered by bearing around center,
  // plus spokes and shortcut loops so players always have tactical flank routes.
  function connectRooms(rng, grid, rooms) {
    const cx = rooms.reduce((s, r) => s + roomCenter(r).x, 0) / rooms.length;
    const cy = rooms.reduce((s, r) => s + roomCenter(r).y, 0) / rooms.length;
    const ring = [...rooms].sort(
      (a, b) => Math.atan2(roomCenter(a).y - cy, roomCenter(a).x - cx) -
        Math.atan2(roomCenter(b).y - cy, roomCenter(b).x - cx)
    );
    for (let i = 0; i < ring.length; i++) {
      corridor(rng, grid, roomCenter(ring[i]), roomCenter(ring[(i + 1) % ring.length]));
    }
    for (let i = 2; i < ring.length; i += 3) {
      corridor(rng, grid, roomCenter(ring[0]), roomCenter(ring[i]));
    }
    for (let i = 0; i < 2; i++) {
      corridor(rng, grid, roomCenter(rng.pick(rooms)), roomCenter(rng.pick(rooms)));
    }
  }

  // Monumental Chamfered Obsidian Sanctum Cathedral for THE WARDEN
  // Open central Celestial Lantern Seal, elevated Northern Iron Throne Dais,
  // 4 symmetric Pillar-Bait cover columns, and 4 interactive Corner Conduit Pylons.
  function carveArena(grid, rooms) {
    const room = { x: 13, y: 7, w: 38, h: 30, kind: 'arena' };
    carve(grid, room);

    // Chamfer the 4 cathedral outer corners for an unmistakable grand octagonal nave
    const cham = 4;
    for (let dy = 0; dy < cham; dy++) {
      for (let dx = 0; dx < cham - dy; dx++) {
        grid[room.y + dy][room.x + dx] = WALL;
        grid[room.y + dy][room.x + room.w - 1 - dx] = WALL;
        grid[room.y + room.h - 1 - dy][room.x + dx] = WALL;
        grid[room.y + room.h - 1 - dy][room.x + room.w - 1 - dx] = WALL;
      }
    }

    // 4 symmetric cover pillars framing the central Celestial Lantern Seal (used for Pillar-Bait Stagger!)
    const pillarTiles = [
      { tx: 22, ty: 15 },
      { tx: 40, ty: 15 },
      { tx: 22, ty: 27 },
      { tx: 40, ty: 27 },
    ];
    const pillars = [];
    for (const p of pillarTiles) {
      grid[p.ty][p.tx] = WALL; grid[p.ty][p.tx + 1] = WALL;
      grid[p.ty + 1][p.tx] = WALL; grid[p.ty + 1][p.tx + 1] = WALL;
      pillars.push({
        tx: p.tx, ty: p.ty,
        x: p.tx * TILE, y: p.ty * TILE,
        w: TILE * 2, h: TILE * 2,
        cx: (p.tx + 1) * TILE, cy: (p.ty + 1) * TILE,
      });
    }

    // 4 Interactive Lantern Conduit Pylons in the nave corners (ignite during Phase II!)
    const pylonCoords = [
      { id: 'nw', tx: 18, ty: 12 },
      { id: 'ne', tx: 45, ty: 12 },
      { id: 'sw', tx: 18, ty: 31 },
      { id: 'se', tx: 45, ty: 31 },
    ];
    const conduitPylons = pylonCoords.map((pc) => ({
      id: pc.id,
      x: (pc.tx + 0.5) * TILE,
      y: (pc.ty + 0.5) * TILE,
      radius: 18,
      hp: 85,
      maxHp: 85,
      lit: false,
      destroyed: false,
      hitFlash: 0,
    }));

    const cx = (room.x + room.w / 2) * TILE;
    const cy = (room.y + room.h / 2) * TILE;
    const arenaSpec = {
      room,
      throneDais: { x: 27 * TILE, y: 7.5 * TILE, w: 10 * TILE, h: 4.5 * TILE, cx, throneY: 9.2 * TILE },
      aisleRunner: { x: (32 - 2.4) * TILE, y: 12 * TILE, w: 4.8 * TILE, h: 24 * TILE },
      lanternSeal: { x: cx, y: cy, cx, cy, r: 122 },
      pillars,
      conduitPylons,
    };

    rooms.push(room);
    return arenaSpec;
  }

  function placeTorches(rng, grid, arenaSpec = null) {
    const torches = [];
    if (arenaSpec) {
      // Symmetrical cathedral braziers & wall sconces flanking the nave and Throne Dais
      const fixed = [
        [25, 7], [38, 7], [21, 7], [42, 7],
        [13, 14], [13, 21], [13, 28],
        [50, 14], [50, 21], [50, 28],
        [25, 36], [38, 36],
        [22, 14], [41, 14], [22, 26], [41, 26],
      ];
      for (const [x, y] of fixed) {
        if (grid[y] && grid[y][x] === WALL) {
          torches.push({ x, y, phase: rng.range(0, Math.PI * 2) });
        }
      }
      return torches;
    }
    for (let y = 1; y < GRID_H - 1; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        if (grid[y][x] !== WALL) continue;
        if (grid[y + 1][x] !== FLOOR && grid[y][x + 1] !== FLOOR && grid[y][x - 1] !== FLOOR) continue;
        if (!rng.chance(0.062)) continue;
        if (torches.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 6)) continue;
        torches.push({ x, y, phase: rng.range(0, Math.PI * 2) });
      }
    }
    return torches;
  }

  // Biome-native interactive floor surfaces (Water, Oil, Toxic Bog, Molten Lava)
  function placeSurfaces(rng, rooms, depth, isBossArena) {
    const surfaces = [];
    const biome = getTheme(depth).biome;
    if (isBossArena) {
      const c = roomCenter(rooms[0]);
      // Symmetrical tactical alchemy basins flanking the central Celestial Seal
      surfaces.push({ kind: 'water', x: (c.x - 9) * TILE, y: (c.y) * TILE, rx: 46, ry: 30 });
      surfaces.push({ kind: 'oil',   x: (c.x + 9) * TILE, y: (c.y) * TILE, rx: 46, ry: 30 });
      return surfaces;
    }
    for (let i = 1; i < rooms.length; i++) {
      const r = rooms[i];
      if (r.kind === 'breather' || r.kind === 'entry') continue;
      const chance = biome === 'jungle' || biome === 'crystal' || biome === 'lava' ? 0.56 : 0.44;
      if (!rng.chance(chance)) continue;
      const rc = roomCenter(r);
      let kind = 'water';
      if (biome === 'crypt') kind = rng.chance(0.58) ? 'water' : 'oil';
      else if (biome === 'jungle') kind = rng.chance(0.62) ? 'bog' : 'water';
      else if (biome === 'crystal') kind = rng.chance(0.78) ? 'water' : 'oil';
      else if (biome === 'lava') kind = rng.chance(0.68) ? 'lava' : 'oil';
      else if (biome === 'reliquary') kind = rng.chance(0.55) ? 'oil' : 'water';
      else kind = rng.chance(0.5) ? 'oil' : 'lava';

      surfaces.push({
        kind,
        x: (rc.x + rng.range(-1.4, 1.4)) * TILE,
        y: (rc.y + rng.range(-1.1, 1.1)) * TILE,
        rx: rng.range(36, 54),
        ry: rng.range(24, 34),
      });
    }
    return surfaces;
  }

  // Rich non-blocking environmental storytelling props baked onto static floor canvas
  function placeDecor(rng, grid, rooms, depth) {
    const decor = [];
    const biome = getTheme(depth).biome;

    for (const room of rooms) {
      const count = room.kind === 'arena' ? 26 : rng.int(5, 9);
      for (let i = 0; i < count; i++) {
        const tx = rng.int(room.x, room.x + room.w - 1);
        const ty = rng.int(room.y, room.y + room.h - 1);
        if (!grid[ty] || grid[ty][tx] !== FLOOR) continue;
        // Keep the central Sanctum aisle & Throne Dais crisp and regal
        if (room.kind === 'arena' && tx >= 27 && tx <= 37 && ty <= 26) continue;
        const nearWall = (grid[ty - 1] && grid[ty - 1][tx] === WALL) ||
          (grid[ty + 1] && grid[ty + 1][tx] === WALL) ||
          grid[ty][tx - 1] === WALL || grid[ty][tx + 1] === WALL;
        const wx = (tx + rng.range(0.22, 0.78)) * TILE;
        const wy = (ty + rng.range(0.22, 0.78)) * TILE;

        let kind;
        if (biome === 'crypt') {
          kind = nearWall
            ? rng.pick(['moss', 'moss', 'skull', 'bones', 'rubble', 'fallen_weapon'])
            : rng.pick(['moss', 'bones', 'blood_old', 'rubble', 'skull']);
        } else if (biome === 'jungle') {
          kind = nearWall
            ? rng.pick(['moss', 'vines', 'mushroom', 'vines', 'skull', 'roots'])
            : rng.pick(['moss', 'mushroom', 'roots', 'bones', 'fallen_weapon']);
        } else if (biome === 'crystal') {
          kind = nearWall
            ? rng.pick(['crystal', 'crystal', 'rubble', 'skull', 'fallen_weapon'])
            : rng.pick(['crystal', 'rune_etch', 'bones', 'rubble', 'blood_old']);
        } else if (biome === 'lava') {
          kind = nearWall
            ? rng.pick(['lava_crack', 'chains', 'anvil', 'skull', 'fallen_weapon', 'rubble'])
            : rng.pick(['lava_crack', 'lava_crack', 'bones', 'blood_old', 'rubble']);
        } else if (biome === 'reliquary') {
          kind = nearWall
            ? rng.pick(['brazier_deco', 'crystal', 'skull', 'chains', 'rune_etch'])
            : rng.pick(['rune_etch', 'bones', 'fallen_weapon', 'skull', 'blood_old']);
        } else {
          kind = nearWall
            ? rng.pick(['brazier_deco', 'fallen_weapon', 'skull', 'chains', 'rune_etch'])
            : rng.pick(['lava_crack', 'fallen_weapon', 'blood_old', 'bones', 'rune_etch']);
        }

        decor.push({
          kind,
          x: wx,
          y: wy,
          scale: rng.range(0.75, 1.3),
          rot: rng.range(0, Math.PI * 2),
          seed: rng.range(0, 100),
          glows: kind === 'crystal' || kind === 'mushroom' || kind === 'lava_crack' || kind === 'brazier_deco',
        });
      }
    }
    return decor;
  }

  function generateFloor(rng, depth, mode) {
    const grid = Array.from({ length: GRID_H }, () => new Array(GRID_W).fill(WALL));
    const rooms = [];
    const isBossArena = mode === 'bossrush' || (depth >= FINAL_FLOOR && mode !== 'endless');
    let arenaSpec = null;
    if (isBossArena) {
      arenaSpec = carveArena(grid, rooms);
    } else {
      scatterRooms(rng, grid, rooms);
      connectRooms(rng, grid, rooms);
    }
    const start = rooms[0];
    const far = farthestRoom(rooms, start);
    const treasure = isBossArena ? far : pickDistantRoom(rng, rooms, start, [start, far], 0.45);
    const shrine = isBossArena ? far : pickMidRoom(rng, rooms, start, [start, far, treasure]);
    start.kind = 'entry';
    if (!isBossArena) {
      far.kind = 'locked-stairs';
      treasure.kind = 'treasure-vault';
      shrine.kind = 'breather';
    } else {
      start.kind = 'arena';
    }

    const theme = getTheme(depth);
    // In the Obsidian Sanctum, player arrives in the southern nave looking up the crimson carpet toward THE WARDEN!
    const startTile = isBossArena ? { x: 32, y: 31 } : roomCenter(start);

    return {
      grid,
      rooms,
      depth,
      biome: theme.biome,
      arenaSpec,
      start: startTile,
      stairs: isBossArena ? null : roomCenter(far),
      stairsRoom: far,
      treasureRoom: treasure,
      shrineRoom: shrine,
      breatherRoom: shrine,
      torches: placeTorches(rng, grid, arenaSpec),
      surfaces: placeSurfaces(rng, rooms, depth, isBossArena),
      decor: placeDecor(rng, grid, rooms, depth),
      explored: Array.from({ length: GRID_H }, () => new Array(GRID_W).fill(false)),
      _staticLayer: null,
      _decalLayer: null,
      _minimapDirty: true,
    };
  }

  const tileToWorld = (t) => ({ x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE });

  function isWall(dungeon, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return true;
    return dungeon.grid[ty][tx] === WALL;
  }

  function circleHitsWall(dungeon, x, y, r) {
    const x0 = Math.floor((x - r) / TILE);
    const x1 = Math.floor((x + r) / TILE);
    const y0 = Math.floor((y - r) / TILE);
    const y1 = Math.floor((y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!isWall(dungeon, tx, ty)) continue;
        const cx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
        const cy = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
        if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
      }
    }
    return false;
  }

  // Guarantees every spawned actor/prop sits cleanly inside walkable space, never inside a wall.
  function findSafeFloorPos(dungeon, targetX, targetY, radius = 16, room = null) {
    const r = radius * 1.15;
    if (!circleHitsWall(dungeon, targetX, targetY, r)) return { x: targetX, y: targetY };
    for (let ring = 1; ring <= 8; ring++) {
      const step = ring * (TILE * 0.55);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const cx = targetX + Math.cos(a) * step;
        const cy = targetY + Math.sin(a) * step;
        if (room) {
          const tx = Math.floor(cx / TILE);
          const ty = Math.floor(cy / TILE);
          if (tx < room.x || tx >= room.x + room.w || ty < room.y || ty >= room.y + room.h) continue;
        }
        if (!circleHitsWall(dungeon, cx, cy, r)) return { x: cx, y: cy };
      }
    }
    return tileToWorld(room ? roomCenter(room) : dungeon.start);
  }

  // BFS reachability validator (used in unit tests to guarantee 100% floor navigability).
  function isFloorConnected(dungeon) {
    const start = dungeon.start;
    const visited = Array.from({ length: GRID_H }, () => new Uint8Array(GRID_W));
    const q = [[start.x, start.y]];
    visited[start.y][start.x] = 1;
    let head = 0;
    while (head < q.length) {
      const [cx, cy] = q[head++];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
        if (visited[ny][nx] || dungeon.grid[ny][nx] === WALL) continue;
        visited[ny][nx] = 1;
        q.push([nx, ny]);
      }
    }
    for (const room of dungeon.rooms) {
      const c = roomCenter(room);
      if (!visited[c.y][c.x]) return false;
    }
    return true;
  }

  function moveActor(dungeon, actor, dx, dy) {
    const r = (actor.radius || 14) * 0.78;
    const hit = { hitX: false, hitY: false };
    const d = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(d / 6));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (sx && !circleHitsWall(dungeon, actor.x + sx, actor.y, r)) actor.x += sx;
      else if (sx) {
        hit.hitX = true;
        for (const nudge of [r * 0.55, -r * 0.55, r * 1.05, -r * 1.05]) {
          if (!circleHitsWall(dungeon, actor.x + sx, actor.y + nudge, r) &&
              !circleHitsWall(dungeon, actor.x, actor.y + nudge * 0.55, r)) {
            actor.y += nudge * 0.55;
            actor.x += sx;
            hit.hitX = false;
            break;
          }
        }
      }
      if (sy && !circleHitsWall(dungeon, actor.x, actor.y + sy, r)) actor.y += sy;
      else if (sy) {
        hit.hitY = true;
        for (const nudge of [r * 0.55, -r * 0.55, r * 1.05, -r * 1.05]) {
          if (!circleHitsWall(dungeon, actor.x + nudge, actor.y + sy, r) &&
              !circleHitsWall(dungeon, actor.x + nudge * 0.55, actor.y, r)) {
            actor.x += nudge * 0.55;
            actor.y += sy;
            hit.hitY = false;
            break;
          }
        }
      }
    }
    return hit;
  }

  function separateActors(dungeon, actors) {
    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i];
        const b = actors[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = (a.radius + b.radius) * 0.92;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        const push = (min - Math.max(d, 0.01)) / 2;
        const ux = d > 0.01 ? dx / d : 1;
        const uy = d > 0.01 ? dy / d : 0;
        const aW = a.kind === 'warden' ? 0.15 : 1;
        const bW = b.kind === 'warden' ? 0.15 : 1;
        moveActor(dungeon, a, -ux * push * aW, -uy * push * aW);
        moveActor(dungeon, b, ux * push * bW, uy * push * bW);
      }
    }
  }

  function lineOfSight(dungeon, ax, ay, bx, by) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (TILE / 2));
    for (let i = 1; i < steps; i++) {
      const x = ax + (bx - ax) * (i / steps);
      const y = ay + (by - ay) * (i / steps);
      if (isWall(dungeon, Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
  }

  function randomFloorTile(rng, dungeon, room) {
    for (let i = 0; i < 60; i++) {
      const x = room ? rng.int(room.x + 1, Math.max(room.x + 1, room.x + room.w - 2)) : rng.int(2, GRID_W - 3);
      const y = room ? rng.int(room.y + 1, Math.max(room.y + 1, room.y + room.h - 2)) : rng.int(2, GRID_H - 3);
      if (dungeon.grid[y] && dungeon.grid[y][x] === FLOOR) return { x, y };
    }
    return roomCenter(room || dungeon.rooms[0]);
  }

  // BFS over walkable tiles. Returns { path: [{x,y}...] from start (exclusive)
  // to target (inclusive), distance } or null when unreachable. Used by the
  // objective marker so guidance routes through doors/corridors, not walls.
  function findPath(dungeon, sx, sy, tx, ty) {
    if (!dungeon || !dungeon.grid) return null;
    sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
    if (sx === tx && sy === ty) return { path: [], distance: 0 };
    const prev = new Int32Array(GRID_W * GRID_H).fill(-2);
    const startIdx = sy * GRID_W + sx;
    const targetIdx = ty * GRID_W + tx;
    prev[startIdx] = -1;
    const queue = [startIdx];
    let head = 0;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === targetIdx) break;
      const cx = cur % GRID_W, cy = (cur / GRID_W) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
        const ni = ny * GRID_W + nx;
        if (prev[ni] !== -2) continue;
        // Target tile is always enterable (boss/stairs may sit on a prop tile);
        // every other step must be floor.
        if (ni !== targetIdx && dungeon.grid[ny][nx] !== FLOOR) continue;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    if (prev[targetIdx] === -2) return null;
    const path = [];
    let cur = targetIdx;
    while (cur !== -1 && cur !== startIdx) {
      path.push({ x: cur % GRID_W, y: (cur / GRID_W) | 0 });
      cur = prev[cur];
    }
    path.reverse();
    return { path, distance: path.length };
  }


  // Pick the tile the objective arrow should aim at: the next doorway /
  // corridor choke point along the path if one is near, else the first
  // direction-change (turn) tile, else a 7-tile lookahead. Aiming at a
  // 3-tile lookahead read as "through the wall" in open rooms; aiming at
  // the doorway the player must actually pass through reads as routing.
  function isDoorwayTile(dungeon, x, y) {
    const g = dungeon && dungeon.grid;
    if (!g || !g[y] || g[y][x] !== FLOOR) return false;
    const n = g[y - 1] && g[y - 1][x] === FLOOR, s = g[y + 1] && g[y + 1][x] === FLOOR;
    const w = g[y][x - 1] === FLOOR, e = g[y][x + 1] === FLOOR;
    // Choke point: floor on one axis, walls on the other.
    return (n && s && !w && !e) || (w && e && !n && !s);
  }

  function objectiveWaypoint(dungeon, found, sx, sy) {
    if (!found || !found.path || !found.path.length) return null;
    const path = found.path;
    // Prefer the first doorway tile within the next 16 path tiles.
    const scan = Math.min(path.length, 16);
    for (let i = 0; i < scan; i++) {
      if (isDoorwayTile(dungeon, path[i].x, path[i].y)) {
        return { x: path[i].x, y: path[i].y, index: i, kind: 'doorway' };
      }
    }
    // Else the first turn tile (direction change) within 12 tiles.
    let px = sx, py = sy, pdx = null, pdy = null;
    const turnScan = Math.min(path.length, 12);
    for (let i = 0; i < turnScan; i++) {
      const dx = path[i].x - px, dy = path[i].y - py;
      if (pdx !== null && (dx !== pdx || dy !== pdy)) {
        return { x: path[i - 1].x, y: path[i - 1].y, index: i - 1, kind: 'turn' };
      }
      pdx = dx; pdy = dy; px = path[i].x; py = path[i].y;
    }
    const i = Math.min(6, path.length - 1);
    return { x: path[i].x, y: path[i].y, index: i, kind: i === path.length - 1 ? 'target' : 'lookahead' };
  }

  // Marker display state: never blank at close range.
  function markerState(distance) {
    if (distance == null || !isFinite(distance)) return 'none';
    return distance <= 3 ? 'here' : 'route';
  }

  const dungeonMod = {
    WALL, FLOOR, generateFloor, roomCenter, roomManhattan, tileToWorld,
    isWall, circleHitsWall, findSafeFloorPos, isFloorConnected,
    moveActor, separateActors, lineOfSight, randomFloorTile, findPath,
    isDoorwayTile, objectiveWaypoint, markerState,
  };
  ED.dungeon = dungeonMod;
  if (typeof module !== 'undefined' && module.exports) module.exports = dungeonMod;
})(typeof globalThis !== 'undefined' ? globalThis : window);

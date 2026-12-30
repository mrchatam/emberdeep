// Objective-marker pathfinding test: BFS must route through doors/corridors,
// never through walls, and path distance must be >= straight-line distance.
// Run: node tools/test-objective-path.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../game/src/core/config.js');
const random = require('../game/src/core/random.js');
const dungeonMod = require('../game/src/world/dungeon.js');
const { generateFloor, findPath, objectiveWaypoint, markerState, isDoorwayTile, FLOOR, WALL } = dungeonMod;

let failures = 0;
const fail = (msg) => { console.error('FAIL:', msg); failures++; };

// Synthetic maze: vertical wall with one gap; straight line is blocked.
{
  const W = 64, H = 44;
  const grid = Array.from({ length: H }, () => new Array(W).fill(FLOOR));
  for (let y = 0; y < H; y++) if (y !== 40) grid[y][32] = WALL;
  const fake = { grid };
  const found = findPath(fake, 10, 10, 54, 10);
  if (!found) fail('maze: no path found through gap');
  else {
    if (!found.path.some((t) => t.x === 32 && t.y === 40)) fail('maze: path does not go through the only gap');
    if (found.path.some((t) => grid[t.y][t.x] === WALL)) fail('maze: path crosses a wall');
    const straight = Math.hypot(54 - 10, 0);
    if (!(found.distance > straight)) fail(`maze: path distance ${found.distance} should exceed straight ${straight}`);
    console.log(`maze: path ${found.distance}t vs straight ${straight}t, routes via gap (32,40)`);
  }
  // Doorway-node selection: arrow must aim at the gap tile itself,
  // not at a lookahead tile pointing through the wall.
  // Nearer start so the gap is the next doorway node on the route.
  const near = findPath(fake, 24, 32, 40, 32);
  const wp = objectiveWaypoint(fake, near, 24, 32);
  if (!wp || wp.kind !== 'doorway' || wp.x !== 32 || wp.y !== 40) {
    fail(`maze: waypoint should be doorway gap (32,40), got ${JSON.stringify(wp)}`);
  } else console.log('maze: waypoint is doorway gap (32,40)');
  if (!isDoorwayTile(fake, 32, 40)) fail('maze: gap tile not detected as doorway');
  // Close-range marker state never blanks.
  if (markerState(0) !== 'here' || markerState(3) !== 'here') fail('markerState: <=3t must be here');
  if (markerState(4) !== 'route' || markerState(40) !== 'route') fail('markerState: >3t must be route');
  if (markerState(null) !== 'none') fail('markerState: null must be none');
  console.log('markerState: here<=3t, route>3t, none=null');
  // Sealed target -> null, not a crash or a wall-crossing path.
  for (let y = 0; y < H; y++) grid[y][32] = WALL;
  if (findPath(fake, 10, 10, 54, 10) !== null) fail('sealed maze: expected null');
  else console.log('sealed maze: correctly returns null');
}

// Real generated floors: spawn -> stairs across seeds/depths.
let checked = 0, detours = 0, maxRatio = 0;
for (let seed = 1; seed <= 60; seed++) {
  for (const depth of [1, 4, 8, 12, 18]) {
    const streams = random.rngStreams(seed * 977 + depth * 131);
    const dungeon = generateFloor(streams.floor, depth, 'explore');
    const s = dungeon.start, t = dungeon.stairs;
    const found = findPath(dungeon, s.x, s.y, t.x, t.y);
    if (!found || !found.distance) { fail(`seed ${seed} depth ${depth}: no path spawn->stairs`); continue; }
    let prev = s;
    for (const tile of found.path) {
      if (Math.abs(tile.x - prev.x) + Math.abs(tile.y - prev.y) !== 1) {
        fail(`seed ${seed} depth ${depth}: non-adjacent step`); break;
      }
      const isTarget = tile.x === t.x && tile.y === t.y;
      if (!isTarget && dungeon.grid[tile.y][tile.x] !== FLOOR) {
        fail(`seed ${seed} depth ${depth}: path crosses wall at ${tile.x},${tile.y}`); break;
      }
      prev = tile;
    }
    const straight = Math.hypot(t.x - s.x, t.y - s.y);
    if (found.distance < straight) fail(`seed ${seed} depth ${depth}: path shorter than straight line`);
    if (found.distance > straight * 1.15) detours++;
    maxRatio = Math.max(maxRatio, found.distance / Math.max(1, straight));
    checked++;
  }
}
{
  const streams = random.rngStreams(4242);
  const dungeon = generateFloor(streams.floor, 1, 'explore');
  const found = findPath(dungeon, dungeon.start.x, dungeon.start.y, dungeon.stairs.x, dungeon.stairs.y);
  const wp = objectiveWaypoint(dungeon, found, dungeon.start.x, dungeon.start.y);
  if (!wp || dungeon.grid[wp.y][wp.x] !== FLOOR) fail('generated: waypoint not on floor');
  else console.log(`generated: waypoint kind=${wp.kind} at ${wp.x},${wp.y} (path ${found.distance}t)`);
}
console.log(`generated floors: ${checked} spawn->stairs paths valid; ${detours} needed >15% detour vs straight line; max path/straight ratio ${maxRatio.toFixed(2)}`);

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('PASS: objective pathfinding');

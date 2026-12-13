// Maze generation and pathfinding for Lantern Hedge.
//
// A maze is a tile grid: odd coordinates are rooms, even coordinates are
// hedge walls or carved passages. Generation is an iterative recursive
// backtracker over the room graph, then a few extra walls are knocked
// through ("braiding") so the labyrinth has loops and a wrong turn is a
// detour rather than a dead end every time. Everything is seeded, so a
// level is the same garden on every visit.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const TILE = { WALL: 0, FLOOR: 1, GATE: 2 };

export function generateMaze(cols, rows, seed, braid = 0.14) {
  const rng = makeRng(seed);
  const w = cols * 2 + 1;
  const h = rows * 2 + 1;
  const tiles = new Uint8Array(w * h); // all WALL
  const at = (x, y) => y * w + x;
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  tiles[at(1, 1)] = TILE.FLOOR;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!seen[ny * cols + nx]) options.push([nx, ny, dx, dy]);
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(rng() * options.length)];
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = TILE.FLOOR; // passage
    tiles[at(nx * 2 + 1, ny * 2 + 1)] = TILE.FLOOR;           // room
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: open some interior walls that join two floors, making loops.
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (tiles[at(x, y)] !== TILE.WALL) continue;
      const horiz = tiles[at(x - 1, y)] === TILE.FLOOR && tiles[at(x + 1, y)] === TILE.FLOOR;
      const vert = tiles[at(x, y - 1)] === TILE.FLOOR && tiles[at(x, y + 1)] === TILE.FLOOR;
      if ((horiz || vert) && rng() < braid) tiles[at(x, y)] = TILE.FLOOR;
    }
  }
  return { tiles, w, h, cols, rows, rng };
}

export function isOpen(maze, x, y, gateOpen) {
  if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) return false;
  const t = maze.tiles[y * maze.w + x];
  return t === TILE.FLOOR || (t === TILE.GATE && gateOpen);
}

// Breadth-first shortest path over open tiles. Returns a list of [x, y]
// from (sx, sy) to (tx, ty) inclusive, or null when unreachable.
export function findPath(maze, sx, sy, tx, ty, gateOpen) {
  const { w, h } = maze;
  const prev = new Int32Array(w * h).fill(-2);
  const queue = [sy * w + sx];
  prev[sy * w + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % w, cy = (cur / w) | 0;
    if (cx === tx && cy === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!isOpen(maze, nx, ny, gateOpen)) continue;
      const ni = ny * w + nx;
      if (prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * w + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push([cur % w, (cur / w) | 0]);
  }
  return path.reverse();
}

// Distance field from a tile, for placing the key, fireflies and traps
// at interesting depths instead of clustering them by the entrance.
export function distanceField(maze, sx, sy, gatePassable = true) {
  const { w, h } = maze;
  const dist = new Int32Array(w * h).fill(-1);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % w, cy = (cur / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const t = maze.tiles[ny * w + nx];
      if (t === TILE.WALL || (t === TILE.GATE && !gatePassable)) continue;
      const ni = ny * w + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function floorTiles(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (maze.tiles[y * maze.w + x] === TILE.FLOOR) out.push([x, y]);
    }
  }
  return out;
}

// Lantern Hedge — game state, input and the frame loop.
//
// You are the keeper of three dusk hedge labyrinths. Each garden hides a
// brass key somewhere off the true path; the key opens the iron gate
// that guards the gold EXIT arch. Fireflies, oil flasks and thorn beds
// are scattered through the hedges, the garden map fills in only where
// you have walked, and every run is timed and every step counted
// against par. Walk with WASD/arrows or click a path to stroll there.

import { TILE, generateMaze, findPath, distanceField, floorTiles } from "./maze.js";
import { GardenAudio } from "./audio.js";
import { drawGame, boardGeometry, BOARD } from "./render.js";

const LEVELS = [
  { name: "The Rose Hedge", cols: 15, rows: 11, seed: 20261212, fireflies: 6, thorns: 5, oil: 3 },
  { name: "The Yew Maze", cols: 18, rows: 13, seed: 48151623, fireflies: 8, thorns: 8, oil: 3 },
  { name: "The Moonlit Labyrinth", cols: 21, rows: 15, seed: 99887766, fireflies: 10, thorns: 11, oil: 4 },
];

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new GardenAudio();
const keys = new Set();
let mouse = { x: 0, y: 0 };

function buildLevel(index) {
  const spec = LEVELS[index];
  const maze = generateMaze(spec.cols, spec.rows, spec.seed, 0.13 + index * 0.02);
  const rng = maze.rng;
  const start = { x: 1, y: 1 };
  const dist = distanceField(maze, start.x, start.y);
  // Exit: the deepest room from the entrance.
  let exit = { x: maze.w - 2, y: maze.h - 2 };
  let best = -1;
  for (const [x, y] of floorTiles(maze)) {
    const d = dist[y * maze.w + x];
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y, true);
  // Iron gate across the true path, three quarters of the way out.
  const gateTile = solution[Math.floor(solution.length * 0.74)];
  const gate = { x: gateTile[0], y: gateTile[1] };
  maze.tiles[gate.y * maze.w + gate.x] = TILE.GATE;
  const onSolution = new Set(solution.map(([x, y]) => y * maze.w + x));
  // Key: a deep detour reachable without passing the gate.
  const distNoGate = distanceField(maze, start.x, start.y, false);
  const keyCandidates = floorTiles(maze)
    .filter(([x, y]) => distNoGate[y * maze.w + x] > 8 && !onSolution.has(y * maze.w + x))
    .sort((a, b) => distNoGate[b[1] * maze.w + b[0]] - distNoGate[a[1] * maze.w + a[0]]);
  const keyPick = keyCandidates[Math.floor(rng() * Math.min(6, keyCandidates.length))] || [3, 1];
  const key = { x: keyPick[0], y: keyPick[1] };
  // Scatter fireflies, oil and thorns on open ground away from the start.
  const used = new Set([
    start.y * maze.w + start.x, exit.y * maze.w + exit.x,
    gate.y * maze.w + gate.x, key.y * maze.w + key.x,
  ]);
  const spots = floorTiles(maze)
    .filter(([x, y]) => dist[y * maze.w + x] > 5 && !used.has(y * maze.w + x))
    .sort(() => rng() - 0.5);
  const items = [];
  const place = (kind, count) => {
    for (let i = 0; i < count && spots.length; i++) {
      const [x, y] = spots.pop();
      items.push({ kind, x, y, taken: false, phase: rng() * Math.PI * 2, cool: 0 });
    }
  };
  place("firefly", spec.fireflies);
  place("oil", spec.oil);
  place("thorn", spec.thorns);
  return {
    spec, maze, start, exit, gate, key, items,
    name: spec.name,
    fireflyTotal: spec.fireflies,
    parSteps: solution.length + Math.floor(solution.length * 0.55),
    parTime: Math.round(solution.length * 0.42 + 25),
    explored: new Uint8Array(maze.w * maze.h),
    keyTaken: false,
  };
}

const game = {
  mode: "title",
  levelIndex: 0,
  levelCount: LEVELS.length,
  level: null,
  player: { x: 1.5, y: 1.5, faceX: 1, moving: false, walkPhase: 0, path: [], tileX: 1, tileY: 1 },
  time: 0, levelTime: 0,
  steps: 0, levelSteps: 0,
  score: 0, lastBonus: 0,
  firefliesGot: 0, firefliesTotalRun: 0,
  hasKey: false, gateOpen: false,
  oil: 100, slowTimer: 0, stepSoundAt: 0,
  exploredCount: 0,
  toasts: [],
  buttons: [],
  showHelp: false,
  geo: null,

  objectiveTile() {
    if (!this.hasKey && !this.level.keyTaken) return this.level.key;
    if (!this.gateOpen) return this.level.gate;
    return this.level.exit;
  },
  objectiveText() {
    if (!this.hasKey && !this.level.keyTaken) return "Find the brass key";
    if (!this.gateOpen) return "Unlock the iron gate";
    return "Reach the gold EXIT arch";
  },
  grade() {
    if (this.score >= 5200) return "S — Head Keeper";
    if (this.score >= 4200) return "A — Lantern Master";
    if (this.score >= 3200) return "B — Hedge Walker";
    return "C — Dusk Wanderer";
  },
  toast(text) {
    this.toasts.push({ text, ttl: 2.6 });
    if (this.toasts.length > 2) this.toasts.shift();
  },
};

function revealAround(x, y, radius = 3.4) {
  const { maze, explored } = game.level;
  const r = Math.ceil(radius);
  for (let gy = Math.floor(y) - r; gy <= Math.floor(y) + r; gy++) {
    for (let gx = Math.floor(x) - r; gx <= Math.floor(x) + r; gx++) {
      if (gx < 0 || gy < 0 || gx >= maze.w || gy >= maze.h) continue;
      const dx = gx + 0.5 - x, dy = gy + 0.5 - y;
      if (dx * dx + dy * dy > radius * radius) continue;
      const i = gy * maze.w + gx;
      if (!explored[i]) { explored[i] = 1; game.exploredCount++; }
    }
  }
}

function loadLevel(index, keepRun) {
  game.levelIndex = index;
  game.level = buildLevel(index);
  game.hasKey = false;
  game.gateOpen = false;
  game.firefliesGot = 0;
  game.levelTime = 0;
  game.levelSteps = 0;
  game.oil = 100;
  game.slowTimer = 0;
  game.exploredCount = 0;
  game.toasts = [];
  const p = game.player;
  p.x = game.level.start.x + 0.5;
  p.y = game.level.start.y + 0.5;
  p.tileX = game.level.start.x;
  p.tileY = game.level.start.y;
  p.path = [];
  p.faceX = 1;
  if (!keepRun) {
    game.time = 0; game.steps = 0; game.score = 0; game.firefliesTotalRun = 0;
  }
  revealAround(p.x, p.y, 3.8);
}

function startRun() {
  audio.ensure();
  audio.startPad();
  loadLevel(0, false);
  game.mode = "play";
  game.toast("Find the brass key");
}

function solidAt(tx, ty) {
  const { maze } = game.level;
  if (tx < 0 || ty < 0 || tx >= maze.w || ty >= maze.h) return true;
  const t = maze.tiles[ty * maze.w + tx];
  if (t === TILE.WALL) return true;
  if (t === TILE.GATE && !game.gateOpen) return true;
  return false;
}

function collides(x, y) {
  const r = 0.3;
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
    if (solidAt(Math.floor(cx), Math.floor(cy))) return true;
  }
  return false;
}

function tryGate() {
  const p = game.player;
  const nearGate = Math.abs(Math.floor(p.x) - game.level.gate.x) + Math.abs(Math.floor(p.y) - game.level.gate.y) <= 1;
  if (!nearGate || game.gateOpen) return;
  if (game.hasKey) {
    game.gateOpen = true;
    game.hasKey = false;
    game.score += 200;
    audio.gate();
    game.toast("The iron gate swings open  +200");
  }
}

function onEnterTile(tx, ty) {
  game.steps++;
  game.levelSteps++;
  const level = game.level;
  if (!level.keyTaken && tx === level.key.x && ty === level.key.y) {
    level.keyTaken = true;
    game.hasKey = true;
    game.score += 250;
    audio.key();
    game.toast("Brass key found!  +250 — to the iron gate");
  }
  for (const item of level.items) {
    if (item.taken || item.x !== tx || item.y !== ty) continue;
    if (item.kind === "firefly") {
      item.taken = true;
      game.firefliesGot++;
      game.firefliesTotalRun++;
      game.score += 150;
      audio.firefly();
      game.toast(`Firefly gathered  +150  (${game.firefliesGot}/${level.fireflyTotal})`);
    } else if (item.kind === "oil") {
      item.taken = true;
      game.oil = Math.min(100, game.oil + 45);
      audio.oil();
      game.toast("Lantern oil refilled");
    } else if (item.kind === "thorn" && item.cool <= 0) {
      item.cool = 5;
      game.slowTimer = 1.6;
      game.time += 3;
      game.levelTime += 3;
      audio.thorn();
      game.toast("Thorns! Slowed, +3 seconds");
    }
  }
  tryGate();
  if (tx === level.exit.x && ty === level.exit.y && game.gateOpen) finishLevel();
}

function finishLevel() {
  const level = game.level;
  const timeBonus = Math.max(0, Math.round((level.parTime - game.levelTime) * 8));
  const stepBonus = Math.max(0, (level.parSteps - game.levelSteps) * 2);
  game.lastBonus = 1000 + timeBonus + stepBonus;
  game.score += game.lastBonus;
  game.player.path = [];
  if (game.levelIndex + 1 >= LEVELS.length) {
    game.mode = "win";
    audio.victory();
  } else {
    game.mode = "clear";
    audio.levelClear();
  }
}

function update(dt) {
  for (const toast of game.toasts) toast.ttl -= dt;
  game.toasts = game.toasts.filter((t) => t.ttl > 0);
  if (game.mode !== "play") return;
  game.time += dt;
  game.levelTime += dt;
  game.oil = Math.max(12, game.oil - dt * 0.5);
  if (game.slowTimer > 0) game.slowTimer -= dt;
  for (const item of game.level.items) if (item.cool > 0) item.cool -= dt;

  const p = game.player;
  let vx = 0, vy = 0;
  if (keys.has("left")) vx -= 1;
  if (keys.has("right")) vx += 1;
  if (keys.has("up")) vy -= 1;
  if (keys.has("down")) vy += 1;
  if (vx || vy) {
    p.path = [];
    const len = Math.hypot(vx, vy);
    vx /= len; vy /= len;
  } else if (p.path.length) {
    const [tx, ty] = p.path[0];
    const dx = tx + 0.5 - p.x, dy = ty + 0.5 - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.06) p.path.shift();
    else { vx = dx / d; vy = dy / d; }
  }
  const speed = (game.slowTimer > 0 ? 2.4 : 5.4) * (0.82 + 0.18 * game.oil / 100);
  p.moving = Boolean(vx || vy);
  if (p.moving) {
    if (vx) p.faceX = vx > 0 ? 1 : -1;
    p.walkPhase += dt * 11;
    const nx = p.x + vx * speed * dt;
    if (!collides(nx, p.y)) p.x = nx;
    const ny = p.y + vy * speed * dt;
    if (!collides(p.x, ny)) p.y = ny;
    if (game.levelTime - game.stepSoundAt > 0.34) {
      game.stepSoundAt = game.levelTime;
      audio.step();
    }
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    if (tx !== p.tileX || ty !== p.tileY) {
      p.tileX = tx; p.tileY = ty;
      onEnterTile(tx, ty);
    }
    tryGate();
    revealAround(p.x, p.y);
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

function clickWalk(point) {
  const geo = game.geo || boardGeometry(game.level.maze);
  let tx = Math.floor((point.x - geo.ox) / geo.tile);
  let ty = Math.floor((point.y - geo.oy) / geo.tile);
  const { maze } = game.level;
  const p = game.player;
  const sx = Math.floor(p.x), sy = Math.floor(p.y);
  // Clicking the locked gate or the exit beyond it: walk to the gate.
  const clickedGate = tx === game.level.gate.x && ty === game.level.gate.y;
  const clickedExit = tx === game.level.exit.x && ty === game.level.exit.y;
  if (!game.gateOpen && (clickedGate || clickedExit)) {
    if (!game.hasKey) {
      audio.locked();
      game.toast("Locked — the brass key opens the iron gate");
      const toKey = findPath(maze, sx, sy, game.level.key.x, game.level.key.y, false);
      if (toKey && toKey.length > 1) p.path = toKey.slice(1);
      return;
    }
    tx = game.level.gate.x;
    ty = game.level.gate.y;
  }
  let path = solidAt(tx, ty) ? null : findPath(maze, sx, sy, tx, ty, game.gateOpen);
  if (!path) {
    // Clicked a hedge (or ground beyond the gate): stroll to the
    // nearest open tile that is actually reachable from here.
    outer: for (let r = 1; r <= 3; r++) {
      for (let y = ty - r; y <= ty + r; y++) {
        for (let x = tx - r; x <= tx + r; x++) {
          if (solidAt(x, y)) continue;
          const candidate = findPath(maze, sx, sy, x, y, game.gateOpen);
          if (candidate && candidate.length > 1) { path = candidate; break outer; }
        }
      }
    }
  }
  if (path && path.length > 1) {
    p.path = path.slice(1);
    audio.ensure();
  }
}

canvas.addEventListener("pointermove", (event) => { mouse = canvasPoint(event); });
canvas.addEventListener("pointerdown", (event) => {
  const point = canvasPoint(event);
  audio.ensure();
  for (const b of game.buttons) {
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (game.mode === "play" && !game.showHelp) clickWalk(point);
});

function pressButton(id) {
  if (id === "start" || id === "again") startRun();
  else if (id === "next") {
    loadLevel(game.levelIndex + 1, true);
    game.mode = "play";
    game.toast(`${game.level.name} — find the brass key`);
  } else if (id === "resume") game.mode = "play";
  else if (id === "help-close") game.showHelp = false;
}

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
};
window.addEventListener("keydown", (event) => {
  if (KEYMAP[event.code]) {
    keys.add(KEYMAP[event.code]);
    if (game.mode === "play") event.preventDefault();
    return;
  }
  if (event.code === "Enter" || event.code === "Space") {
    if (game.mode === "title" || game.mode === "win") startRun();
    else if (game.mode === "clear") pressButton("next");
    else if (game.mode === "pause") game.mode = "play";
  } else if (event.code === "KeyP" || event.code === "Escape") {
    if (game.mode === "play") game.mode = "pause";
    else if (game.mode === "pause") game.mode = "play";
  } else if (event.code === "KeyR" && (game.mode === "play" || game.mode === "pause")) {
    const index = game.levelIndex;
    const scoreBefore = game.score;
    loadLevel(index, true);
    game.score = Math.max(0, scoreBefore - 300);
    game.mode = "play";
    game.toast("Garden restarted (−300)");
  } else if (event.code === "KeyM") {
    const muted = audio.toggleMute();
    game.toast(muted ? "Garden muted" : "Garden sounds on");
  } else if (event.code === "KeyH") {
    game.showHelp = !game.showHelp;
  }
});
window.addEventListener("keyup", (event) => {
  if (KEYMAP[event.code]) keys.delete(KEYMAP[event.code]);
});

// Demo scenes for screenshots: real game states, posed mid-run so the
// maze, the marked exit, the filling map and the timed/counted HUD all
// show at once. #scene=play | title | win
function poseScene(name) {
  if (name === "title") {
    loadLevel(0, false);
    game.mode = "title";
    return;
  }
  if (name === "win") {
    loadLevel(2, false);
    game.time = 412; game.steps = 486; game.score = 5640;
    game.firefliesTotalRun = 21; game.firefliesGot = 8;
    game.gateOpen = true; game.level.keyTaken = true;
    const sol = findPath(game.level.maze, 1, 1, game.level.exit.x, game.level.exit.y, true);
    for (const [x, y] of sol) revealAround(x + 0.5, y + 0.5, 3.6);
    game.player.x = game.level.exit.x + 0.5;
    game.player.y = game.level.exit.y + 0.5;
    game.mode = "win";
    return;
  }
  if (name === "start") {
    loadLevel(0, false);
    const level = game.level;
    const toKey = findPath(level.maze, 1, 1, level.key.x, level.key.y, false) || [];
    const stopAt = Math.floor(toKey.length * 0.38);
    for (let i = 0; i <= stopAt; i++) revealAround(toKey[i][0] + 0.5, toKey[i][1] + 0.5, 3.5);
    game.player.x = toKey[stopAt][0] + 0.5;
    game.player.y = toKey[stopAt][1] + 0.5;
    game.player.path = toKey.slice(stopAt + 1, stopAt + 12);
    game.time = 24.6; game.levelTime = 24.6;
    game.steps = stopAt; game.levelSteps = stopAt;
    game.score = 300; game.firefliesGot = 2; game.firefliesTotalRun = 2;
    game.oil = 88;
    game.mode = "play";
    game.toast("Find the brass key");
    return;
  }
  // play: mid-run in the second garden, key in hand, map half filled.
  loadLevel(1, false);
  const level = game.level;
  const toKey = findPath(level.maze, 1, 1, level.key.x, level.key.y, false);
  const toGate = findPath(level.maze, level.key.x, level.key.y, level.gate.x, level.gate.y, false);
  const walked = [...(toKey || []), ...(toGate || []).slice(1)];
  const stopAt = Math.floor(walked.length * 0.82);
  for (let i = 0; i <= stopAt; i++) revealAround(walked[i][0] + 0.5, walked[i][1] + 0.5, 3.5);
  const [px, py] = walked[stopAt];
  game.player.x = px + 0.5;
  game.player.y = py + 0.5;
  game.player.tileX = px; game.player.tileY = py;
  game.player.faceX = 1;
  game.player.path = walked.slice(stopAt + 1, stopAt + 14);
  level.keyTaken = true;
  game.hasKey = true;
  let got = 0;
  for (const item of level.items) {
    if (item.kind === "firefly" && got < 5) { item.taken = true; got++; }
  }
  game.firefliesGot = got;
  game.firefliesTotalRun = got + 4;
  game.time = 96.4; game.levelTime = 96.4;
  game.steps = stopAt + 64; game.levelSteps = stopAt;
  game.score = 1875;
  game.oil = 68;
  game.mode = "play";
  game.toast("Brass key in hand — to the iron gate");
}

const scene = new URLSearchParams(location.hash.slice(1)).get("scene");
if (scene) poseScene(scene);
else {
  loadLevel(0, false);
  game.mode = "title";
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.lanternHedge = { game, startRun, loadLevel, LEVELS };
void mouse; void BOARD;

// Canvas rendering for Lantern Hedge: a dusk hedge labyrinth lit by the
// keeper's lantern. The whole maze is on screen — gravel paths, deep
// green hedges, a gold exit arch — while the garden map on the right
// only fills in where the keeper has actually walked. Unexplored ground
// sits under a blue dusk dim so progress reads at a glance.

import { TILE } from "./maze.js";

export const VIEW = { w: 1280, h: 800 };
export const BOARD = { x: 24, y: 84, w: 892, h: 692 };
export const PANEL = { x: 940, y: 84, w: 316, h: 692 };

const INK = "#f3e9cf";
const GOLD = "#f0cd82";
const DIM = "#b9c0d8";

export function boardGeometry(maze) {
  const tile = Math.min(BOARD.w / maze.w, BOARD.h / maze.h);
  return {
    tile,
    ox: BOARD.x + (BOARD.w - tile * maze.w) / 2,
    oy: BOARD.y + (BOARD.h - tile * maze.h) / 2,
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Deterministic per-tile speckle so hedges and gravel do not shimmer.
function hash2(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = "rgba(23,27,44,0.92)") {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(240,205,130,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, "#232544");
  grad.addColorStop(0.55, "#171b2c");
  grad.addColorStop(1, "#101a1c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Early stars and drifting garden motes.
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 7) * VIEW.w;
    const y = hash2(i, 13) * 300;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i));
    ctx.fillStyle = `rgba(243,233,207,${0.5 * tw})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const moon = ctx.createRadialGradient(1196, 44, 4, 1196, 44, 46);
  moon.addColorStop(0, "rgba(246,238,210,0.95)");
  moon.addColorStop(0.35, "rgba(246,238,210,0.28)");
  moon.addColorStop(1, "rgba(246,238,210,0)");
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1196, 44, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f6eed2";
  ctx.beginPath(); ctx.arc(1196, 44, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#232544";
  ctx.beginPath(); ctx.arc(1204, 39, 13, 0, Math.PI * 2); ctx.fill();
}

function drawHedgeTile(ctx, px, py, t, gx, gy) {
  ctx.fillStyle = "#1d3a26";
  ctx.fillRect(px, py, t + 1, t + 1);
  const blobs = 4;
  for (let i = 0; i < blobs; i++) {
    const bx = px + t * (0.22 + 0.56 * hash2(gx, gy, i));
    const by = py + t * (0.22 + 0.56 * hash2(gy, gx, i + 9));
    const br = t * (0.24 + 0.16 * hash2(gx, gy, i + 20));
    ctx.fillStyle = i % 2 ? "#275233" : "#2f613c";
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(126,196,132,0.5)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(px + t * hash2(gx, gy, 40 + i), py + t * hash2(gy, gx, 50 + i), Math.max(1.2, t * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  if (hash2(gx, gy, 77) > 0.9) { // a rose in the hedge
    ctx.fillStyle = "#e88ca0";
    ctx.beginPath();
    ctx.arc(px + t * 0.5, py + t * 0.42, Math.max(2, t * 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f6d7de";
    ctx.beginPath();
    ctx.arc(px + t * 0.5, py + t * 0.42, Math.max(1, t * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloorTile(ctx, px, py, t, gx, gy) {
  const warm = (gx + gy) % 2 === 0;
  ctx.fillStyle = warm ? "#c9b183" : "#bfa678";
  ctx.fillRect(px, py, t + 1, t + 1);
  ctx.fillStyle = "rgba(120,92,52,0.35)";
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(px + t * hash2(gx, gy, 60 + i), py + t * hash2(gy, gx, 70 + i), 2.2, 2.2);
  }
  ctx.strokeStyle = "rgba(110,84,46,0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t, t);
}

function drawExit(ctx, cx, cy, t, now, unlocked) {
  const pulse = 0.75 + 0.25 * Math.sin(now / 320);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 2.1);
  glow.addColorStop(0, `rgba(255,214,110,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(255,214,110,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, t * 2.1, 0, Math.PI * 2); ctx.fill();
  // Stone arch with a gold door of light.
  ctx.fillStyle = "#5b5f73";
  roundRect(ctx, cx - t * 0.62, cy - t * 0.66, t * 1.24, t * 1.32, t * 0.55);
  ctx.fill();
  const door = ctx.createLinearGradient(cx, cy - t * 0.45, cx, cy + t * 0.5);
  door.addColorStop(0, unlocked ? "#ffe9a8" : "#c9a45c");
  door.addColorStop(1, unlocked ? "#f5b94e" : "#8a6c34");
  ctx.fillStyle = door;
  roundRect(ctx, cx - t * 0.46, cy - t * 0.52, t * 0.92, t * 1.18, t * 0.42);
  ctx.fill();
  ctx.fillStyle = "#3c2f16";
  ctx.font = `bold ${Math.max(11, t * 0.42)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", cx, cy + t * 0.02);
  // Beacon sparkles rising from the arch.
  ctx.fillStyle = "rgba(255,233,168,0.9)";
  for (let i = 0; i < 5; i++) {
    const ph = (now / 1400 + i / 5) % 1;
    ctx.beginPath();
    ctx.arc(cx + Math.sin(i * 2.4) * t * 0.3, cy - t * 0.5 - ph * t * 0.9, 2.4 * (1 - ph) + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, cx, cy, t, open) {
  if (open) return;
  ctx.fillStyle = "#33384d";
  ctx.fillRect(cx - t / 2, cy - t / 2, t, t);
  ctx.strokeStyle = "#9aa3bd";
  ctx.lineWidth = Math.max(2, t * 0.09);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * t * 0.28, cy - t * 0.48);
    ctx.lineTo(cx + i * t * 0.28, cy + t * 0.48);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.48, cy - t * 0.18);
  ctx.lineTo(cx + t * 0.48, cy - t * 0.18);
  ctx.moveTo(cx - t * 0.48, cy + t * 0.2);
  ctx.lineTo(cx + t * 0.48, cy + t * 0.2);
  ctx.stroke();
  // Padlock.
  ctx.fillStyle = GOLD;
  roundRect(ctx, cx - t * 0.16, cy - t * 0.02, t * 0.32, t * 0.28, 3);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.04, t * 0.11, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = "#3c2f16";
  ctx.beginPath(); ctx.arc(cx, cy + t * 0.11, Math.max(1.6, t * 0.045), 0, Math.PI * 2); ctx.fill();
}

function drawKey(ctx, cx, cy, t, now) {
  const bob = Math.sin(now / 380) * t * 0.06;
  const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, t * 0.9);
  glow.addColorStop(0, "rgba(255,220,130,0.65)");
  glow.addColorStop(1, "rgba(255,220,130,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = "#f7cf6b";
  ctx.lineWidth = Math.max(2.4, t * 0.11);
  ctx.beginPath(); ctx.arc(-t * 0.18, 0, t * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-t * 0.02, 0); ctx.lineTo(t * 0.34, 0);
  ctx.moveTo(t * 0.24, 0); ctx.lineTo(t * 0.24, t * 0.16);
  ctx.moveTo(t * 0.34, 0); ctx.lineTo(t * 0.34, t * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawItem(ctx, item, cx, cy, t, now) {
  if (item.kind === "firefly") {
    const bob = Math.sin(now / 300 + item.phase) * t * 0.1;
    const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, t * 0.75);
    glow.addColorStop(0, "rgba(190,255,170,0.8)");
    glow.addColorStop(1, "rgba(190,255,170,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.75, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#eaffd0";
    ctx.beginPath(); ctx.arc(cx, cy + bob, Math.max(2.4, t * 0.11), 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "oil") {
    ctx.fillStyle = "#7a4a21";
    roundRect(ctx, cx - t * 0.16, cy - t * 0.1, t * 0.32, t * 0.4, 4);
    ctx.fill();
    ctx.fillStyle = "#a86a2e";
    ctx.fillRect(cx - t * 0.07, cy - t * 0.24, t * 0.14, t * 0.16);
    ctx.fillStyle = "#ffd76e";
    ctx.beginPath(); ctx.arc(cx, cy + t * 0.1, t * 0.08, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "thorn") {
    ctx.fillStyle = "rgba(84,32,44,0.55)";
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2c1420";
    ctx.lineWidth = Math.max(1.8, t * 0.07);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + item.phase;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * t * 0.4, cy + Math.sin(a) * t * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = "#c94f6d";
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, t * 0.08), 0, Math.PI * 2); ctx.fill();
  }
}

function drawKeeper(ctx, px, py, t, g, now) {
  const p = g.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * t * 0.07 : Math.sin(now / 600) * t * 0.02;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(px, py + t * 0.42, t * 0.34, t * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = "#31517d";
  ctx.beginPath();
  ctx.moveTo(px, py - t * 0.34 - bob);
  ctx.quadraticCurveTo(px + t * 0.36, py + t * 0.05 - bob, px + t * 0.3, py + t * 0.44);
  ctx.quadraticCurveTo(px, py + t * 0.34, px - t * 0.3, py + t * 0.44);
  ctx.quadraticCurveTo(px - t * 0.36, py + t * 0.05 - bob, px, py - t * 0.34 - bob);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1.4, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(px - t * 0.2, py + t * 0.4);
  ctx.quadraticCurveTo(px, py + t * 0.3, px + t * 0.2, py + t * 0.4);
  ctx.stroke();
  // Head and wide garden hat.
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath(); ctx.arc(px, py - t * 0.3 - bob, t * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#274b33";
  ctx.beginPath(); ctx.ellipse(px, py - t * 0.42 - bob, t * 0.34, t * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px, py - t * 0.5 - bob, t * 0.19, t * 0.14, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#f0cd82";
  ctx.fillRect(px - t * 0.19, py - t * 0.46 - bob, t * 0.38, t * 0.05);
  // Lantern on a swinging arm, toward facing.
  const swing = p.moving ? Math.sin(p.walkPhase) * 0.35 : Math.sin(now / 700) * 0.12;
  const lx = px + p.faceX * t * 0.42 + Math.sin(swing) * t * 0.08;
  const ly = py + t * 0.08 - bob + Math.abs(Math.cos(swing)) * t * 0.04;
  ctx.strokeStyle = "#22314f";
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.beginPath();
  ctx.moveTo(px + p.faceX * t * 0.16, py - t * 0.05 - bob);
  ctx.lineTo(lx, ly - t * 0.16);
  ctx.stroke();
  const flame = 0.8 + 0.2 * Math.sin(now / 90);
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, t * 1.15);
  glow.addColorStop(0, `rgba(255,205,105,${0.75 * flame})`);
  glow.addColorStop(1, "rgba(255,205,105,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, t * 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a2c14";
  roundRect(ctx, lx - t * 0.13, ly - t * 0.16, t * 0.26, t * 0.34, 3);
  ctx.fill();
  ctx.fillStyle = "#ffd76e";
  roundRect(ctx, lx - t * 0.09, ly - t * 0.11, t * 0.18, t * 0.24, 2);
  ctx.fill();
}

function drawBoard(ctx, g, now) {
  const { maze } = g.level;
  const geo = boardGeometry(maze);
  const { tile: t, ox, oy } = geo;
  g.geo = geo;
  panel(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, "rgba(16,20,34,0.95)");
  ctx.save();
  roundRect(ctx, ox, oy, t * maze.w, t * maze.h, 8);
  ctx.clip();
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const px = ox + x * t, py = oy + y * t;
      if (maze.tiles[y * maze.w + x] === TILE.WALL) drawHedgeTile(ctx, px, py, t, x, y);
      else drawFloorTile(ctx, px, py, t, x, y);
    }
  }
  // Click-to-walk path ribbon.
  if (g.player.path.length) {
    ctx.strokeStyle = "rgba(255,240,190,0.75)";
    ctx.lineWidth = Math.max(2, t * 0.12);
    ctx.setLineDash([t * 0.22, t * 0.18]);
    ctx.beginPath();
    ctx.moveTo(ox + g.player.x * t, oy + g.player.y * t);
    for (const [x, y] of g.player.path) ctx.lineTo(ox + (x + 0.5) * t, oy + (y + 0.5) * t);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const center = (x, y) => [ox + (x + 0.5) * t, oy + (y + 0.5) * t];
  for (const item of g.level.items) {
    if (item.taken) continue;
    const [cx, cy] = center(item.x, item.y);
    drawItem(ctx, item, cx, cy, t, now);
  }
  const [gx, gy] = center(g.level.gate.x, g.level.gate.y);
  drawGate(ctx, gx, gy, t, g.gateOpen);
  if (!g.hasKey && !g.level.keyTaken) {
    const [kx, ky] = center(g.level.key.x, g.level.key.y);
    drawKey(ctx, kx, ky, t, now);
  }
  const [ex, ey] = center(g.level.exit.x, g.level.exit.y);
  drawExit(ctx, ex, ey, t, now, g.gateOpen);
  // Start marker: the garden gate you came in by.
  const [sx, sy] = center(g.level.start.x, g.level.start.y);
  ctx.strokeStyle = "rgba(243,233,207,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, t * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold ${Math.max(9, t * 0.3)}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("IN", sx, sy);
  // Dusk dim over ground not yet explored, lantern light cutting through.
  const px = ox + g.player.x * t, py = oy + g.player.y * t;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (g.level.explored[y * maze.w + x]) continue;
      ctx.fillStyle = "rgba(18,22,48,0.42)";
      ctx.fillRect(ox + x * t, oy + y * t, t + 1, t + 1);
    }
  }
  const radius = t * (2.6 + 3.4 * (g.oil / 100));
  const light = ctx.createRadialGradient(px, py, t * 0.4, px, py, radius);
  light.addColorStop(0, "rgba(255,214,120,0.20)");
  light.addColorStop(0.7, "rgba(255,214,120,0.05)");
  light.addColorStop(1, "rgba(10,12,34,0.30)");
  ctx.fillStyle = light;
  ctx.fillRect(ox, oy, t * maze.w, t * maze.h);
  drawKeeper(ctx, px, py, t, g, now);
  // Objective compass: a small gold chevron at the keeper pointing on.
  const target = g.objectiveTile();
  if (target && g.mode === "play") {
    const [tx, ty] = center(target.x, target.y);
    const ang = Math.atan2(ty - py, tx - px);
    const cxp = px + Math.cos(ang) * t * 0.85;
    const cyp = py + Math.sin(ang) * t * 0.85;
    ctx.save();
    ctx.translate(cxp, cyp);
    ctx.rotate(ang);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(t * 0.2, 0); ctx.lineTo(-t * 0.12, -t * 0.13); ctx.lineTo(-t * 0.12, t * 0.13);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Floating toast messages.
  ctx.textAlign = "center";
  g.toasts.forEach((toast, i) => {
    const alpha = Math.min(1, toast.ttl / 0.6);
    ctx.font = "bold 25px Georgia, serif";
    ctx.fillStyle = `rgba(20,22,40,${0.55 * alpha})`;
    const w = ctx.measureText(toast.text).width + 36;
    roundRect(ctx, BOARD.x + BOARD.w / 2 - w / 2, BOARD.y + 16 + i * 42, w, 36, 18);
    ctx.fill();
    ctx.fillStyle = `rgba(255,233,168,${alpha})`;
    ctx.textBaseline = "middle";
    ctx.fillText(toast.text, BOARD.x + BOARD.w / 2, BOARD.y + 35 + i * 42);
  });
}

function statBlock(ctx, x, y, label, value, color = INK) {
  ctx.textAlign = "left";
  ctx.fillStyle = DIM;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(value, x, y + 32);
}

function drawHud(ctx, g) {
  panel(ctx, 24, 14, 1232, 58, "rgba(23,27,44,0.92)");
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 27px Georgia, serif";
  ctx.fillText("LANTERN HEDGE", 44, 52);
  ctx.fillStyle = DIM;
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText(g.level.name, 292, 52);
  statBlock(ctx, 520, 34, "LEVEL", `${g.levelIndex + 1} / ${g.levelCount}`);
  statBlock(ctx, 640, 34, "TIME", formatTime(g.time), "#ffe9a8");
  statBlock(ctx, 752, 34, "STEPS", String(g.steps));
  statBlock(ctx, 862, 34, "SCORE", String(g.score), "#ffe9a8");
  // Fireflies, key and lantern oil on the right of the bar.
  ctx.fillStyle = "#c8ffb4";
  ctx.font = "bold 22px Georgia, serif";
  ctx.fillText(`✦ ${g.firefliesGot}/${g.level.fireflyTotal}`, 990, 52);
  ctx.fillStyle = g.hasKey ? GOLD : "rgba(185,192,216,0.45)";
  ctx.fillText(g.hasKey ? "KEY ✓" : "KEY —", 1082, 52);
  ctx.fillStyle = DIM;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText("OIL", 1168, 32);
  roundRect(ctx, 1168, 40, 68, 12, 6);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  roundRect(ctx, 1168, 40, Math.max(4, 68 * g.oil / 100), 12, 6);
  ctx.fillStyle = g.oil > 28 ? "#ffd76e" : "#e06c5c";
  ctx.fill();
}

function drawMinimap(ctx, g) {
  const { maze } = g.level;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("GARDEN MAP", PANEL.x + 20, PANEL.y + 36);
  ctx.fillStyle = DIM;
  ctx.font = "15px Georgia, serif";
  ctx.fillText("fills in as you walk", PANEL.x + 176, PANEL.y + 36);
  const mapX = PANEL.x + 18, mapY = PANEL.y + 52;
  const mapW = PANEL.w - 36, mapH = 298;
  roundRect(ctx, mapX - 4, mapY - 4, mapW + 8, mapH + 8, 10);
  ctx.fillStyle = "#11152a";
  ctx.fill();
  ctx.strokeStyle = "rgba(240,205,130,0.25)";
  ctx.stroke();
  const cell = Math.min(mapW / maze.w, mapH / maze.h);
  const ox = mapX + (mapW - cell * maze.w) / 2;
  const oy = mapY + (mapH - cell * maze.h) / 2;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (!g.level.explored[y * maze.w + x]) continue;
      const wall = maze.tiles[y * maze.w + x] === TILE.WALL;
      ctx.fillStyle = wall ? "#2f613c" : "#d8c08d";
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.6, cell + 0.6);
    }
  }
  const dot = (x, y, color, r = 4.5) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,18,32,0.8)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  const seen = (x, y) => g.level.explored[y * maze.w + x];
  if (seen(g.level.exit.x, g.level.exit.y)) dot(g.level.exit.x, g.level.exit.y, "#ffd76e", 6);
  if (!g.hasKey && seen(g.level.key.x, g.level.key.y)) dot(g.level.key.x, g.level.key.y, "#f7cf6b", 5);
  if (!g.gateOpen && seen(g.level.gate.x, g.level.gate.y)) dot(g.level.gate.x, g.level.gate.y, "#9aa3bd", 5);
  dot(Math.floor(g.player.x), Math.floor(g.player.y), "#7ec8ff", 5.5);
  const pct = Math.round(100 * g.exploredCount / (maze.w * maze.h));
  ctx.fillStyle = INK;
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText(`Explored ${pct}%`, PANEL.x + 20, mapY + mapH + 34);
  ctx.fillStyle = DIM;
  ctx.font = "15px Georgia, serif";
  ctx.fillText(`par ${g.level.parSteps} steps · ${formatTime(g.level.parTime)}`, PANEL.x + 168, mapY + mapH + 34);
  // Objective card.
  const oy2 = mapY + mapH + 52;
  roundRect(ctx, PANEL.x + 18, oy2, PANEL.w - 36, 74, 10);
  ctx.fillStyle = "rgba(240,205,130,0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(240,205,130,0.4)";
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("OBJECTIVE", PANEL.x + 34, oy2 + 26);
  ctx.fillStyle = INK;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(g.objectiveText(), PANEL.x + 34, oy2 + 56);
  // Legend and controls.
  const ly = oy2 + 104;
  ctx.font = "16px Georgia, serif";
  const legend = [
    ["#7ec8ff", "you, the keeper"],
    ["#ffd76e", "exit arch (gold)"],
    ["#f7cf6b", "brass key → iron gate"],
    ["#c8ffb4", "firefly +150 · oil flask"],
    ["#c94f6d", "thorns: slow, +3s"],
  ];
  legend.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(PANEL.x + 30, ly + i * 24 - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(text, PANEL.x + 48, ly + i * 24);
  });
  ctx.fillStyle = DIM;
  ctx.font = "15px Georgia, serif";
  ctx.fillText("WASD / arrows walk · click a path", PANEL.x + 20, PANEL.y + PANEL.h - 44);
  ctx.fillText("P pause · R restart · M mute · H help", PANEL.x + 20, PANEL.y + PANEL.h - 20);
}

function button(ctx, g, id, x, y, w, h, label, primary = true) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = primary ? "#e8b64e" : "rgba(243,233,207,0.14)";
  ctx.fill();
  ctx.strokeStyle = primary ? "#ffe9a8" : "rgba(240,205,130,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = primary ? "#33270e" : INK;
  ctx.font = "bold 23px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  g.buttons.push({ id, x, y, w, h });
}

function overlayCard(ctx, w, h) {
  ctx.fillStyle = "rgba(10,12,26,0.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  panel(ctx, x, y, w, h, "rgba(24,28,48,0.97)");
  return { x, y };
}

function drawTitle(ctx, g, now) {
  const { x, y } = overlayCard(ctx, 760, 560);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 64px Georgia, serif";
  ctx.fillText("LANTERN HEDGE", VIEW.w / 2, y + 96);
  ctx.fillStyle = INK;
  ctx.font = "italic 26px Georgia, serif";
  ctx.fillText("The Dusk Labyrinth — three gardens, one lantern", VIEW.w / 2, y + 140);
  ctx.font = "20px Georgia, serif";
  ctx.fillStyle = DIM;
  const lines = [
    "Find the brass key, open the iron gate, reach the gold EXIT arch.",
    "Your garden map fills in as you walk. Fireflies are worth 150.",
    "Thorns slow you and add 3 seconds. Keep the lantern fed with oil.",
    "",
    "WASD / arrow keys to walk — or click any path and stroll there.",
    "Every run is timed and every step counted. Beat par for bonus.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 196 + i * 32));
  // A little lantern motif under the title.
  const lx = VIEW.w / 2, ly = y + 420 + Math.sin(now / 500) * 4;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 70);
  glow.addColorStop(0, "rgba(255,205,105,0.8)");
  glow.addColorStop(1, "rgba(255,205,105,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 70, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a2c14";
  roundRect(ctx, lx - 16, ly - 24, 32, 46, 5); ctx.fill();
  ctx.fillStyle = "#ffd76e";
  roundRect(ctx, lx - 11, ly - 18, 22, 34, 4); ctx.fill();
  button(ctx, g, "start", VIEW.w / 2 - 150, y + 462, 300, 58, "ENTER THE HEDGE");
  ctx.fillStyle = DIM;
  ctx.font = "16px Georgia, serif";
  ctx.fillText("Enter also starts · M mutes the garden", VIEW.w / 2, y + 546);
  void x;
}

function drawEndCard(ctx, g, title, subtitle, rows, btnId, btnLabel) {
  const { y } = overlayCard(ctx, 680, 520);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText(title, VIEW.w / 2, y + 88);
  ctx.fillStyle = INK;
  ctx.font = "italic 23px Georgia, serif";
  ctx.fillText(subtitle, VIEW.w / 2, y + 132);
  ctx.font = "22px Georgia, serif";
  rows.forEach(([label, value], i) => {
    const ry = y + 196 + i * 44;
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.fillText(label, VIEW.w / 2 - 230, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText(value, VIEW.w / 2 + 230, ry);
    ctx.font = "22px Georgia, serif";
  });
  button(ctx, g, btnId, VIEW.w / 2 - 160, y + 196 + rows.length * 44 + 18, 320, 58, btnLabel);
}

export function drawGame(ctx, g, now) {
  g.buttons = [];
  drawBackdrop(ctx, now);
  drawHud(ctx, g);
  drawBoard(ctx, g, now);
  drawMinimap(ctx, g);
  if (g.mode === "title") drawTitle(ctx, g, now);
  else if (g.mode === "pause") {
    drawEndCard(ctx, g, "PAUSED", "The lantern waits, patiently.", [
      ["Time so far", formatTime(g.time)],
      ["Steps so far", String(g.steps)],
      ["Score", String(g.score)],
    ], "resume", "KEEP WALKING");
  } else if (g.mode === "clear") {
    drawEndCard(ctx, g, "GARDEN CLEARED", `${g.level.name} — the gate sighs shut behind you.`, [
      ["Level time", formatTime(g.levelTime)],
      ["Level steps", `${g.levelSteps} (par ${g.level.parSteps})`],
      ["Fireflies", `${g.firefliesGot} / ${g.level.fireflyTotal}`],
      ["Clear bonus", `+${g.lastBonus}`],
      ["Total score", String(g.score)],
    ], "next", "NEXT GARDEN →");
  } else if (g.mode === "win") {
    drawEndCard(ctx, g, "OUT BY MOONRISE", "All three gardens crossed. The keeper bows.", [
      ["Total time", formatTime(g.time)],
      ["Total steps", String(g.steps)],
      ["Fireflies gathered", String(g.firefliesTotalRun)],
      ["Final score", String(g.score)],
      ["Keeper's grade", g.grade()],
    ], "again", "WALK IT AGAIN");
  }
  if (g.showHelp && g.mode === "play") {
    const { y } = overlayCard(ctx, 640, 430);
    ctx.textAlign = "center";
    ctx.fillStyle = GOLD;
    ctx.font = "bold 38px Georgia, serif";
    ctx.fillText("HOW TO WANDER", VIEW.w / 2, y + 70);
    ctx.fillStyle = INK;
    ctx.font = "20px Georgia, serif";
    [
      "WASD / arrows — walk the gravel paths",
      "Click a path — stroll there by the shortest way",
      "Brass key opens the iron gate before the EXIT",
      "Fireflies +150 · oil flasks refill the lantern",
      "Thorns slow you and add 3 seconds to the clock",
      "The map only knows where your feet have been",
      "P pause · R restart garden · M mute · H close",
    ].forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 128 + i * 38));
    button(ctx, g, "help-close", VIEW.w / 2 - 110, y + 128 + 7 * 38 + 6, 220, 50, "BACK");
  }
}

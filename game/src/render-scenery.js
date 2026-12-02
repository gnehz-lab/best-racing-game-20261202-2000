// Trackside objects. Everything has a height: its top is drawn shifted away from the camera centre
// (PARALLAX), so trees, cranes and stands lean and slide past as the camera moves. That is the 3D feel.
import { PARALLAX } from './render-track.js';
import { makeRng } from './rng.js';
import { mixColor } from './mathx.js';

const BOARD_TEXT = ['SUNDOWN', 'APEX OIL', 'NOVA TYRES', 'KITE FUEL', 'GLOW'];
const BOARD_COLORS = ['#e8453c', '#1f7ac4', '#f1b82d', '#2b9e6b', '#8d5fd1'];
const CONTAINER_COLORS = ['#d7473b', '#2c7fb8', '#e0a92f', '#3a9d6b', '#8a5ab8', '#e07b39'];

function lift(cam, x, y, h) { return [x + (x - cam.x) * PARALLAX * h, y + (y - cam.y) * PARALLAX * h]; }

function polygon(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }

function blobShape(item, count = 9) {
  if (!item.shape) {
    const r = makeRng(Math.floor(item.x * 7 + item.y * 13) || 1);
    item.shape = Array.from({ length: count }, () => r.range(0.72, 1.18));
  }
  return item.shape;
}

function blob(item, cx, cy, radius, rot = 0) {
  const shape = blobShape(item);
  return shape.map((m, i) => { const a = rot + (i / shape.length) * Math.PI * 2; return [cx + Math.cos(a) * radius * m, cy + Math.sin(a) * radius * m]; });
}

function star(cx, cy, radius, spikes, rot) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) { const a = rot + (i / (spikes * 2)) * Math.PI * 2, r = i % 2 ? radius * 0.62 : radius; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}

export function drawItemShadows(ctx, view, items, theme) {
  const { x0, y0, x1, y1 } = view.world;
  ctx.fillStyle = theme.shadow;
  for (const it of items) {
    if (it.x < x0 - 300 || it.x > x1 + 300 || it.y < y0 - 300 || it.y > y1 + 300) continue;
    if (it.kind === 'stand' || it.kind === 'post' || it.kind === 'board' || it.kind === 'boat' || it.kind === 'buoy') continue;
    const k = it.h * 0.38;
    if (it.kind === 'butte') { polygon(ctx, blob(it, it.x + k * 0.9, it.y + k * 1.1, it.r * it.size * 0.95, it.rot)); ctx.fill(); continue; }
    if (it.kind === 'pine') { ctx.beginPath(); ctx.ellipse(it.x + k * 0.8, it.y + k * 0.9, 24 * it.size, 40 * it.size, 0.6, 0, 6.3); ctx.fill(); continue; }
    ctx.beginPath(); ctx.ellipse(it.x + k * 0.7, it.y + k * 0.8, it.r * 0.8 * it.size, it.r * 0.6 * it.size, 0.5, 0, 6.3); ctx.fill();
  }
}

export function drawItems(ctx, view, items, theme, P, time) {
  const { x0, y0, x1, y1, cam } = view.world;
  const pad = 420;
  for (const it of items) {
    if (it.x < x0 - pad || it.x > x1 + pad || it.y < y0 - pad || it.y > y1 + pad) continue;
    if (it.kind === 'butte' && (it.x < x0 - it.r * 1.4 || it.x > x1 + it.r * 1.4)) continue;
    DRAW[it.kind]?.(ctx, it, cam, theme, P, time);
  }
}

const DRAW = {
  lamp(ctx, it, cam, theme, P) {
    const [hx, hy] = lift(cam, it.x, it.y, it.h);
    ctx.strokeStyle = '#141a2c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, 6.3); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const tx = -Math.sin(it.rot) * -it.side * 90, ty = Math.cos(it.rot) * -it.side * 90;
    ctx.globalAlpha = 0.3; ctx.drawImage(P.glow, it.x + tx - 170, it.y + ty - 170, 340, 340);
    ctx.globalAlpha = 0.6; ctx.drawImage(P.glow, hx - 40, hy - 40, 80, 80);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  },
  post(ctx, it, cam) {
    const [hx, hy] = lift(cam, it.x, it.y, it.h);
    ctx.strokeStyle = '#2a3552'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 6.3); ctx.fill();
  },
  board(ctx, it, cam, theme) {
    const [tx, ty] = lift(cam, it.x, it.y, it.h);
    const flip = Math.cos(it.rot) < 0 ? Math.PI : 0;
    ctx.save();
    ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-72, -7, 144, 14);
    ctx.restore();
    ctx.save();
    ctx.translate(tx, ty); ctx.rotate(it.rot);
    ctx.fillStyle = BOARD_COLORS[it.v % 5]; ctx.fillRect(-72, -8, 144, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-72, -8, 144, 3);
    ctx.rotate(flip); ctx.fillStyle = '#ffffff'; ctx.font = '900 12px "Segoe UI", "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(BOARD_TEXT[it.v % 5], 0, 1);
    ctx.restore();
  },
  billboard(ctx, it, cam) { DRAW.board(ctx, { ...it, h: 70, v: it.v + 1 }, cam); },
  stand(ctx, it, cam, theme, P) {
    const rows = 5, depth = 118, len = 420, side = it.side;
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    // Ground footprint, then tiers rising away from the track (front row is lowest).
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-len / 2 + 8, -depth / 2 + 8, len, depth);
    ctx.restore();
    for (let r = 0; r < rows; r++) {
      const h = 8 + r * 9, ly = -side * (depth / 2) + side * (r + 0.5) * (depth / rows);
      const c = Math.cos(it.rot), s = Math.sin(it.rot);
      const cx = it.x - s * ly, cy = it.y + c * ly;
      const [px, py] = lift(cam, cx, cy, h);
      ctx.save(); ctx.translate(px, py); ctx.rotate(it.rot);
      ctx.fillStyle = mixColor('#3b4358', '#8a93ab', r / rows); ctx.fillRect(-len / 2, -depth / rows / 2, len, depth / rows + 0.6);
      const rng = makeRng(it.v * 100 + r + 3);
      for (let d = -len / 2 + 6; d < len / 2 - 4; d += 9) {
        ctx.fillStyle = ['#ff6f61', '#ffd166', '#4cc9f0', '#f8f9fa', '#b5179e', '#80ed99', '#ff9f1c'][Math.floor(rng() * 7)];
        ctx.beginPath(); ctx.arc(d + rng.range(-2, 2), rng.range(-2.5, 2.5), 3.1, 0, 6.3); ctx.fill();
      }
      ctx.restore();
    }
    // Roof on four posts.
    const rh = 62;
    for (const [ax, ay] of [[-len / 2 + 6, -side * depth / 2], [len / 2 - 6, -side * depth / 2], [-len / 2 + 6, side * depth / 2], [len / 2 - 6, side * depth / 2]]) {
      const c = Math.cos(it.rot), s = Math.sin(it.rot);
      const bx = it.x + c * ax - s * ay, by = it.y + s * ax + c * ay;
      const [tx, ty] = lift(cam, bx, by, rh);
      ctx.strokeStyle = '#d9deea'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    }
    // The roof covers only the back half, so the front rows of the crowd stay visible.
    const [rx, ry] = lift(cam, it.x, it.y + 0, rh);
    const cR = Math.cos(it.rot), sR = Math.sin(it.rot), backY = side * depth * 0.22;
    const [bx2, by2] = lift(cam, it.x - sR * backY, it.y + cR * backY, rh);
    ctx.save(); ctx.translate(bx2, by2); ctx.rotate(it.rot);
    const roofD = depth * 0.62;
    ctx.fillStyle = theme.accent; ctx.fillRect(-len / 2 - 6, -roofD / 2, len + 12, roofD);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let k = -len / 2; k < len / 2; k += 56) ctx.fillRect(k, -roofD / 2, 28, roofD);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-len / 2 - 6, side > 0 ? -roofD / 2 - 3 : roofD / 2, len + 12, 3);
    ctx.restore();
  },
  container(ctx, it, cam) {
    const w = 120 * it.size, d = 48 * it.size, col = CONTAINER_COLORS[it.v % 6];
    const stacked = it.v % 2;
    for (let level = 0; level <= stacked; level++) {
      const h = 22 + level * 24, [px, py] = lift(cam, it.x, it.y, h);
      ctx.save();
      ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.fillStyle = mixColor(col, '#000000', 0.55); ctx.fillRect(-w / 2, -d / 2, w, d); ctx.restore();
      ctx.save(); ctx.translate(px, py); ctx.rotate(it.rot);
      ctx.fillStyle = level ? mixColor(col, '#ffffff', 0.12) : col; ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = -w / 2 + 8; x < w / 2; x += 9) { ctx.moveTo(x, -d / 2); ctx.lineTo(x, d / 2); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-w / 2, -d / 2, w, 3);
      ctx.restore();
    }
  },
  crate(ctx, it, cam) {
    const s = 44 * it.size, [px, py] = lift(cam, it.x, it.y, 26);
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.fillStyle = '#2a1d12'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
    ctx.save(); ctx.translate(px, py); ctx.rotate(it.rot);
    ctx.fillStyle = '#a8793f'; ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3; ctx.strokeRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4);
    ctx.beginPath(); ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2); ctx.stroke();
    ctx.restore();
  },
  boat(ctx, it, cam, theme, P, time) {
    const L = 150 * it.size, W = 44 * it.size;
    ctx.save(); ctx.translate(it.x, it.y + Math.sin(time * 0.9 + it.x) * 2); ctx.rotate(it.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(6, 8, L * 0.55, W * 0.62, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath(); ctx.moveTo(L / 2, 0); ctx.quadraticCurveTo(L / 4, -W / 2, -L / 2, -W / 2.2); ctx.lineTo(-L / 2, W / 2.2); ctx.quadraticCurveTo(L / 4, W / 2, L / 2, 0); ctx.fill();
    ctx.fillStyle = it.v % 2 ? '#e8453c' : '#2b6cb0'; ctx.beginPath(); ctx.moveTo(L / 2 - 4, 0); ctx.quadraticCurveTo(L / 4, -W / 2 + 5, -L / 3, -W / 2 + 6); ctx.lineTo(-L / 3, W / 2 - 6); ctx.quadraticCurveTo(L / 4, W / 2 - 5, L / 2 - 4, 0); ctx.fill();
    ctx.restore();
    const [cx, cy] = lift(cam, it.x, it.y, 18);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(it.rot); ctx.fillStyle = '#f5f7fb'; ctx.fillRect(-L * 0.18, -W * 0.28, L * 0.34, W * 0.56);
    ctx.fillStyle = '#2b3550'; ctx.fillRect(L * 0.08, -W * 0.2, L * 0.07, W * 0.4); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(P.glow, it.x - 90, it.y - 90, 180, 180); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  },
  buoy(ctx, it, cam, theme, P, time) {
    const on = Math.sin(time * 2.4 + it.x * 0.01) > 0.2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(it.x + 4, it.y + 5, 12, 0, 6.3); ctx.fill();
    ctx.fillStyle = it.v % 2 ? '#e8453c' : '#f2f4fa'; ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, 6.3); ctx.fill();
    const [tx, ty] = lift(cam, it.x, it.y, 20);
    ctx.fillStyle = on ? '#fff3b0' : '#6c6a55'; ctx.beginPath(); ctx.arc(tx, ty, 4, 0, 6.3); ctx.fill();
    if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(P.glow, tx - 40, ty - 40, 80, 80); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  },
  crane(ctx, it, cam) {
    const top = lift(cam, it.x, it.y, it.h);
    ctx.strokeStyle = '#d9473b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(it.x - 10, it.y); ctx.lineTo(top[0] - 10, top[1]); ctx.moveTo(it.x + 10, it.y); ctx.lineTo(top[0] + 10, top[1]); ctx.stroke();
    ctx.strokeStyle = '#f2f4fa'; ctx.lineWidth = 7;
    const jx = Math.cos(it.rot) * 150, jy = Math.sin(it.rot) * 150;
    ctx.beginPath(); ctx.moveTo(top[0] - jx * 0.5, top[1] - jy * 0.5); ctx.lineTo(top[0] + jx, top[1] + jy); ctx.stroke();
    ctx.fillStyle = '#ffcf3a'; ctx.fillRect(top[0] - 9, top[1] - 9, 18, 18);
    ctx.lineCap = 'butt';
  },
  rock(ctx, it, cam, theme) {
    const frost = theme.name === 'frost';
    const r = it.r * 0.7 * it.size;
    const [tx, ty] = lift(cam, it.x, it.y, it.h);
    polygon(ctx, blob(it, it.x, it.y, r, it.rot)); ctx.fillStyle = frost ? '#6f84a0' : '#7a3a22'; ctx.fill();
    polygon(ctx, blob(it, tx, ty, r * 0.92, it.rot)); ctx.fillStyle = frost ? '#9fb3cc' : '#b45f39'; ctx.fill();
    polygon(ctx, blob(it, tx - r * 0.14, ty - r * 0.14, r * 0.5, it.rot)); ctx.fillStyle = frost ? '#f2f8ff' : '#d98a58'; ctx.fill();
  },
  iceblock(ctx, it, cam) {
    const r = it.r * 0.7 * it.size, [tx, ty] = lift(cam, it.x, it.y, it.h);
    polygon(ctx, blob(it, it.x, it.y, r, it.rot)); ctx.fillStyle = '#7fb0d8'; ctx.fill();
    polygon(ctx, blob(it, tx, ty, r * 0.88, it.rot)); ctx.fillStyle = '#c8e8ff'; ctx.fill();
    polygon(ctx, blob(it, tx - 4, ty - 4, r * 0.4, it.rot)); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  },
  cactus(ctx, it, cam) {
    const top = lift(cam, it.x, it.y, it.h);
    const arm = (dx, dy, h0, h1) => {
      const a = lift(cam, it.x + dx, it.y + dy, h0), b = lift(cam, it.x + dx, it.y + dy, h1);
      ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(...lift(cam, it.x, it.y, h0 * 0.8)); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2f6b3a'; ctx.lineWidth = 12 * it.size;
    ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(top[0], top[1]); ctx.stroke();
    ctx.lineWidth = 8 * it.size; const c = Math.cos(it.rot), s = Math.sin(it.rot);
    arm(c * 20, s * 20, 24, 38); arm(-c * 18, -s * 18, 32, 46);
    ctx.strokeStyle = '#4c9a55'; ctx.lineWidth = 4 * it.size; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(top[0], top[1]); ctx.stroke();
    ctx.fillStyle = '#ff9eb5'; ctx.beginPath(); ctx.arc(top[0], top[1], 3.2, 0, 6.3); ctx.fill();
    ctx.lineCap = 'butt';
  },
  bush(ctx, it) {
    for (let k = 0; k < 4; k++) {
      const a = it.rot + k * 1.7;
      ctx.fillStyle = k % 2 ? '#7d7a3a' : '#9a8f45'; ctx.beginPath(); ctx.arc(it.x + Math.cos(a) * 9, it.y + Math.sin(a) * 9, 9 * it.size, 0, 6.3); ctx.fill();
    }
  },
  butte(ctx, it, cam) {
    const R = it.r * it.size;
    const layers = [[0, 1, '#8a3b22'], [64, 0.86, '#b2522f'], [128, 0.66, '#cf6b3a'], [190, 0.52, '#e58c52']];
    let prev = null;
    for (const [h, k, col] of layers) {
      const [px, py] = lift(cam, it.x, it.y, h);
      const pts = blob(it, px, py, R * k, it.rot);
      if (prev) { // cliff wall between tiers
        polygon(ctx, prev); ctx.fillStyle = mixColor(col, '#000000', 0.3); ctx.fill();
      }
      polygon(ctx, pts); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 3; ctx.stroke();
      prev = pts;
    }
    const [px, py] = lift(cam, it.x, it.y, 190);
    polygon(ctx, blob(it, px - R * 0.1, py - R * 0.1, R * 0.28, it.rot)); ctx.fillStyle = 'rgba(255,235,200,0.35)'; ctx.fill();
  },
  pine(ctx, it, cam) {
    const tiers = [[18, 44, '#143d2b'], [40, 36, '#1b5339'], [62, 27, '#236a47'], [82, 17, '#2d8056']];
    ctx.fillStyle = '#4a3326'; ctx.beginPath(); ctx.arc(it.x, it.y, 6, 0, 6.3); ctx.fill();
    for (const [h, r, col] of tiers) {
      const [px, py] = lift(cam, it.x, it.y, h);
      polygon(ctx, star(px, py, r * it.size, 9, it.rot + h)); ctx.fillStyle = col; ctx.fill();
      polygon(ctx, star(px - 2, py - 2, r * it.size * 0.62, 9, it.rot + h)); ctx.fillStyle = 'rgba(240,250,255,0.55)'; ctx.fill();
    }
  },
  cabin(ctx, it, cam) {
    const w = 100 * it.size, d = 70 * it.size;
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.fillStyle = '#3a2a22'; ctx.fillRect(-w / 2, -d / 2, w, d); ctx.restore();
    const [tx, ty] = lift(cam, it.x, it.y, 60);
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(it.rot);
    ctx.fillStyle = '#7b4a35'; ctx.fillRect(-w / 2 - 6, -d / 2 - 6, w + 12, d + 12);
    ctx.fillStyle = '#f4f9ff'; ctx.fillRect(-w / 2 - 6, -d / 2 - 6, w + 12, (d + 12) / 2 - 2);
    ctx.fillStyle = '#e1ecf7'; ctx.fillRect(-w / 2 - 6, 2, w + 12, (d + 12) / 2 - 2);
    ctx.fillStyle = '#3a2a22'; ctx.fillRect(w / 4, -d / 2 + 2, 14, 14);
    ctx.restore();
  },
  snowman(ctx, it, cam) {
    for (const [h, r, col] of [[0, 15, '#f2f6fb'], [16, 11, '#fbfdff'], [28, 7.5, '#ffffff']]) {
      const [px, py] = lift(cam, it.x, it.y, h);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, r, 0, 6.3); ctx.fill();
    }
    const [hx, hy] = lift(cam, it.x, it.y, 34);
    ctx.fillStyle = '#1b2233'; ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ff7a2f'; ctx.beginPath(); ctx.arc(hx + 5, hy + 1, 2, 0, 6.3); ctx.fill();
  },
};

/** The start/finish gantry's shadow on the road (drawn before the cars). */
export function drawGantryShadow(ctx, track, theme) {
  const p = track.posAt(0, 0), span = track.wallOff + 40;
  ctx.save(); ctx.translate(p.x + 46, p.y + 60); ctx.rotate(p.a);
  ctx.fillStyle = theme.shadow; ctx.fillRect(-23, -span, 46, span * 2);
  ctx.restore();
}

/** The gantry itself, after the cars: pylons, banner with chequers and the countdown lamps. */
export function drawGantry(ctx, view, track, theme, race) {
  const cam = view.world.cam, p = track.posAt(0, 0), span = track.wallOff + 40, H = 150;
  const c = Math.cos(p.a), s = Math.sin(p.a);
  const at = (along, lat) => [p.x + c * along - s * lat, p.y + s * along + c * lat];
  const baseL = at(0, -span), baseR = at(0, span);
  const topL = lift(cam, baseL[0], baseL[1], H), topR = lift(cam, baseR[0], baseR[1], H);
  ctx.lineCap = 'round';
  for (const [b, t] of [[baseL, topL], [baseR, topR]]) {
    ctx.strokeStyle = '#1a2036'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
    ctx.strokeStyle = '#c9d0e4'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // Banner: a long plate across the road at height H.
  const corners = [at(-24, -span), at(24, -span), at(24, span), at(-24, span)].map(([x, y]) => lift(cam, x, y, H));
  polygon(ctx, corners); ctx.fillStyle = '#0f1426'; ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 4; ctx.stroke();
  const mid = lift(cam, p.x, p.y, H);
  ctx.save();
  ctx.translate(mid[0], mid[1]);
  let ang = p.a + Math.PI / 2;
  if (Math.cos(ang) < -0.01) ang += Math.PI;
  ctx.rotate(ang);
  // Chequers at both ends, name in the middle, lamps below it.
  const chequer = (x0) => { for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { ctx.fillStyle = (r + k) & 1 ? '#111' : '#f4f4f4'; ctx.fillRect(x0 + k * 8, -16 + r * 16, 8, 16); } };
  const half = span - 10;
  chequer(-half); chequer(half - 48);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 19px "Segoe UI", "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('START', -half * 0.55 - 18, 1); ctx.fillText('FINISH', half * 0.55 + 18, 1);
  const lit = race.phase === 'countdown' ? Math.max(0, Math.floor(race.t + 4)) : 0;
  const go = race.phase === 'racing' && race.t < 1.6;
  for (let k = 0; k < 3; k++) {
    const lx = (k - 1) * 46;
    const on = go || k < Math.min(3, lit);
    ctx.fillStyle = go ? '#2bff7a' : on ? '#ff2a2a' : '#3a1215';
    ctx.beginPath(); ctx.arc(lx, 0, 12, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
    if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.fillStyle = go ? 'rgba(60,255,130,0.8)' : 'rgba(255,60,50,0.8)'; ctx.beginPath(); ctx.arc(lx, 0, 28, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }
  ctx.restore();
}

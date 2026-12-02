// Draws the ground and the circuit itself: aprons, run-off, parallax walls, tarmac, kerbs, lines,
// skid marks and the chequered start/finish line. All in world coordinates, culled to the view.
import { mixColor } from './mathx.js';

export const PARALLAX = 0.0012;      // screen shift per unit of height, relative to the camera centre
const WALL_H = 22;

const idx = (i, n) => ((i % n) + n) % n;

/** Adds a closed ribbon polygon (edge A forwards, edge B backwards) for each visible run. */
function ribbonPath(ctx, A, B, runs, n) {
  for (const [i0, i1] of runs) {
    ctx.moveTo(A[idx(i0, n) * 2], A[idx(i0, n) * 2 + 1]);
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(A[idx(i, n) * 2], A[idx(i, n) * 2 + 1]);
    for (let i = i1; i >= i0; i--) ctx.lineTo(B[idx(i, n) * 2], B[idx(i, n) * 2 + 1]);
    ctx.closePath();
  }
}

function linePath(ctx, A, runs, n, step = 1) {
  for (const [i0, i1] of runs) {
    ctx.moveTo(A[idx(i0, n) * 2], A[idx(i0, n) * 2 + 1]);
    for (let i = i0 + step; i <= i1; i += step) ctx.lineTo(A[idx(i, n) * 2], A[idx(i, n) * 2 + 1]);
  }
}

export function drawGround(ctx, view, track, theme, P) {
  const { x0, y0, x1, y1, runs } = view.world;
  ctx.fillStyle = P.ground;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const n = track.N;

  // Apron: solid land (quay) or packed snow around the road, with a shoreline.
  if (theme.apron) {
    const e = track.edgeAt;
    const A = e(-(track.wallOff + theme.apron.width)), B = e(track.wallOff + theme.apron.width);
    ctx.beginPath(); ribbonPath(ctx, A, B, runs, n);
    ctx.fillStyle = theme.apron.color; ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = theme.apron.edge; ctx.lineWidth = 7;
    ctx.beginPath(); linePath(ctx, A, runs, n, 2); linePath(ctx, B, runs, n, 2); ctx.stroke();
    ctx.strokeStyle = theme.apron.foam; ctx.lineWidth = 3;
    ctx.beginPath(); linePath(ctx, e(-(track.wallOff + theme.apron.width + 14)), runs, n, 2); linePath(ctx, e(track.wallOff + theme.apron.width + 14), runs, n, 2); ctx.stroke();
  }
  // Run-off strip between road and walls.
  ctx.beginPath();
  ribbonPath(ctx, track.edges.wallL, track.edges.wallR, runs, n);
  ctx.fillStyle = P.runoff; ctx.fill();
}

export function drawWalls(ctx, view, track, theme) {
  const { runs, cam } = view.world;
  const n = track.N, ed = track.edges;
  const sides = [[ed.wallL, ed.wallOutL], [ed.wallR, ed.wallOutR]];
  // Dark base strip on the ground.
  ctx.beginPath();
  for (const [a, b] of sides) ribbonPath(ctx, a, b, runs, n);
  ctx.fillStyle = theme.wallBase; ctx.fill();
  const shift = (x, y) => [x + (x - cam.x) * PARALLAX * WALL_H, y + (y - cam.y) * PARALLAX * WALL_H];
  const faceA = mixColor(theme.wallA, '#000000', 0.45), faceB = mixColor(theme.wallB, '#000000', 0.45);
  for (const colourIdx of [0, 1]) {
    const faces = new Path2D(), tops = new Path2D();
    for (const [a, b] of sides) for (const [i0, i1] of runs) {
      for (let i = i0; i < i1; i++) {
        if ((Math.floor(idx(i, n) / 4) & 1) !== colourIdx) continue;
        const p = idx(i, n), q = idx(i + 1, n);
        const ai = shift(a[p * 2], a[p * 2 + 1]), aj = shift(a[q * 2], a[q * 2 + 1]);
        const bi = shift(b[p * 2], b[p * 2 + 1]), bj = shift(b[q * 2], b[q * 2 + 1]);
        faces.moveTo(a[p * 2], a[p * 2 + 1]); faces.lineTo(a[q * 2], a[q * 2 + 1]); faces.lineTo(aj[0], aj[1]); faces.lineTo(ai[0], ai[1]); faces.closePath();
        tops.moveTo(ai[0], ai[1]); tops.lineTo(aj[0], aj[1]); tops.lineTo(bj[0], bj[1]); tops.lineTo(bi[0], bi[1]); tops.closePath();
      }
    }
    ctx.fillStyle = colourIdx ? faceB : faceA; ctx.fill(faces);
    ctx.fillStyle = colourIdx ? theme.wallB : theme.wallA; ctx.fill(tops);
  }
}

export function drawRoad(ctx, view, track, theme, P) {
  const { runs } = view.world;
  const n = track.N, ed = track.edges;
  ctx.beginPath(); ribbonPath(ctx, ed.roadL, ed.roadR, runs, n);
  ctx.fillStyle = P.road; ctx.fill();
  // Darker worn racing groove.
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 74;
  const rl = track.racingLine;
  ctx.beginPath();
  for (const [i0, i1] of runs) {
    ctx.moveTo(rl.x[idx(i0, n)], rl.y[idx(i0, n)]);
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(rl.x[idx(i, n)], rl.y[idx(i, n)]);
  }
  ctx.stroke();
  ctx.restore();

  // Kerbs: striped on corners, plain painted edge on straights.
  const stripeA = new Path2D(), stripeB = new Path2D(), plain = new Path2D();
  for (const [ro, ko] of [[ed.roadL, ed.kerbL], [ed.roadR, ed.kerbR]]) {
    for (const [i0, i1] of runs) for (let i = i0; i < i1; i++) {
      const p = idx(i, n), q = idx(i + 1, n);
      const striped = Math.abs(track.kappa[p]) > 1 / 2600;
      const path = !striped ? plain : (Math.floor(p / 2) & 1) ? stripeA : stripeB;
      path.moveTo(ro[p * 2], ro[p * 2 + 1]); path.lineTo(ro[q * 2], ro[q * 2 + 1]);
      path.lineTo(ko[q * 2], ko[q * 2 + 1]); path.lineTo(ko[p * 2], ko[p * 2 + 1]); path.closePath();
    }
  }
  ctx.fillStyle = theme.kerbA; ctx.fill(stripeA);
  ctx.fillStyle = theme.kerbB; ctx.fill(stripeB);
  ctx.fillStyle = mixColor(theme.road, theme.kerbB, 0.5); ctx.fill(plain);

  // Painted edge lines and centre dashes.
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  ctx.strokeStyle = theme.roadEdge; ctx.globalAlpha = 0.85; ctx.lineWidth = 5;
  ctx.beginPath(); linePath(ctx, ed.innerL, runs, n); linePath(ctx, ed.innerR, runs, n); ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.lineWidth = 4;
  ctx.beginPath();
  for (const [i0, i1] of runs) for (let i = i0; i < i1; i++) {
    const p = idx(i, n), q = idx(i + 1, n);
    if (p % 8 < 4) { ctx.moveTo(ed.centre[p * 2], ed.centre[p * 2 + 1]); ctx.lineTo(ed.centre[q * 2], ed.centre[q * 2 + 1]); }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Chequered start/finish strip and painted grid slots (world space). */
export function drawStartLine(ctx, track, theme) {
  const p0 = track.posAt(0, 0);
  ctx.save();
  ctx.translate(p0.x, p0.y); ctx.rotate(p0.a);
  const cell = 20, cols = Math.floor((track.hw * 2) / cell), rows = 3;
  ctx.fillStyle = '#f6f6f6';
  ctx.fillRect(-rows * cell / 2, -track.hw, rows * cell, track.hw * 2);
  ctx.fillStyle = '#14151c';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if ((r + c) & 1) ctx.fillRect(-rows * cell / 2 + r * cell, -track.hw + (track.hw * 2 - cols * cell) / 2 + c * cell, cell, cell);
  }
  ctx.restore();
  // Grid slot boxes behind the line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  for (let slot = 0; slot < 6; slot++) {
    const row = Math.floor(slot / 2), side = slot % 2 === 0 ? -1 : 1;
    const p = track.posAt(-46 - row * 104 - (side > 0 ? 50 : 0), side * 52);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
    ctx.beginPath(); ctx.moveTo(-52, -26); ctx.lineTo(-52, 26); ctx.moveTo(52, -26); ctx.lineTo(52, 26); ctx.moveTo(52, -26); ctx.lineTo(40, -26); ctx.moveTo(52, 26); ctx.lineTo(40, 26);
    ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

export function drawSkids(ctx, view, fx) {
  const { x0, y0, x1, y1 } = view.world, b = fx.bounds, k = fx.skidScale;
  const sx = Math.max(x0, b.minX), sy = Math.max(y0, b.minY), ex = Math.min(x1, b.maxX), ey = Math.min(y1, b.maxY);
  if (ex <= sx || ey <= sy) return;
  ctx.drawImage(fx.skidCanvas, (sx - b.minX) * k, (sy - b.minY) * k, (ex - sx) * k, (ey - sy) * k, sx, sy, ex - sx, ey - sy);
}

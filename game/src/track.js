// Builds a drivable circuit from control points: smooth centreline, edges, normals, curvature, the
// AI's racing line, and fast nearest-point queries. Everything is precomputed once per track.
import { TRACK_DEFS } from './track-data.js';
import { TAU, angleDiff, clamp, wrap } from './mathx.js';
import { makeRng } from './rng.js';

const SPACING = 16;

/** Centripetal Catmull-Rom point between p1 and p2. */
function catmull(p0, p1, p2, p3, t) {
  const knot = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
  const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => [a[0] * (tb - u) / (tb - ta) + b[0] * (u - ta) / (tb - ta), a[1] * (tb - u) / (tb - ta) + b[1] * (u - ta) / (tb - ta)];
  const a1 = mix(p0, p1, t0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2), b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

function resampleClosed(pts) {
  const n = pts.length, dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < 48; k++) dense.push(catmull(p0, p1, p2, p3, k / 48));
  }
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[cum.length - 1];
  const count = Math.round(total / SPACING);
  const ds = total / count;
  const out = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = i * ds;
    while (cum[j + 1] < target) j++;
    const f = (target - cum[j]) / (cum[j + 1] - cum[j]);
    const a = dense[j], b = dense[(j + 1) % dense.length];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points: out, ds, length: total };
}

export function buildTrack(index) {
  const def = TRACK_DEFS[index];
  const k = (def.scale || 1) * 100;
  const scaled = def.pts.map(([x, y]) => [x * k, y * k]);
  const { points, ds, length } = resampleClosed(scaled);
  const N = points.length;
  const cx = new Float32Array(N), cy = new Float32Array(N), tx = new Float32Array(N), ty = new Float32Array(N);
  const nx = new Float32Array(N), ny = new Float32Array(N), kappa = new Float32Array(N), ang = new Float32Array(N);
  for (let i = 0; i < N; i++) { cx[i] = points[i][0]; cy[i] = points[i][1]; }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N, b = (i + 1) % N;
    const dx = cx[b] - cx[a], dy = cy[b] - cy[a], l = Math.hypot(dx, dy);
    tx[i] = dx / l; ty[i] = dy / l; nx[i] = -ty[i]; ny[i] = tx[i]; ang[i] = Math.atan2(ty[i], tx[i]);
  }
  const rawK = new Float32Array(N);
  for (let i = 0; i < N; i++) rawK[i] = angleDiff(ang[(i + N - 2) % N], ang[(i + 2) % N]) / (4 * ds);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += rawK[(i + k + N) % N]; kappa[i] = s / 7; }

  const hw = def.halfWidth, kw = def.kerb, wallOff = hw + kw + def.runoff;
  const edge = (off) => {
    const arr = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { arr[i * 2] = cx[i] + nx[i] * off; arr[i * 2 + 1] = cy[i] + ny[i] * off; }
    return arr;
  };
  const edgeCache = new Map();
  const edgeAt = (o) => { if (!edgeCache.has(o)) edgeCache.set(o, edge(o)); return edgeCache.get(o); };
  const edges = {
    wallL: edge(-wallOff), wallR: edge(wallOff), wallOutL: edge(-wallOff - 24), wallOutR: edge(wallOff + 24),
    kerbL: edge(-(hw + kw)), kerbR: edge(hw + kw), roadL: edge(-hw), roadR: edge(hw),
    centre: edge(0), innerL: edge(-hw + 7), innerR: edge(hw - 7),
  };

  // Racing line: relax towards the straightest path that stays inside the road.
  const lim = hw - 46, off = new Float32Array(N), K = 4;
  for (let it = 0; it < 700; it++) {
    for (let i = 0; i < N; i++) {
      const a = (i + N - K) % N, b = (i + K) % N;
      const mx = (cx[a] + nx[a] * off[a] + cx[b] + nx[b] * off[b]) / 2 - cx[i];
      const my = (cy[a] + ny[a] * off[a] + cy[b] + ny[b] * off[b]) / 2 - cy[i];
      off[i] = clamp(off[i] + (mx * nx[i] + my * ny[i] - off[i]) * 0.45, -lim, lim);
    }
  }
  const lx = new Float32Array(N), ly = new Float32Array(N), lk = new Float32Array(N);
  for (let i = 0; i < N; i++) { lx[i] = cx[i] + nx[i] * off[i]; ly[i] = cy[i] + ny[i] * off[i]; }
  const lang = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; lang[i] = Math.atan2(ly[b] - ly[a], lx[b] - lx[a]); }
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let k = -3; k <= 3; k++) s += Math.abs(angleDiff(lang[(i + k - 3 + 2 * N) % N], lang[(i + k + 3) % N])) / (6 * ds);
    lk[i] = s / 7;
  }

  const track = {
    def, index, N, ds, length, hw, kw, wallOff, runoff: def.runoff,
    cx, cy, tx, ty, nx, ny, kappa, ang, edges, edgeAt, racingLine: { x: lx, y: ly, offset: off, kappa: lk },
    theme: def.theme, name: def.name,
  };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < N; i++) { minX = Math.min(minX, cx[i]); maxX = Math.max(maxX, cx[i]); minY = Math.min(minY, cy[i]); maxY = Math.max(maxY, cy[i]); }
  const pad = wallOff + 700;
  track.bounds = { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };

  /** Position and heading at arclength s (wraps), with a lateral offset (positive = right of travel). */
  track.posAt = (s, lateral = 0) => {
    const f = wrap(s, length) / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    const x = cx[i] + (cx[j] - cx[i]) * t, y = cy[i] + (cy[j] - cy[i]) * t;
    const a = ang[i] + angleDiff(ang[i], ang[j]) * t;
    return { x: x + -Math.sin(a) * lateral, y: y + Math.cos(a) * lateral, a };
  };

  /** Nearest road sample to (x,y); a hint index keeps the search local. Writes into out. */
  track.locate = (x, y, hint, out) => {
    let best = -1, bd = Infinity;
    if (hint >= 0) {
      for (let k = -40; k <= 40; k++) {
        const i = (hint + k + N) % N, dx = x - cx[i], dy = y - cy[i], d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = i; }
      }
    }
    if (best < 0 || bd > (wallOff + 260) * (wallOff + 260)) {
      bd = Infinity;
      for (let i = 0; i < N; i++) {
        const dx = x - cx[i], dy = y - cy[i], d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = i; }
      }
    }
    const dx = x - cx[best], dy = y - cy[best];
    out.idx = best;
    out.along = dx * tx[best] + dy * ty[best];
    out.d = dx * nx[best] + dy * ny[best];
    out.s = best * ds + out.along;
    return out;
  };

  /** Contiguous index ranges of samples within r of (x,y), for culled drawing. */
  track.visibleRuns = (x, y, r) => {
    const runs = [], r2 = r * r;
    let start = -1;
    for (let i = 0; i < N; i++) {
      const dx = cx[i] - x, dy = cy[i] - y, vis = dx * dx + dy * dy < r2;
      if (vis && start < 0) start = i;
      if (!vis && start >= 0) { runs.push([Math.max(0, start - 1), Math.min(N, i + 1)]); start = -1; }
    }
    if (start >= 0) runs.push([Math.max(0, start - 1), N]);
    if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === N) { runs[0][0] = -(N - runs[runs.length - 1][0]); runs.pop(); }
    return runs;
  };

  /** Speed profile along the racing line for a car spec: corner limits, then braking and accel passes. */
  track.speedProfile = (spec) => {
    const v = new Float32Array(N), grip = spec.latGrip * 0.9;
    for (let i = 0; i < N; i++) v[i] = Math.min(spec.vmax * 0.985, Math.sqrt(grip / Math.max(lk[i], 1e-5)));
    const brake = spec.brake * 0.62, accel = spec.power * 0.62, step = ds;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = N * 2 - 1; i >= 0; i--) { const a = i % N, b = (i + 1) % N; v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 2 * brake * step)); }
      for (let i = 0; i < N * 2; i++) { const a = i % N, b = (i + 1) % N; v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * accel * step * (1 - v[a] / spec.vmax * 0.6))); }
    }
    return v;
  };

  const profileCache = {};
  track.profileFor = (spec) => (profileCache[spec.id] ??= track.speedProfile(spec));

  track.minGap = () => {
    // Smallest distance between centreline samples that are far apart along the road (self-overlap check).
    let best = Infinity;
    const skip = Math.ceil((wallOff * 3.5) / ds);
    for (let i = 0; i < N; i += 2) for (let j = i + skip; j < N - skip + i && j < N; j += 2) {
      const d = Math.hypot(cx[i] - cx[j], cy[i] - cy[j]);
      if (d < best) best = d;
    }
    return best;
  };
  track.rng = makeRng(1000 + index * 77);
  return track;
}
export const TRACK_COUNT = TRACK_DEFS.length;
export { TAU };

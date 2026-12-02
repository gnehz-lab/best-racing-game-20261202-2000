// Places the objects that stand around a circuit (lamps, crates, rocks, pines, buttes, grandstands...)
// deterministically for each track, never closer to the road than its walls.
import { makeRng } from './rng.js';

const CELL = 500;

function buildGrid(track) {
  const grid = new Map();
  for (let i = 0; i < track.N; i += 2) {
    const key = Math.floor(track.cx[i] / CELL) + ',' + Math.floor(track.cy[i] / CELL);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(i);
  }
  return grid;
}

/** Distance from (x,y) to the nearest centreline sample (exact for distances under ~CELL). */
function centreDistance(track, grid, x, y) {
  const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  let best = Infinity;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const list = grid.get(gx + dx + ',' + (gy + dy));
    if (!list) continue;
    for (const i of list) best = Math.min(best, Math.hypot(x - track.cx[i], y - track.cy[i]));
  }
  return best;
}

const THEME_RULES = {
  quay: [
    // kind, weight, min distance past the wall, max distance, footprint radius, height
    ['container', 5, 90, 520, 70, 46], ['crate', 6, 70, 420, 34, 30], ['lamp', 0, 0, 0, 8, 80],
    ['boat', 3, 560, 1500, 90, 18], ['buoy', 4, 520, 1700, 14, 20], ['crane', 1, 200, 600, 60, 190], ['billboard', 2, 90, 200, 70, 70],
  ],
  mesa: [
    ['rock', 7, 80, 900, 60, 26], ['cactus', 6, 90, 700, 22, 54], ['butte', 2, 900, 2400, 330, 190], ['bush', 8, 80, 800, 18, 10],
    ['billboard', 1, 90, 200, 70, 70]
  ],
  frost: [
    ['pine', 14, 70, 900, 40, 100], ['rock', 3, 80, 700, 50, 30], ['cabin', 1, 200, 800, 70, 60], ['snowman', 1, 80, 300, 20, 36],
    ['iceblock', 3, 80, 600, 40, 28], ['billboard', 1, 90, 200, 70, 70],
  ],
};

export function buildScenery(track, seed) {
  const rng = makeRng(seed * 977 + track.index * 131 + 17);
  const grid = buildGrid(track);
  const items = [];
  const taken = new Map();
  const free = (x, y, r) => {
    const key = Math.floor(x / 160) + ',' + Math.floor(y / 160);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const list = taken.get((Math.floor(x / 160) + dx) + ',' + (Math.floor(y / 160) + dy));
      if (list) for (const o of list) if (Math.hypot(o.x - x, o.y - y) < o.r + r) return false;
    }
    return key;
  };
  const add = (item) => {
    const key = free(item.x, item.y, item.r);
    if (key === false) return false;
    if (!taken.has(key)) taken.set(key, []);
    taken.get(key).push(item);
    items.push(item);
    return true;
  };
  const wall = track.wallOff + 24;
  const place = (kind, x, y, r, h, extra = {}) => {
    if (centreDistance(track, grid, x, y) < wall + r + 24) return false;
    return add({ kind, x, y, r, h, rot: rng() * Math.PI * 2, v: Math.floor(rng() * 4), size: rng.range(0.8, 1.25), ...extra });
  };

  // Street furniture hugging the walls.
  if (track.theme === 'quay') {
    for (let i = 0; i < track.N; i += 15) for (const side of [-1, 1]) {
      const p = track.posAt(i * track.ds, side * (wall + 22));
      add({ kind: 'lamp', x: p.x, y: p.y, r: 8, h: 80, rot: p.a, v: 0, size: 1, side });
    }
  } else if (track.theme === 'frost') {
    for (let i = 7; i < track.N; i += 22) for (const side of [-1, 1]) {
      const p = track.posAt(i * track.ds, side * (wall + 20));
      add({ kind: 'post', x: p.x, y: p.y, r: 6, h: 34, rot: p.a, v: 0, size: 1 });
    }
  }
  // Sponsor boards along the start straight.
  for (const side of [-1, 1]) for (let k = -6; k <= 5; k++) {
    if (k === 0) continue;
    const p = track.posAt(k * 190, side * (wall + 12));
    add({ kind: 'board', x: p.x, y: p.y, r: 10, h: 18, rot: p.a, v: (k + 8 + (side > 0 ? 3 : 0)) % 5, size: 1 });
  }
  // Grandstands on the outside of the start straight, on whichever side has room.
  for (const side of [1, -1]) {
    let placed = 0;
    for (let k = 0; k < 3; k++) {
      const s = -420 + k * 520;
      const p = track.posAt(s, side * (wall + 150));
      const corners = [[-210, 0], [210, 0]].map(([along, d]) => track.posAt(s + along, side * (wall + 190 + d)));
      if (corners.every((q) => centreDistance(track, grid, q.x, q.y) > wall + 110) && centreDistance(track, grid, p.x, p.y) > wall + 100) {
        items.push({ kind: 'stand', x: p.x, y: p.y, r: 0, h: 52, rot: p.a, v: k, size: 1, side });
        placed++;
      }
    }
    if (placed) break;
  }

  // Randomly scattered scenery with a per-theme mix.
  const rules = THEME_RULES[track.theme].filter((r) => r[1] > 0);
  const total = rules.reduce((a, r) => a + r[1], 0);
  let guard = 0;
  const target = track.theme === 'frost' ? 900 : 640;
  while (items.length < target && guard++ < 60000) {
    let pick = rng() * total, rule = rules[0];
    for (const r of rules) { pick -= r[1]; if (pick <= 0) { rule = r; break; } }
    const [kind, , dmin, dmax, r, h] = rule;
    const i = Math.floor(rng() * track.N), side = rng.sign();
    const d = track.wallOff + 24 + dmin + rng() * (dmax - dmin);
    const x = track.cx[i] + track.nx[i] * side * d + rng.range(-60, 60), y = track.cy[i] + track.ny[i] * side * d + rng.range(-60, 60);
    place(kind, x, y, r * 1, h, { a: track.ang[i] });
  }
  return items;
}

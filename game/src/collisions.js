// Walls and car-to-car contact. Cars are two circles each (nose and tail); walls are the outer edge
// of the run-off strip. Hits push the car back, bounce it, spin it a little and throw sparks.
import { clamp } from './mathx.js';

function spin(car, px, py, fx, fy) {
  const rx = px - car.x, ry = py - car.y;
  car.w = clamp(car.w + ((rx * fy - ry * fx) * 2.1e-4) / car.spec.mass, -5, 5);
}

export function resolveWalls(car, track, fx, events) {
  const off = car.spec.length * 0.27, r = car.spec.radius;
  const c = Math.cos(car.a), s = Math.sin(car.a);
  const lim = track.wallOff - r;
  for (const sgn of [1, -1]) {
    const px = car.x + c * off * sgn, py = car.y + s * off * sgn;
    const loc = track.locate(px, py, car.loc.idx, car.tmp);
    const ad = Math.abs(loc.d);
    if (ad <= lim) continue;
    const side = Math.sign(loc.d), i = loc.idx;
    const nox = track.nx[i] * side, noy = track.ny[i] * side;      // points out of the track, at the wall
    const pen = ad - lim;
    car.x -= nox * pen; car.y -= noy * pen;
    const vn = car.vx * nox + car.vy * noy;
    const tvx = car.vx - vn * nox, tvy = car.vy - vn * noy;
    const tSpeed = Math.hypot(tvx, tvy);
    if (vn > 0) {
      const bounce = 1.28;
      car.vx -= bounce * vn * nox; car.vy -= bounce * vn * noy;
      spin(car, px, py, -nox * vn, -noy * vn);
      if (vn > 90) { car.hitFlash = 0.25; events.push({ type: 'wall', car, power: clamp(vn / 400, 0.1, 1) }); }
    }
    const k = 1 - Math.min(0.5, 0.014 + vn * 0.00012);     // scraping the wall scrubs speed
    car.vx *= k; car.vy *= k;
    car.scrape = 1;
    if (fx && (tSpeed > 80 || vn > 60)) {
      const n = Math.min(6, 1 + Math.floor((tSpeed + vn * 2) / 160));
      fx.sparks(px + nox * r, py + noy * r, tvx * 0.6, tvy * 0.6, nox, noy, n);
    }
  }
}

export function resolveCars(cars, fx, events) {
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const reach = a.spec.length * 0.5 + b.spec.length * 0.5;
      if (dx * dx + dy * dy > reach * reach) continue;
      const ac = Math.cos(a.a), as = Math.sin(a.a), bc = Math.cos(b.a), bs = Math.sin(b.a);
      const oa = a.spec.length * 0.27, ob = b.spec.length * 0.27;
      for (const sa of [1, -1]) for (const sb of [1, -1]) {
        const ax = a.x + ac * oa * sa, ay = a.y + as * oa * sa, bx = b.x + bc * ob * sb, by = b.y + bs * ob * sb;
        let nx = bx - ax, ny = by - ay;
        let d = Math.hypot(nx, ny);
        const min = a.spec.radius + b.spec.radius;
        if (d >= min) continue;
        if (d < 1e-3) { nx = 1; ny = 0; d = 1; } else { nx /= d; ny /= d; }
        const pen = min - d, ma = a.spec.mass, mb = b.spec.mass, tot = ma + mb;
        a.x -= nx * pen * (mb / tot); a.y -= ny * pen * (mb / tot);
        b.x += nx * pen * (ma / tot); b.y += ny * pen * (ma / tot);
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const j2 = (1.3 * rel) / (1 / ma + 1 / mb);
          a.vx -= (j2 / ma) * nx; a.vy -= (j2 / ma) * ny;
          b.vx += (j2 / mb) * nx; b.vy += (j2 / mb) * ny;
          spin(a, ax, ay, -nx * rel * ma, -ny * rel * ma);
          spin(b, bx, by, nx * rel * mb, ny * rel * mb);
          if (rel > 70) {
            a.hitFlash = b.hitFlash = 0.2;
            events.push({ type: 'bump', car: a, other: b, power: clamp(rel / 350, 0.1, 1) });
            if (fx) fx.sparks((ax + bx) / 2, (ay + by) / 2, (a.vx + b.vx) * 0.3, (a.vy + b.vy) * 0.3, -nx, -ny, 1 + Math.floor(rel / 120));
          }
        }
      }
    }
  }
}

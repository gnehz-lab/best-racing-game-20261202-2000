// Particles (tyre smoke, dust, sparks) and the persistent skid-mark layer. Uses its own seeded RNG so
// that replays and screenshots are identical.
import { makeRng } from './rng.js';

const SKID_SCALE = 0.5;
const MAX_PARTICLES = 700;

export function createEffects(track, seed) {
  const rng = makeRng(seed * 31 + 7);
  const b = track.bounds;
  const skidCanvas = document.createElement('canvas');
  skidCanvas.width = Math.ceil((b.maxX - b.minX) * SKID_SCALE);
  skidCanvas.height = Math.ceil((b.maxY - b.minY) * SKID_SCALE);
  const sk = skidCanvas.getContext('2d');
  sk.lineCap = 'round';
  const smoke = [], sparkList = [];

  const fx = {
    smoke, sparkList, skidCanvas, skidScale: SKID_SCALE, bounds: b,
    clearSkids() { sk.clearRect(0, 0, skidCanvas.width, skidCanvas.height); },
    /** Draw one skid segment (world coordinates). */
    skid(x0, y0, x1, y1, alpha, width) {
      sk.strokeStyle = `rgba(6,6,10,${alpha})`;
      sk.lineWidth = width * SKID_SCALE;
      sk.beginPath();
      sk.moveTo((x0 - b.minX) * SKID_SCALE, (y0 - b.minY) * SKID_SCALE);
      sk.lineTo((x1 - b.minX) * SKID_SCALE, (y1 - b.minY) * SKID_SCALE);
      sk.stroke();
    },
    addSmoke(x, y, vx, vy, size, life, tone) {
      if (smoke.length >= MAX_PARTICLES) smoke.shift();
      smoke.push({ x, y, vx, vy, r: size, grow: rng.range(30, 60), age: 0, life, tone });
    },
    sparks(x, y, vx, vy, nx, ny, count) {
      for (let i = 0; i < count; i++) {
        if (sparkList.length > 260) sparkList.shift();
        const sp = rng.range(160, 520), ang = Math.atan2(vy, vx) + rng.range(-0.8, 0.8);
        sparkList.push({
          x, y, vx: Math.cos(ang) * sp * 0.6 - nx * rng.range(20, 160), vy: Math.sin(ang) * sp * 0.6 - ny * rng.range(20, 160),
          age: 0, life: rng.range(0.18, 0.5),
        });
      }
    },
    update(dt) {
      for (let i = smoke.length - 1; i >= 0; i--) {
        const p = smoke[i];
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt;
        p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt;
        if (p.age >= p.life) smoke.splice(i, 1);
      }
      for (let i = sparkList.length - 1; i >= 0; i--) {
        const p = sparkList[i];
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.4 * dt; p.vy *= 1 - 2.4 * dt;
        if (p.age >= p.life) sparkList.splice(i, 1);
      }
    },
    rng,
  };
  return fx;
}

/** Per-tick wheel effects for one car: smoke and skid marks from the rear tyres, dust off-road. */
export function emitWheelEffects(car, fx, tick) {
  const c = Math.cos(car.a), s = Math.sin(car.a);
  const back = -car.spec.length * 0.3, half = car.spec.width * 0.4;
  const spots = [[back, -half], [back, half]];
  const sliding = car.slip > 0.22 && car.surface !== 'off';
  for (let k = 0; k < 2; k++) {
    const wx = car.x + c * spots[k][0] - s * spots[k][1], wy = car.y + s * spots[k][0] + c * spots[k][1];
    const prev = car.wheelPrev[k];
    if (sliding && prev) fx.skid(prev[0], prev[1], wx, wy, 0.3 + 0.5 * car.slip, 9);
    car.wheelPrev[k] = sliding ? [wx, wy] : null;
    if ((tick % 2 === 0 || car.slip > 0.6) && (sliding || (car.surface === 'off' && car.speed > 120))) {
      const dust = car.surface === 'off';
      const n = dust ? 0.5 : car.slip;
      if (fx.rng() < 0.45 + n * 0.5) {
        fx.addSmoke(wx + fx.rng.range(-4, 4), wy + fx.rng.range(-4, 4), car.vx * 0.12 + fx.rng.range(-26, 26), car.vy * 0.12 + fx.rng.range(-26, 26),
          fx.rng.range(15, 25) * (dust ? 1.1 : 1), fx.rng.range(0.9, 1.7) * (0.7 + n * 0.6), dust ? 'dust' : 'smoke');
      }
    }
  }
}

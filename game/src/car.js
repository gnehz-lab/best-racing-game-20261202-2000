// Car state: everything a car remembers between physics steps (position, velocity, timing, effects).
import { CARS } from './config.js';

export function createCar({ specIndex, liveryIndex, name, isPlayer, number }) {
  const spec = CARS[specIndex];
  const [body, accent] = spec.liveries[liveryIndex % spec.liveries.length];
  return {
    spec, specIndex, name, isPlayer, number, body, accent,
    x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0,
    steer: 0, ctrl: { steer: 0, throttle: 0, brake: 0, hb: false },
    fwd: 0, lat: 0, speed: 0, slip: 0, surface: 'road', draft: 0,
    rpm: 0.2, gear: 1, braking: false, scrape: 0, hitFlash: 0,
    loc: { idx: -1, s: 0, d: 0, along: 0 }, tmp: { idx: -1, s: 0, d: 0, along: 0 },
    prog: 0, sPrev: 0, lapIndex: -1, lapStart: 0, lapTimes: [], bestLap: null, lastLap: null,
    finished: false, finishTime: null, place: 1, markerT: [],
    wheelPrev: [null, null], stuck: 0, wrongWay: 0, skin: 0,
  };
}

export function placeCar(car, track, s, lateral) {
  const p = track.posAt(s, lateral);
  car.x = p.x; car.y = p.y; car.a = p.a;
  car.vx = car.vy = car.w = 0; car.steer = 0; car.speed = car.fwd = car.lat = 0;
  car.loc.idx = -1;
  track.locate(car.x, car.y, -1, car.loc);
  car.sPrev = car.loc.s;
  car.wheelPrev = [null, null];
}

/** Gear and engine revs for the sound and the HUD, from road speed and throttle. */
export function updateEngine(car, dt) {
  const frac = Math.min(1, Math.abs(car.fwd) / car.spec.vmax);
  const edges = [0.2, 0.37, 0.53, 0.68, 0.83, 1.0001];
  let g = 0;
  while (frac > edges[g]) g++;
  const lo = g === 0 ? 0 : edges[g - 1];
  const within = (frac - lo) / (edges[g] - lo);
  const target = 0.24 + 0.76 * Math.pow(Math.min(1, within), 0.85);
  const want = target * (0.8 + 0.2 * car.ctrl.throttle);
  const rate = want > car.rpm ? 9 : 5;
  car.rpm += (want - car.rpm) * Math.min(1, rate * dt);
  car.gear = g + 1;
}

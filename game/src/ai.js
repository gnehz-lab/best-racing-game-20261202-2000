// Rival drivers: follow the precomputed racing line at the speed the corner allows, make room
// around slower cars, and stretch or shrink their pace a little to keep the field together.
import { angleDiff, clamp } from './mathx.js';

export function createDriver(car, track, { skill, bias, seedOffset }) {
  return { skill, bias, avoid: 0, lookPhase: seedOffset, profile: track.profileFor(car.spec) };
}

/** Sets car.ctrl from the track ahead. `rubber` is a speed multiplier from the race. */
export function driveCar(car, driver, track, cars, rubber, dt, opts = {}) {
  const { N, ds, racingLine: rl } = track;
  const spec = car.spec;
  const idx = car.loc.idx < 0 ? 0 : car.loc.idx;
  const speed = Math.max(car.fwd, 0);

  // Make room: nudge sideways when a slower car sits just ahead in the same lane.
  let wantAvoid = 0;
  for (const o of cars) {
    if (o === car || o.finished) continue;
    let ahead = o.loc.s - car.loc.s;
    if (ahead < -track.length / 2) ahead += track.length;
    if (ahead > track.length / 2) ahead -= track.length;
    if (ahead < 20 || ahead > 190 + speed * 0.12) continue;
    const gap = o.loc.d - car.loc.d;
    if (Math.abs(gap) > spec.width + 34) continue;
    const roomLeft = track.hw - 40 + car.loc.d, roomRight = track.hw - 40 - car.loc.d;
    wantAvoid = gap > 0 ? -Math.min(95, roomLeft) : Math.min(95, roomRight);
    if (Math.abs(gap) < 8) wantAvoid = roomLeft > roomRight ? -75 : 75;
  }
  driver.avoid += (wantAvoid - driver.avoid) * Math.min(1, 2.6 * dt);

  // Steering: pure pursuit towards a point on the racing line.
  const look = 66 + speed * 0.27;
  const ti = (idx + Math.max(1, Math.round(look / ds))) % N;
  const lateral = clamp(rl.offset[ti] + driver.bias + driver.avoid, -(track.hw - 38), track.hw - 38);
  const tx = track.cx[ti] + track.nx[ti] * lateral, ty = track.cy[ti] + track.ny[ti] * lateral;
  const err = angleDiff(car.a, Math.atan2(ty - car.y, tx - car.x));
  const need = Math.atan((2 * spec.wheelbase * Math.sin(err)) / Math.max(look, 40));
  const maxDelta = spec.maxSteer / (1 + Math.pow(Math.abs(car.fwd) / spec.steerFalloff, 1.6));
  let steer = clamp(need / Math.max(maxDelta, 0.02), -1, 1);
  if (car.fwd < 40 && Math.abs(err) > 1.6) steer = Math.sign(err) * 1;

  // Pace: the speed profile already contains braking zones.
  const pi = (idx + Math.round((speed * 0.1) / ds)) % N;
  const vt = driver.profile[pi] * driver.skill * rubber * (opts.pace ?? 1);
  const diff = speed - vt;
  let throttle = 0, brake = 0;
  if (diff < -6) throttle = 1;
  else if (diff > 14) brake = clamp(diff / 70, 0.35, 1);
  else throttle = clamp(0.55 - diff / 40, 0.2, 0.8);
  // Slid wide or facing the wrong way: stop and turn back.
  if (Math.abs(err) > 1.9 && car.speed < 140) { throttle = 0; brake = 1; steer = -Math.sign(err); }
  car.ctrl.steer = steer; car.ctrl.throttle = throttle; car.ctrl.brake = brake;
  // Screenshot autopilot only: tap the handbrake on fast bends in short pulses so the car visibly slides.
  let hb = false;
  if (opts.showDrift) {
    driver.hbClock = (driver.hbClock || 0) + dt;
    hb = Math.abs(track.kappa[idx]) > 1 / 1500 && speed > 380 && driver.hbClock % 1.1 < 0.32;
  }
  car.ctrl.hb = hb;
}

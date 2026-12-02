// Arcade vehicle dynamics. The car turns like a bicycle model, but sideways grip is capped, so
// pushing too hard (or yanking the handbrake) lets the tail slide and bleeds speed.
import { angleDiff, approach, clamp } from './mathx.js';

const REVERSE_MAX = 230;

export function stepCar(car, dt, track, locked) {
  const { spec, ctrl } = car;
  const c = Math.cos(car.a), s = Math.sin(car.a);
  let fwd = car.vx * c + car.vy * s;
  let lat = -car.vx * s + car.vy * c;

  // Surface under the car.
  track.locate(car.x, car.y, car.loc.idx, car.loc);
  const ad = Math.abs(car.loc.d);
  car.surface = ad <= track.hw ? 'road' : ad <= track.hw + track.kw ? 'kerb' : 'off';
  const off = car.surface === 'off';
  const gripMul = off ? 0.55 : 1;

  const throttle = locked ? 0 : ctrl.throttle, brake = locked ? 0 : ctrl.brake, hb = locked ? true : ctrl.hb;
  // Steering ramps up and relaxes, like a keyboard-friendly wheel.
  const target = locked ? 0 : ctrl.steer;
  const rate = target === 0 || Math.sign(target) !== Math.sign(car.steer) ? 9 : 5.6;
  car.steer = approach(car.steer, target, rate * dt);

  // Engine, brakes, drag.
  const vmax = spec.vmax * (off ? 0.55 : 1) * (1 + 0.035 * car.draft) * (car.speedMul || 1);
  let acc = 0;
  car.braking = false;
  if (throttle > 0) {
    if (fwd > -8) acc += spec.power * throttle * (off ? 0.6 : 1) * (1 + 0.1 * car.draft) * Math.max(0, 1 - Math.pow(Math.max(fwd, 0) / vmax, 2.2));
    else acc += spec.brake * 0.8;
  }
  if (brake > 0) {
    if (fwd > 14) { acc -= spec.brake * brake; car.braking = true; }
    else if (fwd > -REVERSE_MAX) acc -= spec.power * 0.45 * brake;
  }
  const coast = 55 + 0.22 * Math.abs(fwd) + (off ? 1.7 * Math.abs(fwd) : 0);
  if (fwd !== 0) acc -= Math.sign(fwd) * Math.min(coast, Math.abs(fwd) / dt);
  fwd += acc * dt;

  // Tyre grip: lateral speed is bled off up to a cap that shrinks under braking and handbrake.
  const brakeUse = brake > 0 && fwd > 14 ? brake : 0;
  let cap = spec.latGrip * gripMul * (1 - 0.4 * brakeUse - 0.12 * throttle);
  if (hb) cap *= spec.hbGrip;
  cap *= dt;
  lat -= clamp(lat, -cap, cap);

  // Steering: heading rotates; the slip angle then pulls the nose back towards the direction of travel.
  const speedAbs = Math.abs(fwd);
  const delta = (car.steer * spec.maxSteer) / (1 + Math.pow(speedAbs / spec.steerFalloff, 1.6));
  let wTarget = (fwd * Math.tan(delta)) / spec.wheelbase;
  if (hb && speedAbs > 120) wTarget *= 1.18;
  const beta = Math.atan2(lat, Math.max(Math.abs(fwd), 60)) * Math.sign(fwd || 1);
  // Steering further into an already large slide is blunted, so a drift is held rather than a spin.
  if (Math.sign(beta) === -Math.sign(wTarget)) wTarget *= 1 - 0.7 * clamp((Math.abs(beta) - 0.3) / 0.7, 0, 1);
  car.w += (wTarget - car.w) * Math.min(1, 11 * dt);
  car.w += spec.align * 5 * beta * dt * clamp(speedAbs / 160, 0, 1) * (hb ? 0.35 : 1);
  car.w = clamp(car.w, -5.5, 5.5);

  car.vx = c * fwd - s * lat;
  car.vy = s * fwd + c * lat;
  car.a += car.w * dt;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  car.fwd = fwd; car.lat = lat;
  car.speed = Math.hypot(car.vx, car.vy);
  // How hard the tyres are working: drives smoke, skid marks and squeal.
  let slip = clamp((Math.abs(lat) - 60) / 200, 0, 1);
  if (hb && speedAbs > 160) slip = Math.max(slip, 0.7);
  if (brakeUse > 0.9 && fwd > 330) slip = Math.max(slip, 0.35);
  if (throttle > 0.9 && fwd > 5 && fwd < 140 && !locked) slip = Math.max(slip, 0.45);
  car.slip = slip;
  if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);
  car.scrape = Math.max(0, car.scrape - dt * 6);
}

/** Heading error of the car's velocity versus the road direction (for the wrong-way warning). */
export function headingVsRoad(car, track) {
  const i = car.loc.idx < 0 ? 0 : car.loc.idx;
  return Math.abs(angleDiff(car.a, track.ang[i]));
}

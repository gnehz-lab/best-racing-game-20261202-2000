// Chase camera: leads the car in its direction of travel, zooms out with speed, and shakes on impacts.
import { SIM_DT } from './config.js';
import { clamp, lerp } from './mathx.js';

export function createCamera(car) {
  return { x: car.x, y: car.y, zf: 0, shake: 0, shakeX: 0, shakeY: 0, phase: 0 };
}

/** Advance once per physics step so the camera path is identical in replays and screenshots. */
export function updateCamera(cam, car, raceActive) {
  const dt = SIM_DT;
  const lead = 0.33;
  const tx = car.x + car.vx * lead, ty = car.y + car.vy * lead;
  const k = Math.min(1, 6.5 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const zt = clamp(car.speed / 680, 0, 1);
  cam.zf += (zt - cam.zf) * Math.min(1, 1.8 * dt);
  cam.shake = Math.max(0, cam.shake - dt * 3.2);
  cam.phase += dt * 60;
  const amp = cam.shake * 14 + (raceActive ? Math.max(0, car.speed / 700 - 0.7) * 1.2 : 0);
  cam.shakeX = Math.sin(cam.phase * 1.7) * amp;
  cam.shakeY = Math.cos(cam.phase * 2.3) * amp;
}

export function bumpCamera(cam, power) { cam.shake = Math.max(cam.shake, power); }

/** Pixels per world unit for a canvas of the given CSS size. */
export function viewZoom(cam, w, h) {
  const visible = lerp(1180, 1950, cam.zf);
  return Math.min(w / visible, h / (visible * 0.5625));
}

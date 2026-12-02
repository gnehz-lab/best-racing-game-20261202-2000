// Composes one frame of the race world: ground -> road -> skids -> cars -> scenery -> effects -> vignette.
import { THEMES } from './config.js';
import { viewZoom } from './camera.js';
import { drawGround, drawRoad, drawSkids, drawStartLine, drawWalls } from './render-track.js';
import { drawGantry, drawGantryShadow, drawItemShadows, drawItems } from './render-scenery.js';
import { drawCar, drawCarShadow, drawNameTag } from './render-cars.js';
import { drawSmoke, drawSparks, drawSpeedStreaks, drawVignette, drawWeather } from './render-fx.js';

export function themeFor(track) {
  return { name: track.theme, ...THEMES[track.theme] };
}

/** Renders the world for the given camera into ctx (canvas CSS size W x H, device pixel ratio dpr). */
export function renderWorld(ctx, { W, H, dpr, race, cam, theme, patterns, fx, scenery, time, focus }) {
  const track = race.track;
  const zoom = viewZoom(cam, W, H);
  const cx = cam.x + cam.shakeX, cy = cam.y + cam.shakeY;
  const x0 = cx - W / 2 / zoom, y0 = cy - H / 2 / zoom, x1 = cx + W / 2 / zoom, y1 = cy + H / 2 / zoom;
  const radius = Math.hypot(W, H) / 2 / zoom + track.wallOff + 500;
  const runs = track.visibleRuns(cx, cy, radius);
  const worldCam = { x: cx, y: cy };
  const view = { W, H, zoom, cam: worldCam, world: { x0, y0, x1, y1, runs, cam: worldCam } };

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.ground[0]; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (W / 2 - cx * zoom), dpr * (H / 2 - cy * zoom));

  drawGround(ctx, view, track, theme, patterns);
  drawItemShadows(ctx, view, scenery, theme);
  drawWalls(ctx, view, track, theme);
  drawRoad(ctx, view, track, theme, patterns);
  drawStartLine(ctx, track, theme);
  drawSkids(ctx, view, fx);
  drawGantryShadow(ctx, track, theme);
  for (const car of race.cars) drawCarShadow(ctx, car, theme);
  drawSmoke(ctx, fx, patterns);
  // Cars back to front by screen y keeps overlaps believable.
  const order = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of order) drawCar(ctx, car, theme, patterns, theme.night);
  drawSparks(ctx, fx, patterns);
  drawItems(ctx, view, scenery, theme, patterns, time);
  drawGantry(ctx, view, track, theme, race);

  // Screen space overlays.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawWeather(ctx, view, theme, time);
  if (focus) drawSpeedStreaks(ctx, view, focus, theme);
  drawVignette(ctx, W, H, theme, focus ? Math.min(1, focus.speed / 700) : 0);
  for (const car of race.cars) {
    const sx = (car.x - cx) * zoom + W / 2, sy = (car.y - cy) * zoom + H / 2;
    if (!race.attract && sx > -60 && sx < W + 60 && sy > -60 && sy < H + 60) drawNameTag(ctx, car, sx, sy, zoom, car === race.player && !race.attract, theme.accent);
  }
  return view;
}

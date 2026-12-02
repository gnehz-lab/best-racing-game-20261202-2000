// Screen and world effects: tyre smoke, sparks, speed streaks, weather and the vignette.

export function drawSmoke(ctx, fx, P) {
  for (const p of fx.smoke) {
    const k = 1 - p.age / p.life;
    const a = Math.pow(k, 1.1) * (p.tone === 'dust' ? 0.5 : 0.7);
    ctx.globalAlpha = a;
    ctx.drawImage(p.tone === 'dust' ? P.dust : P.smoke, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
}

export function drawSparks(ctx, fx, P) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const p of fx.sparkList) {
    const k = 1 - p.age / p.life;
    ctx.strokeStyle = `rgba(255,${Math.floor(150 + 90 * k)},${Math.floor(60 + 60 * k)},${k})`;
    ctx.lineWidth = 2.6 * k + 0.8;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
    ctx.globalAlpha = k * 0.7; ctx.drawImage(P.sparkGlow, p.x - 10, p.y - 10, 20, 20);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
}

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (v, n) => ((v % n) + n) % n;

/**
 * Motion streaks along the direction of travel, anchored to the world so they slide past, and weighted
 * towards the screen edges (and fading out towards the middle) so they read in a still frame without
 * covering the road around the car.
 */
export function drawSpeedStreaks(ctx, view, car, theme) {
  const { W, H, zoom, cam } = view;
  const frac = Math.min(1, car.speed / 700);
  if (frac < 0.3) return;
  const power = Math.min(1, (frac - 0.3) / 0.6);
  const vx = car.vx / (car.speed || 1), vy = car.vy / (car.speed || 1);
  ctx.save();
  ctx.lineCap = 'round';
  const col = theme.night ? '200,230,255' : '255,255,255';
  for (let k = 0; k < 110; k++) {
    const layer = 0.9 + hash(k * 3.1) * 1.0;
    const sx = wrap(hash(k) * W - cam.x * zoom * layer, W), sy = wrap(hash(k + 91) * H - cam.y * zoom * layer, H);
    // 0 in the middle of the screen, 1 at the edges (elliptical so the wide sides count more than the top).
    const nx = (sx / W - 0.5) * 2, ny = (sy / H - 0.5) * 2;
    const edge = Math.min(1, Math.max(0, (Math.hypot(nx * 0.95, ny * 1.05) - 0.5) / 0.5));
    if (edge < 0.08) continue;
    const len = (30 + 200 * power) * layer * (0.55 + hash(k + 7) * 0.9);
    const a = (0.06 + 0.3 * power) * edge * (0.55 + hash(k + 33) * 0.45);
    ctx.strokeStyle = `rgba(${col},${a * 0.45})`; ctx.lineWidth = 3 + layer * 2.2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - vx * len, sy - vy * len); ctx.stroke();
    ctx.strokeStyle = `rgba(${col},${a})`; ctx.lineWidth = 1 + layer * 0.9;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - vx * len, sy - vy * len); ctx.stroke();
  }
  ctx.restore();
}

export function drawWeather(ctx, view, theme, time) {
  const { W, H, zoom, cam } = view;
  if (theme.weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 130; k++) {
      const layer = 0.4 + hash(k * 1.7) * 1.1;
      const sx = wrap(hash(k) * W + Math.sin(time * 0.8 + k) * 18 * layer - cam.x * zoom * layer * 0.5, W);
      const sy = wrap(hash(k + 50) * H + time * 46 * layer - cam.y * zoom * layer * 0.5, H);
      ctx.beginPath(); ctx.arc(sx, sy, 0.9 + layer * 1.1, 0, 6.3); ctx.fill();
    }
  } else if (theme.weather === 'dust') {
    ctx.strokeStyle = 'rgba(255,230,180,0.18)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 34; k++) {
      const layer = 0.6 + hash(k) * 0.9;
      const sx = wrap(hash(k + 3) * W + time * 90 * layer - cam.x * zoom * layer * 0.6, W), sy = wrap(hash(k + 8) * H - cam.y * zoom * layer * 0.6, H);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 26 * layer, sy + 3); ctx.stroke();
    }
  } else if (theme.weather === 'mist') {
    ctx.fillStyle = 'rgba(150,210,255,0.5)';
    for (let k = 0; k < 40; k++) {
      const layer = 0.5 + hash(k * 2.3) * 0.7;
      const sx = wrap(hash(k) * W - cam.x * zoom * layer * 0.6, W), sy = wrap(hash(k + 20) * H - cam.y * zoom * layer * 0.6, H);
      ctx.globalAlpha = 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(time * 2 + k));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

let vignetteCache = null;
export function drawVignette(ctx, W, H, theme, speedFrac) {
  if (!vignetteCache || vignetteCache.W !== W || vignetteCache.H !== H || vignetteCache.color !== theme.vignette) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, theme.vignette);
    vignetteCache = { W, H, color: theme.vignette, g };
  }
  ctx.fillStyle = theme.tint; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.75 + 0.25 * speedFrac;
  ctx.fillStyle = vignetteCache.g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

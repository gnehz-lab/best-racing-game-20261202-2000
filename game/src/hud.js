// The racing HUD. Everything lives on the screen edges so the road in the middle stays clear:
// position and lap top-left, standings below, circuit map top-right, lap times bottom-left, speedometer bottom-right.
import { KMH_PER_UNIT } from './config.js';
import { formatGap, formatTime } from './mathx.js';
import { FONT, driverChip, panel, text, textFit, textShadow, uiScale } from './ui.js';

const minimapCache = new Map();

function minimapPath(track, w, h) {
  const key = track.index + ':' + w + 'x' + h;
  if (minimapCache.has(key)) return minimapCache.get(key);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < track.N; i++) { minX = Math.min(minX, track.cx[i]); maxX = Math.max(maxX, track.cx[i]); minY = Math.min(minY, track.cy[i]); maxY = Math.max(maxY, track.cy[i]); }
  const k = Math.min(w / (maxX - minX), h / (maxY - minY));
  const ox = (w - (maxX - minX) * k) / 2 - minX * k, oy = (h - (maxY - minY) * k) / 2 - minY * k;
  const path = new Path2D();
  for (let i = 0; i <= track.N; i += 3) {
    const j = i % track.N, x = track.cx[j] * k + ox, y = track.cy[j] * k + oy;
    if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
  }
  path.closePath();
  const res = { path, k, ox, oy };
  minimapCache.set(key, res);
  return res;
}

/** Circuit outline with a dot per car. Also used by the menu's track cards. */
export function drawMinimap(ctx, track, x, y, w, h, race, accent, lineScale = 1) {
  const m = minimapPath(track, w, h);
  ctx.save(); ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 9 * lineScale; ctx.stroke(m.path);
  ctx.strokeStyle = '#8f9ab8'; ctx.lineWidth = 6 * lineScale; ctx.stroke(m.path);
  ctx.strokeStyle = '#e9eeff'; ctx.lineWidth = 3 * lineScale; ctx.stroke(m.path);
  const p0 = track.posAt(0, 0), sx = p0.x * m.k + m.ox, sy = p0.y * m.k + m.oy;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(p0.a);
  ctx.fillStyle = '#fff'; ctx.fillRect(-2.5 * lineScale, -9 * lineScale, 5 * lineScale, 18 * lineScale);
  ctx.fillStyle = '#111'; ctx.fillRect(-2.5 * lineScale, -9 * lineScale, 5 * lineScale, 6 * lineScale); ctx.fillRect(-2.5 * lineScale, 3 * lineScale, 5 * lineScale, 6 * lineScale);
  ctx.restore();
  if (race) {
    const order = [...race.cars].sort((a, b) => (a === race.player) - (b === race.player));
    for (const c of order) {
      const px = c.x * m.k + m.ox, py = c.y * m.k + m.oy;
      const me = c === race.player && !race.attract;
      ctx.beginPath(); ctx.arc(px, py, (me ? 6.5 : 4.5) * lineScale, 0, 6.3);
      ctx.fillStyle = c.body; ctx.fill();
      ctx.lineWidth = me ? 2.5 : 1.5; ctx.strokeStyle = me ? '#ffffff' : '#0b0e1a'; ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, (me ? 2.6 : 1.8) * lineScale, 0, 6.3); ctx.fillStyle = c.accent; ctx.fill();
    }
  }
  ctx.restore();
}

function drawPositionBlock(ctx, u, race, accent) {
  const p = race.player, x = 22 * u, y = 20 * u;
  panel(ctx, x, y, 250 * u, 104 * u, { accent });
  textShadow(ctx, 'P' + p.place, x + 26 * u, y + 66 * u, 66 * u, '#ffffff', 'left', 900, true);
  const wP = (() => { ctx.font = `italic 900 ${66 * u}px ${FONT}`; return ctx.measureText('P' + p.place).width; })();
  text(ctx, '/' + race.cars.length, x + 30 * u + wP, y + 66 * u, 30 * u, 'rgba(255,255,255,0.62)', 'left', 800, true);
  const lap = Math.min(race.laps, Math.max(1, p.lapIndex + 1));
  text(ctx, 'LAP', x + 28 * u, y + 94 * u, 15 * u, accent, 'left', 800);
  text(ctx, `${lap}/${race.laps}`, x + 68 * u, y + 94 * u, 26 * u, '#fff', 'left', 900);
}

function drawStandings(ctx, u, race, accent) {
  const x = 22 * u, y = 134 * u, rowH = 26 * u, w = 214 * u;
  panel(ctx, x, y, w, rowH * race.cars.length + 10 * u, { accent, alpha: 0.8, bar: false, skew: 8 });
  const leader = race.standings[0];
  race.standings.forEach((c, i) => {
    const ry = y + 6 * u + i * rowH, me = c === race.player;
    if (me) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x + 12 * u, ry, w - 28 * u, rowH - 2 * u); }
    text(ctx, String(i + 1), x + 24 * u, ry + 18 * u, 15 * u, me ? accent : '#fff', 'center', 900);
    driverChip(ctx, x + 36 * u, ry + 4 * u, 12 * u, 16 * u, c);
    text(ctx, me ? 'YOU' : c.name, x + 56 * u, ry + 18 * u, 15 * u, me ? '#ffffff' : '#dfe5f7', 'left', me ? 900 : 700);
    let gapText = '';
    if (i === 0) gapText = 'LEADER';
    else if (c.finished) gapText = formatGap(c.finishTime - leader.finishTime);
    else {
      const g = race.gapBetween(c, leader);
      gapText = g == null ? '' : '+' + g.toFixed(1);
    }
    text(ctx, gapText, x + w - 22 * u, ry + 18 * u, 13 * u, i === 0 ? accent : 'rgba(255,255,255,0.7)', 'right', 700);
  });
}

function drawMiniPanel(ctx, W, u, race, theme, time) {
  const w = 262 * u, h = 196 * u, x = W - w - 22 * u, y = 20 * u;
  panel(ctx, x, y, w, h, { accent: theme.accent2, bar: false, skew: 10 });
  text(ctx, race.track.name, x + 22 * u, y + 24 * u, 14 * u, '#fff', 'left', 900);
  text(ctx, 'CIRCUIT MAP', x + w - 22 * u, y + 24 * u, 11 * u, 'rgba(255,255,255,0.5)', 'right', 700);
  drawMinimap(ctx, race.track, x + 18 * u, y + 34 * u, w - 36 * u, h - 46 * u, race, theme.accent, u);
}

function drawSpeedometer(ctx, W, H, u, race, theme) {
  const p = race.player, r = 92 * u, cx = W - 22 * u - r - 36 * u, cy = H - 22 * u - r - 8 * u;
  const kmh = Math.round(p.speed * KMH_PER_UNIT), frac = Math.min(1, p.speed / p.spec.vmax);
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  ctx.save();
  // Backplate.
  ctx.beginPath(); ctx.arc(cx, cy, r + 14 * u, 0, 6.3);
  const bg = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r + 14 * u);
  bg.addColorStop(0, 'rgba(10,14,30,0.82)'); bg.addColorStop(1, 'rgba(6,8,18,0.7)');
  ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.lineCap = 'round';
  // Speed arc.
  ctx.lineWidth = 11 * u; ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 4 * u, a0, a1); ctx.stroke();
  const g = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  g.addColorStop(0, theme.accent2); g.addColorStop(0.55, theme.accent); g.addColorStop(1, '#ff3d5a');
  ctx.strokeStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r - 4 * u, a0, a0 + (a1 - a0) * frac); ctx.stroke();
  // Revs: thin inner arc that turns red near the limiter.
  ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 20 * u, a0, a1); ctx.stroke();
  ctx.strokeStyle = p.rpm > 0.88 ? '#ff4d4d' : '#ffe066';
  ctx.beginPath(); ctx.arc(cx, cy, r - 20 * u, a0, a0 + (a1 - a0) * p.rpm); ctx.stroke();
  // Ticks.
  ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2 * u;
  for (let k = 0; k <= 10; k++) {
    const a = a0 + ((a1 - a0) * k) / 10, r0 = r + 3 * u, r1 = r + (k % 5 === 0 ? 11 : 7) * u;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
  }
  ctx.restore();
  textShadow(ctx, String(kmh), cx, cy + 14 * u, 58 * u, '#ffffff', 'center', 900, true);
  text(ctx, 'km/h', cx, cy + 36 * u, 16 * u, theme.accent, 'center', 800);
  text(ctx, 'GEAR', cx - 26 * u, cy + 70 * u, 10 * u, 'rgba(255,255,255,0.55)', 'center', 700);
  text(ctx, p.speed < 8 && p.fwd < 0 ? 'R' : String(p.gear), cx - 26 * u, cy + 90 * u, 22 * u, '#fff', 'center', 900);
  // Throttle / brake pedals read-out.
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx + 14 * u, cy + 66 * u, 8 * u, 26 * u); ctx.fillRect(cx + 28 * u, cy + 66 * u, 8 * u, 26 * u);
  ctx.fillStyle = '#4be38a'; ctx.fillRect(cx + 14 * u, cy + (92 - 26 * p.ctrl.throttle) * u, 8 * u, 26 * u * p.ctrl.throttle);
  ctx.fillStyle = '#ff5468'; ctx.fillRect(cx + 28 * u, cy + (92 - 26 * p.ctrl.brake) * u, 8 * u, 26 * u * p.ctrl.brake);
  if (p.ctrl.hb) text(ctx, 'DRIFT', cx, cy - 36 * u, 12 * u, '#ffd166', 'center', 900);
}

function drawLapTimes(ctx, H, u, race, theme, time) {
  const p = race.player, x = 22 * u, w = 252 * u, h = 112 * u, y = H - h - 22 * u;
  panel(ctx, x, y, w, h, { accent: theme.accent2 });
  const lapTime = race.phase === 'countdown' ? 0 : Math.max(0, race.t - p.lapStart);
  text(ctx, 'LAP TIME', x + 26 * u, y + 25 * u, 12 * u, 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, formatTime(p.finished ? p.finishTime : lapTime), x + w - 22 * u, y + 27 * u, 25 * u, '#fff', 'right', 900);
  text(ctx, 'LAST', x + 26 * u, y + 52 * u, 12 * u, 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, formatTime(p.lastLap), x + w - 22 * u, y + 54 * u, 17 * u, '#dfe5f7', 'right', 800);
  const isFastest = race.fastest && race.fastest.car === p;
  text(ctx, 'BEST', x + 26 * u, y + 76 * u, 12 * u, isFastest ? '#d58bff' : 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, formatTime(p.bestLap), x + w - 22 * u, y + 78 * u, 17 * u, isFastest ? '#d58bff' : '#dfe5f7', 'right', 800);
  // Gap to the cars around you.
  const ahead = race.standings[p.place - 2], behind = race.standings[p.place];
  let line = '';
  if (ahead) { const g = race.gapBetween(p, ahead); if (g != null) line += `▲ ${ahead.name} -${g.toFixed(1)}`; }
  if (behind) { const g = race.gapBetween(behind, p); if (g != null) line += `${line ? '   ' : ''}▼ ${behind.name} +${g.toFixed(1)}`; }
  textFit(ctx, line, x + 26 * u, y + 101 * u, 13 * u, w - 46 * u, theme.accent, 'left', 800);
}

function drawCountdown(ctx, W, H, u, race, theme) {
  const t = race.t;
  const lit = Math.max(0, Math.min(3, Math.floor(t + 4)));
  const cx = W / 2, y = 58 * u;
  // Lights pill.
  ctx.beginPath(); ctx.roundRect(cx - 100 * u, y - 30 * u, 200 * u, 60 * u, 30 * u);
  ctx.fillStyle = 'rgba(8,10,22,0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  for (let k = 0; k < 3; k++) {
    const lx = cx + (k - 1) * 62 * u, on = k < lit;
    ctx.beginPath(); ctx.arc(lx, y, 19 * u, 0, 6.3); ctx.fillStyle = on ? '#ff2d2d' : '#3a1418'; ctx.fill();
    if (on) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(lx, y, 0, lx, y, 40 * u); g.addColorStop(0, 'rgba(255,60,60,0.75)'); g.addColorStop(1, 'rgba(255,60,60,0)'); ctx.fillStyle = g; ctx.fillRect(lx - 40 * u, y - 40 * u, 80 * u, 80 * u); ctx.globalCompositeOperation = 'source-over'; }
  }
  const label = lit === 0 ? 'GET READY' : String(4 - lit);
  textShadow(ctx, label, cx, y + 110 * u, (lit === 0 ? 34 : 84) * u, lit === 0 ? '#ffffff' : '#ff5a4a', 'center', 900, true);
}

export function drawHud(ctx, W, H, race, theme, hudState, time) {
  const u = uiScale(W, H);
  ctx.save();
  const phase = race.phase;
  if (phase === 'countdown') drawCountdown(ctx, W, H, u, race, theme);
  if (phase === 'racing' && race.t < 1.4) {
    const a = 1 - race.t / 1.4;
    ctx.globalAlpha = Math.min(1, a * 1.6);
    textShadow(ctx, 'GO!', W / 2, 150 * u, 92 * u * (1 + (1 - a) * 0.4), '#3dff8a', 'center', 900, true);
    ctx.globalAlpha = 1;
  }
  drawPositionBlock(ctx, u, race, theme.accent);
  drawStandings(ctx, u, race, theme.accent);
  drawMiniPanel(ctx, W, u, race, theme, time);
  drawSpeedometer(ctx, W, H, u, race, theme);
  drawLapTimes(ctx, H, u, race, theme, time);

  if (phase !== 'countdown' && phase !== 'finished') {
    // Elapsed race time, top centre.
    ctx.beginPath(); ctx.roundRect(W / 2 - 78 * u, 16 * u, 156 * u, 32 * u, 16 * u); ctx.fillStyle = 'rgba(8,10,22,0.7)'; ctx.fill();
    text(ctx, formatTime(race.t), W / 2, 39 * u, 20 * u, '#fff', 'center', 800);
  }
  // Transient banners (lap done, fastest lap...).
  hudState.messages.forEach((m, i) => {
    const age = time - m.t0;
    if (age > m.dur) return;
    const a = Math.min(1, age * 5, (m.dur - age) * 3);
    ctx.globalAlpha = Math.max(0, a);
    const y = 150 * u + i * 70 * u + (1 - Math.min(1, age * 6)) * -18 * u;
    textShadow(ctx, m.text, W / 2, y, 40 * u, m.color, 'center', 900, true);
    if (m.sub) text(ctx, m.sub, W / 2, y + 26 * u, 18 * u, '#e8ecff', 'center', 700);
    ctx.globalAlpha = 1;
  });
  if (race.player.wrongWay > 0.8 && phase === 'racing') {
    const pulse = 0.6 + 0.4 * Math.sin(time * 9);
    ctx.globalAlpha = pulse;
    textShadow(ctx, '⚠ WRONG WAY', W / 2, H * 0.3, 44 * u, '#ff4d4d', 'center', 900, true);
    ctx.globalAlpha = 1;
  }
  if (phase === 'countdown') {
    // Between the lap-time panel (ends at 286u) and the speedometer (starts 256u from the right edge).
    const left = 292 * u, right = W - 262 * u, avail = right - left;
    const full = 'W/\u2191 gas   S/\u2193 brake   A D/\u2190 \u2192 steer   SPACE handbrake drift   P pause   R restart';
    const compact = '\u2191\u2193\u2190\u2192 drive   SPACE drift   P pause';
    ctx.font = `700 ${13.5 * u}px ${FONT}`;
    const str = ctx.measureText(full).width + 36 * u <= avail ? full : compact;
    const pw = Math.min(avail, ctx.measureText(str).width + 36 * u), pxc = left + avail / 2;
    ctx.beginPath(); ctx.roundRect(pxc - pw / 2, H - 44 * u, pw, 30 * u, 15 * u); ctx.fillStyle = 'rgba(6,9,20,0.82)'; ctx.fill();
    textFit(ctx, str, pxc, H - 24 * u, 13.5 * u, pw - 20 * u, '#ffffff', 'center', 700);
  } else if (race.player.stuck > 2.5 && phase === 'racing') {
    text(ctx, 'Stuck? Press T to get back on track', W / 2, H - 20 * u, 16 * u, '#ffd166', 'center', 800);
  }
  ctx.restore();
}

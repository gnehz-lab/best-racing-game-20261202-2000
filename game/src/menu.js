// Title screen (pick track, car and laps), pause menu and results table. Drawn on the canvas; each
// screen returns plain action objects for keyboard and mouse so game.js stays in charge of the flow.
import { CARS, THEMES } from './config.js';
import { TRACK_DEFS } from './track-data.js';
import { drawMinimap } from './hud.js';
import { drawCarPreview } from './render-cars.js';
import { formatGap, formatTime, mixColor } from './mathx.js';
import { FONT, button, inside, panel, roundedRect, text, textShadow, uiScale } from './ui.js';
import { getBest } from './records.js';

export const LAP_CHOICES = [2, 3, 5];

export function createMenu() {
  return {
    screen: 'title', row: 0, track: 0, car: 0, lapIdx: 1, pauseSel: 0, resultSel: 0, hits: [], hover: null, mouse: { x: 0, y: 0 },
  };
}

const TITLE_ROWS = 4; // track, car, laps, start

function wrapLines(ctx, str, maxW) {
  const words = str.split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function pips(ctx, x, y, n, of, size, on, off) {
  for (let i = 0; i < of; i++) { ctx.fillStyle = i < n ? on : off; ctx.fillRect(x + i * (size + 3), y, size, size * 0.6); }
}

function dim(ctx, W, H, a = 0.55) { ctx.fillStyle = `rgba(4,6,14,${a})`; ctx.fillRect(0, 0, W, H); }

// ------------------------------------------------------------------ title
export function drawTitle(ctx, W, H, menu, tracks, time) {
  const u = uiScale(W, H);
  menu.hits = [];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(4,6,16,0.8)'); g.addColorStop(0.4, 'rgba(4,6,16,0.34)'); g.addColorStop(1, 'rgba(4,6,16,0.85)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const theme = THEMES[TRACK_DEFS[menu.track].theme];
  const accent = theme.accent;

  // Logo.
  const lx = 56 * u, ly = 112 * u;
  ctx.save();
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  const lg = ctx.createLinearGradient(0, ly - 80 * u, 0, ly);
  lg.addColorStop(0, '#ffd166'); lg.addColorStop(1, accent);
  ctx.font = `italic 900 ${104 * u}px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText('SUNDOWN', lx + 5 * u, ly + 5 * u);
  ctx.fillStyle = lg; ctx.fillText('SUNDOWN', lx, ly);
  ctx.restore();
  text(ctx, 'CIRCUIT', lx + 4 * u, ly + 40 * u, 34 * u, '#ffffff', 'left', 900, true);
  for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(lx + 170 * u + i * 12 * u, ly + 20 * u, 12 * u, 10 * u); ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(lx + 170 * u + i * 12 * u, ly + 30 * u, 12 * u, 10 * u); }
  text(ctx, 'Three circuits. Three cars. Five rivals. One chequered flag.', lx + 4 * u, ly + 66 * u, 17 * u, 'rgba(255,255,255,0.78)', 'left', 600);

  // Track cards.
  const cw = 292 * u, chh = 186 * u, gap = 20 * u, cy = 206 * u;
  const total = cw * 3 + gap * 2, cx0 = (W - total) / 2 + 0;
  text(ctx, 'CHOOSE CIRCUIT', cx0 + total, cy - 8 * u, 12 * u, menu.row === 0 ? accent : 'rgba(255,255,255,0.55)', 'right', 900);
  TRACK_DEFS.forEach((def, i) => {
    const x = cx0 + i * (cw + gap), sel = menu.track === i, th = THEMES[def.theme];
    const rect = { x, y: cy, w: cw, h: chh };
    menu.hits.push({ id: 'track', i, rect });
    roundedRect(ctx, x, cy, cw, chh, 14 * u);
    const cg = ctx.createLinearGradient(x, cy, x, cy + chh);
    cg.addColorStop(0, mixColor(th.ground[0], '#000000', th.night ? 0.2 : 0.55)); cg.addColorStop(1, 'rgba(8,10,22,0.92)');
    ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = sel ? 4 : 1.5; ctx.strokeStyle = sel ? th.accent : 'rgba(255,255,255,0.22)'; ctx.stroke();
    if (sel && menu.row === 0) { ctx.save(); ctx.shadowColor = th.accent; ctx.shadowBlur = 22; ctx.stroke(); ctx.restore(); }
    drawMinimap(ctx, tracks[i], x + 14 * u, cy + 40 * u, 150 * u, 110 * u, null, th.accent, 0.8 * u);
    text(ctx, def.name, x + 16 * u, cy + 28 * u, 18 * u, '#fff', 'left', 900);
    ctx.font = `600 ${12.5 * u}px ${FONT}`;
    wrapLines(ctx, def.blurb, 112 * u).slice(0, 7).forEach((ln, k) => text(ctx, ln, x + 172 * u, cy + 58 * u + k * 15 * u, 12.5 * u, 'rgba(255,255,255,0.8)', 'left', 600));
    text(ctx, 'DIFFICULTY', x + 16 * u, cy + chh - 36 * u, 10.5 * u, 'rgba(255,255,255,0.55)', 'left', 800);
    pips(ctx, x + 16 * u, cy + chh - 28 * u, def.difficulty, 5, 14 * u, th.accent, 'rgba(255,255,255,0.18)');
    const best = getBest(def.id);
    text(ctx, `${(tracks[i].length / 10000).toFixed(1)} km`, x + cw - 16 * u, cy + chh - 28 * u, 13 * u, '#fff', 'right', 800);
    text(ctx, best ? 'BEST ' + formatTime(best) : 'NO LAP YET', x + cw - 16 * u, cy + chh - 12 * u, 11 * u, best ? th.accent : 'rgba(255,255,255,0.45)', 'right', 800);
  });

  // Car cards.
  const carY = cy + chh + 30 * u, carH = 136 * u;
  text(ctx, 'CHOOSE CAR', cx0 + total, carY - 8 * u, 12 * u, menu.row === 1 ? accent : 'rgba(255,255,255,0.55)', 'right', 900);
  CARS.forEach((spec, i) => {
    const x = cx0 + i * (cw + gap), sel = menu.car === i;
    menu.hits.push({ id: 'car', i, rect: { x, y: carY, w: cw, h: carH } });
    roundedRect(ctx, x, carY, cw, carH, 14 * u);
    ctx.fillStyle = 'rgba(10,14,30,0.86)'; ctx.fill();
    ctx.lineWidth = sel ? 4 : 1.5; ctx.strokeStyle = sel ? accent : 'rgba(255,255,255,0.22)'; ctx.stroke();
    if (sel && menu.row === 1) { ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 22; ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.beginPath(); ctx.roundRect(x + 10 * u, carY + 10 * u, 112 * u, carH - 20 * u, 10 * u); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, carY, 140 * u, carH);
    ctx.translate(x + 66 * u, carY + carH / 2); ctx.rotate(-Math.PI / 2 + Math.sin(time * 0.8 + i) * 0.05); ctx.scale(1.28 * u, 1.28 * u);
    drawCarPreview(ctx, spec, i);
    ctx.restore();
    text(ctx, spec.name, x + 134 * u, carY + 32 * u, 22 * u, '#fff', 'left', 900, true);
    text(ctx, spec.tag.toUpperCase(), x + 134 * u, carY + 49 * u, 11 * u, accent, 'left', 800);
    [['SPEED', 'speed'], ['GRIP', 'grip'], ['ACCEL', 'accel'], ['WEIGHT', 'weight']].forEach(([label, key], k) => {
      text(ctx, label, x + 134 * u, carY + 72 * u + k * 16 * u, 10 * u, 'rgba(255,255,255,0.6)', 'left', 800);
      pips(ctx, x + 192 * u, carY + 64 * u + k * 16 * u, spec.stats[key], 5, 15 * u, accent, 'rgba(255,255,255,0.16)');
    });
  });

  // Laps + start.
  const by = carY + carH + 18 * u;
  const lapsX = cx0, lapsLabel = `LAPS  ‹  ${LAP_CHOICES[menu.lapIdx]}  ›`;
  const lr = { x: lapsX, y: by, w: 190 * u, h: 48 * u };
  menu.hits.push({ id: 'laps', rect: lr });
  roundedRect(ctx, lr.x, lr.y, lr.w, lr.h, 24 * u);
  ctx.fillStyle = 'rgba(10,14,30,0.86)'; ctx.fill(); ctx.lineWidth = menu.row === 2 ? 3 : 1.5; ctx.strokeStyle = menu.row === 2 ? accent : 'rgba(255,255,255,0.25)'; ctx.stroke();
  text(ctx, lapsLabel, lr.x + lr.w / 2, lr.y + 31 * u, 20 * u, '#fff', 'center', 900);
  const sr = button(ctx, 'START RACE  ↵', W / 2 - 150 * u, by - 4 * u, 300 * u, 56 * u, { accent, hot: menu.row === 3 || menu.hover === 'start', size: 24 * u });
  menu.hits.push({ id: 'start', rect: sr });
  text(ctx, '← → choose    ↑ ↓ switch row    ENTER start    M sound    •    In race: W A S D / arrows drive, SPACE handbrake drift, P pause, R restart', W / 2, H - 18 * u, 13 * u, 'rgba(255,255,255,0.7)', 'center', 700);
}

export function titleKey(menu, code) {
  const rowKey = ['track', 'car'];
  if (code === 'ArrowUp') { menu.row = (menu.row + TITLE_ROWS - 1) % TITLE_ROWS; return { type: 'click' }; }
  if (code === 'ArrowDown' || code === 'Tab') { menu.row = (menu.row + 1) % TITLE_ROWS; return { type: 'click' }; }
  if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
    const d = code === 'ArrowRight' || code === 'KeyD' ? 1 : -1;
    if (menu.row === 0) { menu.track = (menu.track + 3 + d) % 3; return { type: 'track' }; }
    if (menu.row === 1) { menu.car = (menu.car + 3 + d) % 3; return { type: 'click' }; }
    if (menu.row === 2) { menu.lapIdx = (menu.lapIdx + LAP_CHOICES.length + d) % LAP_CHOICES.length; return { type: 'click' }; }
  }
  if (code === 'Enter' || code === 'NumpadEnter') return { type: 'start' };
  return null;
}

// ------------------------------------------------------------------ pause
const PAUSE_ITEMS = [['RESUME', 'resume', 'P'], ['RESTART RACE', 'restart', 'R'], ['QUIT TO MENU', 'menu', 'Q']];

export function drawPause(ctx, W, H, menu, accent) {
  const u = uiScale(W, H);
  menu.hits = [];
  dim(ctx, W, H, 0.6);
  const pw = 420 * u, ph = 330 * u, px = (W - pw) / 2, py = (H - ph) / 2;
  panel(ctx, px, py, pw, ph, { accent, alpha: 0.9, skew: 16 });
  textShadow(ctx, 'PAUSED', W / 2, py + 76 * u, 58 * u, '#fff', 'center', 900, true);
  PAUSE_ITEMS.forEach(([label, id, key], i) => {
    const r = button(ctx, label, px + 70 * u, py + 112 * u + i * 66 * u, pw - 140 * u, 50 * u, { accent, hot: menu.pauseSel === i, size: 20 * u });
    menu.hits.push({ id, rect: r, i });
    text(ctx, key, px + pw - 92 * u, py + 144 * u + i * 66 * u, 13 * u, menu.pauseSel === i ? '#10131f' : 'rgba(255,255,255,0.5)', 'right', 800);
  });
}

export function pauseKey(menu, code) {
  if (code === 'ArrowUp' || code === 'KeyW') { menu.pauseSel = (menu.pauseSel + 2) % 3; return { type: 'click' }; }
  if (code === 'ArrowDown' || code === 'KeyS') { menu.pauseSel = (menu.pauseSel + 1) % 3; return { type: 'click' }; }
  if (code === 'Enter') return { type: PAUSE_ITEMS[menu.pauseSel][1] };
  if (code === 'KeyP' || code === 'Escape') return { type: 'resume' };
  if (code === 'KeyQ') return { type: 'menu' };
  if (code === 'KeyR') return { type: 'restart' };
  return null;
}

// ------------------------------------------------------------------ results
const MEDALS = ['#ffd166', '#cfd6e6', '#d98a4e'];

export function drawResults(ctx, W, H, menu, race, theme) {
  const u = uiScale(W, H), accent = theme.accent;
  menu.hits = [];
  dim(ctx, W, H, 0.62);
  const pw = 820 * u, ph = 560 * u, px = (W - pw) / 2, py = (H - ph) / 2;
  panel(ctx, px, py, pw, ph, { accent, alpha: 0.92, skew: 18 });
  const me = race.player;
  const heading = me.place === 1 ? 'VICTORY!' : me.place <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE';
  textShadow(ctx, heading, W / 2, py + 62 * u, 50 * u, me.place === 1 ? '#ffd166' : '#ffffff', 'center', 900, true);
  text(ctx, `${race.track.name}  •  ${race.laps} LAPS  •  YOU FINISHED P${me.place} OF ${race.cars.length}`, W / 2, py + 90 * u, 15 * u, accent, 'center', 800);
  const cols = { pos: px + 56 * u, name: px + 100 * u, car: px + 300 * u, best: px + 540 * u, time: px + 690 * u, gap: px + pw - 40 * u };
  const hy = py + 126 * u;
  for (const [k, label, align] of [['pos', 'POS', 'center'], ['name', 'DRIVER', 'left'], ['car', 'CAR', 'left'], ['best', 'BEST LAP', 'right'], ['time', 'TIME', 'right'], ['gap', 'GAP', 'right']]) text(ctx, label, cols[k], hy, 12 * u, 'rgba(255,255,255,0.5)', align, 800);
  const rows = race.results(), rowH = 52 * u;
  rows.forEach((r, i) => {
    const y = hy + 12 * u + i * rowH, mine = r.car === me;
    roundedRect(ctx, px + 36 * u, y, pw - 80 * u, rowH - 6 * u, 10 * u);
    ctx.fillStyle = mine ? 'rgba(255,255,255,0.17)' : 'rgba(255,255,255,0.05)'; ctx.fill();
    if (mine) { ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke(); }
    const cyy = y + (rowH - 6 * u) / 2;
    if (i < 3) { ctx.beginPath(); ctx.arc(cols.pos, cyy, 15 * u, 0, 6.3); ctx.fillStyle = MEDALS[i]; ctx.fill(); }
    text(ctx, String(r.place), cols.pos, cyy + 7 * u, 19 * u, i < 3 ? '#10131f' : '#fff', 'center', 900);
    ctx.fillStyle = r.car.body; ctx.fillRect(cols.name - 6 * u, cyy - 14 * u, 7 * u, 28 * u); ctx.fillStyle = r.car.accent; ctx.fillRect(cols.name + 1 * u, cyy - 14 * u, 4 * u, 28 * u);
    text(ctx, mine ? 'YOU' : r.name, cols.name + 16 * u, cyy + 7 * u, 20 * u, '#fff', 'left', mine ? 900 : 700);
    text(ctx, r.car.spec.name, cols.car, cyy + 6 * u, 15 * u, 'rgba(255,255,255,0.72)', 'left', 700);
    const fastest = race.fastest && race.fastest.car === r.car;
    text(ctx, formatTime(r.best), cols.best, cyy + 6 * u, 16 * u, fastest ? '#d58bff' : '#dfe5f7', 'right', 800);
    if (r.finished) {
      text(ctx, formatTime(r.time), cols.time, cyy + 6 * u, 17 * u, '#fff', 'right', 800);
      text(ctx, i === 0 ? '--' : formatGap(r.gap), cols.gap, cyy + 6 * u, 16 * u, 'rgba(255,255,255,0.75)', 'right', 800);
    } else {
      text(ctx, 'RACING…', cols.time, cyy + 6 * u, 15 * u, 'rgba(255,255,255,0.45)', 'right', 700);
    }
  });
  if (race.fastest) text(ctx, `◆ FASTEST LAP  ${race.fastest.car.isPlayer ? 'YOU' : race.fastest.car.name}  ${formatTime(race.fastest.time)}`, px + 40 * u, py + ph - 76 * u, 14 * u, '#d58bff', 'left', 800);
  const bw = 250 * u, bh = 46 * u, by = py + ph - 62 * u + 10 * u;
  const a = button(ctx, 'RACE AGAIN  ↵', W / 2 - bw - 10 * u, by, bw, bh, { accent, hot: menu.resultSel === 0, size: 19 * u });
  const b = button(ctx, 'MENU  (M)', W / 2 + 10 * u, by, bw, bh, { accent, hot: menu.resultSel === 1, size: 19 * u });
  menu.hits.push({ id: 'again', rect: a }, { id: 'menu', rect: b });
}

export function resultsKey(menu, code) {
  if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') { menu.resultSel ^= 1; return { type: 'click' }; }
  if (code === 'Enter') return { type: menu.resultSel === 0 ? 'again' : 'menu' };
  if (code === 'KeyR') return { type: 'again' };
  if (code === 'Escape' || code === 'KeyM') return { type: 'menu' };
  return null;
}

/** Mouse: returns an action for a click, and tracks hover so buttons highlight. */
export function menuMouse(menu, kind, x, y) {
  menu.mouse.x = x; menu.mouse.y = y;
  const hit = [...menu.hits].reverse().find((h) => inside(h.rect, x, y));
  menu.hover = hit ? hit.id : null;
  if (hit && menu.screen === 'pause' && kind === 'move' && hit.i != null) menu.pauseSel = hit.i;
  if (hit && menu.screen === 'results' && kind === 'move') menu.resultSel = hit.id === 'again' ? 0 : 1;
  if (kind !== 'click' || !hit) return null;
  if (hit.id === 'track') { menu.row = 0; const changed = menu.track !== hit.i; menu.track = hit.i; return { type: changed ? 'track' : 'click' }; }
  if (hit.id === 'car') { menu.row = 1; menu.car = hit.i; return { type: 'click' }; }
  if (hit.id === 'laps') {
    menu.row = 2;
    const mid = hit.rect.x + hit.rect.w / 2;
    menu.lapIdx = (menu.lapIdx + LAP_CHOICES.length + (x > mid ? 1 : -1)) % LAP_CHOICES.length;
    return { type: 'click' };
  }
  return { type: hit.id };
}

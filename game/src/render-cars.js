// Car sprites drawn from paths: each of the three cars has its own silhouette. Local space: the car
// points along +x, its length is spec.length and its width spec.width, origin at the centre.
import { mixColor } from './mathx.js';

const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const wheel = (ctx, x, y, w, h) => { ctx.fillStyle = '#0c0c10'; rr(ctx, x - w / 2, y - h / 2, w, h, 3); ctx.fill(); ctx.fillStyle = '#2a2a33'; rr(ctx, x - w / 2 + 2, y - h / 2 + 1.5, w - 4, 2, 1); ctx.fill(); };

function paintNeedle(ctx, car) {
  const dark = mixColor(car.body, '#000000', 0.35);
  // Wheels first (exposed open wheels), wings, then the slim tub on top.
  for (const sy of [-1, 1]) { wheel(ctx, 27, sy * 18, 17, 10); wheel(ctx, -26, sy * 18, 19, 12); }
  ctx.fillStyle = dark; rr(ctx, 34, -21, 9, 42, 2); ctx.fill();
  ctx.fillStyle = car.accent; rr(ctx, 35, -21, 3, 42, 1); ctx.fill();
  ctx.fillStyle = dark; rr(ctx, -42, -19, 10, 38, 2); ctx.fill();
  ctx.fillStyle = car.accent; rr(ctx, -42, -19, 4, 38, 1); ctx.fill();
  ctx.fillStyle = '#16161c'; ctx.fillRect(28, -17, 3, 34); ctx.fillRect(-26, -17, 3, 34);
  ctx.fillStyle = car.body;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(24, -5); ctx.lineTo(12, -9); ctx.lineTo(8, -14); ctx.lineTo(-14, -14); ctx.lineTo(-20, -8); ctx.lineTo(-34, -5);
  ctx.lineTo(-34, 5); ctx.lineTo(-20, 8); ctx.lineTo(-14, 14); ctx.lineTo(8, 14); ctx.lineTo(12, 9); ctx.lineTo(24, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = car.accent; ctx.fillRect(-30, -2, 52, 4);
  ctx.fillStyle = '#0d0f16'; ctx.beginPath(); ctx.ellipse(-1, 0, 9, 5.5, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = car.accent; ctx.beginPath(); ctx.arc(-1, 0, 3.6, 0, 6.3); ctx.fill();
}

function paintBulldog(ctx, car) {
  const dark = mixColor(car.body, '#000000', 0.4);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) wheel(ctx, sx * 29, sy * 22, 21, 9);
  ctx.fillStyle = car.body; rr(ctx, -44, -20, 88, 40, 10); ctx.fill();
  ctx.fillStyle = dark; // hood vents and shoulder shading
  rr(ctx, 15, -7, 20, 14, 3); ctx.fill();
  ctx.fillStyle = car.accent; ctx.globalAlpha = 0.95;
  ctx.fillRect(-44, -9, 88, 4); ctx.fillRect(-44, 5, 88, 4); ctx.globalAlpha = 1;
  ctx.fillStyle = '#0c1018'; rr(ctx, -21, -16, 38, 32, 7); ctx.fill();               // glass
  ctx.fillStyle = car.body; rr(ctx, -13, -13, 21, 26, 5); ctx.fill();               // roof
  ctx.fillStyle = car.accent; ctx.fillRect(-13, -1.5, 21, 3);
  ctx.fillStyle = dark; rr(ctx, -47, -22, 7, 44, 2); ctx.fill();                     // spoiler
  ctx.fillStyle = car.accent; rr(ctx, -47, -22, 3, 44, 1); ctx.fill();
  ctx.fillStyle = '#fff6d8'; rr(ctx, 40, -17, 4, 9, 2); ctx.fill(); rr(ctx, 40, 8, 4, 9, 2); ctx.fill();
}

function paintGecko(ctx, car) {
  const dark = mixColor(car.body, '#000000', 0.4);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) wheel(ctx, sx * 22, sy * 19.5, 15, 9);
  ctx.fillStyle = car.accent; ctx.fillRect(-36, -19, 3, 38);                         // wing struts base
  ctx.fillStyle = car.body; rr(ctx, -35, -17, 70, 34, 13); ctx.fill();
  ctx.fillStyle = car.accent; rr(ctx, -35, -19, 18, 6, 3); ctx.fill(); rr(ctx, -35, 13, 18, 6, 3); ctx.fill(); rr(ctx, 14, -19, 18, 6, 3); ctx.fill(); rr(ctx, 14, 13, 18, 6, 3); ctx.fill();
  ctx.fillStyle = '#0c1018';                                                         // glass
  ctx.beginPath(); ctx.moveTo(15, -12); ctx.lineTo(4, -14); ctx.lineTo(-22, -13); ctx.lineTo(-26, -9); ctx.lineTo(-26, 9); ctx.lineTo(-22, 13); ctx.lineTo(4, 14); ctx.lineTo(15, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = car.body; rr(ctx, -19, -11, 22, 22, 5); ctx.fill();                // roof
  ctx.fillStyle = dark; rr(ctx, -9, -4, 9, 8, 2); ctx.fill();                        // roof scoop
  ctx.fillStyle = car.accent; ctx.beginPath(); ctx.arc(24, 0, 5.4, 0, 6.3); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(-42, -20, 8, 40);                               // rear wing
  ctx.fillStyle = car.accent; ctx.fillRect(-42, -20, 3, 40);
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(34, -11, 3, 0, 6.3); ctx.arc(34, 11, 3, 0, 6.3); ctx.fill();
}

const PAINT = { needle: paintNeedle, bulldog: paintBulldog, gecko: paintGecko };

export function drawCarShadow(ctx, car, theme) {
  ctx.save();
  ctx.translate(car.x + 9, car.y + 11); ctx.rotate(car.a);
  ctx.fillStyle = theme.shadow;
  rr(ctx, -car.spec.length / 2 + 2, -car.spec.width / 2 + 1, car.spec.length - 4, car.spec.width - 2, 12);
  ctx.fill();
  ctx.restore();
}

export function drawCar(ctx, car, theme, P, lights) {
  ctx.save();
  ctx.translate(car.x, car.y); ctx.rotate(car.a);
  const half = car.spec.length / 2;
  if (lights) { // headlight pools on the road ahead
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2;
    for (const sy of [-1, 1]) ctx.drawImage(P.headlight, half + 10, sy * 12 - 50, 170, 100);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  PAINT[car.spec.id](ctx, car);
  if (car.hitFlash > 0) { ctx.globalAlpha = car.hitFlash * 2.2; ctx.fillStyle = '#ffffff'; rr(ctx, -half, -car.spec.width / 2, car.spec.length, car.spec.width, 10); ctx.fill(); ctx.globalAlpha = 1; }
  // Brake lights.
  const lit = car.braking || car.ctrl.brake > 0.5;
  ctx.fillStyle = lit ? '#ff2a2a' : '#7a1218';
  const tail = car.spec.id === 'needle' ? -34 : -half;
  rr(ctx, tail, -car.spec.width * 0.36, 3, 8, 1.5); ctx.fill(); rr(ctx, tail, car.spec.width * 0.36 - 8, 3, 8, 1.5); ctx.fill();
  if (lit) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
    ctx.drawImage(P.glow, tail - 26, -car.spec.width * 0.36 - 14, 40, 40); ctx.drawImage(P.glow, tail - 26, car.spec.width * 0.36 - 26, 40, 40);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** Name tag floating above a car, in screen space. */
export function drawNameTag(ctx, car, sx, sy, scale, isPlayer, accent) {
  const label = isPlayer ? 'YOU' : car.name;
  ctx.save();
  ctx.font = `800 ${Math.max(10, 11 * Math.min(1.3, scale / 0.7))}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const chip = 9, w = ctx.measureText(label).width + 14 + chip, y = sy - car.spec.length * scale * 0.62 - 11;
  ctx.fillStyle = isPlayer ? accent : 'rgba(8,10,20,0.62)';
  ctx.beginPath(); ctx.roundRect(sx - w / 2, y - 8, w, 16, 8); ctx.fill();
  const cx0 = sx - w / 2 + 7;
  ctx.fillStyle = car.body; ctx.fillRect(cx0, y - 5, chip * 0.62, 10);
  ctx.fillStyle = car.accent; ctx.fillRect(cx0 + chip * 0.62, y - 5, chip * 0.38, 10);
  ctx.fillStyle = isPlayer ? '#10131f' : '#e8ecf8';
  ctx.textAlign = 'left';
  ctx.fillText(label, cx0 + chip + 4, y + 0.5);
  ctx.restore();
}

/** A car as shown on the menu's car cards (local space, pointing along +x). */
export function drawCarPreview(ctx, spec, specIndex) {
  const [body, accent] = spec.liveries[0];
  PAINT[spec.id](ctx, { spec, body, accent });
}

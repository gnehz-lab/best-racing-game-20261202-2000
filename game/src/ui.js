// Drawing primitives shared by the HUD and the menus: scaling, slanted panels, text, buttons.
export const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function uiScale(W, H) { return Math.max(0.72, Math.min(1.7, Math.min(W / 1280, H / 720))); }

export function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function textShadow(ctx, str, x, y, size, color, align = 'left', weight = 800, italic = false) {
  text(ctx, str, x + 2, y + 2, size, 'rgba(0,0,0,0.55)', align, weight, italic);
  text(ctx, str, x, y, size, color, align, weight, italic);
}

/** Slanted dark panel with an accent edge; the skew is how the HUD looks fast even when parked. */
export function panel(ctx, x, y, w, h, { accent = '#ff9f43', alpha = 0.86, skew = 12, bar = true } = {}) {
  ctx.beginPath();
  ctx.moveTo(x + skew, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - skew, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(16,22,42,${alpha})`); g.addColorStop(1, `rgba(6,9,20,${Math.min(0.97, alpha + 0.08)})`);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  if (bar) {
    ctx.beginPath(); ctx.moveTo(x + skew, y); ctx.lineTo(x + skew + 5, y); ctx.lineTo(x + 5, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    ctx.fillStyle = accent; ctx.fill();
  }
}

export function roundedRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

/** A clickable button: returns its rectangle so the caller can hit-test the mouse. */
export function button(ctx, label, x, y, w, h, { accent = '#ff9f43', hot = false, size = 22, sub = null } = {}) {
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = hot ? accent : 'rgba(14,20,40,0.85)'; ctx.fill();
  ctx.strokeStyle = hot ? '#ffffff' : accent; ctx.lineWidth = hot ? 3 : 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + size * 0.35, size, hot ? '#10131f' : '#fff', 'center', 900);
  if (sub) text(ctx, sub, x + w / 2, y + h + 18, 12, 'rgba(255,255,255,0.6)', 'center', 600);
  return { x, y, w, h };
}

export const inside = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

/** The driver's colour chip: car body colour with the livery's accent stripe. One look everywhere (standings, results, labels). */
export function driverChip(ctx, x, y, w, h, car) {
  ctx.fillStyle = car.body; ctx.fillRect(x, y, w * 0.62, h);
  ctx.fillStyle = car.accent; ctx.fillRect(x + w * 0.62, y, w * 0.38, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/** Text that shrinks (down to minSize) until it fits maxWidth. */
export function textFit(ctx, str, x, y, size, maxWidth, color, align = 'left', weight = 800, minSize = 9) {
  let px = size;
  ctx.font = `${weight} ${px}px ${FONT}`;
  while (px > minSize && ctx.measureText(str).width > maxWidth) { px -= 0.5; ctx.font = `${weight} ${px}px ${FONT}`; }
  text(ctx, str, x, y, px, color, align, weight);
}

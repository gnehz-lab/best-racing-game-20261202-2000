// Procedural textures made once per track: ground, run-off, tarmac tiles and soft sprites (glow, smoke).
// Everything is drawn with canvas calls, so the game ships no image files.
import { makeRng } from './rng.js';
import { hexToRgb } from './mathx.js';

function tile(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

/** Draws fn at x,y and at the wrapped copies needed so the tile repeats without seams. */
function wrapped(size, x, y, r, fn) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
    const px = x + ox, py = y + oy;
    if (px > -r && px < size + r && py > -r && py < size + r) fn(px, py);
  }
}

function groundTile(theme, name, rng) {
  return tile(512, (g, S) => {
    const [c0, c1, c2] = theme.ground;
    g.fillStyle = c0; g.fillRect(0, 0, S, S);
    if (name === 'quay') {
      for (let i = 0; i < 70; i++) {
        const x = rng() * S, y = rng() * S, r = rng.range(40, 120);
        wrapped(S, x, y, r, (px, py) => {
          const gr = g.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, i % 2 ? c1 : c2); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = 0.22; g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
        });
      }
      g.globalAlpha = 1; g.lineCap = 'round';
      for (let i = 0; i < 420; i++) {
        const x = rng() * S, y = rng() * S, w = rng.range(10, 34);
        wrapped(S, x, y, w, (px, py) => {
          g.strokeStyle = rng() < 0.2 ? 'rgba(120,220,255,0.28)' : 'rgba(70,140,230,0.22)';
          g.lineWidth = rng.range(1, 2.4);
          g.beginPath(); g.moveTo(px - w, py); g.quadraticCurveTo(px, py - 5, px + w, py); g.stroke();
        });
      }
    } else if (name === 'mesa') {
      for (let i = 0; i < 90; i++) {
        const x = rng() * S, y = rng() * S, r = rng.range(30, 110);
        wrapped(S, x, y, r, (px, py) => {
          const gr = g.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, i % 3 ? c1 : c2); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = 0.3; g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
        });
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 70; i++) {
        const x = rng() * S, y = rng() * S, w = rng.range(30, 90);
        wrapped(S, x, y, w, (px, py) => {
          g.strokeStyle = rng() < 0.5 ? 'rgba(255,225,170,0.22)' : 'rgba(120,50,20,0.20)';
          g.lineWidth = rng.range(1, 2.2);
          g.beginPath(); g.arc(px, py + w, w * 1.2, -2.2, -0.9); g.stroke();
        });
      }
      for (let i = 0; i < 260; i++) {
        g.fillStyle = rng() < 0.5 ? 'rgba(110,50,20,0.35)' : 'rgba(255,220,160,0.3)';
        g.fillRect(rng() * S, rng() * S, rng.range(1, 3), rng.range(1, 2.4));
      }
    } else {
      for (let i = 0; i < 80; i++) {
        const x = rng() * S, y = rng() * S, r = rng.range(40, 130);
        wrapped(S, x, y, r, (px, py) => {
          const gr = g.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, i % 2 ? c1 : c2); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.globalAlpha = 0.5; g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
        });
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 50; i++) {
        const x = rng() * S, y = rng() * S, w = rng.range(30, 80);
        wrapped(S, x, y, w, (px, py) => {
          g.strokeStyle = 'rgba(110,150,200,0.22)'; g.lineWidth = rng.range(1, 2.5);
          g.beginPath(); g.arc(px, py + w, w * 1.3, -2.3, -0.8); g.stroke();
        });
      }
      for (let i = 0; i < 320; i++) {
        g.fillStyle = rng() < 0.7 ? 'rgba(255,255,255,0.9)' : 'rgba(140,175,215,0.35)';
        g.fillRect(rng() * S, rng() * S, rng.range(1, 2.6), rng.range(1, 2.6));
      }
    }
  });
}

function runoffTile(theme, name, rng) {
  return tile(256, (g, S) => {
    g.fillStyle = theme.runoff; g.fillRect(0, 0, S, S);
    for (let i = 0; i < (name === 'quay' ? 260 : 420); i++) {
      g.fillStyle = rng() < 0.55 ? theme.runoffSpeck : 'rgba(255,255,255,0.10)';
      const s = rng.range(1, name === 'mesa' ? 4 : 2.6);
      g.fillRect(rng() * S, rng() * S, s, s);
    }
    if (name === 'quay') { // quayside paving joints
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2;
      for (let k = 0; k <= S; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
    }
  });
}

function roadTile(theme, rng) {
  return tile(256, (g, S) => {
    g.fillStyle = theme.road; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
      g.fillRect(rng() * S, rng() * S, rng.range(1, 3), rng.range(1, 3));
    }
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const x = rng() * S, y = rng() * S;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rng.range(-30, 30), y + rng.range(-30, 30)); g.stroke();
    }
  });
}

/** Soft white-to-clear blob tinted with a colour: used for glows, smoke puffs and dust. */
export function softSprite(color, size = 96, core = 0.5, mid = 0.45) {
  const [r, g, b] = hexToRgb(color);
  return tile(size, (c, S) => {
    const gr = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(core, `rgba(${r},${g},${b},${mid})`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, S, S);
  });
}

export function createPatterns(ctx, themeName, theme, seed) {
  const rng = makeRng(seed + 99);
  const make = (canvas, scale) => {
    const p = ctx.createPattern(canvas, 'repeat');
    p.setTransform(new DOMMatrix().scale(scale));
    return p;
  };
  return {
    ground: make(groundTile(theme, themeName, rng), 1.5),
    runoff: make(runoffTile(theme, themeName, rng), 1.6),
    road: make(roadTile(theme, rng), 1.6),
    glow: softSprite(theme.lamp, 128, 0.3),
    smoke: softSprite('#e6eaf4', 64, 0.42, 0.8),
    dust: softSprite(themeName === 'mesa' ? '#e8b878' : themeName === 'frost' ? '#f4faff' : '#9fb4d6', 64, 0.35),
    sparkGlow: softSprite('#ffb347', 32, 0.2),
    headlight: softSprite('#fff4cf', 128, 0.25),
  };
}

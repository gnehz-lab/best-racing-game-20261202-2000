// Game flow: title screen with a live attract race behind it, countdown, race, pause, results.
// Owns the fixed-step loop, input handling, canvas sizing and the deterministic screenshot hooks.
import { SIM_DT, THEMES } from './config.js';
import { TRACK_DEFS } from './track-data.js';
import { buildTrack } from './track.js';
import { createRace } from './race.js';
import { createEffects } from './effects.js';
import { createCamera, updateCamera, bumpCamera } from './camera.js';
import { createPatterns } from './patterns.js';
import { buildScenery } from './scenery.js';
import { renderWorld, themeFor } from './render.js';
import { drawHud } from './hud.js';
import { LAP_CHOICES, createMenu, drawPause, drawResults, drawTitle, menuMouse, pauseKey, resultsKey, titleKey } from './menu.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { submitBest } from './records.js';
import { formatTime } from './mathx.js';
import { text, textShadow, uiScale } from './ui.js';

export function createGame(canvas, params) {
  const ctx = canvas.getContext('2d');
  const shotMode = params.get('shot');
  const seed = Number(params.get('seed')) || (shotMode ? 1 : (Date.now() % 100000) + 1);
  const tracks = TRACK_DEFS.map((_, i) => buildTrack(i));
  const assets = new Map();
  const menu = createMenu();
  const input = createInput(window);
  const audio = createAudio();
  const game = { mode: 'title', race: null, cam: null, fx: null, theme: null, patterns: null, scenery: null, hud: { messages: [] }, accum: 0, W: 0, H: 0, dpr: 1, last: 0, frozen: false };

  const assetsFor = (ti) => {
    if (!assets.has(ti)) {
      const track = tracks[ti], theme = themeFor(track);
      assets.set(ti, { theme, patterns: createPatterns(ctx, track.theme, theme, seed), scenery: buildScenery(track, seed) });
    }
    return assets.get(ti);
  };

  const simTime = () => (game.race ? game.race.ticks * SIM_DT : 0);
  const focusCar = () => (game.race.attract ? game.race.standings[0] : game.race.player);

  function setupRace({ attract, laps, autopilot = false }) {
    const track = tracks[menu.track], a = assetsFor(menu.track);
    game.theme = a.theme; game.patterns = a.patterns; game.scenery = a.scenery;
    game.fx = createEffects(track, seed);
    game.race = createRace({ track, carIndex: menu.car, laps, seed, fx: game.fx, attract, autopilot });
    game.cam = createCamera(focusCar());
    for (let i = 0; i < 30; i++) updateCamera(game.cam, focusCar(), false);
    game.hud.messages = [];
    game.accum = 0;
  }
  const startAttract = () => { setupRace({ attract: true, laps: 99 }); game.mode = 'title'; };
  const startRace = () => { setupRace({ attract: false, laps: LAP_CHOICES[menu.lapIdx], autopilot: false }); game.mode = 'race'; };
  const selectTrack = (i) => { menu.track = i; menu.lapIdx = Math.max(0, LAP_CHOICES.indexOf(TRACK_DEFS[i].laps || 3)); startAttract(); };

  function message(text_, sub, color) { game.hud.messages = [{ text: text_, sub, color, t0: simTime(), dur: 2.4 }]; }

  function handleEvents() {
    const race = game.race;
    for (const e of race.events) {
      if (race.attract) continue;
      const mine = e.car && (e.car.isPlayer || (e.other && e.other.isPlayer));
      if (e.type === 'wall' && e.car.isPlayer) race.wallHits = (race.wallHits ?? 0) + 1;
      if (e.type === 'light') audio.light(e.n);
      else if (e.type === 'go') audio.go();
      else if (e.type === 'wall' && e.car.isPlayer) { bumpCamera(game.cam, e.power * 0.9); audio.wall(e.power); }
      else if (e.type === 'bump' && mine) { bumpCamera(game.cam, e.power * 0.7); audio.bump(e.power); }
      else if (e.type === 'lap' && e.car.isPlayer) {
        if (!e.car.finished) message(`LAP ${Math.min(race.laps, e.car.lapIndex + 1)}/${race.laps}`, formatTime(e.time) + (e.fastest ? '  •  FASTEST LAP' : e.best && e.car.lapTimes.length > 1 ? '  •  PERSONAL BEST' : ''), e.fastest ? '#d58bff' : '#ffffff');
        if (!shotMode) submitBest(race.track.def.id, e.time);
        audio.lap(e.best);
      } else if (e.type === 'finish' && e.car.isPlayer) { message('FINISH!', `You took P${e.car.place}`, '#ffd166'); audio.finish(); }
    }
  }

  function stepOnce() {
    const race = game.race;
    race.tick(input.drive());
    handleEvents();
    updateCamera(game.cam, focusCar(), race.phase === 'racing');
    if (race.phase === 'finished' && game.mode === 'race' && race.timeSinceFinish > 2.4) game.mode = 'results';
  }

  function perform(action) {
    if (!action) return;
    audio.start();
    switch (action.type) {
      case 'click': audio.click(); break;
      case 'track': audio.click(); selectTrack(menu.track); break;
      case 'start': case 'again': case 'restart': audio.confirm(); menu.screen = 'title'; startRace(); break;
      case 'resume': game.mode = 'race'; break;
      case 'menu': audio.click(); selectTrack(menu.track); game.mode = 'title'; break;
      default: break;
    }
  }

  function handleKeys() {
    for (const code of input.takePresses()) {
      audio.start();
      if (code === 'KeyM') { audio.toggleMute(); continue; }
      if (game.mode === 'title') { menu.screen = 'title'; perform(titleKey(menu, code)); }
      else if (game.mode === 'pause') { menu.screen = 'pause'; perform(pauseKey(menu, code)); }
      else if (game.mode === 'results') { menu.screen = 'results'; perform(resultsKey(menu, code)); }
      else if (game.mode === 'race') {
        if (code === 'KeyP' || code === 'Escape') { game.mode = 'pause'; menu.pauseSel = 0; }
        else if (code === 'KeyR') perform({ type: 'restart' });
        else if (code === 'KeyT') game.race.resetPlayer();
      }
    }
  }

  function onMouse(kind, e) {
    const r = canvas.getBoundingClientRect();
    menu.screen = game.mode === 'pause' ? 'pause' : game.mode === 'results' ? 'results' : 'title';
    if (game.mode === 'race') return;
    if (kind === 'click') audio.start();
    perform(menuMouse(menu, kind, e.clientX - r.left, e.clientY - r.top));
    canvas.style.cursor = menu.hover ? 'pointer' : 'default';
  }
  canvas.addEventListener('mousemove', (e) => onMouse('move', e));
  canvas.addEventListener('mousedown', (e) => onMouse('click', e));

  function resize() {
    game.dpr = Math.min(window.devicePixelRatio || 1, 2);
    game.W = Math.max(320, window.innerWidth); game.H = Math.max(240, window.innerHeight);
    canvas.width = Math.floor(game.W * game.dpr); canvas.height = Math.floor(game.H * game.dpr);
  }
  window.addEventListener('resize', () => { resize(); if (game.frozen) render(); });

  function render() {
    const { W, H, dpr, race } = game;
    if (!race) return;
    const time = simTime();
    renderWorld(ctx, { W, H, dpr, race, cam: game.cam, theme: game.theme, patterns: game.patterns, fx: game.fx, scenery: game.scenery, time, focus: focusCar() });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game.mode === 'title') drawTitle(ctx, W, H, menu, tracks, time);
    else {
      if (game.mode !== 'results') drawHud(ctx, W, H, race, game.theme, game.hud, time);
      if (game.mode === 'pause') drawPause(ctx, W, H, menu, game.theme.accent);
      if (game.mode === 'results') drawResults(ctx, W, H, menu, race, game.theme);
    }
  }

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - game.last) / 1000));
    game.last = now;
    handleKeys();
    if (game.mode !== 'pause') {
      game.accum += dt;
      let steps = 0;
      while (game.accum >= SIM_DT && steps < 14) { stepOnce(); game.accum -= SIM_DT; steps++; }
      if (steps === 14) game.accum = 0;
    }
    audio.update(game.race, game.mode === 'race');
    render();
    requestAnimationFrame(frame);
  }

  // ---- deterministic screenshot modes: simulate with fixed steps, render once, freeze
  function runShot() {
    const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
    menu.track = num('track', 0); menu.car = num('car', 0);
    menu.lapIdx = Math.max(0, LAP_CHOICES.indexOf(num('laps', TRACK_DEFS[menu.track].laps || 3)));
    const target = num('t', 30);
    if (shotMode === 'title') {
      startAttract();
      while (game.race.t < target) stepOnce();
      game.mode = 'title';
    } else {
      setupRace({ attract: false, laps: LAP_CHOICES[menu.lapIdx], autopilot: true });
      game.mode = 'race';
      if (shotMode === 'finish') {
        let guard = 0;
        while (!game.race.resultsReady() && guard++ < 120 * 400) stepOnce();
        game.mode = 'results';
      } else { while (game.race.t < target) stepOnce(); }
    }
    game.frozen = true;
    resize(); render();
    window.__shotReady = true;
  }

  game.render = render; game.stepOnce = stepOnce; game.startRace = startRace;

  /** Read-only plain-data view of the game for tests (tools/playtest.mjs): nothing here can change the game. */
  game.snapshot = () => {
    const race = game.race;
    if (!race) return { mode: game.mode };
    const p = race.player, track = race.track;
    const idx = Math.max(0, p.loc.idx), look = Math.max(1, Math.round((70 + Math.max(0, p.fwd) * 0.26) / track.ds));
    const ti = (idx + look) % track.N, rl = track.racingLine;
    const tx = rl.x[ti], ty = rl.y[ti];
    const heading = Math.atan2(ty - p.y, tx - p.x);
    let err = heading - p.a;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    const profile = track.profileFor(p.spec);
    const speedAhead = profile[(idx + Math.round((Math.max(0, p.fwd) * 0.12) / track.ds)) % track.N];
    return {
      mode: game.mode, phase: race.phase, t: race.t, laps: race.laps, track: track.def.id, cars: race.cars.length,
      player: {
        x: p.x, y: p.y, heading: p.a, speedKmh: p.speed * 0.36, lap: Math.min(race.laps, Math.max(1, p.lapIndex + 1)), lapIndex: p.lapIndex,
        place: p.place, finished: p.finished, finishTime: p.finishTime, lapTimes: [...p.lapTimes], bestLap: p.bestLap, surface: p.surface, slip: p.slip,
      },
      hint: { steerError: err, targetKmh: speedAhead * 0.36 * 0.93 },
      results: game.mode === 'results' ? race.results().map((r) => ({ place: r.place, name: r.name, finished: r.finished, time: r.time, best: r.best })) : null,
      wallHits: race.wallHits ?? 0,
    };
  };
  resize();
  if (shotMode) runShot();
  else { startAttract(); requestAnimationFrame((t) => { game.last = t; frame(t); }); }
  return game;
}

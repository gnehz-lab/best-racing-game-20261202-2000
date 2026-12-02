// Sound, synthesised entirely in code with WebAudio: geared engine note for the player, a distant
// engine for the nearest rival, tyre squeal, wind, rumble, impacts, countdown beeps and a fanfare.
// Audio only starts after the first key press or click, as browsers require.
import { clamp } from './mathx.js';

export function createAudio() {
  let ac = null, master = null, noiseBuf = null, muted = false;
  let player = null, rival = null, squeal = null, wind = null, rumble = null;

  function noiseSource() {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    return src;
  }

  function engineVoice(panned) {
    const out = ac.createGain(); out.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800; lp.Q.value = 1.2;
    const shaper = ac.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = (i / 128) - 1; curve[i] = Math.tanh(x * 2.4); }
    shaper.curve = curve;
    const oscs = [['sawtooth', 1], ['sawtooth', 1.008], ['square', 0.5]].map(([type, mult]) => {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = 80;
      const g = ac.createGain(); g.gain.value = type === 'square' ? 0.5 : 0.7;
      o.connect(g); g.connect(shaper); o.start();
      return { o, mult };
    });
    // Rough idle: amplitude flutter at firing rate.
    const lfo = ac.createOscillator(); lfo.frequency.value = 24;
    const lfoGain = ac.createGain(); lfoGain.gain.value = 0.18;
    lfo.connect(lfoGain); lfoGain.connect(out.gain); lfo.start();
    shaper.connect(lp); lp.connect(out);
    let node = out;
    let pan = null;
    if (panned) { pan = ac.createStereoPanner(); out.connect(pan); node = pan; }
    node.connect(master);
    return { oscs, lp, out, pan, lfo };
  }

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5;
    const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    player = engineVoice(false);
    rival = engineVoice(true);
    const mk = (type, freq, q) => { const s = noiseSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); return { f, g }; };
    squeal = mk('bandpass', 1500, 7);
    wind = mk('lowpass', 500, 0.5);
    rumble = mk('lowpass', 160, 0.8);
  }

  function tone(freq, dur, type = 'sine', gain = 0.25, when = 0, slide = 0) {
    if (!ac) return;
    const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function burst(dur, freq, gain, type = 'lowpass') {
    if (!ac) return;
    const t0 = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }

  function setEngine(v, car, loud, throttleLoad) {
    const t = ac.currentTime, f = 52 + car.rpm * 190;
    v.oscs.forEach(({ o, mult }) => o.frequency.setTargetAtTime(f * mult, t, 0.03));
    v.lp.frequency.setTargetAtTime(380 + car.rpm * 1700 + throttleLoad * 900, t, 0.05);
    v.out.gain.setTargetAtTime(loud, t, 0.05);
    v.lfo.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  }

  return {
    start,
    get ready() { return !!ac; },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    /** Called every frame with the race being driven; `active` is false while paused or in menus. */
    update(race, active) {
      if (!ac) return;
      const p = race.player;
      if (!active) { for (const x of [player.out, rival.out, squeal.g, wind.g, rumble.g]) (x.gain || x).setTargetAtTime?.(0, ac.currentTime, 0.05); return; }
      const t = ac.currentTime;
      setEngine(player, p, 0.2 + 0.05 * p.ctrl.throttle, p.ctrl.throttle);
      // Nearest rival, quieter and panned by where it is.
      let best = null, bd = 1e9;
      for (const c of race.cars) { if (c === p) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
      if (best) {
        setEngine(rival, best, 0.14 * clamp(1 - bd / 900, 0, 1), best.ctrl.throttle);
        rival.pan.pan.setTargetAtTime(clamp((best.x - p.x) / 400, -1, 1), t, 0.05);
      }
      const onRoad = p.surface !== 'off';
      squeal.g.gain.setTargetAtTime(onRoad ? clamp(p.slip - 0.1, 0, 1) * 0.22 : 0, t, 0.04);
      squeal.f.frequency.setTargetAtTime(1300 + p.slip * 900 + p.speed, t, 0.05);
      wind.g.gain.setTargetAtTime(Math.pow(p.speed / 700, 2) * 0.16, t, 0.1);
      wind.f.frequency.setTargetAtTime(300 + p.speed * 1.6, t, 0.1);
      rumble.g.gain.setTargetAtTime((p.surface === 'off' ? 0.35 : p.surface === 'kerb' ? 0.2 : 0) * clamp(p.speed / 300, 0, 1) + p.scrape * 0.25, t, 0.05);
    },
    light(n) { tone(440, 0.22, 'sine', 0.28); },
    go() { tone(880, 0.55, 'square', 0.2); tone(1320, 0.55, 'sine', 0.16); },
    wall(power) { burst(0.25, 900, 0.5 * power); tone(70, 0.22, 'sine', 0.5 * power, 0, -30); },
    bump(power) { burst(0.14, 1800, 0.3 * power, 'bandpass'); tone(110, 0.12, 'triangle', 0.3 * power); },
    lap(best) { tone(660, 0.16, 'triangle', 0.22); tone(880, 0.26, 'triangle', 0.22, 0.12); if (best) tone(1320, 0.4, 'sine', 0.18, 0.26); },
    finish() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.24, i * 0.14)); },
    click() { tone(520, 0.06, 'square', 0.1); },
    confirm() { tone(520, 0.08, 'square', 0.12); tone(780, 0.12, 'square', 0.12, 0.07); },
  };
}

// Real-input playtest: opens the game normally in headless Chrome (no ?shot), starts a race from the
// title screen with real key events (Input.dispatchKeyEvent), drives it with a simple bang-bang keyboard
// controller that reads the game's read-only window.__game.snapshot(), and reports what actually happened:
// speed, lap counter, finish and results screen, restart/pause/menu keys, frame rate and every console error.
// Standard library only (Node 24 global WebSocket). Usage: node tools/playtest.mjs [--laps N] [--track 0-2] [--car 0-2] [--shot results.jpg]
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i === -1 ? fallback : process.argv[i + 1]; };
const LAPS = Number(arg('laps', 2)), TRACK = Number(arg('track', 0)), CAR = Number(arg('car', 0));
const SHOT = arg('shot', null);
const LAP_CHOICES = [1, 2, 3, 5];
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(gameDir, normalize(p)));
  if (!file.startsWith(gameDir + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const debugPort = 9600 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), 'playtest-'));
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--no-sandbox', '--mute-audio', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

let pageWs;
for (let i = 0; i < 100 && !pageWs; i++) {
  try { pageWs = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ }
  if (!pageWs) await sleep(100);
}
if (!pageWs) { console.error('Chrome did not start'); process.exit(2); }
const ws = new WebSocket(pageWs);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) consoleErrors.push(`console.${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) consoleErrors.push(`log.${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
};
const send = (method, params = {}) => new Promise((ok) => { const id = nextId++; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
const snap = async () => JSON.parse(await evaluate('JSON.stringify(window.__game.snapshot())'));

const KEYCODES = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Space: 32, KeyP: 80, Escape: 27, KeyR: 82, KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyM: 77, KeyT: 84 };
const keyDown = (code) => send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, windowsVirtualKeyCode: KEYCODES[code] ?? 0 });
const keyUp = (code) => send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, windowsVirtualKeyCode: KEYCODES[code] ?? 0 });
const tap = async (code) => { await keyDown(code); await sleep(70); await keyUp(code); await sleep(90); };

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html` });
for (let i = 0; i < 100 && (await evaluate('typeof window.__game')) !== 'object'; i++) await sleep(100);
await sleep(800);

// --- title screen: pick circuit, car and laps with the keyboard, start with Enter
let s = await snap();
check('opens on the title screen', s.mode === 'title', `mode=${s.mode}`);
for (let i = 0; i < TRACK; i++) await tap('ArrowRight');
await tap('ArrowDown');
for (let i = 0; i < CAR; i++) await tap('ArrowRight');
await tap('ArrowDown');
const want = LAP_CHOICES.indexOf(LAPS);
for (let i = 0; i < 6; i++) await tap('ArrowLeft');            // to the first choice (1 lap)
for (let i = 0; i < want; i++) await tap('ArrowRight');
await tap('Enter');
await sleep(400);
s = await snap();
check('Enter starts a race with the countdown', s.mode === 'race' && s.phase === 'countdown', `mode=${s.mode} phase=${s.phase} t=${s.t.toFixed(2)} laps=${s.laps} track=${s.track}`);
check('chosen lap count is used', s.laps === LAPS, `laps=${s.laps}`);

// --- frame rate as the page sees it (headless software rendering, so a floor, not a GPU number)
const fps = await evaluate(`new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else ok(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); })`);

// --- wait for GO, then drive with real keys
while ((await snap()).phase === 'countdown') await sleep(100);
s = await snap();
check('lights go out: race phase starts at t=0', s.phase === 'racing', `t=${s.t.toFixed(2)}`);

const held = new Set();
async function setKeys(want) {
  for (const k of [...held]) if (!want.has(k)) { await keyUp(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await keyDown(k); held.add(k); }
}
const samples = [];
let maxSpeed = 0, lastLap = 1, lapChanges = [], lastLog = -10, finishedAt = null, wrongKeys = 0;
const t0 = Date.now();
while (Date.now() - t0 < 420000) {
  s = await snap();
  if (s.mode === 'results') break;
  const p = s.player;
  maxSpeed = Math.max(maxSpeed, p.speedKmh);
  if (p.lap !== lastLap) { lapChanges.push({ lap: p.lap, t: s.t }); lastLap = p.lap; }
  if (s.t - lastLog >= 5) { lastLog = s.t; samples.push({ t: s.t, speed: p.speedKmh, lap: p.lap, place: p.place }); console.log(`  t=${s.t.toFixed(1)}s  ${p.speedKmh.toFixed(0)} km/h  lap ${p.lap}/${s.laps}  P${p.place}/${s.cars}  surface=${p.surface}`); }
  const want = new Set();
  if (!p.finished) {
    const e = s.hint.steerError;
    if (e > 0.07) want.add('KeyD'); else if (e < -0.07) want.add('KeyA');
    if (p.speedKmh < s.hint.targetKmh) want.add('KeyW');
    else if (p.speedKmh > s.hint.targetKmh + 11) want.add('KeyS');
  }
  await setKeys(want);
  await sleep(30);
}
await setKeys(new Set());
await sleep(600);
s = await snap();
check('speed rises well above walking pace', maxSpeed > 150, `max ${maxSpeed.toFixed(0)} km/h`);
check('lap counter advances', LAPS === 1 || lapChanges.length >= LAPS - 1, `changes=${JSON.stringify(lapChanges.map((c) => ({ lap: c.lap, at: +c.t.toFixed(1) })))}`);
check('results screen appears after the final lap', s.mode === 'results', `mode=${s.mode}`);
const me = s.player;
check('player is marked finished with a race time', me.finished && me.finishTime > 0, `place P${me.place}/${s.cars}, time ${me.finishTime?.toFixed(2)} s, lap times ${me.lapTimes.map((t) => t.toFixed(2)).join(' / ')}, best ${me.bestLap?.toFixed(2)}`);
check('lap count recorded equals race length', me.lapTimes.length === LAPS, `${me.lapTimes.length} lap times for ${LAPS} laps`);
if (s.results) console.log('  results: ' + s.results.map((r) => `${r.place}.${r.name}${r.finished ? ' ' + r.time.toFixed(1) + 's' : ' (racing)'}`).join('  '));
if (SHOT) { const c = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(SHOT, Buffer.from(c.result.data, 'base64')); console.log('  saved ' + SHOT); }

// --- results screen keys: Enter = race again; then pause, resume, restart and quit to the menu
await tap('Enter'); await sleep(400);
s = await snap();
check('Enter on results starts a new race', s.mode === 'race' && s.phase === 'countdown', `mode=${s.mode} phase=${s.phase}`);
await tap('KeyP'); await sleep(200); s = await snap();
check('P pauses', s.mode === 'pause', `mode=${s.mode}`);
const tPause = s.t; await sleep(500); const frozen = (await snap()).t === tPause;
check('paused race is frozen', frozen);
await tap('KeyP'); await sleep(200); s = await snap();
check('P resumes', s.mode === 'race', `mode=${s.mode}`);
await tap('KeyR'); await sleep(300); s = await snap();
check('R restarts the race', s.mode === 'race' && s.phase === 'countdown' && s.t < -3, `phase=${s.phase} t=${s.t.toFixed(2)}`);
await tap('Escape'); await sleep(200); await tap('ArrowDown'); await tap('ArrowDown'); await tap('Enter'); await sleep(400); s = await snap();
check('pause menu "quit to menu" returns to the title', s.mode === 'title', `mode=${s.mode}`);

check('no console errors or warnings', consoleErrors.length === 0, consoleErrors.length ? JSON.stringify([...new Set(consoleErrors)]) : '');
console.log(`\nframe rate seen by the page: ${fps.toFixed(1)} fps (headless, software rendered); wall hits by the player: ${s.wallHits}`);
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed`);
ws.close(); chrome.kill(); server.close();
try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
process.exit(failed ? 1 : 0);

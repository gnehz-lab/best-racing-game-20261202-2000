// Takes the screenshots listed in shots.json: serves game/ on localhost, launches headless Chrome with the
// DevTools protocol, loads each ?shot=... URL at 1280x720 and saves a JPEG into screenshots/.
// Standard library only (Node 24 global WebSocket). Usage: node tools/shoot.mjs [name-filter]
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
const filter = process.argv[2];
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')).filter((s) => !filter || s.name.includes(filter));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(gameDir, normalize(p)));
  if (!file.startsWith(gameDir + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const webPort = server.address().port;

const debugPort = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'shoot-'));
const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--no-sandbox', '--disable-gpu',
  '--hide-scrollbars', '--mute-audio', '--window-size=1280,720', '--force-device-scale-factor=1', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* chrome still starting */ }
    await sleep(100);
  }
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(await connect());
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let nextId = 1;
const pending = new Map();
let errors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) errors.push(`console.${msg.params.type}: ` + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url ?? ''));
};
const send = (method, params = {}) => new Promise((ok) => { const id = nextId++; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
mkdirSync(shotsDir, { recursive: true });

let failed = false;
for (const shot of shots) {
  errors = [];
  const t0 = Date.now();
  await send('Page.navigate', { url: `http://127.0.0.1:${webPort}/index.html${shot.query}` });
  let ready = false;
  for (let i = 0; i < 400 && !ready; i++) {
    await sleep(100);
    const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    ready = r.result?.result?.value === true;
    if (errors.length && !ready && i > 5) break;
  }
  if (!ready) { console.error(`${shot.name}: page never became ready`); failed = true; }
  await sleep(150);
  const cap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
  if (cap.result?.data) {
    const buf = Buffer.from(cap.result.data, 'base64');
    writeFileSync(join(shotsDir, shot.name), buf);
    console.log(`${shot.name}: ${(buf.length / 1024).toFixed(0)} KiB in ${Date.now() - t0} ms`);
  } else { console.error(`${shot.name}: capture failed`, JSON.stringify(cap.error)); failed = true; }
  for (const e of new Set(errors)) console.error(`  page error: ${e}`);
  if (errors.length) failed = true;
}
ws.close(); chrome.kill(); server.close();
try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
process.exit(failed ? 1 : 0);

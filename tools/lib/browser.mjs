// Shared by every tool that drives the page: a static server, a headless Chromium on the RTX 4060, an assert that
// it really is the 4060 (a silent software fallback looks different and takes ten times as long), and teardown on
// every exit path so nothing is ever left running.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

export const GPU_ARGS = [
  '--use-angle=d3d11',
  '--use-gl=angle',
  '--enable-gpu',
  '--enable-gpu-rasterization',
  '--ignore-gpu-blocklist',
  '--force_high_performance_gpu',
    '--autoplay-policy=no-user-gesture-required',
];

/** The graphics unit inside the processor, only for the device test (tools/devices.mjs). Windows writes down the number of every adapter at each start; with
 *  that number the browser opens on it. No flag is a proof: assertGPU() reads the name from the page afterwards. */
export function amdArgs() {
  const text = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\DirectX', '/s'], { encoding: 'utf8' }), all = text.split(/\r?\n(?=HKEY)/).filter((b) => /AMD Radeon/i.test(b) && /AdapterLuid\s+REG_QWORD\s+0x[0-9a-f]+/i.test(b));
  const newest = all.map((b) => ({ luid: BigInt(/AdapterLuid\s+REG_QWORD\s+(0x[0-9a-f]+)/i.exec(b)[1]), seen: BigInt(/LastSeen\s+REG_QWORD\s+(0x[0-9a-f]+)/i.exec(b)?.[1] ?? 0) })).sort((a, b) => (a.seen < b.seen ? 1 : -1))[0];
  if (!newest) throw new Error('Windows does not show an AMD Radeon unit');
  return [...GPU_ARGS.filter((a) => a !== '--force_high_performance_gpu'), '--use-adapter-luid=' + (newest.luid >> 32n) + ',' + (newest.luid & 0xffffffffn)];
}

const closers = [];
let leaving = false;

export async function bye(code = 0, why) {
  if (leaving) return;
  leaving = true;
  if (why) console.error('[teardown]', why);
  for (const close of closers.splice(0).reverse()) {
    try { await Promise.race([close(), new Promise((r) => setTimeout(r, 5000))]); } catch {}
  }
  process.exit(code);
}
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));

export function onExit(fn) { closers.push(fn); }

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.wasm': 'application/wasm',
};

/** Static server for one folder. `routes` handles POSTs (used by the recorder to receive frames). */
export async function serve(root, routes = {}) {
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (routes[url.pathname]) return routes[url.pathname](req, res, url);
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    if (!path.resolve(file).startsWith(path.resolve(root))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  onExit(() => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }));
  return `http://127.0.0.1:${srv.address().port}`;
}

/** The Chromium this Playwright wants, or the newest full one already on the machine. */
function findChromium() {
  const wanted = chromium.executablePath();
  if (fs.existsSync(wanted)) return undefined;
  const store = wanted.slice(0, wanted.search(/chromium[^\\/]*[\\/]/));
  const have = fs.readdirSync(store).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => b.split('-')[1] - a.split('-')[1]);
  for (const d of have) {
    for (const sub of ['chrome-win64', 'chrome-win']) {
      const exe = path.join(store, d, sub, 'chrome.exe');
      if (fs.existsSync(exe)) { console.log(`[browser] ${d}`); return exe; }
    }
  }
  return undefined;
}

// The tests never touch the real mouse, never take the focus and never open a window. Pointer lock is only played: a real one holds the
// cursor of whoever sits at this machine, also from a headless browser. --real uses the real lock, still headless, for when nobody is there.
export const REAL = process.argv.includes('--real');
const PLAYED = () => { let on = null; const tell = () => document.dispatchEvent(new Event('pointerlockchange')); Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => on }); Element.prototype.requestPointerLock = function () { on = this; setTimeout(tell, 0); return Promise.resolve(); }; Document.prototype.exitPointerLock = function () { if (on) { on = null; setTimeout(tell, 0); } }; };
/** Mouse and keys as events made inside the page. at: [x, y] in the window. */
export function input(page) {
  const fire = (type, o) => page.evaluate(([type, o]) => { const c = document.getElementById('view'), t = o.at && !document.pointerLockElement ? document.elementFromPoint(...o.at) ?? c : /^key/.test(type) ? document.activeElement ?? document.body : c, base = { bubbles: true, cancelable: true, clientX: o.at?.[0] ?? 0, clientY: o.at?.[1] ?? 0, button: o.button ?? 0, movementX: o.dx ?? 0, movementY: o.dy ?? 0 }; t.dispatchEvent(/^key/.test(type) ? new KeyboardEvent(type, { bubbles: true, cancelable: true, code: o.code, key: o.code }) : /^pointer/.test(type) ? new PointerEvent(type, base) : /wheel/.test(type) ? new WheelEvent(type, { ...base, deltaY: o.dy }) : new MouseEvent(type, base)); }, [type, o]);
  const I = { down: (button = 0) => fire('mousedown', { button }), up: (button = 0) => fire('mouseup', { button }), turn: (dx, dy = 0) => fire('mousemove', { dx, dy }), async click(at, button = 0) { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', ...(button ? ['contextmenu'] : ['click'])]) await fire(t, { at, button }); }, async key(code, ms = 0) { await fire('keydown', { code }); if (ms) await page.waitForTimeout(ms); await fire('keyup', { code }); }, hold: (code) => fire('keydown', { code }), let: (code) => fire('keyup', { code }),
    /** A menu entry by its words. */
    menu: (text) => page.evaluate((text) => { const b = [...document.querySelectorAll('.menu .it')].find((e) => e.textContent.includes(text)); if (!b) throw new Error('no menu entry ' + text); const o = { bubbles: true, cancelable: true }; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) b.dispatchEvent(new (/^p/.test(t) ? PointerEvent : MouseEvent)(t, o)); b.click(); }, text) };
  return I;
}

/** Launches headless Chromium. `channel: 'chromium'` is the new headless mode, which has the real GPU stack. */
export async function launch(o = {}) {
  if (o.headless === false) throw new Error('no visible browser windows on this machine');
  const b = await start(o); if (REAL) return b; const page = b.newPage.bind(b), context = b.newContext.bind(b); b.newPage = async (...a) => { const p = await page(...a); await p.addInitScript(PLAYED); return p; }; b.newContext = async (...a) => { const c = await context(...a); await c.addInitScript(PLAYED); return c; }; return b;
}
async function start({ headless = true, channel = null, card = 'nvidia' } = {}) {
  const args = card === 'amd' ? amdArgs() : GPU_ARGS;
  if (channel) { const b = await chromium.launch({ headless, channel, args }); onExit(() => b.close()); console.log(`[browser] ${channel} ${b.version()}`); return b; }
  const exe = findChromium();
  const how = exe ? { executablePath: exe, args: headless ? [...args, '--headless=new'] : args } : { channel: 'chromium', args };
  const browser = await chromium.launch({ headless, ...how });
  onExit(() => browser.close());
  return browser;
}

/** Prints the WebGL renderer and refuses anything that is not the discrete GPU. card 'amd': the unit in the processor and nothing else (tools/devices.mjs). */
export async function assertGPU(page, card = 'nvidia') {
  const name = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  console.log('[gpu]', name);
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) throw new Error('drawn by the processor: ' + name);
  if (card === 'amd' ? !/amd|radeon/i.test(name) || /nvidia/i.test(name) : !/nvidia/i.test(name)) throw new Error('not running on the ' + (card === 'amd' ? 'AMD unit: ' : 'NVIDIA GPU: ') + name);
  return name;
}

/** Collects console output; shader problems are fatal in captures. */
export function watchPage(page, { echo = false } = {}) {
  const errors = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' || /SHADER|THREE\.WebGLProgram|GL_INVALID|INVALID_OPERATION/i.test(text)) errors.push(text);
    if (echo || m.type() === 'error') console.log(`[page:${m.type()}]`, text.slice(0, 1600));
  });
  page.on('pageerror', (e) => { errors.push(String(e.stack || e)); console.log('[pageerror]', String(e.stack || e).slice(0, 2000)); });
  return errors;
}

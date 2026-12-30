// Opens the built page headless on the graphics card with its clock stopped, so tools can move time by hand.
// Our jobs share the card through lock files in the main folder, a file PAUSE stops all of them, and if another program
// needs the card, or its memory is short, we wait for a while first.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { serve, launch, assertGPU, watchPage, onExit } from './browser.mjs';

export const arg = (n, d) => { const i = process.argv.indexOf('--' + n); if (i < 0) return d; const v = process.argv[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
/** The main folder, also when this runs in a git worktree. PAUSE and the lock live there. */
export const HOME = (() => { try { return path.dirname(path.resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim())); } catch { return process.cwd(); } })();
/** While a file .work/SLOW is there, somebody is using this machine: then only one heavy job at a time, with a rest between two. */
export const SLOW = fs.existsSync(path.join(HOME, '.work', 'SLOW'));
const LOCKS = (SLOW ? ['card.lock'] : ['card-a.lock', 'card-b.lock']).map((f) => path.join(HOME, '.work', f)), nap = (ms) => new Promise((r) => setTimeout(r, ms)), alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export async function quiet() { let said = false; while (fs.existsSync(path.join(HOME, 'PAUSE')) || fs.existsSync('PAUSE')) { if (!said) console.log('[pause] PAUSE is there, waiting'); said = true; await nap(15000); } }
const card = () => { try { const [use, free] = execFileSync('nvidia-smi', ['--query-gpu=utilization.gpu,memory.free', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).split(',').map(Number); return { use, free }; } catch { return { use: 0, free: 9999 }; } };
const mine = new Set(), letGo = () => { for (const l of mine) { try { fs.unlinkSync(l); } catch { /* gone already */ } } mine.clear(); }; process.on('exit', letGo);
const grab = (l, label) => { try { fs.writeFileSync(l, JSON.stringify({ pid: process.pid, label, cwd: process.cwd(), since: new Date().toISOString() }), { flag: 'wx' }); mine.add(l); return true; } catch { let o = null; try { o = JSON.parse(fs.readFileSync(l, 'utf8')); } catch { /* being written */ } if (o && !alive(o.pid)) { try { fs.unlinkSync(l); } catch { /* somebody was quicker */ } } return o ?? {}; } };
/** Waits for the card. heavy: films and frame times, which also wait until other programs have calmed down. */
export async function takeCard(label = 'look', heavy = false, unit = 'nvidia') {
  if (unit === 'amd') { /* the small unit in the processor: nobody else uses it, one job at a time */ const l = path.join(HOME, '.work', 'card-amd.lock'); fs.mkdirSync(path.dirname(l), { recursive: true }); for (;;) { await quiet(); if (mine.has(l) || grab(l, label) === true) return; await nap(700); } }
  fs.mkdirSync(path.dirname(LOCKS[0]), { recursive: true }); let said = 0; const t0 = Date.now(); /* light jobs (stills) take either of two places, so two of them can run at once; heavy ones need both */
  for (;;) { await quiet(); if (LOCKS.every((l) => mine.has(l))) break; let who = null; if (heavy) { let all = true; for (const l of LOCKS) if (!mine.has(l)) { const o = grab(l, label); if (o !== true) { all = false; who = o; break; } } if (all) break; } else { let got = false; for (const l of [...LOCKS].reverse()) { const o = grab(l, label); if (o === true) { got = true; break; } who = o; } if (got) break; } if (Date.now() - said > 60000) { said = Date.now(); console.log('[card] waiting for', who?.label ?? '?', 'from', who?.cwd ?? '?'); } await nap(400 + Math.random() * 700); }
  const need = heavy ? 2600 : 1800, patience = heavy ? 12 * 60000 : 3 * 60000; let calm = 0; const t1 = Date.now(); while (Date.now() - t1 < patience) { const c = card(); if (c.free >= need && (!heavy || c.use < 45)) { if (++calm >= (heavy ? 3 : 1)) break; } else { if (!calm && Date.now() - said > 60000) { said = Date.now(); console.log('[card] busy: use', c.use + '%, free', c.free, 'MB'); } calm = 0; } await nap(heavy ? 1500 : 800); }
  const c = card(); console.log('[card] ours after', ((Date.now() - t0) / 1000).toFixed(0) + ' s, free', c.free, 'MB, used by others', c.use + '%'); await quiet();
}
export async function open({ w = 1280, h = 720, routes = {}, query = '?film', dir = 'dist', heavy = false, card: unit = 'nvidia', label = path.basename(process.argv[1] ?? 'tool') } = {}) {
  await takeCard(label, heavy, unit); onExit(letGo); try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* fine */ }
  const base = await serve(path.resolve(dir), routes), browser = await launch({ card: unit }), page = await browser.newPage({ viewport: { width: w, height: h } }), errors = watchPage(page); await page.goto(base + '/' + query); await assertGPU(page, unit);
  await page.waitForFunction(() => window.__lm?.ready || window.__shaderError, null, { timeout: 120000 }); await page.addScriptTag({ path: 'tools/pilot.js' });
  if (/film/.test(query)) await page.evaluate(([w, h]) => { const { r, view } = __lm, c = document.getElementById('view'); c.width = w; c.height = h; r.setSize(w, h, false); view.size(w, h); }, [w, h]);
  const check = () => { const e = [...new Set(errors)].filter((x) => !/X4000|X3595|X4008/.test(x)); if (e.length) throw new Error(e.slice(0, 3).join('\n---\n').slice(0, 5000)); }; check(); return { base, browser, page, errors, check };
}
/** One heavy job at a time on this machine, whatever it is: a browser, bots in Node, a film, a build. Whoever imports this file waits here for its turn, rests a few seconds and works with low priority. */
export async function turn(label = path.basename(process.argv[1] ?? 'tool')) { await quiet(); if (!SLOW) { try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* fine */ } return; } let said = 0; while (!mine.has(LOCKS[0]) && grab(LOCKS[0], label) !== true) { if (Date.now() - said > 120000) { said = Date.now(); console.log('[turn] waiting'); } await nap(1500 + Math.random() * 1500); await quiet(); } await nap(5000); try { os.setPriority(os.constants.priority.PRIORITY_LOW); } catch { /* fine */ } }
if (/[\\/]tools[\\/]/.test(process.argv[1] ?? '')) await turn();

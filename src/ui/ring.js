// The ring of sauce that closes while the game is being built. It is a film of our own scene (tools/loading-cook.mjs), because a film goes on rolling while the
// page is busy, and nothing else does. Here it only gets told how fast: every step has its share of the ring, as long as it took the last time (kept in the
// browser), and after every step that is really done the speed is set new for the way that is left. It never goes back, and it never stands full and waits.
const KEY = 'last-meatball-start', LAST = .95;
export class Ring {
  constructor(film, calm) {
    this.film = film; this.calm = calm; this.t0 = this.was = this.tick = performance.now(); this.place = 0; this.speed = 1; this.log = {}; this.turns = []; this.part = 0; this.set = -9e9; try { this.known = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { this.known = null; }
    this.ok = !!film && film.canPlayType?.('video/webm; codecs="vp9"') !== ''; if (this.ok) { film.muted = true; film.play?.().catch(() => {}); }
  }
  get long() { const d = this.film?.duration; return Number.isFinite(d) && d > 0 ? d : 15; }
  /** How much of the ring is closed. The film tells its place only when the page has been awake in between, so it is counted here. */
  get at() { const t = performance.now(); this.place = Math.min(1, this.place + (t - this.tick) / 1000 * this.speed / this.long); this.tick = t; return this.place; }
  /** Called when the page has just been awake: now the film knows. */
  look() { if (this.ok && this.film.currentTime > 0) { this.place = this.film.currentTime / this.long; this.tick = performance.now(); } }
  /** plan: [name, seconds it takes at first]. */
  plan(list) { this.list = list.map(([n, sec]) => ({ n, sec: Math.max(.03, this.known?.[n] ?? sec) })); this.glide(true); }
  /** The step n is done, or a part k of it (0 to 1). */
  step(n, k = 1) { const i = this.list?.findIndex((s) => s.n === n) ?? -1; if (i < 0) return; if (k < 1) { this.part = k; this.look(); this.glide(); return; } const t = performance.now(); this.log[n] = +((t - this.was) / 1000).toFixed(2); this.was = t; this.part = 0; this.list.splice(0, i + 1); this.glide(); }
  /** One speed for all that is left. Near the end it gets slower and slower instead of being full too early. */
  glide(now = false) { if (!this.ok || !this.list) return; const left = this.list.reduce((s, x, i) => s + x.sec * (i ? 1 : 1 - this.part), .15), at = this.at; this.rate(Math.min((LAST - at) * this.long / left, Math.max(.03, (.985 - at) * this.long / 2.5)), now); }
  /** A film stumbles when its speed is changed all the time: seldom, and only when it matters. */
  rate(v, now = false) { v = Math.max(.07, Math.min(8, v)); const t = performance.now(); if (!now && (t - this.set < 700 || Math.abs(v - this.speed) < this.speed * .12)) return; void this.at; this.set = t; this.speed = v; this.turns.push([+(t / 1000).toFixed(2), +v.toFixed(2), +this.place.toFixed(3)]); try { this.film.playbackRate = v; } catch { /* it keeps its speed */ } }
  /** Everything is ready: the ring closes, in at least so many seconds that it is a movement and not a flicker. */
  close() {
    try { localStorage.setItem(KEY, JSON.stringify({ ...this.known, ...this.log })); } catch { /* no memory here */ } this.list = null; if (!this.ok || this.calm) return new Promise((f) => setTimeout(f, 250)); this.look(); const f = this.film, left = (1 - this.at) * this.long, seen = (performance.now() - this.t0) / 1000, over = Math.max(.6, 1.9 - seen, Math.min(1.5, left / 6)); this.rate(left / over, true);
    return new Promise((go) => { const t0 = performance.now(), wait = () => { if (f.ended || f.currentTime > this.long * .997 || performance.now() - t0 > 4000) { f.pause(); go(); } else requestAnimationFrame(wait); }; wait(); });
  }
}

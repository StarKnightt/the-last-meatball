// How good the picture is, and who decides that. Four levels, and "auto", which walks along a ladder of small steps between them: first fewer pixels are worked
// out (the canvas keeps its size, view.js scales the picture up), then shadows, mirrors, blur, corners and steam get cheaper. Shapes, colours and light never change.
import { FULL } from './view.js';

/** goal: so many pixels are worked out, but never less than least times the width of the canvas. canvas: the most pixels it may have. */
export const LEVELS = {
  ultra: { goal: 9e9, least: 1, canvas: 3.7e6, ...FULL },
  high: { goal: 1.5e6, least: .75, canvas: 3.7e6, msaa: 4, shadow: 2048, taps: [14, 20], top: 256, topIn: 2, refl: .33, reflIn: 1, quick: false, bare: false, few: 1, near: 1e9, first: ['pasta'], ao: [3, 5], lens: 44, smear: true, air: .4, airMsaa: 4, fewer: [0, 1, 0, .5] },
  medium: { goal: .85e6, least: .6, canvas: 2.6e6, msaa: 2, shadow: 1536, taps: [10, 12], top: 256, topIn: 3, refl: .25, reflIn: 1, quick: false, bare: false, few: 1, near: 1e9, first: ['pasta'], ao: [2, 5], lens: 32, smear: true, air: .33, airMsaa: 0, fewer: [1, 1, 0, 1] },
  low: { goal: .27e6, least: .42, canvas: 2.1e6, msaa: 0, shadow: 1024, taps: [5, 9], top: 128, topIn: 2, refl: .2, reflIn: 2, quick: true, bare: true, few: .5, near: 45, first: ['pasta', 'pizza.pizza', 'pizza.slice', 'steak.peas', 'steak.half0', 'steak.half1', 'knife0'], ao: [2, 4], lens: 20, smear: false, air: .25, airMsaa: 0, fewer: [2, 2, 1, 6] },
};
/** The ladder of auto, best first: a level, the part of the canvas' width that is worked out, and what a picture costs there compared with the best (docs/ENGINE.md). */
const LADDER = [['ultra', 1, 1], ['ultra', .92, .88], ['high', .88, .70], ['high', .81, .61], ['high', .75, .54], ['medium', .72, .41], ['medium', .66, .35], ['medium', .61, .31], ['low', .60, .20], ['low', .55, .175], ['low', .50, .15], ['low', .45, .13], ['low', .40, .11]].map(([level, k, cost]) => ({ level, k, cost }));
/** Cards we know something about, as a part of an RTX 4060. Only the first guess: what is measured counts. */
const CARDS = [[/RTX\s*[45]0[6-9]0/i, 1.05], [/RTX\s*(PRO|A?\d{4})/i, .7], [/Radeon.*[678][4-9]0M/i, .2], [/RX\s*[67]\d{3}|RX\s*9\d{3}/i, .8], [/GTX\s*(1[06][6-8]0)/i, .4], [/GTX|Quadro|RX\s*[45]\d{2}/i, .22], [/Arc/i, .5], [/Apple M\d+ (Pro|Max|Ultra)/i, .6], [/Apple M\d/i, .3], [/Apple/i, .16], [/Radeon.*(Graphics|Vega)|Vega \d/i, .05], [/Iris|Xe/i, .08], [/Intel|UHD/i, .035], [/Adreno.*(7[3-9]|8)\d/i, .11], [/Adreno|Mali|PowerVR|Xclipse/i, .05]];
/** What the best picture costs on an RTX 4060: ms for everything that does not depend on the size, and per million pixels. */
const BASE = [4, 2.15], FEWEST = .2e6 /* pixels: less than that is another game */, KEY = 'last-meatball-look', middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

export class Quality {
  constructor({ view, game, r, canvas, touch = false }) {
    Object.assign(this, { view, game, r, canvas, touch }); this.level = 'auto'; this.showFps_ = false; this.onchange = null; this.kept = {}; try { this.kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* no memory here */ } if (this.kept.level === 'auto' || LEVELS[this.kept.level]) this.level = this.kept.level; this.showFps_ = !!this.kept.showFps;
    this.gaps = []; this.sum = 0; const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); this.name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); this.gl = gl; this.clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.asked = []; this.costs = []; this.count = 0; this.timing = false;
    const render = view.render; view.render = (...k) => { const q = this.begin(); render.apply(view, k); if (q) { gl.endQuery(this.clock.TIME_ELAPSED_EXT); this.asked.push(q); } };
    this.rung = -1; this.rest(1200); this.best = 0; this.log = [];
  }
  get now() { return this.level === 'auto' ? LADDER[this.rung]?.level ?? 'high' : this.level; }
  get showFps() { return this.showFps_; } set showFps(v) { this.showFps_ = !!v; this.keep(); }
  /** Pictures a second: from the middle of the gaps of the last second. */
  get fps() { const m = middle(this.gaps); return m ? Math.round(1000 / m) : 0; }
  set(level) { if (level !== 'auto' && !LEVELS[level]) return; if (level === 'auto' && this.level !== 'auto') { this.best = 0; this.rung = -1; } this.level = level; this.rest(1200); this.fit(); this.keep(); }
  keep() { try { localStorage.setItem(KEY, JSON.stringify({ level: this.level, showFps: this.showFps_, rung: this.level === 'auto' ? this.rung : this.kept.rung, at: this.level === 'auto' ? this.pixels : this.kept.at })); } catch { /* no memory here */ } }
  /** The size of the canvas and of the picture, and everything else that belongs to the level. */
  fit() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), edge = this.touch ? 2048 : 2560, most = Math.min(LEVELS[this.level === 'auto' ? 'high' : this.level].canvas, this.touch ? 1.6e6 : 9e9); let k = Math.min(devicePixelRatio || 1, 2); k = Math.min(k, Math.sqrt(most / (w * h)), edge / w, edge / h); const W = Math.round(w * k), H = Math.round(h * k); this.pixels = W * H;
    if (this.level === 'auto' && this.rung < 0) this.rung = this.guess(); const auto = this.level === 'auto', step = LADDER[this.rung], l = LEVELS[auto ? step.level : this.level], s = auto ? Math.min(1, Math.max(step.k, Math.sqrt(FEWEST / (W * H)))) : Math.min(1, Math.max(l.least, Math.sqrt(l.goal / (W * H)))), { goal, least, canvas: c, ...look } = l; void goal; void least; void c;
    if (this.canvas.width !== W || this.canvas.height !== H) this.r.setSize(W, H, false); this.view.set(look); this.view.size(Math.round(W * s), Math.round(H * s), W, H); this.onchange?.();
  }
  /** Where auto begins: where it was last time, or what the name of the card, the size of the picture and the memory let us hope for. Rather too low than too high. */
  guess() {
    const { rung, at } = this.kept; if (Number.isInteger(rung) && LADDER[rung] && Math.abs(Math.log((at || 1) / this.pixels)) < .1) return rung; let power = CARDS.find(([n]) => n.test(this.name))?.[1] ?? (this.touch ? .06 : .3); if (this.touch) power = Math.min(power, .3); if ((navigator.deviceMemory ?? 8) <= 4) power *= .6; this.power = power;
    const i = LADDER.findIndex((s) => this.model(s) / power < this.budget(s) * .72); return i < 0 ? LADDER.length - 2 : i;
  }
  /** ms on an RTX 4060 */
  model(s) { return (BASE[0] + BASE[1] * this.pixels / 1e6) * s.cost; }
  /** So long may a picture take. On the lowest level 45 a second are enough: fewer pixels would hurt more than the wait. */
  budget(s) { return s.level === 'low' ? 22 : 16.6; }
  rest(ms) { this.quiet = performance.now() + ms; this.win = []; this.costs = []; this.calm = 0; }
  begin() { if (!this.timing || this.level !== 'auto' || !this.clock || this.count++ % 5 || this.asked.length > 6) return null; const q = this.gl.createQuery(); this.gl.beginQuery(this.clock.TIME_ELAPSED_EXT, q); this.timing = false; return q; }
  read() { const { gl, clock } = this; while (this.asked.length && gl.getQueryParameter(this.asked[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.asked.shift(), bad = gl.getParameter(clock.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && ms > 0) this.costs.push(ms); } }
  /** Once per picture. ms: since the one before. */
  tick(ms, playing) {
    if (ms > 0 && ms < 1000) { this.gaps.push(ms); this.sum += ms; while (this.sum > 1000 && this.gaps.length > 1) this.sum -= this.gaps.shift(); } const now = performance.now(); if (this.level !== 'auto') { this.timing = false; return; } if (!playing || document.hidden || ms > 250) { this.timing = false; this.rest(700); this.asked.length && this.read(); return; }
    this.timing = true; this.read(); if (now < this.quiet) { this.costs.length = 0; return; } this.win.push(ms); if (this.win.length < 40 && this.win.reduce((a, b) => a + b, 0) < 900) return;
    const gap = middle(this.win), late = this.win.filter((v) => v > 1.4 * Math.max(16.7, this.budget(LADDER[this.rung]))).length / this.win.length, cost = this.costs.length > 2 ? middle(this.costs) : 0, step = LADDER[this.rung], due = this.budget(step); this.win = []; this.costs = this.costs.slice(-4);
    const slow = cost ? cost > due * .94 || (cost > due * .8 && late > .12) : gap > due * 1.22, early = (this.played ??= now, now - this.played < 6000);
    if (slow && !early && !this.again && (cost || gap) < due * 1.3) { this.again = true; return; } this.again = false; /* a short hiccup of something else is no reason */
    if (slow && this.rung < LADDER.length - 1) { // it takes too long: as many steps as it needs, but never far at once, and later only one
      if (this.lastDown && now - this.lastDown.at < 9000 && gap > this.lastDown.gap * .95 && !cost) { if (++this.vain >= 2) { this.go(-2); this.best = this.rung; this.rest(60000); this.vain = 0; return; } } else this.vain = 0; if (this.lastUp && now - this.lastUp < 12000) { this.best = this.rung + 1; this.bestAt = now; }
      const need = (cost || gap) / (due * .8); let n = 1; while (n < (early ? 4 : 2) && this.rung + n < LADDER.length - 1 && step.cost / LADDER[this.rung + n].cost < need) n++; this.lastDown = { at: now, gap }; this.go(n); this.rest(1600); return;
    }
    if (this.rung <= this.best) { if (this.best && now - (this.bestAt ?? 0) > 120000) this.best = Math.max(0, this.best - 1); return; } const next = LADDER[this.rung - 1], easy = cost ? cost * next.cost / step.cost < this.budget(next) * .74 && late < .1 : gap < 17.4 && late < .02; this.calm = easy ? this.calm + 1 : 0;
    if (this.calm >= (cost ? (now - this.played < 8000 ? 1 : 5) : 9)) { this.lastUp = now; this.go(-1); this.rest(cost ? 1500 : 4000); }
  }
  go(n) { this.rung = Math.max(0, Math.min(LADDER.length - 1, this.rung + n)); this.log.push([Math.round(performance.now()), this.rung]); this.fit(); this.keep(); }
}

// What plays when. Everything goes through say(), which either plays now or, for a recording, is written down and played later at the same moments.
// The sounds themselves are made by recipes.js (tools/ears.mjs cook) and unpacked by tape.js.
import { rand, room, SR } from './synth.js';

/** What goes on and on, and where it goes: the room falls silent before a strike, everything else does not. */
const LOOPS = { air: 'air', water: 'room', breath: 'room', roll: 'fx', wade: 'fx', wheel: 'fx', wipe: 'fx', wind: 'fx', rush: 'fx', fold: 'fx' }, ROOM = .17;
// The one tune of the game, on a glass, in five tones. Every plate you cross plays one line of it, the garden plays all four, slowly. A row of dodges climbs the same scale.
const [E, G, A, c, d, e] = [1.25, 1.5, 1.6875, 2, 2.25, 2.5];                                 // in parts of C5
const LINES = [[[E, G, A, c], [.5, .75]], [[c, A, G, E], [.421875, .625]], [[G, A, c, d], [.375, .5625]], [[e, d, A, c], [.25, .5, .75]]];
const TUNES = {
  /** i: which line, 0 to 3. */
  win: (i) => { const [up, low] = LINES[Math.max(0, Math.min(3, i))]; return [...up.map((r, k) => [.12 + k * .17 + (k === 3 ? .03 : 0), r, .62 + .1 * k]), ...low.map((r, k) => [.12 + 3 * .17 + k * .05, r, r < .3 ? .24 : .40])]; },
  tune: () => LINES.flatMap(([up, low], l) => { const t = l * 2.95; return [...up.flatMap((r, k) => { const at = t + [0, .56, 1.10, 1.70][k] + (l === 3 ? [0, .06, .16, .34][k] : 0), g = [.62, .56, .66, .88][k]; return [[at, r / 2, g], [at + .012, r, g * .30]]; }), ...low.map((r, k) => [t + 1.70 + (l === 3 ? .34 : 0) + .09 + k * .16, r, r < .3 ? .22 : .38 - .05 * k])]; }),
};
export class Sound {
  constructor(ctx, bank = null) {
    const c = this.c = ctx, G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; }; this.bank = bank ?? new Map(); this.r = rand(3); this.log = null; this.now = 0; this.last = {}; this.loops = {}; this.on = false;
    this.fx = G(); this.air = G(0); this.room = G(1); this.sum = G(MASTER); this.lim = c.createDynamicsCompressor(); for (const [k, v] of Object.entries({ threshold: -9, ratio: 5, attack: .002, release: .16, knee: 6 })) this.lim[k].value = v;
    const lo = c.createBiquadFilter(), roof = c.createWaveShaper(); lo.type = 'highpass'; lo.frequency.value = 180; this.rev = c.createConvolver(); this.send = G(.20); this.half = G(.5); roof.curve = ROOF; this.out = G();
    this.fx.connect(this.sum); this.fx.connect(this.send); this.room.connect(this.sum); this.room.connect(this.send); this.send.connect(lo); lo.connect(this.rev); this.rev.connect(this.sum); this.air.connect(this.sum); this.sum.connect(this.lim); this.lim.connect(this.half); this.half.connect(roof); roof.connect(this.out); this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = .4; this.much = G(); this.out.connect(this.tone); this.tone.connect(this.much); this.much.connect(c.destination); this.level = 1;
  }
  /** While the time stands still everything sounds as if from the next room. */
  dull(on) { const t = this.c.currentTime; this.tone.frequency.setTargetAtTime(on ? 420 : 20000, t, on ? .06 : .10); this.much.gain.setTargetAtTime(this.level * (on ? .55 : 1), t, .08); }
  /** 0 off to 1. */
  volume(v) { this.level = v; this.much.gain.setTargetAtTime(v, this.c.currentTime, .03); }
  put(n, b) { if (!this.bank.has(n)) this.bank.set(n, []); this.bank.get(n).push(b); }
  /** Starts unpacking and comes back at once. ready: a promise. Until a sound is there, playing it does nothing. */
  make() {
    const c = this.c, a = room(1.1, 5), b = c.createBuffer(2, a[0].length, SR); a.forEach((x, i) => b.copyToChannel(x, i)); this.put('reverb', b);
    return this.ready = import('./tape.js').then((t) => t.unroll(c, (n, b) => this.put(n, b))).then(() => { if (this.on) this.hang(); }).catch((e) => { console.warn('no sound:', e); });
  }
  begin(t = this.c.currentTime) { if (this.on) return; this.on = true; this.hang(t); }
  hang(t = this.c.currentTime) { const c = this.c; if (!this.rev.buffer) this.rev.buffer = this.bank.get('reverb')?.[0] ?? null; for (const n in LOOPS) { const buffer = this.bank.get(n)?.[0]; if (!buffer || this.loops[n]) continue; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), l = this.set?.[n]; s.buffer = buffer; s.loop = true; s.playbackRate.value = l?.r || 1; g.gain.value = 0; s.connect(g); g.connect(p); p.connect(this[LOOPS[n]]); s.start(t); this.loops[n] = { s, g, p }; if (l) this.apply({ loop: n, ...l }, t); } if (this.loops.air && !this.loops.air.on) { this.loops.air.on = true; this.loops.air.g.gain.value = 1; this.air.gain.setTargetAtTime((this.loud ?? ROOM) / ROOM, t, .5); } }
  /** e: { n: name, g: gain, p: pan, r: rate, d: delay, i: which one } or { loop, g, r, p } or { air: loudness, tau } */
  apply(e, t) {
    const c = this.c; if (e.loop) { const l = this.loops[e.loop]; if (l) { l.g.gain.setTargetAtTime(e.g, t, .05); l.s.playbackRate.setTargetAtTime(e.r, t, .06); l.p.pan.setTargetAtTime(e.p ?? 0, t, .06); } return; } if (e.air !== undefined) { const v = e.air / ROOM, tau = e.tau ?? .2; this.air.gain.setTargetAtTime(v, t, tau); this.room.gain.setTargetAtTime(Math.min(1, v), t, tau); return; }
    const list = this.bank.get(e.n); if (!list) return; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = list[e.i % list.length]; s.playbackRate.value = e.r; g.gain.value = e.g; p.pan.value = e.p; s.connect(g); g.connect(p); p.connect(this.fx); s.start(t + e.d);
  }
  say(e) { if (this.log) { this.log.push({ ...e, t: this.now }); return; } if (this.on && this.c.state === 'running') this.apply(e, this.c.currentTime); }
  /** g gain, p pan, r rate, d delay, vary: how much the rate wanders, gap: not again within so many seconds, i: which take (or line of the tune). */
  play(n, { g = 1, p = 0, r = 1, d = 0, vary = .04, gap = 0, i = null } = {}) {
    if (TUNES[n]) { for (const [at, k, v] of TUNES[n](i ?? 0)) this.say({ n: 'note', g: g * v, p: 0, r: r * k, d: d + at, i: 0 }); return; }
    if (gap) { if (this.now - (this.last[n] ?? -9) < gap) return; this.last[n] = this.now; } this.say({ n, g, p: Math.max(-.8, Math.min(.8, p)), r: r * (1 + (this.r() - .5) * 2 * vary), d, i: i ?? Math.floor(this.r() * 97) });
  }
  loop(n, g, r = 1, p = 0) { const l = (this.set ??= {})[n] ??= { g: 0, r: 0, p: 0 }; if (Math.abs(l.g - g) < .004 && (g < .004 || Math.abs(l.r - r) < .01 && Math.abs(l.p - p) < .04) && (g > 0 || l.g === 0)) return; l.g = g; l.r = r; l.p = p; this.say({ loop: n, g, r, p }); }
  /** How loud the room is: .17 is normal, 0 silent. */
  hush(v, tau) { this.loud = v; this.say({ air: v, tau }); }
}
/** Brings a whole dinner to about -18 LUFS (tools/ears.mjs dinner). */
const MASTER = .66;
/** The roof: straight up to .58, then rounder and rounder, never above .82 (-1.7 dB, so that also between two samples nothing passes -1 dB). It gets half of the signal, so it reaches up to 2. */
const ROOF = Float32Array.from({ length: 8193 }, (_, i) => { const x = (i / 8192 * 2 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < .58 ? a : .58 + .24 * Math.tanh((a - .58) / .24)); });

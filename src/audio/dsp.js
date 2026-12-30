// Numbers in, numbers out: filters, rooms, levels and measures for sound. Only the tools and the recipes use it, nothing of it is in the page.
export const SR = 48000;
export const blank = (sec) => new Float32Array(Math.ceil(sec * SR));
const TAU = 2 * Math.PI;

/** One two-pole filter, run over x. Gains in dB. */
function biquad(x, [b0, b1, b2, a1, a2]) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
const pass = (f, q, high) => { const w = TAU * Math.min(f, SR * .49) / SR, c = Math.cos(w), a = Math.sin(w) / 2 / q, n = 1 + a, k = high ? (1 + c) / 2 : (1 - c) / 2; return [k / n, (high ? -2 : 2) * k / n, k / n, -2 * c / n, (1 - a) / n]; };
/** Cut below / above f. n: how many times 12 dB per octave. */
export const hp = (x, f, n = 1, q = .707) => { for (let i = 0; i < n; i++) x = biquad(x, pass(f, q, true)); return x; };
export const lp = (x, f, n = 1, q = .707) => { for (let i = 0; i < n; i++) x = biquad(x, pass(f, q, false)); return x; };
export const bell = (x, f, q, db) => { const A = 10 ** (db / 40), w = TAU * f / SR, a = Math.sin(w) / 2 / q, c = Math.cos(w), n = 1 + a / A; return biquad(x, [(1 + a * A) / n, -2 * c / n, (1 - a * A) / n, -2 * c / n, (1 - a / A) / n]); };
/** Everything above f louder or softer by db. */
export const tilt = (x, f, db) => { const A = 10 ** (db / 40), w = TAU * f / SR, c = Math.cos(w), a = Math.sin(w) / 2 * Math.SQRT2, s = 2 * Math.sqrt(A) * a, n = (A + 1) - (A - 1) * c + s; return biquad(x, [A * ((A + 1) + (A - 1) * c + s) / n, -2 * A * ((A - 1) + (A + 1) * c) / n, A * ((A + 1) + (A - 1) * c - s) / n, 2 * ((A - 1) - (A + 1) * c) / n, ((A + 1) - (A - 1) * c - s) / n]); };

/** Played faster (k > 1: higher, shorter) or slower (bigger, heavier). */
export function speed(x, k) { if (k === 1) return x; if (k > 1) x = lp(x, SR * .47 / k, 2); const n = Math.floor(x.length / k), y = new Float32Array(n), H = 12; for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; let s = 0; for (let m = 1 - H; m <= H; m++) { const d = m - f, w = Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d) * (.5 + .5 * Math.cos(Math.PI * d / (H + 1))); s += (x[j + m] ?? 0) * w; } y[i] = s; } return y; }
export const fade = (x, a, b = 0) => { const y = Float32Array.from(x), n = y.length, A = Math.floor(a * SR), B = Math.floor(b * SR); for (let i = 0; i < Math.min(A, n); i++) y[i] *= .5 - .5 * Math.cos(Math.PI * i / A); for (let i = 0; i < Math.min(B, n); i++) y[n - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / B); return y; };
export const back = (x) => Float32Array.from(x).reverse();
export const gain = (x, g) => x.map((v) => v * g);
export const top = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
/** Loudest point becomes p. */
export const norm = (x, p = 1) => gain(x, p / (top(x) || 1));
/** Follows a curve: points are [second, gain]. */
export const shape = (x, pts) => { const y = Float32Array.from(x); let k = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; while (k < pts.length - 2 && t > pts[k + 1][0]) k++; const [t0, g0] = pts[k], [t1, g1] = pts[k + 1] ?? pts[k], u = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 1; y[i] *= g0 + (g1 - g0) * u; } return y; };
/** Layers: [second, sound, gain], each sound is brought to a top of 1 first. */
export const mix = (len, layers) => { const y = blank(len); for (const [at, x, g] of layers) { const o = Math.round(at * SR), k = g / (top(x) || 1); for (let i = Math.max(0, -o); i < x.length && o + i < y.length; i++) y[o + i] += x[i] * k; } return y; };
/** Rounds off what is too loud. The more push, the denser. */
export const push = (x, k) => { const m = Math.tanh(k); return x.map((v) => Math.tanh(v * k) / m); };
/** Holds the tops down without bending them: looks 2 ms ahead, lets go slowly. */
export function hold(x, max, rel = .06) { const n = x.length, L = 96, g = new Float32Array(n).fill(1), y = new Float32Array(n), k = Math.exp(-1 / rel / SR); for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > max) { const v = max / a; for (let j = Math.max(0, i - L); j <= i; j++) g[j] = Math.min(g[j], v); } } let e = 1; for (let i = 0; i < n; i++) { e = g[i] < e ? e + (g[i] - e) * .08 : 1 - (1 - e) * k; y[i] = x[i] * Math.min(e, Math.abs(x[i]) * e > max ? max / Math.abs(x[i]) : e); } return y; }
/** Noise under a recording: what is quieter than thr (share of the top) is pulled down. */
export function clean(x, thr = .02, rel = .05) { const m = top(x) * thr, k = Math.exp(-1 / rel / SR); let e = 0; return x.map((v) => { const a = Math.abs(v); e = a > e ? e + (a - e) * .02 : e * k; return v * Math.min(1, (e / m) ** 2); }); }

/** Spectrum in place, n a power of two. */
export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= n; l <<= 1) { const w = -TAU / l, h = l / 2; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), s = Math.sin(w * k); for (let a = k; a < n; a += l) { const b = a + h, r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m; } } } }
/** x in the room ir. wet: how much of the room. */
export function inRoom(x, ir, wet, tail = .6) { const n = x.length + Math.min(ir.length, Math.floor(tail * SR)); let N = 1; while (N < x.length + ir.length) N <<= 1; const a = new Float64Array(N), b = new Float64Array(N), c = new Float64Array(N), d = new Float64Array(N); a.set(x); c.set(ir); fft(a, b); fft(c, d); for (let i = 0; i < N; i++) { const r = a[i] * c[i] - b[i] * d[i], m = -(a[i] * d[i] + b[i] * c[i]); a[i] = r / N; b[i] = m / N; } fft(a, b); const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = (x[i] ?? 0) + a[i] * wet; return fade(y, 0, Math.min(.15, tail * .5)); }
/** Makes a loop of len seconds out of a longer piece: the end is blended into the beginning. */
export function loop(x, len, over = .5) { const n = Math.floor(len * SR), f = Math.min(Math.floor(over * SR), x.length - n), y = x.slice(0, n); for (let i = 0; i < f; i++) { const k = (i + .5) / f, a = Math.sin(k * Math.PI / 2), b = Math.cos(k * Math.PI / 2); y[i] = x[i] * a + x[n + i] * b; } return y; }

// ---- measures
const K1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585], K2 = [1, -2, 1, -1.99004745483398, .99007225036621];
/** Loudness as ears weigh it (ITU BS.1770), of the loudest 400 ms, in LUFS. chs: one or two channels. mono counts as played on both sides. */
export function loud(chs, win = .4) { const a = Array.isArray(chs) ? chs : [chs, chs], w = Math.floor(win * SR), q = a.map((x) => biquad(biquad(x, K1), K2)), n = a[0].length; let s = 0, m = 0; for (let i = 0; i < n + w; i++) { for (const x of q) { const v = x[i] ?? 0, o = i >= w ? x[i - w] ?? 0 : 0; s += v * v - o * o; } if (s > m) m = s; } return -.691 + 10 * Math.log10(m / w + 1e-12); }
/** Power per band of the whole sound. */
export function power(x, N = 4096) { const p = new Float64Array(N / 2); for (let o = 0; o === 0 || o + N / 2 < x.length; o += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[o + i] ?? 0) * (.5 - .5 * Math.cos(TAU * i / N)); fft(re, im); for (let k = 0; k < N / 2; k++) p[k] += re[k] ** 2 + im[k] ** 2; } return p; }
export function measure(x) {
  let pk = 0, at = 0, e = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) { pk = a; at = i; } e += a * a; }
  const W = 48, env = []; for (let i = 0; i < x.length; i += W) { let m = 0; for (let k = 0; k < W * 3; k++) m = Math.max(m, Math.abs(x[i + k] ?? 0)); env.push(m); } let t10 = env.findIndex((v) => v > pk * .1), t90 = env.findIndex((v) => v > pk * .9), end = env.length - 1; while (end > 0 && env[end] < pk * .001) end--; let mid = env.length - 1; while (mid > 0 && env[mid] < pk * .1) mid--;
  const p = power(x), hz = SR / 4096; let s = 0, c = 0; const bands = [[0, 150], [150, 600], [600, 2500], [2500, 7000], [7000, 20000]].map(() => 0), edge = [150, 600, 2500, 7000, 24000]; for (let k = 1; k < p.length; k++) { s += p[k]; c += p[k] * k * hz; bands[edge.findIndex((f) => k * hz < f)] += p[k]; }
  return { len: x.length / SR, peak: 20 * Math.log10(pk + 1e-9), at: at / SR, attack: (t90 - t10) * W / SR * 1000, body: mid * W / SR, tail: end * W / SR, centre: c / (s || 1), bands: bands.map((b) => Math.round(b / (s || 1) * 100)), ok: Number.isFinite(e) };
}

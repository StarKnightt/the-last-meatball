// The shape of the running fold: the same numbers for the card (GLSL) and for everything that rides on it (JS). No drawing in here.
// The fold is one line across the table, ahead at the sides like the arms of a bay, and a profile that is pushed along that line's normal.
import { clamp, mix, smooth } from '../core/gl.js';

export const TOE = -4.6, TAIL = 15.5, HIGH = 5.9, PINS = 6, N = 128;
const SLOPE = 2.3, U0 = 15, SOFT = 3;
/** Behind you the fold sags, so that you are always seen: how much lower it is there, and how wide that is (cm2). low: { x: where, y: 0..1 }. */
export const SAG = .62, SAGW = 30, sag = (x, low) => (low ? low.y * Math.exp(-((x - low.x) ** 2) / SAGW) : 0);
// [behind the line, height] from the toe over the crest to the tail: a lazy fold and one that curls over
const LAZY = [[-4.6, 0], [-3.6, .15], [-2.6, .7], [-1.9, 1.7], [-1.5, 2.9], [-1.1, 4.0], [-.35, 4.85], [.6, 5.15], [1.6, 5.0], [2.8, 4.4], [4.2, 3.5], [6, 2.4], [8, 1.4], [10.5, .6], [13.2, .12], [15.5, 0]];
const CURL = [[-4.6, 0], [-3.3, .10], [-2.0, .55], [-1.0, 1.5], [-.65, 2.8], [-1.05, 3.9], [-2.1, 4.45], [-3.05, 4.30], [-3.42, 4.52], [-3.15, 4.95], [-2.2, 5.42], [-.7, 5.78], [.9, 5.75], [2.6, 5.15], [4.6, 3.9], [6.8, 2.45], [9.2, 1.15], [11.8, .35], [15.5, 0]];
// The fold when it has caught you. You lie at -3 on this line, 1.7 round. Point by point the same cloth as CURL, so one shape can turn into the other:
// it breaks over you, then it lies on you, and beside you it lies on the table in low folds.
const BREAK = [[-4.6, 0], [-3.0, .02], [-1.3, .10], [-.2, .9], [.25, 2.6], [-.7, 4.3], [-3.2, 4.95], [-6.1, 3.5], [-7.9, .75], [-7.75, 1.7], [-6.5, 4.1], [-3.6, 5.75], [-.4, 6.1], [2.2, 5.4], [4.6, 3.9], [6.8, 2.45], [9.2, 1.15], [11.8, .35], [15.5, 0]];
const OVER = [[-4.6, 0], [-3.0, .02], [-1.3, .04], [-.75, .9], [-1.0, 2.4], [-1.9, 3.3], [-3.0, 3.55], [-4.9, 2.2], [-6.9, .22], [-6.5, .62], [-5.35, 1.95], [-4.3, 3.35], [-3.0, 3.88], [-1.7, 3.48], [-.2, 2.3], [2.0, 1.45], [6.0, .85], [10.5, .3], [15.5, 0]];
const DOWN = [[-4.6, 0], [-3.0, .02], [-1.4, .04], [-.2, .12], [.3, .25], [-.6, .4], [-2.6, .45], [-5.0, .35], [-6.9, .18], [-6.5, .62], [-5.2, 1.05], [-3.2, 1.0], [-1.0, 1.15], [1.5, 1.75], [4.2, 1.5], [7.0, 1.0], [9.6, .65], [12.0, .22], [15.5, 0]];
const cr = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t), same = (pts, at) => at.map((q) => { const i = Math.min(pts.length - 2, Math.floor(q)), p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], v = [0, 1].map((j) => cr(p[0][j], p[1][j], p[2][j], p[3][j], q - i)); return [v[0], Math.max(0, v[1])]; });
const even = (pts) => { const fine = [], at = [], c = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let k = 0; k < 24; k++) fine.push([0, 1].map((j) => c(p[0][j], p[1][j], p[2][j], p[3][j], k / 24))); } fine.push(pts[pts.length - 1]); const L = [0]; for (let i = 1; i < fine.length; i++) L.push(L[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1])); const all = L[L.length - 1], out = []; for (let i = 0, k = 0; i < N; i++) { const s = all * i / (N - 1); while (k < L.length - 2 && L[k + 1] < s) k++; const f = (s - L[k]) / (L[k + 1] - L[k] || 1); at.push(Math.min(pts.length - 1, (k + f) / 24)); out.push([mix(fine[k][0], fine[k + 1][0], f), Math.max(0, mix(fine[k][1], fine[k + 1][1], f))]); } return { pts: out, long: all, at }; };
const A = even(LAZY), B = even(CURL);
export const LONG = (A.long + B.long) / 2;
/** The profiles for the card, three rows: x, y lazy, z, w curling; breaking, on you; low folds. */
export const table = () => { const t = new Float32Array(N * 12), [br, ov, dn] = [BREAK, OVER, DOWN].map((p) => same(p, B.at)); for (let i = 0; i < N; i++) { t.set([...A.pts[i], ...B.pts[i]], i * 4); t.set([...br[i], ...ov[i]], (N + i) * 4); t.set([...dn[i], 0, 0], (2 * N + i) * 4); } arcs(br, ov).forEach((v, i) => { t[(2 * N + i) * 4 + 2] = v; }); return t; };
/** How much cloth lies between the toe and each point when it is over you, so that its threads are not pulled long. */
const arcs = (...all) => { const out = new Float32Array(N); for (const p of all) { let l = 0; for (let i = 1; i < N; i++) { l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); out[i] += l / all.length; } } return out; }, ARC = arcs(...[BREAK, OVER].map((p) => same(p, B.at)));
export const LONG2 = ARC[N - 1], arc = (q) => { const [i, f] = near(q); return mix(ARC[i], ARC[i + 1], f); };

/** Where the line of the fold runs at x, behind (+) or ahead (-) of its middle. */
const BAY = Float32Array.from({ length: 1202 }, (_, i) => -SLOPE * SOFT * Math.log(1 + Math.exp((i / 10 - U0) / SOFT))), bay = (x) => { const f = Math.min(1199.9, Math.abs(x) * 10), i = f | 0; return BAY[i] + (BAY[i + 1] - BAY[i]) * (f - i); };
export const line = (x, t) => bay(x) + .45 * Math.sin(x * .19 + t * .8) + .25 * Math.sin(x * .43 - t * 1.3);
export const tall = (x, t) => (1 + .09 * Math.sin(x * .21 + t * .7) + .05 * Math.sin(x * .57 + 1 - t * .9)) * mix(1, .80, smooth(20, 60, Math.abs(x)));
const curly = (x, t) => smooth(.15, .85, .5 + .5 * Math.sin(x * .13 + t * .9 + 1.3 * Math.sin(x * .07)));
export const SHAPE = /* glsl */`
float foldLine(float x){ return ${(-SLOPE * SOFT).toFixed(3)} * log(1. + exp((abs(x) - ${U0.toFixed(1)}) / ${SOFT.toFixed(1)})) + .45 * sin(x * .19 + uT * .8) + .25 * sin(x * .43 - uT * 1.3); }
float foldTall(float x){ return (1. + .09 * sin(x * .21 + uT * .7) + .05 * sin(x * .57 + 1. - uT * .9)) * mix(1., .80, smoothstep(20., 60., abs(x))); }
/** Where the fold has caught you. uOver: x, z of you, how far it has come over, how far it has sunk (0..1). uLump: how much of you is under it, and how high you still stand. The middle comes first. */
uniform vec4 uOver; uniform vec2 uLump; float foldOn(float x){ return uOver.z > 0. ? 1. - smoothstep(9., 17., abs(x - uOver.x)) : 0.; } float foldShut(float x){ float d = abs(x - uOver.x + .7 * sin(x * .9)), c = clamp(uOver.z * 1.5 - d * .045, 0., 1.); return c * c * (3. - 2. * c); } float foldSunk(float x){ float d = abs(x - uOver.x), c = clamp(uOver.w * 1.4 - d * .035, 0., 1.); return c * c * (3. - 2. * c); }
float foldCurl(float x){ return smoothstep(.15, .85, .5 + .5 * sin(x * .13 + uT * .9 + 1.3 * sin(x * .07))); }
`;
const near = (q) => { const f = clamp(q) * (N - 1), i = Math.min(N - 2, Math.floor(f)); return [i, f - i]; };
/** A point of the fold: x along the line, q 0..1 over the profile. up: 0..1 how far it has risen. Returns out = { x, y, z, nx, nz } (n: horizontal, points backwards). */
export function point(x, q, fold, t, up, out) { const e = .2, k = (line(x + e, t) - line(x - e, t)) / (2 * e), l = Math.hypot(k, 1), nx = -k / l, nz = 1 / l, [i, f] = near(q), c = curly(x, t), s = mix(mix(A.pts[i][0], A.pts[i + 1][0], f), mix(B.pts[i][0], B.pts[i + 1][0], f), c), y = mix(mix(A.pts[i][1], A.pts[i + 1][1], f), mix(B.pts[i][1], B.pts[i + 1][1], f), c), z = mix(mix(TOE, TAIL, q), s, up); out.x = x + nx * z; out.z = fold + line(x, t) + nz * z; out.y = y * tall(x, t) * up; out.nx = nx; out.nz = nz; return out; }
/** How high the fold stands over (x, z), as if it had no overhang. */
export function height(x, z, fold, t, up) { if (up < .01) return 0; const b = bay(x), far = z - fold - b; if (far < -12 || far > 42) return 0; const k = (bay(x + .5) - b) * 2, d = (far - .45 * Math.sin(x * .19 + t * .8) - .25 * Math.sin(x * .43 - t * 1.3)) / Math.sqrt(k * k + 1); if (d < -4.2 || d > TAIL) return 0; const s = d < .2 ? smooth(-4.2, .2, d) ** 1.25 : 1 - smooth(.2, 14.5, d) ** .8; return 5.4 * s * tall(x, t) * up; }

/** The lying linen, the same as LYING in cloth.js (without the dent under you). */
const crease = (d) => Math.exp(-Math.sqrt(d * d + .03) * 1.7), mod = (a, b) => a - b * Math.floor(a / b);
export function lying(x, z) { const o = smooth(11, 21, Math.abs(x)), cz = mod(z + 19, 38) - 19 + .25 * Math.sin(x * .11), cx = mod(x + 11, 34) - 17 + .2 * Math.sin(z * .13), a = x * .30 + .9 * Math.sin(z * .043 + 1) + .25 * Math.sin(z * .17), b = x * .13 - z * .19 + 1.1 * Math.sin(x * .09); return .06 * Math.sin(x * .23 + z * .05) * Math.sin(z * .11) + .03 * Math.sin(x * .7 - z * .31) + (.10 + .10 * o) * (crease(cz) * (.7 + .3 * Math.sin(x * .5)) + crease(cx) * (.7 + .3 * Math.sin(z * .4))) + o * (.30 * (.5 + .5 * Math.sin(a * 2)) ** 3 * (.6 + .4 * Math.sin(z * .06 + x * .3)) + .26 * (.5 + .5 * Math.sin(b)) ** 4 * (.5 + .5 * Math.sin(z * .05 + x * .11))); }
const along = (x) => x + Math.sign(x) * 4.5 * Math.log(1 + Math.exp((Math.abs(x) - 15) / 3)), SX = new Float64Array(64), SY = new Float64Array(64), SQ = new Float64Array(64);
const KNOTS = (() => { const o = []; for (let i = 0; i < N; i += 3) o.push(i); if (o[o.length - 1] !== N - 1) o.push(N - 1); return o; })(), AX = Float64Array.from(KNOTS, (i) => A.pts[i][0]), AY = Float64Array.from(KNOTS, (i) => A.pts[i][1]), BX = Float64Array.from(KNOTS, (i) => B.pts[i][0]), BY = Float64Array.from(KNOTS, (i) => B.pts[i][1]);
/** The linen as something hard to lean on: how far (x, y, z) is from it (y above the table), under 0 inside, and which way is out. This is the drawn shape with its lip and its folds,
 *  not height(): things that rest on it must not sink in. out = { d, x, y, z, on: 1 on the running fold, 0 on the table }. */
export function touch(x, y, z, fold, t, up, low, out) {
  out.x = 0; out.y = 1; out.z = 0; out.on = 0; const flat = y - lying(x, z), far = z - fold - bay(x); out.d = flat; if (up < .02 || far < -16 || far > 60 || y > 11) return out;
  let x0 = out.x0 !== undefined && Math.abs(out.x0 - x) < 18 ? out.x0 : x, k = 0, c = 0; for (let i = 0; ; i++) { // which point of the line is straight across from here
    const e = Math.exp((Math.abs(x0) - U0) / SOFT), g = e / (1 + e), sg = x0 < 0 ? -1 : 1, a = x0 * .19 + t * .8, b = x0 * .43 - t * 1.3, sa = Math.sin(a), sb = Math.sin(b); c = bay(x0) + .45 * sa + .25 * sb; k = -SLOPE * g * sg + .0855 * Math.cos(a) + .1075 * Math.cos(b); if (i > 3) break;
    const r = z - fold - c, w = 1 + k * k, st = (x - x0 + k * r) / Math.max(w * .7, w - (-SLOPE / SOFT * g * (1 - g) - .0162 * sa - .0462 * sb) * r); x0 += st; if (Math.abs(st) < .004) { c += k * st; break; } }
  out.x0 = x0; const l = Math.hypot(k, 1), nx = -k / l, nz = 1 / l, s = (x - x0) * nx + (z - fold - c) * nz; if (s < TOE - 8 || s > TAIL + 8) return out;
  const cu = curly(x0, t), hy = tall(x0, t) * up * (1 - SAG * sag(x0, low)); let n = 1; SX[0] = -60; SY[0] = 0; SQ[0] = 0; for (let i = 0; i < KNOTS.length; i++) { const q = KNOTS[i] / (N - 1); SX[n] = (TOE + (TAIL - TOE) * q) * (1 - up) + (AX[i] + (BX[i] - AX[i]) * cu) * up; SY[n] = (AY[i] + (BY[i] - AY[i]) * cu) * hy; SQ[n] = q; n++; } SX[n] = 90; SY[n] = 0; SQ[n] = 1; n++;
  let best = 1e9, bi = 0, bf = 0; for (let i = 0; i < n - 1; i++) { const ax = SX[i], ay = SY[i], ex = SX[i + 1] - ax, ey = SY[i + 1] - ay, g = ((s - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-9), f = g < 0 ? 0 : g > 1 ? 1 : g, dx = s - ax - ex * f, dy = y - ay - ey * f, d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; bf = f; } }
  const nor = (i) => { const ex = SX[i + 1] - SX[i], ey = SY[i + 1] - SY[i], e = Math.hypot(ex, ey) || 1; return [-ey / e, ex / e]; }; let [ux, uy] = nor(bi); if (bf > .999 && bi < n - 2) { const v = nor(bi + 1); ux += v[0]; uy += v[1]; } else if (bf < .001 && bi > 0) { const v = nor(bi - 1); ux += v[0]; uy += v[1]; } { const e = Math.hypot(ux, uy) || 1; ux /= e; uy /= e; }
  const px = SX[bi] + (SX[bi + 1] - SX[bi]) * bf, py = SY[bi] + (SY[bi + 1] - SY[bi]) * bf, q = mix(SQ[bi], SQ[bi + 1], bf), side = (s - px) * ux + (y - py) * uy < 0 ? -1 : 1, dist = Math.sqrt(best); if (dist > .02) { ux = side * (s - px) / dist; uy = side * (y - py) / dist; }
  const X = along(x0), on = q > .01 && q < .985 ? 1 : 0, f = on ? (.34 * Math.sin(X * 1.15 + 1.6 * Math.sin(X * .31) + q * 2.2) + .17 * Math.sin(X * 2.7 + 2 * Math.sin(X * .7) - q * 3)) * (1 - smooth(.35, 1.05, q)) * (.55 + .45 * Math.sin(X * .23 + 2)) * smooth(0, .14, q) * up : 0; const d = side * dist - f - (on ? 0 : lying(x, z) * (1 - on));
  out.d = d; if (uy < -.2 && s < 1) { ux = -.95; uy = .31; } /* under the lip: it shoves you out, not down */ out.x = nx * ux; out.y = uy; out.z = nz * ux; out.on = on * smooth(.05, .8, py); return out;
}

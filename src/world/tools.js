// What people eat with, apart from the first fork: shapes only (steel.js knows what they are made of). Each stands so that the point that strikes is at (0, 0, 0),
// up is +y, and the hand is far away at -z (the spoon: at -x).
import { Tool, Z, patch, part, forge } from './steel.js';
import { turned, moved, block } from './stuff.js';
import { smooth, mix, clamp, rng } from '../core/gl.js';
import { plateY } from './plate.js';
import { IcosahedronGeometry } from 'three';

const TAU = Math.PI * 2, soft = (a, b, k) => .5 * (a + b + Math.sqrt((a - b) ** 2 + k * k));
/** A tube along s with a rounded square cross section. f(s) -> { x, y, w, h }: middle and half sizes. to(X, Y, s) puts it into the world. */
const tube = (id, nu, nv, len, f, to, o = {}) => patch(nu, nv, id, (u, v) => { const s = len * v, k = f(s), a = u * TAU, c = Math.cos(a), q = Math.sin(a), n = 2 / (o.n ?? 2.6), X = Math.sign(c) * Math.abs(c) ** n * k.w, Y = Math.sign(q) * Math.abs(q) ** n * k.h, p = to(k.x + X, k.y + Y, s); return [p[0], p[1], p[2], o.along?.(s, p) ?? 9, o.edge?.(X, Y, k, s) ?? 1, o.extra ?? 0, a * (k.w + k.h) * .5, s]; });

/** A table knife: the edge lies on y = 0 along z from 12 (tip) to -12, then a bolster and a riveted handle. */
export function knife() {
  const L = 24, HI = 3.15, T = .135, lo = (s) => .62 * (1 - clamp(s / 4.6)) ** 2.1, hi = (s) => .70 + (HI - .70) * (1 - (1 - clamp(s / 7.6)) ** 2.3) - .22 * smooth(12, 24, s), thick = (s) => T * mix(.34, 1, smooth(0, 13, s) ** .8), parts = [], S = (v) => .004 + (L - .004) * (v * .55 + .45 * v * v);
  const at = (s, y, x) => { const a = lo(s), h = hi(s) - a; return [x, y, 12 - s, y - a, Math.min(y - a, a + h - y), 0, y, s]; }, bev = (s) => Math.min(.21, (hi(s) - lo(s)) * .32), cham = (s) => Math.min(.055, (hi(s) - lo(s)) * .12), wide = (s, k) => thick(s) * mix(.24, 1, k ** .72);
  for (const e of [1, -1]) parts.push(patch(4, 150, Z.polished, (u, v) => { const s = S(v), b = bev(s); return at(s, lo(s) + u * b, e * (.002 + u * wide(s, 0))); }), patch(26, 150, Z.ground, (u, v) => { const s = S(v), b = bev(s), c = cham(s), h = hi(s) - lo(s); return at(s, lo(s) + b + u * (h - b - c), e * wide(s, u)); }), patch(3, 150, Z.polished, (u, v) => { const s = S(v), c = cham(s), k = 1 - Math.cos(u * 1.35); return at(s, hi(s) - c + c * Math.sin(u * 1.5), e * (thick(s) - k * c * .8)); }));
  parts.push(patch(4, 150, Z.ground, (u, v) => { const s = S(v), w = thick(s) - cham(s) * .62; return at(s, hi(s), mix(-w, w, u)); }));
  const mid = 1.58, back = (X, Y, s) => [X, Y, -11.75 - s];
  parts.push(tube(Z.polished, 48, 26, 2.1, (s) => { const k = smooth(.15, 1.7, s), end = Math.sqrt(clamp(s / .10 + .02)); return { x: 0, y: mid, w: mix(.15, .80, k) * end, h: mix(1.40, 1.13, k) * (.86 + .14 * end) }; }, back, { n: 3.2 }));
  const hw = (s) => .80 + .10 * Math.sin(clamp(s / 10.8) * Math.PI) - .06 * smooth(8, 10.8, s), hh = (s) => 1.13 - .10 * Math.sin(clamp(s / 7) * Math.PI) + .34 * smooth(6.4, 10.6, s), hy = (s) => mid - .30 * smooth(6, 10.8, s); parts.push(tube(Z.dark, 56, 70, 11.2, (s) => { const e = Math.sqrt(clamp((11.2 - s) / .55) * (2 - clamp((11.2 - s) / .55))); return { x: 0, y: hy(s), w: hw(s) * mix(.72, 1, e) * (s > 11.19 ? 0 : 1), h: hh(s) * mix(.80, 1, e) * (s > 11.19 ? 0 : 1) }; }, (X, Y, s) => [X, Y, -13.85 - s], { n: 2.9 }));
  for (const s of [1.7, 5.0, 8.3]) for (const e of [1, -1]) parts.push(patch(24, 5, Z.brass, (u, v) => { const a = u * TAU, r = v * .27; return [e * (hw(s) + .012 + .035 * Math.sqrt(1 - v * v * .98)), hy(s) + Math.sin(a) * r, -13.85 - s + Math.cos(a) * r, 9, .27 - r, 0, Math.cos(a) * r, Math.sin(a) * r]; }));
  return new Tool(forge(parts));
}

/** A soup spoon in one piece: the lowest point of the bowl at 0, the bowl opens upwards, its tip towards +x, the handle at -x. */
const BOWL = 1.74, LINE = [0]; for (let i = 0; i < 311; i++) { const s = i * .1; LINE.push(LINE[i] + .1 * (.31 * smooth(5.6, 10.2, s) * (1 - .62 * smooth(11, 19, s)) - .10 * smooth(21, 29, s))); }
export function spoon() {
  const L = 31, NECK = 8.0, bowl = (s) => { const c = (s - 3.9) / (s < 3.9 ? 3.9 : 4.7); return Math.max(0, 1 - Math.abs(c) ** 2.15); }, w = (s) => { const b = 2.92 * Math.sqrt(bowl(s)) * (1 - .035 * (s - 3.9)), h = (mix(.40, .98, smooth(12, 27.5, s)) + .22 * (1 - smooth(8.4, 10.6, s))) * Math.sqrt(clamp((L - s) / 1.5) * (2 - clamp((L - s) / 1.5))); return s < 6.4 ? b : soft(b, h * smooth(6.4, 8.4, s), .22 * smooth(6.4, 7.4, s)); }, deep = (s) => BOWL * Math.max(0, 1 - Math.abs((s - 3.9) / (s < 3.9 ? 3.9 : 5.3)) ** (s < 3.9 ? 2.5 : 2.1)) ** (s < 3.9 ? .92 : mix(.92, 1.6, smooth(3.9, 7.5, s))), rise = (s) => { const t = clamp(s / .1, 0, 309.99), i = Math.floor(t); return mix(LINE[i], LINE[i + 1], t - i) + .05 * smooth(3, 0, s); }, thick = (s) => mix(.066, mix(.21, .105, smooth(11, 21, s)), smooth(6.8, 9.2, s));
  const S = (v) => .002 + (L - .004) * (v < .5 ? v * v * .3 + v * .62 : .385 + (v - .5) * 1.23), body = patch(88, 190, Z.polished, (u, v) => { const s = S(v), W = Math.max(.002, w(s)), a = u * TAU, z = W * -Math.cos(a), side = Math.sin(a) >= 0 ? 1 : -1, e = Math.min(W, mix(.085, .16, smooth(7, 10, s))), d = W - Math.abs(z), q = 1 - clamp(d / e), T = thick(s), t = z / W, y = BOWL - deep(s) * (1 - Math.abs(t) ** 2.5) + rise(s) + .07 * (1 - t * t) * smooth(10, 14, s) + T * Math.sqrt(1 - q * q) * side; return [3.9 - s, y + .07, z, Math.max(0, y - .2), d, s > 12.5 && side > 0 ? 1 : 0, z, s]; });
  return new Tool(forge([body]));
}
/** The sauce that stays in the bowl. */
export const puddle = () => new Tool(forge([patch(56, 12, Z.sauce, (u, v) => { const a = u * TAU, r = v * (1 + .05 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 7)); return [.1 + Math.cos(a) * r * 2.75, .60 + .07 * smooth(.8, 1, v) + .03 * Math.sin(a * 2 + v * 4), Math.sin(a) * r * 1.92, 0, (1 - v) * 1.9]; })]));

/** One chopstick, 24 long, its tip at 0, standing up: round where it pinches, square where it is held. */
export const stick = () => new Tool(forge([patch(40, 130, Z.lacquer, (u, v) => { const s = 24.6 * (v * .6 + .4 * v * v), a = u * TAU, r = mix(.235, .50, clamp(s / 24)) * Math.sqrt(clamp(s / .26) * (2 - clamp(s / .26))) * Math.sqrt(clamp((24.6 - s) / .2 + 1e-4)), k = smooth(9.6, 13, s), c = Math.cos(a), q = Math.sin(a), m = (Math.abs(c) ** 5 + Math.abs(q) ** 5) ** -.2, f = mix(1, m * .93, k); return [c * r * f, s, q * r * f, s, 1, 0, a * r, s]; })]));

/** A pizza wheel. disc: turns round x, its middle at 0. body: yoke, ferrule and a turned handle above it. */
export function wheel() {
  const R = 4.4, parts = [], B = 3.62; for (const e of [1, -1]) parts.push(patch(140, 14, Z.turned, (u, v) => { const a = u * TAU, r = mix(.5, B, v); return [e * (.085 - .012 * Math.sin(v * 3.1)), Math.cos(a) * r, Math.sin(a) * r, R - r, R - r, 0, Math.cos(a) * r, Math.sin(a) * r]; }), patch(140, 6, Z.turned, (u, v) => { const a = u * TAU, r = mix(B, R, v); return [e * mix(.085, .004, v), Math.cos(a) * r, Math.sin(a) * r, R - r, R - r, 0, Math.cos(a) * r, Math.sin(a) * r]; }));
  parts.push(part(moved(turned([[0, -.40], [.34, -.40], [.42, -.36], [.44, -.24], [1.02, -.22], [1.12, -.16], [1.14, -.08], [1.14, .08], [1.12, .16], [1.02, .22], [.44, .24], [.42, .36], [.34, .40], [0, .40]], 48), 0, 0, 0, 0, 0, Math.PI / 2), Z.polished, (x, y, z) => [9, 1, 0, y, z]));
  const flat = (x, y, z) => [9, 1, 0, z, y], arm = (e) => part(moved(block(.17, 6.6, 1.05, .075, 10), e * .56, -.55, 0), Z.polished, flat), cap = (e) => part(moved(turned([[0, 0], [.46, 0], [.50, .04], [.46, .16], [.22, .24], [0, .25]], 32), e * .64, 0, 0, 0, 0, e * -Math.PI / 2), Z.brass, flat);
  const body = [arm(1), arm(-1), cap(1), cap(-1), part(moved(block(1.42, .42, 1.12, .17, 12), 0, 5.72, 0), Z.polished, flat), part(moved(turned([[0, 0], [.95, 0], [1.02, .05], [1.02, .14], [.60, .30], [.50, .45], [.50, 1.0], [.74, 1.12], [.78, 1.2], [.78, 1.95], [.74, 2.0], [0, 2.0]], 48), 0, 6.05, 0), Z.polished, (x, y, z) => [9, 1, 0, Math.atan2(z, x) * .7, y])];
  body.push(patch(56, 90, Z.wood, (u, v) => { const s = v * 12.6, a = u * TAU, r = (.76 + .36 * smooth(0, 3.4, s) - .24 * smooth(2.6, 6.2, s) + .34 * smooth(6, 10.6, s) - .025 * (smooth(1.02, 1.08, s) - smooth(1.16, 1.22, s))) * Math.sqrt(clamp((12.6 - s) / 1.1) * (2 - clamp((12.6 - s) / 1.1))); return [Math.cos(a) * r, 8.0 + s, Math.sin(a) * r, 9, 1, 0, a * r, s]; }));
  return { disc: new Tool(forge(parts)), body: new Tool(forge(body)) };
}

/** A slice of seeded bread (outline and picture from a scan), 9.6 wide, 6.9 high, standing on its crust, its cut face towards +z. x can be folded (uBend). */
const CX = 116.3, CY = 102.3, OUT = [103, 100, 98, 98, 99.5, 104.5, 103, 103, 101.5, 100, 99.5, 98, 96, 97, 97, 95.5, 95.5, 93, 92.5, 92.5, 91.5, 92.5, 91.5, 91.5, 91.5, 92.5, 93.5, 94.5, 96, 97.5, 99, 102, 102.5, 106.5, 106.5, 110, 110, 110, 108, 109, 111.5, 111, 105.5, 105, 103, 104.5, 106.5, 108, 107.5, 111, 113.5, 112.5, 111.5, 111.5, 114.5, 119, 125.5, 126, 121.5, 115.5, 107, 101, 94.5, 91.5, 88, 87, 84.5, 82.5, 80.5, 79.5, 79.5, 77, 77, 76, 76.5, 78.5, 78.5, 81.5, 81, 82.5, 86.5, 89, 94.5, 98.5, 103.5, 112.5, 121.5, 131.5, 138.5, 140, 133, 129, 121, 120.5, 114, 107], K = .0402, out = (a) => { const t = ((a / TAU) % 1 + 1) % 1 * OUT.length, i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return mix(OUT[i % OUT.length], OUT[(i + 1) % OUT.length], s); };
export function crust() {
  const H = .98, bump = (x, y) => .05 * Math.sin(x * 1.9 + 1) * Math.cos(y * 1.6) + .03 * Math.sin(x * 4.3 + y * 3.1), at = (a, r, z, e, pull = 1) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return [x * K, y * K + 3.17, z, y * K + 3.17, e, 0, (CX + x * pull) / 256, (CY - y * pull) / 192]; }, E = .34; const face = (e) => patch(144, 34, Z.crumb, (u, v) => { const a = u * TAU, r = out(a) - 5 * (1 - 0) , q = r * v; return at(a, q, e * (H + bump(Math.cos(a) * q * K, Math.sin(a) * q * K) - .10 * smooth(.86, 1, v)), (1 - v) * 3); });
  const rim = patch(144, 18, Z.crust, (u, v) => { const a = u * TAU, r = out(a), t = (v * 2 - 1), z = t * (H - .10), k = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 6)); const p = at(a, r - 5 + 5.5 * k, z + bump(Math.cos(a) * r * K, Math.sin(a) * r * K) * t, 0, .985); return p; }); return new Tool(forge([face(1), face(-1), rim]));
}

/** The empty plate of the result: one smear of sauce (steel.js paints it) and a few crumbs. Its middle at 0, it stands on y = -.95. */
export function empty() {
  const D = rng(12), top = patch(160, 110, Z.china, (u, v) => { const a = u * TAU, r = 17.32 * v, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, plateY(r), z, 9, 1, 0, x, z]; }), E = plateY(17.32), rim = patch(160, 10, Z.china, (u, v) => { const a = u * TAU, b = v * Math.PI, r = 17.32 + .15 * Math.sin(b), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, E - .16 + .16 * Math.cos(b), z, 9, 1, 0, 30, a * 17]; }), low = patch(160, 40, Z.china, (u, v) => { const a = u * TAU, r = mix(17.32, 10.6, v), y = r > 11.2 ? Math.max(-.62, plateY(r) - .32 - .5 * smooth(17, 12, r)) : mix(-.62, -.95, smooth(11.2, 10.9, r)), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, y, z, 9, 1, 0, 30, a * 17]; }), bits = [];
  for (let i = 0; i < 15; i++) { const s = .07 + .16 * D() ** 2, a = D() * TAU, r = i < 9 ? 3 + 6 * D() : 8 + 7 * D(), x = Math.cos(a) * r * (i < 9 ? .8 : 1) + (i < 9 ? 2 : 0), z = Math.sin(a) * r, g = new IcosahedronGeometry(s, 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = 1 + .35 * Math.sin(p.getX(k) * 31 + i) * Math.cos(p.getY(k) * 27 + p.getZ(k) * 19); p.setXYZ(k, p.getX(k) * q * 1.3, p.getY(k) * q * .8, p.getZ(k) * q); } g.computeVertexNormals(); bits.push(part(moved(g, x, plateY(Math.hypot(x, z)) + s * .5, z, 0, D() * 6, 0), Z.crust, (X, Y, Q) => [9, 1, 0, .3 + .02 * X, .4 + .02 * Q])); }
  return new Tool(forge([top, rim, low, ...bits]));
}

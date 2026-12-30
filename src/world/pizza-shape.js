// The shape of the pizza as numbers: one formula for the floor you roll on, the crust, and the meshes made from both. No pictures, no shaders.
// Angles: 0 points away from us (-z), positive to the right. Seven slices, each a closed piece with its own cut faces, so a cut can really open.
import * as THREE from 'three';
import { clamp, mix, smooth, rng } from '../core/gl.js';

/** MELT: over how many cm the cheese runs out towards the missing slice, the ramp you come up on */
export const TOP = .42, SLOT = Math.PI / 8, SIZE = 45.4, MELT = 6;
const R4 = rng(4), BUB = Array.from({ length: 34 }, () => [R4() * 6.283, R4() * 17, .5 + R4() * 1.3, .10 + R4() * .28]).map(([a, r, s, h]) => [Math.cos(a) * r, Math.sin(a) * r, s, h]);
/** Soft waves in the cheese. The ball feels 35 % of them, and that is also what is drawn. */
export const bub = (x, z) => { let h = 0; for (const [a, b, s, k] of BUB) { const d = ((x - a) ** 2 + (z - b) ** 2) / (s * s); if (d < 6) h += k * Math.exp(-d); } return h + .05 * Math.sin(x * 1.1) * Math.cos(z * 1.3); };
/** How far a point is from the missing slice. */
const away = (x, z, r) => { const da = Math.abs(Math.atan2(x, z)) - SLOT; return da < 0 ? 0 : da > 1.5708 ? r : r * Math.sin(da); };
/** Height of the cheese without its small blisters: what ground() says, plus a thin lip where it has run out on the board. */
export const flat = (x, z) => { const r = Math.hypot(x, z), e = away(x, z, r), melt = smooth(0, MELT, e), lift = mix(melt, 1, smooth(16.4, 18.8, r)); return TOP * lift + bub(x, z) * .35 * smooth(19, 17, r) * smooth(0, .8, e) + .045 * smooth(.15, .5, e) * (1 - smooth(.5, 2.4, e)) * (1 - smooth(16.4, 18.8, r)); };

// noise round the rim that closes on itself
const T1 = rng(91), TAB = Float32Array.from({ length: 4096 }, () => T1() * 2 - 1), cell = (i, j, s) => TAB[(i * 73 + j * 1021 + s * 397) & 4095], ease = (t) => t * t * (3 - 2 * t);
const ringN = (an, n, s, y = 0) => { const q = ((an / 6.283185307 + 8) % 1) * n, i = Math.floor(q), f = ease(q - i), j = Math.floor(y), g = ease(y - j), a = mix(cell(i % n, j, s), cell((i + 1) % n, j, s), f), b = mix(cell(i % n, j + 1, s), cell((i + 1) % n, j + 1, s), f); return mix(a, b, g); };
const RB = rng(23), AIR = Array.from({ length: 78 }, (_, i) => ({ a: RB() * 6.283 - 3.1416, q: .16 + .56 * RB(), r: .35 + (i < 30 ? 1.35 : .45) * RB(), h: 0, burnt: RB() })).map((b) => ({ ...b, h: b.r * (.30 + .22 * RB()), burnt: b.r > 1 ? b.burnt * .75 : b.burnt }));
const mid = (an) => 20.92 + .16 * ringN(an, 5, 1) + .08 * ringN(an, 17, 2), half = (an) => 1.36 + .15 * ringN(an, 9, 3), tall = (an) => 1.62 * (1 + .34 * ringN(an, 7, 4) + .24 * ringN(an, 19, 5) + .09 * ringN(an, 43, 8));
export const foot = (an) => mid(an) - half(an);
/** The crust from its foot in the cheese (q 0) over the top (q .5) down to the board (q 1): [radius, height, how burnt]. */
export function crust(an, q) {
  const rc = mid(an), a = half(an), H = tall(an); let r, y, dr, dy; if (q < .5) { const p = q * Math.PI, c = Math.cos(p), s = Math.sin(p); r = rc - a * c ** .9; y = TOP + H * s ** .85; dr = -c; dy = s; } else { const p = (q - .5) * Math.PI, c = Math.max(0, Math.cos(p)), s = Math.sin(p); r = rc + 1.34 * s ** .9; y = (TOP + H) * c ** .8; dr = s; dy = c; }
  let out = (.07 * ringN(an, 53, 6, q * 9) + .035 * ringN(an, 131, 7, q * 21)) * Math.min(1, q * 8) * Math.min(1, (1 - q) * 7), burnt = 0; for (const b of AIR) { let d = an - b.a; if (d > 3.1416) d -= 6.2832; else if (d < -3.1416) d += 6.2832; d *= 20.9 / b.r; const e = (q - b.q) * 4.9 / b.r, l = d * d + e * e; if (l < 1) { const k = (1 - l) ** 1.4; out += b.h * k; burnt = Math.max(burnt, k * b.burnt); } }
  r += dr * out; y += dy * out; return [r - .30 * (1 - smooth(0, .55, y)) * (q > .5 ? 1 : 0), y, burnt];
}

/** Lines the wheel can take; the same as in places/pizza.js. */
const LINE = [0, 1, 2, 3].map((i) => { const a = Math.PI / 8 + i * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; });
/** Slices from sector numbers -3 .. 3 (0 is the far one). aE: distance to its two edges and which line that is (line * 2 + side, -1 the edge of the missing slice).
 *  aT: part (0 top, 1 cut face, 2 bottom), how far round the crust, depth in the cut face, how burnt. */
export function slices(which, fine = 1) {
  const nu = Math.round(64 * fine), nf = Math.round(100 * fine), nq = Math.round(40 * fine), nt = Math.max(2, Math.round(9 * fine)), P = [], N = [], E = [], T = [], I = [], pol = (an, r, y) => [Math.sin(an) * r, y, -Math.cos(an) * r];
  const at = (an, j) => { if (j <= nf) { const r = foot(an) * (j / nf) ** .9, x = Math.sin(an) * r, z = -Math.cos(an) * r; return [x, flat(x, z), z, 0, 0]; } const q = (j - nf) / nq, [r, y, b] = crust(an, q), p = pol(an, r, y); return [p[0], p[1], p[2], q, b]; };
  const cross = (a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (an, j, p) => { if (j < nf) { const e = .06, x = p[0], z = p[2], gx = (flat(x + e, z) - flat(x - e, z)) / (2 * e), gz = (flat(x, z + e) - flat(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; } const q = (j - nf) / nq, e = .003, f = .008, c = (a_, q_) => { const [r, y] = crust(a_, clamp(q_)); return pol(a_, r, y); }; return cross(sub(c(an + e, q), c(an - e, q)), sub(c(an, q + f), c(an, q - f))); };
  for (const k of which) {
    const m = k * Math.PI / 4, a0 = m - SLOT, a1 = m + SLOT, dir = [Math.sin(m), -Math.cos(m)], code = [a0, a1].map((a, s) => { if ((k === -3 && !s) || (k === 3 && s)) return -1; const d = [Math.sin(a), -Math.cos(a)]; let i = 0, best = 9; LINE.forEach((l, n) => { const c = Math.abs(l[0] * d[1] - l[1] * d[0]); if (c < best) { best = c; i = n; } }); const n = -LINE[i][1] * dir[0] + LINE[i][0] * dir[1]; return i * 2 + (n > 0 ? 1 : 0); }), far = (an, e, r) => { const d = Math.abs(an - e); return d > 1.5708 ? r : r * Math.sin(d); };
    let o = P.length / 3; for (let j = 0; j <= nf + nq; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, w = mix(u, .5 - .5 * Math.cos(u * Math.PI), .55), an = mix(a0, a1, w), p = at(an, j), n = norm(an, j, p), r = Math.hypot(p[0], p[2]); P.push(p[0], p[1], p[2]); N.push(...n); E.push(far(an, a0, r), code[0], far(an, a1, r), code[1]); T.push(0, p[3], 0, p[4]); if (i && j) { const d = o + j * (nu + 1) + i, c = d - nu - 1; I.push(c - 1, c, d - 1, c, d, d - 1); } }
    [a0, a1].forEach((an, s) => { o = P.length / 3; const flip = [Math.cos(an) * (s ? 1 : -1), 0, Math.sin(an) * (s ? 1 : -1)]; for (let j = 0; j <= nf + nq; j++) { const p = at(an, j), r = Math.hypot(p[0], p[2]), rb = Math.min(r, mid(an) + 1.04); for (let t = 0; t <= nt; t++) { const f = t / nt, R_ = mix(r, rb, f), q = pol(an, R_, p[1] * (1 - f)); P.push(...q); N.push(...flip); const other = far(an, s ? a0 : a1, R_); E.push(s ? other : 0, code[0], s ? 0 : other, code[1]); T.push(1, p[3], f, p[4]); if (j && t) { const d = o + j * (nt + 1) + t, c = d - nt - 1; I.push(c - 1, c, d - 1, c, d, d - 1); } } } });
    if (k === 0) { o = P.length / 3; const nb = 24; for (let j = 0; j <= nb; j++) for (let i = 0; i <= nb; i++) { const an = mix(a0, a1, i / nb), r = (mid(an) + .9) * j / nb, p = pol(an, r, .0); P.push(...p); N.push(0, -1, 0); E.push(far(an, a0, r), code[0], far(an, a1, r), code[1]); T.push(2, r > 19.5 ? 1 : 0, 1, 0); if (i && j) { const d = o + j * (nb + 1) + i, c = d - nb - 1; I.push(c - 1, d - 1, c, c, d - 1, d); } } }
  }
  const g = new THREE.BufferGeometry(), put = (n, v, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), s)); put('position', P, 3); put('normal', N, 3); put('aE', E, 4); put('aT', T, 4); g.setIndex(I); return g;
}

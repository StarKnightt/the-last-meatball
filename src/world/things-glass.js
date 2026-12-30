// Glass that is really looked through: a tumbler of water, a bottle of oil, the tumbler that has tipped over. The shape is one line turned round an axis; inside it
// every pixel follows its ray from wall to wall (glass, water, air) until it is out again and hits the table, you, or the room.
import * as THREE from 'three';
import { Thing, OAK, SHADE, LENSES, tOak, TABLE } from './things.js';
import { turned } from './stuff.js';
import { smooth, mix } from '../core/gl.js';

const FORM = {
  glass: { H: 12, W: .17, F: 1.05, R: (y) => mix(2.95, 3.55, y / 12) - .42 * Math.max(0, 1 - y / .6) ** 3, gl: 'return mix(2.95, 3.55, y / 12.) - .42 * pow(max(0., 1. - y / .6), 3.);', body: 'vec3(.060, .018, .034)', fill: 'vec3(.012, .004, .003)', n: 1.333 },
  bottle: { H: 22.9, W: .26, F: .8, R: (y) => mix(3.6, 1.24, smooth(12.4, 18.6, y)) - .5 * Math.max(0, 1 - y / .8) ** 3 + .26 * smooth(21.3, 21.6, y) * (1 - .35 * smooth(22.4, 22.9, y)), gl: 'return mix(3.6, 1.24, smoothstep(12.4, 18.6, y)) - .5 * pow(max(0., 1. - y / .8), 3.) + .26 * smoothstep(21.3, 21.6, y) * (1. - .35 * smoothstep(22.4, 22.9, y));', body: 'vec3(.80, .20, .78)', fill: 'vec3(.010, .036, .62)', n: 1.47 },
};
const f3 = (v) => v.toFixed(3);
const FRAG = (f, kind) => OAK + SHADE + /* glsl */`uniform mat4 uM; uniform vec4 uLiquid; uniform float uFar; const float H = ${f3(f.H)}, W = ${f3(f.W)}, FL = ${f3(f.F)}, NF = ${f3(f.n)};
float R(float y){ ${f.gl} }
float fo(vec3 p){ return max((length(p.xz) - R(p.y)) * .95, max(-p.y, p.y - H)); } float fi(vec3 p){ float r = (length(p.xz) - R(p.y) + W) * .95, b = FL + .10 * dot(p.xz, p.xz) * .12 - p.y; float h = clamp(.5 + .5 * (r - b) / .5, 0., 1.); return mix(b, r, h) + .5 * h * (1. - h); } float fl(vec3 p){ return dot(p, uLiquid.xyz) - uLiquid.w - .13 * exp(fi(p) * 9.); }
vec3 go(vec3 p){ const vec2 e = vec2(.004, 0.); return normalize(vec3(fo(p + e.xyy) - fo(p - e.xyy), fo(p + e.yxy) - fo(p - e.yxy), fo(p + e.yyx) - fo(p - e.yyx))); } vec3 gi(vec3 p){ const vec2 e = vec2(.004, 0.); return normalize(vec3(fi(p + e.xyy) - fi(p - e.xyy), fi(p + e.yxy) - fi(p - e.yxy), fi(p + e.yyx) - fi(p - e.yyx))); }
vec3 roomSeen(vec3 d, float lod){ vec3 c = textureLod(tEnv, d, lod).rgb * uTint; float l = max(c.r, max(c.g, c.b)); return c * (l > 1. ? (1. + (pow(l, .34) - 1.) * .62) / l : 1.); }
/** What a ray meets once it has left the glass. */
vec3 beyond(vec3 o, vec3 d){ vec3 q = o - uBall.xyz; float b = dot(q, d), D = b * b - dot(q, q) + uBall.w * uBall.w; if (D > 0. && -b - sqrt(D) > 0.) { vec3 h = o + d * (-b - sqrt(D)), n = normalize(h - uBall.xyz); return mix(vec3(.13, .045, .018), vec3(.42, .055, .018), smoothstep(-.2, .3, vnoise(h * 1.3))) * (uSunCol * max(dot(n, uSun), 0.) * .9 + around(h, n)) + .05; }
  if (d.y < -.004) { float t = (${f3(TABLE)} - o.y) / d.y; vec3 p = o + d * t; if (p.x > -62. && p.x < 74. && p.z > -380. && p.z < 46.) { vec4 m; float g = .02 + t * .003, ao, shg = 1.; vec3 thrown = vec3(0.), c = oak(p.xz, vec2(g, 0.), vec2(0., g / max(-d.y, .1)), 0., m); float far = things(p.xz, ao); ${LENSES} float sh = min(far, uView == 0 ? shadowed(p, vec3(0., 1., 0.)) : 1.); vec3 L = uSunCol * uSun.y * sh * (vec3(shg) + thrown) + around(p, vec3(0., 1., 0.)) * ao; float F = schlick(-d.y, .045) * .6; return c * L * (1. - F) + roomSeen(reflect(d, vec3(0., 1., 0.)), 3.) * F; } }
  return roomSeen(d, 1.6); }
void main(){ if (uView == 2 && vW.y < uFloor) discard; mat3 M = mat3(uM); vec3 w = normalize(vW - uEye), d = w * M, p = vL, n = normalize(vN), col = vec3(0.), thr = vec3(1.); vec3 q = p + d * .02; int m = fi(q) < 0. ? (fl(q) < 0. ? 2 : 0) : 1; float sh = sunlight(vW, n);
  if (m == 1) { vec3 nl = normalize(n * M); if (dot(nl, d) > 0.) nl = -nl; float F = schlick(max(-dot(nl, d), 0.), .042); vec3 r = M * reflect(d, nl); vec3 hv = normalize(uSun - w); col += mirror(r, .04) * F + uSunCol * min(ggx(max(dot(M * nl, hv), 0.), .004) * .02, 9.) * sh; thr *= 1. - F; d = refract(d, nl, 1. / 1.5); }
  int NB = uView == 0 ? 9 : 5; bool out_ = false; for (int b = 0; b < NB; b++) { float t = .014, D; int hit = 0; for (int i = 0; i < 30; i++) { q = p + d * t; if (m == 1) { float a = -fo(q), c = fi(q); D = min(a, c); hit = a < c ? 0 : 1; } else { if (q.y > H) { hit = 3; break; } float a = -fi(q), c = abs(fl(q)); D = min(a, c); hit = a < c ? 1 : 2; } if (D < .0025) break; t += max(D, .008); }
    p += d * t; thr *= m == 1 ? exp(-t * ${f.body}) : m == 2 ? exp(-t * ${f.fill}) : vec3(1.); if (hit == 3) { out_ = true; break; } vec3 nn = hit == 0 ? go(p) : hit == 1 ? gi(p) : uLiquid.xyz; if (dot(nn, d) > 0.) nn = -nn; int nx = hit == 0 ? 3 : hit == 2 ? 2 - m : m == 1 ? (fl(p) < 0. ? 2 : 0) : 1; float na = m == 1 ? 1.5 : m == 2 ? NF : 1., nb = nx == 1 ? 1.5 : nx == 2 ? NF : 1., eta = na / nb; vec3 r = refract(d, nn, eta); if (dot(r, r) < .01) { d = reflect(d, nn); continue; }
    float f0 = (na - nb) / (na + nb); f0 *= f0; float F = schlick(max(-dot(nn, d), 0.), f0); if (F > .004) { vec3 rr = M * reflect(d, nn); col += thr * F * (mirror(rr, .10) + uSunCol * 30. * pow(max(dot(rr, uSun), 0.), 700.) * sh); } thr *= 1. - F; d = r; if (nx == 3) { out_ = true; break; } m = nx; }
  if (!out_) thr *= .75; vec3 o = (uM * vec4(p, 1.)).xyz, wd = normalize(M * d); col += thr * beyond(o, wd); if (!(col.r + col.g + col.b >= 0.)) col = vec3(.4); if (uFar > 0.) { vec3 v = -w, fr = refract(w, n, ${kind === 'glass' ? '.78' : '.75'}), b = textureLod(tEnv, normalize(vec3(-fr.x, ${kind === 'glass' ? 'mix(-fr.y, fr.y, step(9., vW.y))' : 'fr.y'}, fr.z)), 2.5).rgb; float F = schlick(max(dot(n, v), 0.), .05); vec3 c = b * ${kind === 'glass' ? 'vec3(.86, .92, .90) * mix(1., .55, pow(1. - abs(dot(n, v)), 2.))' : 'mix(vec3(.45, .55, .36), vec3(.62, .48, .06), step(vW.y, 12.)) * .8'} + mirror(reflect(-v, n), .05) * F; col = mix(col, min(c, vec3(9.)), uFar); }
  o_col = vec4(min(col, vec3(12.)), uView == 2 ? 1. : .45); }`;
/** kind: 'glass' or 'bottle'. level: height of what is in it, in cm along the world's up, from the point the glass stands on. */
export class Glass extends Thing {
  constructor(kind) { const f = FORM[kind], pts = [[0, 0]]; for (let i = 0; i <= 90; i++) { const y = f.H * (i / 90) ** 1.25; pts.push([f.R(y), y]); } pts.push([0, f.H]); super(turned(pts, 160), FRAG(f, kind), { tOak, uFar: { value: 0 }, uLiquid: { value: new THREE.Vector4(0, 1, 0, -9) } }, { side: THREE.FrontSide }); }
  /** Worked out again whenever it is moved: the water stays level. */
  fill(worldY) { const up = new THREE.Vector3(0, 1, 0).transformDirection(this.M.clone().invert()), o = new THREE.Vector3().setFromMatrixPosition(this.M); this.u.uLiquid.value.set(up.x, up.y, up.z, worldY - o.y); return this; }
}

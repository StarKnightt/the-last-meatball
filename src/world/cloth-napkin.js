// A napkin, ironed and folded: flat, four plies one on the other like steps, hems, and the blue stripes of the napkin by the river.
// It is soft: where nothing holds a corner up, the corner hangs down (uSag, worked out in cloth-riders.js).
import * as THREE from 'three';
import { G, duo } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';
import { LINEN, pictures } from './cloth.js';
import { sheet, join } from './stuff.js';

/** Half its length, half its width, how thick a ply is, and how much shorter every ply is than the one below it (x at the open end, z on both sides). */
export const HX = 6.4, HZ = 4.9; export const THICK = .72; const T = .080, STEP = .178, SX = .20, SZ = .09;
const ply = (k) => sheet(112, k === 3 ? 34 : 18, (u, v) => {
  const a = u * 6.28318, c = Math.cos(a), s = Math.sin(a), hx = HX - SX * k / 2, hz = HZ - SZ * k, R = (Math.abs(c / hx) ** 14 + Math.abs(s / hz) ** 14) ** (-1 / 14), w = k === 3 ? v : .5 + .5 * v; let r, y;
  if (w < .62) { r = (R - T) * (w / .62) ** .8; y = T; } else if (w < .86) { const p = (w - .62) / .24 * Math.PI; r = R - T + T * Math.sin(p); y = T * Math.cos(p); } else { r = (R - T) * (1 - (w - .86) / .14); y = -T; }
  const x = c * r - SX * k / 2, z = s * r, f = (k + 1) / 4, fold = Math.exp(-(x + HX) / 1.1), open = Math.max(0, x / HX + Math.abs(z) / HZ - 1.05); // thicker at the closed fold, the open corners stand up a little
  return [x, T + k * STEP + y + f * (.075 * Math.sin(x * .55 + .8) * Math.cos(z * .6) + .045 * Math.sin(x * 1.25 - z * .7) + .05 * Math.exp(-((x * .9 + z * .25 - .4) ** 2) * 3.)) /* the last one: where it was folded once more */ + .07 * f * fold * (.8 + .2 * Math.sin(z * 1.3)) + .12 * f * f * open, z, k];
}, true);

const VERT = `precision highp float; in float tone; uniform mat4 uPV, uM; uniform vec4 uSag; out vec3 vL, vN0, vW, vN; out float vT;
#ifdef VEL
uniform mat4 uPVp, uMp; out vec4 vNow, vWas;
#endif
float droop(vec2 p){ vec2 q = clamp(p / vec2(${HX.toFixed(1)}, ${HZ.toFixed(1)}), -1., 1.), w = q * .5 + .5; return mix(mix(uSag.x, uSag.y, w.x), mix(uSag.z, uSag.w, w.x), w.y) * .5 * dot(q, q); }
void main(){ vL = position; vT = tone; vN0 = normal; vec3 p = position; float d = droop(p.xz); vec2 g = vec2(droop(p.xz + vec2(.1, 0.)), droop(p.xz + vec2(0., .1))) - d; p.y -= d; vec3 n = normalize(normal + vec3(g.x, 0., g.y) * 10. * normal.y); vN = mat3(uM) * n; vW = (uM * vec4(p, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.);
#ifdef VEL
vNow = gl_Position; vWas = uPVp * uMp * vec4(p, 1.);
#endif
}`;
const FRAG = LIGHT + NOISE + LINEN + `uniform vec3 uEye; uniform mat4 uM; in vec3 vL, vN0, vW, vN; in float vT; out vec4 o_col;
void main(){ vec3 v = normalize(uEye - vW), ng = normalize(vN); if (dot(ng, v) < 0.) ng = -ng; vec3 p = vL; float k = floor(vT + .5), side = 1. - smoothstep(.45, .85, abs(normalize(vN0).y)), y = p.y - ${T.toFixed(3)} - k * ${STEP.toFixed(3)};
  float ex = ${HX.toFixed(1)} - ${SX.toFixed(2)} * k - p.x, ez = ${HZ.toFixed(1)} - ${SZ.toFixed(2)} * k - abs(p.z), e = min(ex, ez), closed = smoothstep(-5.6, -6.1, p.x); vec2 m = vec2(p.x + 3.1 * k, p.z + 1.7 * k + y * side * 2.), b; float t; linen(m, t, b);
  vec3 X = normalize(mat3(uM) * vec3(1., 0., 0.)), B = normalize(cross(X, ng) + 1e-4), n = ng; float px = length(fwidth(p.xz)), far = smoothstep(.10, .02, px);
  n = normalize(n + (X * b.x + B * b.y) * .85 * far * (1. - side) + X * .10 * vnoise(vec3(p.xz * .9, k)) + B * .10 * vnoise(vec3(p.xz * .9, k + 7.)));
  // stripes at both ends, woven in; they go through all plies
  float w = .03 * vnoise(vec3(p.xz * 8., 1.)), d = min(abs(p.x - 3.1), abs(p.x + 3.9)), s1 = max(smoothstep(.56, .52, d + w), smoothstep(.11, .08, abs(d - .98) + w)), tw = .82 + .18 * sin((p.x + p.z) * 34.) * far; Skin s; s.p = vW; s.ng = ng; s.v = v; s.base = vec3(.835, .795, .715) * mix(1., t, .9); s.base = mix(s.base, vec3(.070, .125, .250) * (.65 + .5 * t), s1 * .92 * tw);
  // the hem: a thicker rim with a seam
  float seam = smoothstep(.035, .012, abs(e - .62)) * smoothstep(.12, .07, abs(fract((p.x + p.z) * 2.9) - .5) * .32); s.base *= 1. - .30 * seam * (1. - side) - .10 * smoothstep(.06, .0, abs(e - .70)) * (1. - side); n = normalize(n + (ex < ez ? X : B) * smoothstep(.10, .0, abs(e - .70)) * .35 * (1. - side));
  // the cut side: every ply is two layers of linen, and it is dark where they lie on each other
  float gap = smoothstep(.026, .006, abs(y)) * side * (1. - closed), deep = smoothstep(.55, 1., abs(y) / ${T.toFixed(3)}) * side * (k > 2.5 && y > 0. ? 0. : 1.); s.base *= 1. - .45 * gap; s.ao = (1. - .4 * gap) * (1. - .5 * deep) * mix(1., .80, smoothstep(.5, -.1, e + .35) * step(k, 2.5));
  if (dot(n, v) < .02) n = normalize(n + v * (.04 - dot(n, v))); s.n = n; s.rough = .93; s.f0 = .035; s.wet = .14; s.sss = vec3(.09, .075, .055); s.ao *= mix(1., ballShade(vW, ng), .8); float sh = sunlight(vW, ng), side_ = smoothstep(.26, .55, abs(ng.x)); if (side_ > 0.) { /* its own hem throws a shadow like fingers on its slopes: through two layers of linen nothing has an edge. The roof keeps sharp ones, there the forks announce themselves */ vec3 q = (uShadowM * vec4(vW + ng * .3, 1.)).xyz; float w = 0., a = ign(gl_FragCoord.xy + 3.) * 6.2831853; for (int i = 0; i < 12; i++) w += smoothstep(.0052, .0010, q.z - textureLod(tShadow, q.xy + vogel(i, 12, a) * .045, 0.).r); sh = mix(sh, gate(vW) * w / 12., side_ * .9); } o_col = lit(s, sh); }`;

let shape = null;
export class Napkin {
  constructor() {
    const pic = pictures(); this.u = { ...U(), uPV: G.uPV, uPVp: G.uPVp, uEye: G.uEye, tSeen: G.tSeen, uHalf: G.uHalf, uM: { value: new THREE.Matrix4() }, uMp: { value: new THREE.Matrix4() }, uSag: { value: new THREE.Vector4() }, tWeave: { value: pic.weave }, tWeaveN: { value: pic.normal } };
    this.mats = duo({ uniforms: this.u, vertex: VERT, fragment: FRAG, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(shape ??= join([0, 1, 2, 3].map(ply)), this.mats.main); this.mesh.frustumCulled = false; this.M = this.u.uM.value;
  }
}

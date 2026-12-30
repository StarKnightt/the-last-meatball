// The things on the open table between the plates: the base every one of them is built on, and the wood they stand on.
// One big sheet of oak from the first plate to the last. It knows where glasses and loaves stand (their shade, and the light a glass of water throws),
// it shows the sauce you leave, and it carries the river.
import * as THREE from 'three';
import { G, duo } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';
import { picture } from '../core/pictures.js';
import { TABLE } from '../game/ground.js';
import { SMEAR } from './stains.js';
import oakPic from '../assets/table-oak.webp?inline';

/** What stands on the table: kind, x, z, radius, turn, height. */
export const THINGS = [['bread', -21, -33, 8.2, .5, 6], ['bread', -33, -44, 8.6, -.35, 6], ['mill', -9, -52, 2.7, 0, 17], ['pot', 38, -40, 5.2, 0, 16], ['tomato', 27, -27, 2.9, 0, 5], ['tomato', 31.5, -30.5, 3.2, 1, 5], ['tomato', 26.5, -32.6, 2.8, 2, 5], ['glass', 12.5, -34, 3.4, 0, 11], ['bottle', 24, -47, 3.6, 0, 20]];
const SOLID = THINGS.filter(([k]) => k !== 'glass' && k !== 'bottle'), one = (k) => THINGS.find((t) => t[0] === k), f1 = (v) => v.toFixed(2);
export const tOak = { value: picture(oakPic, { colour: true, aniso: 16 }) };

/** Warm honey oak in boards 14 wide. A scan, shifted and turned for every board and cross-faded along it, so nothing comes back. */
export const OAK = /* glsl */`uniform sampler2D tOak;
vec3 oak(vec2 p, vec2 gx, vec2 gy, float near, out vec4 m){ // m: slope across the grain, pore, joint, light and dark of the scan
  float bd = floor(p.x / 14.), lx = p.x - bd * 14.; vec3 h = h33(vec3(bd + 40., 3., 1.)); vec2 S = vec2(1. / 46., (h.z > .5 ? 1. : -1.) / 74.); float c = p.y / 34. + h.y * 7., i = floor(c), f = c - i; vec3 a = h33(vec3(i + 900., bd + 40., 7.)), b = h33(vec3(i + 901., bd + 40., 7.));
  vec2 u = vec2(lx, p.y) * S; gx *= S; gy *= S; vec3 A = textureGrad(tOak, u + a.xy, gx, gy).rgb, B = textureGrad(tOak, u + b.xy, gx, gy).rgb; vec3 t = mix(A, B, smoothstep(.34, .66, f + (B.g - A.g) * 1.2)) / vec3(.366, .205, .102); t = pow(t, vec3(1.28, 1.22, 1.12));
  vec3 o = vec3(.515, .292, .140) * t * (.90 + .20 * h.x) * mix(vec3(1.), vec3(1.05, .98, .90), h.y) * (1. + .07 * vnoise(vec3(p * .055, 3.)));
  float pn = 0., sl = 0.; if (near > 0.) { vec3 q = vec3(p.x * 24., 5., p.y * 1.15); pn = vnoise(q) + .5 * vnoise(q * vec3(2.3, 1., 1.6)); sl = (vnoise(q + vec3(.5, 0., 0.)) - vnoise(q - vec3(.5, 0., 0.))) * near; o *= 1. - (.20 * smoothstep(.25, .75, pn) - .05 * pn) * near; }
  float e = min(lx, 14. - lx), jt = smoothstep(.060, .012, e); o *= 1. - .56 * jt - .08 * smoothstep(.5, .0, e); m = vec4(sl * .10 + smoothstep(.16, .05, e) * (lx < 7. ? -1. : 1.) * .30, pn, jt, t.g); return o; }
`;
/** Shade and light of the things that stand there: worked out for each, because most of them are too far away for the shadow map. */
export const SHADE = /* glsl */`
const vec4 TH[${SOLID.length}] = vec4[${SOLID.length}](${SOLID.map(([k, x, z, s,, h]) => `vec4(${f1(x)}, ${f1(z)}, ${f1(k === 'bread' ? s * .95 : s)}, ${f1(h)})`).join(', ')});
float things(vec2 p, out float ao){ float sh = 1.; ao = 1.; vec2 k = -uSun.xz / uSun.y; for (int i = 0; i < ${SOLID.length}; i++) { vec2 d = p - TH[i].xy; float l = length(d); ao *= 1. - .62 * smoothstep(TH[i].z * 1.75, TH[i].z * .8, l); float a = clamp(dot(d, k) / dot(k, k), 0., TH[i].w); sh = min(sh, 1. - smoothstep(TH[i].z + .25 + a * .09, TH[i].z * .92 - .25 - a * .09, length(d - k * a))); } return sh; }
/** A round glass full of something is a lens: a dark shade with a bright line in the middle. at: x, z, radius, height of what is in it. Returns how much sun is left, adds what is thrown. */
float lens(vec2 p, vec4 at, float top, vec3 tint, inout vec3 add, inout float ao){ vec2 d = p - at.xy, k = -uSun.xz / uSun.y; float kl = length(k), l = length(d); ao *= 1. - .5 * smoothstep(at.z * 1.5, at.z * .85, l); vec2 e = k / kl; float s = dot(d, e), c = dot(d, vec2(-e.y, e.x)) / at.z, a = clamp(s / kl, 0., top); float in_ = 1. - smoothstep(at.z + .10 + a * .05, at.z - .10 - a * .05, length(d - k * a)); if (in_ >= .999) return 1.; float hi = s / kl, q = max(s, 0.) / at.z, w = .045 + .02 * q, sum = 0.;
  for (int i = 0; i < 28; i++) { float x0 = (float(i) + .5) / 14. - 1., f = 2.35 - 1.05 * x0 * x0, x = x0 * (1. - q / f); float g = (c - x) / w; sum += exp(-g * g) * sqrt(max(0., 1. - x0 * x0 * .92)); } sum *= (2. / 28.) / (w * 1.7725); float full = smoothstep(at.w + .8, at.w - .8, hi), ring = .62 + .25 * smoothstep(.7, .98, abs(c)) * 0. - .38 * smoothstep(.80, .97, abs(c));
  add += (1. - in_) * mix(vec3(max(ring, 0.)), min(sum, 5.) * tint, full); return in_; }
`;
const at = (k, h) => { const t = one(k); return `vec4(${f1(t[1])}, ${f1(t[2])}, ${f1(t[3])}, ${f1(h)})`; };
export const LENSES = `{ if (abs(p.x - 18.) < 26. && abs(p.z + 46.) < 32.) { shg *= lens(p.xz, ${at('glass', 9.4)}, 12., vec3(.95, .98, .97), thrown, ao); shg *= lens(p.xz, ${at('bottle', 12.)}, 21., vec3(.92, .74, .17), thrown, ao); } }`;

export const VERT = /* glsl */`precision highp float; in float tone; uniform mat4 uPV, uM; out vec3 vL, vW, vN; out vec2 vU; out float vT;
#ifdef MANY
in vec4 at, turn;
vec3 spin(vec3 p, vec4 q){ return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
#endif
#ifdef VEL
uniform mat4 uPVp, uMp; out vec4 vNow, vWas;
#endif
void main(){ vL = position; vT = tone; vU = uv; vec3 p = position, m = normal;
#ifdef MANY
p = spin(p * at.w, turn) + at.xyz; m = spin(m, turn); vT = fract(float(gl_InstanceID) * .61803);
#endif
vN = mat3(uM) * m; vW = (uM * vec4(p, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.);
#ifdef VEL
vNow = gl_Position; vWas = uPVp * uMp * vec4(p, 1.);
#endif
}`;
/** Head of every picture shader here, and a normal map without tangents. */
export const HEAD = LIGHT + NOISE + /* glsl */`uniform vec3 uEye; uniform float uFloor; uniform sampler2D tRefl; uniform vec2 uScreen; in vec3 vL, vW, vN; in vec2 vU; in float vT; out vec4 o_col;
vec3 bent(vec3 n, vec3 t, vec2 uv, float k){ vec3 a = dFdx(vW), b = dFdy(vW); vec2 c = dFdx(uv), d = dFdy(uv); vec3 q = cross(b, n), r = cross(n, a), T = q * c.x + r * d.x, B = q * c.y + r * d.y; float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(n + (T * t.x + B * t.y) * m * k); }
`;
const P_ = new THREE.Vector3(), Q_ = new THREE.Quaternion(), S_ = new THREE.Vector3(), E_ = new THREE.Euler();
/** A shape with a shader of its own. frag: everything after HEAD. many: that many copies, set with put(). */
export class Thing {
  constructor(geo, frag, uniforms = {}, { many = 0, vertex = VERT, side = THREE.DoubleSide, defines = {} } = {}) {
    const n = geo.attributes.position.count; if (!geo.attributes.tone) geo.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(n), 1)); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (many) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); this.at = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4); this.turns = new THREE.InstancedBufferAttribute(new Float32Array(many * 4).map((_, i) => (i % 4 === 3 ? 1 : 0)), 4); this.at.setUsage(THREE.DynamicDrawUsage); this.turns.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('turn', this.turns); g.instanceCount = many; geo = g; }
    this.geo = geo; this.u = { ...U(), uPV: G.uPV, uEye: G.uEye, uFloor: G.uFloor, uM: { value: new THREE.Matrix4() }, uMp: { value: new THREE.Matrix4() }, uPVp: G.uPVp, tSeen: G.tSeen, uHalf: G.uHalf, tRefl: G.tRefl, uScreen: G.uScreen, ...uniforms }; this.mats = duo({ uniforms: this.u, vertex, fragment: HEAD + frag, side });
    for (const m of Object.values(this.mats)) if (m) m.defines = { ...m.defines, ...defines, ...(many ? { MANY: 1 } : {}) }; this.mesh = new THREE.Mesh(geo, this.mats.main); this.mesh.frustumCulled = false; this.M = this.u.uM.value;
  }
  pose(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { this.M.compose(P_.set(x, y, z), Q_.setFromEuler(E_.set(rx, ry, rz, 'YXZ')), S_.setScalar(s)); return this; }
  put(i, x, y, z, s, q = null) { const a = this.at.array, t = this.turns.array, k = i * 4; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = s; this.at.needsUpdate = true; if (q) { t[k] = q.x; t[k + 1] = q.y; t[k + 2] = q.z; t[k + 3] = q.w; this.turns.needsUpdate = true; } }
  remember() { this.u.uMp.value.copy(this.M); }
}
let blank = null; export const none = () => { if (!blank) { blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; } return blank; };

/** Shared by all wood that lies flat: the scan, the varnish, the sauce on it, what it mirrors. p: where, sh: sun. */
export const FLAT = OAK + SHADE + SMEAR + /* glsl */`uniform vec4 uStain, uStain2; uniform sampler2D tStain, tStain2; uniform float uGloss;
float blot(vec2 p){ vec2 q = (p - uStain.xy) * uStain.zw, r = (p - uStain2.xy) * uStain2.zw; float h = 0.; if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) h = textureLod(tStain, q, 0.).r; else if (r.x > 0. && r.y > 0. && r.x < 1. && r.y < 1.) h = textureLod(tStain2, r, 0.).r; return h; }
vec4 glaze(vec3 n, vec3 v, float lod, vec2 off){ vec2 q = gl_FragCoord.xy / uScreen; q.x = 1. - q.x; q += vec2(-n.x, n.z * .7) * .30 + off; return textureLod(tRefl, clamp(q, .002, .998), lod); }
vec4 boards(vec3 p, vec3 v, vec2 gx, vec2 gy, vec3 k, float wetAll){ vec4 m; float px = length(gx) + length(gy), near = uView == 0 ? smoothstep(.075, .018, px) : 0.; Skin s; s.p = p; s.ng = vec3(0., 1., 0.); s.v = v; s.base = oak(p.xz, gx, gy, near, m) * k; s.rough = .30 + .05 * m.y * near + .10 * (1. - m.w) + .02 * vnoise(vec3(p.xz * .4, 9.)); s.f0 = .045; s.wet = .75 * (1. - m.z); s.sss = vec3(.02);
  vec3 n = normalize(vec3(-m.x * .5 + .006 * vnoise(vec3(p.xz * .7, 1.)), 1., .006 * vnoise(vec3(p.xz * .7, 5.)))); if (wetAll > 0.) { s.base = pow(s.base, vec3(1. + .28 * wetAll)) * mix(1., .74, wetAll); s.rough = mix(s.rough, .12, wetAll); s.wet = mix(s.wet, 1., wetAll); }
  float ao, shg = 1.; vec3 thrown = vec3(0.); float far = things(p.xz, ao); ${LENSES} { float d = length(p.xz); ao *= 1. - .82 * smoothstep(18.6, 10.8, d); d = length(p.xz - vec2(0., -110.)); ao *= 1. - .70 * smoothstep(18.6, 10.8, d); vec2 b = abs(p.xz - vec2(0., -226.)) - 26.; ao *= 1. - .45 * smoothstep(1.6, 0., max(b.x, b.y)); }
  vec3 q = (uShadowM * vec4(p, 1.)).xyz; vec2 e = min(q.xy, 1. - q.xy); float sh = shadowed(p, s.ng) * mix(far, 1., smoothstep(.01, .10, min(e.x, e.y))) * warned(p); s.ao = ao * mix(1., ballShade(p, s.ng), .8);
  float h = blot(p.xz); if (h > .003) { const float E = .035; vec4 k4 = textureLod(tTile, p.xz / 6., 1.); vec2 g = vec2(blot(p.xz + vec2(E, 0.)) - blot(p.xz - vec2(E, 0.)), blot(p.xz + vec2(0., E)) - blot(p.xz - vec2(0., E))) / (2. * E); float w = smoothstep(.003, .03, h); s.base = smeared(s.base, h, k4); s.rough = mix(s.rough, .20 + .10 * k4.a, w); s.wet = mix(s.wet, .8, w); s.sss = mix(s.sss, vec3(.12, .03, .015), w); n = normalize(n + w * vec3(-g.x - (k4.r - .45) * .25, 0., -g.y - (k4.a - .5) * .25)); }
  if (dot(n, v) < .02) n = normalize(n + v * (.04 - dot(n, v))); s.n = n; vec4 c = lit(s, sh * shg); c.rgb += s.base * thrown * uSunCol * max(uSun.y, 0.) * sh * (1. - .4 * s.wet * .05);
  if (uGloss > 0. && uView == 0) { float F = schlick(max(dot(n, v), .03), s.f0) * (1. - .5 * s.rough) * s.wet * uGloss; vec4 r = glaze(n - s.ng, v, 2. + s.rough * 7., vec2(0.)); c.rgb += (r.rgb - mirror(reflect(-v, n), s.rough) * mix(s.ao, 1., .25) * r.a) * F; /* no more than lit() has put there, or the deep shade turns black */ c.rgb = max(c.rgb, 0.); } return c; }
`;
export const flat = () => ({ tOak, uStain: { value: new THREE.Vector4() }, uStain2: { value: new THREE.Vector4() }, tStain: { value: none() }, tStain2: { value: none() }, uGloss: { value: .8 } });
/** A piece of the same oak somewhere else, for the empty plate at the end. */
export class Boards extends Thing { constructor(geo, more = {}, body = '') { super(geo, FLAT + (body || 'void main(){ if (uView == 2) discard; o_col = boards(vW, normalize(uEye - vW), dFdx(vW.xz), dFdy(vW.xz), vec3(1.), 0.); }'), { ...flat(), ...more }); } }
export { TABLE };

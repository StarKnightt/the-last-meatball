// Thin glass on the white cloth: you look through it, its rims are dark, and it throws a thin shadow with a dark outline.
import * as THREE from 'three';
import { G, duo } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { Thing } from './things.js';
import { turned } from './stuff.js';

const VERT = 'precision highp float; uniform mat4 uPV, uM; out vec3 vW, vN; \n#ifdef VEL\nuniform mat4 uPVp, uMp; out vec4 vNow, vWas;\n#endif\nvoid main(){ vN = mat3(uM) * normal; vW = (uM * vec4(position, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.);\n#ifdef VEL\nvNow = gl_Position; vWas = uPVp * uMp * vec4(position, 1.);\n#endif\n}';
/** The flame of a candle that stands at 0, wick at 13. It goes out when the candle is thrown over. */
export class Flame {
  constructor(geo) {
    this.u = { uPV: G.uPV, uEye: G.uEye, uTime: G.uTime, uM: { value: new THREE.Matrix4() }, uMp: { value: new THREE.Matrix4() } }; this.mats = { main: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'uniform mat4 uPV, uM; uniform float uTime; out vec3 vN, vW; out float h; void main(){ vec3 p = position; h = clamp((p.y - 12.9) / 2.3, 0., 1.); p.x += h * h * (.16 * sin(uTime * 9.) + .10 * sin(uTime * 23.)); p.z += h * h * .30; vN = mat3(uM) * normal; vW = (uM * vec4(p, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.); }',
      fragmentShader: 'precision highp float; uniform vec3 uEye; in vec3 vN, vW; in float h; out vec4 o_col; void main(){ float f = abs(dot(normalize(vN), normalize(uEye - vW))); vec3 c = mix(vec3(.25, .45, 1.3) * .5, vec3(7.5, 4.3, 1.45), smoothstep(.02, .34, h)) * smoothstep(0., .75, f) * mix(1., .55, h); o_col = vec4(c, 0.); }' }) }; this.mats.depth = this.mats.main; this.mesh = new THREE.Mesh(geo, this.mats.main); this.mesh.frustumCulled = false; this.M = this.u.uM.value;
  }
}
export class Glass {
  constructor(geo, wine = 0) {
    this.u = { ...U(), uPV: G.uPV, uPVp: G.uPVp, uEye: G.uEye, tSeen: G.tSeen, uHalf: G.uHalf, uM: { value: new THREE.Matrix4() }, uMp: { value: new THREE.Matrix4() }, uWine: { value: wine } };
    this.mats = duo({ uniforms: this.u, vertex: VERT, side: THREE.DoubleSide, fragment: LIGHT + `uniform vec3 uEye; uniform float uWine; in vec3 vW, vN; out vec4 o_col; void main(){ vec3 v = normalize(uEye - vW), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float nv = max(dot(n, v), .02), F = .04 + .96 * pow(1. - nv, 5.), e = pow(1. - nv, 2.2), sh = sunlight(vW, n); vec3 r = reflect(-v, n), h = normalize(uSun + v), c = mirror(r, .05) * F * 1.15 + uSunCol * min(ggx(max(dot(n, h), 0.), .010) * .25, 26.) * .05 * sh; c += around(vW, n) * vec3(.10, .13, .12) * e + uSunCol * vec3(.020, .024, .022) * sh * (.3 + e); float a = .05 + .62 * e; if (uWine > .5) { a = .93; c += vec3(.20, .006, .012) * (uSunCol * sh * (.25 + .6 * max(dot(n, uSun), 0.)) + around(vW, n)); } o_col = vec4(min(c, vec3(16.)), a); }` });
    Object.assign(this.mats.main, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: true });
    this.mats.depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: 'precision highp float; uniform vec3 uSun; in vec3 vN; out vec4 o_col; void main(){ float e = abs(dot(normalize(vN), uSun)), keep = mix(1., .16, smoothstep(.12, .45, e)); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > keep) discard; o_col = vec4(1.); }' });
    this.mesh = new THREE.Mesh(geo, this.mats.main); this.mesh.frustumCulled = false; this.mesh.renderOrder = 310; this.M = this.u.uM.value; // after the far wall (300), or the wall is missing behind it
  }
}

const THIN = 'precision highp float; uniform vec3 uSun; in vec3 vN; out vec4 o_col; void main(){ float e = abs(dot(normalize(vN), uSun)), keep = mix(1., .16, smoothstep(.12, .45, e)); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > keep) discard; o_col = vec4(1.); }';
/** The tumbler of the wooden table (things-glass.js: every pixel follows its ray from wall to wall), standing on white linen in front of the far wall. */
const SEEN = (o) => /* glsl */`uniform mat4 uM; uniform vec4 uLiquid, uRed[5]; const float H = 12., W = .17, FL = 1.05, NF = 1.333;
float R(float y){ return mix(2.95, 3.55, y / 12.) - .42 * pow(max(0., 1. - y / .6), 3.); }
float fo(vec3 p){ return max((length(p.xz) - R(p.y)) * .95, max(-p.y, p.y - H)); } float fi(vec3 p){ float r = (length(p.xz) - R(p.y) + W) * .95, b = FL + .10 * dot(p.xz, p.xz) * .12 - p.y; float h = clamp(.5 + .5 * (r - b) / .5, 0., 1.); return mix(b, r, h) + .5 * h * (1. - h); } float fl(vec3 p){ return dot(p, uLiquid.xyz) - uLiquid.w - .13 * exp(fi(p) * 9.); }
vec3 go(vec3 p){ const vec2 e = vec2(.004, 0.); return normalize(vec3(fo(p + e.xyy) - fo(p - e.xyy), fo(p + e.yxy) - fo(p - e.yxy), fo(p + e.yyx) - fo(p - e.yyx))); } vec3 gi(vec3 p){ const vec2 e = vec2(.004, 0.); return normalize(vec3(fi(p + e.xyy) - fi(p - e.xyy), fi(p + e.yxy) - fi(p - e.yxy), fi(p + e.yyx) - fi(p - e.yyx))); }
vec3 roomSeen(vec3 d, float lod){ vec3 c = textureLod(tEnv, d, lod).rgb * uTint; float l = max(c.r, max(c.g, c.b)); return c * (l > 1. ? (1. + (pow(l, .34) - 1.) * .62) / l : 1.); }
${o.paint}
/** Four looks at the shadow map are enough behind glass. */
float shade(vec3 p){ vec3 q = (uShadowM * vec4(p, 1.)).xyz; if (any(lessThan(q, vec3(.005))) || any(greaterThan(q, vec3(.995)))) return 1.; float s = 0.; for (int i = 0; i < 4; i++) s += step(q.z - .003, textureLod(tShadow, q.xy + (vec2(i & 1, i >> 1) - .5) * .004, 0.).r); return s * .25; }
/** What a ray meets once it has left the glass: you, the cloth with its red band, the wall with the windows and the door. */
vec3 beyond(vec3 o, vec3 d){ vec3 q = o - uBall.xyz; float b = dot(q, d), D = b * b - dot(q, q) + uBall.w * uBall.w; if (D > 0. && -b - sqrt(D) > 0.) { vec3 h = o + d * (-b - sqrt(D)), n = normalize(h - uBall.xyz); return mix(vec3(.13, .045, .018), vec3(.42, .055, .018), smoothstep(-.2, .3, vnoise(h * 1.3))) * (uSunCol * max(dot(n, uSun), 0.) * .9 + around(h, n)) + .05; }
  { float near = 1e3; vec3 c = vec3(0.); for (int i = 0; i < 5; i++) { vec3 a = o - uRed[i].xyz; float b = dot(a, d), D = b * b - dot(a, a) + uRed[i].w * uRed[i].w; if (D > 0. && -b - sqrt(D) > 0. && -b - sqrt(D) < near) { near = -b - sqrt(D); vec3 h = o + d * near, n = normalize(h - uRed[i].xyz); float s = shade(h + n * .1); c = vec3(.58, .035, .008) * (uSunCol * max(dot(n, uSun) * .9 + .1, 0.) * s + around(h, n)) + mirror(reflect(d, n), .11) * schlick(max(dot(n, -d), 0.), .045); } } if (near < 1e3) return c; }
  if (d.y < -.004) { vec3 p = o + d * ((${o.top} - o.y) / d.y); if (p.x > -62. && p.x < 74. && p.z > ${o.end} && p.z < ${o.end} + 215.) { float k = floor((p.z - ${o.end} - 24.) / 48.), e = p.z - ${o.end} - 48. * (k + 1.) + 5.55, red = smoothstep(4.2, 4.5, e) * smoothstep(6.9, 6.6, e) * (.35 + .4 * step(.5, fract(p.x / 4.8 + .5 * step(5.55, e)))); vec3 c = mix(vec3(.86, .845, .815) * (.95 + .06 * vnoise(vec3(p.xz * .5, 2.))), vec3(.46, .03, .03), red); float s = shade(p) * warned(p); return c * (uSunCol * uSun.y * s + around(p, vec3(0., 1., 0.))); } }
  if (d.z < -.004) { float t = (${o.wall} - o.z) / d.z; vec3 p = o + d * t, c; float a, k = 1.; if (p.y < ${o.floor}) { p = o + d * ((${o.floor} - o.y) / d.y); k = 0.; } painted(p, k, c, a); return c + a * roomSeen(d, 1.6); }
  return roomSeen(d, 1.6); }
void main(){ if (uView == 2 && vW.y < uFloor) discard; mat3 M = mat3(uM); vec3 w = normalize(vW - uEye), d = w * M, p = vL, n = normalize(vN), col = vec3(0.), thr = vec3(1.); vec3 q = p + d * .02; int m = fi(q) < 0. ? (fl(q) < 0. ? 2 : 0) : 1; float sh = sunlight(vW, n);
  if (m == 1) { vec3 nl = normalize(n * M); if (dot(nl, d) > 0.) nl = -nl; float F = schlick(max(-dot(nl, d), 0.), .042); vec3 r = M * reflect(d, nl); vec3 hv = normalize(uSun - w); col += mirror(r, .04) * F + uSunCol * min(ggx(max(dot(M * nl, hv), 0.), .004) * .02, 9.) * sh; thr *= 1. - F; d = refract(d, nl, 1. / 1.5); }
  int NB = uView == 0 ? 8 : 4; bool out_ = false; for (int b = 0; b < NB; b++) { float t = .014, D; int hit = 0; for (int i = 0; i < 30; i++) { q = p + d * t; if (m == 1) { float a = -fo(q), c = fi(q); D = min(a, c); hit = a < c ? 0 : 1; } else { if (q.y > H) { hit = 3; break; } float a = -fi(q), c = abs(fl(q)); D = min(a, c); hit = a < c ? 1 : 2; } if (D < .0025) break; t += max(D, .008); }
    p += d * t; thr *= m == 1 ? exp(-t * vec3(.060, .018, .034)) : m == 2 ? exp(-t * vec3(.012, .004, .003)) : vec3(1.); if (hit == 3) { out_ = true; break; } vec3 nn = hit == 0 ? go(p) : hit == 1 ? gi(p) : uLiquid.xyz; if (dot(nn, d) > 0.) nn = -nn; int nx = hit == 0 ? 3 : hit == 2 ? 2 - m : m == 1 ? (fl(p) < 0. ? 2 : 0) : 1; float na = m == 1 ? 1.5 : m == 2 ? NF : 1., nb = nx == 1 ? 1.5 : nx == 2 ? NF : 1., eta = na / nb; vec3 r = refract(d, nn, eta); if (dot(r, r) < .01) { d = reflect(d, nn); continue; }
    float f0 = (na - nb) / (na + nb); f0 *= f0; float F = schlick(max(-dot(nn, d), 0.), f0); if (F > .004) { vec3 rr = M * reflect(d, nn); col += thr * F * (mirror(rr, .10) + uSunCol * 30. * pow(max(dot(rr, uSun), 0.), 700.) * sh); } thr *= 1. - F; d = r; if (nx == 3) { out_ = true; break; } m = nx; }
  if (!out_) thr *= .75; vec3 o = (uM * vec4(p, 1.)).xyz, wd = normalize(M * d); col += thr * beyond(o, wd); if (!(col.r + col.g + col.b >= 0.)) col = vec3(.4); o_col = vec4(min(col, vec3(12.)), uView == 2 ? 1. : .45); }`;
export class Tumbler extends Thing {
  /** water: how high it stands in it, cm (0: empty). Tumbler.at: { paint, top, end, wall, floor }, set once by the place. */
  constructor(water = 0) { const pts = [[0, 0]], R = (y) => 2.95 + .6 * y / 12 - .42 * Math.max(0, 1 - y / .6) ** 3; for (let i = 0; i <= 90; i++) { const y = 12 * (i / 90) ** 1.25; pts.push([R(y), y]); } pts.push([0, 12]); super(turned(pts, 128), SEEN(Tumbler.at), { uRed: Tumbler.red, uLiquid: { value: new THREE.Vector4(0, 1, 0, -9) } }, { side: THREE.FrontSide }); this.water = water || -9; this.full(); this.up = new THREE.Vector3();
    this.mats.depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: THIN }); }
  full() { this.level = this.water; }
  /** The water stays level while the glass tips, and what is higher than the lowest point of the rim has run out. */
  fill() { const e = this.M.elements, u = this.up.set(e[1], e[5], e[9]), rim = u.y * 12 - 3.4 * Math.hypot(u.x, u.z); this.level = Math.min(this.level, rim - .15); if (rim < 1) this.level = -99; this.u.uLiquid.value.set(u.x, u.y, u.z, this.level); }
}
/** The tomatoes on the cloth, middle and radius: glass must show them. */
Tumbler.red = { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -999, 0, 0)) };
Tumbler.at = { paint: '', top: '0.', end: '0.', wall: '-9.', floor: '0.' };

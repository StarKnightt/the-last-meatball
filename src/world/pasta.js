// Draws the strands: a pale core seen through a wet, glassy, yellower skin, pressed flat where they touch, stained where the sauce has been.
import * as THREE from 'three';
import { G, duo } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';
import { Strands, M, SEG, r0, plateY } from './strands.js';
import * as heap from './heap.js';

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), SUB = 3, RAD = 12, CAP = [0, .34, .62, .82, .93, .985], half = (v) => Math.abs(Math.sin(v * 12.9898 + 4.1) * 43758.5453) % 1;

const VERTEX = /* glsl */`precision highp float; precision highp sampler2D;
uniform mat4 uPV, uPlateM; uniform sampler2D tPos, tFrame, tNear; in vec4 kind; // thickness, distance between points, colour, a number of its own
out vec3 vW, vN, vT, vL; out vec4 vK, vS; out vec3 vC; ${NOISE}
uniform int uSplit; // the film: every strand is drawn as three thin ones that lie loosely together, as thick as real ones next to a real meatball
uniform float uEven, uFall; // while dinner is served: how high above its place each strand still is
vec4 P(int i, int r){ return texelFetch(tPos, ivec2(clamp(i, 0, ${M - 1}), r), 0) + vec4(0., uFall * (.72 + .56 * fract(float(r) * .618)), 0., 0.); }
void main(){
  int r = gl_InstanceID / uSplit, sub = gl_InstanceID - r * uSplit, i = min(int(position.x), ${M - 2}); float f = position.x - float(i); vec4 b = P(i, r), c = P(i + 1, r), a = i > 0 ? P(i - 1, r) : b * 2. - c, d = i < ${M - 2} ? P(i + 2, r) : c * 2. - b;
  // between a curve through the points and one that cuts their corners: soft bends, no kinks
  float g = 1. - f; vec4 p = mix(.5 * (2. * b + (c - a) * f + (2. * a - 5. * b + 4. * c - d) * f * f + (3. * b - a - 3. * c + d) * f * f * f), (g * g * g * a + (4. - 6. * f * f + 3. * f * f * f) * b + (4. - 6. * g * g + 3. * g * g * g) * c + f * f * f * d) / 6., .65);
  vec3 dp = mix(.5 * ((c - a) + 2. * (2. * a - 5. * b + 4. * c - d) * f + 3. * (3. * b - a - 3. * c + d) * f * f), .5 * (-g * g * a + (3. * f * f - 4. * f) * b + (4. * g - 3. * g * g) * c + f * f * d), .65).xyz; float pull = length(dp) / kind.y; vec3 t = dp / max(length(dp), 1e-5);
  vec4 fr = mix(texelFetch(tFrame, ivec2(i, r), 0), texelFetch(tFrame, ivec2(i + 1, r), 0), f), nb = mix(texelFetch(tNear, ivec2(i, r), 0), texelFetch(tNear, ivec2(i + 1, r), 0), f);
  vec3 n = normalize(fr.xyz - t * dot(fr.xyz, t)), bt = cross(t, n); float ca = cos(position.y), sa = sin(position.y), al = position.x * kind.y, seed = kind.w * 91.7, slim = kind.x, inner = 0.; vec3 o = n * ca + bt * sa; if (uSplit > 1) { float e = float(sub), ph = e * 6.2831853 / float(uSplit) + 3.4 * vnoise(vec3(al * .15, seed, 2.)) + 1.5 * vnoise(vec3(al * .27, seed, 30. + e)); vec3 to = n * cos(ph) + bt * sin(ph); p.xyz += to * kind.x * (.66 + 1.25 * vnoise(vec3(al * .21, seed, 50. + e))); { vec3 w0 = p.xyz * .32 + e * 19.; p.xyz += vec3(vnoise(w0), .30 * vnoise(w0 + 7.), vnoise(w0 + 13.)) * (e < .5 ? .30 : .95); /* each of the three goes its own way: real ones never run in pairs */ } { float r1 = length(p.xz), low = .0018 * r1 * r1 + 1.42 * smoothstep(10.1, 13.6, r1) + kind.x * .68, was = p.y; p.y = max(was, low); /* never through the plate. The ends lie open: cut flat, as real ones are */ } slim *= .66; inner = smoothstep(.15, 1., -dot(o, to)) * .55; seed += 17.3 * e; }
  // how close the neighbour on this side is
  float near = (ca > 0. ? nb.x : nb.y) * ca * ca + (sa > 0. ? nb.z : nb.w) * sa * sa; near = max(near * (uSplit > 1 ? .8 : 1.), inner);
  // not a pipe: a little flat, and the flat side turns along the strand; thicker here, thinner there; pressed in where another one lies against it; thin where it is pulled
  float turn = position.y - seed - .55 * al - 1.2 * vnoise(vec3(al * .4, seed, 6.)), flat_ = .045 + .045 * kind.z, end = min(position.x, ${M - 1}. - position.x) * kind.y;
  float fat = 1. + flat_ * cos(2. * turn) + .055 * vnoise(vec3(al * .55, seed, 1.)) + .035 * vnoise(vec3(al * 1.9, seed, 3.)) + .07 * exp(-end * 5.); fat *= clamp(1. / sqrt(max(pull, .7)), .80, 1.06) * (1. - .12 * near * near) * (1. - uEven * (.13 + .07 * vnoise(vec3(al * .31, seed, 9.))));
  float co = clamp(p.w, 0., 1.); fat += .14 * smoothstep(.55, 1., co) * (.5 + .5 * vnoise(vec3(al * 2.6, position.y * .7, seed)));
  // cut ends: nearly flat, with a soft round edge, most of them a little askew
  float k = position.z, dome = k < .999 ? pow(max(0., 1. - k * k * k), .5) * (1. - .8 * uEven) : 0., side = position.x < 1. ? -1. : 1.; vec2 ask = vec2(cos(seed * 3. + side), sin(seed * 3. + side)) * .55 * fract(kind.w * 7.7 + side * .3);
  vec3 cap = t * side; float e = k < .999 ? 1. : 0.; vN = mat3(uPlateM) * normalize(mix(o + (n * -sa + bt * ca) * 2. * flat_ * sin(2. * turn), cap * (.35 + dome) + o * k * k * k * 1.3 - (n * ask.x + bt * ask.y) * .8 * (1. - k), e));
  vT = mat3(uPlateM) * t; vK = vec4(al, position.y, seed, co); vS = vec4(max(e, .8 * exp(-end * 9.)), fr.w, near * k * k, kind.z); vC = vec3(slim * fat, end, k);
  vL = p.xyz + (o * fat * k + cap * (dome * .42 + (1. - .0) * dot(vec2(ca, sa), ask) * k * exp(-end * 30.) * .8)) * slim; vW = (uPlateM * vec4(vL, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.);
}`;

const FRAGMENT = '#define FINE_B 10\n#define FINE_F 16\n' + LIGHT + NOISE + /* glsl */`
uniform vec3 uEye; uniform float uFloor, uEven; uniform sampler2D tMap; in vec3 vW, vN, vT, vL; in vec4 vK, vS; in vec3 vC; out vec4 o_col;
/** Is the sunny side of this strand in the sun? Light that goes in up there comes out down here. */
float sunInside(vec3 p){ vec3 q = (uShadowM * vec4(p, 1.)).xyz; float s = 0., a = ign(gl_FragCoord.xy + 7.) * 6.2831853; for (int i = 0; i < 8; i++) s += smoothstep(.0052, .0010, q.z - textureLod(tShadow, q.xy + vogel(i, 8, a) * .0040, 0.).r); return s / 8.; }
void main(){
  if (uView == 2 && vW.y < uFloor) discard;
  vec3 v = normalize(uEye - vW), ng = normalize(vN), t = normalize(vT), bt = cross(ng, t); bt /= max(length(bt), 1e-3); t = cross(bt, ng); float r = vC.x, al = vK.x, an = vK.y; vec3 q = vec3(al, cos(an) * r * vC.z * 1.4, sin(an) * r * vC.z * 1.4) + vK.z; float px = clamp(1.4 - length(fwidth(vW)) * 22., 0., 1.);
  float s1 = vnoise(q * vec3(1.1, 3., 3.)), s2 = vnoise(q * vec3(4.5, 9., 9.)), s3 = vnoise(q * vec3(19., 26., 26.)), s4 = vnoise(q * vec3(58., 64., 64.));
  float sky = clamp(vS.y, 0., 1.), near = clamp(vS.z, 0., 1.);
  // the sauce it lies in climbs up its side a little
  float R2 = dot(vL.xz, vL.xz), R1 = sqrt(R2), h = textureLod(tMap, vL.xz / 38. + .5, 0.).r, lip = vL.y - .0018 * R2 - 1.42 * smoothstep(10.1, 13.6, R1) - h, dip = smoothstep(.02, .08, h) * (1. - smoothstep(-.01, .085, lip + .045 * s2 + .03 * s3));
  float c = vK.w, ev = 1. - .62 * uEven, stain = smoothstep(.10, .85, c * 1.25 + (.30 * s1 + .22 * s2) * ev + .10 * s3 - .18 + .50 * uEven + .30 * near * smoothstep(.04, .3, c)), thick = max(dip, smoothstep(.50, .86, c * .92 + .30 * s1 + .22 * s2 + .12 * s3 - .16 + .16 * near * c)), fleck = smoothstep(.36, .80, vnoise(q * vec3(3.1, 11., 11.)) * .62 + s3 * .34 + c * .30) * (.35 + .65 * smoothstep(.0, .25, c)); stain = max(stain, smoothstep(.0, .6, dip)); thick = max(thick, uEven * .85 * smoothstep(.30, .62, .50 * vnoise(vec3(al * 3.1, vK.z * 3.1, 4.)) + .34 * s2 + .22 * s3 + .14 * near));
  // seen from the side the skin is thicker: yellower at the edges, paler in the middle
  float nvg = clamp(dot(ng, v), 0., 1.), edge = 1. - nvg; vec3 core = mix(vec3(.965, .860, .600), vec3(.955, .805, .480), vS.w), skin = vec3(.90, .665, .270); vec3 pasta = mix(core, skin, .10 + .30 * smoothstep(-.3, .6, s1) * vS.w + .62 * smoothstep(.20, .95, edge)) * (.96 + .05 * s1 + .06 * s2 + .06 * s3); pasta = mix(pasta, vec3(.93, .86, .62), vS.x * .55);
  float grain = smoothstep(.50, .66, s4 * .7 + s3 * .35) * px; pasta = mix(pasta, vec3(.98, .94, .80), grain * .50 * (1. - stain));
  vec4 k = texture(tTile, vec2(al, an * r) / 3. + vK.z); float th = mix(.0022, .0098, uEven) * stain + .050 * thick * (.35 + k.r) + .012 * (1. - .7 * uEven) * fleck * (.55 + .45 * smoothstep(.1, .5, s2 + .5 * s4)); vec3 T = exp(-th * vec3(1.3, 18., 34.)); float oil = .02 + .13 * stain + .16 * smoothstep(-.1, .5, s1 * .8 + s2 * .3) + .50 * near * near * smoothstep(.02, .20, c);
  vec3 base = pasta * T * T * oilThrough(oil) + mix(sauceBody(k), vec3(.56, .100, .016) * uCook, .42) * (1. - T.g * T.g);
  float bare = 1. - thick; vec3 bump = (t * s3 + bt * s4) * .085 * px + (t * (k.r - .5) + bt * (k.a - .5)) * thick * .95 * px, n = normalize(ng + bump + (t * s4 + bt * (s4 * .5 - s3)) * .05 * px * bare), nd = normalize(ng + bump * (.25 + .75 * thick)); if (dot(n, v) < .03) n = normalize(n + v * (.05 - dot(n, v)));
  // light inside: soft round the edge, through from the sunny side, and handed on from strand to strand, warmer each time
  vec3 soak = mix(vec3(.62, .47, .26), vec3(.40, .10, .04), max(thick, stain * .6)); float sh = sunlight(vW, ng), in_ = uView == 0 ? sunInside(vW - ng * r + uSun * (r + .05)) : sh, nl = dot(nd, uSun);
  vec3 wrap = clamp((vec3(nl) + soak) / ((1. + soak) * (1. + soak)), 0., 1.), shc = mix(pow(vec3(sh), 1. / (1. + soak * 2.5)), vec3(in_), soak * .85);
  float ao = mix(.44, 1., sky) * mix(1., ballShade(vW, ng), .8) * (1. - .78 * near) * (.76 + .24 * smoothstep(-.7, .5, ng.y)); vec3 aoc = pow(vec3(ao), .98 - .52 * min(base, vec3(1.)));
  vec3 sun = uSunCol * .88 * wrap * shc * mix(vec3(1.), pow(max(base, vec3(.02)), vec3(.8)), near * .8), amb = around(vW, nd) * aoc, through = uSunCol * in_ * exp(-vec3(1.5, 2.9, 5.8) * r * (1.4 + 1.2 * max(0., -nl))) * smoothstep(.45, -.75, nl) * .29 * bare * (1. - .45 * stain);
  vec3 deep = base * base * vec3(1.08, .98, .78), lent = deep * uSunCol * (.105 + .070 * sky) * (1. - .80 * near), body = base * (sun + amb + through) + lent;
  if (uView == 1) { o_col = vec4(base * (uSunCol * max(nl, 0.) * sh + around(vW, n) * ao), 1.); return; }
  // wet: a broad dull shine from the starch, and on top a film of oil that breaks up. What a neighbour covers mirrors the neighbour, not the window.
  float wet = smoothstep(-.42, .50, s1 * .9 + s2 * .5 + near * .35) * (.45 + .55 * sky), nv = max(dot(n, v), .05), open = clamp(sky * 1.15, 0., 1.) * (1. - .85 * near); vec3 r1 = reflect(-v, normalize(mix(ng, n, .5))), r2 = reflect(-v, n); open *= smoothstep(-.55, .20, r2.y);
  float ra = mix(.44, .26, thick), rb = mix(.27, .135, wet) + .07 * s3 * px; vec3 dull = mix(body * .55, mirror(r1, ra), open), film = mix(body * .55, mirror(r2, rb), open); float F = min(schlick(nv, .060) * 1.6, .50);
  vec3 hv = normalize(uSun + v); float nh = max(dot(n, hv), 0.), l = max(dot(n, uSun), 0.), fh = schlick(max(dot(hv, v), 0.), .042) * 4.5 * sh; vec3 glint = uSunCol * l * fh * (min(ggx(nh, ra * ra) * vis(l, nv, ra * ra), 20.) * .55 + min(ggx(nh, rb * rb) * vis(l, nv, rb * rb), 50.) * (.15 + .95 * wet)); glint = glint / (1. + glint / 3.6);
  vec3 col = body * (1. - F) + mix(dull * .8, film * 1.15, .15 + .75 * wet) * F + glint; if (!(col.r + col.g + col.b >= 0.)) col = base * .3; o_col = vec4(min(col, vec3(20.)), clamp(dot(base * amb + lent, vec3(.33)) / max(dot(col, vec3(.33)), 1e-4), 0., 1.));
}`;

export class Pasta {
  constructor(plate) {
    this.plate = plate; const n = this.n = heap.n, S = this.S = new Strands(n); this.start = new Float32Array(new Int16Array(bytes(heap.pos).buffer)).map((v) => v / 1600); this.sky0 = bytes(heap.sky); this.sky = this.sky0.slice(); S.curl.set(heap.curl); S.rad.set(heap.rad); S.seg.set(heap.seg);
    const tex = (type, A) => { const t = new THREE.DataTexture(new A(n * M * 4), M, n, THREE.RGBAFormat, type); t.needsUpdate = true; return t; }; this.tPos = tex(THREE.FloatType, Float32Array); this.tFrame = tex(THREE.FloatType, Float32Array); this.tNear = tex(THREE.UnsignedByteType, Uint8Array);
    const rings = (M - 1) * SUB + 1, g = new THREE.InstancedBufferGeometry(), P = [], I = [], row = (u, k) => { for (let j = 0; j <= RAD; j++) P.push(u, j / RAD * Math.PI * 2, k); }; for (const k of CAP) row(0, k); for (let i = 0; i < rings; i++) row(i / SUB, 1); for (const k of [...CAP].reverse()) row(M - 1, k); const R = P.length / 3 / (RAD + 1);
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.instanceCount = n;
    const kind = new Float32Array(n * 4); for (let t = 0; t < n; t++) kind.set([S.rad[t], S.seg[t], half(t), half(t + 300)], t * 4); g.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 4));
    this.u = { ...U(), uPV: G.uPV, uPlateM: G.uPlateM, uEye: G.uEye, tPos: { value: this.tPos }, tFrame: { value: this.tFrame }, tNear: { value: this.tNear }, uFloor: G.uFloor, tMap: G.tMap, uFall: { value: 0 }, uSplit: { value: 1 }, uEven: this.even = { value: 0 } /* 1: tossed in its sauce, no blotches (the film) */ };
    const mats = duo({ uniforms: this.u, vertex: VERTEX, fragment: FRAGMENT });
    this.mesh = new THREE.Mesh(g, mats.main); this.mesh.frustumCulled = false; this.mats = mats; this.turn = 0; this.reset();
  }
  /** For the film: k thin strands for each one. */
  split(k) { const g = this.mesh.geometry, a = g.attributes.kind; if (this.u.uSplit.value === k) return; this.u.uSplit.value = k; g.setAttribute('kind', new THREE.InstancedBufferAttribute(a.array, 4, false, k)); g.instanceCount = this.n * k; g._maxInstanceCount = this.n * k; }
  reset() { const { S, plate } = this; S.x.set(this.start); S.q.set(this.start); S.awake.fill(0); for (const a of [S.hy, S.hv, S.wait, S.low]) a.fill(0); S.still.fill(0); S.slip.fill(1); S.fy.fill(-9); S.fs.fill(-9); S.calm = S.dt = S.who = S.fast = S.lateT = 0; S.gone = 9; S.late = S.hopping = false; S.pins.length = 0; /* everything, or the same pushes lead somewhere else the second time */ S.bed = plate.grid; S.hung = null; this.sky.set(this.sky0); this.hang = null;
    // sauce where they lie in it, in patches: some strands are nearly clean, some nearly red
    for (let k = 0; k < this.n * M; k++) { const x = S.x[k * 3], y = S.x[k * 3 + 1] - plateY(Math.hypot(x, S.x[k * 3 + 2])), h = plate.depth(x, S.x[k * 3 + 2]), t = k / M | 0; S.coat[k] = h > .03 ? Math.max(0, 1 - Math.max(0, y - h) * 1.5) * (.34 + .34 * half(t + 77) + .26 * Math.sin((k % M) * .35 + t)) : .02; { let near = 0; for (const [a, b] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [2.3, 1.2], [-2.3, 1.2], [1.2, -2.3], [-1.2, -2.3]]) near += plate.depth(x + a, S.x[k * 3 + 2] + b) > .05 ? .125 : 0; const w = .5 + .5 * Math.sin((k % M) * (.21 + .16 * half(t + 9)) + t * 2.1), v = half(t + 41); S.coat[k] = Math.max(S.coat[k], (.05 + .10 * v + .34 * near * v) * w + (half(k + 7) > .93 ? .22 * (.3 + near) : 0)); } }
    for (let e = 0; e < 5; e++) for (let t = 0; t < this.n; t++) for (let i = 1; i < M - 1; i++) { const k = t * M + i; S.coat[k] = Math.max(S.coat[k], (S.coat[k - 1] + S.coat[k + 1]) * .435); } // then let it creep along the strand
    S.lay(); this.tops(); this.dirty = 2; this.shade(); this.sync(); }
  shade() { const N = 72, a = new Float32Array(N * N), b = new Float32Array(N * N), { x } = this.S; for (let i = 0; i < x.length; i += 3) { const u = Math.floor((x[i] / 19 + 1) * N / 2), v = Math.floor((x[i + 2] / 19 + 1) * N / 2); a[v * N + u] += .5 + x[i + 1]; } for (let k = 0; k < 3; k++) { for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { let s = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) s += a[(j + e) * N + i + f]; b[j * N + i] = s / 9; } a.set(b); } this.tHeap ??= new THREE.DataTexture(new Uint8Array(N * N), N, N, THREE.RedFormat); this.tHeap.magFilter = this.tHeap.minFilter = THREE.LinearFilter; for (let i = 0; i < a.length; i++) this.tHeap.image.data[i] = Math.min(255, a[i] * 46); this.tHeap.needsUpdate = true; G.tHeap.value = this.tHeap; }
  /** How high the heap stands, on a coarse grid: a strand that has moved asks here how deep it lies now. */
  tops() { const N = 64, a = this.top = new Float32Array(N * N), { x } = this.S; for (let i = 0; i < x.length; i += 3) { const k = Math.floor((x[i + 2] / 19 + 1) * N / 2) * N + Math.floor((x[i] / 19 + 1) * N / 2); a[k] = Math.max(a[k], x[i + 1]); } }
  /** Sauce sticks to whatever is dragged through it. */
  soak(dt) { const { S, plate } = this; for (let t = 0; t < this.n; t++) if (S.awake[t]) for (let i = 0; i < M; i++) { const k = t * M + i, h = plate.depth(S.x[k * 3], S.x[k * 3 + 2]); if (h > .04 && S.x[k * 3 + 1] < h + .06) S.coat[k] = Math.max(S.coat[k], Math.min(.50 + .42 * Math.sin(i * .5 + t * 1.7) ** 2, S.coat[k] + dt * 1.6)); } }
  /** Two directions across the strand that turn with it, for everything that lies round it. */
  frame(t) { const { x } = this.S, { sky } = this, F = this.tFrame.image.data, o = t * M * 4, p = t * M * 3; let nx = F[o], ny = F[o + 1], nz = F[o + 2]; if (!(nx || ny || nz)) ny = 1;
    for (let i = 0; i < M; i++) { const a = p + (i ? i - 1 : 0) * 3, b = p + (i < M - 1 ? i + 1 : i) * 3; let tx = x[b] - x[a], ty = x[b + 1] - x[a + 1], tz = x[b + 2] - x[a + 2]; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l; let d = nx * tx + ny * ty + nz * tz; if (d > .97 || d < -.97) { nx = ty; ny = tz; nz = tx; d = nx * tx + ny * ty + nz * tz; } nx -= tx * d; ny -= ty * d; nz -= tz * d; const m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= m; ny /= m; nz /= m; const k = o + i * 4; F[k] = nx; F[k + 1] = ny; F[k + 2] = nz; F[k + 3] = sky[t * M + i] / 255; } }
  /** Who lies against it, and on which of its four sides. That is where it is dark, flat and oily. Every second point is worked out, the others lie between. */
  feel(t) { const N = this.tNear.image.data, o = t * M * 4; for (let i = 0; i < M; i += 2) this.side(t, i, N, o + i * 4); this.side(t, M - 1, N, o + (M - 1) * 4); for (let i = 1; i < M - 2; i += 2) for (let e = 0; e < 4; e++) { const k = o + i * 4 + e; N[k] = (N[k - 4] + N[k + 4]) >> 1; } }
  side(t, i, N, to) {
    const { S } = this, { x, s, headA, headS, next, nextS, rad, awake } = S, F = this.tFrame.image.data, SN = M * 2 - 1, NX = 128, p = t * M + i, X = x[p * 3], Y = x[p * 3 + 1], Z = x[p * 3 + 2], a = p * 3 + (i ? -3 : 0), b = p * 3 + (i < M - 1 ? 3 : 0), me = t * SN + i * 2, r = rad[t];
    let tx = x[b] - x[a], ty = x[b + 1] - x[a + 1], tz = x[b + 2] - x[a + 2]; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l; const nx = F[p * 4], ny = F[p * 4 + 1], nz = F[p * 4 + 2], bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx; let e0 = 1, e1 = 1, e2 = 1, e3 = 1;
    const c = S.cell(X, Y, Z); if (c >= 0) for (let dy = c < NX * NX ? 0 : -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let cc = c + (dy * NX + dz) * NX - 1, ce = cc + 2; cc <= ce; cc++) for (let k = 0; k < 2; k++) for (let j = k ? headS[cc] : headA[cc]; j >= 0; j = k ? nextS[j] : next[j]) { const o = j / SN | 0; if (o === t ? j - me < 8 && me - j < 8 : false) continue; if (k === awake[o]) continue; const ex = s[j * 3] - X, ey = s[j * 3 + 1] - Y, ez = s[j * 3 + 2] - Z, d2 = ex * ex + ey * ey + ez * ez, T = r + rad[o], far = T * 1.35; if (d2 < 1e-6 || d2 > far * far) continue; const d = Math.sqrt(d2), g = (far - d) / (T * .33), w = (g > 1 ? .85 : g * g * .85) / d2, u = ex * nx + ey * ny + ez * nz, v = ex * bx + ey * by + ez * bz; if (u > 0) e0 *= 1 - w * u * u; else e1 *= 1 - w * u * u; if (v > 0) e2 *= 1 - w * v * v; else e3 *= 1 - w * v * v; }
    if (Y < 1.9) { const over = Y - plateY(Math.sqrt(X * X + Z * Z)) - r; if (over < .10) { const w = .75 * (1 - Math.max(0, over) * 10); if (ny < 0) e0 *= 1 - w * ny * ny; else e1 *= 1 - w * ny * ny; if (by < 0) e2 *= 1 - w * by * by; else e3 *= 1 - w * by * by; } } N[to] = 255 * (1 - e0); N[to + 1] = 255 * (1 - e1); N[to + 2] = 255 * (1 - e2); N[to + 3] = 255 * (1 - e3);
  }
  /** Hands the strands to the graphics card. */
  sync() {
    const { S, n, start, sky, top } = this, all = this.dirty > 0; if (this.tinted) { this.tinted = false; const P = this.tPos.image.data; for (let k = 0; k < n * M; k++) P[k * 4 + 3] = S.coat[k]; this.tPos.needsUpdate = true; } /* only the colour has changed */ let any = S.hopping || all; if (!any) for (let t = 0; t < n; t++) if (S.awake[t]) { any = true; break; } if (!any) return; const P = this.tPos.image.data; this.turn++;
    for (let t = 0; t < n; t++) { const up = S.awake[t]; if (!all && !up && !S.hopping) continue; for (let i = 0; i < M; i++) { const k = t * M + i; P[k * 4] = S.x[k * 3]; P[k * 4 + 1] = S.x[k * 3 + 1] + (S.hopping ? S.lift(k) : 0); P[k * 4 + 2] = S.x[k * 3 + 2]; P[k * 4 + 3] = S.coat[k]; if (up) { const X = S.x[k * 3], Y = S.x[k * 3 + 1], Z = S.x[k * 3 + 2]; if (Math.abs(X - start[k * 3]) + Math.abs(Y - start[k * 3 + 1]) + Math.abs(Z - start[k * 3 + 2]) > .5) { const c = Math.floor((Z / 19 + 1) * 32) * 64 + Math.floor((X / 19 + 1) * 32), to = 255 * Math.exp(-Math.max(0, (top[c] || 0) - Y - .15) * .9); sky[k] += Math.max(-3, Math.min(5, to - sky[k])); } } }
      if (all || up) this.frame(t); }
    // the moving ones look round every third picture, the sleeping ones take turns
    for (let t = 0; t < n; t++) if (all || (S.awake[t] ? (t + this.turn) % 3 === 0 : (t + this.turn) % 64 === 0)) this.feel(t);
    this.tPos.needsUpdate = this.tFrame.needsUpdate = this.tNear.needsUpdate = true; this.dirty = Math.max(0, this.dirty - 1);
  }
  /** The fork has gone in. One strand, two at most, stays on it. */
  catch(fork) {
    const { S } = this, best = new Map(), v = new THREE.Vector3(); for (let i = 0; i < 4; i++) for (const s of [.5, 1.0, 1.6]) { fork.tine(i, s, v); for (let t = 0; t < this.n; t++) for (let j = 8; j < M - 8; j++) { const a = (t * M + j) * 3, dx = S.x[a] - v.x, dz = S.x[a + 2] - v.z; if (dx * dx + dz * dz > 6.8) continue; const d = Math.hypot(dx, (S.x[a + 1] - v.y) * .5, dz), b = best.get(t); if (d < 2.6 && (!b || d < b.d)) best.set(t, { d, t, j, i, s }); } }
    const list = [...best.values()].sort((a, b) => a.d - b.d).filter((b, i) => i < 3); this.hang = list.map((b) => { S.wake(b.t, true); let j = 9 + ((b.t * 7) % 17); fork.tine(1 + (b.t % 2), 1, v); { const a = (b.t * M + j) * 3; if (Math.hypot(S.x[a] - v.x, S.x[a + 2] - v.z) > 2.0) j = b.j; } return { ...b, i: 1 + (b.t % 2), k: b.t * M + j, s: .85 + .30 * ((b.t * 5) % 4) / 3, turn: ((b.t * 3) % 5) * .5 - 1, age: 0 }; }); S.hung = new Set(this.hang.map((h) => h.t)); return this.hang.length;
  }
  drop() { this.hang = null; this.S.hung = null; this.S.pins.length = 0; }
  step(dt, ball, fork, low) {
    const { S } = this, v = new THREE.Vector3(); S.pins.length = 0; if (this.hang) { for (const h of this.hang) { h.age += dt; if (h.age > 1.6) h.s -= dt * (.12 + .10 * (h.age - 1.6)); for (const o of [-1, 0, 1, 2]) { const back = [.55, 0, .34, 1.15][o + 1]; fork.tine(h.i, h.s + (o === 0 ? .06 : 0), v); const e = h.age < .22 ? h.age / .22 : 1, k = h.k + o, a = k * 3; const tx = v.x + [-.27, 0, .25, .33][o + 1], ty = v.y - back * .62, tz = v.z + .16 + back * .10 * h.turn; S.pins.push({ k, x: S.x[a] + (tx - S.x[a]) * e, y: S.x[a + 1] + (ty - S.x[a + 1]) * e, z: S.x[a + 2] + (tz - S.x[a + 2]) * e }); } } this.hang = this.hang.filter((h) => h.s > .12); if (!this.hang.length) this.drop(); }
    let rods = null; if (low) { rods = []; const a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < 4; i++) for (const [s, e] of [[.15, 2.4], [2.4, 4.6], [4.6, 7]]) { fork.tine(i, s, a); fork.tine(i, e, b); rods.push([a.x, a.y, a.z, b.x, b.y, b.z, .19]); } }
    const f = S.step(dt, ball, rods); this.soak(dt); return f;
  }
}

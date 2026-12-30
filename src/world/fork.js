// The fork. One piece of steel, 30 cm long, made from its outline, its thickness and its bend. Then: how a hungry hand moves it.
import * as THREE from 'three';
import { G, shared, duo, clamp, mix, smooth, dice } from '../core/gl.js';
import { LIGHT, U, SPAN } from '../core/light.js';
import { NOISE } from '../core/noise.js';
import { plateY } from './plate.js';
import { HELD } from './steel.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GAPS = [-1.17, 0, 1.17], SLOT = 6.5, G0 = .29;
export const TINES = [-1.72, -.585, .585, 1.72];
// s runs from the tips (0) up to the end of the handle (30)
const half0 = (s) => s < 8 ? mix(1.845, 2.16, smooth(0, 7, s)) : s < 13.4 ? mix(2.16, .40, smooth(8, 13.4, s) ** 1.05) : mix(.40, .84, smooth(14, 27, s));
let round_ = 0; const gap = (s) => mix(mix(.475, .432, round_), G0, smooth(0, 5.4, s)), thick0 = (s) => s < 9 ? mix(.062, .150, smooth(0, 5, s)) : mix(.150, .235, smooth(9, 13, s)) - .07 * smooth(17, 24, s);
const angle = (s) => -.62 * (1 - smooth(-1.5, 8.6, s)) + .30 * smooth(7.5, 11.6, s) - .30 * smooth(11.6, 17, s);   // which way the steel runs, seen from the side
const SPINE = (() => { const o = [[0, 0]], d = .05; for (let i = 1; i <= 640; i++) { const a = angle((i - .5) * d); o.push([o[i - 1][0] + Math.sin(a) * d, o[i - 1][1] + Math.cos(a) * d]); } return o; })();
export const spine = (s) => { const t = clamp(s / .05, 0, 639.99), i = Math.floor(t), f = t - i, a = SPINE[i], b = SPINE[i + 1]; return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };   // [out of the flat, along]

/** wood: from the ferrule on it is a thick round handle of wood. */
function shape(wood = false) {
  const half = (s) => (wood && s > 13.6 ? (.66 + .30 * smooth(15, 20, s) - .16 * smooth(20, 24.5, s) + .26 * smooth(24.5, 28.5, s)) * (s < 14.9 ? .98 : 1) * Math.sqrt(clamp((30.02 - s) / 1.0) * (2 - clamp((30.02 - s) / 1.0))) * smooth(13.35, 13.9, s) + .40 * (1 - smooth(13.35, 13.9, s)) : half0(s)), thick = (s) => (wood && s > 13.3 ? mix(thick0(s), half(s) * .80, smooth(13.35, 13.9, s)) : thick0(s));
  const S = []; for (let i = 0; i <= 26; i++) S.push(.62 * (i / 26) ** 1.8); for (let i = 1; i <= 64; i++) S.push(.62 + (SLOT - .55 - .62) * i / 64); for (let i = 1; i <= 22; i++) S.push(SLOT - .55 + .55 * Math.sin(i / 22 * Math.PI / 2)); for (let i = 1; i <= 9; i++) S.push(SLOT + .15 * (i / 9) ** 1.5); /* the round top of the gaps needs rows as close as the rounding of its edge, or it looks like a roof */ for (let i = 1; i <= 43; i++) S.push(SLOT + .15 + (13.45 - SLOT) * i / 43); for (let i = 1; i <= 44; i++) S.push(13.6 + (30 - 13.6) * i / 44);
  const nx = 36, P = [], A = [], E = [], N = [], I = [], TIP = mix(.62, .42, round_), open = (s) => s < SLOT - G0 ? gap(s) : s < SLOT ? G0 * Math.sqrt(Math.max(0, 1 - ((s - (SLOT - G0)) / G0) ** 2)) : 0;
  // distance to the nearest edge of the outline and which way that edge lies, in the flat
  const edge = (x, s, a, b, t) => { let d = half(s) - Math.abs(x), ex = Math.sign(x) || 1, es = 0; if (s < SLOT - G0) { if (x - a < d || t > 0) { d = x - a; ex = -1; } if (b - x < d) { d = b - x; ex = 1; } } else for (const m of GAPS) { const u = x - m, v = s - (SLOT - G0), l = Math.hypot(u, v); if (l - G0 < d) { d = l - G0; ex = -u / (l || 1); es = -v / (l || 1); } } { const c = (a + b) / 2, w = (b - a) / 2, k = smooth(SLOT - 1.3, SLOT - .4, s); ex = mix(clamp((x - c) / w * 2, -1, 1), ex, k); /* no crease along the middle of a tine: a mirror shows it as a saw */ } if (s < TIP) { const c = (a + b) / 2, w = (b - a) / 2, X = (x - c) / w, Y = 1 - s / TIP, l = Math.hypot(X, Y); d = (1 - Math.min(1, l)) * w; const q = Math.hypot(X / w, Y / TIP) || 1; const soft = Math.min(1, l * 2); ex = X / w / q * soft; es = -Y / TIP / q * soft; } return [Math.max(0, d), ex, es]; };
  const dish = (x, s) => -.115 * (1 - (x / 2.1) ** 2) * smooth(1, 6, s) * (1 - smooth(9, 13, s));
  for (let t = 0; t < 4; t++) for (const side of [1, -1]) { const o = P.length / 3; S.forEach((s, j) => { const g = open(s), a = t === 0 ? -half(s) : GAPS[t - 1] + g, b = t === 3 ? half(s) : GAPS[t] - g, c = (a + b) / 2, w = (b - a) / 2 * (s < TIP ? Math.sqrt(Math.max(0, 1 - (1 - s / TIP) ** 2)) : 1), [oy, oz] = spine(s), th = angle(s), C = Math.cos(th), D = Math.sin(th);
      for (let i = 0; i <= nx; i++) { const x = c + w * -Math.cos(Math.PI * i / nx), [d, ex, es] = edge(x, s, a, b, t), e = s < SLOT ? .105 : wood && s > 13.4 ? mix(.19, half(s), smooth(13.4, 14, s)) : mix(.105, .19, smooth(SLOT, 12, s)), q = Math.min(1, d / e), T = thick(s), h = T * Math.sqrt(Math.max(0, 1 - (1 - q) ** 2)) * side + dish(x, s), dx = (dish(x + .01, s) - dish(x - .01, s)) / .02;
        P.push(x, oy + C * h, oz - D * h); A.push(s, d / e, T / e, side); E.push(ex, es * D, es * C); const nl = Math.hypot(dx, 1); N.push(-dx / nl * side, C / nl * side, -D / nl * side); if (j && i) { const v = o + j * (nx + 1) + i, u = v - nx - 1; if (side > 0) I.push(u - 1, v - 1, u, u, v - 1, v); else I.push(u - 1, u, v - 1, u, v, v - 1); } } }); }
  const g = new THREE.BufferGeometry(), put = (n, v, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), k)); put('position', P, 3); put('normal', N, 3); put('rim', E, 3); put('along', A, 4); g.setIndex(I); return g;
}

export const BIG = 1.28;                                                         // a giant fork
export const HOVER = 4.1;
const STILL = { x: 0, z: 0 }, SHAPE = {};
export class Fork {
  /** small: size against the first fork, wood: a wooden handle, floor: how high the ground is at (x, z). */
  constructor({ small = 1, wood = false, old = false, floor = null } = {}) {
    this.big = BIG * small; this.floor = floor ?? ((x, z) => plateY(Math.hypot(x, z))); this.may = () => true; this.lift = (t) => mix(3.9, 30, smooth(1.7, 2.6, t));
    this.u = { ...U(), uPV: G.uPV, uEye: G.uEye, uForkM: { value: new THREE.Matrix4() }, uFloor: G.uFloor, uDip: { value: 0 }, uWood: { value: wood ? 1 : 0 }, uOld: { value: old ? 1 : 0 }, uFlex: { value: 0 }, uForkMp: { value: new THREE.Matrix4() }, uFlexp: { value: 0 }, tSeen: G.tSeen, uHalf: G.uHalf, uPVp: G.uPVp, uPlateMp: G.uPlateMp };
    const mats = duo({ uniforms: this.u, side: THREE.DoubleSide, vertex: `in vec4 along; in vec3 rim; uniform mat4 uPV, uForkM; uniform float uFlex; vec3 bent(vec3 p, float f){ float k = max(0., p.z - 1.5) / 12.; p.y += f * k * k; return p; }
#ifdef VEL
uniform mat4 uPVp, uForkMp; uniform float uFlexp; out vec4 vNow, vWas;
#endif
out vec3 vL, vW, vN, vR; out vec4 vA; void main(){ vL = position; vA = along; vN = mat3(uForkM) * normal; vR = mat3(uForkM) * rim; vW = (uForkM * vec4(bent(position, uFlex), 1.)).xyz; gl_Position = uPV * vec4(vW, 1.);
#ifdef VEL
vNow = gl_Position; vWas = uPVp * uForkMp * vec4(bent(position, uFlexp), 1.);
#endif
 }`,
      fragment: LIGHT + NOISE + HELD + `uniform vec3 uEye; uniform float uFloor, uDip, uWood, uOld; in vec3 vL, vW, vN, vR; in vec4 vA; out vec4 o_col;
      void main(){ if (uView == 2 && vW.y < uFloor) discard; float vS = vA.x, q1 = clamp(1. - vA.y, 0., .9995); vec3 v = normalize(uEye - vW), n = normalize(normalize(vN) * sqrt(1. - q1 * q1) + normalize(vR + 1e-5) * (q1 * vA.z) + vR * (.34 * pow(max(0., 1. - vA.y / 3.3), 1.6))); if (dot(n, v) < .015) n = normalize(n + v * (.03 - dot(n, v)));
        // years of washing up: fine scratches every way, a few deeper ones, water marks
        vec2 q = vL.xz; float s1 = vnoise(vec3(q.x * 46., q.y * 1.7, 1.)), s2 = vnoise(vec3(dot(q, vec2(.8, .6)) * 60., dot(q, vec2(-.6, .8)) * 1.6, 4.)), s3 = vnoise(vec3(dot(q, vec2(.5, -.86)) * 74., dot(q, vec2(.86, .5)) * 2.1, 8.)), spot = fbm(vec3(q * 1.1, 3.), 4); float far = clamp(1.6 - length(fwidth(vL)) * 40., 0., 1.);
        vec3 tx = normalize(cross(n, vec3(.13, .97, .21))); n = normalize(n + tx * (s1 * .5 + s2 * .3 + s3 * .3) * .013 * far); float rough = .130 + .055 * smoothstep(-.2, .5, spot) + .05 * abs(s2 * s3) * far; { vec3 nx = dFdx(n), ny = dFdy(n); rough = min(.60, sqrt(sqrt(rough * rough * rough * rough + min(.20, .55 * (dot(nx, nx) + dot(ny, ny)))))); } // a bend smaller than a pixel is the same as a rough spot
        vec3 r = reflect(-v, n), F0 = vec3(.640, .610, .570); if (uOld > .5) { float bare = smoothstep(-.10, .30, .55 * fbm(vec3(vL.x * .9, vS * .35, 6.), 4) + .5 * smoothstep(3.4, .2, vS) + .16 * smoothstep(.5, .0, vA.y) - .28), dull = smoothstep(.0, .45, fbm(vec3(vL.x * 1.3 + 9., vS * .5, 2.), 4) + .25 * smoothstep(5.2, 6.6, vS) * smoothstep(12., 7., vS)); F0 = mix(F0, vec3(.700, .470, .215), bare * .8); F0 *= mix(vec3(1.), vec3(.60, .49, .38), dull * .7); rough += .07 * dull + .03 * bare; } /* old silver plate: the brass shows where it has been used most, and it is tarnished */ float nv = max(dot(n, v), .02); vec3 F = F0 + (1. - F0) * pow(1. - nv, 5.) * .8;
        // what it mirrors: the room, or the plate below, looked up from above. Steel needs something dark to show, so there is a dark door behind us.
        vec3 c = mirror(r, rough); { float side = abs(r.x + .10 + .12 * vnoise(vec3(r.xy * 2.2, 3.))), flag = smoothstep(.30, .62, side + max(0., r.y - .62) * .8); c *= mix(vec3(1.), mix(vec3(.085, .075, .070), vec3(1.), flag), smoothstep(-.1, .35, r.z)); c *= mix(1., .40 + .25 * vnoise(vec3(r.xz * 1.7, 7.)), smoothstep(.45, .85, r.y)); } if (r.y < -.02) { float t = -(vW.y - uMid.y - .15) / r.y; vec2 h = vW.xz + r.xz * t; float in_ = onTop(h); vec3 low = textureLod(tTop, topUV(h), clamp(log2(1. + t * rough * 9.), 0., 6.)).rgb; float near = dot(vec3(h.x, .15, h.y) - uBall.xyz, vec3(1.)); low = mix(vec3(dot(low, vec3(.33))), low, .45) * .62; c = mix(c, low, in_ * smoothstep(-.02, -.10, r.y)); 
          vec3 oc = vW - uBall.xyz; float b = dot(oc, r), dd = b * b - dot(oc, oc) + uBall.w * uBall.w; if (dd > 0. && -b > 0.) c = mix(c, vec3(.24, .085, .035) * (.55 + .9 * clamp(dot(normalize(oc + r * (-b - sqrt(dd))), uSun), 0., 1.)), smoothstep(0., .5, dd)); }
        { float slot = smoothstep(5.75, 6.1, vS) * (1. - smoothstep(6.7, 7.0, vS)) * smoothstep(.15, .6, q1); c = mix(c, vec3(.30, .28, .26) * (.5 + .9 * clamp(n.y + .5, 0., 1.)), slot * .92); float head = smoothstep(6.6, 8., vS) * (1. - smoothstep(13., 15., vS)); c *= mix(1., mix(.30, 1.25, smoothstep(-.35, .55, sin(vL.x * 1.35 + vS * .55 + .6 * spot))), head * .85); }
        float sh = sunlight(vW, n); vec3 hv = normalize(uSun + v); float a = rough * rough, nl = max(dot(n, uSun), 0.); vec3 sun = uSunCol * min(ggx(max(dot(n, hv), 0.), a) * vis(nl, nv, a), 90.) * nl * sh; c = (c + sun * 1.5) * F; float hot = max(c.r, max(c.g, c.b)); if (hot > 2.4) c *= (2.4 + (hot - 2.4) / (1. + (hot - 2.4) * .4)) / hot; vec3 base = vec3(0.); float al = .25;
        // sauce on the tips after a stab
        if (uDip > .01) { float e = uDip * (1. + .45 * vnoise(vec3(vL.x * 3.1, 2., vL.y * 3.)) + .25 * vnoise(vec3(vL.x * 9., 5., 1.))) - vS + .30 * vnoise(vec3(vL.x * 5.5, vS * .9, vL.y * 7. + 3.)), w = smoothstep(-.06, .16, e) * smoothstep(-.62, -.18, vnoise(vec3(vL.x * 4.2 + 7., vS * 1.6, 9.)) + .5 * smoothstep(1.2, .1, vS)); if (w > 0.) { vec4 k = texture(tTile, vec2(vL.x, vS) / 4.); vec3 T = sauceThrough(.012 + .17 * smoothstep(0., .9, e) * k.r * (.4 + 1.2 * smoothstep(1.3, 0., vS))); Skin s; s.p = vW; s.n = normalize(n + tx * (k.r - .45) * .5 + vec3(0., (k.a - .5) * .5, 0.)); s.ng = n; s.v = v; s.base = vec3(.45) * T * T + sauceBody(k) * (1. - T.g * T.g); s.rough = .13; s.f0 = .05; s.wet = 1.; s.sss = vec3(.40, .07, .03); s.ao = 1.35; vec4 g = lit(s, sh); c = mix(c, g.rgb, w); al = mix(al, g.a, w); } }
        if (uWood > .5) { float hw = smoothstep(14.6, 14.75, vS); if (hw > 0.) { Skin s; s.p = vW; s.n = n; s.ng = n; s.v = v; vec4 hd = held(vL, vec2(atan(vL.y, vL.x) * .7, vS), 0.); float worn = smoothstep(-.1, .45, fbm(vec3(vL.xy, vS * .35), 4) + .15 * smoothstep(19., 24., vS)); s.base = mix(hd.rgb, vec3(.60, .055, .030) * (.9 + .25 * s1), (1. - worn) * smoothstep(22.5, 22.6, vS + .1 * s2)); s.base *= .55 + .45 * smoothstep(14.75, 15.1, vS); s.rough = mix(.22, hd.a, worn); s.f0 = .045; s.wet = .9; s.sss = vec3(.12, .07, .03); s.ao = 1.; vec4 g = lit(s, sh); c = mix(c, g.rgb, hw); al = mix(al, g.a, hw); } }
        o_col = vec4(min(c, vec3(24.)), al); }` });
    this.mesh = new THREE.Mesh(SHAPE[wood ? 1 : 0] ??= shape(wood), mats.main); this.mesh.frustumCulled = false; this.mats = mats; this.p = V(); this.v = V(); this.M = this.u.uForkM.value; this.reset(V(.4, 0, 5.6));
  }
  /** It is already over you when the picture opens. */
  reset(b) { this.p.set(b.x - .7, HOVER + 3.7, b.z - 2.5); this.first = true; this.at_ = null; this.sees = null; this.v.set(0, 0, 0); this.state = 'hunt'; this.t = 0; this.wait = 2.3; this.lean = .80; this.yaw = this.toward(this.p); this.roll = 0; this.wob = this.wobV = 0; this.wob2 = this.wob2V = 0; this.u.uDip.value = 0; this.count = 0; this.aim = V(b.x, 0, b.z); this.down = HOVER; this.shiver = 0; this.clock = 0; this.pullf = 0; this.sync(); }
  /** The one who eats sits across the table, a little to the right. */
  toward(p) { return Math.atan2(15 - p.x, 60 + p.z) * .9; }
  /** Tips as round as a real fork's: the film looks at them from close by. */
  blunt() { round_ = 1; this.mesh.geometry = SHAPE.blunt ??= shape(false); round_ = 0; }
  /** Position of tine i, s cm above its tip. */
  tine(i, s = 0, out = V()) { const [y, z] = spine(s); return out.set(TINES[i], y, z).applyMatrix4(this.M); }
  go(s) { this.state = s; this.t = 0; }
  /** Leaves the table. */
  leave() { if (this.state !== 'away' && this.state !== 'carry') this.go('away'); this.at_ = null; }
  /** Comes once more, for one stab at this place. */
  /** back: afterwards it goes on looking for you. */
  call(x, z, back = false) { this.back = back; this.at_ = [x, z]; this.p.set(x - 2, this.floor(x, z) + HOVER + 7, z - 5); this.v.set(0, 0, 0); this.first = false; this.spot = this.p.clone(); this.lean = .8; this.go('wait'); this.t = .35; }
  /** One small step. Tells the game what has happened through on(name, data). */
  step(dt, ball, on) {
    const { p, v } = this; this.t += dt; const t = this.t, b = this.sees ?? ball.p, bv = this.sees ? STILL : ball.v, hold = (x, y, z, w, z_ = 1) => { v.x += ((x - p.x) * w * w - 2 * z_ * w * v.x) * dt; v.y += ((y - p.y) * w * w - 2 * z_ * w * v.y) * dt; v.z += ((z - p.z) * w * w - 2 * z_ * w * v.z) * dt; p.addScaledVector(v, dt); };
    let lean = .80, roll = 0; this.clock += dt;
    if (this.state === 'away') { hold(p.x * .98, 70, p.z - 8, 2.2); lean = .7; }
    else if (this.state === 'hunt') { // looks for you: heavy, always a little behind, never quite still
      const k = smooth(0, this.wait, t), far = .30; this.aim.set(b.x + bv.x * far, 0, b.z + bv.z * far); const r = Math.hypot(this.aim.x, this.aim.z); if (r > 12.5) this.aim.multiplyScalar(12.5 / r);
      const sway = Math.sin(this.clock * 1.9) * .28 * (1 - k * .6), y = (this.first ? mix(HOVER + 3.7, HOVER + .15, smooth(.05, .95, t)) + .45 * smooth(1.0, 2.0, t) : mix(HOVER + 1.0, HOVER + .6, k)) + Math.sin(this.clock * 1.3) * .16; hold(this.aim.x + sway - .35, y + this.floor(this.aim.x, this.aim.z), this.aim.z - .75 + Math.cos(this.clock * 1.5) * .22 * (1 - k * .6), this.first ? 9 : mix(2.0, 3.3, k)); lean = .80 - .03 * Math.sin(this.clock * 1.1); roll = -v.x * .010;
      if (t > this.wait) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < 3.4 || t > this.wait + 2.4) { this.go('wait'); this.first = false; this.spot = p.clone(); on('wait'); } } }
    else if (this.state === 'wait') { // the wait is the fear: it hangs there and sinks a little
      const k = smooth(0, .95, t); const bx = this.at_ ? this.at_[0] : b.x + bv.x * .16, bz = this.at_ ? this.at_[1] : b.z - .3 + bv.z * .16; hold(mix(this.spot.x, bx, (this.at_ ? 1 : .55) * k), HOVER + .6 - .7 * k + this.floor(p.x, p.z), mix(this.spot.z, bz, (this.at_ ? 1 : .55) * k), 5.5); this.shiver = .012 + .022 * k; lean = .80 - .08 * k; if (t > 1.02 && (this.may() !== null || t > 2.4)) { this.go('draw'); this.y0 = p.y; const l = .07, r = Math.hypot(b.x + bv.x * l, b.z + bv.z * l), q = r > 12 ? 12 / r : 1; this.hit = this.at_ ? V(this.at_[0], 0, this.at_[1]) : V((b.x + bv.x * l) * q, 0, (b.z + bv.z * l) * q); if (this.shy) { this.shy = false; this.hit.x += this.hit.x > 0 ? -4.4 : 4.4; } /* whoever has not found the keys yet gets one for nothing */ on('draw'); } }
    else if (this.state === 'draw') { // the arm goes back
      const k = smooth(0, .38, t); hold(mix(p.x, this.hit.x, k * .5), this.y0 + 3.9 * k, mix(p.z, this.hit.z - .9 * k, k * .5), 16); lean = .72 + .12 * k; this.shiver = .02 * (1 - k); if (t > .80) { this.go('stab'); this.from = p.clone(); v.set(0, 0, 0); on('stab'); } }
    else if (this.state === 'stab') { // 5 pictures long: slow for one, then everything
      const T = .082, k = clamp(t / T), e = k * k * (.35 + .65 * k), floor = this.floor(this.hit.x, this.hit.z); p.set(mix(this.from.x, this.hit.x, smooth(0, .8, k)), mix(this.from.y, floor + .02, e), mix(this.from.z, this.hit.z, smooth(0, .8, k))); lean = mix(.84, .56, e); this.lean = lean; this.shiver = 0; if (k >= 1) { this.go('stuck'); this.count++; this.wobV = 9.5; this.wob2V = 6; v.set(0, 0, 0); this.sync(); on('hit', { at: p.clone(), speed: 2 * (this.from.y - floor) / T }); } }
    else if (this.state === 'stuck') { lean = .56; if (t > .30) { const k = smooth(.30, .72, t); this.pull = k; lean = .56 - .10 * k + Math.sin(t * 31) * .010 * k; p.y = this.floor(this.hit.x, this.hit.z) + .02 + .05 * k; } if (t > .74) { this.go('pull'); on('free', { at: p.clone() }); } }
    else if (this.state === 'pull') { const k = smooth(0, 1.5, t); hold(this.hit.x + (this.hit.x > 0 ? .5 : -.5) * k, HOVER + 2.9, this.hit.z - 2.2 * k, mix(5.6, 3.2, k), .95); lean = mix(.46, .80, smooth(0, .7, t)) ; if (t > 1.45) { if (this.at_ && !this.back) { this.leave(); return; } this.at_ = null; this.go('hunt'); this.wait = (this.count > 1 ? 1.15 : 1.6) + dice.r() * .4; on('hunt'); } }
    else if (this.state === 'carry') { // got you: it sticks for a moment, comes up slowly with you on it, and is gone
      const k = smooth(.4, 1.5, t), up = smooth(1.7, 2.6, t); const y0 = this.floor(this.hit.x, this.hit.z); hold(this.hit.x * (1 - .25 * k), y0 + (t < .42 ? .16 : this.lift(t)), this.hit.z - 1.0 * k, t < .42 ? 9 : mix(3.1, 8, smooth(.9, 1.6, t)), .95); lean = mix(mix(.56, .36, k), 1.24, smooth(.9, 2.3, t)); } // upright, so that you see where it went in
    // the hand gives a little, the steel rings
    const f = 2 * Math.PI * 21; this.wobV += (-this.wob * f * f - this.wobV * 13) * dt; this.wob += this.wobV * dt; const f2 = 2 * Math.PI * 29; this.wob2V += (-this.wob2 * f2 * f2 - this.wob2V * 15) * dt; this.wob2 += this.wob2V * dt;
    this.lean += (lean - this.lean) * Math.min(1, dt * (this.state === 'stab' ? 60 : 9)); this.roll += (roll - this.roll) * Math.min(1, dt * 5); const yw = this.state === 'carry' && t > .8 && this.low ? this.low() : this.toward(p); if (this.state !== 'stab' && this.state !== 'stuck') this.yaw += (yw - this.yaw) * Math.min(1, dt * 2.4); this.u.uDip.value = Math.max(0, this.u.uDip.value - dt * .035);
    const pf = this.state === 'stuck' || (this.state === 'carry' && this.t < .5) ? 1.5 * smooth(.28, .7, this.t) : 0; this.pullf += (pf - this.pullf) * Math.min(1, dt * 26); this.u.uFlex.value = this.wob * 7 - this.pullf; this.sync();
  }
  /** Only how it is turned, without its size. */
  turn() { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); this.M.decompose(p, q, s); return q; }
  sync() { // the tips are the point everything turns round
    const s = this.shiver, sx = Math.sin(this.clock * 61) * s + Math.sin(this.clock * 43) * s * .6, a = this.lean + this.wob + Math.sin(this.clock * 53) * s * .10, m = this.M; m.makeRotationFromEuler(new THREE.Euler(-Math.PI / 2 - a, 0, 0)).scale(new THREE.Vector3(this.big, this.big, this.big)); // the handle points up and away from us
    m.premultiply(new THREE.Matrix4().makeRotationZ(this.roll + this.wob2 * .5)).premultiply(new THREE.Matrix4().makeRotationY(-this.yaw)); m.setPosition(this.p.x + sx, this.p.y, this.p.z); const at = shared('uForkAt', [V(), V()]).value; this.tine(1, .3, at[0]); at[0].add(this.tine(2, .3, at[1])).multiplyScalar(.5); this.tine(2, 7, at[1]); }
}

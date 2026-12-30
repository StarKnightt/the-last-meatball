// Where you have been. Every place but the first plate (which has a whole lake of its own) keeps one picture of all sauce on it: the track you leave,
// and every drop that lands. The shader of the ground reads it and lays sauce there.
import * as THREE from 'three';
import { pass, target } from '../core/gl.js';
import { NOISE } from '../core/noise.js';

/** A thin layer of sauce on china, wood or linen, h cm thick. k: the tomato tile. Pulp hides what is under it and takes light, nothing is added: dull red-orange, see-through in the middle, darkest at the rim where it dries first. */
export const SMEAR = /* glsl */`vec3 smeared(vec3 under, float h, vec4 k){ float t = h * (.30 + 1.35 * k.r * (.6 + .8 * k.b)), rim = smoothstep(.002, .007, h) * (1. - smoothstep(.010, .030, h)); vec3 body = sauceBody(vec4(k.r, k.g * .5, k.ba)) * vec3(.70, .95, 1.1); vec3 c = mix(under * exp(-t * vec3(9., 48., 80.)), body, 1. - exp(-t * 26.)); return c * mix(vec3(1.), vec3(.72, .50, .42), rim); }\n`;
const MAX = 160;
export class Stains {
  /** The rectangle it covers, in cm, and how many points for one cm. */
  constructor(r, x0, z0, x1, z1, fine = 14) {
    this.r = r; this.box = [x0, z0, x1 - x0, z1 - z0]; const w = Math.min(2048, Math.round((x1 - x0) * fine)), h = Math.min(4096, Math.round((z1 - z0) * fine)); this.map = target(w, h); this.list = []; this.uv = new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); this.clean = pass('void main(){ o_col = vec4(0.); }');
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setAttribute('a', this.a); q.setAttribute('b', this.b); q.instanceCount = 0; this.geo = q;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { uBox: { value: this.uv } },
      vertexShader: `in vec4 a, b; uniform vec4 uBox; out vec2 k, q; flat out vec4 vA, vB; void main(){ k = position.xy * 1.6; vA = a; vB = b; vec2 d = b.xy, s = vec2(-d.y, d.x); float run = b.z < 0. ? .9 : 1.; vec2 p = a.xy + (b.z < 0. ? d * position.x * (-b.z + .12) + s * k.y * a.z : (d * k.x * (1. + b.z) + s * k.y) * a.z); q = vec2(position.x * (-b.z), k.y * a.z); gl_Position = vec4((p - uBox.xy) * uBox.zw * 2. - 1., 0., 1.); }`,
      fragmentShader: NOISE + `in vec2 k, q; flat in vec4 vA, vB; out vec4 o_col; void main(){ float h; if (vB.z < 0.) { float al = vB.w + q.x, wide = vA.z * (.75 + .30 * vnoise(vec3(al * .7, 3., 1.))), e = 1. - smoothstep(wide * .55, wide, abs(q.y)), str = .74 + .26 * vnoise(vec3(q.y * 2.1, al * .45, 2.)) + .13 * vnoise(vec3(q.y * 4.6, al * 1.3, 4.)) + .10 * vnoise(vec3(q.y * 5., al * 5., 7.)), dab = smoothstep(-.55, .45, vnoise(vec3(q.y * 1.1, al * .55, 11.)) + vA.w * 9. - .50); h = vA.w * e * clamp(str, 0., 1.2) * dab; /* the streaks are soft and broken along the way: narrow ones look like agate */ }
        else { float an = atan(k.y, k.x), ed = 1. + .42 * vnoise(vec3(cos(an) * 1.3, sin(an) * 1.3, vB.w * 31.)) + .24 * vnoise(vec3(cos(an) * 4.5, sin(an) * 4.5, vB.w * 17.)), d = length(k) / ed; h = d < 1. ? vA.w * sqrt(1. - d * d) * (.75 + .5 * smoothstep(.3, .9, d)) : 0.; } o_col = vec4(h, h, h, h); }` });
    const mesh = new THREE.Mesh(q, m); mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(mesh); this.cam = new THREE.Camera(); this.reset();
  }
  reset() { this.list.length = 0; this.last = null; this.clean.run(this.r, this.map); this.r.setRenderTarget(null); }
  /** Lets a surface show it. */
  on(stuff) { stuff.u.tStain.value = this.map.texture; stuff.u.uStain.value = this.uv; return stuff; }
  has(x, z) { const b = this.box; return x > b[0] && z > b[1] && x < b[0] + b[2] && z < b[1] + b[3]; }
  land(x, z, size, thick, dx = 1, dz = 0, long = 0, seed = .5) { if (this.list.length < MAX && this.has(x, z)) { const l = Math.hypot(dx, dz) || 1; this.list.push([x, z, size, thick, dx / l, dz / l, long, seed]); } }
  /** The wheel track. low: is the ball on the ground? */
  track(ball, low) { const { p } = ball, L = this.last; if (!low || ball.wet < .03 || !this.has(p.x, p.z)) { if (L && this.long > .3 && this.list.length < MAX) { const w = this.wetWas; this.list.push([L[0], L[1], .62 * (.55 + .5 * w), .085 * w, 1, 0, 0, ball.gone]); /* it ends round, not cut off */ } this.last = null; return; } this.wetWas = ball.wet; if (!L) { this.last = [p.x, p.z]; this.long = 0; return; } const dx = p.x - L[0], dz = p.z - L[1], l = Math.hypot(dx, dz); if (l < .12) return; if (l < 4 && this.list.length < MAX) this.list.push([(p.x + L[0]) / 2, (p.z + L[1]) / 2, (.55 + .5 * ball.wet) * (.35 + .65 * Math.min(1, this.long / 1.1)), .10 * ball.wet * Math.min(1, .15 + (this.long += l) / 1.6), /* no straight edge where it begins */ dx / l, dz / l, -l / 2 - .02, ball.gone]); this.last = [p.x, p.z]; }
  run() { const n = this.list.length; if (!n) return; this.list.forEach((d, i) => { this.a.array.set(d.slice(0, 4), i * 4); this.b.array.set(d.slice(4), i * 4); }); this.a.needsUpdate = this.b.needsUpdate = true; this.geo.instanceCount = n; const a = this.r.autoClear; this.r.autoClear = false; this.r.setRenderTarget(this.map); this.r.render(this.scene, this.cam); this.r.autoClear = a; this.r.setRenderTarget(null); this.list.length = 0; }
}

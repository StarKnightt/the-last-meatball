// What the light does in the air of the kitchen: the blade that stands in the gap of the door, and the dust that is only there where the sun is.
import * as THREE from 'three';
import { G, rng } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';
import { BODY, dayU } from './dog-room.js';

const air = { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
/** The beam. The opening is a rectangle and the sun is one direction, so how long a look runs through the light is a sum, not a march. */
export class Beam {
  constructor(view) {
    this.u = { ...U(), ...dayU(), uEye: G.uEye, tSeen: G.tSeen, uScreen: G.uScreen, uInv: { value: new THREE.Matrix4() }, uThick: { value: 1 }, uPuff: { value: 0 } }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...air, uniforms: this.u, vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: LIGHT + NOISE + `uniform vec3 uEye; uniform vec4 uDay; uniform sampler2D tSeen; uniform vec2 uScreen; uniform mat4 uInv; uniform float uThick, uPuff; uniform vec4 uBulk[7]; in vec2 vUv; out vec4 o_col; ${BODY}
      vec2 cut(vec2 s, float a, float b, float lo, float hi){ if (abs(b) < 1e-5) return a > lo && a < hi ? s : vec2(1., 0.); float p = (lo - a) / b, q = (hi - a) / b; return vec2(max(s.x, min(p, q)), min(s.y, max(p, q))); }
      /* does the sun get to this point in the air, or does something stand in its way (the dog, you)? */
      float free_(vec3 p){ vec3 m = (uShadowM * vec4(p, 1.)).xyz; float s = bodySun(p); if (any(lessThan(m.xy, vec2(.005))) || any(greaterThan(m.xy, vec2(.995))) || m.z > 1.) return s; return s * step(m.z - .0012, textureLod(tShadow, m.xy, 0.).r); }
      void main(){ float d = textureLod(tSeen, vUv, 0.).r; vec4 h = uInv * vec4(vec3(vUv, d) * 2. - 1., 1.); vec3 to = h.xyz / h.w - uEye; float far = min(length(to), 230.); vec3 r = normalize(to); vec3 k = uSun / uSun.z; float A = uEye.x + (uGate.w - uEye.z) * k.x, B = r.x - r.z * k.x, C = uEye.y + (uGate.w - uEye.z) * k.y, D = r.y - r.z * k.y;
        vec2 s = vec2(.8, far); s = cut(s, A, B, uGate.x - .15, uGate.y + .15); s = cut(s, C, D, -1e4, uGate.z); s = cut(s, uEye.z, r.z, uGate.w, 1e4); float L = s.y - s.x; if (!(L > 0.)) discard;
        vec3 a = uEye + r * s.x, b = uEye + r * s.y; float n = 0.; for (int i = 0; i < 4; i++) { vec3 q = mix(a, b, (float(i) + ign(gl_FragCoord.xy)) / 4.); float low = exp(-max(q.y - uDay.z, 0.) * .02); n += (.55 + .9 * smoothstep(-.4, .6, fbm(q * vec3(.10, .13, .06) + vec3(uTime * .05, -uTime * .04, uTime * .09), 3)) + uPuff * 2.5 * smoothstep(-.2, .5, fbm(q * .09 + vec3(0., -uTime * .2, -uTime * .9), 3)) * exp((uDay.y - q.z) * .018)) * low * exp((uDay.y - q.z) * .004) * free_(q); } n *= .25;
        float c = dot(r, uSun), ph = .55 + 1.6 * pow(max(c, 0.), 6.) + 2.5 * pow(max(c, 0.), 40.); vec3 e = uSunCol * L * n * ph * mix(.00070, .00026, uDay.x) * uThick * (1. + 1.4 * uPuff); e = e / (1. + e * .35); o_col = vec4(e, clamp(dot(e, vec3(.10)), 0., .4)); }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mats = null; view.pre.push((v) => { if (!this.part.off) this.u.uInv.value.multiplyMatrices(v.cam.projectionMatrix, v.cam.matrixWorldInverse).invert(); });
  }
}
/** Specks that drift through the room round the camera. Out of focus they are discs. */
export class Dust {
  constructor(n = 420) {
    const g = new THREE.InstancedBufferGeometry(), R = rng(5), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.u = { ...U(), ...dayU(), uPV: G.uPV, uEye: G.uEye, tSeen: G.tSeen, uScreen: G.uScreen, uFocus: { value: 12 }, uBlow: { value: 0 } }; const V = LIGHT.replaceAll('gl_FragCoord', 'vec4(0.)');
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...air, uniforms: this.u, vertexShader: V + NOISE + `in vec4 seed; uniform mat4 uPV; uniform vec3 uEye; uniform vec4 uDay; uniform vec2 uScreen; uniform float uFocus, uBlow; out vec2 vQ; out vec3 vC; out float vZ, vSoft; void main(){
      vec3 box = vec3(46., 26., 64.), drift = vec3(sin(uTime * .21 + seed.w * 40.) * 1.6 + uTime * .22, sin(uTime * .33 + seed.x * 50.) * .8 - uTime * .16 * (.4 + seed.w), uTime * (.35 + .4 * seed.w) + uBlow * (20. + 40. * seed.w)); vec3 mid = vec3(uEye.x, uDay.z + 13., uEye.z - 26.), p = seed.xyz * box + drift; p = mid + mod(p - mid, box) - box * .5; vec4 c = uPV * vec4(p, 1.); float z = c.w, sun = p.y > uDay.z + .1 && p.z > uGate.w ? gate(p) : 0.; if (sun <= 0.) sun = p.z > uGate.w ? shadowed(p, vec3(0., 1., 0.)) * 0. + .012 : 0.; else sun *= shadowed(p, vec3(0., 1., 0.));
      float blur = abs(z - uFocus) / max(z, .1) * 11. * uScreen.y / 540., px = max(.55, (.010 + .014 * seed.w * seed.w) / z * uScreen.y * 1.05); float r = px + min(blur, 13.); vSoft = 1.2 / r; vC = uSunCol * sun * (.35 + seed.w) * min(1., 2.4 * px * px / (r * r) + .012) * smoothstep(2., 6., z); vQ = position.xy; vZ = z; gl_Position = z < 1. || sun <= 0. ? vec4(9., 9., 9., 1.) : c + vec4(position.xy * r / uScreen * 2. * z, 0., 0.); }`,
      fragmentShader: 'precision highp float; precision highp sampler2D; uniform sampler2D tSeen; uniform vec2 uScreen; in vec2 vQ; in vec3 vC; in float vZ, vSoft; out vec4 o_col; float eye(float d){ return 1440. / (900.8 - (d * 2. - 1.) * 899.2); } void main(){ float r = length(vQ); if (r > 1. || eye(textureLod(tSeen, gl_FragCoord.xy / uScreen, 0.).r) < vZ) discard; float k = smoothstep(1., 1. - max(vSoft, .12), r) * (.75 + .35 * r * r); o_col = vec4(vC * k, 0.); }' });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mats = null;
  }
}

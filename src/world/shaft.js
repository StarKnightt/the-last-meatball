// A shaft of sun that stands on the bright spot: the only sign the game gives. You see it from everywhere, also when the spot itself is hidden behind you or a heap of pasta.
import * as THREE from 'three';
import { G } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';
export class Shaft {
  constructor() {
    const N = 40, M = 10, P = [], I = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { P.push(i / N * Math.PI * 2, j / M, 0); if (i < N && j < M) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.u = { ...U(), uPV: G.uPV, uEye: G.uEye, tSeen: G.tSeen, uScreen: G.uScreen, uY: { value: 0 }, uK: { value: 0 }, uHigh: { value: 30 } };
    // a circle of light on the ground, drawn out towards the sun. What a look sees is how long it runs through it: a lot in the middle, nothing at the edge
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: 'precision highp float; uniform mat4 uPV; uniform vec3 uSun; uniform vec4 uLure; uniform float uY, uHigh; out vec3 vW, vN; out float vH; void main(){ float a = position.x, h = position.y; vec3 s = uSun / max(uSun.y, .2); float r = uLure.z * .70 * (1. - .12 * h); vec3 e = vec3(cos(a), 0., sin(a)); vW = vec3(uLure.x, uY, uLure.y) + e * r + s * h * uHigh; vN = normalize(cross(s, vec3(-sin(a), 0., cos(a)))); if (dot(vN, e) < 0.) vN = -vN; vH = h; gl_Position = uPV * vec4(vW, 1.); }',
      fragmentShader: LIGHT + NOISE + `uniform vec3 uEye; uniform sampler2D tSeen; uniform vec2 uScreen; uniform float uK; in vec3 vW, vN; in float vH; out vec4 o_col; float eye(float d){ return 1440. / (900.8 - (d * 2. - 1.) * 899.2); }
      void main(){ vec3 to = vW - uEye, v = normalize(to), n = normalize(vN); vec3 across = v - uSun * dot(v, uSun); across /= max(length(across), 1e-3); float k = clamp(abs(dot(n, across)), 0., 1.); k = k * k * (3. - 2. * k); float z = 1. / gl_FragCoord.w, d = eye(textureLod(tSeen, gl_FragCoord.xy / uScreen, 0.).r), front = smoothstep(-.2, 2.4, d - z) * smoothstep(3.5, 11., z); /* never right in front of the lens */
        vec3 q = vW + v * uLure.z * .5 * k; float s = .72 + .5 * vnoise(vec3(q.xz * .55 - uSun.xz / uSun.y * q.y * .55, uTime * .07)) + .25 * vnoise(vec3(q.xz * 1.7 - uSun.xz / uSun.y * q.y * 1.7, uTime * .13 + 4.)), mote = pow(max(vnoise(q * 5.5 + vec3(uTime * .25, -uTime * .18, uTime * .11)), 0.), 7.) * 26.;
        float fade = smoothstep(0., .05, vH) * pow(max(1. - vH, 0.), .9), a = k * front * fade * uK * clamp(s, 0., 1.6); vec3 c = min(uSunCol * vec3(.60, .50, .27) * (.80 + .55 * mote) * a, vec3(4.)); o_col = vec4(c, clamp(a * .62, 0., .75)); }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mats = null;
  }
}

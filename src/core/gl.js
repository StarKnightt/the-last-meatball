// Small helpers round three.js: fullscreen passes, render targets, one shared set of uniforms. (From glass-house.)
import * as THREE from 'three';

export const HALF = THREE.HalfFloatType, FLOAT = THREE.FloatType;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** Uniforms shared by every material: G.uTime = { value } and so on. */
export const G = {};
export const shared = (name, value) => (G[name] ??= { value });

export function target(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: HALF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o,
  });
}

/** Numbers back from the card, without standing still until it has them: done(px) is called when they are there. waits: all that is still under way. */
export const waits = [];
export function readBack(r, rt, w, h, done) { const px = new Float32Array(w * h * 4), end = () => { done(px); rt.dispose(); }; if (r.readRenderTargetPixelsAsync) waits.push(r.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px).then(end)); else { r.readRenderTargetPixels(rt, 0, 0, w, h, px); end(); } }
/** While the page loads every picture is sent to the card alone, so that whoever draws the screen gets a turn in between. */
export const load = { on: true };
/** While the loading film runs: waits until the card has done what it got. Eighteen heavy pictures in one queue, and the film stands still behind them; one at a time, and it slips in between. */
const ONE = new Uint8Array(4); export const settle = (renderer) => { const gl = load.on && renderer.getContext?.(); if (!gl?.readPixels) return; renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ONE); };

export function pass(fragmentShader, uniforms = {}, o = {}) {
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 o_col;\n' + fragmentShader,
    uniforms, depthTest: false, depthWrite: false, ...o,
  });
  const mesh = new THREE.Mesh(tri, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    mat, u: mat.uniforms, scene, cam,
    run(renderer, rt, face = 0, level = 0) {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(rt ?? null, face, level);
      renderer.render(scene, cam);
      renderer.autoClear = auto; if (load.on) renderer.getContext?.()?.flush?.();
    },
  };
}

/** The mirror image (tRefl) and the plate from above (tTop) may be smaller than they are at best (graphics settings). Every surface asks for them at a level of
 *  blur, so the lookups go through seeRefl and seeTop (in LIGHT): a picture of half the size starts one level later, and everybody sees the same blur. */
const softer = (fs) => (fs.includes('seeRefl(sampler2D') ? fs.replace(/textureLod\(\s*tRefl,/g, 'seeRefl(tRefl,').replace(/textureLod\(\s*tTop,/g, 'seeTop(tTop,') : fs);
/** One material for the picture and one for the shadow, from the same vertex code. */
export function duo({ vertex, fragment, uniforms, ...o }) {
  fragment = softer(fragment); const make = (def, fs) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: def, vertexShader: vertex, fragmentShader: fs, uniforms, ...o });
  return { main: make({}, fragment), vel: /#ifdef VEL/.test(vertex) ? make({ VEL: 1 }, 'precision highp float; precision highp sampler2D; uniform sampler2D tSeen; uniform vec2 uHalf; in vec4 vNow, vWas; out vec4 o_col; void main(){ if (gl_FragCoord.z > textureLod(tSeen, gl_FragCoord.xy / uHalf, 0.).r + .0004) discard; o_col = vec4((vNow.xy / vNow.w - vWas.xy / vWas.w) * .5, 0., 1.); }') : null, depth: make({ DEPTH: 1 }, 'precision highp float; out vec4 o_col; void main(){ o_col = vec4(1.); }') };
}

const jobs = [];
/** For things nobody needs in the first picture: runs fn when the shaders of these passes are built, one job per picture, in order. */
export function soon(r, passes, fn) { if (r.held) { for (const p of passes) r.late.push(p); return; } if (!r.compile) { fn(); return; } for (const p of passes) r.compile(p.scene, p.cam); jobs.push({ r, passes, fn }); }
/** Does the next one if it can. now: without waiting for anybody. Returns how many are left. */
export function work(now = false) { const j = jobs[0]; if (j && (now || j.passes.every((p) => j.r.properties.get(p.mat).currentProgram?.isReady() ?? true))) { jobs.shift(); j.fn(); } return jobs.length; }
/** A renderer that draws nothing but starts to build every shader it is asked for. Things are made once with it, all shaders are built at the same time on
 *  as many cores as the browser takes, and when they are made for real a moment later, their shaders are there. */
export function dryRenderer(r) {
  // Only a few at a time: a graphics driver that builds 170 shaders on every core at once leaves nothing for whoever draws the screen, and the ring would stand still.
  const held = new Set(), queue = [], cores = globalThis.navigator?.hardwareConcurrency ?? 8, one = new THREE.Scene(), self = { most: Math.max(2, Math.min(8, cores >> 1)) }, busy = new Set();
  const start = ([o, camera]) => { one.children.length = 0; one.children.push(o); r.compile(one, camera); one.children.length = 0; const p = r.properties.get(o.material).currentProgram; if (p && !held.has(p)) { p.usedTimes++; held.add(p); busy.add(p); } }, pump = () => { for (const p of busy) if (p.isReady()) busy.delete(p); while (queue.length && busy.size < self.most) start(queue.shift()); };
  const build = (scene, camera) => { scene.traverse((o) => { if (o.material) queue.push([new THREE.Mesh(o.geometry, o.material), camera]); }); };
  return Object.assign(self, { autoClear: false, info: { reset() {} }, capabilities: r.capabilities, properties: r.properties, build, held, late: [], setRenderTarget() {}, setClearColor() {}, clear() {}, render: build, readRenderTargetPixels() {}, compile: build, getContext: () => r.getContext(),
    /** How many are not there yet. */
    waiting() { let n = 0; for (const p of held) if (!p.isReady()) n++; return n; },
    /** Waits until they are built, says how far it is. */
    async ready(tell = () => {}) { const t0 = performance.now(), slow = globalThis.__slow; for (;;) { pump(); let n = 0; for (const p of held) if (!busy.has(p)) { n++; if (slow && !p.told) { p.told = true; slow.push([Math.round(performance.now() - t0), p.name || '', (p.cacheKey ?? '').replace(/\s+/g, ' ').slice(-10), r.getContext().getShaderSource(p.fragmentShader).length, r.getContext().getShaderSource(p.fragmentShader).replace(/[\s\S]*?void main\(\)\s*\{/, '').replace(/\s+/g, ' ').slice(0, 150)]); } } tell(n, held.size + queue.length); if (!queue.length && !busy.size) return; await new Promise((k) => setTimeout(k, 12)); } } });
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  return f;
}
/** The game's own dice, so that a recording can be played again exactly. */
export const dice = { f: rng(7), seed(s) { this.f = rng(s); }, r() { return this.f(); }, range(a, b) { return a + (b - a) * this.f(); } };
// Somebody like you: the same meat, the same shader, its own place and its own sauce, no wounds and no armour.
import * as THREE from 'three';
import { target } from '../core/gl.js';

export class Twin {
  constructor(r, ball) {
    const coat = target(512, 256, { wrapS: THREE.RepeatWrapping }); ball.cFirst.run(r, coat); r.setRenderTarget(null); const own = {}; for (const [k, v] of Object.entries(ball.u)) own[k] = k === 'uBallM' || k === 'uBallMp' ? { value: new THREE.Matrix4() } : k === 'tCoat' ? { value: coat.texture } : typeof v?.value === 'number' && !/^(uView|uFloor|uTime|uSeed|uSunSize|uFill)$/.test(k) ? { value: 0 } : v; own.uUp = { value: new THREE.Vector3(0, 1, 0) }; this.u = own;
    const twin = (m) => { if (!m) return null; const t = new THREE.ShaderMaterial({ glslVersion: m.glslVersion, defines: { ...m.defines }, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: own, side: m.side }); return t; }; this.mats = { main: twin(ball.mats.main), vel: twin(ball.mats.vel), depth: twin(ball.mats.depth) }; this.mesh = new THREE.Mesh(ball.mesh.geometry, this.mats.main); this.mesh.frustumCulled = false; this.M = own.uBallM.value; this.ball = ball;
  }
  place(p, q) { this.M.compose(p, q, ONE); this.u.uUp.value.set(0, 1, 0).applyQuaternion(Q.copy(q).invert()); }
  remember() { this.u.uBallMp.value.copy(this.M); }
}
const ONE = new THREE.Vector3(.95, .95, .95), Q = new THREE.Quaternion();

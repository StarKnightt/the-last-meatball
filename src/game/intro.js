// Before the dinner: the plate from straight above, clean. You roll once round its rim and leave a line of sauce; when the ring is closed, dinner is
// ready. The rolling is a film that tools/loading-cook.mjs makes with this very file (nothing else moves smoothly while a page builds 170 shaders).
// Its last picture and the first one drawn live are the same, and from there the camera drops down behind you while the food lands on the plate.
import * as THREE from 'three';
import { G, clamp, mix, smooth, rng } from '../core/gl.js';
import { plateY } from '../world/plate.js';
import { R } from '../world/ball.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), RIM = 15.1, STEPS = 1440, DOWN = V(0, -1, 0);
export const HEIGHT = 51.9, SIDE = 88, DROP = 1.9;                                 // cm above the plate; how much of the table the film shows; seconds of the drop
const home = [.4, 5.6], on = (x, z) => V(x, plateY(Math.hypot(x, z)) + R, z);
/** Where you are when the ring is closed so far (0 to 1). It starts and ends at the side of the plate that is nearest to us. */
const ring = (k) => { const a = k * Math.PI * 2, w = RIM + .16 * Math.sin(a * 5 + 1) * Math.sin(a * .5) ** 2; return on(-Math.sin(a) * w, Math.cos(a) * w); };
/** From the rim down to the place where the game begins. k: 0 to 1 */
const slide = (k) => on(mix(0, home[0], smooth(0, 1, k)), mix(RIM, home[1], k));
const turn = (q, a, b) => { const d = V().subVectors(b, a); d.y = 0; const l = d.length(); if (l < 1e-7) return q.clone(); return q.clone().premultiply(Q().setFromAxisAngle(V(d.z / l, 0, -d.x / l), l / R)); };

export class Intro {
  constructor(game) {
    this.game = game; // how you are turned is worked out backwards, so that you come to rest exactly as the first picture of the game shows you
    const N = 160; this.down = []; let q = Q(); this.down[N] = q.clone(); for (let i = N; i > 0; i--) this.down[i - 1] = q = turn(q, slide(i / N), slide((i - 1) / N)); this.round = []; this.round[STEPS] = q.clone(); for (let i = STEPS; i > 0; i--) this.round[i - 1] = q = turn(q, ring(i / STEPS), ring((i - 1) / STEPS)); this.t = -1; this.k = 0;
  }
  at(list, k) { const f = clamp(k) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)); return list[i].clone().slerp(list[i + 1], f - i); }
  /** The clean plate, seen from above, nobody else there. */
  begin() {
    const g = this.game, v = g.view, p = v.parts; g.dinner(); g.mode = 'intro'; this.t = -1; this.k = 0; this.laid = 0; this.R = rng(41); g.plate.clean(); g.plate.u.uServed.value = 0; g.pasta.u.uFall.value = 90; for (const n of ['pasta', 'leaf', 'fork', 'goo', 'drops']) if (p[n]) p[n].off = true; for (const s of [G.uWarnD.value].flat()) s.z = 0; G.uLure.value.w = 0; g.places[0].place0?.(); this.pose(0); v.cut = true;
  }
  put(p, q, sq = 0) { const b = this.game.ball; b.v.copy(p).sub(b.p).multiplyScalar(60); b.p.copy(p); b.q.copy(q); b.sq = sq; b.sync(0); }
  /** k: how much of the ring is closed. Lays the sauce up to there. */
  pose(k) {
    const g = this.game; this.k = k; this.put(ring(k), this.at(this.round, k)); const to = Math.floor(k * 700); for (; this.laid < to; this.laid++) { const s = this.laid / 700, a = ring(s), b = ring(s + .001), r = this.R; if (s < .002) continue; const n = Math.sin(s * 61) * .5 + Math.sin(s * 23 + 2) * .5; g.plate.land(a.x + (r() - .5) * .34, a.z + (r() - .5) * .34, .50 + .13 * n + .10 * r(), .13 + .05 * n + .05 * r(), b.x - a.x, b.z - a.z, .35 + .4 * r(), r()); if (r() < .05) { const d = 1.0 + .7 * r(), i = r() < .5 ? 1 : -1; g.plate.land(a.x * (1 + i * d / RIM), a.z * (1 + i * d / RIM), .07 + .10 * r(), .07, 1, 0, 0, r()); } }
  }
  /** The ring is closed at once, for the live picture behind the last one of the film. */
  closed() { this.begin(); for (let i = 1; i <= 50; i++) { this.pose(i / 50); this.world(1 / 60); } this.pose(1); this.spot = null; this.gone = []; this.mt = 0; this.tapT = 9; this.above(); }
  /** What is chosen in the menu: a drop of sauce falls beside it, and the one before is wiped away. */
  mark(x, z, quiet) { if (this.t >= 0) return; const g = this.game; if (this.spot) { if (Math.hypot(this.spot[0] - x, this.spot[1] - z) < .2) return; this.gone.push([...this.spot, 0]); } this.spot = [x, z]; for (const [a, b, s, t] of [[0, 0, .84, .6], [.05, .03, .78, .6], [.02, .05, .70, .6], [.08, .02, .60, .6], [.04, .04, .50, .6], [-1.02, .52, .22, .5], [-1.02, .52, .18, .5]]) g.plate.land(x + a, z + b, s, t, 1, 0, .10, .3 + b); if (!quiet) g.sound.play('pat', { g: .55, r: 1.15, vary: .12 }); }
  /** Something was chosen: the fork that hangs up there taps on the china. */
  knock() { this.tapT = 0; this.game.sound.play('tink', { g: .7, vary: .05 }); }
  /** What moves while the menu is open. */
  wait(dt) {
    const g = this.game, h = g.fork, t = this.mt += dt; this.tapT += dt; for (const s of this.gone) { s[2] += dt; g.plate.wipe(s[0] - .1, s[1] + .1, 1.75, Math.min(1, dt * 14)); } this.gone = this.gone.filter((s) => s[2] < .5);
    const tap = Math.sin(Math.min(1, this.tapT / .26) * Math.PI), come = 1 - smooth(0, 1.6, t); g.view.parts.fork.off = false; h.p.set(16.2 + .35 * Math.sin(t * .37) + 26 * come, 27 + .5 * Math.sin(t * .53) - 4.2 * tap, -8.2 + .3 * Math.sin(t * .29) - 10 * come); h.lean = 1.22 + .02 * Math.sin(t * .41) + .05 * tap; h.yaw = .92; h.roll = .03 * Math.sin(t * .6); h.wob = 0; h.sync();
  }
  /** One picture of the film. */
  film(k, dt = 1 / 60) { const g = this.game; g.view.remember(dt); this.last(); this.pose(k); this.world(dt); this.above(); }
  last() { const g = this.game, b = g.ball.u, f = g.fork.u; b.uBallMp.value.copy(b.uBallM.value); f.uForkMp.value.copy(f.uForkM.value); f.uFlexp.value = f.uFlex.value; }
  world(dt) { const g = this.game, v = g.view; g.t += dt; G.uTime.value = g.t; G.uPlateM.value.identity(); const b = g.ball, wet = b.wet; b.wet = 0; g.plate.flow(dt, b); b.wet = wet; g.steam.step(dt, b); v.mid.set(0, 0, 0); v.glaze = .10; v.dark = v.fade = 0; g.light(0, true); G.uLure.value.w = 0; if (v.grade) v.grade.u.uExp.value *= mix(.87, 1, this.t < 0 ? 0 : smooth(.2, DROP - .1, this.t)); }
  /** Straight down. On every screen the same middle of the table: the film is square and gets cropped, and so is this. */
  above() { const v = this.game.view, c = v.cam, side = SIDE * Math.min(1, 1 / c.aspect); c.position.set(0, HEIGHT, 0); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); c.fov = 2 * Math.atan(side / 2 / HEIGHT) * 180 / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld(); v.focus = HEIGHT + 1.05; /* on the wood: from up here that keeps the plate sharp too */ v.aperture = .32; }
  /** Every picture while we wait above the closed ring, and then on the way down. */
  frame(dt) {
    const g = this.game, v = g.view; v.remember(dt); this.last(); if (this.t < 0) { this.put(ring(1), this.round[STEPS], .010 * Math.sin((this.mt ?? 0) * 1.7)); this.wait(dt); this.world(dt); this.above(); v.aperture = mix(.32, .95, smooth(0, 1.6, this.mt)); return; } const was = this.t; this.t += dt; const t = this.t, T = DROP; if (t >= T) { this.end(); return; }
    // you roll down from the rim
    const s = clamp((t - .06) / (T - .10)), k = s < .5 ? 1.35 * s * s + .30 * s : 1 - (1 - s) ** 2 * 1.4 * (1 - .28 * (1 - s) / .5 * 0) + 0; const e = mix(.30 * s + .70 * s * s, 1 - (1 - s) ** 2.2, smooth(.25, .75, s)); void k; this.put(slide(e), this.at(this.down, e)); this.world(dt);
    // the food comes from above, past the lens, and lands
    const p = v.parts, F = .92, f = clamp((t - .10) / (F - .10)), fall = 78 * (1 - f * f * (.35 + .65 * f)); g.pasta.u.uFall.value = Math.max(0, fall); if (t > .10) p.pasta.off = false; g.plate.u.uServed.value = smooth(.72, .98, t); g.plate.pour(smooth(.70, 1.20, t), smooth(.45, .95, t));
    if (was < F && t >= F) { g.sound.play('slap', { g: .9, r: .8 }); g.sound.play('splat', { g: .7 }); g.sound.play('rock', { g: .6, r: .85 }); g.pasta.S.jolt(0, -2, 15, 5); g.jolt(V(0, 0, -3), 9); const r = g.places[0].rock; r.v = 12; r.w = .3; r.x = .3; r.z = 1; } if (t >= F) { g.places[0].step(dt); } g.places[0].sync(dt); g.fork.sees = null;
    const lf = clamp((t - .34) / .88), ly = 60 * (1 - lf * lf); p.leaf.off = t < .34; g.leaf.u.uLeaf.value.elements[13] += ly;
    if (t < .5) { const h = g.fork; h.p.y += 150 * t * dt * 4; h.p.x += 40 * dt; h.sync(); p.fork.off = t > .42; } else { p.fork.off = t < .8; const h = g.fork, y = 44 * (1 - smooth(.8, T, t)) ** 1.5; h.reset(on(...home)); h.p.y += y; h.sync(); }
    // and so do we
    const c = v.cam, side = SIDE * Math.min(1, 1 / c.aspect), a = this.open ??= this.goal(), u = clamp((t - .04) / (T - .04)), w = u * u * u * (u * (6 * u - 15) + 10), B = [V(0, HEIGHT, 0), V(0, 36, 17), V(a.p.x, a.p.y + 5, a.p.z + 6.5), a.p], m = 1 - w; c.position.set(0, 0, 0).addScaledVector(B[0], m * m * m).addScaledVector(B[1], 3 * m * m * w).addScaledVector(B[2], 3 * m * w * w).addScaledVector(B[3], w * w * w); const q0 = Q().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(0, 1, 0), V(), V(0, 0, -1))); c.quaternion.copy(q0).slerp(a.q, smooth(.02, .96, u) * .5 + w * .5); c.fov = mix(2 * Math.atan(side / 2 / HEIGHT) * 180 / Math.PI, a.fov, smooth(.1, .9, u)); { const k = g.kick; g.shake(dt); c.position.y += k.p.y * .6; } c.updateProjectionMatrix(); c.updateMatrixWorld(); const d = V().copy(g.ball.p).sub(c.position); v.focus = mix(HEIGHT + 1.05, d.dot(V(0, 0, -1).applyQuaternion(c.quaternion)) - .55 * w - .8 * (1 - w), smooth(0, .35, u)); v.aperture = mix(.32, 1, w); }
  /** The first picture of the game: where its camera stands. */
  goal() { const g = this.game, c = g.view.cam, keep = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov }, eye = g.eye, aim = g.aim, m = g.mode, t = g.t, b = g.ball.p.clone(); g.mode = 'play'; g.t = 0; g.ball.p.copy(on(...home)); const turned = g.turn, high = g.high, look = g.look; g.kick.p.set(0, 0, 0); g.camera(0, true); const o = { p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov }; g.mode = m; g.t = t; g.ball.p.copy(b); g.eye = eye; g.aim = aim; g.turn = turned; g.high = high; g.look = look; c.position.copy(keep.p); c.quaternion.copy(keep.q); c.fov = keep.f; return o; }
  drop() { if (this.t < 0) { this.t = 0; this.open = null; this.game.sound.play('whoosh', { g: .5, r: .55 }); } }
  /** The game begins, with the very same picture. */
  end() { const g = this.game; this.clear(); g.dinner(); g.view.cut = false; this.t = -1; this.done?.(); }
  clear() { const g = this.game; g.plate.u.uServed.value = 1; g.pasta.u.uFall.value = 0; for (const n of ['pasta', 'leaf', 'fork', 'goo', 'drops']) g.view.parts[n].off = false; }
}
void DOWN;

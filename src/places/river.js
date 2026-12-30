// The second crossing. A glass has tipped over: a river across the table, and the knife that cut the last plate lies over it like a mirror.
// Then a napkin like a tunnel, with a fork looking for whatever moves under it.
import * as THREE from 'three';
import { Place } from './place.js';
import { Napkin } from '../world/things-cloth.js';
import { REST, SHIFT } from '../world/things-napkin.js';
import { Glass } from '../world/things-glass.js';
import { olive } from '../world/things-food.js';
import { mirrorKnife, runner } from '../world/things-late.js';
import { Waves } from '../world/things-water.js';
import { Stains } from '../world/stains.js';
import { TABLE } from '../game/ground.js';
import { G, clamp, mix, smooth } from '../core/gl.js';

const HOVER = 3.6; const Z0 = -128, R0 = -147, R1 = -161, N0 = -168, N1 = -197, KX = 5.5;                // river from R0 to R1, napkin from N0 to N1, the knife at x = KX
const UP = -192.2, EDGE = -200;                                                        // the folded cloth: a gentle slope from the wood up to the edge of the pizza board
const bank = (x, s) => .9 * Math.sin(x * .31 + s) + .5 * Math.sin(x * .83 + s * 2);
export class River extends Place {
  constructor(game) {
    super(game, 'river', 'late'); this.mid.set(0, 0, -165); this.camera = { back: 11.6, up: 4.2, ahead: 3 }; this.stains = new Stains(game.view.r, -22, -204, 22, -126, 12);
    // the river is drawn by the table top itself (world/things-water.js), here are only its waves
    this.waves = new Waves(game.view.r);
    this.blade = this.add('bridge', mirrorKnife(), 'shadow top main' /* not in the mirror image: from below it would hide all it mirrors */); this.blade.M.compose(new THREE.Vector3(KX + 1.4, TABLE + .36, (R0 + R1) / 2 - 2.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2, 'YXZ')), new THREE.Vector3(1.45, 1.5, 1.0));
    this.glass = this.add('glass', new Glass('glass'), 'main refl'); this.glass.pose(-15, TABLE + 3.42, -157, 0, .35, -Math.PI / 2 - .05); this.glass.fill(TABLE + .95);
    this.tent = this.add('tent', new Napkin(REST, SHIFT, TABLE + .06), 'shadow main refl vel');
    this.fold = this.add('fold', runner(23, UP, EDGE, TABLE, 0), 'shadow top refl main');
    this.olive = this.add('olive', olive(), 'shadow top refl main vel');
    this.solids = [{ kind: 'box', x: -11, z: (N0 + N1) / 2, a: 0, hx: 3.6, hz: 15, y1: 8, off: true, bounce: .1 }, { kind: 'box', x: 11, z: (N0 + N1) / 2, a: 0, hx: 3.6, hz: 15, y1: 8, off: true, bounce: .1 }, { kind: 'box', x: -15, z: -157, a: -.35, hx: 7, hz: 3.4, y1: 6, off: true }]; for (const s of this.solids) game.solids.push(s); this.reset();
  }
  reset(done = false) { super.reset(); this.stains.reset(); this.o = { x: 1.6, z: -173, y: TABLE + .95, a: 0, v: 0, state: 'lie', t: 0 }; this.away = done ? 1 : 0; this.stir = 0; this.wait = 0; this.nap = 0; this.in_ = undefined; this.see(this.olive, true); this.see(this.tent, !done); this.tent.reset(); this.waves.reset(); this.lift = 0; }
  enter() { for (const s of this.solids) s.off = false; } leave() { for (const s of this.solids) s.off = true; this.game.who.greedy.hover = HOVER; }
  /** The fork hangs over the cloth, not in it; going in it takes the cloth down with it, coming out it lifts it until the threads let go. The holes stay. */
  sew(dt, G) { const T = this.tent, over = T.seen && !T.live && G.target.z < N0 + 1 && G.target.z > N1 - 1; G.hover = over ? 8.6 : HOVER; if (this.in_ === undefined && over && G.state === 'stay') { this.in_ = T.prick(G.body) ? 0 : undefined; this.out_ = -1; } if (this.in_ === undefined) return; this.in_ += dt; if (G.state !== 'stay' && this.out_ < 0) this.out_ = 0; if (T.live || !T.seen) { this.in_ = undefined; return; } if (this.out_ < 0) { T.tug(-2.3 * (1 - Math.exp(-this.in_ * 40)) * (1 + .22 * Math.sin(this.in_ * 60) * Math.exp(-this.in_ * 9)), .40); return; } const t = this.out_ += dt, up = t < .20 ? mix(-2.3, 2.1, smooth(0, .20, t)) : 2.1 * Math.cos((t - .20) * 34) * Math.exp(-(t - .20) * 7.5); if (t > .85) { T.tug(0, .17); this.in_ = undefined; } else T.tug(up || 1e-3, mix(.40, .17, smooth(.18, .30, t))); }
  on2(x, z) { return Math.abs(x - KX) < 2.3 && z < R0 + 2.4 && z > R1 - 2.6; }
  ground(x, z, y, o) { if (this.on2(x, z)) { const e = Math.min(1, Math.min(R0 + 2.4 - z, z - (R1 - 2.6)) / 1.6), h = TABLE + .52 * smooth(0, 1, e); if (y > h - .6) { o.y = h; o.kind = 'steel'; return true; } } const a = R0 + bank(x, 1), b = R1 + bank(x, 4); if (z < a && z > b && x > -30 && x < 74) { const d = smooth(0, 3.2, Math.min(a - z, z - b, x + 30)); /* a shore you can climb: steeper than 9 degrees held the ball fast */ o.wet = .40 * d; o.y = TABLE - .25 * d; o.fx = 5 * d; o.kind = 'water'; return true; } if (z < UP && z > EDGE - 1 && Math.abs(x) < 11.4) { o.y = mix(TABLE, 0, clamp((UP - z) / (UP - EDGE))); o.kind = 'cloth'; return true; } return false; }
  gotOn() { return -this.game.ball.p.z / 3; }
  step(dt) {
    super.step(dt); const g = this.game, b = g.ball, o = this.o; if (g.place !== this || g.mode !== 'play') return; if (g.under.kind === 'water' && !b.held) { b.wet = Math.max(0, b.wet - dt * 1.2); if (g.under.wet > .2) g.wash('water'); }
    // the olive rolls ahead of you; the fork above the cloth hunts what moves
    this.sew(dt, g.who.greedy); const G = g.who.greedy, G2 = g.who.patient; void G2; if (o.state === 'lie' && b.p.z < -151) { o.state = 'roll'; o.t = 0; } if (o.state === 'roll') { o.t += dt; o.v = Math.max(9, -b.v.z + (o.z - b.p.z + 21) * 2.5) * smooth(0, .3, o.t); /* it stays well ahead of you */ o.z -= o.v * dt; o.x += Math.sin(o.t * 2) * 1.2 * dt; o.a += o.v * dt / .95; if (o.t > .25 && G.state === 'away') { G.reset(); G.fixed = o; G.go('come'); G.t = .75; } if (G.fixed === o && (G.state === 'strike' && G.t > G.cfg.strike * .8 || G.state === 'stay')) { o.state = 'held'; o.off = V0.set(o.x, o.y, o.z).applyMatrix4(G.body.M.clone().invert()).clone(); G.fixed = null; G.row = 2; this.nap = 6; } if (o.z < N1 - 3) o.state = 'gone'; }
    if (o.state === 'held') { V0.copy(o.off).applyMatrix4(G.body.M); o.x = V0.x; o.y = V0.y; o.z = V0.z; if (G.state === 'away') { o.state = 'gone'; this.see(this.olive, false); } }
    const sp = Math.hypot(b.v.x, b.v.z), under = b.p.z < N0 && b.p.z > N1 + 1; if (this.nap > 0 && under) { if (sp > 5) { this.stir += dt; this.wait = 0; } else { this.wait += dt; this.stir = Math.max(0, this.stir - dt); } if (this.wait > 2.4) this.nap = 0; if (this.stir > .55 && G.state === 'away') { this.stir = 0; this.nap -= 2; G.attack(); } }
    if (b.p.z < N1 - 1.5 && Math.abs(b.p.x) < 14 && !this.lift) { this.lift = 1e-3; this.tent.pull(); g.sound.play('cloth', { g: .9 }); } if (this.lift) { this.lift += dt; const k = this.lift; if (this.tent.seen) this.tent.step(dt, g.view.cam.position, b.p); if (k > 1.5) this.see(this.tent, false); for (const s of this.solids.slice(0, 2)) s.off = true; }
    if (b.p.z < -203.6 && b.p.y > 1.2 && Math.abs(b.p.x) < 26) g.arrive(4); if (this.t > 15 && !under) g.press('greedy', 4);
  }
  sync(dt = 0) {
    const g = this.game, top = g.places?.[1]?.top; if (top) { top.u.uWet.value = this.on ? 1 : 0; top.u.uTent.value = this.on && this.tent.seen ? this.tent.u.uIn.value : 0; } if (!this.on) return; if (top.u.tStain2.value !== this.stains.map.texture) { top.u.tStain2.value = this.stains.map.texture; top.u.uStain2.value = this.stains.uv; } const o = this.o, b = g.ball.p; this.olive.remember(); this.olive.pose(o.x, o.y, o.z, -o.a, 0, .2); if (this.tent.live || this.tent.moved || this.tent.fresh !== false) { this.tent.send(); this.tent.moved = false; this.tent.fresh = this.tent.live; }
    if (g.at === 3 && dt > 0) this.waves.step(dt, g.ball); if (top) top.u.tWave.value = this.waves.texture;
    // light that has come through linen is gold, on you too
    const k = g.at === 3 && this.tent.seen ? smooth(N0 + 2, N0 - 5, b.z) * smooth(N1 - 2, N1 + 5, b.z) * this.tent.u.uIn.value : 0; if (k > 0) { G.uTint.value.multiply(V0.set(1 + .28 * k, 1 - .02 * k, 1 - .30 * k)); }
  }
  way() { const b = this.game.ball.p; if (b.z > R0 + 4) return Math.abs(b.x - KX) > .8 ? { x: KX, z: R0 + 4.6 } : { x: KX, z: R0 - 3 }; if (b.z > R1 - 2.6) return { x: KX, z: R1 - 5 }; if (b.z > N0 + 1.5) return { x: 0, z: N0 - 2 }; if (this.nap > 0 && b.z > N1) return { x: b.x, z: b.z, still: true }; return { x: 0, z: -208 }; }
}
const V0 = new THREE.Vector3();

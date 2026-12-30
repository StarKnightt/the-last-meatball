// Out. White sun, then grass, wind, one bird. You roll down a soft slope and nobody follows. Then a look back: the house, the door, the dog in it, and far
// away the table with all forks standing still. And last you, as you are now, with the sun behind you.
// What grows is in world/meadow.js, the house in world/meadow-house.js; here is the ground, the way, and the camera.
import * as THREE from 'three';
import { Place, MOODS } from './place.js';
import { Stains } from '../world/stains.js';
import { Fork } from '../world/fork.js';
import { DiningRoom, Still, Glasses } from '../world/meadow-room.js';
import { Meadow } from '../world/meadow.js';
import { House, Dog } from '../world/meadow-house.js';
import { FY, W1, HINGE, EDGE } from './floor.js';
import { G, clamp, mix, smooth } from '../core/gl.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SPOT = V(16, 0, W1 - 96), DEG = Math.PI / 180, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const hill = (x, z) => { const s = W1 - 6 - z; return FY - .5 - 15 * smooth(0, 98, s) + (1.4 * Math.sin(x * .045 + 1) + .7 * Math.sin(z * .09 + x * .03)) * smooth(4, 34, s) * (1 - .9 * Math.exp(-((x - 16) ** 2 + (s - 90) ** 2) / 260)) + .0006 * Math.max(0, Math.min(170, Math.abs(x) - 30)) ** 2 * (1 - .8 * smooth(200, 420, s)); };
// ---- the camera goes round you: angle (0 behind you, seen from the house; 90 on your right), distance, height over you. One slow way there, the same way
// back. look: 0 at you, 1 at the house
const TURN = 166, LAST = 59, VIEW = (t) => { const go = ease(6.2, 12.2, t), up = ease(8.1, 12.4, t), down = ease(14.8, 18.5, t), look = ease(8.9, 12.3, t) * (1 - ease(14.8, 17.2, t)), late = Math.max(0, t - 18); return { turn: mix(TURN * go, LAST + 1.2 * Math.sin(late * .13), down) * DEG, far: mix(mix(mix(12.4, 10.6, smooth(5, 8, t)), mix(60, 50, smooth(10.5, 16, t)), up), 13.3 - .5 * smooth(0, 14, late), down), high: mix(mix(mix(4.7, 3.7, smooth(5, 8, t)), 13, up), .95 + .1 * Math.sin(late * .17), down), up: up * (1 - down), down, look }; };
const eyeAt = (b, w, out = V()) => out.set(b.x + Math.sin(w.turn) * w.far, b.y + w.high, b.z + Math.cos(w.turn) * w.far);
/** Where the lens will be from the moment you rest. Nothing tall may grow there or in front of it. */
const LENS = (() => { const b = V(SPOT.x, hill(SPOT.x, SPOT.z) + 1.7, SPOT.z), o = []; for (let t = 5.5; t <= 20; t += .12) o.push([eyeAt(b, VIEW(t)), t]); return { b, o }; })();
const tall = (x, z, h) => { const y = hill(x, z) + h; if (z > SPOT.z - 6 && Math.abs(x - SPOT.x * smooth(W1 - 40, SPOT.z, z)) < 8 && h > 3.2) return false; for (const [e, t] of LENS.o) { const dx = LENS.b.x - e.x, dz = LENS.b.z - e.z, L = dx * dx + dz * dz, s = clamp(((x - e.x) * dx + (z - e.z) * dz) / L, 0, 1), d = Math.hypot(x - e.x - dx * s, z - e.z - dz * s), line = mix(e.y, LENS.b.y - 1, s); if (d < mix(5.5, 3, s) && y > line - 1.2) return false; if (t > 11 && t < 15.4 && h > 7 && y > e.y - 12 - Math.hypot(x - e.x, z - e.z) * .16 && Math.hypot(x - e.x, z - e.z) < 60) return false; } return true; };
// beside you, and what stands at the edges of the last picture. f: how far from the lens, r: to the right, seen from there
const last = (f, r) => { const a = LAST * DEG, c = eyeAt(LENS.b, VIEW(18)); return [c.x - Math.sin(a) * f + Math.cos(a) * r, c.z - Math.cos(a) * f - Math.sin(a) * r]; };
const PLANTS = { x: SPOT.x, z: SPOT.z, pots: [[42, W1 - 25, 9.5, 17], [61, W1 - 21, 6.4, 11]] /* x, z, radius, height */, daisies: [[...last(15.4, 3.9), 5.3, .30, 1.42, 1, 2.4], [...last(18.6, 6.6), 6.6, .25, 1.30, 4, .4], [...last(27, -8.5), 6.2, .3, 1.35, 0, 1.1], [...last(33, -4.6), 7.2, .3, 1.4, 3, 4.1], [...last(36, 15), 7.8, .35, 1.4, 2, 5.2], [...last(44, 2), 8.2, .3, 1.4, 5, 2.2]], stalks: [[...last(24, 13), 15, .28, 2.2, 1.0], [...last(27, 15.5), 18, .22, 1.2, 1.1], [...last(30, -15), 17, .30, .4, 1.1], [...last(34, -19), 20, .24, 5.2, 1.1], [...last(39, -13), 18, .2, 3.2, 1.0], [...last(42, 22), 21, .25, 2.8, 1.2]] };

export class Garden extends Place {
  constructor(game) {
    super(game, 'garden', 'garden'); this.mid.copy(SPOT); this.camera = { back: 13, up: 5.4, ahead: 3 }; this.stains = new Stains(game.view.r, -30, W1 - 130, 30, W1 + 1, 8);
    const pots = PLANTS.pots, m = this.meadow = new Meadow({ hill, W1, spot: PLANTS, tall }); for (const [n, g, where] of m.parts) this.add(n, g, where); this.stains.on(m.earth); this.add('sky', m.sky, 'main'); m.sky.u.uWallZ.value = W1 - 9;
    this.add('house', new House({ x0: HINGE - 5, x1: EDGE + 5, top: FY + 177, z: W1 - 9, y: FY, pots, hill }), 'main shadow top'); this.room = this.add('room', new DiningRoom().set, 'main'); this.still = this.add('still', new Still(new Fork().mesh.geometry), 'main'); this.glasses = this.add('glasses', new Glasses(), 'main'); this.dog = new Dog([-4.6, FY, W1 + 9.5], .42, .86); this.add('dog', this.dog.body, 'main'); this.add('fur', this.dog.hair, 'main'); this.mine = [this.room, this.still, this.glasses, this.dog.body, this.dog.hair]; for (const s of this.mine) this.see(s, false);
    this.reset();
  }
  reset() { super.reset(); this.stains.reset(); this.meadow?.reset(); this.done = false; this.fallen = 0; this.ring = 0; this.still?.lie(0); }
  /** The light of the real morning instead of the light of the dining room, and back. */
  sun(on) { if (!G.tEnv) return; const r = this.game.view.r; this.indoor ??= { env: G.tEnv.value, soft: G.tSoft.value, rough: G.tRough.value }; if (on) this.outdoor ??= this.meadow.sky.bake(r); /* only if it was never shown before */ const L = on ? this.outdoor : this.indoor; G.tEnv.value = L.env; G.tSoft.value = L.soft; G.tRough.value = L.rough; G.uDoor.value.set(HINGE, EDGE, FY + 171, on ? W1 - 9 : 0); this.out = on; }
  /** The new light is worked out while the page loads, not at the door. */
  show(on) { super.show(on); if (on && G.tEnv) this.outdoor ??= this.meadow.sky.bake(this.game.view.r); }
  enter() { this.t = 0; this.sun(true); for (const s of this.mine) this.see(s, true); this.clear(false); if (this.game.view.parts.dome) this.game.view.parts.dome.off = true; /* it is only 4 m wide and would cover the room behind the door */ this.floor(false); this.game.finish(); }
  leave() { if (this.out) { this.sun(false); this.floor(true); this.clear(true); } for (const s of this.mine) this.see(s, false); }
  /** The real table is too far away to be seen well from here: a nearer one stands there while you look back (world/meadow-room.js). */
  clear(yes) { const g = this.game, [run, floor] = [g.places[5], g.places[6]]; for (const n of ['legs', 'crumbs', 'bowl']) if (floor?.[n]) floor.see(floor[n], yes); if (yes) return; run?.show(false); if (g.view.parts.table) g.view.parts.table.off = true; for (const f of [...(run?.pull ?? []), floor?.after]) if (f) g.vis(f, false); }
  /** The dog of the kitchen floor has gone to bed: ours lies in the door. */
  floor(yes) { const p = this.game.places?.[6]; if (p?.sleep) p.see(p.sleep, yes && !p.awake); }
  ground(x, z, y, o) { if (z > W1 - 3 || y > -40) return false; if (z > W1 - 10.5) { o.y = FY - .05; o.kind = 'wood'; return true; } o.y = hill(x, z); o.kind = 'grass'; o.quad = .06; o.drag = .25; return true; }
  limit(x, z) { return [clamp(x, -26, 26), clamp(z, SPOT.z - 12, W1 - 3)]; }
  /** Nobody hunts. It carries you a little, then lets you roll in a bend to a place beside a daisy: you come to rest with the sun behind you. */
  step(dt) {
    super.step(dt); const g = this.game, b = g.ball; if (g.place !== this) return; const t = this.t, pull = smooth(4.2, 6.6, t);
    if (g.mode === 'garden' || g.mode === 'end') { const bend = 13 * smooth(3, 22, SPOT.x - b.p.x), dx = SPOT.x - bend * .55 - b.p.x, dz = SPOT.z - bend * .62 - b.p.z, far = Math.hypot(SPOT.x - b.p.x, SPOT.z - b.p.z), l = Math.hypot(dx, dz) || 1, s = mix(11, clamp(far * 2.2, 0, 20), pull); g.want.z = Math.min(0, g.want.z); /* nobody goes back into that house */ g.want.multiplyScalar(1 - pull); b.v.x += (dx / l * s * mix(.15, 1, pull) - b.v.x) * dt * mix(.5, 4, pull); b.v.z += (dz / l * s - b.v.z) * dt * mix(.7, 4, pull);
      if (t > 10.6) this.face(dt); if (t > 3.2 && b.armour) this.shed(); }
    if (t > 12.7 && this.fallen < 1) { this.fallen = Math.min(1, this.fallen + dt / 1.9); const k = this.fallen, a = clamp(k / .86) ** 3.2; this.still.lie(k < .86 ? a : 1 - .05 * Math.abs(Math.sin((k - .86) / .14 * 6.283)) * (1 - (k - .86) / .14)); if (k > .86 && !this.ring) { this.ring = 1; g.sound.play('clink', { g: .10, r: .9, p: .1 }); } }
  }
  /** What is left of the armour crumbles off in the grass: from here on you are seen as you are. */
  shed() { const g = this.game, b = g.ball; b.armour = 0; b.safe = 0; g.sound.play('crack', { g: .22, r: 1.7 }); g.sound.play('pat', { g: .25, r: 1.4 }); }
  /** While nobody looks it turns the side with the most to tell to where the lens will be. */
  face(dt) { const b = this.game.ball, s = b.u.uScar.value, w = V(); for (const c of s) if (c.w > 0) w.add(V(c.x, c.y, c.z).normalize()); w.multiplyScalar(.8).add(V(.07, .45, .89) /* the side with the big patch of cheese: on the other one the shreds make a face */); w.normalize().applyQuaternion(b.q); const a = (LAST - 14) * DEG, to = V(Math.sin(a), .42, Math.cos(a)).normalize(), ang = w.angleTo(to); if (ang < .01) return; const ax = w.cross(to); if (ax.lengthSq() < 1e-8) return; b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(ax.normalize(), Math.min(ang, dt * Math.min(1.6, ang * 2.5) * smooth(10.6, 11.6, this.t)))); }
  sync() {
    if (!this.on) return; const g = this.game, b = g.ball, m = this.meadow; { const shut = g.place !== this && !(g.places[6].swing > 0); for (const s of this.things) s.part.off = shut || !s.seen; } /* behind the closed door there is nothing to draw */ m.uLens.value.copy(g.view.cam.position); if (g.place !== this) { m.uLens.value.set(0, 0, W1 + 60); m.motes.u.uShow.value = 0; return; } for (const s of [this.dog.body, this.dog.hair]) this.see(s, this.t > 4.5); /* you leave through the place where it lies later */ m.press(b.p, b.low < .5); m.motes.u.uSharp.value = g.view.focus; const t = g.mode === 'end' ? 18 + g.endT : g.endT ?? 0; m.motes.u.uShow.value = smooth(1.5, 4, t) * (1 - .8 * VIEW(t).up); MOODS.garden.fill = mix(.50, .74, VIEW(t).down);
    // trunks of trees far away throw long stripes of shade over the lawn; you roll through one, and come to rest in the sun
    const W = G.uWarn.value, D = G.uWarnD.value; [[373.6, 5.4], [331, 6], [409, 8]].forEach(([a, w], i) => { W[i].set(a * .866, -a * .5, w, 2000); D[i].set(.866, .5, .80, 2.2); });
    // and some leaves shade the grass in front of you at the end, where the numbers stand
    const k = smooth(.6, 1, VIEW(t).down), [lx, lz] = last(5, -5.2); W[3].set(lx, lz, 5.2, 7); D[3].set(.866, .5, .72 * k, 2.4);
  }
  shoot(dt, cut) {
    const g = this.game, b = g.ball.p, c = g.view.cam, t = g.mode === 'end' ? 18 + g.endT : g.endT, w = VIEW(t), roll = 1 - smooth(4.6, 8, t), e = eyeAt(b, w); e.x -= b.x * .12 * roll; e.y = Math.max(e.y, hill(e.x, e.z) + 2.3); if (e.z > W1 - 13) e.y = Math.max(e.y, FY + 5);
    const a = V(b.x - .3 * roll, b.y + mix(.9, 1.5, roll), b.z - 6.5 * roll), back = V(-3, FY + 9.5, W1 + 20), f = V(-Math.sin(w.turn), 0, -Math.cos(w.turn)), r = V(-f.z, 0, f.x), end = V().copy(b).addScaledVector(r, -.42).add(V(0, .30, 0)); a.lerp(end, w.down); const da = a.clone().sub(e).normalize().lerp(back.sub(e).normalize(), w.look).normalize(); a.copy(e).addScaledVector(da, 20); const q = 1 - Math.exp(-dt * mix(4, 9, smooth(6, 8, t)));
    if (cut || !g.eye || g.endT < .05 && g.mode === 'garden') { g.eye = e; g.aim = a; } else { g.eye.lerp(e, q); g.aim.lerp(a, q); } c.position.copy(g.eye); c.up.set(0, 1, 0); c.lookAt(g.aim); g.lens(mix(mix(48, 39, w.up), 37, w.down)); g.view.focus = mix(g.view.focus, 215, w.look); g.view.aperture = mix(mix(.95, .07, w.up), 1.4, w.down); this.meadow.uLens.value.copy(c.position); return true;
  }
  way() { return SPOT; }
}
export { SPOT };

// The hands around the table. You never see one of them, only what they hold. Each aims at a different mistake:
// patient: standing still. greedy: rolling straight on. child: turning back. knife: staying in line. wheel: running away. sticks: stepping sideways.
// spoon: sitting by a heap. bread: bathing in sauce. (The cloth and the dog live in places/run.js and places/floor.js.)
import * as THREE from 'three';
import { Diner, inside, outside } from './diner.js';
import { Fork, HOVER, TINES, spine } from '../world/fork.js';
import { knife, spoon, puddle, stick, wheel, crust } from '../world/tools.js';
import { clamp, mix, smooth, dice, rng } from '../core/gl.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
/** How high something caught hangs, t seconds after the bite: a moment stuck, a little up, then all the way over the table. */
export const LIFT = (t) => 4.2 * smooth(.38, 1.2, t) + 288 * smooth(.95, 3.15, t) ** 1.7;
const spring = (p, v, x, y, z, w, dt, z_ = 1) => { v.x += ((x - p.x) * w * w - 2 * z_ * w * v.x) * dt; v.y += ((y - p.y) * w * w - 2 * z_ * w * v.y) * dt; v.z += ((z - p.z) * w * w - 2 * z_ * w * v.z) * dt; p.addScaledVector(v, dt); };
/** Steel after a blow: a fast shiver that dies away. */
const ring = (t, hz, die) => Math.sin(t * hz * 6.283) * Math.exp(-t * die);
/** High over the table the camera looks down (game.js, lifted): a tool then comes from the lower edge of the picture, so that you and the table stay free. The way to that edge as a yaw, and as a direction. */
const wide = (g) => !(g.view.cam.aspect < 1), lowYaw = (g) => (wide(g) ? 1.18 : 2.6), lowDir = (g) => V(Math.sin(lowYaw(g)), 0, -Math.cos(lowYaw(g)));
/** A turn that sends the tool's own x, y, z to these directions. */
const facing = (x, y) => { const X = x.clone().normalize(), Zz = V().crossVectors(X, y).normalize(), Y = V().crossVectors(Zz, X); return Q().setFromRotationMatrix(M().makeBasis(X, Y, Zz)); };
const ONE = V(1, 1, 1), UP = V(0, 1, 0), own = rng(31); /* own: dice for looks only, so that they never change who strikes when */
/** On the pizza melted cheese comes up with whatever has gone in: n strings from the tool (at(i): a point on it now) to the ground below, which snap one after the other. */
const cheese = (g, n, at, wide_ = .8) => { if (!g.splash.string) return; for (let i = 0; i < n; i++) { const p = at(i), x = p.x + own.range(-wide_, wide_), z = p.z + own.range(-wide_, wide_), to = V(x, g.floorY(x, z, 0) + .02, z); g.splash.string({ from: () => at(i), to: () => to, kind: i % 4 === 3 ? 'sauce' : 'cheese', width: own.range(.03, .085), snap: own.range(3.2, 9.5), slack: own.range(.05, .3) }); } };

/** Puts the meatball on two tines, from now on it goes where the fork goes. */
export function skewer(game, fork) {
  const { ball, view } = game, at0 = ball.p.clone().applyMatrix4(fork.M.clone().invert()), pair = [0, 1, 2].sort((a, b) => Math.abs((TINES[a] + TINES[a + 1]) / 2 - at0.x) - Math.abs((TINES[b] + TINES[b + 1]) / 2 - at0.x))[0]; ball.sqv = -9;
  const h = ball.held = { t: 0, fork, tines: [pair, pair + 1], at: at0, to: V((TINES[pair] + TINES[pair + 1]) / 2, spine(1.5)[0] + .70, spine(1.5)[1]), q: fork.turn().invert().multiply(ball.q) }, top = V(.0995, .8955, .4338).applyQuaternion(ball.q), c = view.cam.position.clone().sub(ball.p).setY(2.2).normalize(), full = Q().setFromAxisAngle(c, 1.15).multiply(Q().setFromUnitVectors(top, V(c.x - .42 * c.z, c.y - .10, c.z + .42 * c.x).normalize())), a = 2 * Math.acos(Math.min(1, Math.abs(full.w))); h.q0 = h.q.clone(); h.q1 = fork.turn().invert().multiply(Q().slerp(full, Math.min(1, 2.5 / Math.max(a, .01)))).multiply(ball.q); return h;
}
/** One step of hanging on the tines: holes, juice, the shiver of soft meat. */
export function onTines(ball, dt) {
  const h = ball.held, fork = h.fork, m = fork.M, u = ball.u; h.t += dt; ball.p.copy(h.at).lerp(h.to, smooth(0, .045, h.t)).applyMatrix4(m); ball.sqv += (-ball.sq * 700 - ball.sqv * 13) * dt; ball.sq = clamp(ball.sq + ball.sqv * dt, -.24, .16);
  const x0 = fork.turn(), inv = ball.q.clone().invert(), dir = V(0, spine(3)[0] - spine(.4)[0], spine(3)[1] - spine(.4)[1]).normalize().applyQuaternion(x0).applyQuaternion(inv); u.uJuice.value = smooth(.10, 1.7, h.t); h.scars ??= h.tines.map(() => ball.scar(1, dir, dir, .235, 0, 0)); h.tines.forEach((i, k) => ball.setScar(h.scars[k], ball.exit(fork.tine(i, 1.6).sub(ball.p).applyQuaternion(inv), dir), dir, smooth(0, .05, h.t), V(1, 0, 0).applyQuaternion(x0).applyQuaternion(inv))); h.q.copy(h.q0).slerp(h.q1, smooth(0, .24, h.t)); ball.q.copy(fork.turn()).multiply(h.q);
}

/** The fork of the first look. It moves by itself (world/fork.js); this only lets the law and the bots see it like all the others. */
export class Patient {
  constructor(game, fork) { this.game = game; this.fork = fork; this.kind = 'patient'; this.cfg = { show: 1.02, lock: .80, strike: .082, stay: .74, leave: 1.45 }; this.area = { x: 0, z: 0, a: 0, w: 7, l: 2.6 }; this.out = 0; this.clashed = -1; fork.may = () => game.judge.fair(this); fork.low = () => lowYaw(game); }
  get p() { return this.fork.p; } get t() { return this.fork.t; } get n() { return this.fork.count; }
  get state() { const s = this.fork.state; return { hunt: 'come', wait: 'show', draw: 'lock', stab: 'strike', stuck: 'stay', pull: 'leave', carry: 'carry', away: 'away' }[s] ?? 'away'; }
  get armed() { return this.state === 'show' || this.state === 'lock' || this.state === 'strike'; }
  get due() { const s = this.state, c = this.cfg; return s === 'show' ? Math.max(0, c.show - this.t) + c.lock + c.strike : s === 'lock' ? c.lock - this.t + c.strike : s === 'strike' ? c.strike - this.t : null; }
  get got() { return this.state === 'carry'; }
  outline(k) { k.set(1, 1, 1.28, 0); }
  attack() { return false; } stun() { if (this.fork.state !== 'away') this.fork.go('pull'); }
  reset() {}
  step() { const f = this.fork, a = this.area, h = f.hit && (f.state === 'draw' || f.state === 'stab' || f.state === 'stuck') ? f.hit : f.p; a.x = h.x; a.z = h.z; a.a = -f.yaw; }
}

/** Every other fork: goes to a spot, draws back, comes down. */
class ForkHand extends Diner {
  constructor(game, kind, cfg, look) { super(game, kind, cfg); this.body = new Fork(look); this.p = this.body.p; this.v = this.body.v; this.yaw0 = look.yaw; this.w0 = look.wide ?? 7; this.hover = look.hover ?? HOVER; this.body.p.set(0, 60, 0); this.wob = 0; }
  shape() { return { x: this.target.x, z: this.target.z, a: -this.body.yaw, w: this.w0, l: this.w0 * .37 }; }
  hide() { this.game.vis(this.body, false); } reset() { super.reset(); this.body.u.uDip.value = 0; }
  on(s) { const f = this.body; if (s === 'come') { this.game.vis(f, true); const b = this.game.ball.p; if (this.fresh !== false) { f.p.set(this.target.x + (this.yaw0 < 0 ? -9 : 9), this.y() + 26, this.target.z - 16); f.v.set(0, 0, 0); } this.fresh = true; this.seat = b.z; } if (s === 'strike') { this.from = f.p.clone(); f.v.set(0, 0, 0); } if (s === 'stay') { f.wobV = 9.5; f.wob2V = 6; } if ((s === 'stay' || s === 'carry') && this.game.place.name === 'pizza' && !this.game.solid.high(this)) cheese(this.game, 8, (i) => f.tine(i % 4, .15 + .22 * i, V()), .5); }
  y() { return this.game.floorY(this.target.x, this.target.z); }
  outline(k) { k.set(1, 1, this.body.big, 0); }
  move(dt) {
    const f = this.body, { p, v } = f, g = this.target, y0 = this.y(), t = this.t, c = this.cfg, s = this.state; f.clock += dt; const yaw = s === 'carry' && t > .6 ? lowYaw(this.game) : this.yaw0 + clamp(g.x * -.012, -.3, .3) + (this.swerve ?? 0) /* round a bottle: solid.js */; f.yaw += (yaw - f.yaw) * Math.min(1, dt * (s === 'carry' ? 2.4 : 4)); f.shiver = 0; const h = this.habit(s, t); let lean = .8 + h.lean, roll = h.roll;
    if (s === 'come') spring(p, v, g.x + h.x, y0 + this.hover + 2.2 + h.y, g.z - 1.0 + h.z, 5.2, dt); else if (s === 'show') { spring(p, v, g.x + h.x, y0 + this.hover + .4 - .5 * smooth(0, c.show, t) + h.y, g.z - .5 + h.z, h.w, dt); f.shiver = h.shiver; }
    else if (s === 'lock') { const k = smooth(0, c.lock * .8, t); spring(p, v, g.x + h.x, y0 + this.hover + .2 + 3.7 * k + h.y, g.z - .9 * k + h.z, 15, dt); lean = .72 + .12 * k + h.lean; f.shiver = h.shiver; }
    else if (s === 'strike') { const k = clamp(t / c.strike), e = k * k * (.35 + .65 * k); p.set(mix(this.from.x, g.x, smooth(0, .8, k)), mix(this.from.y, y0 + .02, e), mix(this.from.z, g.z, smooth(0, .8, k))); lean = mix(.84, .56, e); f.lean = lean; }
    else if (s === 'stay') { lean = .56; this.stuck?.(dt, y0); } else if (s === 'leave') { spring(p, v, g.x + (this.yaw0 < 0 ? -10 : 10), y0 + 34, g.z - 18, 2.5, dt); }
    else if (s === 'carry') { p.x += (g.x * .7 - p.x) * dt * .6; p.y = y0 + .02 + LIFT(t) + (h.y ?? 0); lean = mix(mix(.56, .42, smooth(.4, 1.2, t)), 1.24, smooth(.9, 2.3, t)); }
    const w = 2 * Math.PI * 21; f.wobV += (-f.wob * w * w - f.wobV * 13) * dt; f.wob += f.wobV * dt; const w2 = 2 * Math.PI * 29; f.wob2V += (-f.wob2 * w2 * w2 - f.wob2V * 15) * dt; f.wob2 += f.wob2V * dt; f.u.uFlex.value = f.wob * 7; if (this.state !== 'stay' || !this.stuck) f.lean += (lean - f.lean) * Math.min(1, dt * 10); f.roll += (roll - f.roll) * Math.min(1, dt * 14); f.u.uDip.value = Math.max(0, f.u.uDip.value - dt * .035); f.sync();
  }
  /** How this hand moves when it does not strike: small offsets on top of the common path. */
  habit() { return { x: 0, y: 0, z: 0, lean: 0, roll: 0, shiver: .02, w: 8 }; }
  grip(dt) { if (!this.game.ball.held?.fork) skewer(this.game, this.body); onTines(this.game.ball, dt); }
}
/** Fast and hungry: strikes where you WILL be if you roll straight on. Three stabs, then the third sticks. */
export class Greedy extends ForkHand {
  constructor(game) { super(game, 'greedy', { come: .9, show: .55, lock: .75, strike: .075, stay: .28, leave: 1.1 }, { yaw: -.62, wide: 7, hover: 3.6, old: true }); this.row = 0; }
  on(s) { super.on(s); if (s === 'come') this.row = 0; if (s === 'away') this.row = 0; }
  /** It cannot wait: it trembles all the time, jabs at the air twice, twists, and leans over you. */
  habit(s, t) { const jab = (a) => { const k = (t - a) / .15; return k > 0 && k < 1 ? Math.sin(k * Math.PI) ** 2 : 0; }, j = s === 'show' ? jab(.10) + .8 * jab(.33) : 0, hot = s === 'lock' ? smooth(0, .5, t) : .6; return { x: .16 * Math.sin(t * 39) * hot, y: -2.0 * j, z: .5 * j + .10 * Math.sin(t * 47) * hot, lean: s === 'show' ? .16 - .12 * j : s === 'lock' ? .05 : .1, roll: .075 * Math.sin(t * 27) * hot + .05 * Math.sin(t * 44), shiver: s === 'show' || s === 'lock' ? .050 + .045 * hot : 0, w: 22 }; }
  aim(dt) { if (this.fixed) return super.aim(dt); const b = this.game.ball, T = this.cfg.lock + this.cfg.strike + (this.state === 'show' ? Math.max(0, this.cfg.show - this.t) : .3), k = 1 - Math.exp(-dt * 14), f = .82; this.target.x += (b.p.x + b.v.x * T * f - this.target.x) * k; this.target.z += (b.p.z + b.v.z * T * f - this.target.z) * k; const q = this.game.limit(this.target.x, this.target.z); this.target.x = q[0]; this.target.z = q[1]; }
  go(s) { if (s === 'leave' && this.state === 'stay' && ++this.row < 3 && !this.out && !this.fixed && this.game.hunting) { this.cfg.stay = this.row === 2 ? 1.5 : .28; this.cfg.show = .30; super.go('show'); return; } if (s === 'come') { this.cfg.stay = .28; this.cfg.show = .55; } super.go(s); }
}
/** A small fork with a wooden handle. It aims where you were a moment ago, and when it misses it falls over and lies in the way. */
export class Child extends ForkHand {
  constructor(game) { super(game, 'child', { come: 1.1, show: .7, lock: .75, strike: .10, stay: 2.0, leave: .9 }, { yaw: .66, wide: 4.4, hover: 3.8, small: .60, wood: true }); this.wall = { kind: 'box', x: 0, z: 0, a: 0, hx: .8, hz: 6, y1: 1.6, off: true, bounce: .3 }; game.solids.push(this.wall); this.past = []; }
  /** Too big for the hand that holds it: it swings in circles, tips over to one side and the other, and hesitates twice before it dares. */
  habit(s, t) { const a = t * 7.4, r = s === 'show' ? 1.5 : s === 'come' ? 1.9 : s === 'lock' ? .8 * (1 - smooth(.2, .7, t)) : 0, st = s === 'lock' ? .55 * Math.sin(t * 17) * (1 - smooth(.35, .7, t)) : 0; return { x: Math.cos(a) * r, y: .55 * Math.sin(a * 1.7) * Math.min(1, r) + st, z: Math.sin(a * .93) * r * .8, lean: .17 * Math.sin(a * .93 + .8) * Math.min(1, r), roll: .30 * Math.cos(a - .5) * Math.min(1, r) + (s === 'lock' ? .10 * Math.sin(t * 13) : 0), shiver: .012, w: 11 }; }
  step(dt) { const b = this.game.ball.p; this.past.push([b.x, b.z, this.game.t]); while (this.past.length > 1 && this.past[1][2] <= this.game.t - .6) this.past.shift(); super.step(dt); if (this.state !== 'stay') this.wall.off = true; }
  reset() { super.reset(); this.past.length = 0; this.wall.off = true; }
  aim(dt) { if (this.fixed) return super.aim(dt); const w = this.past[0] ?? [this.game.ball.p.x, this.game.ball.p.z], k = 1 - Math.exp(-dt * 9); this.target.x += (w[0] - this.target.x) * k; this.target.z += (w[1] - this.target.z) * k; }
  /** How far it can fall: its handle comes to rest on a steak, a loaf, or on you. As an angle from upright. */
  room(y0) { const f = this.body, dx = Math.sin(f.yaw), dz = -Math.cos(f.yaw), b = this.game.ball, X = f.p.x, Z = f.p.z; let best = 1.535; const on = (u, h) => { if (h > .9) best = Math.min(best, Math.atan2(u, h + .35)); }; for (const s of this.game.solids) { if (s === this.wall || s.off || !(s.y1 < 9)) continue; for (let u = 1.5; u < 26; u += .5) { const x = X + dx * u - s.x, z = Z + dz * u - s.z, c = Math.cos(s.a ?? 0), n = Math.sin(s.a ?? 0); if (s.kind === 'cyl' ? Math.hypot(x, z) < s.r + .4 : Math.abs(x * c + z * n) < s.hx + .4 && Math.abs(-x * n + z * c) < s.hz + .1) { on(u, s.y1 - y0); break; } } }
    if (!b.held) { const u = (b.p.x - X) * dx + (b.p.z - Z) * dz, w = Math.abs((b.p.x - X) * -dz + (b.p.z - Z) * dx); if (u > .5 && w < b.R + (u < 11 ? 1.9 : .8)) on(u, b.p.y + b.R - y0); } return best; }
  /** It stands for a moment, leans, and falls flat: one bounce, a rattle, then it lies there. */
  stuck(dt, y0) { if (this.game.solid.high(this)) { this.body.lean = .56; this.wall.off = true; return; } /* it stands in a tomato */ if (this.t < dt * 1.5 || (this.tick = (this.tick ?? 0) + 1) % 4 === 0) this.lies = this.game.solid.lean(this.body, y0 + .05, 1.535); const lim = Math.min(this.room(y0), this.lies ?? 1.535); this.top_ = this.t < dt * 1.5 ? lim : this.top_ + clamp(lim - this.top_, -dt * 9, dt * 2.6); const f = this.body, t = this.t, k = clamp((t - .26) / .34), a = this.area, hop = t > .60 ? .16 * Math.abs(Math.sin((t - .60) * 15)) * Math.exp(-(t - .60) * 9) : 0; f.lean = Math.min(this.top_, mix(.56, 1.535, k * k * k)) - hop + (t < .3 ? .03 * ring(t, 9, 8) : 0); f.roll += (.20 * smooth(.1, .5, t) * (1 - smooth(.55, .8, t)) + .05 * ring(Math.max(0, t - .6), 7, 6) - f.roll) * Math.min(1, dt * 20); f.p.y = y0 + .05 + .62 * k * smooth(.9, 1.5, f.lean) + hop * .7; if (t > .5 && this.wall.off && t < 1.9) { const d = V(-Math.sin(-f.yaw), 0, -Math.cos(-f.yaw)), w = this.wall; w.hz = clamp(1.5 * Math.tan(Math.min(1.5, this.top_)), .5, 6); w.x = a.x + d.x * w.hz; w.z = a.z + d.z * w.hz; w.a = f.yaw; w.off = false; f.wobV += 5; this.game.sound.play('laid', { g: .6, r: 1.25 }); } if (t > 1.9) this.wall.off = true; }
}

/** A tool made of Stuff. */
class Hand extends Diner {
  constructor(game, kind, cfg, stuff) { super(game, kind, cfg); this.stuff = stuff; this.v = V(); this.r = V(); this.vis = false; }
  hide() { this.vis = false; for (const s of this.stuff) this.game.vis(s, false); }
  on(s) { if (s === 'come') { this.vis = true; for (const k of this.stuff) { k.clean(); this.game.vis(k, true); } this.start(); } if (s === 'stay' || s === 'carry') this.hit?.(this.wetness()); }
  /** How much sauce it has struck, 0..1. */
  wetness() { const a = this.area, g = this.game; return clamp(Math.max(...[[0, 0], [1.6, 0], [-1.6, 0], [0, 2], [0, -2]].map(([x, z]) => g.wet.depth(a.x + x, a.z + z))) / .4); }
  cheesy() { return this.game.place.name === 'pizza' ? 1 : 0; }
  start() { this.p.set(this.target.x, this.y() + 30, this.target.z - 10); this.v.set(0, 0, 0); }
  y() { return this.game.floorY(this.target.x, this.target.z); }
  /** Keeps the caught ball where it was in the tool's own frame. */
  stick(m) { const b = this.game.ball, h = b.held; h.at ??= b.p.clone().applyMatrix4(m.clone().invert()); h.turn ??= Q().setFromRotationMatrix(m).invert().multiply(b.q); b.p.copy(h.at).applyMatrix4(m); b.q.setFromRotationMatrix(m).multiply(h.turn); }
}
/** Comes down like a wall, along the way you roll. Then it stands there: a wall and a shelter. */
export class Knife extends Hand {
  constructor(game) { const k = knife(); super(game, 'knife', { come: 1.2, show: .8, lock: .90, strike: .12, stay: 2.0, leave: 1.0, line: 24 }, [k]); this.k = k; this.wall = { kind: 'box', x: 0, z: 0, a: 0, hx: .16, hz: 11.5, y1: 2.6, off: true, bounce: .2 }; game.solids.push(this.wall); }
  reset() { super.reset(); this.wall.off = true; }
  start() { super.start(); this.a = dice.range(-.12, .12); this.p.y = this.y() + 34; }
  shape() { return { x: this.target.x, z: this.target.z, a: this.a ?? 0, w: 3.4, l: 24 }; }
  aim(dt) { const b = this.game.ball, k = 1 - Math.exp(-dt * 6); if (this.fixed) { this.target.set(this.fixed.x, 0, this.fixed.z); return; } this.target.x += (b.p.x + b.v.x * .12 - this.target.x) * k; this.target.z += (b.p.z - 6.5 - this.target.z) * k; }
  step(dt) { super.step(dt); const w = this.wall, S = this.game.solid, up = this.state === 'stay' && this.t < 1.9 && !S.high(this); if (up && w.off) { const o = S.tool(this).plan?.off; w.x = this.area.x + (o?.x ?? 0); w.z = this.area.z + (o?.z ?? 0); w.a = -this.area.a; } w.off = !up; }
  outline(k) { k.set(2, 1, 0, 0); }
  hit(w) { if (this.cheesy() && this.state === 'stay') cheese(this.game, 10, (i) => V(0, .25 + .12 * (i % 3), 10.5 - i * 1.3).applyMatrix4(this.k.M)); this.k.soil(.12 + .6 * w, 0, this.state === 'carry' ? 1 : this.game.place.name === 'steak' ? .8 : .3, this.state === 'carry' ? 1.0 : .55 + w * .6); }
  /** Slow and very straight. It hangs level, a gleam runs down the blade, then it drops like a wall and rings. */
  move(dt) { const g = this.target, y0 = this.y(), t = this.t, c = this.cfg, p = this.p, s = this.state; let rx = 0, rz = 0; if (s === 'carry') return;
    if (s === 'come') { spring(p, this.v, g.x, y0 + 10.5, g.z, 3.6, dt); rx = .16 * (1 - smooth(.2, 1.1, t)); } else if (s === 'show') spring(p, this.v, g.x, y0 + 8.6 - 1.4 * smooth(0, c.show, t), g.z, 7, dt); else if (s === 'lock') { spring(p, this.v, g.x, y0 + 7.2 + 4.6 * smooth(.05, .8, t), g.z, 12, dt); rx = .035 * smooth(.1, .7, t); const k = clamp((t - .14) / .62); this.k.gleam.set(mix(-15, 15, k * k * (3 - 2 * k)), 2.2 * Math.sin(k * Math.PI) ** .7, .8, 0); } else if (s === 'strike') { const k = clamp(t / c.strike), e = k * k; this.y1 ??= p.y; p.set(g.x, mix(this.y1, y0 - .02, e), g.z); rx = .035 * (1 - e); this.k.gleam.y = 0; } else if (s === 'stay') { this.y1 = null; p.y = y0 - .02; rx = .012 * ring(t, 13, 5); rz = .030 * ring(t, 19, 4.5); if (t > 1.5) { const k = smooth(1.5, 2, t); rx += .05 * k; p.y += .12 * k; } } else if (s === 'leave') { spring(p, this.v, g.x, y0 + 40, g.z - 10, 2.4, dt); rx = .22 * smooth(0, .5, t); }
    this.rx = (this.rx ?? rx) + (rx - (this.rx ?? rx)) * Math.min(1, dt * 30); this.k.pose(p.x, p.y, p.z, this.rx, this.a ?? 0, rz); }
  hide() { super.hide(); this.halved(false); }
  halved(on) { const g = this.game, b = g.ball; b.halves?.forEach((h) => g.vis(h, on)); if (on && g.view.parts.ball) g.view.parts.ball.off = true; }
  /** Through the middle: two halves hop up and fall open, the blade tips flat and catches them, cut side up. Strings of cheese between them. */
  grip(dt, t) {
    const G_ = this.game, b = G_.ball, h = b.held, y0 = this.y(), a0 = this.a ?? 0; if (!h.q0) { h.strung = true; h.q0 = b.q.clone(); h.at = b.p.clone(); h.a0 = a0; b.slice(V(Math.cos(a0), 0, -Math.sin(a0))); h.H = b.halves.map((x) => x.u.uBallM.value); const H = h.H, inv = h.q0.clone().invert().multiply(Q().setFromAxisAngle(UP, a0)); for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283 + .3, r = b.R * (.35 + .6 * ((i * 7 % 5) / 5)), l = V(0, Math.sin(an) * r, Math.cos(an) * r).applyQuaternion(inv), m = V(0, Math.sin(an + .2) * r, Math.cos(an + .2) * r).applyQuaternion(inv); G_.splash.string?.({ from: () => l.clone().applyMatrix4(H[0]), to: () => m.clone().applyMatrix4(H[1]), kind: i % 3 ? 'cheese' : 'sauce', width: .03 + .012 * (i % 4), snap: 2.2 + (i % 4) * .55, slack: .1 + .05 * (i % 3) }); } }
    this.halved(true); const k = clamp((t - .15) / .44), e = k * k * (3 - 2 * k), up = LIFT(t), a = mix(h.a0, wide(G_) ? h.a0 - .48 : -2.4, smooth(.75, 2.4, t)), tip = -Math.PI / 2 * smooth(.05, .85, k), jig = t > .59 ? ring(t - .59, 5.5, 6) : 0, open = e * Math.PI / 2, R = b.R, flat = smooth(.2, .9, k), Ry = Q().setFromAxisAngle(UP, a).multiply(Q().setFromAxisAngle(V(1, 0, 0), (wide(G_) ? .24 : .05) * smooth(.8, 2.3, t)));
    const by = y0 + up + mix(-.02, .42, flat), mid = V(mix(0, 0, k), mix(R, .15 + R * .93 + .42, e) + 3.4 * 4 * k * (1 - k) * .72, 0), c = V(h.at.x, y0 + up, h.at.z); b.p.set(c.x, c.y + mid.y, c.z); b.q.copy(h.q0); b.sq = 0;
    b.halves.forEach((H, i) => { const s = i ? 1 : -1, off = V(s * mix(.10 + .16 * smooth(0, .12, t), .06, e) + s * .9 * Math.sin(k * Math.PI), mid.y + s * .10 * Math.sin(k * 3.14), -s * mix(0, 1.80, smooth(.1, .9, k))).applyQuaternion(Ry), sq = .07 * jig, wob = .07 * jig * s; const q = Ry.clone().multiply(Q().setFromAxisAngle(V(0, 0, 1), -s * open + wob + s * .05 * flat)).multiply(Q().setFromAxisAngle(UP, -h.a0)).multiply(h.q0); H.u.uBallM.value.compose(off.add(c), q, ONE).premultiply(M().makeTranslation(0, -c.y * sq, 0).multiply(M().makeScale(1, 1 + sq, 1))); });
    const edge = V(mix(0, -1.62, flat), 0, 0), base = V(0, 0, mix(this.p.z - h.at.z, -5.4, smooth(.1, .8, k))); this.k.M.compose(edge.add(base).applyQuaternion(Ry).add(V(mix(this.p.x, h.at.x, flat), by - .06 * Math.max(0, jig), h.at.z)), Ry.clone().multiply(Q().setFromAxisAngle(V(0, 0, 1), tip)).multiply(Q().setFromAxisAngle(V(1, 0, 0), .02 * jig)), ONE); this.k.gleam.y = 0;
  }
}
/** Runs along one of the four lines through the middle of the pizza, faster than you. */
export class Wheel extends Hand {
  constructor(game) { const w = wheel(); super(game, 'wheel', { come: .9, show: .9, lock: 1.0, strike: 48 / 24, stay: .1, leave: 1.2, noClash: true }, [w.disc, w.body]); this.w = w; this.roll = 0; this.side = 1; }
  start() { this.p.set(0, this.y() + 20, 0); }
  /** line: { x, z, dx, dz, r } from the place. */
  aim() { const L = this.fixed?.line ?? this.game.place.line?.(); if (L) this.line = L; const l = this.line; this.target.set(l.x, 0, l.z); }
  shape() { const l = this.line; return { x: l.x, z: l.z, a: Math.atan2(l.dx, l.dz), w: 3.8, l: l.r * 2 }; }
  sweep(k) { const l = this.line, s = mix(-l.r, l.r, k) * this.side, x = l.x + l.dx * s, z = l.z + l.dz * s, b = this.game.ball; this.now = s; const u = (b.p.x - x) * l.dx + (b.p.z - z) * l.dz, w = Math.abs((b.p.x - x) * -l.dz + (b.p.z - z) * l.dx); if (Math.abs(u) < 3.0 && w < 1.75 && !b.held && !b.safe && b.p.y < 8) this.caught = !this.game.hurt(this); if (this.caught) { this.caught = false; this.go('carry'); this.game.struck(this, true, 0); } }
  land() { this.go('stay'); this.side *= -1; this.game.struck(this, false, outside(this.area, this.game.ball.p.x, this.game.ball.p.z)); }
  outline(k) { const r = this.line.r, at = this.back(); k.set(3, this.side, -r - at, r); }
  hit(w) { this.w.disc.soil(.9, this.cheesy() ? 1 : 0, 0, .9 + .3 * w); }
  /** Before it comes it grinds back a little, turning the wrong way, in jerks. */
  back() { const t = this.t, s = this.state; return s === 'lock' ? 2.6 * smooth(.05, .72, t) + .10 * Math.sin(t * 46) * smooth(.05, .2, t) * (1 - smooth(.7, .9, t)) : s === 'strike' ? 2.6 * (1 - smooth(0, .20, t)) : 0; }
  move(dt) { const l = this.line, c = this.cfg, t = this.t, y0 = this.game.floorY(l.x, l.z), st = this.state; if (st === 'carry') { this.p.set(this.game.ball.p.x, this.game.ball.p.y, this.game.ball.p.z); return; } const s = st === 'strike' ? this.now ?? -l.r * this.side : -l.r * this.side, b = this.back(); let y = 0, tilt = -.62, wob = 0; if (st === 'come') { const k = clamp(t / c.come); y = 26 * (1 - k * k * (3 - 2 * k)); tilt = -.35 - .27 * k; } if (st === 'show') { y = .10 * Math.abs(ring(t, 5, 6)); wob = .035 * Math.sin(t * 9) * (1 - t); } if (st === 'leave') y = 30 * smooth(.1, c.leave, t);
    if (st === 'lock') { tilt = -.62 + .26 * smooth(.05, .7, t) + .012 * Math.sin(t * 46); wob = .012 * Math.sin(t * 60); } if (st === 'strike') { tilt = mix(-.36, -.80, smooth(0, .16, t)) + .012 * Math.sin(t * 38); wob = .010 * Math.sin(t * 31); this.w.disc.soil(.9 * smooth(0, .8, t), this.cheesy() * smooth(.1, 1, t), 0, .35 + .7 * smooth(0, 1.2, t)); }
    const S = s - b * this.side, moved_ = (S - (this.was ?? S)) * this.side; this.was = S; this.roll += st === 'strike' || st === 'lock' ? moved_ / 4.4 : st === 'stay' || st === 'leave' ? dt * 5.4 * Math.exp(-t * 1.6) * (st === 'leave' ? .8 : 1) : st === 'come' ? dt * .7 : 0; const x = l.x + l.dx * S, z = l.z + l.dz * S, ry = Math.atan2(l.dx * this.side, l.dz * this.side); this.p.set(x, y0 + y, z);
    if (st === 'strike' && own() < dt * 26 && Math.abs(S) < l.r - 5) { const d = V(l.dx * this.side, 0, l.dz * this.side), q = own.range(-1, 1); this.game.splash.add(x - d.x * 3 + d.z * q * .3, y0 + 1.2, z - d.z * 3 - d.x * q * .3, -d.x * own.range(8, 26) + d.z * q * 12, own.range(24, 62), -d.z * own.range(8, 26) - d.x * q * 12, own.range(.03, .075)); }
    const Mb = M().makeRotationY(ry).multiply(M().makeRotationZ(wob)).setPosition(x, y0 + y + 4.4, z); this.w.disc.M.copy(Mb).multiply(M().makeRotationX(this.roll)); this.w.body.M.copy(Mb).multiply(M().makeRotationX(tilt)); this.Mb = Mb; this.tilt = tilt; }
  /** The disc has gone into you: once round with it, while the wheel turns its flat side up. */
  grip(dt, t) { const G_ = this.game, b = G_.ball, h = b.held; if (!h.q0) { h.strung = true; h.c = V().setFromMatrixPosition(this.Mb); h.q0 = Q().setFromRotationMatrix(this.Mb); const at = b.p.clone().applyMatrix4(this.Mb.clone().invert()); h.x = at.x; h.r = Math.hypot(at.y, at.z); h.a = Math.atan2(at.z, at.y); h.roll = this.roll; h.turn = Q().setFromRotationMatrix(this.w.disc.M).invert().multiply(b.q); h.end = this.tilt + Math.PI + Math.ceil((h.a - this.tilt - Math.PI) / 6.2832 + .55) * 6.2832; const d = lowDir(G_); h.q1 = facing(UP, d.applyAxisAngle(UP, .35)); if (h.q0.dot(h.q1) < 0) h.q1.set(-h.q1.x, -h.q1.y, -h.q1.z, -h.q1.w); }
    const k = smooth(.18, 2.75, t), a = mix(h.a, h.end, k), q = h.q0.clone().slerp(h.q1, smooth(.75, 2.2, t)), r = mix(h.r, 3.75, smooth(0, .10, t)), c = h.c.clone().add(V(0, LIFT(t), 0)), Mb = M().compose(c, q, ONE); this.roll = h.roll + a - h.a; this.w.disc.M.copy(Mb).multiply(M().makeRotationX(this.roll)); this.w.body.M.copy(Mb).multiply(M().makeRotationX(this.tilt)); b.p.set(h.x * (1 - smooth(0, .12, t)), Math.cos(a) * r, Math.sin(a) * r).applyMatrix4(Mb); b.q.setFromRotationMatrix(this.w.disc.M).multiply(h.turn); b.sq = .05 * ring(t, 9, 6); }
}
/** Two sticks land left and right of you, then shut like a gate. */
export class Sticks extends Hand {
  constructor(game) { const a = stick(), b = stick(); super(game, 'sticks', { come: 1.0, show: .7, lock: .85, strike: .15, stay: 1.0, leave: 1.0 }, [a, b]); this.s = [a, b]; this.open = 1; }
  shape() { return { x: this.target.x, z: this.target.z, a: 0, w: 8.4, l: 3.4 }; }
  aim(dt) { const b = this.game.ball, k = 1 - Math.exp(-dt * 7); if (this.fixed) { this.target.set(this.fixed.x, 0, this.fixed.z); return; } this.target.x += (b.p.x + b.v.x * .35 - this.target.x) * k; this.target.z += (b.p.z + b.v.z * .15 - this.target.z) * k; }
  outline(k) { k.set(4, 1, this.state === 'strike' ? this.o ?? 4 : 4, 0); }
  hit(w) { if (this.cheesy()) cheese(this.game, 6, (i) => V(0, .3 + .25 * i, 0).applyMatrix4(this.s[i % 2].M), .4); for (const s of this.s) s.soil(.35 + .6 * w, this.cheesy() * .5, 0, .7 + w); }
  /** Puts both sticks: c the middle between the tips, e to the side, u from the tips to the hand, o half the gap at the tips. In a hand the far ends are always closer than the tips. */
  lay(c, e, u, o, dy = [0, 0]) { this.s.forEach((s, i) => { const d = i ? 1 : -1, w = u.clone().multiplyScalar(24).addScaledVector(e, d * (Math.min(2.0, 1.1 + o * .25) - o)).normalize(); s.M.compose(c.clone().addScaledVector(e, d * o).addScaledVector(UP, dy[i]), Q().setFromUnitVectors(UP, w), ONE); }); }
  /** Neat: taps the tips even, taps left and right of you, and pinches. */
  move(dt) { const g = this.target, y0 = this.y(), t = this.t, c = this.cfg, s = this.state; if (s === 'carry') return; let y = 0, o = 4, lean = .50; const dy = [0, 0], tap = (a, w = .13) => { const k = (t - a) / w; return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0; };
    if (s === 'come') { y = 18 * (1 - smooth(0, .62, t)) + 5; o = mix(1.5, 4, smooth(.80, 1, t)) - 1.1 * Math.max(tap(.40), tap(.60)); if (t > .46 && !this.ticks) { this.ticks = 1; this.game.sound.play('tock', { g: .22, r: 1.5 }); } if (t > .66 && this.ticks === 1) { this.ticks = 2; this.game.sound.play('tock', { g: .26, r: 1.6 }); } } else if (s === 'show') { this.ticks = 0; y = 5 - 1.7 * smooth(0, c.show, t); dy[0] = -1.5 * Math.max(tap(.10), tap(.42)); dy[1] = -1.5 * Math.max(tap(.26), tap(.56)); }
    else if (s === 'lock') { y = 3.3 * Math.max(0, 1 - (t / .14) ** 2); lean += .02 * (t > .14 ? ring(t - .14, 15, 7) : 0); o += .05 * (t > .14 ? ring(t - .14, 22, 9) : 0) + .28 * smooth(.45, .8, t); } else if (s === 'strike') { const k = clamp(t / c.strike); o = mix(4.28, .34, k * k * (2 - k)); } else if (s === 'stay') { o = .34 + .22 * Math.abs(ring(t, 11, 6)); lean += .015 * ring(t, 14, 5); y = .9 * smooth(.7, 1, t); } else if (s === 'leave') { y = .9 + 34 * smooth(0, 1, t) ** 1.3; o = .5 + .5 * smooth(0, .4, t); lean = .50 - .2 * smooth(0, 1, t); }
    if (s === 'lock' && t < .14) this.told = false; if (s === 'lock' && t >= .14 && !this.told) { this.told = true; this.game.sound.play('tock', { g: .8, p: -.4 }); this.game.sound.play('tock', { g: .8, p: .4, r: 1.12, d: .07 }); }
    this.o = o; this.p.set(g.x, y0 + y, g.z); this.lay(V(g.x, y0 + y + .05, g.z), V(1, 0, 0), V(0, Math.cos(lean), -Math.sin(lean)), o, dy); }
  /** Squeezed between them, and it slips a little: both tremble, a drop falls. */
  grip(dt, t) { const G_ = this.game, b = G_.ball, h = b.held; if (!h.q0) { h.q0 = b.q.clone(); h.at = b.p.clone(); h.y = this.y(); h.drops = 0; } const k = smooth(.7, 2.2, t), low = lowDir(G_), e = V(1, 0, 0).lerp(V().crossVectors(low, UP), k).normalize(), u = V(0, .87, -.49).lerp(low.clone().multiplyScalar(.90).addScaledVector(UP, .42), k).normalize(), s = 1 - .6 * smooth(.3, 2.6, t), slip = .16 * smooth(1.25, 1.4, t) - .08 * smooth(1.4, 1.7, t), n = .035 * Math.sin(t * 71) * s + .02 * Math.sin(t * 113) * s;
    b.p.set(mix(h.at.x, this.target.x, smooth(0, .15, t)) + n, h.y + b.R * .97 + LIFT(t) - slip, mix(h.at.z, this.target.z, smooth(0, .15, t)) + n * .6); this.p.copy(b.p); b.sq = .085 + .02 * Math.sin(t * 34) * Math.exp(-t); b.q.copy(h.q0).premultiply(Q().setFromAxisAngle(e, .16 * Math.sin(t * 2.3) + slip * 1.6)); this.lay(b.p.clone().addScaledVector(u, -1.25).add(V(0, slip, 0)), e, u, b.R * .93 + .16 + n);
    if (h.drops < 3 && t > [.62, .98, 1.32][h.drops]) { h.drops++; G_.splash.add(b.p.x + .2 * (h.drops - 2), b.p.y - b.R * 1.02, b.p.z + .3, 0, h.drops > 1 ? 9 : 2, 0, .12 - .015 * h.drops); } }
}
/** Comes from the side, along the floor, and takes everything in its lane. */
export class Spoon extends Hand {
  constructor(game) { const s = spoon(), pool = puddle(); super(game, 'spoon', { come: 1.1, show: .7, lock: 1.2, strike: .6, stay: .5, leave: 1.0, noClash: true }, [s, pool]); this.s = s; this.pool = pool; this.dir = 1; }
  start() { super.start(); this.dir = this.game.ball.p.x > this.target.x ? 1 : dice.r() < .5 ? 1 : -1; }
  shape() { return { x: this.target.x, z: this.target.z, a: 0, w: 17, l: 7 }; }
  sweep(k) { const b = this.game.ball, x = this.target.x + this.dir * mix(-11, 9, k); this.sx = x; if (Math.abs(b.p.x - x) < 3.6 && Math.abs(b.p.z - this.target.z) < 2.9 && !b.held && !b.safe && b.p.y < 7 && !this.game.hurt(this)) { this.go('carry'); this.game.struck(this, true, 0); } }
  land() { this.go('stay'); this.game.struck(this, false, outside(this.area, this.game.ball.p.x, this.game.ball.p.z)); }
  outline(k) { k.set(5, this.dir, this.p.x - this.area.x, 0); }
  hit(w) { this.s.soil(.8 * w + .1, this.cheesy() * .7, 0, .5 + .5 * w); }
  /** Calm and round: it looks into its own bowl, sinks to the side in a bow, and swoops. */
  move(dt) { const g = this.target, y0 = this.y(), t = this.t, c = this.cfg, p = this.p, d = this.dir, s = this.state; let rz = 0, rx = 0; if (s === 'carry') return; this.game.vis(this.pool, false);
    if (s === 'come') { spring(p, this.v, g.x, y0 + 9, g.z, 4.8, dt); rx = .5 * (1 - smooth(.2, 1.1, t)); } else if (s === 'show') { const k = smooth(0, c.show, t); spring(p, this.v, g.x - d * 3 * smooth(.2, c.show, t), y0 + 7.8 + .3 * Math.sin(t * 4), g.z, 8, dt); rx = .62 * Math.sin(k * Math.PI); rz = -.42 * k; } else if (s === 'lock') { const k = smooth(.05, .95, t); spring(p, this.v, g.x - d * 11 * smooth(0, .55, t), y0 + mix(7.6, .10, k) + 1.2 * Math.sin(k * Math.PI), g.z, 10, dt); rz = mix(-.42, .22, smooth(0, .5, t)) - .44 * smooth(.6, 1.1, t); rx = -.25 * Math.sin(k * Math.PI); } else if (s === 'strike') { const k = clamp(t / c.strike); this.v.set(0, 0, 0); p.set(this.sx ?? p.x, y0 + .06 + 1.5 * smooth(.72, 1, k) ** 2, g.z); rz = mix(-.22, .34, smooth(.45, 1, k)); } else if (s === 'stay') { p.x += d * 15 * dt * Math.max(0, 1 - t * 1.6); p.y += 17 * dt * (1 - t); rz = .34 + .25 * smooth(0, .3, t); rx = .3 * smooth(.1, .5, t); } else if (s === 'leave') { spring(p, this.v, g.x + d * 20, y0 + 34, g.z - 12, 2.6, dt); rz = .3; rx = .3; }
    this.rz = (this.rz ?? 0) + (rz - (this.rz ?? 0)) * Math.min(1, dt * 16); this.rx = (this.rx ?? 0) + (rx - (this.rx ?? 0)) * Math.min(1, dt * 12); this.s.pose(p.x, p.y, p.z, this.rx * d, d > 0 ? 0 : Math.PI, this.rz); }
  /** In the bowl, with a little sauce: you roll to and fro, the sauce follows. */
  grip(dt, t) { const G_ = this.game, b = G_.ball, h = b.held, p = this.p, d = this.dir; if (!h.at) { h.strung = true; h.at = p.clone(); h.y = this.y(); h.rz = this.rz ?? 0; h.off = V(b.p.x - p.x, 0, b.p.z - p.z); const l = lowDir(G_); h.ry = d > 0 ? 0 : Math.PI; h.to = Math.atan2(l.z, -l.x); if (h.to - h.ry > Math.PI) h.to -= 2 * Math.PI; if (h.ry - h.to > Math.PI) h.to += 2 * Math.PI; G_.vis(this.pool, true); }
    const ry = mix(h.ry, h.to, smooth(.6, 2.4, t)), rz = mix(h.rz, 0, smooth(0, .45, t)) + .10 * ring(t, 1.3, 1.5), roll = Math.sin(t * 5.6) * Math.exp(-t * 1.0) * 1.15 * smooth(0, .25, t), side = Math.sin(t * 4.1 + 1) * Math.exp(-t * 1.1) * .35 * smooth(0, .3, t); p.set(h.at.x + d * 3.0 * (1 - Math.exp(-t * 7)), h.y + .06 + LIFT(t) + 1.0 * smooth(0, .3, t), h.at.z); this.s.pose(p.x, p.y, p.z, .05 * ring(t, 1.1, 1.2), ry, rz); this.pool.M.copy(this.s.M).multiply(M().makeRotationZ(-rz * .8 - .05 * Math.sin(t * 5.6 - .7) * Math.exp(-t)));
    const in_ = 1 - Math.exp(-t * 16), x = h.off.x * d * (1 - in_) + roll, z = h.off.z * d * (1 - in_) + side; b.p.set(x, .15 + b.R * .985 + .16 * roll * roll + .25 * side * side, z).applyMatrix4(this.s.M); const v = (roll - (h.last ?? roll)) / b.R; h.last = roll; b.q.premultiply(Q().setFromAxisAngle(V(0, 0, 1).applyAxisAngle(UP, ry), -v)); b.sq = .03 * ring(t, 6, 5); }
}
/** A slab of bread that wipes the plate, and you with it. Only deadly against the crust. */
export class Bread extends Hand {
  constructor(game) { const s = crust(); super(game, 'bread', { come: 1.2, show: .9, lock: 1.1, strike: 26 / 8, stay: .4, leave: 1.2, noClash: true }, [s]); this.s = s; this.dir = V(1, 0, 0); this.box = { kind: 'box', x: 0, z: 0, a: 0, hx: 4.5, hz: 2.7, y1: 3, off: true, bounce: 0, vx: 0, vz: 0 }; game.solids.push(this.box); }
  reset() { super.reset(); this.box.off = true; }
  step(dt) { super.step(dt); if (this.state !== 'strike') this.box.off = true; }
  start() { super.start(); const b = this.game.ball.p, c = this.game.place.mid ?? V(); this.dir.set(b.x - c.x, 0, b.z - c.z); if (this.dir.length() < 2) this.dir.set(1, 0, 0); this.dir.normalize(); }
  aim(dt) { const b = this.game.ball.p, k = 1 - Math.exp(-dt * 5); this.target.x += (b.x - this.dir.x * 9 - this.target.x) * k; this.target.z += (b.z - this.dir.z * 9 - this.target.z) * k; }
  shape() { const d = this.dir; return { x: this.target.x + d.x * 7, z: this.target.z + d.z * 7, a: Math.atan2(d.x, d.z), w: 9, l: 20 }; }
  sweep(k) { const s = k * 26, d = this.dir, b = this.game.ball, x = this.target.x + d.x * s, z = this.target.z + d.z * s; this.sx = x; this.sz = z; const w = this.box; w.x = x; w.z = z; w.a = -Math.atan2(d.x, d.z); w.off = false; w.vx = d.x * 8; w.vz = d.z * 8; const u = (b.p.x - x) * d.x + (b.p.z - z) * d.z, v = Math.abs((b.p.x - x) * -d.z + (b.p.z - z) * d.x); if (u > 0 && u < 5.2 && v < 4.8) { b.wet = Math.max(0, b.wet - .02); if (b.armour) this.game.wash('bread'); const q = this.game.limit(b.p.x + d.x * .6, b.p.z + d.z * .6); if (Math.hypot(q[0] - b.p.x - d.x * .6, q[1] - b.p.z - d.z * .6) > .25 && u < 4.5 && !b.held && !b.safe && !this.game.hurt(this)) { this.go('carry'); this.game.struck(this, true, 0); } } if (k >= 1) w.off = true; }
  land() { this.box.off = true; this.go('stay'); this.game.struck(this, false, 3); }
  outline(k) { const u = (this.p.x - this.area.x) * this.dir.x + (this.p.z - this.area.z) * this.dir.z; k.set(6, 1, u + .8, 0); }
  /** Dry and rough: it saws at the air, comes down on its edge, leans over you and pushes in small jerks. What it wipes up climbs in its crumb. */
  move(dt) { const g = this.target, t = this.t, c = this.cfg, p = this.p, s = this.state, y0 = this.game.floorY(g.x, g.z), side = V(this.dir.z, 0, -this.dir.x); if (s === 'carry') { this.box.off = true; return; } let rx = .1, saw = 0, bend = 0;
    if (s === 'come') { spring(p, this.v, g.x, y0 + 8, g.z, 4.4, dt); rx = -.35 * (1 - smooth(.3, 1.1, t)); } else if (s === 'show') { spring(p, this.v, g.x, y0 + 4.6 - 1.6 * smooth(0, c.show, t), g.z, 8, dt); rx = .10; saw = .55 * Math.sin(t * 24) * smooth(0, .15, t); } else if (s === 'lock') { const k = smooth(.25, .7, t); spring(p, this.v, g.x, y0 + .02 + 2.8 * (1 - k), g.z, 13, dt); rx = mix(.10, .46, smooth(.45, 1, t)) - .15 * Math.sin(clamp(t / .45) * Math.PI); saw = .30 * Math.sin(t * 24) * (1 - k); bend = .03 * smooth(.6, 1, t); } else if (s === 'strike') { this.v.set(0, 0, 0); const j = (t * 9) % 1; p.set((this.sx ?? g.x) - this.dir.x * .28 * (1 - j) * j * 4 * .5, y0 + .02 + .05 * Math.sin(t * 57) ** 2, (this.sz ?? g.z) - this.dir.z * .28 * (1 - j) * j * 4 * .5); rx = .46 + .06 * Math.sin(j * 6.28); saw = .10 * Math.sin(t * 41); bend = .035; const w = this.game.wet.depth(p.x + this.dir.x, p.z + this.dir.z); this.s.soil(Math.min(1, .35 + t * .35 + w), this.cheesy() * .35, 0, Math.min(2.6, .35 + t * .35 + w * 2.5)); } else if (s === 'stay') { p.y += dt * 7; rx = .25; } else if (s === 'leave') { spring(p, this.v, p.x, y0 + 36, p.z - 6, 2.4, dt); rx = -.1; }
    this.rx = (this.rx ?? rx) + (rx - (this.rx ?? rx)) * Math.min(1, dt * 18); const B = this.s.u.uBend.value; B.x += (bend - B.x) * Math.min(1, dt * 12); this.s.pose(p.x + side.x * saw + this.dir.x * .6, p.y, p.z + side.z * saw + this.dir.z * .6, this.rx, Math.atan2(this.dir.x, this.dir.z)); }
  /** It folds over you like a hand. */
  grip(dt, t) { const G_ = this.game, b = G_.ball, h = b.held, F = .372; if (!h.at) { h.strung = true; h.at = b.p.clone(); h.in = b.p.clone().applyMatrix4(this.s.M.clone().invert()); h.q0 = Q().setFromRotationMatrix(this.s.M); h.turn = h.q0.clone().invert().multiply(b.q); h.q1 = wide(G_) ? facing(V(-.28, 0, -.96), V(-.96, 0, .28)) : facing(V(.96, 0, -.28), V(-.28, 0, -.96)); if (h.q0.dot(h.q1) < 0) h.q1.set(-h.q1.x, -h.q1.y, -h.q1.z, -h.q1.w); this.s.soil(.9, 0, 0, 1.6); }
    const k = smooth(.03, .50, t), q = h.q0.clone().slerp(h.q1, smooth(.7, 2.2, t)), in_ = h.in.clone().lerp(V(0, 3.0, 1 / F - .12), smooth(0, .45, t)); this.s.u.uBend.value.x = F * k * (1 + .05 * ring(Math.max(0, t - .5), 4, 5)); b.p.copy(h.at); b.p.y += LIFT(t) + .5 * smooth(.1, .5, t); this.p.copy(b.p); this.s.M.compose(b.p.clone().sub(in_.clone().applyQuaternion(q)), q, ONE); b.q.copy(q).multiply(h.turn); b.sq = -.05 * k + .04 * ring(t, 7, 6); }
}
void inside;

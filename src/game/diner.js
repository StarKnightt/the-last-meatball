// Everybody who wants to eat you follows the same law, whatever is in their hand:
//   away -> come -> show (a shadow says who and roughly where) -> lock (the shadow gets a hard edge, from now on nothing corrects the aim)
//   -> strike -> stay (it sticks, stands or slides on) -> leave -> away
// A tool brings its own path, shape, sound and grip. The times are in cfg. Nothing locks if there is no way out (see Judge).
import * as THREE from 'three';
import { blank } from './ground.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TP = V(), TV = V(), PAIR = ['greedy', 'child']; // these two never wait for each other: stand between them and they crash
/** An area on the ground: { x, z, a, w, l }: middle, turned by a (0: l runs along z), full width and length. It says where the MIDDLE of the meatball must not be. */
export const inside = (s, x, z) => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dz = z - s.z, u = dx * c - dz * n, w = dx * n + dz * c; return s.round ? (u / (s.w / 2)) ** 2 + (w / (s.l / 2)) ** 2 < 1 : Math.abs(u) < s.w / 2 && Math.abs(w) < s.l / 2; };
/** How far outside the area a point is, 0 inside. */
export const outside = (s, x, z) => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dz = z - s.z, u = Math.abs(dx * c - dz * n) - s.w / 2, w = Math.abs(dx * n + dz * c) - s.l / 2; return Math.hypot(Math.max(0, u), Math.max(0, w)); };

export class Diner {
  /** cfg: { come, show, lock, strike, stay, leave } in seconds. kind: name for sounds, marks and the bots. */
  constructor(game, kind, cfg) { this.game = game; this.kind = kind; this.cfg = { come: 1.2, show: 1, lock: .75, strike: .1, stay: .8, leave: 1.2, ...cfg }; this.p = V(); this.state = 'away'; this.t = 0; this.area = { x: 0, z: 0, a: 0, w: 4, l: 4 }; this.target = V(); this.n = 0; this.out = 0; }
  reset() { this.state = 'away'; this.t = 0; this.out = 0; this.n = 0; this.held = false; this.hide?.(); }
  get armed() { return this.state === 'show' || this.state === 'lock' || this.state === 'strike'; }
  /** Seconds until it lands, or null. */
  get due() { const c = this.cfg; return this.state === 'show' ? c.show - this.t + c.lock + c.strike : this.state === 'lock' ? c.lock + (this.more ?? 0) - this.t + c.strike : this.state === 'strike' ? c.strike - this.t : null; }
  go(s) { this.state = s; this.t = 0; this.wait = 0; if (s === 'lock') this.more = this.game.gentle ? .15 : 0; /* after three deaths in one place everybody gives you a little longer */ this.on?.(s); this.game.heard(this, s); }
  /** Would it land within .7 s of somebody else? Then it waits (unless it was sent to a fixed place). */
  due0() { if (this.fixed) return false; const me = this.cfg.lock + this.cfg.strike; return this.game.diners.some((o) => o !== this && (o.state === 'lock' || o.state === 'strike') && Math.abs(o.due - me) < .7 && !(PAIR.includes(o.kind) && PAIR.includes(this.kind))); }
  /** Asks to attack. at: a fixed place to strike instead of you (food, a wall of steak). Returns false if it is busy. */
  attack(at = null) { if (this.state !== 'away' || this.out > 0) return false; this.fixed = at; this.go('come'); return true; }
  /** Thrown out for s seconds, after a clash. */
  stun(s) { this.out = s; if (this.state !== 'away') this.go('leave'); }
  step(dt) {
    this.out = Math.max(0, this.out - dt); this.t += dt; const c = this.cfg, s = this.state; if (s === 'away') { this.rest?.(dt); return; }
    if (s === 'come' || s === 'show') { this.aim(dt); this.area = this.shape(); }
    if (s === 'come' && this.t >= c.come) this.go('show');
    else if (s === 'show' && this.t >= c.show + (this.wait ?? 0)) { const d = this.due0(); if (d) { this.wait = (this.wait ?? 0) + .1; if (this.wait > 2.5 && !this.fixed) this.go('leave'); return this.move(dt); } const say = this.game.judge.fair(this); this.wait = (this.wait ?? 0) + .06; if (say === null && this.wait > 2.5) { this.go('leave'); return; } if (say !== null || (this.fixed && !this.fixed.fair)) { this.locked = { x: this.target.x, z: this.target.z, a: this.area.a }; this.game.log?.push({ who: this.kind, t: this.game.t, way: say }); this.go('lock'); } }
    else if (s === 'lock' && this.t >= c.lock + (this.more ?? 0)) this.go('strike');
    else if (s === 'strike') { this.sweep?.(this.t / c.strike); if (this.t >= c.strike) { this.n++; this.land(); } }
    else if (s === 'stay' && this.t >= c.stay) this.go('leave');
    else if (s === 'leave' && this.t >= c.leave) { this.go('away'); this.hide?.(); }
    this.move(dt);
  }
  /** Follows you before the lock. Tools override it: where you will be, where you were. */
  aim(dt) { const b = this.game.ball.p, k = 1 - Math.exp(-dt * 5); if (this.fixed) this.target.set(this.fixed.x, 0, this.fixed.z); else { this.target.x += (b.x - this.target.x) * k; this.target.z += (b.z - this.target.z) * k; } }
  /** The strike has arrived: hit or miss. */
  land() { const b = this.game.ball, got = !b.held && !b.safe && inside(this.area, b.p.x, b.p.z) && b.p.y < (this.reach ?? 9) && !this.game.solid.blocks(this); const saved = got && this.game.hurt(this); this.go(got && !saved ? 'carry' : 'stay'); this.game.struck(this, got && !saved, outside(this.area, b.p.x, b.p.z)); }
  /** Override: { x, z, a, w, l } now, from this.target. */
  shape() { return { x: this.target.x, z: this.target.z, a: 0, w: 4, l: 4 }; }
  /** Override: puts the tool where it belongs for state and t. */
  move() {}
  /** Holds the meatball after a catch. t: seconds since. Override for its own grip; must set ball.p and ball.q. */
  grip(dt, t) { const b = this.game.ball; b.p.copy(this.p).add(V(0, 1.2, 0)); void t; }
}

/** Tries the ways out before a lock, with the real way you roll, and refuses a strike that nobody could escape. */
export class Judge {
  constructor(game) { this.game = game; this.g = blank(); this.spare = .30; }
  /** Rolls a thought meatball: from here, for T seconds, pushing (dx, dz) after wait seconds. */
  roll(dx, dz, wait, T, seen) { const { ball, ground } = this.game, g = this.g; let x = ball.p.x, z = ball.p.z, vx = ball.v.x, vz = ball.v.z; const h = 1 / 30, y = ball.p.y - ball.R; for (let t = 0; t < T; t += h) { ground.at(x, z, y + .4, g); const go = t >= wait ? 34 : 0, sp = Math.hypot(vx, vz), k = Math.exp(-(.62 + g.quad * sp + g.drag + 3.4 * Math.min(1, g.wet / .42)) * h); vx = (vx + dx * go * h) * k; vz = (vz + dz * go * h) * k; x += vx * h; z += vz * h; { const q = this.game.limit(x, z); x = q[0]; z = q[1]; TP.set(x, y + this.game.ball.R, z); TV.set(vx, 0, vz); this.game.ground.push(TP, TV, this.game.ball.R); x = TP.x; z = TP.z; vx = TV.x; vz = TV.z; } seen?.(x, z, t); } return [x, z]; }
  /** Is there a direction that gets you out in time, and not under somebody else's strike? Returns it as an angle, or null. */
  fair(d) { const T = d.cfg.lock + d.cfg.strike, others = this.game.diners.filter((o) => o !== d && (o.state === 'lock' || o.state === 'strike')); let best = null, far = -99; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI * 2, still = i === 8, [x, z] = this.roll(still ? 0 : Math.cos(a), still ? 0 : Math.sin(a), this.spare, T); if (inside(d.area, x, z) || others.some((o) => inside(o.area, x, z))) continue; const m = Math.min(6, outside(d.area, x, z)) + (still ? 0 : Math.sin(a) * (this.game.place?.onward ?? 0)); if (m > far) { far = m; best = still ? 'stay' : a; } } return best; }
}

/** Two strikes that cross within a third of a second lock together. Returns the pair or null. */
export function clash(diners) { for (let i = 0; i < diners.length; i++) for (let j = i + 1; j < diners.length; j++) { const a = diners[i], b = diners[j]; if (a.state !== 'strike' && a.state !== 'stay' || b.state !== 'strike' && b.state !== 'stay' || a.n === a.clashed && b.n === b.clashed) continue; if (a.state === 'strike' && a.t < a.cfg.strike * .72 || b.state === 'strike' && b.t < b.cfg.strike * .72) continue; /* they have to come down first: one must see steel meet steel */ if (a.cfg.noClash || b.cfg.noClash || a.t > .35 && a.state === 'stay' || b.t > .35 && b.state === 'stay') continue; if (Math.hypot(a.area.x - b.area.x, a.area.z - b.area.z) < 5) { a.clashed = a.n; b.clashed = b.n; return [a, b]; } } return null; }

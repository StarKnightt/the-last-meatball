// The open table between the plates. Nothing hunts you here for a while: parmesan falls like snow, somebody rolls beside you, a loaf is the bridge.
import * as THREE from 'three';
import { Place } from './place.js';
import { THINGS } from '../world/things.js';
import { TableTop } from '../world/things-water.js';
import { Glass } from '../world/things-glass.js';
import { Parmesan, baguette, crumbs, loaf, mill, tomato } from '../world/things-food.js';
import { Twin } from '../world/things-twin.js';
import { Stains } from '../world/stains.js';
import { spine } from '../world/fork.js';
import { TABLE, plank } from '../game/ground.js';
import { clamp, mix, smooth, rng } from '../core/gl.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** The whole table top, one piece of wood from the first plate to the last. It belongs to the first crossing. */
export class Wood extends Place {
  constructor(game) {
    super(game, 'wood', 'noon'); this.mid.set(0, 0, -56); this.camera = { back: 11.6, up: 4.3, ahead: 3 }; this.stains = new Stains(game.view.r, -22, -96, 22, -14, 12);
    // the whole table top is one sheet: near the first plate it lies a hair over the old one
    const top = new THREE.PlaneGeometry(136, 422, 1, 1); top.rotateX(-Math.PI / 2); top.translate(6, 0, -165); this.top = this.stains.on(this.add('top', new TableTop(game.view.r, top), 'top main')); this.top.pose(0, TABLE, 0);
    // what stands next to the way. From the first plate it is far away and out of focus, here you pass it
    const stand = (n, s, x, z, a = 0, y = 0) => { this.add(n, s, /glass|bottle/.test(n) ? 'refl main' : 'shadow top refl main').pose(x, TABLE + y, z, 0, a, 0); s.home = [x, y, z, a]; return s; }; this.standing = THINGS.filter(([k]) => k !== 'pot').map(([k, x, z, s, a], i) => stand(k + i, k === 'bread' ? loaf(s * 2.3) : k === 'mill' ? mill() : k === 'tomato' ? tomato(s, a + 1) : new Glass(k), x, z, k === 'bread' ? a + 1.35 : 0, k === 'bread' ? -.12 : 0)); for (const s of this.standing) if (s.fill) s.fill(TABLE + (s.u.uLiquid && s.home[2] === -34 ? 9.4 : 12.2));
    // half a baguette, from the wood up to the rim of the next plate
    this.a = [0, TABLE + .05, -58.5]; this.b = [0, 2.75, -93.5]; this.loaf = this.add('loaf', baguette(this.a, this.b, 5.6, .9), 'shadow top refl main'); const [, ya, za] = this.a, [, yb, zb] = this.b; this.bridge = (x, z, y, o) => { const t = (z - za) / (zb - za); if (t < 0 || t > 1) return false; const w = mix(3.7, 2.8, smooth(0, .16, t)), q = Math.abs(x) / w; if (q > 1) return false; const e = Math.max(0, (q - .78) / .22); o.y = ya + (yb - ya) * t + .16 * Math.min(q, .78) ** 2 - .8 * e * e * smooth(.04, .25, t); o.kind = 'bread'; o.drag = .15; return true; }; /* a shallow trough: it keeps you in the middle */ void plank;
    // whole loaves across the table, left and right of the next plate, from its rim to the edge: nobody rolls past it
    const flat = Math.atan((this.b[1] - this.a[1]) / 35), mid = new THREE.Matrix4().makeTranslation(0, -(this.a[1] + this.b[1]) / 2, 76); this.rolls = [[34.6, -104.6, .05], [58.4, -108.4, -.06], [-34.8, -105.4, -.05], [-46.2, -99.6, .06]].map(([x, z, a], i) => { const s = this.add('roll' + i, baguette(this.a, this.b, 5.6, .9), 'shadow top refl main'); s.M.makeTranslation(x, TABLE + 2.75, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 + a)).multiply(new THREE.Matrix4().makeRotationX(-flat)).multiply(mid); return { x, z, a }; });
    this.add('crumbs', crumbs([[-19, -29, 9, 60], [-30, -40, 9, 30], [0, -62, 6.5, 70], [0, -75, 7.5, 50], [0, -88, 7, 34]]), 'main top shadow');
    // parmesan: a drift on the wood, and flakes in the air
    const bump = (x, z) => .9 * Math.exp(-((x / 6.4) ** 4)) * Math.exp(-((z / 7.4) ** 4)) * (1 + .22 * Math.sin(x * 1.3 + z) + .14 * Math.sin(z * 2.1 - x)); this.bump = bump; this.sx = 1.5; this.sz = -39; this.cheese = new Parmesan(this.sx, this.sz, bump); this.add('drift', this.cheese.bed, 'shadow top main'); this.cheese.parts.forEach((p, i) => this.add('shreds' + i, p, 'shadow top main')); this.add('snow', this.cheese.air, 'main top shadow');
    // the other one: made of the same meat as you
    this.friend = this.add('friend', new Twin(game.view.r, game.ball), 'shadow top refl main vel'); this.friend.seen = false;
    this.solids = [{ kind: 'cyl', x: 12.5, z: -34, r: 3.4, y1: 12 }, { kind: 'cyl', x: -9, z: -52, r: 2.5, y1: 17 }, { kind: 'cyl', x: 38, z: -40, r: 5.3, y1: 16 }, { kind: 'cyl', x: 27, z: -27, r: 2.9, y1: 5 }, { kind: 'cyl', x: 31.5, z: -30.5, r: 3.2, y1: 5 }, { kind: 'cyl', x: 26.5, z: -32.6, r: 2.8, y1: 5 }, ...this.rolls.map((s) => ({ kind: 'box', x: s.x, z: s.z, a: -s.a, hx: 17.2, hz: 3.1, y1: 1.6, bounce: .2 })), { kind: 'cyl', x: 24, z: -47, r: 3.6, y1: 20 }, { kind: 'box', x: 0, z: -80, a: 0, hx: 2.9, hz: 13, y1: .1, bounce: .1 }, { kind: 'box', x: -21, z: -33, a: -.5, hx: 9, hz: 5, y1: 7 }, { kind: 'box', x: -33, z: -44, a: .35, hx: 9, hz: 5, y1: 7 }]; for (const s of this.solids) game.solids.push(s);
    this.lure = null;
  }
  reset(done) { super.reset(); this.farLook = 0; this.stains.reset(); this.f = null; this.focus = 0; this.spurt = rng(23); this.taken = !!done; this.idle = 0; this.see(this.friend, false); this.powder = 0; this.cheese.reset(); this.sync(); }
  enter() { this.t = 0; for (const s of this.solids) s.off = false; } leave() { for (const s of this.solids) s.off = true; }
  /** Only the loaf and the parmesan: the wood itself is everywhere (game/ground.js). */
  ground(x, z, y, o) { if (this.bridge(x, z, y, o) && y > o.y - .8) return true; o.drag = 0; const h = this.bump(x - this.sx, z - this.sz); if (h <= .06) return false; o.y = TABLE + h * .35; o.wet = h * .42; o.kind = 'snow'; return true; }
  limit(x, z) { if (z < -88 && this.game.ball.p.y > 1.6) x = clamp(x, -1.9, 1.9); return [x, z]; }
  step(dt) {
    super.step(dt); const g = this.game, b = g.ball; if (g.place !== this) return; const o = g.under; if (!b.held) this.cheese.plough(b); if (o.kind === 'snow' && !b.held) { this.powder += Math.hypot(b.v.x, b.v.z) * dt; if (this.powder > 5.5 && !b.armour) g.armour(); if (this.powder % .5 < .03 && Math.hypot(b.v.x, b.v.z) > 3) g.sound.play('pat', { g: .12, r: 1.6, gap: .05, vary: .4 }); }
    // it comes from the side, overtakes you and rolls ahead, in the middle of the picture. A hard shade falls on it, it stops, and then
    if (!this.taken && !this.f && b.p.z < -19.2 && b.p.z > -44) { const s = b.p.x > 5 ? -1 : 1; /* the pepper mill stands on the left */ this.f = { p: V(b.p.x + s * 13.2, TABLE + 1.6, b.p.z - 5.5), v: V(-s * 13, 0, -19), q: new THREE.Quaternion(), t: 0, side: s }; const G = g.who.greedy, f = this.f; if (G.state === 'away') { G.reset(); G.fixed = f.p; G.target.set(f.p.x, 0, f.p.z); G.go('come'); G.t = .30; Object.assign(G.cfg, { stay: .34, show: .45 }); } }
    this.focus += ((this.f?.fear ? clamp(b.p.z - this.f.p.z - 2, 0, 14) * .8 : 0) - this.focus) * (1 - Math.exp(-dt * 6)); /* the lens looks at it too */
    const f = this.f; if (f) { f.t += dt; this.see(this.friend, true); const G = g.who.greedy, mine = G.fixed === f.p; if (!f.gone) {
        const shade = mine && (G.state === 'lock' || G.state === 'strike'); if (mine && G.state === 'come') { /* the fork finds it */ const k = 1 - Math.exp(-dt * 9); G.p.x += (f.p.x - 4 - G.p.x) * k; G.p.z += (f.p.z - 6 - G.p.z) * k; }
        const tx = shade ? G.target.x : clamp(b.p.x + f.side * mix(5.6, 4.5, smooth(.3, 1.2, f.t)), -6.4, 6.4), tz = shade ? G.target.z : Math.max(-55.4, b.p.z - mix(7, 13.5, smooth(0, .8, f.t))), K = shade ? 150 : 26, D = shade ? 22 : 7.5, vz = shade ? 0 : Math.min(0, b.v.z), most = shade ? 420 : 74;
        f.v.x += clamp((tx - f.p.x) * K - f.v.x * D, -most, most) * dt; f.v.z += clamp((tz - f.p.z) * K - (f.v.z - vz) * D, -most, most) * dt; { const dx = f.p.x - b.p.x, dz = f.p.z - b.p.z, d = Math.hypot(dx, dz) || 1; if (d < 3.4 && !b.held) { const k = (3.4 - d) / d; f.p.x += dx * k * .5; f.p.z += dz * k * .5; } }
        f.p.x += f.v.x * dt; f.p.z += f.v.z * dt; f.p.y = TABLE + 1.615 + clamp(b.reach(DOWN.set(0, -1, 0).applyQuaternion(TURN.copy(f.q).invert())) * 1.6, -.24, .14) + (shade ? .035 * Math.sin(f.t * 61) : 0); const w = V(f.v.z / 1.6, 0, -f.v.x / 1.6), a = w.length() * dt; if (a > 1e-6) f.q.premultiply(new THREE.Quaternion().setFromAxisAngle(w.normalize(), a));
        if (shade && !f.fear) { f.fear = true; g.slowTo = .55; g.slowFor = .95; } if (mine && G.state !== 'come' && G.state !== 'show') b.safe = Math.max(b.safe, .12); /* this one is not for you */
        if (mine && (G.state === 'strike' && G.t > G.cfg.strike * .8 || G.state === 'stay')) { f.gone = true; f.at = G; f.k = 0; f.q0 = G.body.turn().invert().multiply(f.q); f.off = f.p.clone().applyMatrix4(G.body.M.clone().invert()); G.fixed = null; G.row = 2; g.mourn(); g.slowTo = .34; g.slowFor = 1.9; this.taken = true; for (let i = 0; i < 26; i++) { const R = this.spurt, a = R() * 6.283, s = 8 + 26 * R(); g.splash.add(f.p.x + Math.cos(a) * 1.2, f.p.y + .4 * R(), f.p.z + Math.sin(a) * 1.2, Math.cos(a) * s, 12 + 40 * R(), Math.sin(a) * s, .035 + .085 * R() ** 2); } } else if (this.taken === false && !mine && f.t > 6) { this.taken = true; this.see(this.friend, false); this.f = null; return; } }
      else { f.k = Math.min(1, f.k + dt * 12); f.p.copy(f.off).lerp(HELD, f.k).applyMatrix4(f.at.body.M); f.q.copy(f.at.body.turn()).multiply(f.q0); if (f.at.state === 'away') { this.see(this.friend, false); this.f = null; } } this.friend.place(f.p, f.q); }
    if (b.p.z < -94.2 && b.p.y > 2.5) g.arrive(2); if (g.mode === 'play' && this.t > 14) g.press('greedy', 4);
  }
  gotOn() { return -this.game.ball.p.z / 3; }
  sync(dt = 0) {
    if (!this.on) return; const g = this.game, y = g.shakeT?.y ?? 0, show = g.at < 2 || g.mode !== 'play', back = g.at < 4 || g.mode !== 'play'; if (show !== this.heap || back !== this.back) { this.heap = show; this.back = back; const heap = [this.cheese.bed, this.cheese.air, ...this.cheese.parts]; for (const s of this.things) if (s !== this.top && s !== this.friend) this.see(s, heap.includes(s) ? show : back); } /* what lies behind you costs nothing, until you are lifted and look back */ if (Math.abs(g.ball.p.z - this.sz) < 60 || g.at === 0) this.cheese.fall(dt, this.t); this.friend.remember();
    // the glaze of the first plate must not mirror what stands behind it (its look is finished); and everything jumps a little when the table is hit
    /* and glass and oil keep their first look until you are on the wood */ this.farLook = g.at === 0 ? 1 : Math.max(0, (this.farLook ?? 0) - dt * .9); { /* the chairs: in the first picture bars far away, then real ones on both sides; they melt away again before the table itself is no longer drawn (at the river) */ const u = g.table.u, far = this.game.places?.[2]; u.uPost.value = g.mode !== 'play' ? 1 : g.at === 0 ? smooth(2.6, 5.2, g.t) : 1; /* and they stay (table.js) */ void far; u.uBars.value = g.at === 0 && g.mode === 'play' ? 1 - u.uPost.value : 0; const m = g.places?.[0]?.mat; if (m && m.u.uStain.value !== this.stains.uv) { this.stains.on(m); m.u.uStain.value = this.stains.uv; } } for (const s of this.standing) { if (s.u.uFar) s.u.uFar.value = this.farLook; if (g.at === 0) s.part.where?.delete('refl'); else s.part.where?.add('refl'); if (y !== this.jump) { const [hx, hy, hz, a] = s.home; s.pose(hx, TABLE + hy + y * (1 + .6 * Math.sin(hx * .21)), hz, 0, a, 0); } } this.jump = y;
  }
  way() { const b = this.game.ball.p; if (b.z > -33) return { x: 1.5, z: -38 }; if (b.z > -45) return { x: 2, z: -50 }; if (b.y < 1.2 && b.z < -62) return { x: Math.sign(b.x || 1) * 6.5, z: Math.abs(b.x) < 5 ? b.z : -55 }; if (b.z > -57.4 && Math.abs(b.x) > .9 || b.y < 1.2 && b.z < -59 && Math.abs(b.x) > 1.6) return { x: b.z < -59 ? b.x : 0, z: -56 }; return { x: 0, z: -99 }; }
}
const HELD = V(0, spine(1.5)[0] + .70, spine(1.5)[1]), DOWN = V(), TURN = new THREE.Quaternion(); // it stands on its own lumps, like you

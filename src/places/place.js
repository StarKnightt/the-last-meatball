// One place along the way. It brings its own things to look at, its own ground, and says who is hungry there.
import * as THREE from 'three';

/** The daylight goes one step lower and warmer with every plate. sun: where it comes from, col: its colour, fill: soft light, tint: colour of the room, fade and exp: the film. */
export const MOODS = {
  noon: { sun: [-.07, .755, -.65], col: [2.75, 2.38, 1.86], fill: .39, tint: [1, 1, 1], exp: .80 },
  warm: { sun: [-.60, .62, -.50], col: [3.05, 2.22, 1.42], fill: .36, tint: [1.0, .95, .87], exp: .80 },
  late: { sun: [-.34, .50, -.80], col: [3.1, 2.08, 1.20], fill: .35, tint: [1.0, .92, .80], exp: .80 },
  gold: { sun: [-.42, .40, -.82], col: [2.95, 1.72, .86], fill: .30, tint: [1.0, .80, .58], exp: .80 },
  low: { sun: [-.62, .29, .66], col: [3.9, 2.50, 1.36], fill: .27, tint: [.72, .83, 1.04], exp: .84 },
  shade: { sun: [.10, .26, -.96], col: [6.6, 4.1, 2.0], fill: .38, tint: [.54, .75, 1.12], exp: 1.06 },
  garden: { sun: [-.466, .3635, -.807], col: [5.4, 4.05, 2.35], fill: .52, tint: [1, 1, 1], exp: .76 },
};
export class Place {
  constructor(game, name, mood) { this.game = game; this.name = name; this.mood = mood; this.things = []; this.on = false; this.t = 0; this.mid = new THREE.Vector3(); this.cast = []; this.lure = null; this.count = 0; this.need = 0; this.stains = null; this.shakes = 1; this.camera = { back: 11.2, up: 3.85, ahead: 2.4 }; }
  /** Adds a Stuff, or anything with mesh and mats. */
  add(name, s, where = 'shadow top refl main') { s.part = this.game.view.add(this.name + '.' + name, s.mesh, s.mats, where); s.part.off = true; s.seen = true; this.things.push(s); return s; }
  see(s, yes) { s.seen = yes; if (s.part) s.part.off = !yes || !this.on; }
  show(on) { this.on = on; for (const s of this.things) s.part.off = !on || !s.seen; }
  /** ground(x, z, y, o): fills o if this place has a floor there. */
  ground() { return false; }
  /** Where the middle of the meatball can be while this place is alive: [x, z]. */
  limit(x, z) { return [x, z]; }
  reset() { this.t = 0; this.count = 0; }
  enter() {} leave() {} step(dt) { this.t += dt; } sync() {} struck() {}
  /** A number that grows whenever you get on here. If it stands still for ten seconds, help(n) is called: the place shows by itself what to do. */
  gotOn() { return this.count * 10; }
  help() {}
  /** The next point the finisher bot rolls to. */
  way() { return this.lure ?? this.mid; }
}

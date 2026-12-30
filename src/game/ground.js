// What you can stand on, bump into and get stuck in, all along the table. Every place brings its own piece; this file asks them all.
// A piece of ground is a function (x, z, y, o): it fills o and returns true if it has something under (x, z). y is how high the one who asks is.
export const TABLE = -.95;                                                         // height of the bare wood, cm
/** The table as it is drawn (world/table.js, places/wood.js, places/run.js). Every point of it carries you, whatever place you are in: what you see is what you stand on. Beyond these edges there is nothing. */
export const TOP = { x0: -62, x1: 74, z0: 46, z1: -462 };
export const onTable = (x, z) => x >= TOP.x0 && x <= TOP.x1 && z <= TOP.z0 && z >= TOP.z1;
/** y height; drag and quad: how much it brakes (linear, with speed); wet: depth of sauce or mash; fx, fz: it carries you along; kind: for sounds and tracks */
export const blank = () => ({ y: -1e9, drag: 0, quad: .054, wet: 0, fx: 0, fz: 0, kind: 'none' });
const A = blank(), B = blank(), C = blank(), CLIMB = .75;

export class Ground {
  constructor() { this.parts = []; this.solids = []; }
  clear() { this.parts.length = 0; this.solids.length = 0; }
  /** The highest floor that is not a wall for somebody whose lowest point is at y. */
  at(x, z, y, o) { let over = 1e9; o.y = -1e9; o.drag = 0; o.quad = .054; o.wet = 0; o.fx = 0; o.fz = 0; o.kind = 'none'; for (const f of this.parts) { A.drag = 0; A.quad = .054; A.wet = 0; A.fx = 0; A.fz = 0; A.kind = 'wood'; A.y = -1e9; if (!f(x, z, y, A)) continue; if (A.y <= y + CLIMB) { if (A.y > o.y) Object.assign(o, A); } else if (o.y < -1e8 && A.y < y + 4 && A.y < over) { over = A.y; Object.assign(C, A); } } if (o.y < -1e8 && over < 1e8) Object.assign(o, C); if (o.y < -1e8 && y > TABLE - 2.2 && onTable(x, z)) { o.y = TABLE; o.kind = 'wood'; o.drag = 0; o.quad = .054; o.wet = o.fx = o.fz = 0; } return o; }
  height(x, z, y = 1e3) { return this.at(x, z, y, B).y; }
  /** How steep it is: change of height per cm, in x and z. */
  slope(x, z, y, out) { const e = .14, a = this.height(x + e, z, y), b = this.height(x - e, z, y), c = this.height(x, z + e, y), d = this.height(x, z - e, y), m = (v) => (v < -1e8 ? 0 : Math.max(-3, Math.min(3, v))); out[0] = a < -1e8 || b < -1e8 ? 0 : m((a - b) / (2 * e)); out[1] = c < -1e8 || d < -1e8 ? 0 : m((c - d) / (2 * e)); return out; }
  /** Pushes a ball (p, v, R) out of everything solid. Solids: { kind: 'cyl', x, z, r } or { kind: 'box', x, z, a, hx, hz }, with y0, y1, bounce, on() and touch(speed, nx, nz). Returns the hardest knock. */
  push(p, v, R) {
    let knock = 0; for (const s of this.solids) { if (s.off || s.skip?.(p) || p.y - R * .7 > (s.y1 ?? 1e3) || p.y + R * .7 < (s.y0 ?? -1e3)) continue; let nx, nz, gap; const dx = p.x - s.x, dz = p.z - s.z;
      if (s.kind === 'cyl') { const l = Math.hypot(dx, dz) || 1e-4; gap = l - s.r - R; nx = dx / l; nz = dz / l; }
      else { const c = Math.cos(s.a ?? 0), n = Math.sin(s.a ?? 0), u = dx * c + dz * n, w = -dx * n + dz * c, qx = Math.max(-s.hx, Math.min(s.hx, u)), qz = Math.max(-s.hz, Math.min(s.hz, w)); let ex = u - qx, ez = w - qz, l = Math.hypot(ex, ez); if (l < 1e-5) { const ox = s.hx - Math.abs(u), oz = s.hz - Math.abs(w); if (ox < oz) { ex = Math.sign(u) || 1; ez = 0; gap = -ox - R; } else { ex = 0; ez = Math.sign(w) || 1; gap = -oz - R; } } else { ex /= l; ez /= l; gap = l - R; } nx = ex * c - ez * n; nz = ex * n + ez * c; }
      if (gap >= 0) continue; p.x -= nx * gap; p.z -= nz * gap; const vn = (v.x - (s.vx ?? 0)) * nx + (v.z - (s.vz ?? 0)) * nz; if (vn < 0) { const k = vn * (1 + (s.bounce ?? .25)); v.x -= nx * k; v.z -= nz * k; if (-vn > knock) knock = -vn; s.touch?.(-vn, nx, nz); } }
    return knock;
  }
}
/** A straight bridge or ramp from a to b ([x, y, z] each), w wide, rounded across. Returns a piece of ground. */
export function plank(a, b, w, kind = 'bread', more = {}) { const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz, L = Math.sqrt(L2); return (x, z, y, o) => { const t = ((x - a[0]) * dx + (z - a[2]) * dz) / L2; if (t < 0 || t > 1) return false; const s = ((x - a[0]) * -dz + (z - a[2]) * dx) / L; if (Math.abs(s) > w / 2) return false; const q = s / (w / 2); o.y = a[1] + (b[1] - a[1]) * t - (more.round ?? .25) * q * q * q * q; o.kind = kind; o.drag = more.drag ?? 0; return true; }; }


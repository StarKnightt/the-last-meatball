// The second crossing: the blade that is a bridge and a mirror, and the folded cloth that leads up to the pizza board.
import * as THREE from 'three';
import { Thing } from './things.js';
import { STEEL, sheet, join } from './stuff.js';
import { knife } from './tools.js';
import { LINEN, linen } from './things-cloth.js';
import { smooth, mix, clamp } from '../core/gl.js';

/** The knife of the last plate, lying flat: polished, scratched by use, with a few drops on it. top: how high its upper side is over the table. */
export function mirrorKnife() {
  const g = knife().mesh.geometry; return new Thing(g, STEEL + /* glsl */`uniform float uRise; void main(){ if (uView == 2 && vW.y < uFloor) discard; vec3 v = normalize(uEye - vW), n = normalize(vN); if (dot(n, v) < 0.) n = -n; vec3 ng = n, p = vL; float sh = sunlight(vW, ng), flat_ = smoothstep(.93, .985, abs(ng.y)) * step(-11.9, p.z);
    float s1 = vnoise(vec3(p.z * 1.2, p.y * 42., 1.)), s2 = vnoise(vec3(p.z * .7 + p.y * 3., p.y * 90., 5.)), sc = 0.; for (int i = 0; i < 3; i++) { float a = .25 + float(i) * .9; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.zy; float l = abs(fract(q.y * (1.7 + float(i)) + .4 * vnoise(vec3(q.x * .15, float(i), 1.))) - .5); sc += smoothstep(.012, .0, l) * smoothstep(.1, .5, vnoise(vec3(q * vec2(.35, 1.7), 3. + float(i)))); }
    float smear = smoothstep(.0, .5, fbm(vec3(p.z * .35, p.y * .8, 4.), 4)); n = normalize(n + (.0028 * s1 + .0018 * s2) * vec3(1., 0., .2) + .012 * vec3(vnoise(p * .55), 0., vnoise(p * .55 + 5.)) * flat_);
    // drops of river water
    vec2 cq = floor(p.zy / .62); vec3 h = h33(vec3(cq + 60., 2.)); vec2 o = p.zy / .62 - cq - .3 - .4 * h.xy; float R = .07 + .22 * pow(fract(h.z * 19.), 2.), dr = R - length(o) * (1. + .12 * sin(h.x * 40. + atan(o.y, o.x) * 2.)); bool drop = h.z > .84 && dr > 0. && flat_ > .5; if (drop) { vec2 e = o / R; e *= .35 + .65 * dot(e, e); n = normalize(n + vec3(-e.y * .8, 0., e.x * .8)); }
    float rough = drop ? .03 : .045 + .10 * smear + .06 * sc; vec3 c = steel(vW, n, v, mix(.12, rough, flat_), sh);
    if (flat_ > 0. && uView != 1) { vec3 r = reflect(-v, n); r = normalize(r + vec3(-.27, .03, 0.)); vec3 sky = mirror(r, rough) / uTint; float l = max(sky.r, max(sky.g, sky.b)); /* the window is ten times as bright as the wall */ sky = mix(sky * .92, pow(sky / 10.5, vec3(1.25, 1.06, .92)) * 1.18, smoothstep(1.3, 3.2, l)); vec4 k = vec4(0.); if (uView == 0) { vec2 q = gl_FragCoord.xy / uScreen; q.x = 1. - q.x; float d = length(uEye - vW); q += vec2(-(n.x - ng.x), (n.z - ng.z) * .7) * .5 - vec2(0., uRise / (.477 * d)); k = textureLod(tRefl, clamp(q, .002, .998), 1. + smear * 1.6); }
      vec3 m = mix(sky, k.rgb, smoothstep(.004, .02, k.a)); vec3 F0 = vec3(.80, .79, .765); m *= F0 + (1. - F0) * pow(1. - max(dot(n, v), 0.), 5.); m += (uSunCol * max(uSun.y, 0.) * sh + around(vW, ng)) * (.012 + .030 * smear + .10 * sc); c = mix(c, m, flat_); }
    o_col = vec4(min(c, vec3(14.)), .25); }`, { uRise: { value: .55 } });
}

/** A folded cloth, w wide, whose top runs from the table (y0 at z0) up onto the board (y1 at z1) and a little further. */
export function runner(w, z0, z1, y0, y1) {
  const L = Math.abs(z1 - z0), over = 1.7, top = (x, z) => { const t = clamp((z0 - z) / L); return mix(y0, y1, t); }, wob = (z) => .16 * Math.sin(z * .9) + .08 * Math.sin(z * 2.3 + 1);
  const layer = (dy, dx, dz, k) => sheet(110, 60, (u, v) => { const a = (u - .5) * 2, q = v, z = z0 + .55 + dz - q * (L + over + .55 + dz), side = Math.max(0, Math.abs(a) - .955) / .045, near = Math.max(0, .05 - q) / .05, x = a * (w / 2 + dx) + wob(z + k * 3) * Math.abs(a) ** 3 * Math.sign(a), lie = top(x, z) + .02 + dy, wr = (.030 * Math.sin(x * .8 + z * .5 + k) * Math.sin(z * 1.1 + x * .23) + .02 * Math.sin(x * 2.3 - z)) * (1 - .8 * smooth(.85, .5, Math.abs(a))) , r = Math.sqrt(Math.max(0, 1 - side * side)) * Math.sqrt(Math.max(0, 1 - near * near)); const floor = Math.max(-.95, z < z1 ? 0 : -9); return [x, Math.max(floor + .01, lie + wr - (1 - r) * (.14 + Math.max(0, (z < z1 ? 0 : 0)))), z]; }, true);
  const cut = (g, k) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + w / 2 + 1.1 + k * .2; uv[i * 2 + 1] = (z0 + .55 - p.getZ(i)) + 1.0; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
  const A = cut(layer(0, 0, 0, 0), 0), B = cut(layer(-.13, .35, .4, 1), 1), n = A.attributes.uv.count, m = B.attributes.uv.count, uv = new Float32Array((n + m) * 2); uv.set(A.attributes.uv.array); uv.set(B.attributes.uv.array, n * 2); const g = join([A, B]); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return new Thing(g, LINEN + /* glsl */`void main(){ if (uView == 2 && vW.y < uFloor) discard; vec3 v = normalize(uEye - vW), ng = normalize(vN); if (dot(ng, v) < 0.) ng = -ng; vec3 t; float th; vec3 c = weave(vU, vec2(${(w + 2.4).toFixed(1)}, 40.), t, th); float far = smoothstep(.10, .02, length(fwidth(vU))); vec3 n = bent(ng, t, vU, .9 * far); n = normalize(n + .05 * vec3(vnoise(vW * 1.4), 0., vnoise(vW * 1.4 + 5.))); Skin s; s.p = vW; s.v = v; s.ng = ng; s.n = dot(n, v) < .02 ? normalize(n + v * (.04 - dot(n, v))) : n; s.base = c; s.rough = .92; s.f0 = .035; s.wet = .10; s.sss = vec3(.16, .13, .09); s.ao = mix(.5, 1., smoothstep(-.1, .25, ng.y)) * mix(1., ballShade(vW, ng), .8); o_col = lit(s, sunlight(vW + ng * .03, ng)); }`, linen());
}
void clamp;

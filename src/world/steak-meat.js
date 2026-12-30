// The steak: one bare shape, one baked skin (how high the crust stands, how dark it is, where there is fat, where it is wet) and one baked cut face.
// Every piece is the same geometry laid between two cuts (uFrom, uTo), so a cut can be anywhere and the pieces always fit together.
import * as THREE from 'three';
import { G, pass, target, duo, rng } from '../core/gl.js';
import { LIGHT, U } from '../core/light.js';
import { NOISE } from '../core/noise.js';

export const PLATE = /* glsl */`float plateY(float r){ float e = max(r - 13.2, 0.); return .0018 * r * r + 1.42 * smoothstep(10.10, 13.6, r) + .030 * e * e; }\n`;
// x along the steak (-13..13), a round it: 0 looks at the camera, pi / 2 is the top. The underside is left open.
const A0 = .95, SPA = Math.PI + 2 * A0;
const SHAPE = PLATE + /* glsl */`
const float A0 = ${A0.toFixed(4)}, SPA = ${SPA.toFixed(5)}, NN = 4.4;
vec2 sizeOf(float x){ float q = max(0., abs(x) - 10.6) / 2.4, e = sqrt(max(0., 1. - q * q)); return vec2(3. * (1. + .040 * sin(x * .8 + 1.) + .022 * sin(x * 2.1 + .5)) * pow(e, .8), 3.02 * (1. - .075 * sin(x * .5 + 2.) + .02 * sin(x * 1.7)) * (.50 + .50 * e)); }
vec3 body(float x, float a){ float c = cos(a), s = sin(a), r = pow(pow(abs(c) + 1e-4, NN) + pow(abs(s) + 1e-4, NN), -1. / NN), y = .5 + .5 * s * r; vec2 S = sizeOf(x); float z = -4. + c * r * S.x * (1. - .05 * y); return vec3(x, mix(plateY(length(vec2(x, z))), plateY(length(vec2(x, -3.4))), y) + y * S.y - .05, z); }
float aAt(float x, float z){ float q = clamp((z + 4.) / sizeOf(x).x, -.97, .97); return atan(pow(1. - pow(abs(q), NN), 1. / NN), q); }
vec2 uvAt(float x, float a){ return vec2((x + 13.) / 26., (a + A0) / SPA); }
`;

const SKIN = NOISE + SHAPE + /* glsl */`
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0., 1.)); }
void main(){
  float x = vUv.x * 26. - 13., a = vUv.y * SPA - A0; vec3 p = body(x, a), w = p + .22 * vec3(vnoise(p * 1.1), vnoise(p * 1.1 + 7.), vnoise(p * 1.1 + 13.)) + .05 * vec3(vnoise(p * 4.3), vnoise(p * 4.3 + 7.), vnoise(p * 4.3 + 13.));
  float sa = sin(a), top = smoothstep(.62, .93, sa), front = smoothstep(.55, .95, cos(a)), wall = 1. - top, yy = clamp((p.y - plateY(length(p.xz))) / 3., 0., 1.);
  // muscles that press against each other, with seams between them
  vec3 m = worley(vec3(w.x * .23, w.y * .30, w.z * .33) + 5.); float seam = smoothstep(.12, .0, m.y - m.x) * smoothstep(-.25, .3, vnoise(p * .5 + 40.));
  float h = .20 * fbm(w * .38 + 3., 3) + .10 * vnoise(w * .95 + 11.) - .15 * seam;
  // the crust: lumps, crumbs, fibres that dried and stand up
  vec3 c1 = worley(w * 2.1), c2 = worley(w * 5.2 + 4.), c3 = worley(w * 12. + 8.); float A = 1. - smoothstep(.05, .8, c1.x), B = 1. - smoothstep(.05, .8, c2.x), C = 1. - smoothstep(.05, .75, c3.x), keep = smoothstep(-.3, .35, vnoise(w * .9 + 50.)), rub = fbm(w * 3.1 + 60., 5);
  vec3 f3 = vec3(w.x * 1.3 + w.z * .9, w.y * 7., (w.z - w.x * .35) * 6.); float fib = vnoise(f3) * .6 + vnoise(f3 * vec3(2.2, 2.1, 2.1) + 9.) * .4, frill = 1. - abs(fib);
  float crust = .080 * (A - .5) * (.4 + .6 * keep) + .062 * (B - .5) * (.45 + .8 * smoothstep(-.3, .3, vnoise(w * 2.3))) + .034 * (C - .5) * (.4 + .6 * keep) + .105 * rub + .008 * (frill - .6) + .030 * fbm(w * 11. + 5., 4) + .006 * vnoise(p * 34.);
  // cracks in it, where the juice has pushed through
  vec3 cr = worley(w * vec3(.95, 1.3, 1.1) + .3 * fib + 21.); float open = smoothstep(-.05, .45, vnoise(p * .7 + 31.)), crack = smoothstep(.10, .02, cr.y - cr.x) * open; crust -= .075 * crack;
  // the strip of fat along the front: smooth, blistered, golden
  float fl = .62 + .20 * sin(x * .9 + 1.) + .12 * sin(x * 2.3) + .25 * vnoise(vec3(x * 1.4, 3., 1.)), fc = .52 + .10 * sin(x * .7) , along = smoothstep(-12.6, -10.8, x) * smoothstep(-2.0, -4.6, x) + .85 * smoothstep(3.6, 5.0, x) * smoothstep(10.4, 8.0, x);
  float fat = along * smoothstep(1., .72, abs(yy - fc) / max(.05, fl * .56 * along) + .22 * fbm(w * 1.7, 3)) * step(cos(a), 1.) * smoothstep(-.1, .25, cos(a));
  vec3 bl = worley(p * 3.4 + 2.); float blister = 1. - smoothstep(.0, .62, bl.x);
  h += mix(crust, .055 + .055 * blister * bl.z + .045 * vnoise(p * 1.7) + .35 * crust, fat);
  // how far it has browned: black where the bars of the grill were, dark on the edges, lighter on the wall
  h += .020 * (vnoise(p * 21.) * .6 + vnoise(p * 43.) * .4) * (1. - fat);
  float edge = exp(-pow((sa - .74) / .16, 2.)), q = x * .74 - (p.z + 4.) * .67 + .16 * vnoise(p * .8) + .05 * vnoise(p * 5.), bar = smoothstep(.36, .22, abs(fract(q / 2.35) - .5) * 2.35) * smoothstep(.50, .80, sa) * smoothstep(-.75, -.1, fbm(p * .8 + 70., 3) + .32);
  float ch = mix(.40 + .22 * smoothstep(.5, 1., yy) + .20 * smoothstep(.22, .0, yy), .66, top) + .75 * fbm(w * .75 + 40., 5) + .30 * (B - .45) + .20 * (C - .5) + .35 * rub + .20 * edge - .25 * crack + .42 * smoothstep(.40, .12, c3.x) * (c3.z - .42) + .30 * smoothstep(.36, .14, c2.x) * (c2.z - .5); ch = mix(ch, .30 + .55 * smoothstep(.55, .95, yy) + .55 * fbm(w * 1.6 + 9., 4) + .35 * blister * bl.z, fat); ch = max(ch, bar * (1.02 + .14 * B)); h -= .055 * bar * (1. - .5 * A);
  // the seam by the weak spot: here the juice comes out
  float sx = .12 + .26 * sin(p.y * 1.25 + .4) + .10 * vnoise(vec3(p.y * 2.3, 3., p.z * 1.4)) + .04 * vnoise(p * 6.), sd = abs(x - sx), sw = (.15 + .08 * sin(p.y * 2.1 + 1.)) * smoothstep(-6.2, -3., p.z), slit = smoothstep(sw * 1.5 + .02, sw * .45, sd) * step(.01, sw); h += .09 * exp(-pow((sd - .30) / .16, 2.)) * smoothstep(-6., -3., p.z) - .30 * slit; fat *= smoothstep(.25, .9, sd);
  float wet = clamp(smoothstep(-.12, .38, fbm(w * .62 + 9., 4)) + .5 * seam + .5 * crack, 0., 1.); if (slit > .02) wet = 1. + slit;   // over 1: open and full of juice
  o_col = vec4(h, ch, fat, wet); }
`;

// the cut face, 6.8 cm wide and 3.6 high. r: relief, g: fat between the fibres, b: tone, a: how wet
const CUT = NOISE + /* glsl */`void main(){ vec2 p = vec2(vUv.x * 6.8, vUv.y * 3.6), q = p + .16 * vec2(vnoise(vec3(p * .6, 1.)), vnoise(vec3(p * .6, 7.))) + .022 * vec2(vnoise(vec3(p * 3.1, 2.)), vnoise(vec3(p * 3.1, 8.)));
  float t = -.20 + .10 * vnoise(vec3(p * .35, 4.)); q = mat2(cos(t), sin(t), -sin(t), cos(t)) * q;
  // bundles of fibres, seen a little from the side: long flat cells with torn ends
  vec3 b1 = worley(vec3(q * vec2(.80, 3.1), 1.)), b2 = worley(vec3(q * vec2(1.9, 9.), 4.)), b3 = worley(vec3(q * vec2(5., 24.), 9.)); float e1 = smoothstep(.0, .30, b1.y - b1.x), e2 = smoothstep(.0, .30, b2.y - b2.x), e3 = smoothstep(.0, .35, b3.y - b3.x);
  float fine = vnoise(vec3(q * vec2(5., 40.), 3.)) * .6 + vnoise(vec3(q * vec2(13., 85.), 5.)) * .4, torn = fbm(vec3(q * vec2(1.8, 4.5), 12.), 5), crumb = fbm(vec3(p * 9., 15.), 3);
  float h = .030 * e1 + .013 * e2 + .006 * e3 + .008 * fine + .060 * torn + .014 * crumb;
  float vein = smoothstep(.045, .006, abs(fbm(vec3(q * vec2(.50, 1.1), 21.), 5) + .02)) * smoothstep(-.05, .30, vnoise(vec3(p * .7, 33.))), small = smoothstep(.06, .0, b1.y - b1.x) * smoothstep(.05, .5, vnoise(vec3(p * 1.3, 37.)));
  o_col = vec4(h, clamp(vein + .45 * small, 0., 1.), .5 + .5 * clamp(.30 * (b1.z - .5) + .30 * (b2.z - .5) + .26 * fine + .60 * torn + .30 * crumb - .30 * (1. - e1), -1., 1.), smoothstep(-.25, .3, fbm(vec3(p * 1.1, 51.), 3))); }`;

const VERT = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; in vec4 bit; uniform mat4 uPV, uM; uniform vec4 uFrom, uTo; uniform sampler2D tSkin; out vec3 vL, vW, vX, vA; out vec4 vQ; flat out float vK; out float vS;
${SHAPE}
vec3 across(vec3 u, vec3 v){ vec3 c = cross(u, v); return c / max(length(c), 1e-6); }
vec3 skin(float x, float a, float lod, out vec3 tx, out vec3 ta){ const float e = .02; tx = (body(min(x + e, 12.99), a) - body(max(x - e, -12.99), a)) / (min(x + e, 12.99) - max(x - e, -12.99)); ta = (body(x, a + e) - body(x, a - e)) / (2. * e); vec3 p = body(x, a), n = across(tx, ta); float k = smoothstep(13., 12.6, abs(x)); return p + n * textureLod(tSkin, uvAt(x, a), lod).r * k; }
float cutX(vec4 c, float a){ vec3 p = body(c.x, a); return c.x + c.y * (p.z + 4.) + .035 * sin(p.y * 6. + p.z * 3.) + .02 * sin(p.y * 13. + p.z * 7.); }
void main(){ float k = position.z; vK = k; vS = bit.w; vec3 p, tx = vec3(1., 0., 0.), ta = vec3(0., 0., 1.);
  if (k < .5) { float a = position.y * SPA - A0, x0 = uFrom.w > .5 ? cutX(uFrom, a) : uFrom.x, x1 = uTo.w > .5 ? cutX(uTo, a) : uTo.x, s = position.x; s = mix(s, s * s * (3. - 2. * s), .55); float x = mix(x0, x1, s); p = skin(x, a, 1., tx, ta); vQ = vec4(x, a, 0., 0.); }
  else if (k < 2.5) { vec4 c = k < 1.5 ? uFrom : uTo; float s = k < 1.5 ? -1. : 1., a = position.y * 6.2831853 - A0, x = cutX(c, min(a, SPA - A0)); vec3 r; if (a <= SPA - A0) r = skin(x, a, 1., tx, ta); else { vec3 n1, n2; float x2 = cutX(c, -A0); r = mix(skin(x, SPA - A0, 1., n1, n2), skin(x2, -A0, 1., n1, n2), (a - SPA + A0) / (6.2831853 - SPA)); } vec2 S = sizeOf(c.x); vec3 mid = vec3(c.x, plateY(length(vec2(c.x, -4.))) + S.y * .5, -4.); float q = position.x; p = mix(mid, r, q); p.x = c.x + c.y * (p.z + 4.) + (r.x - (c.x + c.y * (r.z + 4.))) * q + s * .16 * (1. - q * q * q) ; vQ = vec4(p.z, p.y - mid.y, S.x, S.y); vA = vec3(a, 0., 0.); if (c.w < .5) p = mid; ta = vec3(0., 0., s); tx = vec3(0., 1., 0.); vL = p; vX = vec3(s, 0., 0.); vW = (uM * vec4(p, 1.)).xyz; vA = vec3(q, a, x); gl_Position = uPV * vec4(vW, 1.); return; }
  else { float x = position.x, a = aAt(x, position.y); p = skin(x, a, k > 4.5 ? 5. : 1., tx, ta); vec3 n = across(tx, ta); float x0 = uFrom.w > .5 ? cutX(uFrom, a) : -13., x1 = uTo.w > .5 ? cutX(uTo, a) : 13.; vec3 off = bit.xyz; float anchor = k > 4.5 ? 8.6 : x; if (anchor < x0 + .06 || anchor > x1 - .06) off = vec3(1e4); if (k > 4.5) p = p + vec3(0., off.y, 0.); else p += off - n * .015; if (off.x > 1e3) p = vec3(0., -60., 0.); vQ = vec4(x, a, bit.y, bit.w); }
  vL = p; vX = mat3(uM) * tx; vA = mat3(uM) * ta; vW = (uM * vec4(p, 1.)).xyz; gl_Position = uPV * vec4(vW, 1.); }`;

const FRAG = '#define FINE_B 16\n#define FINE_F 26\n' + LIGHT + NOISE + SHAPE + /* glsl */`uniform vec3 uEye; uniform float uFloor, uOoze; uniform mat4 uM; uniform sampler2D tSkin, tCut; uniform vec4 uScore[3]; in vec3 vL, vW, vX, vA; in vec4 vQ; flat in float vK; in float vS; out vec4 o_col;
vec3 browned(float k){ vec3 c = mix(vec3(.350, .165, .088), vec3(.320, .122, .044), smoothstep(.05, .38, k)); c = mix(c, vec3(.185, .058, .0175), smoothstep(.34, .64, k)); c = mix(c, vec3(.062, .0200, .0085), smoothstep(.62, .90, k)); return mix(c, vec3(.0175, .0080, .0050), smoothstep(.84, 1.10, k)); }
void main(){ if (uView == 2 && vW.y < uFloor) discard; vec3 v = normalize(uEye - vW); Skin s; s.p = vW; s.v = v; s.f0 = .045; s.wet = 1.; s.ao = 1.; s.sss = vec3(.06, .025, .015); vec3 ng, n; float sh;
  if (vK < .5) { // the crust
    vec2 u = uvAt(vQ.x, vQ.y); vec4 k = texture(tSkin, u); const vec2 e = vec2(1. / 2048., 1. / 1536.); float hx = (texture(tSkin, u + vec2(e.x, 0.)).r - texture(tSkin, u - vec2(e.x, 0.)).r) / (2. * e.x * 26.), ha = (texture(tSkin, u + vec2(0., e.y)).r - texture(tSkin, u - vec2(0., e.y)).r) / (2. * e.y * SPA);
    vec3 fine = texture(tTile, vec2(vL.x + vL.y * .4, vL.z - vL.y * .9) / 3.3).rga - .45; float cut = 0., lip = 0.; for (int i = 0; i < 3; i++) if (uScore[i].w > 0.) { float d = vL.x - uScore[i].x - uScore[i].y * (vL.z + 4.) + .03 * sin(vL.z * 9. + vL.y * 5.); cut = max(cut, uScore[i].w * smoothstep(.13, .04, abs(d))); lip += uScore[i].w * sign(d) * exp(-pow((abs(d) - .15) / .07, 2.)) * .9; }
    ng = normalize(cross(vX, vA)); float lx = max(dot(vX, vX), .2), la = max(dot(vA, vA), .04); n = normalize(ng - (vX / lx * (hx + lip) + vA / la * ha) * .80 + .20 * (fine.x * normalize(vX) + fine.z * normalize(vA)) * (1. - .6 * k.b));
    float low = textureLod(tSkin, u, 4.).r, mid = textureLod(tSkin, u, 2.2).r, cave = clamp(.92 + (k.r - low) * 5. + (k.r - mid) * 7., .30, 1.22), grain = texture(tTile, vL.xz / 2.3 + vL.y * .31).b, base_ = vL.y - plateY(length(vL.xz)); bool juicy = k.a > 1.02;
    s.base = browned(k.g + .10 * (grain - .5) + .10 * fine.x) * (.80 + .45 * grain); float mid_ = smoothstep(.10, .45, base_ / 3.) * smoothstep(.92, .55, base_ / 3.) * smoothstep(.75, .2, abs(ng.y)); s.base = mix(s.base, vec3(.335, .118, .070) * (.8 + .5 * grain), .55 * mid_ * smoothstep(.62, .25, k.g)); // the middle of the wall got the least heat
    vec3 fatty = mix(vec3(.800, .560, .285), vec3(.640, .315, .095), smoothstep(.22, .60, k.g + .1 * grain)); fatty = mix(fatty, vec3(.200, .066, .020), smoothstep(.62, .98, k.g)); s.base = mix(s.base, fatty, k.b); s.sss = mix(s.sss, vec3(.30, .16, .06), k.b * smoothstep(.9, .4, k.g));
    s.rough = mix(.56, .30, clamp(k.a, 0., 1.)) + .08 * (fine.y + grain - .5) + .10 * smoothstep(.95, 1.05, k.g); s.rough = mix(s.rough, .20, k.b * .8);
    { float t = smoothstep(1.02, 1.6, k.a); vec3 red = mix(vec3(.300, .030, .022), vec3(.50, .085, .055), grain); s.base = mix(s.base, red, t); s.rough = mix(s.rough, .10, t); s.sss = mix(s.sss, vec3(.35, .06, .04), t); cave = mix(cave, .75, t); }
    // juice that runs down from the seam to the china
    { float j = 0.; for (int i = 0; i < 3; i++) { float f = float(i), c0 = .12 + (f - 1.) * .42 + .07 * sin(vL.y * (2.6 + f) + f * 2.), wd = (.10 + .035 * sin(f * 3. + 1.)) * (1. + .8 * smoothstep(1., .1, base_)), tp = 1.5 + .7 * sin(f * 5.); j = max(j, smoothstep(wd, wd * .45, abs(vL.x - c0)) * smoothstep(tp + .3, tp - .2, base_)); } j *= uOoze * smoothstep(.55, .85, ng.z); float run = .6 + .4 * vnoise(vec3(vL.x * 6., vL.y * 2.2 + uTime * 1.1, 2.)); vec3 T = exp(-.14 * j * vec3(1., 13., 17.)); s.base = mix(s.base, s.base * .5 + vec3(.150, .034, .020), j * .8) * T; s.rough = mix(s.rough, .08, j); n = normalize(mix(n, normalize(ng + .22 * vec3(vnoise(vec3(vL.x * 7., vL.y * 1.7 + uTime * 1.1, 5.)), .4 * run, 0.)), j * .75)); }
    s.base = mix(s.base, vec3(.40, .095, .068), cut * .9); cave *= 1. - .55 * cut; s.rough = mix(s.rough, .16, cut);
    float graze = smoothstep(.0, .42, dot(ng, v)); s.wet = mix(.20, 1., graze) * clamp(cave, .25, 1.05) * (1. - .55 * smoothstep(.98, 1.1, k.g)); s.ao = cave * mix(.42, 1., smoothstep(-.1, 1.7, base_ + max(ng.y, 0.) * 2.)); sh = sunlight(vW, ng) * mix(1., cave, .35); s.ao *= mix(1., ballShade(vW, ng), .8); }
  else if (vK < 2.5) { // the cut face
    float sg = vK < 1.5 ? -1. : 1.; ng = normalize(mat3(uM) * vec3(sg, 0., 0.)); vec2 p = vec2(sg > 0. ? vQ.x + 7.4 : -vQ.x - .6, vQ.y + 1.8), u = p / vec2(6.8, 3.6); vec4 k = texture(tCut, u); const vec2 e = vec2(1. / 1024., 1. / 512.); vec2 g = vec2(texture(tCut, u + vec2(e.x, 0.)).r - texture(tCut, u - vec2(e.x, 0.)).r, texture(tCut, u + vec2(0., e.y)).r - texture(tCut, u - vec2(0., e.y)).r) / (2. * e * vec2(6.8, 3.6));
    n = normalize(mat3(uM) * vec3(sg, -g.y * .62, -g.x * sg * .62)); float zz = (vQ.x + 4.) / vQ.z, yy = vQ.y / (vQ.w * .5), dz = (1. - abs(zz)) * vQ.z, dy = (1. - abs(yy)) * vQ.w * .5, in_ = -log(exp(-dz * 3.2) + exp(-dy * 3.2)) / 3.2 + .10; in_ = min(in_, (1. - vA.x) * 2.6 + .02); float wob = .30 * vnoise(vec3(p * 1.2, 5.)) + .12 * vnoise(vec3(p * 3.7, 6.)) + .10 * (k.b - .5), d = in_ + wob * min(1., in_ * 2.);
    vec3 heart = mix(vec3(.480, .072, .062), vec3(.650, .165, .135), k.b), rose = mix(vec3(.560, .200, .155), vec3(.700, .345, .265), k.b), grey = mix(vec3(.300, .165, .100), vec3(.460, .290, .195), k.b), c = mix(rose, heart, smoothstep(.55, 1.20, d)); c = mix(grey, c, smoothstep(.16, .52, d)); c = mix(browned(.60 + .25 * k.b), c, smoothstep(.035, .13, in_ + .03 * wob));
    float fatEdge = texture(tSkin, uvAt(vA.z, 0.35)).b * smoothstep(.55, .38, (1. - zz) * vQ.z + .12 * wob) * smoothstep(.12, .3, dy); c = mix(c, vec3(.80, .56, .34), max(k.g * smoothstep(.15, .5, d) * .85, fatEdge * .95)); s.base = c * (.86 + .22 * k.b); s.sss = mix(vec3(.30, .075, .050), vec3(.40, .10, .07), smoothstep(.3, .9, d)); s.rough = mix(.34, .17, k.a); s.f0 = .045; float low = clamp((vL.y - .1) / 2.2, 0., 1.); s.ao = clamp(.86 + (k.r - textureLod(tCut, u, 4.).r) * 5., .5, 1.15) * mix(.62, 1., low); s.wet = clamp(s.ao * 1.1, .3, 1.);
    { float run = smoothstep(.15, .5, vnoise(vec3(vL.z * 2.4, vL.y * .25 + uTime * .05, 9.)) + .55 * (1. - low) - .25); s.base *= mix(vec3(1.), vec3(.86, .50, .46), run * .8); s.rough = mix(s.rough, .09, run); }
    sh = sunlight(vW, ng); s.ao *= mix(1., ballShade(vW, ng), .8) * mix(1.75, 1., smoothstep(-.3, .3, dot(ng, uSun))); /* moist meat glows with the light that comes through it */ }
  else { ng = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(ng, v) < 0.) ng = -ng; n = ng; sh = sunlight(vW, vec3(0., 1., 0.)); float id = fract(vS * 7.31);
    if (vK < 3.5) { s.base = mix(vec3(.46, .39, .33), vec3(.86, .85, .82), smoothstep(.25, .9, fract(id * 7.))); /* most flakes are clear, the crust shows through */ s.sss = vec3(.8); s.rough = .12; s.ao = 1.3; s.f0 = .05; }
    else if (vK < 4.5) { s.base = mix(vec3(.060, .038, .025), vec3(.30, .185, .090), step(.55, id) * (.4 + .6 * fract(id * 9.))); s.rough = .45; s.wet = .8; }
    else { ng = n = normalize(normalize(cross(vX, vA)) + .55 * ng); bool wood = vS > .985; s.base = wood ? vec3(.145, .085, .040) : mix(vec3(.030, .062, .017), vec3(.085, .130, .042), id) * (.75 + .5 * smoothstep(.02, .14, vQ.z)); s.sss = vec3(.05, .09, .02); s.rough = .30; s.wet = .75; } }
  if (dot(n, v) < .02) n = normalize(n + v * (.04 - dot(n, v))); s.n = n; s.ng = ng; o_col = lit(s, sh); }`;

const NV = 132;
/** The geometry of a piece: skin, two faces, and what is strewn on it. (x, z) of the salt are places on the steak, not on the piece. */
function shape(nu, bits) {
  const P = [], B = [], I = []; const grid = (k, a, b) => { const o = P.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { P.push(i / a, j / b, k); B.push(0, 0, 0, 0); if (i && j) { const d = o + j * (a + 1) + i, c = d - a - 1; if (k === 1) I.push(c - 1, c, d - 1, c, d, d - 1); else I.push(c - 1, d - 1, c, c, d - 1, d); } } }; grid(0, nu, NV); grid(1, 14, NV); grid(2, 14, NV); for (const b of bits) { const o = P.length / 3; for (const q of b.v) { P.push(q[4] ?? b.x, q[5] ?? b.z, b.k); B.push(q[0], q[1], q[2], q[3] ?? b.s); } for (const i of b.i) I.push(o + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('bit', new THREE.BufferAttribute(new Float32Array(B), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); return g;
}
/** Salt in broken flat crystals, pepper in angular crumbs, one sprig of rosemary. */
function strewn() {
  const R = rng(77), out = [], solid = (x, z, k, a, b, c, tilt) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * (R() - .5), R() * 6.3, tilt * (R() - .5))), v = [], i = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0], p = new THREE.Vector3(); for (const y of [-1, 1]) for (const [X, Z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.set(X * a * (.25 + 1.0 * R()), y * b + b * .6, Z * c * (.25 + 1.0 * R())).applyQuaternion(q); v.push([p.x, p.y, p.z]); } out.push({ x, z, k, s: R() * .98, v, i }); };
  const spot = () => { const c = [[-8.5, -4], [-4, -3.4], [1.6, -3.8], [5.5, -4.2], [9, -3.2], [-1, -4.6]][Math.floor(R() * 6)]; return R() < .55 ? [c[0] + (R() + R() - 1) * 2.4, c[1] + (R() + R() - 1) * 1.6] : [(R() - .5) * 23, -4 + (R() - .5) * 5.4]; };
  for (let i = 0; i < 115; i++) { const [x, z] = spot(), s = .026 + .050 * R() ** 2.2; solid(x, z, 3, s, s * (.25 + .35 * R()), s * (.6 + .6 * R()), 1.3); } for (let i = 0; i < 165; i++) { const [x, z] = spot(), s = .022 + .050 * R() ** 1.8; solid(x, z, 4, s, s * .7, s * .8, 2); }
  // the sprig: a thin stem and needles that stand off to both sides, longer in the middle
  const S = (t) => [6.1 + 5.0 * t, -3.2 - 1.5 * t + .5 * Math.sin(t * 3), .10 + .16 * Math.sin(t * 3.1)]; { const v = [], i = []; for (let j = 0; j <= 16; j++) { const [x, z, y] = S(j / 16), r = .055 * (1 - .5 * j / 16); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; v.push([0, y + Math.sin(a) * r + .05, 0, .99, x + .12 * Math.cos(a) * r, z + Math.cos(a) * r]); if (j) { const n = j * 6 + k, m = j * 6 + (k + 1) % 6; i.push(n - 6, n, m - 6, m - 6, n, m); } } } out.push({ x: 8, z: -4, k: 5, s: .99, v, i }); }
  for (let j = 0; j < 86; j++) { const t = .03 + .97 * j / 86, [x, z, y] = S(t), side = j % 2 ? 1 : -1, a = -.30 + side * (.75 + .5 * R()) * (1 - .55 * t ** 4), L = (.75 + .55 * R()) * (.65 + .6 * Math.sin(Math.min(1, t * 1.15) * 2.6)), up = .10 + .55 * R() * R(), w = .045 + .012 * R(), v = [], i = [], dx = Math.cos(a), dz = Math.sin(a), id = R() * .97, bend = (R() - .5) * .35; for (let k = 0; k <= 5; k++) { const q = k / 5, ww = w * Math.min(1, q * 5 + .35) * Math.sqrt(1 - q ** 3 + .001), X = x + dx * L * q - dz * bend * q * q, Z = z + dz * L * q + dx * bend * q * q, Y = y + .06 + up * L * q * (1 - .35 * q); v.push([0, Y - .012, 0, id, X - dz * ww, Z + dx * ww], [0, Y + .022, 0, id, X, Z], [0, Y - .012, 0, id, X + dz * ww, Z - dx * ww]); if (k) { const n = k * 3; i.push(n - 3, n - 2, n, n - 2, n + 1, n, n - 2, n - 1, n + 1, n - 1, n + 2, n + 1); } } out.push({ x, z, k: 5, s: id, v, i }); }
  return out;
}
export class Meat {
  constructor(r) {
    const o = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }; this.skin = target(2048, 1536, { ...o, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }); this.face = target(1024, 512, { ...o, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping }); for (const [f, t] of [[SKIN, this.skin], [CUT, this.face]]) { const p = pass(f); p.run(r, t); p.mat.dispose(); } r.setRenderTarget(null);
    const bits = strewn(), big = shape(300, bits), end = shape(40, bits.filter((b) => b.k < 5 && b.x > 10.6)); this.ooze = { value: 1 }; this.pieces = [big, big, end].map((g) => this.piece(g)); [this.left, this.right, this.end] = this.pieces; this.left.score = this.right.score = 0;
  }
  piece(geo) { const M = new THREE.Matrix4(), four = () => new THREE.Vector4(), u = { ...U(), uPV: G.uPV, uEye: G.uEye, uFloor: G.uFloor, uM: { value: M }, uFrom: { value: four().set(-12.98, 0, 0, 0) }, uTo: { value: four().set(12.98, 0, 0, 0) }, tSkin: { value: this.skin.texture }, tCut: { value: this.face.texture }, uScore: { value: [four(), four(), four()] }, uOoze: this.ooze }, mats = duo({ uniforms: u, vertex: VERT, fragment: FRAG, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, mats.main); mesh.frustumCulled = false; return { mesh, mats, M, u, n: 0, between(a, b) { u.uFrom.value.copy(a); u.uTo.value.copy(b); }, /** A knife went in here but not through: x at the middle of the steak, slope, both as the piece lies now. */ gash(x, k) { u.uScore.value[this.n++ % 3].set(x, k, 0, 1); }, heal() { this.n = 0; for (const s of u.uScore.value) s.set(0, 0, 0, 0); } }; }
}

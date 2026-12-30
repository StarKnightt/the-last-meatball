// The light of the scene: noon sun through a window at the back left, a bright cream room, and what the plate throws back up.
import * as THREE from 'three';
import { G, shared, pass, target, HALF, FLOAT, settle } from './gl.js';
import { NOISE, TILE } from './noise.js';

export const SPAN = 19;                                                          // half the width of the square the plate maps cover, cm
export const SUN = new THREE.Vector3(-0.07, 0.755, -0.65).normalize();
shared('uWarnK', [0, 1, 2, 3].map(() => new THREE.Vector4()));
const SHW = 25, NEAR = 2, FAR = 74, DIST = 42;                                   // the sun's own camera, cm

// ---- the room, worked out per direction. Only seen in reflections, in the soft light and far out of focus.
const ROOM = /* glsl */`
float box(vec2 p, vec2 a, vec2 b, float s){ vec2 q = smoothstep(a - s, a + s, p) * (1. - smoothstep(b - s, b + s, p)); return q.x * q.y; }
vec3 pane(vec2 p, vec2 a, vec2 b, vec2 n, vec3 low){ // a window from a to b with n panes
  float w = box(p, a, b, .8); if (w <= 0.) return vec3(-1.); vec2 u = (p - a) / (b - a), g = abs(fract(u * n) - .5) * (b - a) / n, e = (b - a) / n * .5 - g; float bar = smoothstep(2.2, 3.2, min(e.x, e.y));
  float tree = smoothstep(.10, -.10, u.y - .34 - .10 * vnoise(vec3(u * vec2(7., 5.), 3.)) - .05 * vnoise(vec3(u * 21., 5.)));
  vec3 sky = mix(vec3(9.6, 9.7, 9.8), vec3(5.2, 7.2, 10.4), u.y); float cloud = smoothstep(-.1, .5, vnoise(vec3(u * vec2(2.2, 3.4), 21.)) + .4 * vnoise(vec3(u * vec2(6., 9.), 22.))); sky = mix(sky, vec3(11.), cloud * .7); float roof = smoothstep(.02, -.02, u.y - .52 + abs(u.x - .72) * .55) * step(.40, u.x); sky = mix(sky, vec3(2.6, 1.5, 1.05), roof); return mix(vec3(.80, .76, .70), mix(sky, low * (1. + .5 * vnoise(vec3(u * 9., 9.)) + .3 * vnoise(vec3(u * 23., 9.))), tree), bar); }
vec3 room(vec3 d){
  const vec3 lo = vec3(-120., -75., -230.), hi = vec3(210., 205., 170.); vec3 o = vec3(0., 4., 0.), inv = 1. / d, t = max((lo - o) * inv, (hi - o) * inv); float k = min(t.x, min(t.y, t.z)); vec3 p = o + d * k, c = vec3(.8, .7, .55), wood = vec3(-1.);
  if (d.y < 0.) { float kt = -4.8 / d.y; vec3 q = o + d * kt; if (kt < k && q.x > -62. && q.x < 74. && q.z > -88. && q.z < 46.) { float g = vnoise(vec3(q.x * .9, 1., q.z * .05)) * .5 + vnoise(vec3(q.x * 3., 4., q.z * .12)) * .25; wood = vec3(.54, .33, .175) * (1.02 + .28 * g) * 1.02; } }
  if (k == t.y) { if (d.y > 0.) c = vec3(.93, .87, .78) * .98; else { c = vec3(.30, .19, .115) * .62; c += vec3(2.3, 1.7, 1.05) * .55 * box(p.xz, vec2(-95., -70.), vec2(-40., 10.), 3.); } }
  else if (k == t.x) { vec2 q = p.zy; c = vec3(.92, .77, .58) * (d.x < 0. ? .86 : 1.0); if (d.x < 0.) { vec3 w = pane(q, vec2(-170., 8.), vec2(-20., 178.), vec2(3., 3.), vec3(1.30, 1.45, .92)); if (w.x >= 0.) c = w; vec3 w2 = pane(q, vec2(45., 8.), vec2(120., 178.), vec2(2., 3.), vec3(1.30, 1.45, .92)); if (w2.x >= 0.) c = w2; }
    else { c = mix(c, vec3(.20, .115, .07), box(q, vec2(-120., -75.), vec2(-40., 120.), 1.)); c = mix(c, vec3(.13, .10, .085), box(q, vec2(20., 30.), vec2(80., 110.), 1.)); } }
  else { vec2 q = p.xy; c = vec3(.95, .79, .59) * 1.05; if (d.z < 0.) { vec3 w = pane(q, vec2(-98., 4.), vec2(-22., 172.), vec2(2., 3.), vec3(1.35, 1.50, .95)); if (w.x >= 0.) c = w;
      c = mix(c, vec3(.23, .125, .065), box(q, vec2(38., -75.), vec2(124., 58.), 1.2)); for (int i = 0; i < 3; i++) { float x = 48. + 25. * float(i); c = mix(c, vec3(.40, .235, .125), box(q, vec2(x, -20.), vec2(x + 19., 50.), .8)); } c = mix(c, vec3(.60, .41, .22) , box(q, vec2(62., 78.), vec2(104., 132.), .6)); c = mix(c, vec3(.88, .85, .78), box(q, vec2(66., 82.), vec2(100., 128.), .6)); }
    else { c = mix(vec3(.50, .42, .33), vec3(1.05, .94, .79), smoothstep(-30., 120., p.y)); c = mix(c, vec3(.075, .050, .038), box(q, vec2(-78., -75.), vec2(-16., 128.), 1.)); c = mix(c, vec3(.13, .085, .06), box(q, vec2(66., -75.), vec2(150., 96.), 1.)); c = mix(c, vec3(.09, .06, .045), box(q, vec2(-14., -75.), vec2(64., 24.), 1.)); vec3 w = pane(q, vec2(-10., 30.), vec2(58., 150.), vec2(2., 2.), vec3(2.4, 2.8, 1.6)); if (w.x >= 0.) c = w * .62; } }
  return wood.x >= 0. ? wood : c; }
`;

// cube face and picture position -> direction, as the graphics card reads it back
const FACE = /* glsl */`uniform int uFace; vec3 faceDir(){ vec2 s = vUv * 2. - 1.; vec3 d = uFace == 0 ? vec3(1., -s.y, -s.x) : uFace == 1 ? vec3(-1., -s.y, s.x) : uFace == 2 ? vec3(s.x, 1., s.y) : uFace == 3 ? vec3(s.x, -1., -s.y) : uFace == 4 ? vec3(s.x, -s.y, 1.) : vec3(-s.x, -s.y, -1.); return normalize(d); }\n`;
export function bakeCube(r, size, fs, uniforms = {}, o = {}) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: HALF, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, colorSpace: THREE.NoColorSpace, ...o });
  const p = pass(FACE + fs, { uFace: { value: 0 }, ...uniforms }); for (let f = 0; f < 6; f++) { p.u.uFace.value = f; p.run(r, rt, f); if (size > 256) settle(r); } p.mat.dispose(); r.setRenderTarget(null); return rt;
}

export function makeLight(r) {
  const env = bakeCube(r, 512, NOISE + ROOM + 'void main(){ vec3 d = faceDir(), s = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += min(room(normalize(d + (vec3(x, y, x ^ y) - .5) * .0016)), vec3(14.)); o_col = vec4(s * .25, 1.); }');
  const from = (body) => 'uniform samplerCube t; mat3 basis(vec3 n){ vec3 u = normalize(cross(abs(n.y) < .95 ? vec3(0,1,0) : vec3(1,0,0), n)); return mat3(u, cross(n, u), n); } void main(){ vec3 n = faceDir(); mat3 B = basis(n); vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 256; i++) { vec2 e = vec2((float(i) + .5) / 256., fract(float(i) * .61803399)); float f = 6.2831853 * e.y; ' + body + ' } o_col = vec4(s / w, 1.); }';
  const soft = bakeCube(r, 32, from('float c = sqrt(1. - e.x), q = sqrt(e.x); vec3 l = textureLod(t, B * vec3(cos(f) * q, sin(f) * q, c), 4.).rgb; l = mix(vec3(dot(l, vec3(.3, .5, .2))), l, .45) * vec3(1.07, 1., .89); s += l; w += 1.;'), { t: { value: env.texture } }, { generateMipmaps: false, minFilter: THREE.LinearFilter });
  const rough = bakeCube(r, 64, from('float a = .22, c = sqrt((1. - e.x) / (1. + (a * a - 1.) * e.x)), q = sqrt(1. - c * c); vec3 h = B * vec3(cos(f) * q, sin(f) * q, c), l = reflect(-n, h); float k = dot(n, l); if (k > 0.) { s += textureLod(t, l, 3.).rgb * k; w += k; }'), { t: { value: env.texture } }, { generateMipmaps: false, minFilter: THREE.LinearFilter });

  // a tile of tomato: r height of the pulp, g pale fibres and seeds, b slow noise, a fine grain. 6 cm wide.
  const tile = target(1024, 1024, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  pass(NOISE + TILE + `void main(){ vec2 u = vUv, w = u + .020 * vec2(tfbm(u, 6., 1., 3), tfbm(u, 6., 5., 3));
    vec3 c = tworley(w * 71., 71., 4.);
    float lump = tlump(w * 13., 13., 2., .95), bits = tlump(w * 29., 29., 3., .85), grain = tlump(w * 71., 71., 4., .85), dust = tlump(w * 150., 150., 9., .85);
    float h = .30 * lump + .15 * bits * smoothstep(-.35, .35, tfbm(u, 7., 21., 3)) + .085 * grain * smoothstep(-.3, .4, tfbm(u, 9., 25., 3)) + .030 * dust * smoothstep(-.2, .4, tfbm(u, 11., 27., 3)) + .36 * (tfbm(w, 5., 3., 4) * .5 + .5);
    float seed = smoothstep(.26, .12, length((c.x < .5 ? vec2(c.x, 0.) : vec2(1.)))) * step(.80, c.z), pale = smoothstep(.16, .42, tfbm(w + 3., 22., 7., 3)) * smoothstep(-.1, .3, tfbm(w, 5., 8., 2));
    o_col = vec4(h, max(seed, pale * .8), tfbm(u, 4., 12., 5) * .5 + .5, tfbm(u, 90., 13., 3) * .5 + .5); }`).run(r, tile);
  // what lies on the plate in a thick layer: r height (lumps of pulp of 1 to 5 mm that press against each other), g pale things (seeds, fibres), b chopped herbs, a torn pieces of tomato. 8 cm wide.
  const pulp = target(1024, 1024, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  pass(NOISE + TILE + `mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); } float join(float a, float b, float k){ float h = clamp(.5 + .5 * (a - b) / k, 0., 1.); return mix(b, a, h) + k * h * (1. - h); }
    float dome(vec2 p, float n, float s, float big){ vec2 i = floor(p), f = p - i; float a = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = t33(i + o, n, s); vec2 d = turn(h.z * 6.2831) * (o + .1 + .8 * h.xy - f); d.x *= .62 + .5 * fract(h.z * 13.); float R = big * (.5 + .5 * fract(h.z * 7.)), q = max(0., 1. - dot(d, d) / (R * R)); a = join(a, q * (1.5 - .5 * q) * (.45 + .55 * fract(h.z * 29.)), .16); } return a - .04; }
    // one thing per cell, with a chance: place in its own directions, and a number
    vec3 bit(vec2 p, float n, float s, float chance, out float id){ vec2 i = floor(p), f = p - i; vec3 best = vec3(9., 9., 0.); id = 0.; float near = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = t33(i + o, n, s); if (fract(h.z * 17.) > chance) continue; vec2 d = o + h.xy - f; float l = dot(d, d); if (l < near) { near = l; id = h.z; best = vec3(turn(h.z * 6.2831) * d, 1.); } } return best; }
    void main(){ vec2 u = vUv, w = u + .011 * vec2(tfbm(u, 9., 1., 4), tfbm(u, 9., 5., 4)); float id, e = tfbm(u, 40., 31., 3);
      float a = dome(w * 19., 19., 2., .95), b = dome(w * 37., 37., 3., .95), c = dome(w * 76., 76., 4., .95), d = dome(w * 148., 148., 9., .95), soft = tfbm(w, 6., 3., 4) * .5 + .5, here = smoothstep(-.28, .30, tfbm(u, 7., 21., 3));
      float h = .30 * a * mix(.45, 1., here) + .24 * b * mix(1., .55, here) + .125 * c * mix(1., .6, here) + .050 * d + .34 * soft;
      vec3 q = bit(u * 6., 6., 41., .40, id); vec2 s = q.xy / vec2(.26 + .16 * fract(id * 5.), .15 + .09 * fract(id * 9.)); float torn = smoothstep(1.10, .86, length(s) + .9 * e + .5 * tfbm(u, 17., 33., 2)); h = mix(h, h * .62 + .27 + .09 * (1. - dot(s, s)) + .05 * smoothstep(.55, .95, length(s)), torn);
      q = bit(u * 15., 15., 43., .13, id); s = q.xy / vec2(.17, .105); s.y *= 1. + .5 * s.x; float l = length(s + .5 * e), show = .25 + .75 * fract(id * 23.), seed = smoothstep(1.05, .80, l) * show; h += .12 * sqrt(max(0., 1. - l * l / 1.1)) * show + .03 * smoothstep(1.7, 1., l);
      q = bit(u * 22., 22., 47., .16, id); s = vec2(q.x, q.y - (1.9 * fract(id * 7.) - .6) * q.x * q.x + .16 * e); float fib = smoothstep(.055, .01, abs(s.y)) * smoothstep(.36, .16, abs(s.x)) * fract(id * 31.); h += .035 * fib;
      q = bit(u * 21., 21., 53., .17, id); s = q.xy / vec2(.12 + .24 * fract(id * 3.), .06 + .09 * fract(id * 11.)); float herb = smoothstep(1.10, .84, max(abs(s.x + .5 * s.y) * 1.1, abs(s.y - .3 * s.x) * 1.05) + 1.5 * e); h = mix(h, h * .9 + .07 + .05 * s.y, herb * .7);
      o_col = vec4(clamp(h, 0., 1.2), max(seed, fib * .55) * (1. - herb), herb, torn * (1. - herb)); }`).run(r, pulp);
  r.setRenderTarget(null);

  const sh = target(2048, 2048, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType });
  sh.depthTexture = new THREE.DepthTexture(2048, 2048, FLOAT); sh.depthTexture.minFilter = sh.depthTexture.magFilter = THREE.NearestFilter;
  const cam = new THREE.OrthographicCamera(-SHW, SHW, SHW, -SHW, NEAR, FAR); cam.up.set(0, 0, -1);
  const M = new THREE.Matrix4(), HALFWAY = new THREE.Matrix4().makeTranslation(.5, .5, .5).scale(new THREE.Vector3(.5, .5, .5));

  shared('uSun', SUN); shared('uSunCol', new THREE.Vector3(2.75, 2.38, 1.86)); shared('tShadow', sh.depthTexture); shared('uShadowM', M); shared('uSunSize', .052);
  shared('tEnv', env.texture); shared('tSoft', soft.texture); shared('tRough', rough.texture); shared('tTile', tile.texture); shared('tPulp', pulp.texture); shared('uView', 0); shared('uTime', 0); shared('uSeed', 0); shared('uLess', new THREE.Vector2()); shared('uTaps', new THREE.Vector2(99, 99)); shared('tWarn', null);
  shared('uBall', new THREE.Vector4(0, 1.7, 0, 1.7)); shared('uFill', .39);
  // what the plate looks like from straight above: the steel mirrors it and it lights things from below
  const TOP = 512, top = [0, 1].map(() => target(TOP, TOP, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); shared('tTop', top[0].texture);
  const topCam = new THREE.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 1, 60); topCam.up.set(0, 0, -1);
  shared('uMid', new THREE.Vector3()); shared('uWarn', [0, 1, 2, 3].map(() => new THREE.Vector4())); shared('uWarnD', [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 1))); shared('uTint', new THREE.Vector3(1, 1, 1)); shared('uLure', new THREE.Vector4(0, 0, 4, 0)); shared('uDoor', new THREE.Vector4()); // the open door seen from the garden: x from, x to, top, z of the wall (0: not used)
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Vector3(); let tx = SHW * 2 / 2048;
  /** The shadow map follows you along the table, in whole texels so that edges don't crawl. mid: middle, y is the height of the floor there. */
  const follow = (mid) => { cam.position.copy(SUN).multiplyScalar(DIST); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(X, Y, Z); const a = Math.round(mid.dot(X) / tx) * tx, b = Math.round(mid.dot(Y) / tx) * tx; c.copy(X).multiplyScalar(a).addScaledVector(Y, b).addScaledVector(Z, mid.dot(Z) + DIST); cam.position.copy(c); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); M.copy(HALFWAY).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); }, over = new THREE.Vector3();
  /** The camera for the next picture from above. shown(): that picture is finished, surfaces may look it up from now on. */
  const above = (mid) => { const s = SPAN * 2 / top[0].width; over.set(Math.round(mid.x / s) * s, mid.y, Math.round(mid.z / s) * s); topCam.position.set(over.x, mid.y + 40, over.z); topCam.lookAt(over); topCam.updateMatrixWorld(); topCam.matrixWorldInverse.copy(topCam.matrixWorld).invert(); }, shown = () => { G.uMid.value.copy(over); }; follow(new THREE.Vector3()); above(new THREE.Vector3()); shown();
  /** Other sizes for the shadow map and the picture from above (graphics settings). */
  const sizes = (shadow, above) => { if (sh.width !== shadow) { sh.setSize(shadow, shadow); tx = SHW * 2 / shadow; } if (top[0].width !== above) for (const t of top) t.setSize(above, above); G.uLess.value.y = Math.log2(TOP / above); };
  return { env, soft, rough, sh, cam, top, topCam, at: 0, follow, above, shown, sizes };
}

export const U = () => ({ uGate: shared('uGate', new THREE.Vector4()), uSun: G.uSun, uSunCol: G.uSunCol, tShadow: G.tShadow, uShadowM: G.uShadowM, uSunSize: G.uSunSize, tEnv: G.tEnv, tSoft: G.tSoft, tRough: G.tRough, tTile: G.tTile, uSeed: G.uSeed, uView: G.uView, uTime: G.uTime, uBall: G.uBall, uFill: G.uFill, tTop: G.tTop, uMid: G.uMid, uWarn: G.uWarn, uWarnD: G.uWarnD, uWarnK: G.uWarnK, uTint: G.uTint, uLure: G.uLure, uDoor: G.uDoor, uLess: G.uLess, uTaps: G.uTaps, tWarn: G.tWarn, uCook: shared('uCook', new THREE.Vector3(1, 1, 1)) /* the colour of the sauce: the film cooks it a little longer */ });

/** Everything a surface needs to be lit. Colours are linear, lengths are centimetres. */
export const LIGHT = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
uniform vec3 uSun, uSunCol; uniform sampler2D tShadow, tTile, tTop, tWarn; uniform mat4 uShadowM; uniform float uSunSize, uTime, uFill, uSeed; uniform samplerCube tEnv, tSoft, tRough; uniform int uView; uniform vec4 uBall, uWarn[4], uWarnD[4], uWarnK[4]; uniform vec3 uMid, uTint; uniform vec4 uLure, uGate, uDoor; uniform vec2 uLess; uniform ivec2 uTaps;
/** The mirror image and the plate from above, at a level of blur that counts from their best size (uLess: how many times they are halved now). */
vec4 seeRefl(sampler2D t, vec2 u, float l){ return textureLod(t, u, max(l - uLess.x, 0.)); } vec4 seeTop(sampler2D t, vec2 u, float l){ return textureLod(t, u, max(l - uLess.y, 0.)); }
#ifndef FINE_B
#define FINE_B 14
#define FINE_F 24
#endif
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 vogel(int i, int n, float a){ float r = sqrt((float(i) + .5) / float(n)), t = float(i) * 2.39996323 + a; return r * vec2(cos(t), sin(t)); }
/** Where a point lies in the picture from above. */
vec2 topUV(vec2 p){ return vec2(p.x - uMid.x, uMid.z - p.y) / ${(SPAN * 2).toFixed(1)} + .5; }
float onTop(vec2 p){ vec2 d = abs(p - uMid.xz); return smoothstep(${SPAN.toFixed(1)}, ${(SPAN - 1).toFixed(1)}, max(d.x, d.y)); }
/** Outlines of the tools as they look from straight above. q: cm from the middle of the strike, +y is where the tip points. k: 1 fork (z: size), 2 knife, 3 pizza wheel, 4 chopsticks (z: half the gap), 5 spoon, 6 bread (y: which way, z: how far it is from the middle now). Negative inside. */
float pin(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a, q = p - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
float outline(vec2 q, vec4 k){ int id = int(k.x + .5);
  if (id == 1) { q /= k.z; float x = abs(abs(abs(q.x) - 1.153) - .568); vec2 e = abs(q - vec2(0., -5.1)) - vec2(1.45, .35); return k.z * min(min(pin(vec2(x, q.y), vec2(0., .8), vec2(0., -4.6), .20, .34), length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .75), min(pin(q, vec2(0., -5.6), vec2(0., -8.6), 1.7, .42), pin(q, vec2(0., -8.6), vec2(0., -19.), .42, .85))); }
  if (id == 2) { float w = 2.2 * sqrt(max(0., 1. - pow(max(0., (q.y - 3.) / 9.), 2.))), b = max(max(-(q.x + .95), q.x + .95 - w), max(q.y - 12., -q.y - 12.)); return min(b, pin(q, vec2(0., -12.6), vec2(.1, -22.), .85, .95)); }
  if (id == 3) { q.y *= k.y; return min(pin(q, vec2(0., -k.w), vec2(0., k.w), .62, .42), pin(q, vec2(0., k.z - 3.9), vec2(0., k.z + 3.9), .95, .95)); }
  if (id == 4) return pin(vec2(abs(q.x), q.y), vec2(k.z, .2), vec2(k.z * .72, -17.), .42, .62);
  if (id == 5) { q.x = (q.x - k.z) * k.y; vec2 r = vec2(3.95, 2.9); return min((length(q / r) - 1.) * 2.9, pin(q, vec2(-3.8, 0.), vec2(-25., 0.), .45, .95)); }
  vec2 e = abs(q - vec2(0., k.z)) - vec2(3.7 + .25 * sin(q.y * 2.), .6); return length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .8 + .12 * sin(q.x * 2.3 + 1.); }
/** The shade of something that hangs right above: uWarn x, z, half width, half length of the ground where it lands; uWarnD cos, sin, how dark, how soft in cm; uWarnK its outline. It is the truth about where the next strike lands. gWarn: also the light of the sky is kept away. */
float gWarn = 1.;
float shades(vec3 p){ float s = 1.; for (int i = 0; i < 4; i++) if (uWarnD[i].z > 0.) { vec2 d = p.xz - uWarn[i].xy; if (dot(d, d) > 900.) continue; vec2 q = vec2(d.x * uWarnD[i].x - d.y * uWarnD[i].y, d.x * uWarnD[i].y + d.y * uWarnD[i].x); vec2 e = abs(q) - max(uWarn[i].zw - .8, .1); float l = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .8, w = uWarnD[i].w; bool own = uWarnK[i].x > .5; s *= 1. - uWarnD[i].z * (own ? .52 : 1.) * smoothstep(w, -w, l); if (own && !(uWarnK[i].x < 2.5 && abs(q.x) > (uWarnK[i].x < 1.5 ? 2.5 * uWarnK[i].z + .6 : 2.6) + w * .8 + 1.3)) { /* beside a fork or a knife there is nothing to work out */ vec4 k = uWarnK[i]; /* the handle hangs higher: a softer, paler shade */ float up = k.x < 1.5 ? smoothstep(4., 20., -q.y) : k.x < 2.5 ? smoothstep(12., 24., -q.y) : k.x < 3.5 ? 0. : k.x < 4.5 ? smoothstep(1., 15., -q.y) : k.x < 5.5 ? smoothstep(4., 20., (k.z - q.x) * k.y) : 0., v = w * .8 + up * 1.3; s *= 1. - min(.94, uWarnD[i].z * 1.12) * (1. - .75 * up) * smoothstep(v, -v * .55, outline(q, uWarnK[i])); } }
  gWarn = s; if (uLure.w > 0.) s *= mix(1. - .30 * uLure.w, 1. + .22 * uLure.w, smoothstep(uLure.z * 2., uLure.z * .55, length(p.xz - uLure.xy))); return s; }
/** The same, but on the lowest level it is worked out once per picture for the ground round you and looked up here. It only depends on x and z. */
float warned(vec3 p){ if (uTaps.y < 12) { vec2 u = topUV(p.xz); if (all(greaterThan(u, vec2(.004))) && all(lessThan(u, vec2(.996)))) { vec2 k = textureLod(tWarn, u, 0.).rg; gWarn = k.r; return k.g; } } return shades(p); }
/** Soft shadow: the higher the thing that throws it, the softer the edge. */
float shadowed(vec3 p, vec3 n){
  if (uDoor.w < 0. && p.z > uDoor.w + 1.) { vec2 h = p.xy + uSun.xy * (uDoor.w - p.z) / uSun.z; return smoothstep(0., 1.5, h.x - uDoor.x) * smoothstep(0., 1.5, uDoor.y - h.x) * smoothstep(0., 1.5, uDoor.z - h.y); } // in the house: only what comes through the door
  const float S = 1. / ${(SHW * 2).toFixed(1)}, D = ${(FAR - NEAR).toFixed(1)}; vec3 q = (uShadowM * vec4(p + n * .035, 1.)).xyz; if (any(lessThan(q.xy, vec2(.005))) || any(greaterThan(q.xy, vec2(.995))) || q.z > 1.) return 1.;
  float a = ign(gl_FragCoord.xy + uSeed) * 6.2831853, z = q.z - .0006, sum = 0., cnt = 0.; int nb = uView == 0 ? min(FINE_B, uTaps.x) : 6, nf = uView == 0 ? min(FINE_F, uTaps.y) : 8; float R = .85 * S; vec2 gr = (mat3(uShadowM) * n).xy / (S * S * D * max(dot(n, uSun), .2)) * smoothstep(.93, .99, n.y); /* flat ground seen from a low sun: its own slope is no shadow */
  for (int i = 0; i < nb; i++) { vec2 o = vogel(i, nb, a) * R; float d = textureLod(tShadow, q.xy + o, 0.).r - dot(gr, o); if (d < z) { sum += d; cnt += 1.; } }
  if (cnt < .5) return 1.; float gap = (z - sum / cnt) * D, w = clamp(gap * uSunSize, .034, .85) * S; if (cnt > float(nb) - .5 && gap * uSunSize < .16) return 0.; float s = 0.;
  for (int i = 0; i < nf; i++) { vec2 u = q.xy + vogel(i, nf, a + 1.7) * w; s += step(z - length(u - q.xy) * .10, textureLod(tShadow, u, 0.).r - dot(gr, u - q.xy)); }
  return smoothstep(0., 1., s / float(nf)); }
/** A room with one door: the sun only comes in through the opening. uGate: left, right, top, z of the door (0: no such room). High up, at the table, it is not dark. */
float gate(vec3 p){ if (uGate.w == 0. || p.z < uGate.w) return 1.; float t = (uGate.w - p.z) / uSun.z, w = .02 + t * .011; vec2 h = p.xy + uSun.xy * t; float a = clamp((h.x - uGate.x) / w + .5, 0., 1.) - clamp((h.x - uGate.y) / w + .5, 0., 1.); return mix(max(a, 0.) * smoothstep(w, -w, h.y - uGate.z), 1., smoothstep(-52., -12., p.y) * smoothstep(-485., -474., p.z)); }
float sunlight(vec3 p, vec3 n){ float g = gate(p); return g > 0. ? g * shadowed(p, n) * warned(p) : 0.; }
/** Soft light from the room, and from below what the plate throws back, in its colour. */
vec3 around(vec3 p, vec3 n){ vec3 e = texture(tSoft, n).rgb; if (uDoor.w < 0. && p.z > uDoor.w + 1.) e *= .56 + .34 * exp(-(p.z - uDoor.w) * .022); float dn = clamp(.5 - .5 * n.y, 0., 1.), near = exp(-max(p.y - uMid.y, 0.) * .10) * onTop(p.xz); vec2 u = topUV(p.xz) + vec2(n.x, -n.z) * .05; vec3 b = seeTop(tTop, u, 4.2).rgb * 1.05; return mix(e * uTint, b, dn * dn * (3. - 2. * dn) * near) * uFill * mix(.42, 1., gWarn); }
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
float vis(float nl, float nv, float a){ float k = a * .5; return .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); }
/** The room in a mirror of the given roughness. */
vec3 mirror(vec3 r, float rough){ float l = rough * 9.; return uTint * (rough < .32 ? textureLod(tEnv, r, l * 1.55).rgb : mix(textureLod(tEnv, r, 4.4).rgb, texture(tRough, r).rgb, smoothstep(.32, .5, rough))); }
float schlick(float c, float f0){ float m = clamp(1. - c, 0., 1.), m2 = m * m; return f0 + (1. - f0) * m2 * m2 * m; }
/** How much of the sky the meatball hides from a point on the plate. Exact for a ball, so no noise. */
float ballShade(vec3 p, vec3 n){ vec3 d = uBall.xyz - p; float l2 = max(dot(d, d), uBall.w * uBall.w), l = sqrt(l2); return 1. - clamp(max(0., dot(n, d) / l * .75 + .25) * uBall.w * uBall.w / l2, 0., 1.) * .92; }
/** A wet or glazed surface: soft body underneath, a clear coat on top. sss: how far light bleeds round the edge, in its own colour. Returns alpha = how much of it is soft light, for the corners later. */
struct Skin { vec3 p, n, ng, v, base; float rough, f0, wet; vec3 sss; float ao; };
const float GLINT = 3.4;
vec4 lit(Skin s, float sh){
  float nl = dot(s.n, uSun), nv = max(dot(s.n, s.v), .02); vec3 w = s.sss, wrap = clamp((vec3(nl) + w) / ((1. + w) * (1. + w)), 0., 1.); vec3 shc = mix(vec3(sh), pow(vec3(sh / max(gWarn, .02)), 1. / (1. + w * 2.5)) * gWarn, step(.001, w.r));
  vec3 sun = uSunCol * wrap * shc, amb = around(s.p, s.n) * s.ao, diff = s.base * (sun + amb);
  vec3 h = normalize(uSun + s.v), r = reflect(-s.v, s.n); float a = max(s.rough * s.rough, .002), nh = max(dot(s.n, h), 0.), l = max(nl, 0.);
  vec3 spec = uSunCol * min(ggx(nh, a) * vis(l, nv, a), 60.) * l * schlick(max(dot(h, s.v), 0.), s.f0) * sh * 4.5; spec = spec / (1. + spec / GLINT); float F = schlick(nv, s.f0) * (1. - .55 * s.rough); float up = clamp(r.y * 3. + .55, 0., 1.);
  vec3 low = seeTop(tTop, topUV(s.p.xz), 4.).rgb; vec3 env = mix(low, mirror(r, s.rough), up) * mix(s.ao, 1., .25);
  if (uView == 1) return vec4(diff, 1.); vec3 c = diff * (1. - F * s.wet) + (spec + env * F) * s.wet; float al = dot(s.base * amb, vec3(.33)) + dot(env * F * s.wet, vec3(.2)); float all_ = c.r + c.g + c.b; if (!(all_ >= 0. && all_ < 1e5)) return vec4(s.base.r >= 0. ? min(s.base, vec3(1.)) * .3 : vec3(.1), .5); return vec4(min(c, vec3(24.)), clamp(al / max(dot(c, vec3(.33)), 1e-4), 0., 1.)); }
// ---- tomato sauce, wherever it lies. t: thickness in cm
vec3 sauceThrough(float t){ return exp(-t * vec3(1.3, 19., 60.)); }
/** Clear orange oil. */
vec3 oilThrough(float t){ return exp(-t * vec3(.09, 1.62, 3.7)); }
uniform vec3 uCook; vec3 sauceBody(vec4 k){ return uCook * mix(mix(vec3(.265, .027, .009), vec3(.470, .092, .021), smoothstep(.22, .72, k.r)), vec3(.76, .32, .08), k.g * .30) * (.70 + .60 * k.b); }
/** The same, but light sinks into a deep layer and does not come back: thick is dark, and the hollows are darkest. */
vec3 sauceDeep(vec4 k, float h){ float d = 1. - exp(-min(max(h - .05, 0.), .42) * 4.6); vec3 c = sauceBody(k); return mix(c * vec3(1.12, 1.30, 1.1), c * mix(vec3(.50, .30, .32), vec3(.80, .60, .58), smoothstep(.18, .62, k.r)), d); }
`;

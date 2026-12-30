// Noise used by the shaders that bake the food.
export const NOISE = /* glsl */`
vec3 h33(vec3 p){ uvec3 q = uvec3(ivec3(floor(p))) * uvec3(1597334673u, 3812015801u, 2798796415u); q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q) * (1. / 4294967295.); }
float h13(vec3 p){ return h33(p).x; }
// the eight corners at once: the same numbers as h13 at each of them, but the multiplications of whole numbers (slow on every card) are shared
float vnoise(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); const uvec3 K = uvec3(1597334673u, 3812015801u, 2798796415u); uvec3 a = uvec3(ivec3(i)) * K, b = a + K; uvec4 xy = uvec4(a.x ^ a.y, b.x ^ a.y, a.x ^ b.y, b.x ^ b.y);
  vec4 h = mix(vec4((xy ^ a.z) * K.x), vec4((xy ^ b.z) * K.x), f.z) * (1. / 4294967295.); vec2 g = mix(h.xy, h.zw, f.y); return mix(g.x, g.y, f.x) * 2. - 1.; }
float fbm(vec3 p, int n){ float a = .5, s = 0.; for (int i = 0; i < n; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// nearest and second nearest point, and a number for the cell it belongs to
vec3 worley(vec3 p){ vec3 i = floor(p), f = p - i; float a = 9., b = 9., id = 0.; const uvec3 K = uvec3(1597334673u, 3812015801u, 2798796415u); uvec3 q0 = uvec3(ivec3(i) + 63) * K; for (int z = 0; z < 3; z++) { uint qz = q0.z + uint(z) * K.z; for (int y = 0; y < 3; y++) { uint qy = qz ^ (q0.y + uint(y) * K.y); for (int x = 0; x < 3; x++) { vec3 o = vec3(x, y, z) - 1., h = vec3(((q0.x + uint(x) * K.x) ^ qy) * K) * (1. / 4294967295.), d = o + h - f; float q = dot(d, d); if (q < a) { b = a; a = q; id = fract(h.x * 13.7 + h.y * 7.3); } else if (q < b) b = q; } } } return vec3(sqrt(a), sqrt(b), id); }
`;
// the same on a tile that repeats every N cells
export const TILE = /* glsl */`
vec3 t33(vec2 p, float n, float s){ return h33(vec3(mod(p, n) + 7., s + 11.)); }
float tnoise(vec2 p, float n, float s){ vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(t33(i, n, s).x, t33(i + vec2(1,0), n, s).x, f.x), mix(t33(i + vec2(0,1), n, s).x, t33(i + vec2(1,1), n, s).x, f.x), f.y) * 2. - 1.; }
float tfbm(vec2 u, float n, float s, int k){ float a = .5, r = 0.; for (int i = 0; i < k; i++) { r += a * tnoise(u * n, n, s + float(i)); n *= 2.; a *= .5; } return r; }
/** Soft lumps of different weight that never cut each other off. */
float tlump(vec2 p, float n, float s, float r){ vec2 i = floor(p), f = p - i; float a = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = t33(i + o, n, s); vec2 d = o + .15 + .7 * h.xy - f; float k = max(0., 1. - dot(d, d) / (r * r * (.35 + .65 * h.z))); a = a + k * k * (.3 + .7 * fract(h.z * 7.)) * (1. - .5 * a); } return a; }
vec3 tworley(vec2 p, float n, float s){ vec2 i = floor(p), f = p - i; float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = t33(i + o, n, s); vec2 d = o + h.xy - f; float q = dot(d, d); if (q < a) { b = a; a = q; id = h.z; } else if (q < b) b = q; } return vec3(sqrt(a), sqrt(b), id); }
`;

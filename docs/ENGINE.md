# How this build is put together (read before you touch code)

WebGL 2, three.js 0.187 (only for matrices, meshes and textures: every picture shader is our own GLSL 300 es), one self-contained index.html made by vite. Lengths are centimetres. +x is right, +z is towards the camera, the way forward is -z. Gravity in the game is about a third of the real one (330 cm/s2), that is what makes small things look huge.

## Files
| File | What |
|---|---|
| src/core/gl.js | `pass()` fullscreen passes, `target()`, `duo()` (one vertex shader, materials main / depth / vel), `G` shared uniforms, `dice` (the game's own random numbers: never use Math.random in anything that moves) |
| src/core/light.js | the sun, the room (a baked cube), soft light, the tomato tile `tTile`, and LIGHT: the GLSL every surface uses. Fill a `Skin` (p, n, ng, v, base, rough, f0, wet, sss, ao) and call `lit(s, sunlight(p, ng))`. Returns rgb + how much of it is soft light (alpha, used by the corner darkening) |
| src/core/view.js | the passes of one picture: shadow map, plate from above (`tTop`, mirrored by steel, lights things from below), mirror image for the glaze (`tRefl`), main picture (HDR, MSAA by level), corner darkening, depth of field, motion blur, glow, film curve, FXAA. `view.add(name, mesh, mats, 'shadow top refl main vel')`. `view.pre` is a list of functions called just before the main picture |
| src/core/quality.js | the four levels (LEVELS), the ladder of "auto" (LADDER), what the player chose, pictures per second. `view.set(look)` changes what a picture costs, `view.size(w, h, W, H)` how large it is worked out and how large it is shown; both at any moment |
| src/core/lite.js | less to draw where nobody sees it: `thin()` makes a coarser shape, `Box` says whether a thing is outside of a picture, `bunches()` cuts a lawn into pieces |
| src/world/ball.js | the meatball: baked skin (height, paint, cheese), sauce coat map (r thick sauce, g dirt on the cheese, b thin film; `hold` says where thick sauce can stay), rolling physics. Up to six wounds that stay: `scar(kind, at, dir, size, long)` with 1 = hole of a tine, 2 = graze, all in the ball's own frame; `setScar()` moves one, `shut()` turns the holes into short tears when the steel is out (two open holes look like eyes), `heal()` clears them. `cling()` pulls cheese strings |
| src/world/plate.js | porcelain plus one map of all sauce on it (r height, g oil film, b fork marks, a smear). `plate.land()` adds a drop, `plate.depth(x, z)` is a small CPU copy |
| src/world/strands.js, pasta.js, heap.js | rope solver (no three.js in it), its drawing, the cooked rest position (written by tools/settle.mjs) |
| src/world/fork.js | shape of the fork and how the hand moves it: hunt, wait, draw, stab, stuck, pull, carry |
| src/world/splash.js | sauce in the air, and what it leaves behind: `burst()` plays a cooked crown and calls `litter()`, which drops thick blobs round the hit (`dab()`: over several strands at once, or on the china). `settle()` lets them creep and sink. `string()` hangs a thread of sauce or cheese between two places; on the steel it turns into an uneven tongue that gets longer and lets go. It uses its own random numbers (`own`), so looks never change what the fork does |
| src/world/table.js, steam.js | everything far away, the basil leaf, steam |
| src/game/game.js | input, clock, camera, what happens on impact |
| src/audio | CC0 recordings and formulas, cooked together by tools/ears.mjs into two small tapes |

## Graphics levels
Every picture is worked out at w x h and scaled up to the canvas W x H (`grow` and `edge`, on Low `quick`). A new size keeps the history of the old one for one picture, so a step cannot be seen. No level has its own shader: everything is a uniform, a size or a count, so a change never builds anything.

@@TABLE@@

What to know when you add something:
- `tRefl` and `tTop` have another size on every level. In a `duo()` material write `textureLod(tRefl, uv, blur)` as before: it is turned into `seeRefl()`, which corrects the blur. Outside of `duo()` call `seeRefl` / `seeTop` yourself.
- FINE_B and FINE_F are the most looks into the shadow map that a surface takes, `uTaps` may lower them.
- `tTop` can be some pictures old and is drawn in pieces, `uMid` belongs to the finished one.
- A thing with position + `uM`, `uForkM` or `uBallM` (or plain world coordinates) is left out where it is outside of the picture. If the vertex shader moves points more than 2 cm away from that, say so in `Box` (lite.js: `extra`, `KNOWN`), otherwise it vanishes at the edge.
- Shapes with normals and strands get coarser versions by themselves. A shape whose position is not a place (numbers for the vertex shader) must not: shaders with `texelFetch` that are not instanced are left alone.
- Opaque things are drawn near ones first, whatever renderOrder says (20 to 199). Blended ones keep their renderOrder.
- `node tools/devices.mjs --cost --parts --look low --card amd` says what each thing costs, `--pictures` shows all levels side by side, without either it plays on every device and prints a table.

## Rules
- Pictures decide. Render, LOOK at the picture (Read the jpg), compare with refs/, fix, look again. Never call something done from reading code.
- One helper file or class per thing, comments only where something is surprising, in simple English.
- GLSL lives in template strings that are often one long line: never put a // comment in the middle of such a line, it eats the rest.
- textureLod inside loops, never texture(). normalize() of a zero vector makes a broken pixel that the blur spreads into a black block: guard it. Clamp what you return.
- `uView` is 0 main picture, 1 from above, 2 mirror image: skip expensive things when it is not 0.
- pnpm only, never npm or npx. No new dependencies without a very good reason.
- Tools (all headless, all wait for the card by themselves; another job can hold it for 5 minutes, so give every command a timeout of 10 minutes):
  `node tools/look.mjs --at 0.5,3.92 [--cam hero,ball,sauce,pasta,wide,leaf] [--size 1920x1080] [--out .work/name] [--sharp]` stills at game times,
  `node tools/strip.mjs --from 3.8 --n 24 --every 1 --w 640` a strip of pictures to judge movement,
  `node tools/time.mjs --sec 12` frame times (only when asked to), `node tools/play.mjs --runs 9` faults and fairness in Node,
  `node tools/lake.mjs` once in a new folder: copies the real lake for the Node tools.
- The clock is stopped in tools: same input, same picture. The run is in tools/pilot.js (`film`): first stab at 3.87 s, second at about 9.4 s. If your change alters the physics these times move.
- PAUSE in the main folder stops all card work. Never touch the real mouse, never open a window, never push, stop only what you started.
- Speed budget: 60 fps at 1920x1080 on an RTX 4060 for the whole game with several diners at once. A new effect may cost about 1 ms while it is visible and nothing when it is not.

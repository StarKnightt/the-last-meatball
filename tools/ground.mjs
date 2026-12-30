// What you see is what you stand on. Every centimetre of the table, in every place, at the height of the wood and from above: is there ground under it, and only there?
// Then a ball rolls off in 36 directions from every checkpoint: nobody may be lost, nobody may fall anywhere but over the edge, and after a fall you are back within two seconds.
//   node tools/ground.mjs [--step 1]
import { bareGame } from './lib/bare.mjs'; const { TABLE, TOP, blank } = await import('../src/game/ground.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); }, S = arg('step', 1), { game } = await bareGame(), g = blank(); let bad = 0; const no = (...k) => { if (bad++ < 40) console.log('!!', ...k); };
const inside = (x, z) => x >= TOP.x0 && x <= TOP.x1 && z <= TOP.z0 && z >= TOP.z1;
for (let at = 0; at < 6; at++) for (const solved of [0, 1]) {
  game.dinner(); game.cp = at; game.start(at); if (solved) for (const p of game.places.slice(0, at)) p.reset(true); let n = 0, holes = 0, ghosts = 0;
  for (let x = TOP.x0 - 12; x <= TOP.x1 + 12; x += S) for (let z = TOP.z0 + 12; z >= TOP.z1 - 12; z -= S) for (const y of [TABLE, 3]) { n++; game.ground.at(x, z, y, g); const has = g.y > -10, on = inside(x, z); if (on && !has && ++holes < 4) no('hole in place', at, 'at', x, z, 'from y', y); if (!on && has && ++ghosts < 4) no('ground without a table in place', at, 'at', x, z, 'y', g.y); }
  console.log('place', at, solved ? 'solved' : 'fresh ', n, 'points,', holes, 'holes,', ghosts, 'ghosts');
}
const ends = {};
for (let at = 0; at < 7; at++) for (let k = 0; k < 36; k++) {
  game.dinner(); game.cp = at; game.start(at); const a = k / 36 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), b = game.ball.p; game.pilot = () => [dx, dz]; for (const d of game.diners) d.attack = () => false; let over = -1, lost = 0, end = 'stays';
  for (let f = 0; f < 60 * 25; f++) {
    game.ball.armour = 1; if (game.at < 6 && at < 6) game.ball.safe = 9; const x = b.x, y = b.y, z = b.z, m = game.mode, t = game.t; game.frame(1 / 60); if (![b.x, b.y, b.z].every(Number.isFinite)) { no('nowhere', at, k * 10); break; }
    if (game.mode === 'over' && m !== 'over') { over = f; end = 'edge'; if (x > TOP.x0 + .5 && x < TOP.x1 - .5 && z < TOP.z0 - .5 && z > TOP.z1 + .5) no('fell in the middle of the table: place', at, 'direction', k * 10, 'at', x.toFixed(1), z.toFixed(1)); }
    if (m === 'over' && game.mode === 'play') { if ((f - over) / 60 > 2) no('back only after', (f - over) / 60, 's'); break; }
    if (m === 'play' && game.mode === 'play' && game.t < t) { no('the net had to catch: place', at, 'direction', k * 10, 'from', x.toFixed(1), y.toFixed(1), z.toFixed(1)); break; }
    if (game.mode === 'play' && game.at < 6 && b.y < game.floorY(b.x, b.z) - .5) { if (++lost > 60) { no('under the ground: place', at, 'direction', k * 10, 'at', b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1)); break; } } else lost = 0;
    if (game.at > at) { end = 'next place'; break; } if (['caught', 'result', 'end'].includes(game.mode)) { end = game.mode + ' ' + game.by; break; }
  }
  const e = ends[at] ??= {}; e[end] = (e[end] ?? 0) + 1; if (end === 'stays') (e.where ??= []).push([k * 10, Math.round(b.x), Math.round(b.z)].join('/'));
}
for (const k in ends) console.log('from place', k, JSON.stringify(ends[k])); console.log(bad ? bad + ' faults' : 'all ok'); process.exit(bad ? 1 : 0);

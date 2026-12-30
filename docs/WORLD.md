# The whole table: how the game is put together (read after ENGINE.md)

You are a meatball (radius 1.7 cm). The way goes along -z: plate 1 at z 0, wood, plate 2 (steak) at -110, river and napkin, plate 3 (pizza) at -226, the long run on white linen -262 to -462, the kitchen floor (y -76) to the door at -642, the garden. The idea: YOU ARE BAIT. Every place is closed, only a strike meant for you opens it. The brief is PROMPT.md.

| File | What |
|---|---|
| src/game/game.js | clock, modes (play, caught, result, ride, fall, garden, end), checkpoints, hits, near misses, light moods, camera, story |
| src/game/ground.js | one floor under everything: every place answers ground(x, z, y, o) with height, kind, wetness, brake, flow. solids: cylinders and boxes you bump into |
| src/game/diner.js, eaters.js | the law all attackers follow (come, show, lock, strike, stay, leave) and each of them: aim, area, movement, how it holds you when it has you |
| src/game/manners.js | cutlery keeps out of cutlery, of you and of peas: shifts what you see to the side of its path, never when or where a strike lands |
| src/game/solid.js | steel keeps out of tomatoes, bread, glass, china and what stands on the cloth: goes round it, strikes beside it, stands on it, or stabs the tomato (dents, juice, hangs on the tines, drops off). Moves what you see, never when or where a strike lands. New solid things go into its list; tools/through.mjs measures it |
| src/game/bots.js | players made of rules, for tests |
| src/places/place.js | base class, and MOODS: sun, colours and exposure for each place |
| src/places/*.js | one file per place: its looks, its ground, who hunts there and when, how it opens, its camera (shoot) if it needs its own |
| src/world/stuff.js | the kit: Stuff(geometry, kind) with one shader that knows wood, china, steel, steak, bread, linen, tile, fur ...; sheet(), turned(), block(), join(), moved() make shapes |
| src/world/tools.js | shapes of knife, spoon, chopsticks, pizza wheel, bread |
| src/world/plate-break.js | plate 1 when it gives way: the raw faces, how the piece lies (after(r) is also its ground), the sheet of sauce, splinters. The line of the break is in plate.js |
| src/world/stains.js | the sauce track you leave on everything but plate 1. SMEAR: what a thin layer of sauce looks like, use it wherever one lies |
| src/core/pictures.js | scans and photos: import x from '../assets/x.webp?inline'; picture(x, { colour: true }) |

## The contract
- World coordinates everywhere, centimetres. A place adds its things with this.add('name', stuff, 'shadow top refl main'); thing.pose(x, y, z, rx, ry, rz) or thing.M. see(thing, yes) hides and shows it.
- What you SEE and what ground() / limit() / solids say must be the same shape, within a millimetre or two. If you move the one, move the other. Don't change the physics numbers (heights, slopes, widths, times) unless your brief says so: the game is balanced by somebody else at the same time.
- Climbing: you can only roll up slopes under about 9 degrees without a run-up. A step of more than .75 cm is a wall.
- Own materials: use duo() from core/gl.js with { vertex, fragment, uniforms: { ...U(), uPV: G.uPV, uEye: G.uEye, ... } } and LIGHT + lit() + sunlight() from core/light.js, so that warning shadows, bright spots, moods and moving shadow maps work by themselves (look at stuff.js as the example, also for the 'vel' variant of things that move fast). Things drawn into 'refl' or 'main' may read G.tRefl (what the floor mirrors).
- Never put textures or code of others in without a CC0 or public domain licence. What you use goes, resized and packed as webp (ffmpeg, quality about 80, 1024 or 2048 wide), into src/assets/, and its line into CREDITS.md (file, title, author, licence, source page). At most 2.5 MB for one place, less is better.
- Light: MOODS in place.js. Change only the one of your place.
- Speed: the whole picture must stay under 16 ms at 1920x1080 on an RTX 4060 together with everything else. Your place may cost about 3 ms on the card and 1 ms of own work per picture. Triangles: up to 600k for a place, textures up to 40 MB on the card. No allocations in loops that run 120 times a second.
- No faces, no eyes, no mouths, no hands. No brands, no readable text. Not cute. It should look like a very good food photo in warm daylight that happens to be a game.

## Tools (run in your own copy, give every command a timeout of 10 minutes)
- node tools/tour.mjs --at 2:3,2:9.5 --out .work/x [--bot finisher|idle|human|forward] [--size 1280x720] [--n 8 --every 3] [--eval "game.stop = 0"]: pictures of place 2 after 3 and 9.5 seconds with a bot playing. Places: 0 spaghetti, 1 wood, 2 steak, 3 river, 4 pizza, 5 run, 6 floor, 7 garden. --n and --every give a strip in time. Put a free camera in with --eval "game.free = true; view.cam.position.set(..); view.cam.lookAt(..); view.focus = 20".
- node tools/through.mjs [--at 5] [--quick] [--trace "greedy fork\|tomato"]: how deep every tool is in every solid thing, in every state; FAIL when something goes through something.
- node tools/run.mjs --at 2 --runs 3 --trace: the game in Node, no card needed: must run through without faults after your change.
- LOOK at your pictures at full size (Read the jpg), next to a real photo. Name the worst difference, fix it, look again.

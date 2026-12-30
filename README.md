# The last meatball

You are the last meatball on the table. Everybody is hungry, and they have forks, knives, spoons, chopsticks and a pizza
wheel. Roll from the first plate to the end of the table, fall, get past the dog and out into the garden. In a browser tab,
with three.js.

<p align="center">
  <a href="https://starknightt.github.io/the-last-meatball/"><img src="https://img.shields.io/badge/play_it-live-c8421f" alt="Play it live"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-non--commercial-c8421f" alt="Non-commercial license"></a>
  <a href="https://github.com/StarKnightt/the-last-meatball/stargazers"><img src="https://img.shields.io/github/stars/StarKnightt/the-last-meatball?style=flat&color=c8421f" alt="GitHub stars"></a>
</p>

**Play it: https://starknightt.github.io/the-last-meatball/**

**Read the brief it was built from: [PROMPT.md](PROMPT.md).**

It needs WebGL 2 and likes a real graphics card. It was built and measured on an RTX 4060 in Chromium. It can be steered with one
finger, but nobody has tried it on a real phone yet, and not in Firefox or Safari.

| | |
|---|---|
| ![A giant fork stabs the spaghetti next to the meatball](media/stills/1-the-stab.jpg) | ![A slice of pizza is lifted with the meatball on it, strings of cheese hang down](media/stills/3-the-ride.jpg) |
| ![The long run over the white cloth, forks on both sides](media/stills/4-the-long-run.jpg) | ![The meatball in a sunny garden](media/stills/6-finally.jpg) |

*Straight from the page. Nothing is retouched.*

## How it goes

**You are bait.** Every plate is closed, and only a strike that was meant for you can open it. Go to the bright spot, wait, leave
late. A shadow or a sound always warns you first.

Spaghetti, the open table, a steak, a spilled river, a pizza, the long run with everybody after you, the kitchen floor, the garden.
Each place is a checkpoint. Parmesan you roll through is armour for one hit.

## Controls

| | |
|---|---|
| Roll | **W** **A** **S** **D** or arrow keys, a gamepad's left stick, or one finger |
| Look around | the mouse (click once), or the right stick |
| Pause | **Esc** or **P**: resume, start again here, new dinner, graphics, sound, controls |
| After you are caught | any key or a tap: back at the last checkpoint |
| Hold **R** | a new dinner |

| URL option | Effect |
|---|---|
| `at=2` | Starts at a place: 0 spaghetti, 1 wood, 2 steak, 3 river, 4 pizza, 5 the long run, 6 kitchen floor, 7 garden |
| `bot=finisher` | A bot plays |
| `hud=0` | Hides all words |
| `nostar` | Hides the small star note |

## Running it locally

`index.html` is one self-contained file. Open it from disk with a double click. While your graphics card builds the pictures, a
meatball rolls round a plate. That took 10 to 15 seconds the first time here, and about 5 later.

To change it:

```
git clone https://github.com/StarKnightt/the-last-meatball.git
cd the-last-meatball
pnpm install
pnpm dev        # live development server
pnpm build      # rebuilds index.html
pnpm check      # bots play the whole dinner, then the finished page is opened and played
```

How it is put together: [docs/ENGINE.md](docs/ENGINE.md) (pictures) and [docs/WORLD.md](docs/WORLD.md) (places, attackers, rules).
The tools drive the page in headless Chromium and were written for Windows with an NVIDIA card. Install their browser once with
`pnpm exec playwright install chromium`.

## What is real and what is not

There is no video of food in here. Everything you see is 3D and drawn while you play.

- **Made in code:** the first plate with its pasta, sauce and fork, the meatball, the steak, the room, the dog, the water, the
  shapes of nearly everything, all light and all movement.
- **Photo scans (CC0):** the surfaces of the pizza, the bread, the salami, wood, linen, tiles, grass, daisies and the sky.
- **Real recordings (CC0):** most of the table, food, dog and garden sounds, mixed with sounds from formulas.
- **Music:** written and played by code.

Every file with its author and source is in [CREDITS.md](CREDITS.md).

## Speed

Measured with a bot playing, on 30 December 2026. 60 pictures a second needs every one under 16.7 ms.

| Device | Window | Level | Middle | 99 of 100 under |
|---|---|---|---:|---:|
| RTX 4060 | 1920x1080 | Ultra | 7.9 ms | 12.9 ms |
| RTX 4060 | 2560x1440 | Ultra | 11.6 ms | 16.9 ms |
| Radeon inside a Ryzen 5 7600X | 1280x720 | Low | 22.9 ms | 41.7 ms |

Single pictures can take longer, the worst one took 157 ms. **Auto** gives a slower machine fewer pixels.

## What is not good enough yet

- When the six forks pull the cloth in the long run, one sometimes cuts through a saucer or a glass.
- The first two hits on plate 1 hardly show on the meatball.
- The first knife on the steak plate comes very early.
- The river place is all one orange-yellow, and the broken plate looks flat.
- The sleeping dog has no visible head, so some people may not see a dog.
- It was only run on one computer.

## How it was built

Claude Opus 5.6 built it in Claude Code from the brief in [PROMPT.md](PROMPT.md), using the
[world-taste](https://github.com/StarKnightt/world-taste) skill for art direction. One plate and one fork stab were finished first and
had to be approved. Then the whole dinner was built rough, its owner played it, and his notes counted more than the brief. After that,
separate critics, new ones each time, judged the look and the play, worst things first.

## Licence

Free to play, read, change and share, but not to sell: the game and its code are under the [PolyForm Noncommercial License 1.0.0](LICENSE). For anything commercial, ask me first: hi@prasen.dev. The scans and recordings stay CC0, see [CREDITS.md](CREDITS.md).

Built by [Prasenjit Nayak](https://prasen.dev) ([@prasenx](https://x.com/prasenx)).
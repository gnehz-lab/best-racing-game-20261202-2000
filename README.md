# Sundown Circuit

[![make.fun competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/gnehz-lab/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/gnehz-lab/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Entry for the make.fun bounty [Best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

A top-down arcade racing game that runs in the browser from plain static files: no build step, no
libraries, no network. Three circuits in three very different light settings, three cars with
different silhouettes and handling, five AI rivals that follow racing lines and stay close, drifting
with tyre smoke and persistent skid marks, wall sparks, a real start sequence and a results table.
Art and sound are generated in code (canvas 2D and WebAudio).

## Play

```
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Use desktop Chrome with sound on.

### Circuits

| Circuit | Setting | Character |
| --- | --- | --- |
| Lantern Quay | night harbour, lamps and cranes | long wharf straight, a pier hairpin you must brake early for |
| Cinder Mesa | sunset desert, buttes and cacti | fast sweepers, a flat-out kink, one brutal hairpin |
| Hoarfrost Run | snowbound pines | narrow and twisty, with a spiral hairpin |

### Cars

| Car | Silhouette | Handling |
| --- | --- | --- |
| Needle | open-wheel dart | razor grip, instant turn-in, light |
| Bulldog | wide rear-drive muscle | huge top speed, heavy, tail-happy |
| Gecko | short rally hatch | balanced, easy to flick sideways with the handbrake |

### Controls

| Key | Action |
| --- | --- |
| Arrow Up / W | throttle |
| Arrow Down / S | brake, then reverse |
| Arrow Left, Right / A, D | steer |
| Space | handbrake (drift) |
| P or Esc | pause |
| R | restart the race |
| T | put the car back on the track if stuck |
| M | mute |
| Enter | confirm in menus (mouse clicks also work) |

Laps can be 1, 2, 3 or 5 (menu row "LAPS").

Braking early matters: grip is shared between braking and turning, so trail-braking into a corner
costs cornering grip. Sitting in a rival's slipstream gives extra speed on the straights.

## Screenshots

`node tools/shoot.mjs` serves `game/`, launches headless Chrome and writes the JPEGs listed in
`shots.json` into `screenshots/`. The `?shot=...&seed=1` URLs run the game with a fixed time step and
a seeded RNG up to a given moment (`t=` seconds) and freeze the frame, so the images are repeatable.
Shot names: `race`, `grid`, `title`, `finish`. Optional parameters: `track` (0-2), `car` (0-2), `t`. In shot
mode the player car is driven by an autopilot that also taps the handbrake on fast bends, so the stills show
real drifts with smoke and skid marks.

## Real-input playtest

`node tools/playtest.mjs [--laps 1|2|3|5] [--track 0-2] [--car 0-2] [--shot results.jpg]` opens the game
normally (no `?shot`) in headless Chrome, picks circuit, car and laps on the title screen and starts the
race with real key events (`Input.dispatchKeyEvent`: arrows, Enter, then W/S/A/D held and released by a
simple bang-bang controller). The controller reads the read-only `window.__game.snapshot()` hook, which
returns plain data (speed, lap, place, the next racing-line target). The tool reports speed, the lap
counter, the finish and results screen, then tests Enter (race again), P (pause and resume), R (restart),
Esc plus the pause menu (quit to menu), prints the frame rate the page achieved and every console
error or warning, and exits non-zero if any check fails.

## Hand-in

```
rm -rf out && mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output folder and writes `dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, unchanged from the kit).

## File map

```
main.ts                 hand-in program (copies game + screenshots, writes dossier.json)
serve.ts                tiny static server for local play
shots.json              screenshot list with deterministic ?shot= URLs
tools/shoot.mjs         headless-Chrome screenshot tool (DevTools protocol)
tools/playtest.mjs      real-key-event playtest: title -> race -> laps -> results -> pause/restart/menu
vendor/makefun-game.ts  the kit's dossier library (unchanged)
game/index.html         page with one canvas
game/src/
  main.js               entry point
  game.js               game flow: title, countdown, race, pause, results; fixed-step loop; shot modes
  config.js             car specs, rival roster, colour themes
  track-data.js         control points of the three circuits
  track.js              builds the road: centreline, edges, curvature, racing line, speed profile, queries
  scenery.js            places trackside objects per circuit
  car.js                car state and gearbox/revs
  physics.js            vehicle dynamics (grip cap, handbrake slide, surfaces)
  collisions.js         walls (scrapes, sparks) and car-to-car contact
  ai.js                 rival drivers: racing line pursuit, braking, overtaking room
  race.js               grid, countdown, laps, timing, positions, gaps, rubber banding, results
  effects.js            tyre smoke, dust, sparks, persistent skid-mark layer
  camera.js             chase camera that leads, zooms out with speed and shakes on hits
  patterns.js           procedural textures (water, sand, snow, tarmac) and soft sprites
  render.js             composes a frame of the world
  render-track.js       ground, run-off, parallax walls, tarmac, kerbs, start line, skid layer
  render-scenery.js     lamps, containers, cranes, buttes, pines, grandstands, the start gantry
  render-cars.js        the three car silhouettes
  render-fx.js          smoke, sparks, speed streaks, weather, vignette
  hud.js                position, lap, standings, circuit map, speedometer, lap times, lights
  ui.js                 drawing primitives for panels, text, buttons
  menu.js               title screen, pause menu, results table
  audio.js              WebAudio synth: engine, tyres, impacts, beeps, fanfare
  input.js              keyboard state
  records.js            best lap per circuit in localStorage
  mathx.js, rng.js      helpers and the seeded random generator
```

## License

MIT, see `LICENSE`.

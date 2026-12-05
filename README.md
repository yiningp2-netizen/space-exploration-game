# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yiningp2-netizen/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yiningp2-netizen/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starlight Drift** — a complete, original space exploration game for make.fun's
“Make the best space exploration game” bounty
(<https://make.fun/bounty/best-space-exploration-game-20261204-1200>, $175, top 50 share,
deadline 2026-12-07 20:00 Asia/Shanghai).

Pilot the survey skiff *Kestrel* across the Veridian Reach: six sites worth reaching
(a molten world, an ocean world, a ringed giant, a desert rock, an ice world and a
derelict station), fuel that makes every route a decision, drifting asteroid belts,
hidden anomalies, and a discovery log that records everything you find. Survey all
six sites, then dock at Haven Beacon to bring the survey home. Run out of fuel or
lose the hull in the rocks and the Kestrel is lost.

## Run it

```sh
node dev-serve.mjs
# open http://localhost:8080
```

No build step, no network requests, no libraries: plain static files under `game/`,
vanilla JavaScript and canvas, with sounds synthesized in code by WebAudio.

## Controls

- **W / ↑** thrust · **A / D / ← / →** turn · **S / ↓** brake
- **Click** anywhere to set an autopilot waypoint (any key cancels it)
- Slow down near a site to scan it; dock slow at a beacon or depot to refuel
- **P / Esc** pause · **M** sound on/off · **R** restart · **Enter / click** to launch

## Layout

- `game/index.html` — the page; `game/src/` is the game, one file per job:
  `config.js` (tuning and the map), `world.js` (simulation), `ship.js` (flight physics
  and autopilot), `input.js` (keyboard and mouse), `render.js` (canvas drawing, HUD,
  log and screens), `log.js` (discovery log), `audio.js` (synthesized sounds),
  `shots.js` (deterministic screenshot scenes), `main.js` (boot and the game loop),
  `random.js` (seeded random source).
- `main.ts` — the make.fun hand-in program (Node 22, standard library only).
- `screenshots/` — 3 real renders of the game: title, in flight, and survey complete.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>

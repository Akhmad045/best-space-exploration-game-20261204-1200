[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Akhmad045/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Akhmad045/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starwarden — Chart the Ember Reach

A space exploration game for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

You are a survey pilot of the Cartographers' Guild, sent to chart the Ember Reach — a lost star sector with six named worlds, a burning sun, asteroid belts, and corsairs that wake the moment you start charting. Scan every world, land on them to harvest what they hold, sell your cargo at Guild Station, upgrade the skiff, find the Ancient Beacon on the dead world The Hollow, and come home.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server, e.g. `node serve.ts`). No network, no build step, no libraries — vanilla JavaScript canvas, a hand-written sector simulation, and procedural WebAudio sounds.

| Action | Key | What it does |
| --- | --- | --- |
| Thrust | WASD / arrows | Fly the skiff (drift is real; fuel burns while you thrust) |
| Scan | hold E | Chart the world beside you — pays a survey fee, wakes the pirates |
| Land | L | Touch down on a charted world and harvest its resource |
| Fire cannon | click | Shoot corsairs (salvage pays) |
| Sell cargo | C | Sell at Guild Station while docked |
| Upgrades | U | Open the Guild Exchange: fuel tank, hull plating, shield, scanner, engine |
| Eat bio-ration | Q | +40 oxygen from a bio-sample |
| Star map | M | Full-sector map with every world, belt and corsair |
| Pause / mute | P or Esc / N | Pause the game / silence the Reach |

## Surviving the Reach

- **Fuel** is the route decision: every burn costs fuel, and the only refills are docking at Guild Station or mining fuel ice on Ivo. **Oxygen** is a second clock — it drains always, refills at the station, and a bio-sample is a field ration.
- **Scanning** a world charts it (+25 credits) and writes a named entry in the discovery log. **Landing** harvests 3–5 of the world's resource — alloys on Keth and Solmire, bio-samples on Virelle and Nara's Tide, fuel ice on Ivo, and the relic on The Hollow.
- **Solar flares** come every 45 seconds: a warning, then ten seconds of burning hull — unless you shelter behind a world or dock. **Asteroid belts** drift between the worlds; a hit costs 8 hull and shatters the rock. **Corsairs** chase and shoot once you start charting; the cannon answers, and a wreck pays salvage.
- **Win** by charting all six worlds, recovering the Ancient Beacon, and docking at Guild Station. **Lose** when the hull gives out or the oxygen runs dry.

## The code

One job per file, named for what it does, under `game/src/`: `config` (tuning + palette + world definitions), `random` (seeded RNG), `sector` (the Reach: sun, station, worlds, belts, stars), `ship` (thrust, drift, fuel), `resources` (cargo, prices, upgrades), `pirates` (corsair chase + fire), `logbook` (discovery log), `audio` (procedural WebAudio), `input` (keyboard + mouse), `render` (canvas drawing, HUD, star map, screens), `shots` (staged screenshot scenes + autopilot), `main` (boot + loop). The four screenshots are real renders of the game's own code (`?shot=start|map|flare|won&seed=1`), taken with Playwright's bundled Chromium.

Referral: `4g7knchf`

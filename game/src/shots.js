// Staged, deterministic scenes for screenshots (?shot=start|map|flare|won&seed=N)
// and the autopilot helpers the playtest drives. Each scene is built from the
// game's own rules — no fake states, only staged ones.
import { CONFIG } from './config.js';
import { startGame } from './world.js';
import { addLogEntry } from './logbook.js';

function chartWorld(game, world, silent = false) {
  world.charted = true;
  game.stats.charted += 1;
  if (!silent) addLogEntry(game.log, `Charted ${world.name} — ${world.desc}.`, 'find');
}

export function applyShot(game, name) {
  const sector = game.sector;
  const ship = game.ship;
  if (name === 'start') {
    game.screen = 'title';
    return;
  }
  startGame(game);
  if (name === 'map') {
    // Mid-game depth: three worlds charted, a stocked hold, the star map open.
    chartWorld(game, sector.worlds[0]);
    chartWorld(game, sector.worlds[1]);
    chartWorld(game, sector.worlds[4]);
    ship.cargo.bio = 4; ship.cargo.alloy = 3; ship.cargo.fuelice = 2;
    ship.credits = 120;
    game.stats.creditsEarned = 145;
    ship.fuel = 78; ship.hull = 84; ship.oxygen = 91;
    game.time = 320;
    const target = sector.worlds[2];
    ship.x = target.x - target.radius - 220;
    ship.y = target.y + 60;
    addLogEntry(game.log, `Harvested 4 bio-samples on ${sector.worlds[0].name}.`, 'find');
    addLogEntry(game.log, 'Asteroid field ahead — plotting a course around it.', 'warn');
    addLogEntry(game.log, `Sold cargo at the Guild exchange for +96 credits.`, 'info');
    return 'map';
  }
  if (name === 'flare') {
    // Hazard moment: flare burning, hull hurt, a corsair closing in.
    chartWorld(game, sector.worlds[0]);
    chartWorld(game, sector.worlds[3]);
    ship.cargo.bio = 2; ship.cargo.alloy = 5;
    ship.credits = 85;
    game.stats.creditsEarned = 110;
    ship.fuel = 54; ship.hull = 62; ship.oxygen = 70;
    game.time = 540;
    game.flare.active = true;
    game.flare.left = 8;
    game.flare.warning = false;
    const target = sector.worlds[3];
    ship.x = target.x - target.radius - 260;
    ship.y = target.y - 80;
    // A corsair closing in, and rocks drifting near the ship.
    const pirate = game.pirates[0];
    pirate.active = true;
    pirate.x = ship.x + 260;
    pirate.y = ship.y - 140;
    let placed = 0;
    for (const rock of sector.asteroids) {
      if (placed >= 6) break;
      rock.x = ship.x + 180 + placed * 70;
      rock.y = ship.y - 160 + (placed % 3) * 120;
      rock.vx = -8; rock.vy = 4;
      placed += 1;
    }
    addLogEntry(game.log, 'SOLAR FLARE — seek a world shadow or dock!', 'warn');
    addLogEntry(game.log, 'Pirate fire — hull hit!', 'warn');
    addLogEntry(game.log, `Charted ${sector.worlds[3].name} — ${sector.worlds[3].desc}.`, 'find');
    return 'play';
  }
  if (name === 'won') {
    // Victory: every world charted, Beacon aboard, docked at home.
    for (const w of sector.worlds) chartWorld(game, w, true);
    game.beacon = true;
    ship.cargo.relic = 1;
    ship.credits = 340;
    game.stats.creditsEarned = 340;
    ship.fuel = 88; ship.hull = 92; ship.oxygen = 96;
    game.time = 1240;
    ship.x = sector.station.x;
    ship.y = sector.station.y;
    ship.docked = true;
    addLogEntry(game.log, 'ANCIENT BEACON recovered on The Hollow — a star-map older than the Guild. Return home!', 'find');
    addLogEntry(game.log, 'CHARTER COMPLETE — the Ember Reach is mapped. The Guild salutes you.', 'find');
    game.won = true;
    game.screen = 'won';
    return 'won';
  }
  return 'play';
}

// Autopilot helpers for the live playtest (driven by real keys in shots.mjs):
// find the nearest uncharted world and a parking point just off its edge.
export function autopilotTarget(game) {
  const ship = game.ship;
  let best = null;
  let bestDist = Infinity;
  for (const w of game.sector.worlds) {
    if (w.charted) continue;
    const d = Math.hypot(w.x - ship.x, w.y - ship.y);
    if (d < bestDist) { bestDist = d; best = w; }
  }
  if (!best) return null;
  return { world: best, x: best.x + best.radius + 80, y: best.y };
}

export function autopilotStationTarget(game) {
  return { x: game.sector.station.x, y: game.sector.station.y + 90 };
}

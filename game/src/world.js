// Starwarden rules: one game state, one step. Ties the ship, the sector, the
// pirates, the flares, the logbook and the win/lose conditions together. DOM-free
// so node --test can drive it; main.js owns the canvas, the input and the loop.
import { CONFIG, STEP } from './config.js';
import { createRandom } from './random.js';
import { generateSector, nearestWorld, distanceToStation } from './sector.js';
import { createShip, stepShip } from './ship.js';
import { buyUpgrade, cargoValue, scanRange, scanSeconds, sellCargo } from './resources.js';
import { createLogbook, addLogEntry } from './logbook.js';
import { createPirates, stepPirate } from './pirates.js';

export { STEP };

export function createGame(seed = 1) {
  const rng = createRandom(seed * 7919 + 13);
  const sector = generateSector(seed);
  return {
    seed,
    rng,
    sector,
    ship: createShip(),
    pirates: createPirates(rng, sector),
    bolts: [],
    log: createLogbook(),
    flare: { timer: CONFIG.flareCycleSeconds, active: false, warning: false, left: 0 },
    time: 0,
    screen: 'title',
    won: false,
    lost: false,
    cause: '',
    beacon: false,
    piratesAwake: false,
    stats: { charted: 0, harvested: 0, kills: 0, creditsEarned: 0, shotsFired: 0 },
    shake: 0,
    events: [],
  };
}

export function startGame(game) {
  game.screen = 'play';
  addLogEntry(game.log, 'Guild charter signed. Chart the Ember Reach and find the Ancient Beacon.', 'quest');
  addLogEntry(game.log, 'Guild Station behind you — dock to sell cargo and buy upgrades.', 'info');
}

export function score(game) {
  return game.stats.creditsEarned + game.stats.charted * 50 + (game.beacon ? 200 : 0);
}

function damageHull(game, amount, cause) {
  const ship = game.ship;
  if (ship.upgrades.shield) amount *= 0.5;
  ship.hull = Math.max(0, ship.hull - amount);
  game.shake = Math.max(game.shake, 6);
  if (ship.hull <= 0) {
    game.lost = true;
    game.cause = cause;
    game.screen = 'over';
  }
}

function shelteredNearWorld(game) {
  const { world, edgeDistance } = nearestWorld(game.sector, game.ship.x, game.ship.y);
  return world && edgeDistance < 120;
}

export function stepGame(game, input = {}, dt = STEP) {
  if (game.screen !== 'play') return;
  const ship = game.ship;
  game.time += dt;
  game.log.time = game.time;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 20);
  game.events = [];

  // --- Docking: near the station the ship is docked, safe, refuelling. ---
  const stationDist = distanceToStation(game.sector, ship.x, ship.y);
  const wasDocked = ship.docked;
  ship.docked = stationDist <= CONFIG.dockRange;
  if (ship.docked) {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + CONFIG.dockFuelPerSecond * dt);
    ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + CONFIG.dockOxygenPerSecond * dt);
    ship.hull = Math.min(ship.maxHull, ship.hull + CONFIG.stationRepairPerSecond * dt);
    if (!wasDocked) addLogEntry(game.log, 'Docked at Guild Station. Fuel, oxygen and hull restoring.', 'info');
  }

  // --- Oxygen is a second clock; bio-samples are field rations. ---
  if (!ship.docked) ship.oxygen = Math.max(0, ship.oxygen - CONFIG.oxygenDrainPerSecond * dt);
  if (ship.oxygen <= 0) {
    game.lost = true;
    game.cause = 'Oxygen depleted — the Reach keeps its silence.';
    game.screen = 'over';
    return;
  }

  // --- Movement (frozen while landed on a world). ---
  if (ship.landed) {
    ship.landed.timer -= dt;
    if (ship.landed.timer <= 0) {
      const world = ship.landed.world;
      const amount = game.rng.int(CONFIG.harvestMin, CONFIG.harvestMax);
      if (world.kind === 'beacon') {
        ship.cargo.relic += 1;
        game.beacon = true;
        addLogEntry(game.log, `ANCIENT BEACON recovered on ${world.name} — a star-map older than the Guild. Return home!`, 'find');
      } else {
        ship.cargo[world.resource] += amount;
        addLogEntry(game.log, `Harvested ${amount} ${world.resource === 'bio' ? 'bio-samples' : world.resource === 'alloy' ? 'alloys' : 'fuel ice'} on ${world.name}.`, 'find');
      }
      world.landings += 1;
      game.stats.harvested += 1;
      ship.landed = null;
    }
  } else {
    stepShip(ship, input, dt, CONFIG);
  }

  // --- Scanning: hold E near an uncharted world. ---
  const near = nearestWorld(game.sector, ship.x, ship.y);
  if (input.scan && !ship.landed && near.world && !near.world.charted && near.edgeDistance <= scanRange(ship)) {
    if (!ship.scanning || ship.scanning.worldId !== near.world.id) {
      ship.scanning = { worldId: near.world.id, progress: 0 };
    }
    ship.scanning.progress += dt;
    ship.fuel = Math.max(0, ship.fuel - (CONFIG.scanCost * dt) / scanSeconds(ship));
    if (ship.scanning.progress >= scanSeconds(ship)) {
      near.world.charted = true;
      game.stats.charted += 1;
      ship.credits += CONFIG.scanFee;
      game.stats.creditsEarned += CONFIG.scanFee;
      addLogEntry(game.log, `Charted ${near.world.name} — ${near.world.desc}. Survey fee +${CONFIG.scanFee} cr.`, 'find');
      if (!game.piratesAwake) {
        game.piratesAwake = true;
        for (const p of game.pirates) p.active = true;
        addLogEntry(game.log, 'Movement on the long-range scope — void pirates are circling.', 'warn');
      }
      ship.scanning = null;
    }
  } else {
    ship.scanning = null;
  }

  // --- Landing: press L beside a charted world. ---
  if (input.land && !ship.landed && near.world && near.world.charted && near.edgeDistance <= CONFIG.landRange) {
    ship.landed = { world: near.world, timer: CONFIG.landSeconds };
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelLandingCost);
    ship.vx = 0; ship.vy = 0;
    addLogEntry(game.log, `Touchdown on ${near.world.name}. Survey team out — hold position.`, 'info');
  }

  // --- Trading at the station. ---
  if (input.sell && ship.docked) {
    const value = cargoValue(ship.cargo);
    if (value > 0) {
      const earned = sellCargo(ship.cargo);
      ship.credits += earned;
      game.stats.creditsEarned += earned;
      addLogEntry(game.log, `Sold cargo at the Guild exchange for +${earned} credits.`, 'info');
    }
  }
  if (input.buy && ship.docked) {
    if (buyUpgrade(ship, input.buy)) {
      addLogEntry(game.log, `Installed ${CONFIG.upgrades[input.buy].label} (${CONFIG.upgrades[input.buy].cost} cr).`, 'info');
    }
  }
  if (input.useBio && ship.cargo.bio > 0) {
    ship.cargo.bio -= 1;
    ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + CONFIG.oxygenBioRestore);
    addLogEntry(game.log, 'Ate a field ration — oxygen restored.', 'info');
  }

  // --- Cannon: click fires a bolt toward the aim point. ---
  if (input.fire && !ship.landed) {
    const dx = (input.aimX ?? ship.x) - ship.x;
    const dy = (input.aimY ?? ship.y) - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    game.bolts.push({
      x: ship.x + (dx / len) * 22,
      y: ship.y + (dy / len) * 22,
      vx: (dx / len) * CONFIG.cannonSpeed,
      vy: (dy / len) * CONFIG.cannonSpeed,
      life: CONFIG.cannonRange / CONFIG.cannonSpeed,
    });
    game.stats.shotsFired += 1;
    game.events.push('fire');
  }
  for (const bolt of game.bolts) {
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
  }
  game.bolts = game.bolts.filter((b) => b.life > 0);
  for (const bolt of game.bolts) {
    for (const pirate of game.pirates) {
      if (!pirate.alive) continue;
      if (Math.hypot(pirate.x - bolt.x, pirate.y - bolt.y) < 26) {
        pirate.hp -= CONFIG.cannonDamage;
        bolt.life = 0;
        if (pirate.hp <= 0) {
          pirate.alive = false;
          const salvage = game.rng.int(CONFIG.pirateSalvageMin, CONFIG.pirateSalvageMax);
          ship.credits += salvage;
          game.stats.creditsEarned += salvage;
          game.stats.kills += 1;
          addLogEntry(game.log, `Corsair destroyed — salvaged +${salvage} credits.`, 'find');
        }
        break;
      }
    }
  }
  game.bolts = game.bolts.filter((b) => b.life > 0);

  // --- Pirates chase and shoot. ---
  for (const pirate of game.pirates) {
    if (stepPirate(pirate, ship, dt, CONFIG) === 'shot' && !ship.docked) {
      damageHull(game, CONFIG.pirateShotDamage, 'Shot down by void pirates.');
      addLogEntry(game.log, 'Pirate fire — hull hit!', 'warn');
      if (game.lost) return;
    }
  }

  // --- Asteroids drift; a hit shatters the rock and dents the hull. ---
  for (const rock of game.sector.asteroids) {
    if (!rock.active) continue;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 60 || rock.x > CONFIG.sectorWidth - 60) rock.vx *= -1;
    if (rock.y < 60 || rock.y > CONFIG.sectorHeight - 60) rock.vy *= -1;
    if (!ship.landed && !ship.docked && Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.radius + CONFIG.shipRadius) {
      rock.active = false;
      damageHull(game, CONFIG.asteroidDamage, 'Hull torn open in an asteroid field.');
      addLogEntry(game.log, 'Asteroid impact — hull breached!', 'warn');
      if (game.lost) return;
    }
  }

  // --- Solar flares: warning, then burn. Docked or planet-sheltered ships are safe. ---
  const flare = game.flare;
  if (!flare.active) {
    flare.timer -= dt;
    flare.warning = flare.timer <= CONFIG.flareWarningSeconds;
    if (flare.timer <= 0) {
      flare.active = true;
      flare.left = CONFIG.flareDurationSeconds;
      addLogEntry(game.log, 'SOLAR FLARE — seek a world shadow or dock!', 'warn');
    }
  } else {
    flare.left -= dt;
    if (!ship.docked && !shelteredNearWorld(game)) {
      const dmg = CONFIG.flareDamagePerSecond * dt * (ship.upgrades.shield ? 0.5 : 1);
      ship.hull = Math.max(0, ship.hull - dmg);
      if (ship.hull <= 0) {
        game.lost = true;
        game.cause = 'Burned out in a solar flare.';
        game.screen = 'over';
        return;
      }
    }
    if (flare.left <= 0) {
      flare.active = false;
      flare.timer = CONFIG.flareCycleSeconds;
      flare.warning = false;
      addLogEntry(game.log, 'Flare passed. The Reach is quiet again.', 'info');
    }
  }

  // --- Victory: every world charted, the Beacon aboard, home at the station. ---
  const chartedCount = game.sector.worlds.filter((w) => w.charted).length;
  if (chartedCount >= game.sector.worlds.length && game.beacon && ship.docked) {
    game.won = true;
    game.screen = 'won';
    addLogEntry(game.log, 'CHARTER COMPLETE — the Ember Reach is mapped. The Guild salutes you.', 'find');
  }
}

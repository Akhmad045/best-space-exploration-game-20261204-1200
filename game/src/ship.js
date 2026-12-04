// The survey skiff: thrust, drift, fuel. Pure movement — no DOM, no rendering.
import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 720, y: 720,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: CONFIG.fuelMax,
    maxFuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    maxHull: CONFIG.hullMax,
    oxygen: CONFIG.oxygenMax,
    maxOxygen: CONFIG.oxygenMax,
    credits: 0,
    cargo: { bio: 0, alloy: 0, fuelice: 0, relic: 0 },
    upgrades: { tank: false, plating: false, shield: false, scanner: false, engine: false },
    scanning: null,
    landed: null,
    docked: false,
    thrusting: false,
  };
}

export function shipAccel(config, upgrades) {
  return config.shipAccel * (upgrades.engine ? 1 + config.upgrades.engine.accelBonus : 1);
}

export function stepShip(ship, input, dt, config) {
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  const thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const len = Math.hypot(ax, ay);
    const accel = shipAccel(config, ship.upgrades);
    ship.vx += (ax / len) * accel * dt;
    ship.vy += (ay / len) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - config.fuelBurnPerSecond * dt);
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  const drag = Math.exp(-config.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > config.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * config.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * config.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(config.sectorWidth - 40, ship.x));
  ship.y = Math.max(40, Math.min(config.sectorHeight - 40, ship.y));
}

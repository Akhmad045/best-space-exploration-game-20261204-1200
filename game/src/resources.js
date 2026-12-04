// Cargo, credits and Guild-station upgrades. Pure numbers — no DOM.
import { CONFIG } from './config.js';

export function createCargo() {
  return { bio: 0, alloy: 0, fuelice: 0, relic: 0 };
}

export function cargoValue(cargo) {
  return cargo.bio * CONFIG.prices.bio
    + cargo.alloy * CONFIG.prices.alloy
    + cargo.fuelice * CONFIG.prices.fuelice
    + cargo.relic * CONFIG.prices.relic;
}

export function cargoCount(cargo) {
  return cargo.bio + cargo.alloy + cargo.fuelice + cargo.relic;
}

export function sellCargo(cargo) {
  const value = cargoValue(cargo);
  cargo.bio = 0; cargo.alloy = 0; cargo.fuelice = 0; cargo.relic = 0;
  return value;
}

// Buy an upgrade at the station. Returns true when the purchase lands.
export function buyUpgrade(ship, id) {
  const def = CONFIG.upgrades[id];
  if (!def || ship.upgrades[id] || ship.credits < def.cost) return false;
  ship.credits -= def.cost;
  ship.upgrades[id] = true;
  if (id === 'tank') {
    ship.maxFuel += def.maxFuelBonus;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + def.maxFuelBonus);
  }
  if (id === 'plating') {
    ship.maxHull += def.maxHullBonus;
    ship.hull = Math.min(ship.maxHull, ship.hull + def.maxHullBonus);
  }
  return true;
}

export function scanRange(ship) {
  return CONFIG.scanRange + (ship.upgrades.scanner ? CONFIG.upgrades.scanner.scanRangeBonus : 0);
}

export function scanSeconds(ship) {
  return ship.upgrades.scanner ? CONFIG.upgrades.scanner.scanSeconds : CONFIG.scanSeconds;
}

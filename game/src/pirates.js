// Void pirates: corsairs that wake once the first world is charted, chase the
// skiff, and fire. Pure chase/fire rules — the cannon bolts live in world.js.
import { CONFIG } from './config.js';

export function createPirates(rng, sector) {
  const pirates = [];
  for (let i = 0; i < 2; i += 1) {
    const edge = rng.pick(['top', 'bottom', 'left', 'right']);
    let x = sector.sun.x;
    let y = sector.sun.y;
    if (edge === 'top') { x = rng.range(600, 5400); y = 200; }
    if (edge === 'bottom') { x = rng.range(600, 5400); y = CONFIG.sectorHeight - 200; }
    if (edge === 'left') { x = 200; y = rng.range(600, 3600); }
    if (edge === 'right') { x = CONFIG.sectorWidth - 200; y = rng.range(600, 3600); }
    pirates.push({
      x, y, vx: 0, vy: 0,
      hp: CONFIG.pirateHp, fireTimer: rng.range(1, 2),
      alive: true, active: false, angle: 0,
    });
  }
  return pirates;
}

// Step one pirate. Returns 'shot' when it fires at the ship.
export function stepPirate(pirate, ship, dt, config) {
  if (!pirate.alive || !pirate.active) return null;
  const dx = ship.x - pirate.x;
  const dy = ship.y - pirate.y;
  const dist = Math.hypot(dx, dy) || 1;
  pirate.angle = Math.atan2(dy, dx);
  if (dist < config.pirateChaseRange) {
    const speed = 150;
    pirate.vx += (dx / dist) * speed * dt;
    pirate.vy += (dy / dist) * speed * dt;
  }
  const drag = Math.exp(-0.8 * dt);
  pirate.vx *= drag; pirate.vy *= drag;
  const sp = Math.hypot(pirate.vx, pirate.vy);
  if (sp > 170) { pirate.vx = (pirate.vx / sp) * 170; pirate.vy = (pirate.vy / sp) * 170; }
  pirate.x += pirate.vx * dt;
  pirate.y += pirate.vy * dt;
  pirate.fireTimer -= dt;
  if (pirate.fireTimer <= 0 && dist < config.pirateShotRange) {
    pirate.fireTimer = config.pirateFireSeconds;
    return 'shot';
  }
  if (pirate.fireTimer <= 0) pirate.fireTimer = 0.4;
  return null;
}

// The Ember Reach sector: sun, Guild station, six named worlds, three asteroid
// belts and the pirates that wait in them. Generated from one seed so every run
// with the same seed is the same sector.
import { CONFIG, WORLD_DEFS, WORLD_COLORS } from './config.js';
import { createRandom } from './random.js';

export function generateSector(seed) {
  const rng = createRandom(seed);
  const sun = { x: CONFIG.sectorWidth / 2, y: CONFIG.sectorHeight / 2, radius: 190 };
  const station = { x: 420, y: 380, radius: 46 };
  const worlds = WORLD_DEFS.map((def, i) => {
    // Spread the worlds on a loose ring around the sun, each at its own angle.
    const angle = (i / WORLD_DEFS.length) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const dist = rng.range(1250, 1750);
    const x = Math.max(320, Math.min(CONFIG.sectorWidth - 320, sun.x + Math.cos(angle) * dist));
    const y = Math.max(320, Math.min(CONFIG.sectorHeight - 320, sun.y + Math.sin(angle) * dist * 0.78));
    const radius = def.kind === 'beacon' ? 52 : rng.range(58, 92);
    return {
      id: i,
      kind: def.kind,
      name: def.name,
      resource: def.resource,
      desc: def.desc,
      x, y, radius,
      colors: WORLD_COLORS[def.kind],
      charted: false,
      landings: 0,
      angleSeed: rng.range(0, Math.PI * 2),
    };
  });
  // Three asteroid belts: arcs of drifting rocks between the worlds.
  const asteroids = [];
  for (let b = 0; b < 3; b += 1) {
    const cx = rng.range(1400, CONFIG.sectorWidth - 1400);
    const cy = rng.range(900, CONFIG.sectorHeight - 900);
    const count = rng.int(14, 18);
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(120, 420);
      asteroids.push({
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
        radius: rng.range(10, 26),
        vx: rng.range(-14, 14),
        vy: rng.range(-14, 14),
        spin: rng.range(-1, 1),
        angle: rng.range(0, Math.PI * 2),
        active: true,
      });
    }
  }
  // Starfield: fixed background stars, seeded so screenshots are stable.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng.range(0, CONFIG.sectorWidth),
      y: rng.range(0, CONFIG.sectorHeight),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  return { seed, sun, station, worlds, asteroids, stars };
}

export function nearestWorld(sector, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const w of sector.worlds) {
    const d = Math.hypot(w.x - x, w.y - y) - w.radius;
    if (d < bestDist) { bestDist = d; best = w; }
  }
  return { world: best, edgeDistance: bestDist };
}

export function distanceToStation(sector, x, y) {
  return Math.hypot(sector.station.x - x, sector.station.y - y) - sector.station.radius;
}

// Canvas rendering for Starwarden: the sector view, the Guild HUD (resources,
// log, minimap, objective), the star-map overlay, and the title/pause/end screens.
// Everything is drawn from the game state — no images, no fonts from the network.
import { CONFIG } from './config.js';
import { cargoCount } from './resources.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(223,230,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h - 5);
  ctx.textAlign = 'left';
}

function drawWorld(ctx, world, time, cam) {
  const sx = world.x - cam.x;
  const sy = world.y - cam.y;
  const r = world.radius;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 1.7);
  glow.addColorStop(0, world.colors.land + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body: sea, land patches, clouds.
  ctx.fillStyle = world.colors.sea;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = world.colors.land;
  for (let i = 0; i < 5; i += 1) {
    const a = world.angleSeed + (i * 1.7);
    const d = r * 0.45;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = world.colors.cloud;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = world.angleSeed * 2 + i * 2.1 + time * 0.02;
    ctx.beginPath();
    ctx.arc(sx, sy, r * (0.55 + i * 0.14), a, a + 1.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Charted ring + label.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (world.charted) {
    ctx.strokeStyle = '#f4b942';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f4b942';
    ctx.fillText(`✓ ${world.name}`, sx, sy - r - 18);
  } else {
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText(`? ${world.name}`, sx, sy - r - 18);
  }
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa0cc';
  ctx.fillText(world.desc, sx, sy + r + 20);
}

function drawShip(ctx, ship, time, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 6;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flick);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8ecf5';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 10);
  ctx.lineTo(5, 13);
  ctx.lineTo(0, 8);
  ctx.lineTo(-5, 13);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4b942';
  ctx.beginPath();
  ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3dd6c2';
  ctx.fillRect(-8, 8, 3, 4);
  ctx.fillRect(5, 8, 3, 4);
  ctx.restore();
}

function drawStation(ctx, station, time, cam) {
  const sx = station.x - cam.x;
  const sy = station.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * station.radius * 0.55, Math.sin(a) * station.radius * 0.55);
    ctx.lineTo(Math.cos(a) * station.radius, Math.sin(a) * station.radius);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GUILD STATION', sx, sy - station.radius - 14);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa0cc';
  ctx.fillText('dock · sell · upgrade', sx, sy + station.radius + 18);
}

function drawAsteroid(ctx, rock, cam) {
  const sx = rock.x - cam.x;
  const sy = rock.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6b7280';
  ctx.strokeStyle = '#9aa3b2';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPirate(ctx, pirate, cam) {
  const sx = pirate.x - cam.x;
  const sy = pirate.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(pirate.angle);
  ctx.fillStyle = '#c22e4a';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5d5d';
  ctx.fillRect(-14, -2, 6, 4);
  ctx.restore();
  ctx.fillStyle = '#ff5d5d';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CORSAIR', sx, sy - 22);
}

function drawSun(ctx, sun, time, cam) {
  const sx = sun.x - cam.x;
  const sy = sun.y - cam.y;
  const pulse = 1 + Math.sin(time * 0.8) * 0.03;
  const grad = ctx.createRadialGradient(sx, sy, 10, sx, sy, sun.radius * 2.1 * pulse);
  grad.addColorStop(0, '#ffd27a');
  grad.addColorStop(0.35, '#ff9a3c');
  grad.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, sun.radius * 2.1 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(sx, sy, sun.radius * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c9';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER SUN', sx, sy - sun.radius - 16);
}

function drawHud(ctx, game, ui) {
  const ship = game.ship;
  const pal = CONFIG.palette;
  // Top bar.
  ctx.fillStyle = pal.hudPanel;
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.strokeStyle = pal.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(VIEW_W, 64.5);
  ctx.stroke();
  ctx.fillStyle = pal.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STARWARDEN', 14, 28);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = pal.textDim;
  ctx.fillText('Ember Reach survey', 14, 48);
  bar(ctx, 210, 12, 170, 20, ship.fuel / ship.maxFuel, '#3dd6c2', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 210, 36, 170, 20, ship.hull / ship.maxHull, ship.hull < 30 ? '#ff5d5d' : '#7ec850', 'HULL', `${Math.ceil(ship.hull)}`);
  bar(ctx, 396, 12, 170, 20, ship.oxygen / ship.maxOxygen, '#6db7ff', 'OXYGEN', `${Math.ceil(ship.oxygen)}`);
  bar(ctx, 396, 36, 170, 20, 1, '#2a3358', 'TIME', fmtTime(game.time));
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`◈ ${ship.credits} cr`, 590, 26);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = pal.textDim;
  ctx.fillText(`BIO ${ship.cargo.bio}  ALLOY ${ship.cargo.alloy}  ICE ${ship.cargo.fuelice}  RELIC ${ship.cargo.relic}`, 590, 48);
  const charted = game.sector.worlds.filter((w) => w.charted).length;
  ctx.fillStyle = charted === 6 ? pal.gold : pal.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`CHARTED ${charted}/6 ${game.beacon ? '· BEACON ✓' : ''}`, VIEW_W - 14, 28);
  ctx.fillStyle = pal.textDim;
  ctx.font = '12px system-ui, sans-serif';
  const objective = game.beacon
    ? 'Objective: return to Guild Station'
    : (charted === 6 ? 'Objective: land on The Hollow — recover the Ancient Beacon' : 'Objective: scan every world (hold E near it)');
  ctx.fillText(objective, VIEW_W - 14, 48);
  ctx.textAlign = 'left';

  // Discovery log panel (right). Drops below the flare banner while one shows.
  const logX = VIEW_W - 316;
  const logY = (game.flare.warning || game.flare.active) ? 104 : 76;
  ctx.fillStyle = pal.hudPanel;
  ctx.fillRect(logX, logY, 302, 252);
  ctx.strokeStyle = pal.hudBorder;
  ctx.strokeRect(logX + 0.5, logY + 0.5, 302, 252);
  ctx.fillStyle = pal.gold;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('— DISCOVERY LOG —', logX + 12, logY + 22);
  ctx.font = '12.5px system-ui, sans-serif';
  let ly = logY + 44;
  for (const entry of game.log.entries.slice(0, 9)) {
    ctx.fillStyle = entry.kind === 'find' ? '#ffd166' : entry.kind === 'warn' ? '#ff8d8d' : '#c9d4f5';
    const text = entry.text.length > 46 ? entry.text.slice(0, 45) + '…' : entry.text;
    ctx.fillText(`› ${text}`, logX + 12, ly);
    ly += 19;
  }
  if (game.log.entries.length === 0) {
    ctx.fillStyle = pal.textDim;
    ctx.fillText('Nothing found yet — fly to a world.', logX + 12, ly);
  }

  // Minimap (bottom-left).
  const mapW = 220;
  const mapH = 154;
  const mapX = 14;
  const mapY = VIEW_H - mapH - 14;
  ctx.fillStyle = pal.hudPanel;
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = pal.hudBorder;
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapW, mapH);
  ctx.fillStyle = pal.gold;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SECTOR MAP  [M]', mapX + 8, mapY + 15);
  const sx = (x) => mapX + (x / CONFIG.sectorWidth) * mapW;
  const sy = (y) => mapY + 22 + (y / CONFIG.sectorHeight) * (mapH - 26);
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.arc(sx(game.sector.sun.x), sy(game.sector.sun.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const w of game.sector.worlds) {
    ctx.fillStyle = w.charted ? '#f4b942' : '#8fa0cc';
    ctx.beginPath();
    ctx.arc(sx(w.x), sy(w.y), w.charted ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(sx(game.sector.station.x) - 3, sy(game.sector.station.y) - 3, 6, 6);
  for (const p of game.pirates) {
    if (!p.alive || !p.active) continue;
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(sx(p.x) - 2, sy(p.y) - 2, 4, 4);
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sx(ship.x) - 4, sy(ship.y) - 4, 8, 8);

  // Hint bar.
  ctx.fillStyle = 'rgba(7,11,29,0.7)';
  ctx.fillRect(248, VIEW_H - 34, 780, 24);
  ctx.fillStyle = pal.textDim;
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const hints = ship.docked
    ? 'Docked: C sell cargo · U upgrades · fuel, oxygen and hull restoring'
    : 'WASD thrust · E hold to scan · L land on a charted world · Click fire cannon · Q eat bio-ration · M star map · P pause';
  ctx.fillText(hints, 638, VIEW_H - 17);
  ctx.textAlign = 'left';

  // Scan progress ring.
  if (ship.scanning) {
    const world = game.sector.worlds[ship.scanning.worldId];
    const need = ship.upgrades.scanner ? CONFIG.upgrades.scanner.scanSeconds : CONFIG.scanSeconds;
    const frac = ship.scanning.progress / need;
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H - 120);
    ctx.fillStyle = 'rgba(7,11,29,0.85)';
    ctx.fillRect(-150, -24, 300, 48);
    ctx.strokeStyle = pal.hudBorder;
    ctx.strokeRect(-150.5, -24.5, 300, 48);
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${world.name.toUpperCase()}… ${Math.round(frac * 100)}%`, 0, -2);
    ctx.fillStyle = '#2a3358';
    ctx.fillRect(-130, 8, 260, 8);
    ctx.fillStyle = '#3dd6c2';
    ctx.fillRect(-130, 8, 260 * frac, 8);
    ctx.restore();
  }

  // Landed overlay.
  if (ship.landed) {
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H - 120);
    ctx.fillStyle = 'rgba(7,11,29,0.85)';
    ctx.fillRect(-170, -24, 340, 48);
    ctx.strokeStyle = pal.hudBorder;
    ctx.strokeRect(-170.5, -24.5, 340, 48);
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEY TEAM ON ${ship.landed.world.name.toUpperCase()}…`, 0, -2);
    const frac = 1 - ship.landed.timer / CONFIG.landSeconds;
    ctx.fillStyle = '#2a3358';
    ctx.fillRect(-150, 8, 300, 8);
    ctx.fillStyle = '#3dd6c2';
    ctx.fillRect(-150, 8, 300 * frac, 8);
    ctx.restore();
  }

  // Flare warning / active banner.
  if (game.flare.warning || game.flare.active) {
    ctx.fillStyle = game.flare.active ? 'rgba(255,60,30,0.85)' : 'rgba(255,150,40,0.85)';
    ctx.fillRect(0, 64, VIEW_W, 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.flare.active ? '⚠ SOLAR FLARE — HULL BURNING — SHELTER BEHIND A WORLD OR DOCK ⚠' : '⚠ SOLAR FLARE INBOUND — FIND SHELTER ⚠', VIEW_W / 2, 84);
    ctx.textAlign = 'left';
  }
  if (game.flare.active) {
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    grad.addColorStop(0, 'rgba(255,90,30,0)');
    grad.addColorStop(1, 'rgba(255,90,30,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Shop panel.
  if (ui.shopOpen && ship.docked) {
    ui.shopButtons = [];
    const px = VIEW_W / 2 - 260;
    const py = 120;
    ctx.fillStyle = 'rgba(7,11,29,0.94)';
    ctx.fillRect(px, py, 520, 300);
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, 518, 298);
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GUILD EXCHANGE — SHIP UPGRADES', VIEW_W / 2, py + 32);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = pal.textDim;
    ctx.fillText(`Your credits: ${ship.credits}   ·   click an upgrade to install it   ·   U to close`, VIEW_W / 2, py + 54);
    let y = py + 76;
    for (const [id, def] of Object.entries(CONFIG.upgrades)) {
      const owned = ship.upgrades[id];
      const afford = ship.credits >= def.cost;
      ctx.fillStyle = owned ? 'rgba(61,214,194,0.18)' : afford ? 'rgba(244,185,66,0.16)' : 'rgba(255,93,93,0.10)';
      ctx.fillRect(px + 20, y, 480, 36);
      ctx.strokeStyle = owned ? '#3dd6c2' : pal.hudBorder;
      ctx.strokeRect(px + 20.5, y + 0.5, 480, 36);
      ctx.fillStyle = pal.text;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(def.label, px + 34, y + 23);
      ctx.textAlign = 'right';
      ctx.fillStyle = owned ? '#3dd6c2' : afford ? pal.gold : '#ff8d8d';
      ctx.fillText(owned ? 'INSTALLED ✓' : `${def.cost} cr`, px + 486, y + 23);
      ctx.textAlign = 'left';
      if (!owned) ui.shopButtons.push({ id, x: px + 20, y, w: 480, h: 36 });
      y += 44;
    }
  }
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawStarMap(ctx, game) {
  ctx.fillStyle = '#040610';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = CONFIG.palette.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR MAP — THE EMBER REACH', VIEW_W / 2, 56);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = CONFIG.palette.textDim;
  ctx.fillText('M to close · gold = charted · grey = uncharted · red = corsair', VIEW_W / 2, 80);
  const mx = 190;
  const my = 110;
  const mw = VIEW_W - 380;
  const mh = VIEW_H - 200;
  const px = (x) => mx + (x / CONFIG.sectorWidth) * mw;
  const py = (y) => my + (y / CONFIG.sectorHeight) * mh;
  ctx.strokeStyle = '#3a4a7a';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  // Sun.
  const sunGrad = ctx.createRadialGradient(px(game.sector.sun.x), py(game.sector.sun.y), 4, px(game.sector.sun.x), py(game.sector.sun.y), 60);
  sunGrad.addColorStop(0, '#ffd27a');
  sunGrad.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(px(game.sector.sun.x), py(game.sector.sun.y), 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(px(game.sector.sun.x), py(game.sector.sun.y), 12, 0, Math.PI * 2);
  ctx.fill();
  // Asteroid belts.
  ctx.fillStyle = 'rgba(154,163,178,0.5)';
  for (const rock of game.sector.asteroids) {
    if (!rock.active) continue;
    ctx.fillRect(px(rock.x) - 1.5, py(rock.y) - 1.5, 3, 3);
  }
  // Worlds. Labels are clamped inside the map frame so edge worlds stay readable.
  const clampLabel = (x) => Math.max(mx + 80, Math.min(mx + mw - 80, x));
  for (const w of game.sector.worlds) {
    ctx.fillStyle = w.colors.land;
    ctx.beginPath();
    ctx.arc(px(w.x), py(w.y), 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = w.charted ? '#f4b942' : '#8fa0cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px(w.x), py(w.y), 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${w.charted ? '✓ ' : '? '}${w.name}`, clampLabel(px(w.x)), py(w.y) - 28);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#8fa0cc';
    ctx.fillText(`${w.desc} · ${w.resource === 'bio' ? 'bio-samples' : w.resource === 'alloy' ? 'alloys' : w.resource === 'fuelice' ? 'fuel ice' : 'RELIC'}`, clampLabel(px(w.x)), py(w.y) + 36);
  }
  // Station + ship + pirates.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.beginPath();
  ctx.arc(px(game.sector.station.x), py(game.sector.station.y), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText('GUILD STATION', px(game.sector.station.x), py(game.sector.station.y) - 16);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText('YOU', px(game.ship.x), py(game.ship.y) - 14);
  for (const p of game.pirates) {
    if (!p.alive || !p.active) continue;
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'left';
}

function drawPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,6,16,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const h = 120 + lines.length * 30;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(10,16,38,0.95)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = accent;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, y + 52);
  ctx.fillStyle = '#dfe6ff';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 92 + i * 30));
  ctx.textAlign = 'left';
}

export function render(ctx, game, ui) {
  ctx.fillStyle = CONFIG.palette.space;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const ship = game.ship;
  const cam = {
    x: Math.max(0, Math.min(CONFIG.sectorWidth - VIEW_W, ship.x - VIEW_W / 2)) + (game.shake ? (Math.random() - 0.5) * game.shake : 0),
    y: Math.max(0, Math.min(CONFIG.sectorHeight - VIEW_H, ship.y - VIEW_H / 2)) + (game.shake ? (Math.random() - 0.5) * game.shake : 0),
  };
  // Background stars (parallax 0.4).
  for (const star of game.sector.stars) {
    const sx = (star.x * 0.4 - cam.x * 0.4 + VIEW_W * 2) % (VIEW_W + 40) - 20;
    const sy = (star.y * 0.4 - cam.y * 0.4 + VIEW_H * 2) % (VIEW_H + 40) - 20;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(game.time * 0.7 + star.twinkle));
    ctx.fillStyle = '#c9d4f5';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  drawSun(ctx, game.sector.sun, game.time, cam);
  drawStation(ctx, game.sector.station, game.time, cam);
  for (const world of game.sector.worlds) drawWorld(ctx, world, game.time, cam);
  for (const rock of game.sector.asteroids) {
    if (rock.active) drawAsteroid(ctx, rock, cam);
  }
  for (const pirate of game.pirates) {
    if (pirate.alive && pirate.active) drawPirate(ctx, pirate, cam);
  }
  for (const bolt of game.bolts) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bolt.x - cam.x - bolt.vx * 0.02, bolt.y - cam.y - bolt.vy * 0.02);
    ctx.lineTo(bolt.x - cam.x, bolt.y - cam.y);
    ctx.stroke();
  }
  if (game.screen !== 'title') drawShip(ctx, ship, game.time, cam);

  if (game.screen === 'title') {
    ctx.fillStyle = 'rgba(4,6,16,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f4b942';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARWARDEN', VIEW_W / 2, 210);
    ctx.fillStyle = '#dfe6ff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Chart the Ember Reach — find the Ancient Beacon — come home', VIEW_W / 2, 252);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#8fa0cc';
    ctx.fillText('Six worlds. One lost Beacon. Fuel, hull and oxygen are all that stand between you and the dark.', VIEW_W / 2, 282);
    ctx.fillStyle = '#3dd6c2';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('— CLICK TO LAUNCH —', VIEW_W / 2, 360);
    ctx.fillStyle = '#dfe6ff';
    ctx.font = '15px system-ui, sans-serif';
    const controls = [
      'WASD / arrows — thrust (drift is real; fuel burns while you thrust)',
      'E (hold) — scan a world · L — land on a charted world and harvest',
      'Click — fire the cannon · C — sell cargo at Guild Station · U — upgrades',
      'Q — eat a bio-ration (oxygen) · M — star map · P — pause · N — mute',
    ];
    controls.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 420 + i * 26));
    ctx.fillStyle = '#8fa0cc';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Beware the Ember Sun’s flares, the asteroid belts, and the corsairs that wake once you start charting.', VIEW_W / 2, 560);
    ctx.textAlign = 'left';
    return;
  }

  drawHud(ctx, game, ui);

  if (ui.mapOpen && game.screen === 'play') drawStarMap(ctx, game);

  if (game.screen === 'paused') {
    drawPanel(ctx, 'PAUSED', ['The Reach waits for no one — except now.', 'P or Esc to resume · N to mute'], '#8fa0cc');
  }
  if (game.screen === 'over') {
    drawPanel(ctx, 'MISSION LOST', [
      game.cause || 'The Reach keeps its silence.',
      `Worlds charted: ${game.sector.worlds.filter((w) => w.charted).length}/6 · Credits earned: ${game.stats.creditsEarned}`,
      `Mission time: ${fmtTime(game.time)} · Score: ${score(game)}`,
      'Click to fly again',
    ], '#ff5d5d');
  }
  if (game.screen === 'won') {
    drawPanel(ctx, 'CHARTER COMPLETE', [
      'Every world charted. The Ancient Beacon is aboard.',
      'The Ember Reach is mapped — the Guild salutes you, Starwarden.',
      `Mission time: ${fmtTime(game.time)} · Credits earned: ${game.stats.creditsEarned} · Score: ${score(game)}`,
      'Click to chart a new sector',
    ], '#f4b942');
  }
}

export function score(game) {
  return game.stats.creditsEarned + game.stats.charted * 50 + (game.beacon ? 200 : 0);
}

export { VIEW_W, VIEW_H };

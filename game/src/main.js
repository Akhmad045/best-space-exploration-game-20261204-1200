// Starwarden boot + loop: fixed-step simulation, canvas render, UI state
// (star map, shop, pause), sounds on game events, deterministic ?shot= scenes.
import { CONFIG, STEP } from './config.js';
import { createGame, startGame, stepGame } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  ctx.setTransform(dpr * (canvas.clientWidth / VIEW_W), 0, 0, dpr * (canvas.clientHeight / VIEW_H), 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');
const game = createGame(seed);
const input = createInput(canvas);
input.attach();
const audio = createAudio();
const ui = { mapOpen: false, shopOpen: false, shopButtons: [] };
let lastLogCount = 0;
let lastScreen = game.screen;

if (shotName) {
  const opened = applyShot(game, shotName);
  if (opened === 'map') ui.mapOpen = true;
} else {
  game.screen = 'title';
}

window.__game = {
  game,
  get screen() { return game.screen; },
  get state() { return game; },
  ui,
};

// World coordinates of a screen point, for cannon aim and shop clicks.
function screenToWorld(x, y) {
  const rect = canvas.getBoundingClientRect();
  const vx = (x / rect.width) * VIEW_W;
  const vy = (y / rect.height) * VIEW_H;
  const ship = game.ship;
  const camX = Math.max(0, Math.min(CONFIG.sectorWidth - VIEW_W, ship.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(CONFIG.sectorHeight - VIEW_H, ship.y - VIEW_H / 2));
  return { x: vx + camX, y: vy + camY };
}

function handlePresses(presses) {
  if (presses.mute) {
    audio.muted = !audio.muted;
    if (audio.muted) audio.stopThrust();
  }
  if (presses.pause && (game.screen === 'play' || game.screen === 'paused')) {
    game.screen = game.screen === 'play' ? 'paused' : 'play';
    audio.stopThrust();
  }
  if (presses.map && game.screen === 'play') ui.mapOpen = !ui.mapOpen;
  if (presses.shop && game.screen === 'play') ui.shopOpen = !ui.shopOpen;
  if (game.screen === 'title' && presses.start) {
    audio.ensure();
    startGame(game);
  }
  if ((game.screen === 'over' || game.screen === 'won') && presses.start) {
    location.search = '?seed=' + (seed + 1);
  }
  if (game.screen !== 'play') return;
  // Shop clicks: a click on a shop button buys that upgrade.
  if (ui.shopOpen && game.ship.docked && presses.fire) {
    const cx = (input.mouse.clickX / canvas.getBoundingClientRect().width) * VIEW_W;
    const cy = (input.mouse.clickY / canvas.getBoundingClientRect().height) * VIEW_H;
    const button = ui.shopButtons.find((b) => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h);
    if (button) {
      presses.buy = button.id;
      presses.fire = false;
    }
  }
  if (presses.fire && !ui.shopOpen) {
    const aim = screenToWorld(input.mouse.clickX, input.mouse.clickY);
    presses.aimX = aim.x;
    presses.aimY = aim.y;
  }
  return presses;
}

function playStep(dt) {
  const move = input.moveInput();
  const presses = handlePresses(input.takePresses());
  if (game.screen !== 'play' || !presses) return;
  const stepInput = {
    ...move,
    land: presses.land,
    sell: presses.sell,
    buy: presses.buy,
    useBio: presses.useBio,
    fire: presses.fire,
    aimX: presses.aimX,
    aimY: presses.aimY,
  };
  const logBefore = game.log.entries.length;
  const hullBefore = game.ship.hull;
  stepGame(game, stepInput, dt);
  audio.setThrust(game.ship.thrusting && game.screen === 'play');
  if (game.ship.hull < hullBefore) audio.hit();
  if (game.log.entries.length > logBefore) {
    const entry = game.log.entries[0];
    if (entry.kind === 'find') {
      if (entry.text.startsWith('Charted')) audio.charted();
      else if (entry.text.startsWith('Harvested') || entry.text.includes('ANCIENT BEACON')) audio.harvest();
      else if (entry.text.startsWith('Sold') || entry.text.includes('salvaged')) audio.coin();
    }
    if (entry.text.includes('SOLAR FLARE')) audio.flareAlarm();
  }
  if (game.screen === 'won' && lastScreen !== 'won') audio.victory();
  if (game.screen === 'over' && lastScreen !== 'over') audio.lose();
  lastScreen = game.screen;
  lastLogCount = game.log.entries.length;
}

let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      playStep(STEP);
      acc -= STEP;
      if (game.screen !== 'play') { acc = 0; break; }
    }
  } else {
    // Title / end screens still take presses (click to start / restart).
    handlePresses(input.takePresses());
    game.time += dt * 0.2;
  }
  render(ctx, game, ui);
  if (shotName && !window.__shotReady) {
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

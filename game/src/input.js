// Keyboard + mouse input. Keys are held state; presses are edge-triggered flags
// the main loop reads once per step and clears, so one keypress is one action.
export function createInput(canvas) {
  const input = {
    keys: {},
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: { land: false, sell: false, buy: null, useBio: false, fire: false, pause: false, map: false, mute: false, shop: false, start: false },
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        input.keys[e.code] = true;
        if (e.code === 'KeyL') input.pressed.land = true;
        if (e.code === 'KeyC') input.pressed.sell = true;
        if (e.code === 'KeyQ') input.pressed.useBio = true;
        if (e.code === 'KeyP' || e.code === 'Escape') input.pressed.pause = true;
        if (e.code === 'KeyM') input.pressed.map = true;
        if (e.code === 'KeyN') input.pressed.mute = true;
        if (e.code === 'KeyU') input.pressed.shop = true;
        if (e.code === 'Enter' || e.code === 'Space') input.pressed.start = true;
      });
      window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
      canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        input.mouse.x = e.clientX - r.left;
        input.mouse.y = e.clientY - r.top;
      });
      canvas.addEventListener('mousedown', (e) => {
        const r = canvas.getBoundingClientRect();
        input.mouse.x = e.clientX - r.left;
        input.mouse.y = e.clientY - r.top;
        input.mouse.clicked = true;
        input.mouse.clickX = input.mouse.x;
        input.mouse.clickY = input.mouse.y;
        input.pressed.fire = true;
        input.pressed.start = true;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    // Held keys as the step's movement input.
    moveInput() {
      return {
        up: !!(input.keys.KeyW || input.keys.ArrowUp),
        down: !!(input.keys.KeyS || input.keys.ArrowDown),
        left: !!(input.keys.KeyA || input.keys.ArrowLeft),
        right: !!(input.keys.KeyD || input.keys.ArrowRight),
        scan: !!input.keys.KeyE,
      };
    },
    // Read and clear the edge-triggered presses for this step.
    takePresses() {
      const p = { ...input.pressed, buy: input.pressed.buy };
      input.pressed.land = false;
      input.pressed.sell = false;
      input.pressed.buy = null;
      input.pressed.useBio = false;
      input.pressed.fire = false;
      input.pressed.pause = false;
      input.pressed.map = false;
      input.pressed.mute = false;
      input.pressed.shop = false;
      input.pressed.start = false;
      input.mouse.clicked = false;
      return p;
    },
  };
  return input;
}

// SENJA RIDGE RALLY — keyboard + mouse input.
// Keys are read as a held set; clicks are consumed once by the menu screens.

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const clicks = [];
  let muted = false;
  const input = {
    keys,
    pressed,
    clicks,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isDown(code) {
      return keys.has(code);
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    /** Drain accumulated clicks (each {x, y} in canvas pixels). */
    takeClicks() {
      const out = clicks.splice(0, clicks.length);
      return out;
    },
    /** Call at the end of every frame: pressed-keys live one frame only. */
    endFrame() {
      pressed.clear();
    },
    attach(canvas) {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        if (!e.repeat) pressed.add(e.code);
        keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => {
        keys.delete(e.code);
      });
      window.addEventListener('blur', () => {
        keys.clear();
      });
      canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        clicks.push({
          x: (e.clientX - rect.left) * (canvas.width / rect.width),
          y: (e.clientY - rect.top) * (canvas.height / rect.height),
        });
      });
    },
  };
  return input;
}

/** Driving input from the held keys: { throttle, steer, handbrake, nitro }. */
export function drivingInput(input) {
  const up = input.isDown('ArrowUp') || input.isDown('KeyW');
  const down = input.isDown('ArrowDown') || input.isDown('KeyS');
  const left = input.isDown('ArrowLeft') || input.isDown('KeyA');
  const right = input.isDown('ArrowRight') || input.isDown('KeyD');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    handbrake: input.isDown('Space'),
    nitro: input.isDown('ShiftLeft') || input.isDown('ShiftRight'),
  };
}

/** True when the point is inside the rectangle. */
export function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

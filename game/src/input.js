// Keyboard and pointer input for Saigon Street Cup.
// WASD or the arrow keys steer the controlled player; Shift sprints; J or Space passes,
// K or X shoots, L switches to the nearest teammate; Enter or a click confirms on menus,
// P or Escape pauses. Held keys give a steering vector; one-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_SWITCH = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyJ', 'KeyZ']);
const SHOOT = new Set(['KeyK', 'KeyX']);
const SWITCH = new Set(['KeyL', 'KeyC']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;

  function press(code) {
    if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (PASS.has(code)) actions |= ACTION_PASS;
    else if (SHOOT.has(code)) actions |= ACTION_SHOOT;
    else if (SWITCH.has(code)) actions |= ACTION_SWITCH;
  }

  window.addEventListener('keydown', (event) => {
    if (
      UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) ||
      SPRINT.has(event.code) || CONFIRM.has(event.code) || PAUSE.has(event.code) ||
      PASS.has(event.code) || SHOOT.has(event.code) || SWITCH.has(event.code)
    ) {
      if (!event.repeat) {
        held.add(event.code);
        press(event.code);
      }
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  const any = (set) => [...set].some((code) => held.has(code));

  return {
    /** The steering vector from the held movement keys, normalised to length 1 at most. */
    moveVector() {
      const x = (any(RIGHT) ? 1 : 0) - (any(LEFT) ? 1 : 0);
      const y = (any(DOWN) ? 1 : 0) - (any(UP) ? 1 : 0);
      const length = Math.hypot(x, y);
      if (length === 0) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    /** True while a sprint key is held. */
    sprinting() {
      return any(SPRINT);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

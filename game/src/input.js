// Keyboard state for driving plus a queue of one-shot key presses for menus and shortcuts.
const DRIVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']);

export function createInput(target) {
  const held = new Set();
  const pressed = [];
  const listeners = [];
  const on = (type, fn) => { target.addEventListener(type, fn); listeners.push([type, fn]); };

  on('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (DRIVE_KEYS.has(e.code) || e.code === 'Enter' || e.code === 'Escape' || e.code === 'Tab') e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    held.add(e.code);
  });
  on('keyup', (e) => held.delete(e.code));
  on('blur', () => held.clear());

  const down = (...codes) => codes.some((c) => held.has(c));
  return {
    /** Current driving controls as plain numbers: steer -1..1, throttle/brake 0..1, handbrake bool. */
    drive() {
      const steer = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      return {
        steer,
        throttle: down('ArrowUp', 'KeyW') ? 1 : 0,
        brake: down('ArrowDown', 'KeyS') ? 1 : 0,
        handbrake: down('Space'),
      };
    },
    isDown: (code) => held.has(code),
    /** Returns and clears the key presses since the last call. */
    takePresses() { return pressed.splice(0, pressed.length); },
    anyHeld: () => held.size > 0,
  };
}

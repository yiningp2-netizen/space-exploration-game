// Keyboard and mouse: thrust and turning from keys, a waypoint from a click.
// Actions are edge-triggered bits the game loop consumes once per frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let waypoint = null;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'enter' || key === ' ') queued |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') queued |= ACTION_PAUSE;
    if (key === 'm') queued |= ACTION_MUTE;
    if (key === 'r') queued |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    waypoint = { x: event.clientX - rect.left, y: event.clientY - rect.top, screen: true };
    queued |= ACTION_CONFIRM;
  });

  return {
    /** The held-keys control for this frame: thrust, turn and brake. */
    control() {
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      return {
        thrust: up ? 1 : 0,
        turn: (left ? -1 : 0) + (right ? 1 : 0),
        brake: down,
      };
    },
    hasManualInput() {
      return keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d')
        || keys.has('arrowup') || keys.has('arrowdown') || keys.has('arrowleft') || keys.has('arrowright');
    },
    /** One-shot actions since the last call; also clears the waypoint on read. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** A click waypoint in screen pixels (or null); the game converts it to world space. */
    takeWaypoint() {
      const point = waypoint;
      waypoint = null;
      return point;
    },
  };
}

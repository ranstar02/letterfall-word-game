// Keyboard and pointer input. Letters and one-shot presses are queued and taken once by
// the loop, so a press between two frames is never lost and never counted twice. Clicking
// the board reports the logical playfield coordinates of the click.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;
export const ACTION_MUTE = 32;

const CONFIRM = new Set(['Space']);
const SUBMIT = new Set(['Enter']);
const PAUSE = new Set(['KeyP']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, toField, onTileClick) {
  let actions = 0;
  let letters = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_BACKSPACE;
    } else if (event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SUBMIT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SUBMIT;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) letters.push(event.code.slice(3));
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held is tracked here,
  // so there is nothing to let go of on blur.

  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    if (point === null) return;
    onTileClick(point.x, point.y);
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The letters typed since the last call, in order. */
    takeLetters() {
      const taken = letters;
      letters = [];
      return taken;
    },
  };
}

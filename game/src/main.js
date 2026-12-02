// LETTERFALL boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. Tiny
// WebAudio blips mark selects, clears and level-ups — no audio files, no network.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|word|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, BOARD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CASCADE, EVENT_CLEAR, EVENT_INVALID, EVENT_LEVEL, EVENT_OVER } from './world.js';
import {
  ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SUBMIT, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

let muted = false;
let audio = null;

function blip(freq, seconds, type, gain) {
  if (muted) return;
  try {
    if (audio === null) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type ?? 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain ?? 0.08, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // Audio is decoration: a browser without it still plays fine.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each clear.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spell words from the falling letters before a column fills to the top.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}. ${world.state.wordsFound.length} words found.`);
  }

  /** Which tile, if any, sits under this logical playfield point. */
  function tileAt(x, y) {
    if (y < BOARD.y || y > BOARD.y + 8 * BOARD.tile + 7 * 8) return null;
    const col = Math.floor((x - BOARD.x) / (BOARD.tile + 8));
    if (col < 0 || col >= 7) return null;
    const localX = x - (BOARD.x + col * (BOARD.tile + 8));
    if (localX < 0 || localX > BOARD.tile) return null;
    const stack = world.state.cols[col];
    for (let index = stack.length - 1; index >= 0; index -= 1) {
      const tile = stack[index];
      if (y >= tile.y && y <= tile.y + BOARD.tile) return tile;
    }
    return null;
  }

  const input = createInput(canvas, renderer.toField, (x, y) => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const tile = tileAt(x, y);
    if (tile === null) return;
    const wasSelected = world.isSelected(tile.id);
    world.toggleTile(tile.id);
    if (!wasSelected) blip(520, 0.07, 'sine', 0.06);
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SUBMIT) {
        const events = world.submitWord();
        if (events & EVENT_CLEAR) {
          blip(660, 0.12, 'triangle', 0.09);
          if (events & EVENT_CASCADE) blip(990, 0.2, 'triangle', 0.09);
          if (events & EVENT_LEVEL) blip(880, 0.25, 'sine', 0.1);
          announce(`Cleared ${world.state.lastWord} for ${world.state.lastGain} points. Score ${world.state.score}.`);
        } else if (events & EVENT_INVALID) {
          blip(160, 0.15, 'sawtooth', 0.05);
        }
      } else if (actions & ACTION_BACKSPACE) world.removeLast();
      else if (actions & ACTION_CLEAR) world.clearSelection();
    }
    if (screen === SCREEN_PLAY) {
      for (const letter of input.takeLetters()) {
        if (world.selectByLetter(letter)) blip(520, 0.07, 'sine', 0.06);
      }
    } else {
      input.takeLetters();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    const events = world.step(STEP, false);
    if (events & EVENT_OVER) {
      blip(110, 0.5, 'sawtooth', 0.08);
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Letterfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

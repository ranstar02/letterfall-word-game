// The screenshot scenes behind ?shot=start|play|word|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (always submit the longest valid
// word the board can spell), so the frame is what a short game really looks like and the
// same seed always gives the same frame. The word scene is staged by hand: a six-letter
// word with a golden tile, mid-spell, with its score popup.
import { BOARD, COLS, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 12;
const END_LIMIT_SECONDS = 600;

/** Run the world forward, submitting the longest word the autopilot can find after each drop. */
function autopilotPlay(world, seconds, maxLength, tryEvery) {
  const steps = Math.floor(seconds / STEP);
  let sinceTry = 0;
  for (let index = 0; index < steps; index += 1) {
    if (world.step(STEP, false) & EVENT_OVER) return true;
    sinceTry += STEP;
    if (sinceTry >= tryEvery) {
      sinceTry = 0;
      const best = world.findBestWord(maxLength);
      if (best !== null && world.selectWord(best)) world.submitWord();
    }
  }
  return world.state.over;
}

function placeTile(world, col, letter, golden) {
  const stack = world.state.cols[col];
  const tile = { id: 9000 + col * 10 + stack.length, letter, golden: !!golden, y: 0 };
  tile.y = BOARD.y + (8 - 1 - stack.length) * (BOARD.tile + 8);
  stack.push(tile);
  return tile;
}

/**
 * Set `world` to the named scene (start, play, word or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'word') {
    // A 6-letter word mid-spell: G O L D E N, with the D a golden wild tile, plus a few
    // filler tiles and the +720 popup the word will pay (6² × 10 × 1, doubled by the gold).
    placeTile(world, 0, 'S', false);
    placeTile(world, 0, 'A', false);
    placeTile(world, 1, 'G', false);
    placeTile(world, 1, 'T', false);
    placeTile(world, 2, 'O', false);
    placeTile(world, 2, 'R', false);
    placeTile(world, 3, 'L', false);
    placeTile(world, 4, 'D', true);
    placeTile(world, 4, 'E', false);
    placeTile(world, 5, 'E', false);
    placeTile(world, 5, 'P', false);
    placeTile(world, 6, 'N', false);
    placeTile(world, 6, 'Z', false);
    world.selectWord('GOLDEN');
    world.state.score = 1240;
    world.state.combo = 3;
    world.state.wordsCleared = 7;
    world.state.level = 2;
    world.state.wordsFound.push('RAIN', 'CLOUD', 'LETTER', 'BRIDGE', 'MARKET', 'PUZZLE', 'GARDEN');
    world.state.popups.push({
      x: BOARD.x + 3 * (BOARD.tile + 8) + BOARD.tile / 2,
      y: BOARD.y + 5 * (BOARD.tile + 8),
      text: '+720',
      color: '#7ddc8a',
      life: 1.0,
    });
    return { screen: SCREEN_PLAY, best: 1240 };
  }
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Let the rain build a lively board first, then let the autopilot play a while, then
    // let a few more tiles land — so the frame shows a busy mid-game board with a word
    // selected, not a board the autopilot has just swept clean.
    for (let index = 0; index < 14 / STEP; index += 1) world.step(STEP, false);
    autopilotPlay(world, 8, undefined, 0.8);
    for (let index = 0; index < 6 / STEP; index += 1) world.step(STEP, false);
    let best = world.findBestWord(undefined);
    if (best === null) {
      for (let index = 0; index < 4 / STEP; index += 1) world.step(STEP, false);
      best = world.findBestWord(undefined);
    }
    if (best !== null) world.selectWord(best);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: a hurried player who only ever clears short words, and rarely — the columns win.
  autopilotPlay(world, END_LIMIT_SECONDS, 3, 15);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

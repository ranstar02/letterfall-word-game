// LETTERFALL's rules and state, with no drawing and no browser in it: the board of falling
// letter tiles, spelling words from them, scoring, combos, levels and game over. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound.
import {
  BOARD, CASCADE_BONUS, COLS, DROP, GOLDEN_CHANCE, LETTER_BAG, MIN_WORD, PREVIEW_COUNT, ROWS,
  WORDS_PER_LEVEL,
} from './config.js';
import { isWord, WORDS } from './words.js';

export const EVENT_CLEAR = 1;
export const EVENT_INVALID = 2;
export const EVENT_LEVEL = 4;
export const EVENT_CASCADE = 8;
export const EVENT_OVER = 16;

/** A falling tile's visual speed, in logical pixels per second. */
const FALL_SPEED = 420;

function tileY(col, index) {
  return BOARD.y + (ROWS - 1 - index) * (BOARD.tile + BOARD.gap);
}

export function createWorld(random) {
  let nextId = 1;
  const state = {
    cols: [[], [], [], [], [], [], []],
    selection: [],
    score: 0,
    combo: 1,
    level: 1,
    wordsCleared: 0,
    wordsFound: [],
    dropTimer: DROP.start,
    nextQueue: [],
    popups: [],
    banner: '',
    bannerTimer: 0,
    shakeTimer: 0,
    over: false,
    elapsed: 0,
    lastWord: '',
    lastGain: 0,
  };

  function dropInterval() {
    return Math.max(DROP.min, DROP.start - DROP.perLevel * (state.level - 1));
  }

  function drawLetter() {
    return LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
  }

  function refillQueue() {
    while (state.nextQueue.length < PREVIEW_COUNT) {
      state.nextQueue.push({ letter: drawLetter(), golden: random() < GOLDEN_CHANCE });
    }
  }

  function makeTile(preview) {
    return { id: nextId, letter: preview.letter, golden: preview.golden, y: BOARD.y - BOARD.tile - 8 };
  }

  function columnHasRoom(col) {
    return state.cols[col].length < ROWS;
  }

  function spawnTile() {
    const roomy = [];
    for (let col = 0; col < COLS; col += 1) if (columnHasRoom(col)) roomy.push(col);
    if (roomy.length === 0) return false;
    const col = roomy[Math.floor(random() * roomy.length)];
    const preview = state.nextQueue.shift();
    refillQueue();
    const tile = makeTile(preview);
    nextId += 1;
    state.cols[col].push(tile);
    if (state.cols[col].length >= ROWS) return 'full';
    return true;
  }

  function tileById(id) {
    for (let col = 0; col < COLS; col += 1) {
      const stack = state.cols[col];
      for (let index = 0; index < stack.length; index += 1) {
        if (stack[index].id === id) return { tile: stack[index], col, index };
      }
    }
    return null;
  }

  function selectedTiles() {
    return state.selection.map((id) => tileById(id)).filter(Boolean).map((found) => found.tile);
  }

  /** The word the player has spelled so far; a golden tile shows as ★ (a wild letter). */
  function currentWord() {
    return selectedTiles().map((tile) => (tile.golden ? '★' : tile.letter)).join('');
  }

  function isSelected(id) {
    return state.selection.includes(id);
  }

  /** Click a tile: add it to the word, or pull it (and anything after it) back out. */
  function toggleTile(id) {
    const at = state.selection.indexOf(id);
    if (at !== -1) {
      state.selection.length = at;
      return true;
    }
    state.selection.push(id);
    return true;
  }

  /** Type a letter: pick a matching unused tile, preferring the lowest one on the board. */
  function selectByLetter(letter) {
    let best = null;
    for (let col = 0; col < COLS; col += 1) {
      const stack = state.cols[col];
      for (let index = 0; index < stack.length; index += 1) {
        const tile = stack[index];
        if (tile.letter === letter && !tile.golden && !isSelected(tile.id)) {
          if (best === null || index < best.index) best = { tile, index };
        }
      }
    }
    if (best === null) return false;
    state.selection.push(best.tile.id);
    return true;
  }

  function removeLast() {
    state.selection.pop();
  }

  function clearSelection() {
    state.selection.length = 0;
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.1 });
  }

  function removeTileAt(col, index) {
    const stack = state.cols[col];
    const tile = stack[index];
    stack.splice(index, 1);
    return tile;
  }

  function removeTileById(id) {
    const found = tileById(id);
    if (found === null) return null;
    return removeTileAt(found.col, found.index);
  }

  /** Submit the current word. Returns an event bitmask. */
  function submitWord() {
    const tiles = selectedTiles();
    const word = currentWord();
    if (tiles.length < MIN_WORD || !isWord(word)) {
      state.combo = 1;
      state.shakeTimer = 0.35;
      state.selection.length = 0;
      return EVENT_INVALID;
    }
    let events = EVENT_CLEAR;
    const hasGolden = tiles.some((tile) => tile.golden);
    let gain = tiles.length * tiles.length * 10 * state.combo;
    if (hasGolden) gain *= 2;
    // Score popups float up from the cleared tiles (positions read before each removal,
    // since taking a tile out shifts the ones above it in its column).
    for (let index = 0; index < tiles.length; index += 1) {
      const found = tileById(tiles[index].id);
      if (found === null) continue;
      const x = BOARD.x + found.col * (BOARD.tile + BOARD.gap) + BOARD.tile / 2;
      const y = tileY(found.col, found.index);
      if (index === 0) addPopup(x, y, `+${gain}`, '#7ddc8a');
      removeTileById(tiles[index].id);
    }
    // A long word cascades: bonus points and one random extra tile cleared.
    if (tiles.length >= 6) {
      gain += CASCADE_BONUS;
      events |= EVENT_CASCADE;
      const all = [];
      for (let col = 0; col < COLS; col += 1) {
        for (let index = 0; index < state.cols[col].length; index += 1) all.push({ col, index });
      }
      if (all.length > 0) {
        const pick = all[Math.floor(random() * all.length)];
        const px = BOARD.x + pick.col * (BOARD.tile + BOARD.gap) + BOARD.tile / 2;
        const py = tileY(pick.col, pick.index);
        removeTileAt(pick.col, pick.index);
        addPopup(px, py, `CASCADE +${CASCADE_BONUS}`, '#ffd94d');
      }
    }
    state.score += gain;
    state.lastWord = word;
    state.lastGain = gain;
    state.wordsFound.push(word);
    state.wordsCleared += 1;
    state.combo += 1;
    state.selection.length = 0;
    if (state.wordsCleared % WORDS_PER_LEVEL === 0) {
      state.level += 1;
      state.banner = 'LEVEL UP — faster rain!';
      state.bannerTimer = 2.2;
      events |= EVENT_LEVEL;
    }
    return events;
  }

  function reset() {
    for (let col = 0; col < COLS; col += 1) state.cols[col].length = 0;
    state.selection.length = 0;
    state.score = 0;
    state.combo = 1;
    state.level = 1;
    state.wordsCleared = 0;
    state.wordsFound.length = 0;
    state.dropTimer = DROP.start;
    state.nextQueue.length = 0;
    state.popups.length = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.shakeTimer = 0;
    state.over = false;
    state.elapsed = 0;
    state.lastWord = '';
    state.lastGain = 0;
    refillQueue();
  }

  /**
   * One fixed step. With `harmless` set (the title screen's backdrop) letters rain but a full
   * column just sheds its bottom tile instead of ending anything, and nothing scores.
   */
  function step(dt, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    for (let index = state.popups.length - 1; index >= 0; index -= 1) {
      const popup = state.popups[index];
      popup.life -= dt;
      popup.y -= 34 * dt;
      if (popup.life <= 0) state.popups.splice(index, 1);
    }

    state.dropTimer -= dt;
    if (state.dropTimer <= 0) {
      const spawned = spawnTile();
      state.dropTimer += dropInterval();
      if (spawned === 'full') {
        if (harmless) {
          // Title backdrop: shed the bottom tile of the fullest column and keep raining.
          let fullest = 0;
          for (let col = 1; col < COLS; col += 1) {
            if (state.cols[col].length > state.cols[fullest].length) fullest = col;
          }
          state.cols[fullest].shift();
        } else {
          state.over = true;
          events |= EVENT_OVER;
        }
      } else if (spawned === false && !harmless) {
        state.over = true;
        events |= EVENT_OVER;
      }
    }

    // Tiles ease down to their slot in the stack.
    for (let col = 0; col < COLS; col += 1) {
      const stack = state.cols[col];
      for (let index = 0; index < stack.length; index += 1) {
        const tile = stack[index];
        const target = tileY(col, index);
        if (tile.y < target) tile.y = Math.min(target, tile.y + FALL_SPEED * dt);
        else tile.y = target;
      }
    }
    return events;
  }

  /** The longest dictionary word the board can currently spell (autopilot helper). */
  function findBestWord(maxLength) {
    const tiles = [];
    for (let col = 0; col < COLS; col += 1) {
      for (const tile of state.cols[col]) tiles.push(tile);
    }
    const goldens = tiles.filter((tile) => tile.golden).length;
    const counts = {};
    for (const tile of tiles) {
      if (!tile.golden) counts[tile.letter] = (counts[tile.letter] || 0) + 1;
    }
    let best = null;
    for (const word of WORDS) {
      if (word.length < MIN_WORD) continue;
      if (maxLength !== undefined && word.length > maxLength) continue;
      if (best !== null && word.length <= best.length) continue;
      const need = {};
      for (const letter of word) need[letter] = (need[letter] || 0) + 1;
      let wild = goldens;
      let ok = true;
      for (const letter of Object.keys(need)) {
        const have = counts[letter] || 0;
        const short = need[letter] - have;
        if (short > 0) {
          if (short <= wild) wild -= short;
          else {
            ok = false;
            break;
          }
        }
      }
      if (ok) best = word;
    }
    return best;
  }

  /** Select the tiles for `word`, spending golden tiles as the letters the board lacks. */
  function selectWord(word) {
    clearSelection();
    const used = new Set();
    for (const letter of word) {
      let pick = null;
      for (let col = 0; col < COLS; col += 1) {
        const stack = state.cols[col];
        for (let index = 0; index < stack.length; index += 1) {
          const tile = stack[index];
          if (!tile.golden && tile.letter === letter && !used.has(tile.id)) {
            if (pick === null || index < pick.index) pick = { tile, index };
          }
        }
      }
      if (pick !== null) {
        used.add(pick.tile.id);
        state.selection.push(pick.tile.id);
        continue;
      }
      for (let col = 0; col < COLS; col += 1) {
        const stack = state.cols[col];
        for (let index = 0; index < stack.length; index += 1) {
          const tile = stack[index];
          if (tile.golden && !used.has(tile.id)) {
            used.add(tile.id);
            state.selection.push(tile.id);
            pick = { tile, index };
            break;
          }
        }
        if (pick !== null) break;
      }
      if (pick === null) {
        clearSelection();
        return false;
      }
    }
    return true;
  }

  reset();
  return {
    state, reset, step, toggleTile, selectByLetter, removeLast, clearSelection,
    submitWord, currentWord, isSelected, findBestWord, selectWord, tileById,
  };
}

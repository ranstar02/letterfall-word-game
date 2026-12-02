// LETTERFALL — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The board: 7 columns, 8 rows of chunky letter tiles. */
export const COLS = 7;
export const ROWS = 8;
export const BOARD = { x: 392, y: 64, tile: 64, gap: 8 };
/** The word bar under the board, where the current word is spelled out. */
export const WORDBAR = { x: 392, y: 644, width: 496, height: 56 };

/** Letter rain: one tile every interval, faster each level. */
export const DROP = { start: 2.2, min: 0.8, perLevel: 0.15 };
/** Words cleared per level-up. */
export const WORDS_PER_LEVEL = 5;
/** Chance a falling tile is a golden wild tile. */
export const GOLDEN_CHANCE = 0.05;
/** How many incoming letters the NEXT preview shows. */
export const PREVIEW_COUNT = 3;
/** Bonus points for clearing a word of 6 letters or more. */
export const CASCADE_BONUS = 250;
/** Minimum length of a word. */
export const MIN_WORD = 3;

/** Letter frequencies for the rain (English-ish, vowels weighted so words stay spellable). */
export const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

export const PALETTE = {
  backdrop: '#171310',
  sky: '#1e1813',
  board: '#2a211a',
  boardEdge: '#3d2f24',
  tile: '#e8a33d',
  tileEdge: '#b97a1e',
  tileTeal: '#2fae9e',
  tileTealEdge: '#1f7d72',
  golden: '#ffd94d',
  goldenEdge: '#c9a227',
  selected: '#7fe7d8',
  text: '#fdf6ec',
  darkText: '#241a10',
  muted: '#b9a48d',
  good: '#7ddc8a',
  bad: '#f2706a',
  panel: '#241c16',
  panelEdge: '#4a382a',
  accent: '#f2b544',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterfall.best';

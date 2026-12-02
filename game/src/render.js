// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Chunky rounded letter tiles, a word bar that turns green on a real word, score
// popups, and panels for the title, pause and game-over screens.
import { BOARD, FIELD, FONT, PALETTE, WORDBAR } from './config.js';
import { isWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_R = 12;
const PANEL = { width: 780, line: 32 };

function rr(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function plain(value, x, y, size, color, align, baseline) {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function tileRect(col, index) {
    return {
      x: BOARD.x + col * (BOARD.tile + BOARD.gap),
      y: BOARD.y + (8 - 1 - index) * (BOARD.tile + BOARD.gap),
    };
  }

  function drawBoard(state, screen) {
    // Board panel.
    rr(context, BOARD.x - 14, BOARD.y - 14, 7 * BOARD.tile + 6 * BOARD.gap + 28, 8 * BOARD.tile + 7 * BOARD.gap + 28, 18);
    context.fillStyle = PALETTE.board;
    context.fill();
    context.strokeStyle = PALETTE.boardEdge;
    context.lineWidth = 2;
    context.stroke();
    // Empty slots.
    for (let col = 0; col < 7; col += 1) {
      for (let row = 0; row < 8; row += 1) {
        const x = BOARD.x + col * (BOARD.tile + BOARD.gap);
        const y = BOARD.y + row * (BOARD.tile + BOARD.gap);
        rr(context, x, y, BOARD.tile, BOARD.tile, TILE_R);
        context.fillStyle = 'rgba(0,0,0,0.18)';
        context.fill();
      }
    }
    // Tiles, lowest first so falling ones draw over settled ones.
    for (let col = 0; col < 7; col += 1) {
      const stack = state.cols[col];
      for (let index = 0; index < stack.length; index += 1) {
        const tile = stack[index];
        const slot = tileRect(col, index);
        const selected = state.selection.includes(tile.id);
        const y = selected ? tile.y - 7 : tile.y;
        const x = slot.x;
        const amber = (col + index) % 2 === 0;
        rr(context, x, y, BOARD.tile, BOARD.tile, TILE_R);
        if (tile.golden) {
          context.fillStyle = PALETTE.golden;
          context.fill();
          context.strokeStyle = PALETTE.goldenEdge;
        } else if (amber) {
          context.fillStyle = PALETTE.tile;
          context.fill();
          context.strokeStyle = PALETTE.tileEdge;
        } else {
          context.fillStyle = PALETTE.tileTeal;
          context.fill();
          context.strokeStyle = PALETTE.tileTealEdge;
        }
        context.lineWidth = selected ? 4 : 2;
        if (selected) context.strokeStyle = PALETTE.selected;
        context.stroke();
        text(tile.golden ? '★' : tile.letter, x + BOARD.tile / 2, y + BOARD.tile / 2 + 15, tile.golden ? 30 : 34, PALETTE.darkText, 'center');
        if (tile.golden) {
          text(tile.letter, x + BOARD.tile / 2, y + BOARD.tile - 8, 13, PALETTE.darkText, 'center');
        }
      }
    }
    // Score popups.
    for (const popup of state.popups) {
      context.globalAlpha = Math.max(0, Math.min(1, popup.life));
      text(popup.text, popup.x, popup.y, 24, popup.color, 'center');
      context.globalAlpha = 1;
    }
    // Level-up banner.
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, FIELD.width / 2, BOARD.y - 24, 30, PALETTE.golden, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    text(`SCORE ${state.score}`, 24, 14, 28, PALETTE.text, 'left');
    text(`BEST ${best}`, 24, 46, 16, PALETTE.muted, 'left');
    text(`LEVEL ${state.level}`, FIELD.width / 2, 14, 28, PALETTE.text, 'center');
    // Combo meter under the level.
    const comboText = state.combo > 1 ? `COMBO ×${state.combo}` : 'COMBO ×1';
    plain(comboText, FIELD.width / 2, 46, 16, state.combo > 1 ? PALETTE.golden : PALETTE.muted, 'center');
    // NEXT preview: the next three letters on their way down.
    plain('NEXT', FIELD.width - 24, 14, 16, PALETTE.muted, 'right');
    const size = 34;
    const gap = 6;
    const total = 3 * size + 2 * gap;
    let x = FIELD.width - 24 - total;
    for (let index = 0; index < 3; index += 1) {
      const preview = state.nextQueue[index];
      rr(context, x, 34, size, size, 8);
      context.fillStyle = preview && preview.golden ? PALETTE.golden : PALETTE.panel;
      context.fill();
      context.strokeStyle = PALETTE.boardEdge;
      context.lineWidth = 1;
      context.stroke();
      if (preview) {
        text(
          preview.golden ? '★' : preview.letter, x + size / 2, 34 + size / 2 + 10, 18,
          preview.golden ? PALETTE.darkText : PALETTE.text, 'center',
        );
      }
      x += size + gap;
    }
  }

  function drawWordBar(state) {
    const shake = state.shakeTimer > 0 ? Math.sin(state.shakeTimer * 60) * 6 : 0;
    const x = WORDBAR.x + shake;
    rr(context, x, WORDBAR.y, WORDBAR.width, WORDBAR.height, 14);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    const word = state.selection
      .map((id) => {
        for (let col = 0; col < 7; col += 1) {
          for (const tile of state.cols[col]) if (tile.id === id) return tile.golden ? '★' : tile.letter;
        }
        return '';
      })
      .join('');
    if (word.length === 0) {
      plain('Click tiles or type letters — Enter to clear the word', x + WORDBAR.width / 2, WORDBAR.y + 35, 18, PALETTE.muted, 'center');
      return;
    }
    const valid = word.length >= 3 && isWord(word);
    const color = valid ? PALETTE.good : word.length >= 3 ? PALETTE.bad : PALETTE.text;
    text(word, x + WORDBAR.width / 2, WORDBAR.y + 38, 30, color, 'center');
    if (valid) plain('✓ real word — Enter to clear!', x + WORDBAR.width / 2, WORDBAR.y + 52, 13, PALETTE.good, 'center');
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    rr(context, x, y, PANEL.width, height, 20);
    context.fillStyle = 'rgba(36, 28, 22, 1)';
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 52, titleColor ?? PALETTE.accent, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      plain(lines[index], FIELD.width / 2, y + 120 + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 24, PALETTE.golden, 'center');
  }

  /** Paint one frame: the board, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawBoard(state, screen);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Spell words from falling letters before the columns overflow.',
        '',
        'Click a tile, or type its letter. Enter clears a real word (3+ letters).',
        '★ golden tiles are wild — they count as any letter, and double the word.',
        'Clear 6+ letters for a CASCADE bonus. Every 5 words: faster rain!',
        '',
        `Best score: ${best}`,
      ];
      drawPanel('LETTERFALL', lines, 'Press Space or click to play', PALETTE.accent);
      plain('Backspace undo · Esc clear · P pause · M mute', FIELD.width / 2, FIELD.height - 18, 16, PALETTE.muted, 'center');
      return;
    }
    drawHud(state, best);
    drawWordBar(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The letters will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const words = state.wordsFound.slice(-6).join('  ');
      const lines = [
        `Final score: ${state.score}`,
        `Best score: ${best}`,
        `Words found: ${state.wordsFound.length}`,
        words === '' ? 'No words this time — the rain wins.' : words,
        '',
        'A column filled to the top. Clear words faster next time!',
      ];
      drawPanel('Game over', lines, 'Press Space or click to play again', PALETTE.bad);
    }
  }

  /** Window (client) coordinates to logical playfield coordinates, or null outside the field. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const fx = (x - view.x) / view.scale;
    const fy = (y - view.y) / view.scale;
    if (fx < 0 || fy < 0 || fx > FIELD.width || fy > FIELD.height) return null;
    return { x: fx, y: fy };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}

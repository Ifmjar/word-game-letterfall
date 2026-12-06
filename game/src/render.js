// Every pixel Letterfall draws: the board, the tiles, the falling piece and
// its ghost, the score panels, the word-found banners, the floating score
// popups, and the title, pause and game-over screens. One canvas, flat
// colours, big type — readable at a glance even when the screenshot is
// shrunk to a thumbnail.

import { COLS, ROWS } from './board.js';
import { LETTER_VALUES } from './words.js';

export const VIEW_W = 1024;
export const VIEW_H = 768;
export const TILE = 46;
export const BOARD_X = 292;
export const BOARD_Y = 72;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const INK = '#22223b';
const CREAM = '#fdf6e3';
const BOARD_BG = '#1d3557';
const GRID_LINE = '#2c4a73';
const PANEL_BG = '#ffffff';
const PANEL_EDGE = '#e0d6bd';
const ACCENT = '#e63946';
const GOLD = '#ffb703';

// Tile face colour by letter value: common letters calm blue, rare ones gold.
function tileColors(letter) {
  const v = LETTER_VALUES[letter] ?? 1;
  if (v >= 8) return { bg: '#ffb703', fg: '#3a2503', edge: '#d98e00' };
  if (v >= 4) return { bg: '#fb8500', fg: '#fff7e6', edge: '#c96a00' };
  if (v >= 3) return { bg: '#8ecae6', fg: '#123049', edge: '#5aa9cf' };
  return { bg: '#e9f2fb', fg: '#123049', edge: '#b8d2e8' };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTile(ctx, px, py, letter, ghost, flash) {
  const colors = tileColors(letter);
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.28;
  roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8);
  ctx.fillStyle = flash ? '#ffe66d' : colors.bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = flash ? '#e63946' : colors.edge;
  ctx.stroke();
  ctx.fillStyle = flash ? '#7a1f1f' : colors.fg;
  ctx.font = `bold 26px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, px + TILE / 2, py + TILE / 2 + 1);
  ctx.font = `bold 11px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(LETTER_VALUES[letter] ?? 1), px + TILE - 7, py + TILE - 6);
  ctx.restore();
}

function miniTile(ctx, px, py, size, letter) {
  ctx.save();
  const colors = tileColors(letter);
  roundRect(ctx, px, py, size, size, 5);
  ctx.fillStyle = colors.bg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = colors.edge;
  ctx.stroke();
  ctx.fillStyle = colors.fg;
  ctx.font = `bold ${Math.round(size * 0.55)}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, px + size / 2, py + size / 2 + 1);
  ctx.restore();
}

function drawPiecePreview(ctx, x, y, piece, size, label) {
  ctx.fillStyle = '#5a5a72';
  ctx.font = `bold 13px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x, y - 6);
  if (!piece) {
    ctx.fillStyle = '#9a9aad';
    ctx.font = `13px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillText('— empty —', x, y + size / 2 + 5);
    return;
  }
  piece.letters.forEach((letter, i) => miniTile(ctx, x + i * (size + 5), y, size, letter));
}

function drawPanel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = PANEL_BG;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.stroke();
}

function drawBoard(ctx, game) {
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 12);
  ctx.fillStyle = BOARD_BG;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
  ctx.clip();
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + c * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + c * TILE, BOARD_Y + BOARD_H);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + r * TILE);
    ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * TILE);
    ctx.stroke();
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const letter = game.board.at(c, r);
      if (!letter) continue;
      const flash = game.flashCells.has(`${c},${r}`);
      drawTile(ctx, BOARD_X + c * TILE, BOARD_Y + r * TILE, letter, false, flash);
    }
  }
  if (game.current) {
    // Ghost: where the piece would land if dropped now.
    let ghost = game.current;
    while (game.board.fits(ghost.moved(0, 1))) ghost = ghost.moved(0, 1);
    if (ghost.row !== game.current.row) {
      for (const [c, r, letter] of ghost.cells()) {
        drawTile(ctx, BOARD_X + c * TILE, BOARD_Y + r * TILE, letter, true, false);
      }
    }
    // Word preview: if dropping here completes a word, outline its tiles
    // in gold so the player sees the payoff before committing. Only words
    // the falling piece itself touches count — the rest of the board is
    // already word-free between locks in real play.
    const hint = game.board.wordsIfLocked(ghost);
    const ghostKeys = new Set(ghost.cells().map(([c, r]) => `${c},${r}`));
    const hintCells = new Set();
    for (const w of hint.words) {
      if (w.cells.some(([c, r]) => ghostKeys.has(`${c},${r}`))) {
        for (const [c, r] of w.cells) hintCells.add(`${c},${r}`);
      }
    }
    if (hintCells.size > 0) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      for (const key of hintCells) {
        const [c, r] = key.split(',').map(Number);
        roundRect(ctx, BOARD_X + c * TILE + 4, BOARD_Y + r * TILE + 4, TILE - 8, TILE - 8, 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const [c, r, letter] of game.current.cells()) {
      if (r < 0) continue;
      drawTile(ctx, BOARD_X + c * TILE, BOARD_Y + r * TILE, letter, false, false);
    }
    // Lock warning: a resting piece gets a gold outline while its grace
    // window runs out.
    if (game.lockTimer > 0) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      for (const [c, r] of game.current.cells()) {
        if (r < 0) continue;
        roundRect(ctx, BOARD_X + c * TILE + 3, BOARD_Y + r * TILE + 3, TILE - 6, TILE - 6, 7);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Danger pulse: when the stack climbs into the top rows, the top of the
  // board glows red so the player feels the pressure.
  if (game.board.nearTop() && game.state === 'playing') {
    const pulse = 0.10 + 0.06 * Math.sin(game.playMs / 180);
    ctx.fillStyle = `rgba(230, 57, 70, ${pulse.toFixed(3)})`;
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, TILE * 2);
  }
  ctx.restore();
}

function drawLeftPanel(ctx, game) {
  drawPanel(ctx, 20, 20, 248, 220);
  ctx.fillStyle = ACCENT;
  ctx.font = `bold 34px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LETTERFALL', 36, 62);
  ctx.fillStyle = '#5a5a72';
  ctx.font = `15px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('falling letters · real words', 36, 86);
  ctx.fillStyle = INK;
  ctx.font = `bold 15px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('SCORE', 36, 122);
  ctx.font = `bold 34px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText(String(game.score), 36, 158);
  ctx.font = `bold 15px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = '#5a5a72';
  ctx.fillText(`LEVEL ${game.level}`, 36, 188);
  ctx.fillText(`WORDS ${game.wordsCleared}`, 150, 188);
  const need = 5 - (game.wordsCleared % 5);
  ctx.font = `13px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText(need === 5 ? 'next level: 5 words' : `next level: ${need} more word${need === 1 ? '' : 's'}`, 36, 216);

  drawPanel(ctx, 20, 256, 248, 136);
  drawPiecePreview(ctx, 36, 292, game.next, 34, 'NEXT');
  drawPiecePreview(ctx, 36, 342, game.held, 34, 'HOLD  (C)');

  drawPanel(ctx, 20, 408, 248, 260);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 15px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('WORDS YOU FOUND', 36, 436);
  ctx.font = `15px "Trebuchet MS", Verdana, sans-serif`;
  const list = game.wordsFound.slice(0, 8);
  if (list.length === 0) {
    ctx.fillStyle = '#9a9aad';
    ctx.fillText('No words yet —', 36, 464);
    ctx.fillText('spell one to score!', 36, 486);
  } else {
    list.forEach((w, i) => {
      ctx.fillStyle = i === 0 ? ACCENT : INK;
      ctx.font = i === 0 ? `bold 17px "Trebuchet MS", Verdana, sans-serif` : `15px "Trebuchet MS", Verdana, sans-serif`;
      ctx.fillText(w.text, 36, 464 + i * 24);
      ctx.textAlign = 'right';
      ctx.fillText(`+${w.points}`, 252, 464 + i * 24);
      ctx.textAlign = 'left';
    });
  }
}

function drawRightPanel(ctx) {
  drawPanel(ctx, 784, 20, 220, 410);
  ctx.fillStyle = INK;
  ctx.font = `bold 16px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('HOW TO PLAY', 800, 48);
  ctx.font = `14px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = '#33334d';
  const lines = [
    'Letters fall in threes.',
    'Slide them, spin them,',
    'drop them into place.',
    '',
    '1 in 3 pieces falls as',
    'a whole word — drop it',
    'in an empty row to',
    'clear it at once!',
    '',
    'Rows or columns that',
    'spell a real word',
    '(3+ letters) clear',
    'and score. Longer',
    'words pay far more,',
    'and clears chain.',
    'A landed piece pauses',
    'briefly — slide it home.',
    'Stack too high and',
    'the game is over.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 800, 74 + i * 19));

  drawPanel(ctx, 784, 446, 220, 222);
  ctx.fillStyle = INK;
  ctx.font = `bold 16px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('CONTROLS', 800, 474);
  ctx.font = `14px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = '#33334d';
  const controls = [
    ['←  →', 'move'],
    ['↑', 'rotate'],
    ['↓', 'soft drop'],
    ['SPACE', 'hard drop'],
    ['C', 'hold a piece'],
    ['P', 'pause'],
    ['Mouse', 'buttons below'],
  ];
  controls.forEach(([key, what], i) => {
    ctx.font = `bold 14px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = INK;
    ctx.fillText(key, 800, 502 + i * 26);
    ctx.font = `14px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = '#33334d';
    ctx.fillText(what, 884, 502 + i * 26);
  });
}

/** The clickable on-screen buttons, in canvas coordinates. */
export function getButtons() {
  const y = 692;
  const labels = [
    ['left', '◀', 'move left'],
    ['right', '▶', 'move right'],
    ['rotate', '⟳', 'rotate'],
    ['down', '▼', 'soft drop'],
    ['drop', '⤓', 'hard drop'],
    ['hold', 'HOLD', 'hold piece'],
  ];
  return labels.map(([id, label], i) => ({
    id,
    label,
    x: BOARD_X + i * 78,
    y,
    w: 70,
    h: 52,
  }));
}

function drawButtons(ctx) {
  for (const b of getButtons()) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PANEL_EDGE;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `bold ${b.id === 'hold' ? 15 : 22}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawBanners(ctx, game) {
  game.banners.forEach((b, i) => {
    const alpha = b.t < 1800 ? 1 : Math.max(0, 1 - (b.t - 1800) / 400);
    ctx.save();
    ctx.globalAlpha = alpha;
    const y = 300 + i * 74;
    ctx.font = `bold 40px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeText(b.text, VIEW_W / 2, y);
    ctx.fillStyle = ACCENT;
    ctx.fillText(b.text, VIEW_W / 2, y);
    ctx.font = `bold 20px "Trebuchet MS", Verdana, sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeText(b.sub, VIEW_W / 2, y + 36);
    ctx.fillStyle = '#123049';
    ctx.fillText(b.sub, VIEW_W / 2, y + 36);
    ctx.restore();
  });
  for (const p of game.popups) {
    const alpha = Math.max(0, 1 - p.t / 1100);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold 22px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    const px = BOARD_X + p.col * TILE + TILE / 2;
    const py = BOARD_Y + p.row * TILE - p.t / 40;
    ctx.strokeText(p.text, px, py);
    ctx.fillText(p.text, px, py);
    ctx.restore();
  }
}

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(29, 53, 87, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `bold 84px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('LETTERFALL', VIEW_W / 2, 150);
  ctx.fillStyle = GOLD;
  ctx.font = `bold 26px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('Falling letters. Real words. Clear the board.', VIEW_W / 2, 196);
  // A little demo row of tiles spelling words, as a visual promise.
  const demo = ['C', 'A', 'T', ' ', 'S', 'U', 'N', ' ', 'S', 'T', 'A', 'R'];
  const size = 52;
  const totalW = demo.length * (size + 6) - 6;
  let dx = (VIEW_W - totalW) / 2;
  demo.forEach((letter) => {
    if (letter !== ' ') miniTile(ctx, dx, 232, size, letter);
    dx += size + 6;
  });
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `19px "Trebuchet MS", Verdana, sans-serif`;
  const rules = [
    'HOW TO PLAY — Letters fall in threes. Move them with ← →, rotate with ↑,',
    'drop with SPACE. One piece in three falls as a whole word: drop it in an',
    'empty row to clear it at once. When a row or column spells a real English',
    'word (3+ letters), it clears and you score — longer words pay far more.',
    'A landed piece pauses briefly, so slide it home. Rare letters (Q, Z, J, X)',
    'pay the most. Five words clear a level — and the letters fall faster.',
    'Don’t let the stack reach the top!',
  ];
  rules.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 330 + i * 26));
  ctx.font = `bold 18px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = GOLD;
  ctx.fillText('CONTROLS —  ← → move · ↑ rotate · ↓ soft drop · SPACE hard drop · C hold · P pause · mouse buttons too', VIEW_W / 2, 514);
  const blink = Math.floor(game.playMs / 500) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 30px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillText('▶  PRESS ENTER OR CLICK START TO PLAY', VIEW_W / 2, 580);
  }
  ctx.font = `15px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = '#c9d6e8';
  ctx.fillText('A tiny word game — no install, no network, just letters and words.', VIEW_W / 2, 640);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(29, 53, 87, 0.75)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 56px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = `22px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('Press P or click Resume to keep playing', VIEW_W / 2, VIEW_H / 2 + 36);
  ctx.restore();
}

function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(29, 53, 87, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `bold 64px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText('GAME OVER', VIEW_W / 2, 190);
  ctx.font = `22px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = '#c9d6e8';
  ctx.fillText(game.overReason, VIEW_W / 2, 232);
  ctx.fillStyle = GOLD;
  ctx.font = `bold 30px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText(`FINAL SCORE  ${game.score}`, VIEW_W / 2, 300);
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `20px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillText(`Level ${game.level}  ·  ${game.wordsCleared} words found`, VIEW_W / 2, 340);
  const best = game.wordsFound.slice().sort((a, b) => b.points - a.points)[0];
  if (best) ctx.fillText(`Best word: ${best.text}  (+${best.points})`, VIEW_W / 2, 374);
  const blink = Math.floor(game.playMs / 500) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 28px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillText('▶  PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 500);
  }
  ctx.restore();
}

export function render(ctx, game) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft polka dots for a paper feel.
  ctx.fillStyle = 'rgba(230, 57, 70, 0.05)';
  for (let y = 24; y < VIEW_H; y += 96) {
    for (let x = 24; x < VIEW_W; x += 96) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawLeftPanel(ctx, game);
  drawBoard(ctx, game);
  drawRightPanel(ctx);
  drawButtons(ctx);
  drawBanners(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'over') drawGameOver(ctx, game);
}

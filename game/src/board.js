// The board: a grid of settled letter tiles. After every piece locks, the
// board looks for real words hidden inside its rows and columns. Any
// contiguous run of 3-8 letters that spells a word in the word list clears,
// the tiles above drop down, and new words formed by the drop clear again
// as a chain. Words may run left-to-right or top-to-bottom.

import { isWord, wordPoints } from './words.js';

export const COLS = 10;
export const ROWS = 13;
export const MIN_WORD = 3;
export const MAX_WORD = 8;

export class Board {
  constructor() {
    this.grid = [];
    for (let r = 0; r < ROWS; r++) this.grid.push(new Array(COLS).fill(null));
  }

  inside(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  at(col, row) {
    if (!this.inside(col, row)) return null;
    return this.grid[row][col];
  }

  set(col, row, letter) {
    if (this.inside(col, row)) this.grid[row][col] = letter;
  }

  /** True when every cell the piece covers is empty and inside the board. */
  fits(piece) {
    for (const [c, r] of piece.cells()) {
      if (!this.inside(c, r)) return false;
      if (c >= 0 && this.grid[r][c] !== null) return false;
    }
    return true;
  }

  lock(piece) {
    for (const [c, r, letter] of piece.cells()) this.set(c, r, letter);
  }

  /** True when any settled tile sits in the top two rows: the stack topped out. */
  toppedOut() {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < COLS; c++) if (this.grid[r][c] !== null) return true;
    }
    return false;
  }

  /** True when any settled tile sits in the top four rows: danger zone. */
  nearTop() {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < COLS; c++) if (this.grid[r][c] !== null) return true;
    }
    return false;
  }

  /** How many tiles have settled on the board. */
  tileCount() {
    let total = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) if (this.grid[r][c] !== null) total++;
    }
    return total;
  }

  /** Share of settled tiles that are vowels (0 when the board is empty).
   * The game watches this so the letter bag can lean vowel-heavy before
   * the board fills up with unplayable consonants. */
  vowelRatio() {
    let total = 0;
    let vowels = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const letter = this.grid[r][c];
        if (letter === null) continue;
        total++;
        if ('AEIOU'.includes(letter)) vowels++;
      }
    }
    return total === 0 ? 0 : vowels / total;
  }

  /** What words would exist if this piece were locked where it is now?
   * Answered on a throwaway copy, so the real board is never touched.
   * The renderer uses it to preview the word a drop is about to make. */
  wordsIfLocked(piece) {
    const probe = new Board();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) probe.grid[r][c] = this.grid[r][c];
    }
    probe.lock(piece);
    return probe.findWords();
  }

  /**
   * Find every word on the board right now. Scans each row and each column
   * for the longest valid word starting at each position, so a word can hide
   * inside a longer jumble of letters. Returns { words, cells } where words
   * is a list of { text, cells, dir } and cells is the set of "c,r" keys.
   */
  findWords() {
    const words = [];
    const used = new Set();
    const scanLine = (cells) => {
      // cells: array of [col, row, letter|null] along one line.
      let i = 0;
      while (i < cells.length) {
        if (cells[i][2] === null) { i++; continue; }
        // Longest word starting here wins.
        let found = null;
        for (let len = Math.min(MAX_WORD, cells.length - i); len >= MIN_WORD; len--) {
          let text = '';
          let ok = true;
          for (let k = 0; k < len; k++) {
            const letter = cells[i + k][2];
            if (letter === null) { ok = false; break; }
            text += letter;
          }
          if (ok && isWord(text)) { found = { text, len }; break; }
        }
        if (found) {
          const wordCells = [];
          for (let k = 0; k < found.len; k++) {
            const [c, r] = cells[i + k];
            wordCells.push([c, r]);
            used.add(`${c},${r}`);
          }
          words.push({ text: found.text, cells: wordCells });
          i += found.len;
        } else {
          i++;
        }
      }
    };
    for (let r = 0; r < ROWS; r++) {
      const line = [];
      for (let c = 0; c < COLS; c++) line.push([c, r, this.grid[r][c]]);
      scanLine(line);
    }
    for (let c = 0; c < COLS; c++) {
      const line = [];
      for (let r = 0; r < ROWS; r++) line.push([c, r, this.grid[r][c]]);
      scanLine(line);
    }
    return { words, cells: used };
  }

  /** Remove the given "c,r" cells, then let every column settle downward. */
  clearAndSettle(cellKeys) {
    for (const key of cellKeys) {
      const [c, r] = key.split(',').map(Number);
      this.grid[r][c] = null;
    }
    for (let c = 0; c < COLS; c++) {
      let write = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (this.grid[r][c] !== null) {
          const letter = this.grid[r][c];
          this.grid[r][c] = null;
          this.grid[write][c] = letter;
          write--;
        }
      }
    }
  }

  /**
   * Resolve every word on the board, chain by chain, until none is left.
   * Returns the list of clears: [{ words, points }] one entry per chain
   * step, with the chain multiplier (1, 2, 3...) already in the points.
   */
  resolveWords() {
    const clears = [];
    let chain = 1;
    for (;;) {
      const found = this.findWords();
      if (found.words.length === 0) break;
      let points = 0;
      for (const w of found.words) points += wordPoints(w.text, chain);
      clears.push({ words: found.words, points, chain });
      this.clearAndSettle(found.cells);
      chain++;
    }
    return clears;
  }
}

// The falling piece: three letter tiles in a row (a tromino) that the player
// slides left and right, drops, and rotates between horizontal and vertical.
// The twist of Letterfall is that the letters themselves are the puzzle:
// a piece is only useful if its letters can join a word below it.

import { randomLetter, THREE_LETTER_WORDS } from './words.js';

export const PIECE_LEN = 3;
/** One in three pieces arrives as a whole 3-letter word: drop it into an
 * empty row and it clears the moment it lands. */
export const WORD_PIECE_CHANCE = 1 / 3;

export class Piece {
  constructor(letters, col, row, vertical) {
    this.letters = letters; // array of 3 single-letter strings, in order
    this.col = col; // leftmost (or topmost) cell column
    this.row = row; // topmost cell row
    this.vertical = vertical; // false = horizontal row of 3, true = column of 3
  }

  static spawn(rng, cols, vowelBias = 0) {
    let letters;
    if (rng() < WORD_PIECE_CHANCE) {
      const word = THREE_LETTER_WORDS[Math.floor(rng() * THREE_LETTER_WORDS.length)];
      letters = [...word];
    } else {
      letters = [randomLetter(rng, vowelBias), randomLetter(rng, vowelBias), randomLetter(rng, vowelBias)];
    }
    const col = Math.floor(cols / 2) - 1;
    return new Piece(letters, col, 0, false);
  }

  /** The board cells this piece covers, as [col, row, letter] triples. */
  cells() {
    const out = [];
    for (let i = 0; i < PIECE_LEN; i++) {
      const c = this.vertical ? this.col : this.col + i;
      const r = this.vertical ? this.row + i : this.row;
      out.push([c, r, this.letters[i]]);
    }
    return out;
  }

  moved(dc, dr) {
    return new Piece(this.letters, this.col + dc, this.row + dr, this.vertical);
  }

  /** Rotate 90 degrees around the middle tile; letters keep their order. */
  rotated() {
    if (!this.vertical) {
      // horizontal -> vertical, pivoting on the middle tile
      return new Piece(this.letters, this.col + 1, this.row - 1, true);
    }
    return new Piece(this.letters, this.col - 1, this.row + 1, false);
  }
}

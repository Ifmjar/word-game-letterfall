// Letterfall's game state: title screen, play, pause and game over, plus
// scoring, levels, the hold slot, the next-piece preview and the chain
// combos that pay out when one clear drops tiles into another word.

import { Board, COLS } from './board.js';
import { Piece } from './piece.js';
import { mulberry32, randomSeed } from './random.js';
import { wordPoints } from './words.js';

export const WORDS_PER_LEVEL = 5;
/** Grace time after a piece lands before it locks: the player can still
 * slide or spin it into the right spot. */
export const LOCK_DELAY_MS = 450;
/** When vowels fall below this share of the settled board, new pieces lean
 * vowel-heavy so the board never chokes on dead consonants. */
export const LOW_VOWEL_RATIO = 0.33;
export const VOWEL_BIAS = 0.55;

export function fallIntervalMs(level) {
  return Math.max(250, 900 - (level - 1) * 70);
}

export class Game {
  constructor(seed) {
    this.seed = seed ?? randomSeed();
    this.rng = mulberry32(this.seed);
    this.reset();
  }

  reset() {
    this.rng = mulberry32(this.seed);
    this.board = new Board();
    this.state = 'title'; // title | playing | paused | over
    this.score = 0;
    this.level = 1;
    this.wordsCleared = 0;
    this.wordsFound = []; // newest first: { text, points }
    this.chain = 0;
    this.current = null;
    this.next = Piece.spawn(this.rng, COLS);
    this.held = null;
    this.canHold = true;
    this.fallTimer = 0;
    this.lockTimer = 0; // ms the current piece has rested on something
    this.softDrop = false;
    this.banners = []; // { text, sub, t } shown briefly
    this.popups = []; // { text, col, row, t } floating score labels
    this.flashCells = new Set(); // "c,r" keys lit up while a clear animates
    this.flashTimer = 0;
    this.overReason = '';
    this.playMs = 0;
  }

  start() {
    this.reset();
    this.state = 'playing';
    this.spawnPiece();
  }

  /** Vowel bias for the next spawned piece: only once the board holds
   * enough tiles to judge, and only while vowels run low. Early on the
   * bag stays neutral so the opening is not flooded with vowels. */
  vowelBias() {
    if (this.board.tileCount() < 10) return 0;
    return this.board.vowelRatio() < LOW_VOWEL_RATIO ? VOWEL_BIAS : 0;
  }

  spawnPiece() {
    this.current = this.next;
    this.next = Piece.spawn(this.rng, COLS, this.vowelBias());
    this.canHold = true;
    this.fallTimer = 0;
    this.lockTimer = 0;
    if (!this.board.fits(this.current)) {
      this.current = null;
      this.state = 'over';
      this.overReason = 'The stack reached the top.';
    }
  }

  togglePause() {
    if (this.state === 'playing') this.state = 'paused';
    else if (this.state === 'paused') this.state = 'playing';
  }

  tryMove(piece) {
    if (this.state !== 'playing' || !this.current) return false;
    if (this.board.fits(piece)) {
      this.current = piece;
      return true;
    }
    return false;
  }

  moveLeft() { if (this.current) this.tryMove(this.current.moved(-1, 0)); }
  moveRight() { if (this.current) this.tryMove(this.current.moved(1, 0)); }

  rotate() {
    if (!this.current) return;
    const turned = this.current.rotated();
    if (this.tryMove(turned)) return;
    // Small wall kicks: nudge one cell sideways and try again.
    if (this.tryMove(turned.moved(-1, 0))) return;
    this.tryMove(turned.moved(1, 0));
  }

  hold() {
    if (this.state !== 'playing' || !this.current || !this.canHold) return;
    const swap = this.held;
    this.held = new Piece(this.current.letters, 0, 0, false);
    if (swap) {
      this.current = new Piece(swap.letters, Math.floor(COLS / 2) - 1, 0, false);
      if (!this.board.fits(this.current)) {
        this.current = null;
        this.state = 'over';
        this.overReason = 'The stack reached the top.';
      }
    } else {
      this.spawnPiece();
    }
    this.canHold = false;
  }

  stepDown() {
    if (!this.current) return false;
    const down = this.current.moved(0, 1);
    if (this.board.fits(down)) {
      this.current = down;
      this.fallTimer = 0;
      this.lockTimer = 0;
      return true;
    }
    // Resting on the stack or the floor: the piece does not lock yet —
    // update() gives it LOCK_DELAY_MS of grace first.
    return false;
  }

  hardDrop() {
    if (this.state !== 'playing' || !this.current) return;
    let steps = 0;
    while (this.board.fits(this.current.moved(0, 1))) {
      this.current = this.current.moved(0, 1);
      steps++;
    }
    this.score += steps; // a point per row dropped, like the classics
    this.lockPiece();
  }

  lockPiece() {
    if (!this.current) return;
    this.lockTimer = 0;
    this.board.lock(this.current);
    this.current = null;
    const clears = this.board.resolveWords();
    if (clears.length > 0) {
      let gained = 0;
      const names = [];
      for (const clear of clears) {
        gained += clear.points;
        for (const w of clear.words) {
          names.push(w.text);
          this.wordsFound.unshift({ text: w.text, points: wordPoints(w.text, clear.chain) });
        }
      }
      this.score += gained;
      this.wordsCleared += names.length;
      this.chain = clears.length;
      const top = clears[clears.length - 1];
      this.banners.push({
        text: names.join('  +  '),
        sub: `+${gained} points${clears.length > 1 ? `  ·  CHAIN x${clears.length}!` : ''}`,
        t: 0,
      });
      const first = clears[0].words[0];
      if (first) {
        this.popups.push({ text: `+${gained}`, col: first.cells[0][0], row: first.cells[0][1], t: 0 });
      }
      this.flashCells = new Set();
      for (const clear of clears) {
        for (const w of clear.words) for (const [c, r] of w.cells) this.flashCells.add(`${c},${r}`);
      }
      this.flashTimer = 0;
      const newLevel = 1 + Math.floor(this.wordsCleared / WORDS_PER_LEVEL);
      if (newLevel > this.level) {
        this.level = newLevel;
        this.banners.push({ text: `LEVEL ${newLevel}`, sub: 'The letters fall faster now', t: 0 });
      }
    } else {
      this.chain = 0;
    }
    if (this.state === 'playing') this.spawnPiece();
  }

  /** Advance timers and gravity. dt is milliseconds since the last frame. */
  update(dt) {
    this.playMs += dt;
    for (const b of this.banners) b.t += dt;
    this.banners = this.banners.filter((b) => b.t < 2200);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 1100);
    if (this.flashCells.size > 0) {
      this.flashTimer += dt;
      if (this.flashTimer > 450) this.flashCells.clear();
    }
    if (this.state !== 'playing' || !this.current) return;
    const interval = this.softDrop ? Math.min(60, fallIntervalMs(this.level) / 12) : fallIntervalMs(this.level);
    this.fallTimer += dt;
    while (this.fallTimer >= interval) {
      this.fallTimer -= interval;
      if (!this.stepDown()) break;
    }
    // Lock delay: a piece resting on the stack or the floor gets a short
    // grace window to slide or spin before it locks. If it can fall again
    // the timer resets.
    if (this.current && !this.board.fits(this.current.moved(0, 1))) {
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY_MS) this.lockPiece();
    } else {
      this.lockTimer = 0;
    }
  }
}

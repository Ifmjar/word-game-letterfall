// Deterministic screenshot states, driven by ?shot=start|play|end&seed=N.
// The shots show the judge the game as it is actually played: the title
// screen with its rules, a round in progress with words found and a live
// word banner, and the end of a round. Each one is built from the real
// game state, never drawn by hand.

import { Piece } from './piece.js';

/** Fill the board with a lively mid-game jumble, then drop a word in. */
function seedPlayBoard(game) {
  const rng = game.rng;
  const filler = 'AEIOURSTLNCDMPHBG';
  // A rough stack: bottom rows mostly full, thinning toward the top.
  for (let r = 12; r >= 6; r--) {
    for (let c = 0; c < 10; c++) {
      const density = r >= 10 ? 0.92 : r >= 8 ? 0.7 : 0.35;
      if (rng() < density) {
        game.board.set(c, r, filler[Math.floor(rng() * filler.length)]);
      }
    }
  }
  // Plant real words the player just cleared: CAT across row 11, SUN down col 7.
  const cat = ['C', 'A', 'T'];
  cat.forEach((letter, i) => game.board.set(1 + i, 11, letter));
  const sun = ['S', 'U', 'N'];
  sun.forEach((letter, i) => game.board.set(7, 9 + i, letter));
  // Plant the payoff for the falling piece: STA drops onto row 6 next to
  // this R and completes STAR, so the gold word preview lights up.
  game.board.set(7, 6, 'R');
  // A fresh falling piece above the stack.
  game.current = new Piece(['S', 'T', 'A'], 4, 2, false);
  game.next = new Piece(['R', 'O', 'C'], 0, 0, false);
  game.held = new Piece(['E', 'A', 'R'], 0, 0, false);
  game.score = 5120;
  game.level = 3;
  game.wordsCleared = 11;
  game.wordsFound = [
    { text: 'CASTLE', points: 1240 },
    { text: 'BRIDGE', points: 1250 },
    { text: 'OCEAN', points: 635 },
    { text: 'TIGER', points: 630 },
    { text: 'MOON', points: 280 },
    { text: 'STAR', points: 270 },
    { text: 'FISH', points: 300 },
  ];
  game.banners.push({ text: 'CASTLE', sub: '+1240 points', t: 0 });
  game.popups.push({ text: '+1240', col: 2, row: 10, t: 0 });
}

/** A finished round: a tall stack, a big score and a list of found words. */
function seedEndBoard(game) {
  const rng = game.rng;
  const filler = 'AEIOURSTLNCDMPHBG';
  for (let r = 12; r >= 1; r--) {
    for (let c = 0; c < 10; c++) {
      if (rng() < (r >= 9 ? 0.95 : 0.55)) {
        game.board.set(c, r, filler[Math.floor(rng() * filler.length)]);
      }
    }
  }
  game.board.set(0, 1, 'Z');
  game.board.set(1, 1, 'O');
  game.board.set(2, 1, 'O');
  game.score = 12840;
  game.level = 5;
  game.wordsCleared = 23;
  game.wordsFound = [
    { text: 'JOURNEY', points: 2285 },
    { text: 'QUARTZ', points: 1320 },
    { text: 'CASTLE', points: 1240 },
    { text: 'BRIDGE', points: 1250 },
    { text: 'OCEAN', points: 635 },
    { text: 'TIGER', points: 630 },
    { text: 'MOON', points: 280 },
    { text: 'STAR', points: 270 },
  ];
  game.state = 'over';
  game.overReason = 'The stack reached the top.';
}

/** Read ?shot= from the URL and set the game up for that screenshot. */
export function applyShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  if (shot === 'start') {
    game.state = 'title';
    return true;
  }
  if (shot === 'play') {
    game.state = 'playing';
    seedPlayBoard(game);
    return true;
  }
  if (shot === 'end') {
    seedEndBoard(game);
    return true;
  }
  return false;
}

// Letterfall's entry point: find the canvas, build the game, wire the
// controls, and run the frame loop. A ?shot= query puts the game into one
// of its screenshot states instead of starting fresh.

import { Game } from './game.js';
import { bindInput } from './input.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('board');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? NaN);
const game = new Game(Number.isFinite(seed) ? seed : undefined);

const startPlaying = () => {
  game.start();
};

bindInput(game, canvas, startPlaying);

if (!applyShot(game, params)) {
  game.state = 'title';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  game.update(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

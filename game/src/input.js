// Keyboard and mouse controls. Keys repeat through the browser's own
// key-repeat; the buttons below the board work with mouse or touch.

import { getButtons } from './render.js';

export function bindInput(game, canvas, onStart) {
  const actionFor = (id) => {
    if (game.state === 'title' || game.state === 'over') {
      if (id === 'drop' || id === 'rotate') onStart();
      return;
    }
    if (game.state === 'paused') return;
    if (id === 'left') game.moveLeft();
    else if (id === 'right') game.moveRight();
    else if (id === 'rotate') game.rotate();
    else if (id === 'down') game.stepDown();
    else if (id === 'drop') game.hardDrop();
    else if (id === 'hold') game.hold();
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Enter') {
      if (game.state === 'title' || game.state === 'over') onStart();
      return;
    }
    if (key === 'p' || key === 'P') {
      game.togglePause();
      return;
    }
    if (game.state !== 'playing') return;
    if (key === 'ArrowLeft') { game.moveLeft(); event.preventDefault(); }
    else if (key === 'ArrowRight') { game.moveRight(); event.preventDefault(); }
    else if (key === 'ArrowUp' || key === 'x' || key === 'X') { game.rotate(); event.preventDefault(); }
    else if (key === 'ArrowDown') { game.softDrop = true; event.preventDefault(); }
    else if (key === ' ') { game.hardDrop(); event.preventDefault(); }
    else if (key === 'c' || key === 'C') { game.hold(); }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowDown') game.softDrop = false;
  });

  const buttonAt = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    return getButtons().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
  };

  canvas.addEventListener('mousedown', (event) => {
    const button = buttonAt(event.clientX, event.clientY);
    if (button) {
      if (button.id === 'down') game.softDrop = true;
      else actionFor(button.id);
      return;
    }
    if (game.state === 'title' || game.state === 'over') onStart();
  });
  window.addEventListener('mouseup', () => { game.softDrop = false; });
  canvas.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    const button = buttonAt(touch.clientX, touch.clientY);
    if (button) {
      event.preventDefault();
      if (button.id === 'down') game.softDrop = true;
      else actionFor(button.id);
      return;
    }
    if (game.state === 'title' || game.state === 'over') onStart();
  }, { passive: false });
  canvas.addEventListener('touchend', () => { game.softDrop = false; });
}

// Pointer and keyboard input: converts client coordinates into the game's
// fixed 1280x720 logical space and forwards clicks and keys to main.js.

import { FIELD } from './config.js';

/** Logical (game-space) position of a pointer event on the canvas. */
export function logicalPos(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return {
    x: (clientX - rect.left - ox) / scale,
    y: (clientY - rect.top - oy) / scale,
    inside: true,
  };
}

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/**
 * Wire up the canvas and window. handlers: { onClick(x, y), onKey(key),
 * onMove(x, y), onFirstGesture() }.
 */
export function createInput(canvas, handlers) {
  let lastMove = 0;
  canvas.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastMove < 16) return;
    lastMove = now;
    const p = logicalPos(canvas, e.clientX, e.clientY);
    handlers.onMove?.(p.x, p.y);
  });
  canvas.addEventListener('pointerdown', (e) => {
    handlers.onFirstGesture?.();
    const p = logicalPos(canvas, e.clientX, e.clientY);
    handlers.onClick?.(p.x, p.y);
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    handlers.onFirstGesture?.();
    handlers.onKey?.(e.key);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// RING RUNNER — boot and the fixed-timestep loop.
// Shot mode (?shot=start|play|end) renders one deterministic frame and stops,
// so screenshots are repeatable renders of the real game, never composites.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { Game } from './game.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

const game = new Game(canvas, ctx);
const input = new Input(canvas);
input.onGesture = () => game.sounds.unlock();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot === 'start' || shot === 'play' || shot === 'end') {
  // Deterministic screenshot: build the fixed scene, draw it once, halt.
  game.applyShot(shot);
  game.render();
  document.title = `RING RUNNER — ${shot}`;
} else {
  const FIXED_DT = 1 / 60;
  const MAX_FRAME = 0.25; // tab-away guard: never simulate a huge jump
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    const snap = input.snapshot();
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 5) {
      game.update(FIXED_DT, snap);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps === 5) accumulator = 0; // spiral-of-death guard
    game.render();
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.sounds.stopMusic();
    } else if (game.phase === 'playing') {
      game.sounds.startMusic();
    }
    last = performance.now();
  });

  requestAnimationFrame(frame);
}

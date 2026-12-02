// RING RUNNER — sparks, shockwaves and floating score popups.
// Pure presentation: nothing here changes the score, only shows it.

import { clamp } from './rng.js';

export class Particles {
  constructor() {
    this.sparks = [];
    this.texts = [];
    this.shockwaves = [];
  }

  reset() {
    this.sparks = [];
    this.texts = [];
    this.shockwaves = [];
  }

  /** A burst of sparks at (x, y) in one colour. */
  burst(x, y, color, count, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + Math.random() * 0.45,
        maxLife: 0.95,
        size: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  /** Expanding ring at (x, y). */
  shockwave(x, y, color) {
    this.shockwaves.push({ x, y, r: 12, life: 0.45, maxLife: 0.45, color });
  }

  /** Floating text that rises and fades, e.g. "+160". */
  popup(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  update(dt) {
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 2.4 * dt;
      s.vy *= 1 - 2.4 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const t of this.texts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const w of this.shockwaves) {
      w.r += 520 * dt;
      w.life -= dt;
    }
    this.shockwaves = this.shockwaves.filter((w) => w.life > 0);
  }

  draw(ctx) {
    for (const w of this.shockwaves) {
      const a = clamp(w.life / w.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.8;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const s of this.sparks) {
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const a = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}

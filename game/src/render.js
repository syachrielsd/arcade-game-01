// RING RUNNER — everything drawn: starfield, rings, orbs, ship, HUD,
// title and game-over screens. Bold vector shapes, high contrast, no images.

import { VIEW, CENTER, PALETTE } from './config.js';
import { wrapDeg, angleDiff, clamp } from './rng.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function degToRad(d) {
  return (d * Math.PI) / 180;
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    // A fixed starfield so the background reads as deep space, not flat black.
    this.stars = [];
    const rng = (() => {
      let a = 1337;
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })();
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: rng() * VIEW.width,
        y: rng() * VIEW.height,
        r: 0.6 + rng() * 1.8,
        tw: rng() * Math.PI * 2,
      });
    }
  }

  drawBackground(time) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(CENTER.x, CENTER.y, 40, CENTER.x, CENTER.y, 640);
    g.addColorStop(0, PALETTE.bgGlow);
    g.addColorStop(0.55, PALETTE.bgMid);
    g.addColorStop(1, PALETTE.bgDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const s of this.stars) {
      const a = 0.35 + 0.3 * Math.sin(time * 1.4 + s.tw);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfc6ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Orbit guide: the ship's lane, faint so the eye knows where to look.
    ctx.save();
    ctx.strokeStyle = 'rgba(157, 143, 208, 0.35)';
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 238, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** One ring: a thick coloured arc with a gap, orbs riding it, flash on hit. */
  drawRing(ring, time) {
    const { ctx } = this;
    const gapStart = degToRad(ring.gapCenter - ring.gapHalf);
    const gapEnd = degToRad(ring.gapCenter + ring.gapHalf);
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineWidth = 15;
    // Glow pass, then the solid pass: the nearest threat reads first.
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, ring.radius, gapEnd, gapStart + Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, ring.radius, gapEnd, gapStart + Math.PI * 2);
    ctx.stroke();
    // White caps at the gap's edges so the opening is unmistakable.
    for (const edge of [gapStart, gapEnd]) {
      const x = CENTER.x + Math.cos(edge) * ring.radius;
      const y = CENTER.y + Math.sin(edge) * ring.radius;
      ctx.fillStyle = PALETTE.gapEdge;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hit flash: the struck segment burns white.
    if (ring.flash > 0) {
      ctx.globalAlpha = ring.flash * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, ring.radius, gapEnd - 0.5, gapEnd + Math.PI * 2 - 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // The orb: a pulsing green diamond just outside the gap.
    if (ring.orb && !ring.orb.taken) {
      const pulse = 1 + 0.18 * Math.sin(time * 6 + ring.id);
      const a = degToRad(ring.orb.angle);
      const x = CENTER.x + Math.cos(a) * ring.radius;
      const y = CENTER.y + Math.sin(a) * ring.radius;
      const s = 11 * pulse;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.orb;
      ctx.fillRect(-s / 1.4, -s / 1.4, s * 1.4, s * 1.4);
      ctx.fillStyle = PALETTE.orbCore;
      ctx.fillRect(-s / 3.2, -s / 3.2, s / 1.6, s / 1.6);
      ctx.restore();
    }
    ctx.restore();
  }

  /** The ship: a bold yellow dart pointing along its orbit, with a flame. */
  drawShip(angleDeg, orbit, invulnerable, time, thrusting) {
    const { ctx } = this;
    const a = degToRad(angleDeg);
    const x = CENTER.x + Math.cos(a) * orbit;
    const y = CENTER.y + Math.sin(a) * orbit;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    if (invulnerable && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.35;
    // Flame when steering.
    if (thrusting) {
      const fl = 16 + Math.sin(time * 30) * 5;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + fl);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = PALETTE.shipTrim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(14, 14);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b0618';
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** HUD: score top-centre, lives top-left, wave top-right, combo under score. */
  drawHud(state) {
    const { ctx } = this;
    ctx.save();
    ctx.textBaseline = 'top';
    // Score, top centre, biggest number on screen.
    ctx.textAlign = 'center';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('SCORE', VIEW.width / 2, 14);
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 42);
    // Combo multiplier under the score.
    if (state.combo > 1) {
      ctx.font = `bold 24px ${FONT}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`COMBO x${state.combo}`, VIEW.width / 2, 102);
    }
    // Lives, top-left, as little ships.
    ctx.textAlign = 'left';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('LIVES', 28, 16);
    for (let i = 0; i < Math.max(0, state.lives); i++) {
      const x = 46 + i * 34;
      const y = 66;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PALETTE.ship;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('WAVE', VIEW.width - 28, 16);
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.wave), VIEW.width - 28, 42);
    // Rings cleared, small, under the wave.
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`RINGS ${state.ringsPassed}`, VIEW.width - 28, 102);
    // Controls reminder, bottom centre, quiet.
    ctx.textAlign = 'center';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = 'rgba(157, 143, 208, 0.75)';
    ctx.fillText('← → steer   ↑ ↓ orbit   mouse aims   M mute', VIEW.width / 2, VIEW.height - 30);
    ctx.restore();
  }

  drawTitle(state, time) {
    const { ctx } = this;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bob = Math.sin(time * 2) * 6;
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.shadowColor = PALETTE.ringA;
    ctx.shadowBlur = 34;
    ctx.fillText('RING RUNNER', VIEW.width / 2, 170 + bob);
    ctx.shadowBlur = 0;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Fly through the gaps. Hug the wall for bonus points.', VIEW.width / 2, 258);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Grab green orbs for combo points — 3 lives, waves get faster.', VIEW.width / 2, 298);
    const blink = Math.floor(time * 1.6) % 2 === 0;
    if (blink) {
      ctx.font = `bold 32px ${FONT}`;
      ctx.fillStyle = PALETTE.orb;
      ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW.width / 2, 660);
    }
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Best score: ' + state.best, VIEW.width / 2, 706);
    ctx.restore();
  }

  drawGameOver(state) {
    const { ctx } = this;
    ctx.save();
    // Dim the field so the final numbers own the screen.
    ctx.fillStyle = 'rgba(7, 3, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillStyle = PALETTE.danger;
    ctx.shadowColor = PALETTE.danger;
    ctx.shadowBlur = 30;
    ctx.fillText('GAME OVER', VIEW.width / 2, 210);
    ctx.shadowBlur = 0;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('FINAL SCORE', VIEW.width / 2, 320);
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 410);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Wave ${state.wave}  ·  ${state.ringsPassed} rings cleared  ·  Best ${state.best}`, VIEW.width / 2, 500);
    if (state.score >= state.best && state.score > 0) {
      ctx.font = `bold 30px ${FONT}`;
      ctx.fillStyle = PALETTE.orb;
      ctx.fillText('NEW BEST!', VIEW.width / 2, 552);
    }
    const blink = Math.floor(performance.now() / 600) % 2 === 0;
    if (blink) {
      ctx.font = `bold 30px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText('PRESS R TO PLAY AGAIN', VIEW.width / 2, 640);
    }
    ctx.restore();
  }

  /** One-line cause of death, shown right after a hit so every death explains itself. */
  drawDeathBanner(text, alpha) {
    if (!text || alpha <= 0) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, VIEW.width / 2, 620);
    ctx.restore();
  }
}

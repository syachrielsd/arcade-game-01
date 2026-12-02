// RING RUNNER — the game itself: state machine, scoring, lives, waves,
// and the reason every death shows. The loop lives in main.js; this file
// owns what "playing" means.

import {
  VIEW, CENTER, SHIP_ORBIT, ORBIT_MIN, ORBIT_MAX,
  START_LIVES, RINGS_PER_WAVE, COMBO_WINDOW_S, INVULN_S,
  waveTuning, passPoints, orbPoints,
} from './config.js';
import { makeRng, wrapDeg, angleDiff, clamp } from './rng.js';
import { RingWorld } from './rings.js';
import { Particles } from './particles.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';

export const PHASE = { TITLE: 'title', PLAYING: 'playing', GAMEOVER: 'gameover' };

const BEST_KEY = 'ring-runner-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(v) {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    // Private mode or denied storage: the best score just doesn't persist.
  }
}

export class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.rng = makeRng((Date.now() % 2147483647) | 1);
    this.world = new RingWorld(this.rng);
    this.particles = new Particles();
    this.renderer = new Renderer(ctx);
    this.sounds = new SoundBank();
    this.phase = PHASE.TITLE;
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.ringsPassed = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.shipAngle = -90;
    this.shipOrbit = SHIP_ORBIT;
    this.shipSpeed = 0;
    this.invuln = 0;
    this.time = 0;
    this.shake = 0;
    this.deathText = '';
    this.deathAlpha = 0;
    this.best = loadBest();
    this.startedAt = 0;
  }

  shipPos() {
    const a = (this.shipAngle * Math.PI) / 180;
    return {
      x: CENTER.x + Math.cos(a) * this.shipOrbit,
      y: CENTER.y + Math.sin(a) * this.shipOrbit,
    };
  }

  startGame() {
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.ringsPassed = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.shipAngle = -90;
    this.shipOrbit = SHIP_ORBIT;
    this.invuln = 0;
    this.deathText = '';
    this.deathAlpha = 0;
    this.world.reset();
    this.particles.reset();
    this.phase = PHASE.PLAYING;
    this.startedAt = this.time;
    this.sounds.start();
    this.sounds.startMusic();
  }

  toGameOver() {
    this.phase = PHASE.GAMEOVER;
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(this.best);
    }
    this.sounds.gameOver();
    this.sounds.stopMusic();
  }

  onHit(event) {
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.invuln = INVULN_S;
    this.shake = 0.45;
    this.deathText = event.reason;
    this.deathAlpha = 1;
    const p = this.shipPos();
    this.particles.burst(p.x, p.y, '#ff3b30', 42, 340);
    this.particles.burst(p.x, p.y, '#ffe14d', 24, 220);
    this.particles.shockwave(p.x, p.y, '#ff3b30');
    this.sounds.hit();
    if (this.lives <= 0) this.toGameOver();
  }

  onPass(passed) {
    for (const { ring, edge } of passed) {
      const gained = passPoints(edge, this.combo);
      this.score += gained;
      this.ringsPassed += 1;
      this.comboTimer = COMBO_WINDOW_S;
      const p = this.shipPos();
      this.particles.popup(p.x, p.y - 34, `+${gained}`, edge > 0.6 ? '#ffd23d' : '#f4f1ff');
      this.particles.burst(p.x, p.y, '#00e5ff', 10, 160);
      this.sounds.pass(edge);
      // Wave up every RINGS_PER_WAVE cleared rings.
      const wave = Math.floor(this.ringsPassed / RINGS_PER_WAVE) + 1;
      if (wave > this.wave) {
        this.wave = wave;
        this.sounds.waveUp();
        this.particles.popup(CENTER.x, CENTER.y - 120, `WAVE ${wave}`, '#ffe14d');
      }
    }
  }

  onOrbs(orbs) {
    for (const ring of orbs) {
      this.combo = Math.min(this.combo + 1, 9);
      this.comboTimer = COMBO_WINDOW_S;
      const gained = orbPoints(this.combo);
      this.score += gained;
      const a = (ring.orb.angle * Math.PI) / 180;
      const x = CENTER.x + Math.cos(a) * ring.radius;
      const y = CENTER.y + Math.sin(a) * ring.radius;
      this.particles.popup(x, y - 24, `ORB +${gained}  x${this.combo}`, '#39ff9d');
      this.particles.burst(x, y, '#39ff9d', 22, 240);
      this.sounds.orb(this.combo);
    }
  }

  update(dt, input) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.deathAlpha > 0) this.deathAlpha = Math.max(0, this.deathAlpha - dt * 0.45);
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    this.particles.update(dt);

    if (input.mute) {
      const muted = this.sounds.toggleMute();
      this.deathText = muted ? 'Sound muted (M to unmute)' : '';
      this.deathAlpha = muted ? 1 : 0;
    }

    if (this.phase === PHASE.TITLE) {
      // Attract mode: demo rings drift behind the title so the cover shows the game.
      const tuning = waveTuning(1);
      this.world.update(dt, tuning, this.shipAngle, this.shipOrbit, true);
      this.shipAngle = wrapDeg(this.shipAngle + 24 * dt);
      if (input.start || input.pointerAngle !== null) this.startGame();
      return;
    }

    if (this.phase === PHASE.GAMEOVER) {
      this.world.update(dt, waveTuning(1), this.shipAngle, this.shipOrbit, true);
      if (input.restart) this.startGame();
      return;
    }

    // PLAYING
    const tuning = waveTuning(this.wave);
    // Steering: keys turn the ship; the pointer aims it directly.
    const steerRate = 235; // deg per second
    if (input.pointerAngle !== null) {
      const diff = angleDiff(input.pointerAngle, this.shipAngle);
      const step = clamp(diff, -steerRate * dt * 1.6, steerRate * dt * 1.6);
      this.shipAngle = wrapDeg(this.shipAngle + step);
      this.shipSpeed = step / Math.max(dt, 0.001);
    } else {
      this.shipAngle = wrapDeg(this.shipAngle + input.steer * steerRate * dt);
      this.shipSpeed = input.steer * steerRate;
    }
    this.shipOrbit = clamp(this.shipOrbit + input.orbit * 130 * dt, ORBIT_MIN, ORBIT_MAX);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    const events = this.world.update(dt, tuning, this.shipAngle, this.shipOrbit, this.invuln > 0);
    if (events.passed.length > 0) this.onPass(events.passed);
    if (events.orbs.length > 0) this.onOrbs(events.orbs);
    if (events.hit) this.onHit(events.hit);
  }

  render() {
    const { ctx } = this;
    ctx.save();
    if (this.shake > 0) {
      const m = this.shake * 22;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    this.renderer.drawBackground(this.time);
    for (const ring of this.world.sortedFarToNear()) {
      this.renderer.drawRing(ring, this.time);
    }
    const thrusting = Math.abs(this.shipSpeed) > 20;
    this.renderer.drawShip(this.shipAngle, this.shipOrbit, this.invuln > 0, this.time, thrusting);
    this.particles.draw(ctx);
    this.renderer.drawHud(this);
    if (this.phase === PHASE.TITLE) this.renderer.drawTitle(this, this.time);
    if (this.phase === PHASE.GAMEOVER) this.renderer.drawGameOver(this);
    if (this.phase === PHASE.PLAYING) {
      this.renderer.drawDeathBanner(this.deathText, this.deathAlpha);
    }
    ctx.restore();
  }

  /**
   * Deterministic states for screenshots (?shot=start|play|end&seed=1).
   * Each sets up one fixed, readable scene and renders it once.
   */
  applyShot(shot) {
    this.rng = makeRng(1);
    this.world = new RingWorld(this.rng);
    this.particles.reset();
    this.time = 6.4;
    if (shot === 'start') {
      this.phase = PHASE.TITLE;
      this.score = 0;
      this.lives = 3;
      this.wave = 1;
      this.ringsPassed = 0;
      this.combo = 1;
      this.shipAngle = 150; // lower-left: clear of the title text, ship stays visible
      this.shipOrbit = SHIP_ORBIT;
      const tuning = waveTuning(1);
      // A few fixed demo rings so the title shows the game behind it.
      for (let i = 0; i < 3; i++) {
        const ring = this.world.spawnRing(tuning);
        ring.radius = 520 - i * 120;
        ring.gapCenter = wrapDeg([-40, 125, -150][i]);
        ring.orb.angle = wrapDeg(ring.gapCenter + 34);
      }
      return;
    }
    if (shot === 'play') {
      this.phase = PHASE.PLAYING;
      this.score = 2450;
      this.lives = 2;
      this.wave = 4;
      this.ringsPassed = 19;
      this.combo = 3;
      this.comboTimer = COMBO_WINDOW_S;
      this.shipAngle = -38;
      this.shipOrbit = SHIP_ORBIT;
      const tuning = waveTuning(4);
      for (let i = 0; i < 4; i++) {
        const ring = this.world.spawnRing(tuning);
        ring.radius = 500 - i * 105;
        // The ring nearest the ship's orbit (radius 290) has its gap exactly
        // at the ship's angle, so the shot reads as threading the gap.
        ring.gapCenter = wrapDeg([-38, 96, -38, 52][i]);
        ring.gapHalf = tuning.gapHalfDeg;
        ring.orb.angle = wrapDeg(ring.gapCenter + 31);
      }
      // One orb already grabbed: a popup proves the scoring.
      this.particles.popup(560, 200, '+450  x3', '#39ff9d');
      return;
    }
    if (shot === 'end') {
      this.phase = PHASE.GAMEOVER;
      this.score = 3120;
      this.lives = 0;
      this.wave = 6;
      this.ringsPassed = 31;
      this.combo = 1;
      this.best = 3120;
      this.shipAngle = -90;
      const tuning = waveTuning(6);
      for (let i = 0; i < 2; i++) {
        const ring = this.world.spawnRing(tuning);
        ring.radius = 480 - i * 130;
        ring.gapCenter = wrapDeg([20, -140][i]);
      }
    }
  }
}

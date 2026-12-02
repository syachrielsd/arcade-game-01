// RING RUNNER — the ring world: concentric rings close in on the ship,
// each with one gap the player must thread. This module owns the rings,
// their orbs, and the pass / hit verdict at the ship's orbit.

import { CENTER, RING_SPAWN_RADIUS, RING_KILL_RADIUS, HIT_BAND, RING_COLORS, waveTuning } from './config.js';
import { wrapDeg, angleDiff, range, pick } from './rng.js';

export class RingWorld {
  constructor(rng) {
    this.rng = rng;
    this.rings = [];
    this.spawnTimer = 0.6;
    this.ringCount = 0;
    this.passedTotal = 0;
  }

  reset() {
    this.rings = [];
    this.spawnTimer = 0.6;
    this.ringCount = 0;
    this.passedTotal = 0;
  }

  /** Build one ring for the current wave. The orb hugs the gap's edge. */
  spawnRing(tuning) {
    const gapCenter = range(this.rng, 0, 360);
    const gapHalf = tuning.gapHalfDeg;
    const orbSide = this.rng() < 0.5 ? -1 : 1;
    const orbAngle = wrapDeg(gapCenter + orbSide * (gapHalf + 7));
    const ring = {
      id: this.ringCount++,
      radius: RING_SPAWN_RADIUS,
      gapCenter,
      gapHalf,
      spin: (this.rng() < 0.5 ? -1 : 1) * tuning.spinDeg,
      color: pick(this.rng, RING_COLORS),
      orb: { angle: orbAngle, taken: false },
      judged: false, // already decided pass/hit at the ship's orbit
      flash: 0, // 0..1 white flash on the segment that was hit
    };
    this.rings.push(ring);
    return ring;
  }

  /**
   * Step the world. Returns events for the game to score:
   * { passed: [{ring, edge}], hit: {ring, reason} | null, orbs: [ring] }.
   * A ring is judged the moment its radius enters the ship's orbit band.
   */
  update(dt, tuning, shipAngle, shipOrbit, invulnerable) {
    const events = { passed: [], hit: null, orbs: [] };
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.rings.length < tuning.maxRings) {
      this.spawnRing(tuning);
      this.spawnTimer = tuning.spawnEvery;
    }

    for (const ring of this.rings) {
      ring.radius -= tuning.closeSpeed * dt;
      ring.gapCenter = wrapDeg(ring.gapCenter + ring.spin * dt);
      ring.orb.angle = wrapDeg(ring.orb.angle + ring.spin * dt);
      if (ring.flash > 0) ring.flash = Math.max(0, ring.flash - dt * 2.2);

      const dist = Math.abs(ring.radius - shipOrbit);
      if (!ring.judged && dist <= HIT_BAND && ring.radius > CENTER.y * 0.35) {
        ring.judged = true;
        const off = Math.abs(angleDiff(shipAngle, ring.gapCenter));
        const inGap = off <= ring.gapHalf;
        if (inGap) {
          const edge = Math.min(1, off / ring.gapHalf); // 0 centre, 1 wall-hugging
          events.passed.push({ ring, edge });
          this.passedTotal++;
          // Orb rides the ring: collect it if the ship is near its angle.
          if (!ring.orb.taken && Math.abs(angleDiff(shipAngle, ring.orb.angle)) <= 16) {
            ring.orb.taken = true;
            events.orbs.push(ring);
          }
        } else if (!invulnerable) {
          ring.flash = 1;
          const gapDeg = Math.round(wrapDeg(ring.gapCenter));
          events.hit = {
            ring,
            reason: `You hit the ring wall — the gap was at ${gapDeg}°, you were ${Math.round(off)}° off.`,
          };
        } else {
          // Grace period: the ring still counts as passed, no life lost.
          events.passed.push({ ring, edge: 0 });
          this.passedTotal++;
        }
      }
    }

    // Rings that shrank past the core are gone.
    this.rings = this.rings.filter((r) => r.radius > RING_KILL_RADIUS);
    return events;
  }

  /** Rings sorted far-to-near so the nearest draws last (on top). */
  sortedFarToNear() {
    return [...this.rings].sort((a, b) => b.radius - a.radius);
  }
}

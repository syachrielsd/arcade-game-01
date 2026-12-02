// RING RUNNER — small seeded RNG so screenshot states and demo play are repeatable.
// mulberry32: tiny, fast, deterministic for a given integer seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick an integer in [min, max] from a rng. */
export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

/** Pick one item from an array using a rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Wrap an angle in degrees to [0, 360). */
export function wrapDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

/** Shortest signed difference between two angles in degrees, in (-180, 180]. */
export function angleDiff(a, b) {
  let d = wrapDeg(a - b);
  if (d > 180) d -= 360;
  return d;
}

/** Clamp a number into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Smooth ease-out for animations: 0 -> 0, 1 -> 1, fast start, soft landing. */
export function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

// RING RUNNER — tuning, palette and wave table.
// One rule learned in ten seconds: fly through the gaps.
// Everything the other modules need to agree on lives here, nowhere else.

export const VIEW = { width: 1280, height: 800 };
export const CENTER = { x: 640, y: 392 };
export const SHIP_ORBIT = 238; // radius the ship flies on
export const ORBIT_MIN = 168; // how far in the player may nudge the orbit
export const ORBIT_MAX = 308; // how far out the player may nudge the orbit
export const RING_SPAWN_RADIUS = 560; // rings are born out here, off the playfield
export const RING_KILL_RADIUS = 60; // a ring that shrank past this is gone
export const HIT_BAND = 26; // ring counts as "at the ship" inside this radius band

export const PALETTE = {
  bgDeep: '#070312',
  bgMid: '#12082b',
  bgGlow: '#1d0f45',
  ringA: '#ff2e88',
  ringB: '#00e5ff',
  ringC: '#ffe14d',
  ringD: '#7c4dff',
  gapEdge: '#ffffff',
  ship: '#ffe14d',
  shipTrim: '#ff2e88',
  orb: '#39ff9d',
  orbCore: '#eafff3',
  text: '#f4f1ff',
  dim: '#9d8fd0',
  danger: '#ff3b30',
  gold: '#ffd23d',
};

export const RING_COLORS = [PALETTE.ringA, PALETTE.ringB, PALETTE.ringC, PALETTE.ringD];

/** Waves: each wave is passed rings -> faster spin, faster closing, narrower gaps. */
export function waveTuning(wave) {
  const w = Math.max(1, wave);
  return {
    wave: w,
    // degrees per second the rings turn
    spinDeg: 26 + w * 9,
    // pixels per second a ring closes in
    closeSpeed: 74 + w * 13,
    // seconds between ring spawns (shrinks, so more rings share the screen)
    spawnEvery: Math.max(1.15, 2.35 - w * 0.16),
    // gap half-width in degrees (narrows as waves climb)
    gapHalfDeg: Math.max(13, 30 - w * 1.6),
    // rings alive at once cap
    maxRings: Math.min(3 + Math.floor(w / 2), 7),
  };
}

/** Points for slipping a ring. edge is 0 at the gap centre, 1 at its very edge. */
export function passPoints(edge, combo) {
  const base = 100;
  const risk = Math.round(edge * 60); // hugging the wall pays more
  return (base + risk) * combo;
}

/** Orb bonus: flat, times the combo multiplier. */
export function orbPoints(combo) {
  return 150 * combo;
}

export const POINTS = { passBase: 100, passRiskMax: 60, orbBase: 150 };
export const START_LIVES = 3;
export const RINGS_PER_WAVE = 6;
export const COMBO_WINDOW_S = 4.5; // seconds before the combo multiplier resets
export const INVULN_S = 1.4; // grace after a hit

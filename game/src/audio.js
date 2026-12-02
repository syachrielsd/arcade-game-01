// RING RUNNER — every sound is synthesized with WebAudio. No audio files exist.
// The context is created up front but stays suspended until the first user
// gesture unlocks it; nothing here ever touches the network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicOn = false;
  }

  /** Build the graph lazily so a headless screenshot run never needs audio. */
  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
    } catch {
      return false;
    }
    return true;
  }

  /** Call from any keydown / pointerdown: the gesture that unlocks sound. */
  unlock() {
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** One oscillator blip with a pitch slide and a short envelope. */
  blip(freqA, freqB, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqA), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Filtered noise burst for impacts. */
  noise(dur, vol, freq = 900) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  pass(riskEdge) {
    // A rising two-note chime; riskier passes sing a little higher.
    const lift = 1 + riskEdge * 0.25;
    this.blip(660 * lift, 990 * lift, 0.12, 'sine', 0.35);
    this.blip(990 * lift, 1320 * lift, 0.14, 'sine', 0.25, 0.07);
  }

  orb(combo) {
    const base = 880 * (1 + Math.min(combo, 8) * 0.06);
    this.blip(base, base * 1.5, 0.1, 'triangle', 0.3);
    this.blip(base * 1.5, base * 2, 0.12, 'sine', 0.22, 0.05);
  }

  hit() {
    this.noise(0.28, 0.5, 700);
    this.blip(160, 42, 0.3, 'sawtooth', 0.4);
  }

  waveUp() {
    this.blip(523, 523, 0.09, 'square', 0.16);
    this.blip(659, 659, 0.09, 'square', 0.16, 0.09);
    this.blip(784, 1046, 0.16, 'square', 0.18, 0.18);
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => this.blip(f, f * 0.94, 0.22, 'triangle', 0.28, i * 0.16));
  }

  start() {
    this.blip(262, 523, 0.12, 'square', 0.18);
    this.blip(523, 784, 0.14, 'square', 0.18, 0.1);
  }

  /** A tiny bass pulse loop: one step every 0.22s, minor-key walk. */
  startMusic() {
    if (this.musicOn || !this.ensure()) return;
    this.musicOn = true;
    const bass = [55, 55, 65.4, 49, 55, 55, 73.4, 65.4];
    const step = () => {
      if (!this.musicOn) return;
      const f = bass[this.musicStep % bass.length];
      this.musicStep++;
      if (this.ctx && !this.muted) {
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.5, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(t0);
        osc.stop(t0 + 0.22);
      }
      this.musicTimer = window.setTimeout(step, 220);
    };
    step();
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

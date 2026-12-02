// RING RUNNER — one input surface for keyboard, mouse and touch.
// The game reads a per-frame snapshot (an action map), never raw events,
// so steering answers in the same frame the key or pointer moves.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointerAngle = null; // angle (deg) the pointer currently points at
    this.pointerActive = false;
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.anyGesture = false;
    this.onGesture = null; // called on the first keydown / pointerdown (audio unlock)

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      this.noteGesture();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointerActive = false;
    });

    const angleFromEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      // The game's centre in canvas pixels (logical 1280x800, see config).
      const cx = 640;
      const cy = 392;
      return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
    };

    canvas.addEventListener('pointerdown', (e) => {
      this.pointerActive = true;
      this.pointerAngle = angleFromEvent(e);
      this.noteGesture();
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.pointerActive) this.pointerAngle = angleFromEvent(e);
    });
    canvas.addEventListener('pointerup', () => {
      this.pointerActive = false;
    });
    canvas.addEventListener('pointercancel', () => {
      this.pointerActive = false;
    });
  }

  noteGesture() {
    if (!this.anyGesture) {
      this.anyGesture = true;
      if (this.onGesture) this.onGesture();
    }
  }

  /** Snapshot for this frame: -1/0/+1 steer, -1/0/+1 orbit nudge, plus edges. */
  snapshot() {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const down = this.keys.has('ArrowDown') || this.keys.has('KeyS');
    const snap = {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      orbit: (down ? 1 : 0) - (up ? 1 : 0),
      pointerAngle: this.pointerActive ? this.pointerAngle : null,
      start: this.pressed.has('Space') || this.pressed.has('Enter'),
      restart: this.pressed.has('KeyR') || this.pressed.has('Space') || this.pressed.has('Enter'),
      mute: this.pressed.has('KeyM'),
    };
    this.pressed.clear();
    return snap;
  }
}

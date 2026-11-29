// Keyboard + mouse input for NEON CLASH.
// P1: A/D move, W jump, S crouch, F/G/H attacks, T ultimate.
// P2: arrow keys move/jump/crouch, J/K/L attacks, I ultimate.
// In VS CPU mode the arrow keys also drive P1, so one player can use either set.
import { W, H } from './config.js';

const EMPTY = { left: false, right: false, jump: false, crouch: false, a1: false, a2: false, a3: false, ult: false };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.click = null;
    this.arrowsToP2 = true;
    this.onKey = null;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.isGameKey(e.code)) e.preventDefault(); return; }
      this.held.add(e.code);
      this.pressed.add(e.code);
      if (this.isGameKey(e.code)) e.preventDefault();
      if (this.onKey) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => { this.held.delete(e.code); });
    window.addEventListener('blur', () => { this.held.clear(); });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;
      this.click = { x, y };
    });
  }

  isGameKey(code) {
    return code === 'KeyA' || code === 'KeyD' || code === 'KeyW' || code === 'KeyS'
      || code === 'KeyF' || code === 'KeyG' || code === 'KeyH' || code === 'KeyT'
      || code === 'KeyJ' || code === 'KeyK' || code === 'KeyL' || code === 'KeyI'
      || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown'
      || code === 'Space' || code === 'Enter';
  }

  wasPressed(code) { return this.pressed.has(code); }

  p1() {
    const h = this.held;
    const out = { ...EMPTY };
    out.left = h.has('KeyA') || (!this.arrowsToP2 && h.has('ArrowLeft'));
    out.right = h.has('KeyD') || (!this.arrowsToP2 && h.has('ArrowRight'));
    out.jump = h.has('KeyW') || (!this.arrowsToP2 && h.has('ArrowUp'));
    out.crouch = h.has('KeyS') || (!this.arrowsToP2 && h.has('ArrowDown'));
    out.a1 = h.has('KeyF');
    out.a2 = h.has('KeyG');
    out.a3 = h.has('KeyH');
    out.ult = h.has('KeyT');
    return out;
  }

  p2() {
    const h = this.held;
    const out = { ...EMPTY };
    out.left = h.has('ArrowLeft');
    out.right = h.has('ArrowRight');
    out.jump = h.has('ArrowUp');
    out.crouch = h.has('ArrowDown');
    out.a1 = h.has('KeyJ');
    out.a2 = h.has('KeyK');
    out.a3 = h.has('KeyL');
    out.ult = h.has('KeyI');
    return out;
  }

  // Find the topmost button under the last click (buttons are drawn in order).
  consumeClick(buttons) {
    if (!this.click) return null;
    const c = this.click;
    this.click = null;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  endFrame() { this.pressed.clear(); }
}

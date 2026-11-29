// Synthesised WebAudio sound for NEON CLASH — no audio files, no network.
// Every method is guarded: with no AudioContext (or a denied one) it just
// does nothing instead of throwing.
export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (_e) { /* audio is optional */ }
  }

  toggleMute() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled || !this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (_e) { /* ignore */ }
  }

  noise(dur, vol, freq) {
    if (!this.enabled || !this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = freq || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t);
    } catch (_e) { /* ignore */ }
  }

  hit(heavy) {
    this.noise(heavy ? 0.16 : 0.09, heavy ? 0.5 : 0.32, heavy ? 900 : 1600);
    this.tone(heavy ? 110 : 170, heavy ? 0.16 : 0.09, 'triangle', heavy ? 0.4 : 0.25, 55);
  }

  block() { this.tone(880, 0.05, 'square', 0.1, 660); this.noise(0.04, 0.12, 3200); }

  swing() { this.noise(0.12, 0.1, 2400); }

  jump() { this.tone(280, 0.14, 'sine', 0.14, 620); }

  select() { this.tone(660, 0.07, 'square', 0.12, 880); }

  confirm() { this.tone(520, 0.09, 'square', 0.14, 780); this.tone(780, 0.12, 'square', 0.12, 1040); }

  count(final) {
    if (final) { this.tone(880, 0.28, 'square', 0.2, 1320); }
    else this.tone(440, 0.12, 'square', 0.16, 440);
  }

  ko() {
    this.tone(320, 0.5, 'sawtooth', 0.3, 60);
    this.noise(0.4, 0.35, 700);
    this.tone(160, 0.6, 'triangle', 0.3, 40);
  }

  ult() {
    this.tone(180, 0.5, 'sawtooth', 0.25, 1400);
    this.noise(0.5, 0.25, 900);
  }
}

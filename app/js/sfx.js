// Zero-dependency procedural Web Audio SFX engine for TV/laptop party feedback.
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      try {
        this.ctx = new AudioContext();
      } catch {}
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur = 0.12, type = 'triangle', gain = 0.14, delay = 0, slideTo = null) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.18, gain = 0.16) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    src.buffer = buf;
    amp.gain.value = gain;
    src.connect(amp).connect(this.ctx.destination);
    src.start();
  }

  join() {
    this.tone(523.25, 0.1, 'sine', 0.12, 0);
    this.tone(659.25, 0.14, 'sine', 0.12, 0.07);
  }
  tick() { this.tone(440, 0.08, 'triangle', 0.1); }
  go() {
    this.tone(587.33, 0.09, 'sawtooth', 0.12, 0);
    this.tone(880, 0.24, 'triangle', 0.16, 0.08);
  }
  dash() { this.tone(320, 0.12, 'sawtooth', 0.09, 0, 740); }
  splat() { this.tone(240, 0.14, 'sine', 0.14, 0, 90); this.noise(0.09, 0.08); }
  bump() { this.tone(180, 0.09, 'square', 0.09, 0, 80); }
  boom() { this.tone(130, 0.35, 'sawtooth', 0.18, 0, 38); this.noise(0.28, 0.2); }
  pickup() {
    this.tone(660, 0.08, 'sine', 0.12, 0);
    this.tone(990, 0.12, 'sine', 0.12, 0.06);
  }
  correct() {
    this.tone(523.25, 0.1, 'triangle', 0.13, 0);
    this.tone(659.25, 0.1, 'triangle', 0.13, 0.08);
    this.tone(783.99, 0.18, 'triangle', 0.14, 0.16);
  }
  wrong() {
    this.tone(220, 0.18, 'sawtooth', 0.11, 0, 140);
  }
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, i === 3 ? 0.42 : 0.13, 'triangle', 0.15, i * 0.1));
  }
}

export const sfx = new SoundEngine();

// Synthesized sound for Lantern Hedge — no audio files, everything is
// WebAudio oscillators and filtered noise made on the spot: soft steps on
// gravel, a firefly chime, the brass key, the iron gate, thorn sting,
// and a small dusk-garden pad under it all.

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.08, freq = 900, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (this.ctx.sampleRate * dur) | 0);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step() { this.noise(0.07, 0.035, 620 + Math.random() * 240); }
  bump() { this.tone(96, 0.09, "triangle", 0.10, 70); }
  firefly() { this.tone(1320, 0.16, "sine", 0.10); this.tone(1980, 0.22, "sine", 0.07, null, 0.07); }
  oil() { this.tone(520, 0.18, "triangle", 0.12, 780); }
  key() {
    this.tone(880, 0.14, "triangle", 0.14);
    this.tone(1174, 0.16, "triangle", 0.14, null, 0.1);
    this.tone(1568, 0.3, "triangle", 0.12, null, 0.2);
  }
  gate() {
    this.noise(0.5, 0.10, 340);
    this.tone(174, 0.55, "sawtooth", 0.05, 116);
    this.tone(1244, 0.2, "triangle", 0.08, null, 0.42);
  }
  locked() { this.tone(220, 0.12, "square", 0.05); this.tone(196, 0.16, "square", 0.05, null, 0.11); }
  thorn() { this.noise(0.14, 0.12, 2400); this.tone(740, 0.18, "sawtooth", 0.06, 370); }
  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, "triangle", 0.13, null, i * 0.13));
  }
  victory() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, "triangle", 0.14, null, i * 0.16));
    this.noise(1.2, 0.03, 5200, 0.2);
  }

  startPad() {
    if (!this.ensure() || this.padNodes) return;
    const g = this.ctx.createGain();
    g.gain.value = 0.028;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 720;
    const oscs = [196, 246.9, 293.7].map((f) => {
      const o = this.ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      o.connect(filter);
      o.start();
      return o;
    });
    filter.connect(g).connect(this.master);
    this.padNodes = { oscs, g };
  }
}

// Every sound is synthesised in the browser: cast whoosh, bobber plop, the
// bite's bright ding, reel clicks under load, splashes and the catch chime.
// No audio files, no network. Starts on the first user gesture.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.reelTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Gentle water: filtered noise breathing slowly under everything.
  startAmbience() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.97 + white * 0.03;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, type = "sine", gain = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, filterFreq, gain = 0.2, type = "bandpass", delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  castWhoosh(power) {
    this.noise(0.32, 700 + power * 900, 0.14);
  }

  plop() {
    this.tone(320, 0.16, "sine", 0.22, 110);
    this.noise(0.14, 900, 0.1, "lowpass");
  }

  nibble() {
    this.tone(660, 0.07, "triangle", 0.08);
  }

  bite() {
    this.tone(1180, 0.22, "triangle", 0.26);
    this.tone(1560, 0.3, "triangle", 0.2, null, 0.09);
    this.noise(0.2, 1400, 0.12);
  }

  hookSet() {
    this.noise(0.12, 1800, 0.16);
    this.tone(240, 0.14, "square", 0.07, 160);
  }

  // Called while winding; click rate follows tension so strain is audible.
  reelTick(dt, tension) {
    this.reelTimer -= dt * (4 + tension * 14);
    if (this.reelTimer <= 0) {
      this.reelTimer = 1;
      this.noise(0.03, 2400, 0.05 + tension * 0.06, "highpass");
    }
  }

  splashBig() {
    this.noise(0.45, 800, 0.3, "lowpass");
    this.noise(0.3, 1600, 0.16);
  }

  lineSnap() {
    this.tone(1900, 0.1, "sawtooth", 0.16, 300);
    this.noise(0.08, 3000, 0.14, "highpass");
  }

  catchChime(rare) {
    const notes = rare ? [784, 988, 1175, 1568] : [659, 880, 1109];
    notes.forEach((n, i) => this.tone(n, 0.42, "triangle", 0.2, null, i * 0.11));
  }

  coin() {
    this.tone(1568, 0.12, "square", 0.07);
    this.tone(2093, 0.24, "square", 0.07, null, 0.07);
  }

  uiClick() {
    this.tone(880, 0.06, "triangle", 0.1);
  }

  denied() {
    this.tone(196, 0.18, "square", 0.09, 147);
  }
}

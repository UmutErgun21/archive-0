/**
 * ARCHIVE-0 audio engine. Fully procedural (Web Audio API), no asset files.
 * The AudioContext is created lazily inside a user gesture (browser autoplay policy).
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.muted = false;
    this.volume = 0.7;
    this.windLevel = 0.35;
    this.nodes = {};
    this._zero = new Uint8Array(128);
  }

  async init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.comp = c.createDynamicsCompressor();
    this.analyser = c.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this._buf = new Uint8Array(this.analyser.frequencyBinCount);
    this.master.connect(this.comp);
    this.comp.connect(this.analyser);
    this.analyser.connect(c.destination);

    this.brown = this._noise(4, 'brown');
    this.white = this._noise(2, 'white');

    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulse(2.6, 2.8);
    this.wet = c.createGain();
    this.wet.gain.value = 0.32;
    this.reverb.connect(this.wet);
    this.wet.connect(this.master);

    this.bus = c.createGain();
    this.bus.connect(this.master);
    this.bus.connect(this.reverb);
    this.enabled = true;
  }

  async resume() {
    if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
  }

  fadeIn() {
    if (!this.enabled) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.8);
  }

  setVolume(v) {
    this.volume = v;
    if (this.enabled && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  setMuted(m) {
    this.muted = m;
    if (this.enabled) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.08);
  }

  spectrum() {
    if (!this.enabled) return this._zero;
    this.analyser.getByteFrequencyData(this._buf);
    return this._buf;
  }

  /* ---------- Buffers ---------- */
  _noise(seconds, type) {
    const c = this.ctx;
    const n = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else {
        d[i] = w;
      }
    }
    return buf;
  }

  _impulse(seconds, decay) {
    const c = this.ctx;
    const n = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return buf;
  }

  /* ---------- Ambient bed: wind + room hum ---------- */
  startAmbient() {
    if (!this.enabled || this.nodes.wind) return;
    const c = this.ctx;

    const src = c.createBufferSource();
    src.buffer = this.brown;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.bus);
    src.start();

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const hum = c.createGain();
    hum.gain.value = 0.05;
    [[50, 1, 'triangle'], [100.3, 0.5, 'sine'], [150.6, 0.18, 'sine']].forEach(([f, level, type]) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = type;
      o.frequency.value = f;
      og.gain.value = level;
      o.connect(og);
      og.connect(lp);
      o.start();
    });
    lp.connect(hum);
    hum.connect(this.bus);

    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(hum.gain);
    lfo.start();

    this.nodes = { wind: { src, bp, g }, hum };
    this.setWind(this.windLevel);
    this._gust();
  }

  setWind(level) {
    this.windLevel = level;
    if (!this.nodes.wind) return;
    const { g, bp } = this.nodes.wind;
    const t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0.05 + level * 0.5, t, 1.2);
    bp.frequency.setTargetAtTime(260 + level * 900, t, 1.2);
  }

  _gust() {
    const run = () => {
      if (!this.nodes.wind) return;
      const { g, bp } = this.nodes.wind;
      const t = this.ctx.currentTime;
      const l = this.windLevel;
      const peak = 0.05 + l * 0.5 * (1 + Math.random() * 0.8);
      g.gain.setTargetAtTime(peak, t, 0.8 + Math.random() * 1.5);
      bp.frequency.setTargetAtTime(260 + l * 900 + Math.random() * 500, t, 1.5);
      this._gustTimer = setTimeout(run, 2500 + Math.random() * 4500);
    };
    run();
  }

  /* ---------- One-shot sounds ---------- */
  click(kind = 'key') {
    if (!this.enabled) return;
    const c = this.ctx;
    const t = c.currentTime;
    const latch = kind === 'latch';

    const s = c.createBufferSource();
    s.buffer = this.white;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = latch ? 1400 : 2600;
    f.Q.value = latch ? 2 : 5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (latch ? 0.09 : 0.035));
    s.connect(f);
    f.connect(g);
    g.connect(this.bus);
    s.start(t, Math.random() * 1.5, 0.12);

    const o = c.createOscillator();
    const og = c.createGain();
    o.frequency.setValueAtTime(latch ? 170 : 120, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.06);
    og.gain.setValueAtTime(0.35, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(og);
    og.connect(this.bus);
    o.start(t);
    o.stop(t + 0.1);
  }

  _grain(at, level, len, freq) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.white;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + len * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(hp);
    hp.connect(g);
    g.connect(this.bus);
    s.start(at, Math.random() * 1.5, len + 0.01);
  }

  crackle(duration = 0.6, level = 0.25) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const n = Math.floor(duration * 40);
    for (let i = 0; i < n; i++) {
      this._grain(t + Math.random() * duration, level * (0.2 + Math.random() * 0.8), 0.01 + Math.random() * 0.025, 1200 + Math.random() * 2500);
    }
  }

  tension(strength = 1) {
    if (!this.enabled) return;
    const c = this.ctx;
    const t = c.currentTime;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 2.4);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26 * strength, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    lp.connect(g);
    g.connect(this.bus);
    [62, 62 * 1.06].forEach((f) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 2.4);
      o.connect(lp);
      o.start(t);
      o.stop(t + 2.9);
    });

    const th = c.createOscillator();
    const tg = c.createGain();
    th.frequency.setValueAtTime(70, t);
    th.frequency.exponentialRampToValueAtTime(32, t + 0.4);
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.exponentialRampToValueAtTime(0.7 * strength, t + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    th.connect(tg);
    tg.connect(this.bus);
    th.start(t);
    th.stop(t + 0.8);
  }

  /* ---------- Continuous radio static with optional carrier tone ---------- */
  createStatic() {
    if (!this.enabled) return { setLevel() {}, setTone() {}, stop() {} };
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.white;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.bus);
    src.start();

    const carrier = c.createOscillator();
    const cg = c.createGain();
    carrier.frequency.value = 780;
    cg.gain.value = 0;
    const vib = c.createOscillator();
    const vg = c.createGain();
    vib.frequency.value = 5.5;
    vg.gain.value = 6;
    vib.connect(vg);
    vg.connect(carrier.frequency);
    carrier.connect(cg);
    cg.connect(this.bus);
    carrier.start();
    vib.start();

    const iv = setInterval(() => bp.frequency.setTargetAtTime(1200 + Math.random() * 3500, c.currentTime, 0.03), 90);
    return {
      setLevel: (v) => g.gain.setTargetAtTime(v * 0.35, c.currentTime, 0.05),
      setTone: (v) => cg.gain.setTargetAtTime(v * 0.09, c.currentTime, 0.08),
      stop: () => {
        g.gain.setTargetAtTime(0, c.currentTime, 0.1);
        cg.gain.setTargetAtTime(0, c.currentTime, 0.1);
        setTimeout(() => {
          clearInterval(iv);
          src.stop();
          carrier.stop();
          vib.stop();
        }, 500);
      },
    };
  }

  /* ---------- Per-mode signature previews ---------- */
  profile(name) {
    if (!this.enabled) return;
    if (name === 'arctic') {
      this.setWind(0.9);
      clearTimeout(this._profileTimer);
      this._profileTimer = setTimeout(() => this.setWind(0.35), 3500);
    } else if (name === 'radio') {
      this.crackle(1.2, 0.3);
      setTimeout(() => this.click('latch'), 1300);
    } else if (name === 'archive') {
      [0, 180, 360, 700].forEach((ms) => setTimeout(() => this.click('key'), ms));
      setTimeout(() => this.tension(0.5), 900);
    }
  }
}

// audio.js — увесь звук процедурний (Web Audio API): колеса, дощ, вітер, ембієнт, ефекти.
export class AudioEngine {
  constructor() {
    this.ctx = null; this.wheelRate = 1; this.musicOn = true;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this._impulse(2.8, 2.6);
    const rv = ctx.createGain(); rv.gain.value = 0.5; this.reverb.connect(rv); rv.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = 0.28; this.music.connect(this.master);
    const mr = ctx.createGain(); mr.gain.value = 0.9; this.music.connect(mr); mr.connect(this.reverb);
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = 0.43;
    const fb = ctx.createGain(); fb.gain.value = 0.35; this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(this.music);
    this.noiseBuf = this._noise(2, 'white'); this.brownBuf = this._noise(3, 'brown');
    this._ambience(); this._wheels(); this._musicLoop();
  }

  _impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  _noise(sec, kind) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }
  _loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration); return s; }
  _filter(type, freq, q = 1) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }
  _gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  _ambience() {
    const ctx = this.ctx;
    // гул вагона
    this.rumble = this._gain(0.32);
    this._loop(this.brownBuf).connect(this._chain(this._filter('lowpass', 200), this.rumble));
    this.rumble.connect(this.master);
    // дощ
    this.rain = this._gain(0.05);
    this._loop(this.noiseBuf).connect(this._chain(this._filter('highpass', 900), this._filter('lowpass', 5200), this.rain));
    this.rain.connect(this.master);
    // вітер
    const bp = this._filter('bandpass', 420, 1.3);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = this._gain(260); lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    this.wind = this._gain(0.07);
    this._loop(this.noiseBuf).connect(this._chain(bp, this.wind));
    this.wind.connect(this.master);
  }
  _chain(...nodes) { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[0]; }

  _wheels() {
    const pattern = [0, 0.14, 0.62, 0.76], cycle = 1.25;
    this.nextClack = this.ctx.currentTime + 0.3; this.clackIdx = 0;
    setInterval(() => {
      const ctx = this.ctx;
      if (this.wheelRate < 0.06) { this.nextClack = ctx.currentTime + 0.1; return; }
      while (this.nextClack < ctx.currentTime + 0.25) {
        const i = this.clackIdx % 4;
        this._clack(this.nextClack, i % 2 ? 0.65 : 1);
        const step = (i === 3 ? cycle - pattern[3] : pattern[i + 1] - pattern[i]);
        this.nextClack += step / this.wheelRate; this.clackIdx++;
      }
    }, 60);
  }
  _clack(t, v) {
    const ctx = this.ctx, vol = 0.22 * v * Math.min(1, this.wheelRate + 0.2);
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const bp = this._filter('bandpass', 1100 + Math.random() * 500, 1.4);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    s.connect(bp); bp.connect(g); g.connect(this.master); s.start(t, Math.random(), 0.1);
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(vol * 1.6, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g2); g2.connect(this.master); o.start(t); o.stop(t + 0.18);
  }

  _musicLoop() {
    // Am — Fmaj7 — Cmaj7 — Em: тиха меланхолія
    this.chords = [[220, 261.63, 329.63], [174.61, 220, 261.63, 329.63], [130.81, 196, 246.94, 329.63], [164.81, 196, 246.94]];
    this.scale = [440, 523.25, 587.33, 659.25, 783.99, 880];
    this.nextChord = this.ctx.currentTime + 1.5; this.chordIdx = 0;
    setInterval(() => {
      const ctx = this.ctx;
      while (this.nextChord < ctx.currentTime + 1) {
        const t = this.nextChord, dur = 8;
        if (this.musicOn) {
          for (const f of this.chords[this.chordIdx % this.chords.length]) this._pad(f, t, dur);
          const n = 2 + Math.floor(Math.random() * 3);
          for (let k = 0; k < n; k++) if (Math.random() < 0.75) {
            const f = this.scale[Math.floor(Math.random() * this.scale.length)] * (Math.random() < 0.3 ? 0.5 : 1);
            this._bell(f, t + 1 + k * 1.7 + Math.random() * 0.5, 0.05);
          }
        }
        this.nextChord += dur; this.chordIdx++;
      }
    }, 300);
  }
  _pad(f, t, dur, vol = 0.04) {
    const ctx = this.ctx;
    const lp = this._filter('lowpass', 950); const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 2.5); g.gain.setValueAtTime(vol, t + dur - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.8);
    lp.connect(g); g.connect(this.music);
    for (const [type, det] of [['triangle', 0], ['sine', 7]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 2);
    }
  }
  _bell(f, t, vol = 0.06) {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    g.connect(this.music); g.connect(this.delay);
    for (const [m, v] of [[1, 1], [2.01, 0.3], [3.98, 0.1]]) {
      const o = ctx.createOscillator(); o.frequency.value = f * m; const og = this._gain(v); o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.7);
    }
  }

  // ---------- утиліти ефектів
  _out(pan = 0, rev = 0.15) {
    const ctx = this.ctx, g = ctx.createGain();
    let last = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); last = p; }
    last.connect(this.master);
    if (rev) { const r = this._gain(rev); last.connect(r); r.connect(this.reverb); }
    return g;
  }
  tone(f, dur, { type = 'sine', vol = 0.1, to = null, when = 0, pan = 0, rev = 0.15, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this._out(pan, rev)); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, { freq = 1000, q = 1, type = 'bandpass', vol = 0.1, when = 0, pan = 0, rev = 0.1, attack = 0.005, to = null } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this._filter(type, freq, q); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this._out(pan, rev)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- ефекти
  click() { this.tone(2400, 0.03, { type: 'square', vol: 0.05, rev: 0 }); this.noise(0.03, { freq: 3000, vol: 0.08, rev: 0 }); }
  toggle() { this.click(); this.tone(140, 0.06, { type: 'square', vol: 0.06, when: 0.01, rev: 0.05 }); }
  door() {
    this.tone(60, 0.5, { type: 'sawtooth', vol: 0.06, rev: 0.2 });
    this.noise(0.15, { freq: 300, type: 'lowpass', vol: 0.5, rev: 0.3 });
    this.noise(1.4, { freq: 700, to: 200, type: 'lowpass', vol: 0.25, when: 0.15, attack: 0.2, rev: 0.4 });
    this.tone(55, 1.2, { type: 'sawtooth', to: 36, vol: 0.09, when: 0.15, rev: 0.3 });
    this.noise(0.12, { freq: 180, type: 'lowpass', vol: 0.6, when: 1.5, rev: 0.5 });
  }
  chime() { [880, 1318.5].forEach((f, i) => this.tone(f, 1.4, { vol: 0.08, when: i * 0.09, rev: 0.5 })); }
  pickup() { this.tone(660, 0.12, { type: 'triangle', vol: 0.08 }); this.tone(990, 0.2, { type: 'triangle', vol: 0.06, when: 0.06 }); }
  wrong() { this.tone(150, 0.25, { type: 'square', vol: 0.05 }); this.tone(112, 0.3, { type: 'square', vol: 0.05, when: 0.12 }); }
  staticNoise(dur = 1) { this.noise(dur, { freq: 2200, q: 0.4, vol: 0.14, rev: 0.05 }); this.tone(60, dur, { type: 'sawtooth', vol: 0.03 }); }
  radioOk() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.3, { type: 'square', vol: 0.04, when: i * 0.12, rev: 0.2 })); }
  spark(vol = 0.1) { for (let i = 0; i < 4; i++) this.noise(0.03 + Math.random() * 0.04, { freq: 3000 + Math.random() * 4000, q: 3, vol, when: i * 0.04 * Math.random() * 2, rev: 0.05 }); }
  zap() { this.noise(0.6, { freq: 5000, to: 400, vol: 0.25, q: 2, rev: 0.3 }); this.tone(900, 0.5, { type: 'sawtooth', to: 60, vol: 0.08 }); }
  hum() { this.tone(110, 1.2, { type: 'sine', vol: 0.06, attack: 0.3 }); this.tone(220, 1.2, { vol: 0.03, attack: 0.3 }); }
  caught() {
    this.tone(420, 1.4, { type: 'sawtooth', to: 70, vol: 0.08, rev: 0.6 });
    this.noise(1.2, { freq: 1500, to: 200, vol: 0.12, rev: 0.6, attack: 0.05 });
    this.tone(55, 1.8, { vol: 0.15, rev: 0.4 });
  }
  revive() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.9, { type: 'triangle', vol: 0.07, when: i * 0.11, rev: 0.5 })); }
  ping(pan = 0) { this.tone(1046.5, 1.2, { vol: 0.07, pan, rev: 0.5 }); this.tone(1568, 0.8, { vol: 0.04, pan, when: 0.05, rev: 0.5 }); }
  blip() { this.tone(660, 0.08, { type: 'triangle', to: 880, vol: 0.06 }); }
  step(vol = 0.1, pan = 0, heavy = false) {
    this.noise(heavy ? 0.16 : 0.07, { freq: heavy ? 160 : 400, type: 'lowpass', vol: vol * (heavy ? 1.2 : 0.6), pan, rev: heavy ? 0.35 : 0.02 });
    if (heavy) this.tone(58, 0.18, { vol: vol * 0.8, pan, rev: 0.2 });
  }
  alert() { this.tone(300, 0.6, { type: 'sawtooth', to: 240, vol: 0.04, rev: 0.5 }); this.tone(1200, 0.4, { vol: 0.03, when: 0.1, rev: 0.6 }); }
  clatter() { for (let i = 0; i < 7; i++) this.tone(1800 + Math.random() * 2500, 0.12 + Math.random() * 0.2, { type: 'triangle', vol: 0.05, when: i * 0.05 + Math.random() * 0.05, rev: 0.4 }); }
  creak() { this.tone(180 + Math.random() * 60, 0.5, { type: 'sawtooth', to: 120, vol: 0.025, rev: 0.4 }); }
  clunk() { this.noise(0.2, { freq: 250, type: 'lowpass', vol: 0.4, rev: 0.4 }); this.tone(90, 0.25, { vol: 0.1 }); }
  power() { this.tone(70, 1.6, { type: 'sawtooth', to: 420, vol: 0.06, rev: 0.4 }); setTimeout(() => this.chime(), 1300); }
  screech() {
    this.noise(4.5, { freq: 3200, q: 9, vol: 0.12, attack: 0.1, rev: 0.4 });
    this.tone(1300, 4.2, { type: 'sawtooth', to: 500, vol: 0.025, attack: 0.2 });
    this.noise(5, { freq: 300, type: 'lowpass', vol: 0.2, attack: 0.3, rev: 0.3 });
  }
  cassette() {
    if (!this.ctx) return;
    this.noise(11, { freq: 4000, type: 'highpass', vol: 0.03, attack: 0.3, rev: 0 });
    this.click();
    const notes = [659.25, 587.33, 523.25, 440, 523.25, 587.33, 440, 392];
    notes.forEach((f, i) => this.tone(f * (1 + (Math.random() - 0.5) * 0.012), 1.1, { type: 'triangle', vol: 0.035, when: 0.5 + i * 0.6, rev: 0.4, attack: 0.03 }));
  }
  endingMusic(secret) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.5;
    const ch = secret ? [[261.63, 329.63, 392], [196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63, 349.23]]
      : [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]];
    ch.forEach((c, i) => c.forEach((f) => this._pad(f, t + i * 5, 5.5, 0.05)));
    const mel = secret ? [784, 659.25, 523.25, 587.33, 659.25, 784, 880, 784] : [659.25, 587.33, 523.25, 493.88, 440];
    mel.forEach((f, i) => this._bell(f, t + 1 + i * 1.3, 0.07));
  }

  // ---------- керування
  setRain(level) { if (this.ctx) this.rain.gain.setTargetAtTime(0.04 + 0.22 * level, this.ctx.currentTime, 0.6); }
  setWheelRate(r) {
    this.wheelRate = r;
    if (this.ctx) { this.rumble.gain.setTargetAtTime(0.32 * r, this.ctx.currentTime, 0.3); this.wind.gain.setTargetAtTime(0.07 * Math.max(0.3, r), this.ctx.currentTime, 0.5); }
  }
  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.ctx) this.music.gain.setTargetAtTime(this.musicOn ? 0.28 : 0, this.ctx.currentTime, 0.3);
    return this.musicOn;
  }
}

// All sound is made here from oscillators and noise: a tune per course, motors, sparks, hits and cheers.
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

// Each tune: tempo, chord roots (one per bar), a scale, and a melody in scale steps (null rests), eighth notes.
const TUNES = {
  menu: { bpm: 104, roots: [48, 53, 45, 55], minor: [0, 0, 1, 0], lead: [4, null, 2, 4, 5, null, 4, null, 7, null, 5, 4, 2, null, null, null, 2, null, 4, 5, 4, null, 2, null, 1, null, 2, 4, 1, null, null, null], wave: 'triangle' },
  day: { bpm: 150, roots: [48, 53, 55, 48, 45, 53, 50, 55], minor: [0, 0, 0, 0, 1, 0, 1, 0], lead: [0, 2, 4, null, 7, null, 4, 2, 5, null, 5, 7, 5, 4, 2, null, 1, 2, 4, null, 6, null, 4, 1, 4, null, 2, null, 0, null, null, 4, 5, null, 7, 9, 7, null, 5, 4, 5, 7, 5, 2, 3, null, null, null, 1, 3, 5, null, 8, null, 5, 3, 4, null, 6, null, 8, 6, 4, null], wave: 'square' },
  night: { bpm: 138, roots: [45, 41, 48, 43, 45, 41, 50, 52], minor: [1, 0, 0, 0, 1, 0, 1, 0], lead: [5, null, null, 7, 9, null, 7, 5, 3, null, null, 5, 7, null, null, null, 4, null, 7, null, 9, null, 11, 9, 8, null, 6, null, 4, null, null, null, 5, 7, 9, null, 12, null, 11, 9, 10, null, 7, null, 5, null, 3, null, 8, null, 7, 8, 10, null, 8, null, 9, null, 8, null, 6, null, null, null], wave: 'sawtooth' },
  sunset: { bpm: 158, roots: [50, 50, 48, 55, 50, 53, 55, 57], minor: [1, 1, 0, 0, 1, 0, 0, 0], lead: [1, 1, null, 3, 5, null, 3, 1, 5, null, 6, 5, 3, null, 1, null, 0, 0, null, 2, 4, null, 2, 0, 4, null, 5, 4, 1, null, null, null, 8, null, 7, 8, 5, null, 3, null, 7, 5, 3, 5, 7, null, null, null, 8, 6, 4, 6, 8, null, 4, null, 9, null, 9, 8, 5, null, null, null], wave: 'square' },
};
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const step = (n) => 60 + 12 * Math.floor(n / 7) + SCALE[((n % 7) + 7) % 7];

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.tune = null;
  }

  /** Browsers only allow sound after a key or click, so everything waits for the first one. */
  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Context = window.AudioContext;
    if (!Context) return;
    this.ctx = new Context();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    const squash = this.ctx.createDynamicsCompressor();
    this.master.connect(squash).connect(this.ctx.destination);
    this.music = this.gain(0.3, this.master);
    this.effects = this.gain(0.75, this.master);
    this.hiss = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.startMotor();
    if (this.tune) this.play(this.tune);
  }

  gain(value, to) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }

  tone(freq, length, { wave = 'square', volume = 0.2, to = null, slide = 0, delay = 0, at = null } = {}) {
    if (!this.ctx) return;
    const t = at ?? this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + length);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(g).connect(to ?? this.effects);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  noise(length, { volume = 0.2, low = 400, high = null, to = null, at = null } = {}) {
    if (!this.ctx) return;
    const t = at ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hiss;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(low, t);
    if (high) filter.frequency.exponentialRampToValueAtTime(high, t + length);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(g).connect(to ?? this.effects);
    src.start(t);
    src.stop(t + length);
  }

  /** The bobbin motor: two detuned oscillators through a filter that opens with speed. */
  startMotor() {
    const { ctx } = this;
    this.motor = { gain: this.gain(0, this.effects), filter: ctx.createBiquadFilter(), voices: [] };
    this.motor.filter.type = 'lowpass';
    this.motor.filter.connect(this.motor.gain);
    for (const [type, ratio] of [['sawtooth', 1], ['square', 0.502]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.connect(this.motor.filter);
      osc.start();
      this.motor.voices.push({ osc, ratio });
    }
    this.skid = { gain: this.gain(0, this.effects), filter: ctx.createBiquadFilter() };
    const src = ctx.createBufferSource();
    src.buffer = this.hiss;
    src.loop = true;
    this.skid.filter.type = 'bandpass';
    this.skid.filter.Q.value = 3;
    src.connect(this.skid.filter).connect(this.skid.gain);
    src.start();
  }

  drive(kart) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = kart ? Math.abs(kart.speed) / 33 : 0;
    const pitch = 52 + v * 105 + (kart?.boost > 0 ? 34 : 0) + (kart?.air ? 22 : 0);
    for (const { osc, ratio } of this.motor.voices) osc.frequency.setTargetAtTime(pitch * ratio, t, 0.05);
    this.motor.filter.frequency.setTargetAtTime(280 + v * 900, t, 0.06);
    this.motor.gain.gain.setTargetAtTime(kart ? 0.05 + v * 0.05 : 0, t, 0.08);
    const sliding = kart?.drift && !kart.air;
    this.skid.gain.gain.setTargetAtTime(sliding ? 0.11 : 0, t, 0.04);
    this.skid.filter.frequency.setTargetAtTime(sliding ? 900 + kart.tier * 420 : 700, t, 0.05);
  }

  play(name) {
    this.tune = name;
    if (!this.ctx) return;
    clearInterval(this.timer);
    if (!name) return;
    const tune = TUNES[name];
    let beat = 0;
    let at = this.ctx.currentTime + 0.08;
    const write = () => {
      const length = 30 / tune.bpm / (this.hurry ? 1.12 : 1);
      if (at < this.ctx.currentTime - 1) at = this.ctx.currentTime + 0.05;
      while (at < this.ctx.currentTime + 0.25) {
        this.writeBeat(tune, beat, at, length);
        beat += 1;
        at += length;
      }
    };
    write();
    this.timer = setInterval(write, 60);
  }

  writeBeat(tune, beat, at, length) {
    const bar = Math.floor(beat / 8) % tune.roots.length;
    const k = beat % 8;
    const root = tune.roots[bar];
    const to = this.music;
    const third = tune.minor[bar] ? 3 : 4;
    this.tone(NOTE(root - 12 + (k % 4 === 3 ? 7 : k % 2 ? 12 : 0)), length * 0.9, { wave: 'triangle', volume: 0.5, to, at });
    if (k % 2) for (const add of [0, third, 7]) this.tone(NOTE(root + 12 + add), length * 0.5, { wave: 'triangle', volume: 0.1, to, at });
    const n = tune.lead[beat % tune.lead.length];
    if (n !== null) {
      this.tone(NOTE(step(n) + 12), length * 1.5, { wave: tune.wave, volume: tune.wave === 'sawtooth' ? 0.09 : 0.11, to, at });
      this.tone(NOTE(step(n) + 24), length * 0.5, { wave: 'sine', volume: 0.08, to, at });
    }
    if (k % 4 === 0) this.tone(150, 0.13, { wave: 'sine', volume: 0.6, slide: 0.3, to, at });
    if (k % 4 === 2) this.noise(0.12, { volume: 0.4, low: 1800, to, at });
    this.noise(0.035, { volume: k % 2 ? 0.2 : 0.1, low: 8000, to, at });
  }

  /** Effects for race events; only what the player does or suffers makes a noise. */
  onEvent(kind, kart, extra) {
    if (!this.ctx) return;
    const chime = (notes, gap = 0.07, wave = 'square', volume = 0.13) => notes.forEach((n, i) => this.tone(NOTE(n), gap * 2.4, { wave, volume, delay: i * gap }));
    if (kind === 'go') chime([84, 84], 0.02, 'square', 0.2);
    if (!kart?.isPlayer) return;
    const sounds = {
      hop: () => this.tone(240, 0.1, { wave: 'sine', slide: 1.8, volume: 0.22 }),
      spark: () => chime([[79, 84], [83, 88], [86, 91, 95]][extra - 1], 0.05, 'triangle', 0.22),
      driftBoost: () => this.noise(0.5, { volume: 0.4, low: 500, high: 3400 }),
      zip: () => { this.noise(0.45, { volume: 0.45, low: 700, high: 5200 }); this.tone(220, 0.4, { wave: 'sawtooth', slide: 3.4, volume: 0.12 }); },
      trick: () => chime([81, 88], 0.05, 'sine', 0.2),
      trickBoost: () => this.noise(0.4, { volume: 0.3, low: 600, high: 3000 }),
      cleanStart: () => this.noise(0.6, { volume: 0.4, low: 500, high: 4000 }),
      box: () => chime([76, 79, 83, 88], 0.04, 'triangle', 0.2),
      gotItem: () => chime([84, 91], 0.07, 'square', 0.13),
      loose: () => chime([88, 93], 0.05, 'triangle', 0.2),
      useItem: () => this.tone(500, 0.16, { wave: 'triangle', slide: 2, volume: 0.25 }),
      blocked: () => { this.tone(1900, 0.5, { wave: 'sine', volume: 0.25 }); this.tone(2870, 0.4, { wave: 'sine', volume: 0.12 }); },
      hit: () => { this.tone(420, 0.75, { wave: 'sawtooth', slide: 0.16, volume: 0.25 }); this.noise(0.25, { volume: 0.5, low: 500 }); },
      mothed: () => this.tone(180, 0.7, { wave: 'square', slide: 0.7, volume: 0.15 }),
      fence: () => this.noise(0.16, { volume: 0.4, low: 300 }),
      bump: () => this.tone(130, 0.12, { wave: 'sine', slide: 0.5, volume: 0.35 }),
      land: () => this.tone(100, 0.12, { wave: 'sine', slide: 0.5, volume: 0.3 }),
      lap: () => chime([79, 84, 88], 0.09, 'square', 0.14),
      finish: () => chime(extra <= 3 ? [72, 76, 79, 84, 79, 84, 88] : [72, 71, 69, 67], 0.12, 'square', 0.17),
    };
    sounds[kind]?.();
  }

  bead() {
    this.tone(NOTE(72), 0.22, { volume: 0.2 });
  }

  click() {
    this.tone(700, 0.06, { wave: 'triangle', volume: 0.2, slide: 1.4 });
  }
}

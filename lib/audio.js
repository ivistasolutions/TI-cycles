// ─────────────────────────────────────────────────────────────────────────────
// TI Ride audio engine – everything is synthesised live with the Web Audio API,
// so all music and sound effects are original and need no downloads or licences.
//
//   • background music: procedural arcade track (menu + race variants)
//   • ride loop: wind (rises with speed), tyre/road rumble, pedal strokes & chain ticks
//     synced to the crank, freewheel ticking when coasting/airborne
//   • one-shots: boost, token, collision, jump/land, ramp, mud, countdown, start, finish, UI
//
// Audio starts only after the first user interaction (browser autoplay rules).
// ─────────────────────────────────────────────────────────────────────────────

let ctx = null;
let master, musicBus, sfxBus, delaySend, comp;
let noiseBuf = null;
let brownBuf = null;
let muted = false;
let vol = { music: 0.55, sfx: 0.8 };
let wantedMusic = null; // 'menu' | 'race' | null
let duck = 1;

export function setMuted(m) {
  muted = m;
  applyVolumes();
}

export function setVolumes({ music, sfx }) {
  if (typeof music === 'number') vol.music = music;
  if (typeof sfx === 'number') vol.sfx = sfx;
  applyVolumes();
}

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.05);
  musicBus.gain.setTargetAtTime(vol.music * 0.5 * duck, t, 0.1);
  sfxBus.gain.setTargetAtTime(vol.sfx, t, 0.05);
}

function makeNoise(seconds, brown = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

function init() {
  if (ctx || typeof window === 'undefined') return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master = ctx.createGain();
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus.connect(master);
  sfxBus.connect(master);
  master.connect(comp).connect(ctx.destination);
  // stereo-ish feedback delay for the arp/lead
  const delay = ctx.createDelay(1);
  delay.delayTime.value = (60 / 124) * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  const dlp = ctx.createBiquadFilter();
  dlp.type = 'lowpass';
  dlp.frequency.value = 2600;
  delaySend = ctx.createGain();
  delaySend.gain.value = 0.35;
  delaySend.connect(delay);
  delay.connect(dlp).connect(fb).connect(delay);
  dlp.connect(musicBus);
  noiseBuf = makeNoise(2);
  brownBuf = makeNoise(4, true);
  applyVolumes();
  return ctx;
}

/** Call from any user gesture. Safe to call repeatedly. */
export function unlockAudio() {
  const c = init();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  if (wantedMusic && !music.playing) music.play(wantedMusic, music.wantedOpts);
}

// ── voice helpers ───────────────────────────────────────────────────────────
let voices = 0;
const lastPlayed = {};
function allow(key, minGap) {
  if (!ctx || muted || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  if (lastPlayed[key] && now - lastPlayed[key] < minGap) return false;
  if (voices > 18) return false;
  lastPlayed[key] = now;
  return true;
}
function track(node, dur) {
  voices++;
  setTimeout(() => voices--, (dur + 0.1) * 1000);
  return node;
}

function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}

function tone({ freq, to, type = 'sine', t0 = 0, dur = 0.15, gain = 0.1, out = sfxBus, attack = 0.005, filter = null }) {
  const t = ctx.currentTime + t0;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, attack, gain, dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass';
    f.frequency.value = filter.freq;
    f.Q.value = filter.q || 0.7;
    node.connect(f);
    node = f;
  }
  node.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
  track(o, dur);
}

function noise({ t0 = 0, dur = 0.1, gain = 0.1, type = 'bandpass', freq = 1000, to = null, q = 1, out = sfxBus, attack = 0.002, buf = null }) {
  const t = ctx.currentTime + t0;
  const s = ctx.createBufferSource();
  s.buffer = buf || noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, attack, gain, dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + attack + dur + 0.05);
  track(s, dur);
}

// ── one-shot effects ────────────────────────────────────────────────────────
export const sfx = {
  unlock: unlockAudio,
  click: () => allow('click', 0.04) && tone({ freq: 700, to: 1000, type: 'triangle', dur: 0.05, gain: 0.05 }),
  token: () => {
    if (!allow('token', 0.05)) return;
    tone({ freq: 988, type: 'square', dur: 0.07, gain: 0.045, filter: { freq: 5000 } });
    tone({ freq: 1319, type: 'square', t0: 0.065, dur: 0.22, gain: 0.045, filter: { freq: 5000 } });
    tone({ freq: 2637, type: 'sine', t0: 0.065, dur: 0.25, gain: 0.02 });
  },
  hit: () => {
    if (!allow('hit', 0.25)) return;
    noise({ dur: 0.35, gain: 0.5, type: 'lowpass', freq: 1800, to: 300 });
    tone({ freq: 110, to: 38, dur: 0.35, gain: 0.5 });
    tone({ freq: 523, type: 'triangle', dur: 0.4, gain: 0.07 });
    tone({ freq: 787, type: 'triangle', dur: 0.32, gain: 0.05 });
    noise({ t0: 0.04, dur: 0.25, gain: 0.12, type: 'highpass', freq: 4000 });
  },
  jump: () => allow('jump', 0.15) && noise({ dur: 0.18, gain: 0.08, type: 'bandpass', freq: 500, to: 1600, q: 2 }),
  land: () => {
    if (!allow('land', 0.15)) return;
    tone({ freq: 90, to: 45, dur: 0.14, gain: 0.25 });
    noise({ dur: 0.12, gain: 0.12, type: 'lowpass', freq: 700 });
  },
  ramp: () => {
    if (!allow('ramp', 0.4)) return;
    noise({ dur: 0.5, gain: 0.12, type: 'bandpass', freq: 400, to: 2500, q: 1.5 });
    tone({ freq: 220, to: 660, type: 'sawtooth', dur: 0.45, gain: 0.025, filter: { freq: 1800 } });
  },
  mud: (water) => {
    if (!allow('mud', 0.3)) return;
    if (water) {
      noise({ dur: 0.45, gain: 0.25, type: 'bandpass', freq: 1800, to: 500, q: 1.2 });
      for (let i = 0; i < 5; i++) tone({ freq: 700 + Math.random() * 900, to: 300, type: 'sine', t0: 0.03 + i * 0.05, dur: 0.07, gain: 0.03 });
    } else noise({ dur: 0.35, gain: 0.22, type: 'lowpass', freq: 600, to: 150, q: 3 });
  },
  checkpoint: () => {
    if (!allow('checkpoint', 0.5)) return;
    [784, 988, 1175, 1568].forEach((f, i) => tone({ freq: f, type: 'triangle', t0: i * 0.07, dur: 0.35, gain: 0.07 }));
    tone({ freq: 2349, type: 'sine', t0: 0.28, dur: 0.6, gain: 0.03 });
    noise({ dur: 0.7, gain: 0.08, type: 'bandpass', freq: 1200, to: 6000, q: 1.5, attack: 0.03 });
  },
  fanfare: () => {
    if (!allow('fanfare', 2)) return;
    const seq = [523, 659, 784, 1046, 784, 1046, 1319];
    seq.forEach((f, i) => tone({ freq: f, type: 'square', t0: i * 0.11, dur: i === seq.length - 1 ? 0.9 : 0.16, gain: 0.05, filter: { freq: 3800 } }));
    [262, 330, 392].forEach((f) => tone({ freq: f, type: 'sawtooth', t0: 0.77, dur: 1.2, gain: 0.03, filter: { freq: 1600 }, attack: 0.05 }));
    noise({ t0: 0.77, dur: 1.2, gain: 0.07, type: 'highpass', freq: 5000 });
  },
  warn: () => allow('warn', 0.5) && tone({ freq: 880, type: 'square', dur: 0.09, gain: 0.05, filter: { freq: 3000 } }),
  cheer: () => {
    if (!allow('cheer', 0.8)) return;
    // crowd "woo": a swelling band of voices
    for (let i = 0; i < 4; i++) noise({ t0: i * 0.04, dur: 0.9, gain: 0.05, type: 'bandpass', freq: 600 + i * 350, to: 900 + i * 400, q: 4, attack: 0.15 });
    tone({ freq: 520, to: 780, type: 'sawtooth', dur: 0.7, gain: 0.012, filter: { freq: 1500 }, attack: 0.1 });
  },
  boost: () => {
    if (!allow('boost', 1.0)) return;
    noise({ dur: 0.6, gain: 0.14, type: 'bandpass', freq: 300, to: 3200, q: 1.2, attack: 0.08 });
    tone({ freq: 196, to: 523, type: 'sawtooth', dur: 0.5, gain: 0.03, filter: { freq: 2200 }, attack: 0.05 });
    tone({ freq: 392, to: 1046, type: 'triangle', t0: 0.12, dur: 0.4, gain: 0.03 });
  },
  beep: (hi) => allow('beep' + hi, 0.2) && tone({ freq: hi ? 1046 : 523, type: 'square', dur: hi ? 0.35 : 0.14, gain: 0.05, filter: { freq: 3500 } }),
  start: () => {
    if (!allow('start', 1)) return;
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'square', t0: i * 0.06, dur: 0.3, gain: 0.04, filter: { freq: 4000 } }));
    noise({ t0: 0.05, dur: 0.5, gain: 0.08, type: 'highpass', freq: 3000, attack: 0.05 });
  },
  over: () => {
    if (!allow('over', 1)) return;
    [784, 659, 523, 392].forEach((f, i) => tone({ freq: f, type: 'triangle', t0: i * 0.14, dur: 0.35, gain: 0.08 }));
    tone({ freq: 196, type: 'sine', t0: 0.56, dur: 0.9, gain: 0.12 });
  },
  finish: () => sfx.over(),
  // pedalling: a soft push on each down-stroke and a tiny chain tick in between
  pedal: (kind, speed) => {
    if (!ctx || ride.state !== 'on') return;
    const k = Math.min(1, speed / 30);
    if (kind === 'stroke') {
      if (!allow('stroke', 0.06)) return;
      noise({ dur: 0.08, gain: 0.03 + 0.04 * k, type: 'lowpass', freq: 260 + 200 * k, q: 0.8 });
      if (Math.random() < 0.35) tone({ freq: 80 + Math.random() * 25, type: 'triangle', dur: 0.05, gain: 0.012 });
    } else {
      if (!allow('chain', 0.035)) return;
      noise({ dur: 0.018, gain: 0.018 + 0.02 * k, type: 'highpass', freq: 3200, q: 1 });
    }
  },
};

// ── continuous ride ambience ────────────────────────────────────────────────
export const ride = {
  state: 'off',
  nodes: null,
  freewheelT: 0,
  start() {
    if (!ctx) return;
    this.stop();
    const mk = (buf, type, freq, q = 0.7) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(sfxBus);
      s.start(0, Math.random() * 1.5);
      return { s, f, g };
    };
    this.nodes = {
      wind: mk(noiseBuf, 'bandpass', 600, 0.6),
      windHi: mk(noiseBuf, 'highpass', 2500, 0.5),
      road: mk(brownBuf, 'lowpass', 220, 0.8),
    };
    this.state = 'on';
  },
  /** speed m/s; opts: { grounded, surface: 'asphalt'|'dirt', coasting, boost } */
  update(speed, opts = {}) {
    if (!ctx || this.state !== 'on' || !this.nodes) return;
    const t = ctx.currentTime;
    const w = Math.min(1, Math.max(0, (speed - 4) / 42));
    const gust = 0.85 + 0.15 * Math.sin(t * 0.7) * Math.sin(t * 1.9);
    const n = this.nodes;
    n.wind.g.gain.setTargetAtTime(0.38 * w * w * gust + (opts.boost ? 0.05 : 0), t, 0.15);
    n.wind.f.frequency.setTargetAtTime(450 + 1400 * w, t, 0.2);
    n.windHi.g.gain.setTargetAtTime(0.05 * w * w * w, t, 0.2);
    const surf = opts.surface || 'asphalt';
    const dirt = surf === 'dirt';
    const roll = opts.grounded === false ? 0 : Math.min(1, speed / 25);
    const level = { dirt: 0.5, gravel: 0.55, planks: 0.35, concrete: 0.32, asphalt: 0.26 }[surf] ?? 0.28;
    const freq = { dirt: 320, gravel: 900, planks: 260, concrete: 420, asphalt: 180 }[surf] ?? 180;
    n.road.g.gain.setTargetAtTime(roll * level, t, 0.08);
    n.road.f.frequency.setTargetAtTime(freq + 120 * roll, t, 0.2);
    // surface texture: gravel crunch, dirt grit, plank knocks, concrete joints
    if (roll > 0.05) {
      const now = performance.now();
      const every = { gravel: 30, dirt: 70, planks: (0.65 / Math.max(1, speed)) * 1000, concrete: (3 / Math.max(1, speed)) * 1000 }[surf];
      if (every && now - (this.surfT || 0) > every) {
        this.surfT = now;
        if (surf === 'gravel' && allow('gravel', 0.02)) noise({ dur: 0.02, gain: 0.035 * roll, type: 'bandpass', freq: 2500 + Math.random() * 3000, q: 2 });
        if (surf === 'dirt' && Math.random() < 0.6 && allow('grit', 0.04)) noise({ dur: 0.03, gain: 0.03 * roll, type: 'bandpass', freq: 1200 + Math.random() * 1500, q: 1.5 });
        if (surf === 'planks' && allow('plank', 0.05)) tone({ freq: 110 + Math.random() * 30, to: 70, type: 'triangle', dur: 0.08, gain: 0.08 * roll });
        if (surf === 'concrete' && allow('joint', 0.08)) tone({ freq: 90, to: 60, type: 'sine', dur: 0.06, gain: 0.07 * roll });
      }
    }
    // freewheel ratchet while coasting / in the air
    if ((opts.coasting || opts.grounded === false) && speed > 2) {
      const now = performance.now();
      if (now - this.freewheelT > 1000 / Math.min(28, 6 + speed * 0.7)) {
        this.freewheelT = now;
        if (allow('freewheel', 0.03)) noise({ dur: 0.012, gain: 0.02, type: 'highpass', freq: 5000 });
      }
    }
  },
  stop() {
    if (!this.nodes || !ctx) {
      this.state = 'off';
      return;
    }
    const t = ctx.currentTime;
    for (const k of Object.keys(this.nodes)) {
      const { s, g } = this.nodes[k];
      g.gain.setTargetAtTime(0, t, 0.08);
      s.stop(t + 0.5);
    }
    this.nodes = null;
    this.state = 'off';
  },
};

// ── environment ambience ────────────────────────────────────────────────────
// forest: birdsong + leaves · city: traffic bed + horns · park: birds + breeze
// skatepark: crowd murmur · desert: dry wind
export const ambience = {
  kind: null,
  nodes: null,
  timer: null,
  start(kind) {
    if (!ctx) return;
    this.stop();
    this.kind = kind;
    const bed = (buf, type, freq, q, gain) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(gain, ctx.currentTime, 1.2);
      s.connect(f).connect(g).connect(sfxBus);
      s.start(0, Math.random());
      return { s, g, f };
    };
    const n = [];
    if (kind === 'forest' || kind === 'park') n.push(bed(noiseBuf, 'bandpass', 900, 0.5, kind === 'forest' ? 0.05 : 0.035));
    if (kind === 'city') n.push(bed(brownBuf, 'lowpass', 160, 0.7, 0.22), bed(noiseBuf, 'bandpass', 500, 0.4, 0.03));
    if (kind === 'skatepark') n.push(bed(noiseBuf, 'bandpass', 700, 1.8, 0.06), bed(noiseBuf, 'bandpass', 1400, 2.5, 0.03));
    if (kind === 'desert') n.push(bed(noiseBuf, 'bandpass', 400, 0.4, 0.05));
    this.nodes = n;
    const tick = () => {
      if (!ctx || ctx.state !== 'running' || muted) return;
      if (kind === 'forest' || kind === 'park') {
        // a little bird phrase
        if (Math.random() < (kind === 'forest' ? 0.55 : 0.4)) {
          const base = 2200 + Math.random() * 2200;
          const notes = 2 + ((Math.random() * 4) | 0);
          for (let i = 0; i < notes; i++) {
            tone({ freq: base * (1 + Math.random() * 0.3), to: base * (0.8 + Math.random() * 0.6), type: 'sine', t0: i * 0.09, dur: 0.07, gain: 0.018 });
          }
        }
        if (kind === 'forest' && Math.random() < 0.08) tone({ freq: 620, to: 500, type: 'sine', t0: 0, dur: 0.35, gain: 0.015 }); // distant cuckoo-ish call
      } else if (kind === 'city') {
        if (Math.random() < 0.12) {
          const f = 380 + Math.random() * 140;
          tone({ freq: f, type: 'square', dur: 0.22, gain: 0.018, filter: { freq: 1800 } });
          tone({ freq: f * 1.26, type: 'square', dur: 0.22, gain: 0.014, filter: { freq: 1800 } });
        }
        if (Math.random() < 0.15) noise({ dur: 1.6, gain: 0.03, type: 'lowpass', freq: 300, to: 900, attack: 0.6 }); // passing car
      } else if (kind === 'skatepark') {
        if (Math.random() < 0.18) noise({ dur: 0.25, gain: 0.025, type: 'bandpass', freq: 3000, q: 3 }); // wheels on coping
        if (Math.random() < 0.06) sfx.cheer();
      }
    };
    this.timer = setInterval(tick, 900);
  },
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.nodes && ctx) {
      const t = ctx.currentTime;
      for (const { s, g } of this.nodes) {
        g.gain.setTargetAtTime(0, t, 0.3);
        s.stop(t + 1.5);
      }
    }
    this.nodes = null;
    this.kind = null;
  },
};

// ── procedural music ────────────────────────────────────────────────────────
const A4 = 440;
const hz = (semi) => A4 * Math.pow(2, semi / 12);
// A minor: Am – F – C – G   (semitones from A4)
const CHORDS = [
  [0, 3, 7],
  [-4, 0, 3],
  [3, 7, 10],
  [-2, 2, 5],
];
const ROOTS = [-24, -28, -21, -26];
const ARP = [0, 1, 2, 1, 2, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1];

export const music = {
  playing: false,
  mode: null,
  timer: null,
  step: 0,
  nextT: 0,
  play(mode, opts = {}) {
    wantedMusic = mode;
    this.wantedOpts = opts;
    if (!ctx || ctx.state !== 'running') return;
    const key = mode + JSON.stringify(opts);
    if (this.playing && this.key === key) return;
    this.stopTimer();
    this.key = key;
    this.mode = mode;
    this.playing = true;
    this.transpose = opts.key || 0;
    this.bpm = opts.bpm || (mode === 'race' ? 124 : 96);
    this.step = 0;
    this.nextT = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop() {
    wantedMusic = null;
    this.stopTimer();
  },
  stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.playing = false;
  },
  setDuck(d) {
    duck = d;
    applyVolumes();
  },
  schedule() {
    if (!ctx) return;
    const sixteenth = 60 / this.bpm / 4;
    while (this.nextT < ctx.currentTime + 0.12) {
      this.voice(this.step, this.nextT);
      this.nextT += sixteenth;
      this.step++;
    }
  },
  voice(step, t) {
    const race = this.mode === 'race';
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const tr = this.transpose || 0;
    const chord = CHORDS[bar % 4].map((n) => n + tr);
    const root = ROOTS[bar % 4] + tr;
    const section = Math.floor(bar / 8) % 2; // A / B sections every 8 bars
    const at = t - ctx.currentTime;
    const o = musicBus;

    if (race) {
      if (s % 4 === 0) {
        tone({ freq: 150, to: 42, t0: at, dur: 0.28, gain: 0.55, out: o });
      }
      if (s === 4 || s === 12) {
        noise({ t0: at, dur: 0.16, gain: 0.22, type: 'bandpass', freq: 1700, q: 0.8, out: o });
        tone({ freq: 190, type: 'triangle', t0: at, dur: 0.07, gain: 0.08, out: o });
      }
      if (s % 2 === 1 || (section && s % 2 === 0 && s % 4 !== 0)) {
        noise({ t0: at, dur: s % 4 === 2 && section ? 0.12 : 0.035, gain: 0.05, type: 'highpass', freq: 7500, out: o });
      }
      // driving bass: off-beat 8ths with octave pops
      if (s % 2 === 0) {
        const oct = s % 8 === 6 ? 12 : 0;
        tone({ freq: hz(root + oct), type: 'sawtooth', t0: at, dur: 0.16, gain: 0.11, out: o, filter: { freq: 520 + (s % 4 === 2 ? 500 : 0), q: 4 } });
      }
      // arp lead (B section gets the full 16ths)
      if (section || s % 2 === 0) {
        const n = chord[ARP[s]] + 12 + (s >= 8 && section ? 12 : 0);
        const f = hz(n);
        const g = ctx.createGain();
        g.gain.value = 1;
        g.connect(o);
        g.connect(delaySend);
        tone({ freq: f, type: 'square', t0: at, dur: 0.1, gain: 0.03, out: g, filter: { freq: 2600 } });
      }
    } else {
      // menu: airy hats + gentle arp
      if (s % 4 === 2) noise({ t0: at, dur: 0.05, gain: 0.025, type: 'highpass', freq: 8000, out: o });
      if (s % 2 === 0) {
        const n = chord[ARP[s]] + 12;
        const g = ctx.createGain();
        g.connect(o);
        g.connect(delaySend);
        tone({ freq: hz(n), type: 'triangle', t0: at, dur: 0.22, gain: 0.04, out: g });
      }
      if (s === 0 || s === 8) tone({ freq: hz(root), type: 'sine', t0: at, dur: 0.6, gain: 0.12, out: o });
    }
    // pad on every bar
    if (s === 0) {
      const barLen = (60 / this.bpm) * 4;
      for (const n of chord) {
        for (const det of [-0.08, 0.08]) {
          tone({ freq: hz(n + det - 12), type: 'sawtooth', t0: at, dur: barLen * 0.95, gain: race ? 0.012 : 0.018, out: o, attack: 0.25, filter: { freq: race ? 1100 : 800 } });
        }
      }
    }
  },
};

export default { sfx, ride, music, ambience, setVolumes, setMuted, unlockAudio };

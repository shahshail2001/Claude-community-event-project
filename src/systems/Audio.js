import { CONFIG } from '../config.js';

// Generated sound effects (§15) using the WebAudio context Phaser already unlocks on the first
// click / key press. If WebAudio isn't available (or sound is off) everything is silently skipped.
class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.registry = null;
    this.chantMs = 0;
  }

  bind(game) {
    this.registry = game.registry;
    const ctx = game.sound?.context;
    if (!ctx || this.ctx === ctx) return;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();
    game.registry.events.on('changedata', (parent, key) => { if (key === 'soundOn' || key === 'volume') this.applyVolume(); });
  }

  applyVolume() {
    if (!this.master) return;
    const on = this.registry?.get('soundOn') ?? true;
    this.master.gain.value = on ? (this.registry?.get('volume') ?? 1) : 0;
  }

  ready() {
    return Boolean(this.ctx && this.master && this.ctx.state === 'running' && (this.registry?.get('soundOn') ?? true));
  }

  // Oscillator with an attack/decay envelope and optional pitch glide.
  tone({ hz, endHz = hz, ms, vol, type = 'sine', at = 0 }) {
    const t0 = this.ctx.currentTime + at;
    const t1 = t0 + ms / 1000;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endHz), t1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.01, (t1 - t0) / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t1 + 0.02);
    return osc;
  }

  noise(ms) {
    const len = Math.ceil(this.ctx.sampleRate * ms / 1000);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  // Filtered noise swell (crowd).
  crowd({ ms, vol, hz, endHz = hz, q = 0.8 }) {
    const t0 = this.ctx.currentTime;
    const t1 = t0 + ms / 1000;
    const src = this.noise(ms);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(hz, t0);
    f.frequency.exponentialRampToValueAtTime(endHz, t1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (t1 - t0) * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
  }

  // ── Effects ──

  // Call every frame while a raider chants in the enemy half: beeps speed up and rise as breath drops.
  chant(dtMs, breath) {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    const b = Math.max(0, Math.min(1, breath));
    const interval = A.chantFastMs + (A.chantSlowMs - A.chantFastMs) * b;
    this.chantMs += dtMs;
    if (this.chantMs < interval) return;
    this.chantMs = 0;
    const hz = A.chantHighHz + (A.chantLowHz - A.chantHighHz) * b;
    this.tone({ hz, ms: A.chantBeepMs, vol: A.chantVol, type: 'square' });
  }

  whistle() {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    const osc = this.tone({ hz: A.whistleHz, ms: A.whistleMs, vol: A.whistleVol, type: 'sine' });
    const lfo = this.ctx.createOscillator();
    const depth = this.ctx.createGain();
    lfo.frequency.value = A.whistleWobbleHz;
    depth.gain.value = A.whistleWobble;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start();
    lfo.stop(this.ctx.currentTime + A.whistleMs / 1000);
  }

  thud() {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    this.tone({ hz: A.thudHz, endHz: A.thudEndHz, ms: A.thudMs, vol: A.thudVol });
    this.crowd({ ms: A.thudMs / 2, vol: A.thudVol / 3, hz: A.thudNoiseHz, q: 0.5 });
  }

  roar() {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    this.crowd({ ms: A.roarMs, vol: A.roarVol, hz: A.roarHz, endHz: A.roarHz * 1.4, q: 0.4 });
  }

  // Crowd "ohhh": falling formant + noise.
  groan() {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    this.crowd({ ms: A.groanMs, vol: A.groanVol, hz: A.groanStartHz, endHz: A.groanEndHz, q: 3 });
    this.tone({ hz: A.groanStartHz / 2, endHz: A.groanEndHz / 2, ms: A.groanMs, vol: A.groanVol / 3, type: 'sawtooth' });
  }

  dhol() {
    if (!this.ready()) return;
    const A = CONFIG.AUDIO;
    for (const at of A.dholHits) {
      this.tone({ hz: A.dholHz, endHz: A.dholEndHz, ms: A.dholMs, vol: A.dholVol, at: at / 1000 });
      this.tone({ hz: A.dholHz * 4, endHz: A.dholHz * 2, ms: A.dholMs / 4, vol: A.dholVol / 4, type: 'triangle', at: at / 1000 });
    }
  }
}

export default new Audio();

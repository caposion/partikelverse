// Geräusche und Musik, komplett im Browser erzeugt (keine Audiodateien)
import { state } from '../state.js';

const MODES = ['all', 'fx', 'off'];
const ICONS = { all: '🔊', fx: '🔉', off: '🔇' };
const KEY = 'partikelverse_audio';
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

// Vier Takte in a-Moll: Grundton und Akkordtöne (MIDI-Noten)
const CHORDS = [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 55, 59, 64]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
const STEP = 60 / 100 / 4;               // Sechzehntel bei 100 Schlägen pro Minute

class SoundFX {
  constructor() {
    this.ctx = null; this.mode = 'all'; this.step = 0; this.nextTime = 0; this.timer = null; this.heat = 0;
    try { const m = window.localStorage.getItem(KEY); if (MODES.includes(m)) this.mode = m; } catch (e) { /* ohne Speicher */ }
  }
  get enabled() { return this.mode !== 'off'; }
  get icon() { return ICONS[this.mode]; }
  cycle() {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    try { window.localStorage.setItem(KEY, this.mode); } catch (e) { /* ohne Speicher */ }
    this.applyMode();
    return this.icon;
  }
  applyMode() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.fxBus.gain.setTargetAtTime(this.mode === 'off' ? 0 : 1, now, 0.03);
    this.musicBus.gain.setTargetAtTime(this.mode === 'all' ? 0.55 : 0, now, 0.2);
  }
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const out = this.ctx.createDynamicsCompressor(); out.connect(this.ctx.destination);
      this.fxBus = this.ctx.createGain(); this.fxBus.connect(out);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(out);
      // Ein gemeinsames Rauschen für alle Schlag- und Windgeräusche
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.applyMode();
      this.timer = setInterval(() => this.schedule(), 60);
    }
    // Handys halten den Ton nach App-Wechsel oder Sperrbildschirm an ('suspended' oder 'interrupted')
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  // Bei jeder Berührung wecken. Lässt sich der Ton dreimal nicht wecken, wird er neu aufgebaut
  wake() {
    if (this.ctx && this.ctx.state !== 'running') {
      this.stuck = (this.stuck || 0) + 1;
      if (this.stuck > 3 || this.ctx.state === 'closed') {
        clearInterval(this.timer); this.ctx.close?.().catch(() => {});
        this.ctx = null; this.nextTime = 0; this.stuck = 0;
      }
    } else this.stuck = 0;
    this.init();
  }

  // --- Bausteine --------------------------------------------------------
  tone(freq, endFreq, dur, type = 'triangle', gain = 0.09, at = 0, bus, attack = 0.004) {
    if (!this.ctx || (!bus && !this.enabled)) return;
    const t = at || this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(dur, attack + 0.02));
    o.connect(g); g.connect(bus || this.fxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, filterFreq = 900, gain = 0.08, at = 0, bus, endFreq, type = 'bandpass') {
    if (!this.ctx || (!bus && !this.enabled)) return;
    const t = at || this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter(); filter.type = type; filter.frequency.setValueAtTime(filterFreq, t);
    if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(bus || this.fxBus);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.05);
  }

  // --- Geräusche --------------------------------------------------------
  // Treffer: dumpfer Schlag plus kurzes Knacken, schwere Treffer tiefer und länger
  hit(power = 0.4) {
    const v = 0.9 + Math.random() * 0.2;
    this.tone((190 - 70 * power) * v, 45, 0.1 + 0.14 * power, 'sine', 0.16 + 0.14 * power);
    this.noise(0.05 + 0.06 * power, 2400 * v, 0.1 + 0.08 * power);
    if (power > 0.7) this.noise(0.22, 320, 0.14);
  }
  hurt() { this.tone(150, 60, 0.18, 'sawtooth', 0.09); this.noise(0.12, 600, 0.12); }
  swing(heavy) { this.noise(heavy ? 0.24 : 0.14, heavy ? 260 : 520, heavy ? 0.13 : 0.07, 0, null, heavy ? 1500 : 2600); }
  down() { this.tone(420, 60, 0.4, 'square', 0.05); this.noise(0.35, 1800, 0.08, 0, null, 200); }
  pickup() { const f = 760 + Math.random() * 180; this.tone(f, f * 1.6, 0.09, 'sine', 0.05); }
  hover() { this.noise(0.55, 300, 0.11, 0, null, 2200); this.tone(180, 520, 0.4, 'sine', 0.06); }
  parry() { this.tone(980, 1840, 0.22, 'triangle', 0.14); this.tone(620, 1240, 0.16, 'sine', 0.1); }
  fire() { this.noise(0.22, 900, 0.12, 0, null, 250, 'lowpass'); }
  steam() { this.noise(0.45, 2200, 0.08); }
  water() { this.noise(0.16, 1100, 0.09); this.tone(420, 180, 0.14, 'sine', 0.06); }
  electric() { this.tone(1100, 260, 0.12, 'sawtooth', 0.06); this.noise(0.09, 3200, 0.06); }
  ping() { this.tone(1420, 1180, 0.12, 'sine', 0.09); }
  snap() { this.tone(540, 190, 0.14, 'triangle', 0.11); }
  ice() { this.tone(1280, 740, 0.18, 'triangle', 0.07); }
  crack() { this.noise(0.26, 380, 0.13); this.tone(110, 42, 0.24, 'square', 0.08); }
  metal() { this.tone(310, 290, 0.18, 'square', 0.05); this.tone(1870, 1700, 0.14, 'triangle', 0.06); }
  crystal() { this.tone(1760, 2100, 0.1, 'sine', 0.08); this.tone(2640, 2200, 0.16, 'sine', 0.05); }
  bio() { this.tone(230, 120, 0.13, 'sine', 0.12); this.noise(0.1, 700, 0.06); }
  acoustic() { this.tone(95, 55, 0.3, 'sine', 0.16); this.tone(190, 110, 0.2, 'triangle', 0.08); }
  smoke() { this.noise(0.3, 420, 0.09); }
  ui() { this.tone(640, 820, 0.06, 'sine', 0.05); }
  levelUp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(440, 660, 0.16, 'triangle', 0.11, t);
    this.tone(660, 880, 0.22, 'triangle', 0.12, t + 0.11);
    this.tone(880, 1320, 0.3, 'sine', 0.11, t + 0.22);
  }

  // --- Musik ------------------------------------------------------------
  schedule() {
    const ctx = this.ctx;
    if (!ctx || this.mode !== 'all' || ctx.state !== 'running' || (typeof document !== 'undefined' && document.hidden)) return;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.25) {
      this.playStep(this.step++, this.nextTime);
      this.nextTime += STEP;
    }
  }
  playStep(step, t) {
    const beat = step % 16, chord = CHORDS[Math.floor(step / 16) % CHORDS.length], bus = this.musicBus;
    // Im Kampf kommen Schlagzeug und Tonfolge dazu, sonst bleibt es bei Flächen und Bass
    const fight = state.gameState === 'playing' && !state.gateOpen && state.enemies.some(en => en.type !== 'dummy' && en.type !== 'armorDummy');
    if (beat === 0) {
      this.heat = fight ? 1 : 0;
      chord.slice(1).forEach(n => this.tone(hz(n), hz(n), STEP * 16, 'triangle', 0.03, t, bus, 0.5));
      this.tone(hz(chord[0] - 12), hz(chord[0] - 12), STEP * 14, 'sine', 0.11, t, bus, 0.05);
    }
    if (!this.heat) {
      if (beat === 6 || beat === 12) this.tone(hz(chord[beat === 6 ? 2 : 3] + 12), hz(chord[beat === 6 ? 2 : 3] + 12), 0.7, 'sine', 0.035, t, bus, 0.02);
      return;
    }
    if (beat % 8 === 0 || beat === 10) this.tone(120, 40, 0.16, 'sine', 0.24, t, bus);
    if (beat % 8 === 4) this.noise(0.13, 1700, 0.09, t, bus);
    if (beat % 2 === 0) this.noise(0.035, 8000, 0.03, t, bus, 0, 'highpass');
    if (beat % 4 === 2) this.tone(hz(chord[0]), hz(chord[0]), STEP * 2, 'sawtooth', 0.035, t, bus);
    if (beat % 2 === 0) { const n = chord[ARP[(beat / 2) % ARP.length]] + 12; this.tone(hz(n), hz(n), STEP * 1.8, 'square', 0.016, t, bus); }
  }
}

export const sfx = new SoundFX();

if (typeof window !== 'undefined' && window.addEventListener) {
  ['pointerup', 'touchend', 'keydown'].forEach(type => window.addEventListener(type, () => sfx.wake(), { capture: true, passive: true }));
  const back = () => { if (!document.hidden && sfx.ctx && sfx.ctx.state !== 'running') sfx.ctx.resume().catch(() => {}); };
  document.addEventListener?.('visibilitychange', back);
  window.addEventListener('pageshow', back);
}

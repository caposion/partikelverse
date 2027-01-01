// Grafikstufen: hoch, mittel, niedrig oder automatisch. Nur Optik und Tempo, keine Spielregeln
const KEY = 'partikelverse_grafik';
// pr: Auflösung (Handy, Desktop) · shadow: Schattenkarte (0 = aus) · bits: Anteil der Effektpartikel · rain: Regen
export const LEVELS = {
  hoch:    { pr: [1.5, 2],   shadow: [1024, 2048], foes: true,  bits: 1,    rain: 1,    lights: true },
  mittel:  { pr: [1.2, 1.25], shadow: [512, 1024],  foes: false, bits: 0.75, rain: 0.6,  lights: true },
  niedrig: { pr: [0.85, 1],  shadow: [0, 0],       foes: false, bits: 0.5,  rain: 0.3,  lights: false }
};
const ORDER = ['hoch', 'mittel', 'niedrig'];

export const quality = { choice: 'auto', level: 'hoch', ...LEVELS.hoch };
let apply = () => {};

function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function write() { try { localStorage.setItem(KEY, JSON.stringify({ choice: quality.choice, auto: quality.choice === 'auto' ? quality.level : undefined })); } catch (e) { /* gilt dann nur für heute */ } }

// Erste Vermutung fürs Gerät; danach entscheidet die gemessene Bildrate
function guess() {
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  if (mem && mem <= 2) return 'niedrig';
  return (mem && mem <= 3) || (cores && cores <= 4) ? 'mittel' : 'hoch';
}

function use(level) {
  Object.assign(quality, { level }, LEVELS[level]);
  apply(quality);
}

export function setQuality(choice) {
  quality.choice = LEVELS[choice] ? choice : 'auto';
  use(quality.choice === 'auto' ? guess() : quality.choice);
  meter.reset(); meter.locked = false;
  write();
}

export function initQuality(fn) {
  apply = fn;
  const saved = read();
  quality.choice = LEVELS[saved.choice] ? saved.choice : 'auto';
  use(quality.choice !== 'auto' ? quality.choice : LEVELS[saved.auto] ? saved.auto : guess());
}

export const nextChoice = () => { const all = ['auto', ...ORDER]; return all[(all.indexOf(quality.choice) + 1) % all.length]; };
export const qualityLabel = () => (quality.choice === 'auto' ? `Auto (${quality.level})` : quality.choice[0].toUpperCase() + quality.choice.slice(1));

// ---------- Automatik ----------
// Misst nur im Kampf. Unter etwa 40 Bildern je Sekunde geht es eine Stufe runter.
// Bringt das nichts (etwa weil der Stromsparmodus auf 30 Bilder begrenzt), geht es zurück und bleibt so
const WINDOW = 5, WARM = 2, SLOW = 1 / 40;
export const meter = {
  time: 0, frames: 0, warm: WARM, before: 0, locked: false,
  reset() { this.time = 0; this.frames = 0; this.warm = WARM; },
  tick(dt) {
    if (quality.choice !== 'auto' || this.locked || dt > 0.3) return null; // dt > 0,3: Seite war im Hintergrund
    if (this.warm > 0) { this.warm -= dt; return null; }
    this.time += dt; this.frames++;
    if (this.time < WINDOW) return null;
    const avg = this.time / this.frames, at = ORDER.indexOf(quality.level);
    this.reset();
    if (this.before && avg > this.before * 0.92) {
      this.before = 0; this.locked = true;
      use(ORDER[at - 1]); write();
      return null;
    }
    this.before = 0;
    if (avg <= SLOW || at === ORDER.length - 1) return null;
    this.before = avg;
    use(ORDER[at + 1]); write();
    return quality.level;
  }
};

// Weniger Effektpartikel auf schwachen Geräten: gleichmäßig auslassen statt am Ende abschneiden
let skip = 0;
export function wanted() { skip += quality.bits; if (skip >= 1) { skip -= 1; return true; } return false; }

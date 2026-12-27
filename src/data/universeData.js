export const STORAGE_KEY = 'partikel_arena_modular_chars_v1';

export const STAGE_NAMES = {
  1: 'Erwachen',
  2: 'Formung',
  3: 'Prägung',
  4: 'Symbiose'
};

export const ARCHETYPES = {
  entropy: { name: 'Entropie & Energie', desc: 'Zerfall, Hitze, Kinetik & Parade', paths: [1, 2] },
  matter:  { name: 'Materie & Struktur', desc: 'Fluss, Bio, Dichte & Kompression', paths: [3, 4] },
  mind:    { name: 'Geist & Information', desc: 'Täuschung, Lag & Prismen-Netz', paths: [5, 6] }
};

export const PATHS = {
  1: { name: 'Entropie-Zerbrecher', desc: 'Sprödbruch & Rüstungs-Zerfall' },
  2: { name: 'Energie-Katalysator', desc: 'Aktive Parade & Impuls-Transfer' },
  3: { name: 'Fluid-Wandler', desc: 'Strömung, Rückstoß & Bio-Fluss' },
  4: { name: 'Struktur-Panzer', desc: 'Kompression, Dichte & Kipp-Punkt' },
  5: { name: 'Geist-Weber', desc: 'Täuschung & Synapsen-Lag (0,5s)' },
  6: { name: 'System-Architekt', desc: 'Prismen-Relais & Technik-Zugriff' }
};

export const TALENTS = [
  { id: 'feuer',   code: 'T01', name: 'Feuer / Thermik',      low: 'Rauch-Schleier',       mid: 'Flackernde Flammen',  high: 'Weißglut-Strahl',  c1: '#fb923c', c2: '#38bdf8', elem: 'fire' },
  { id: 'blitz',   code: 'T02', name: 'Blitz / Hochspannung', low: 'Statik-Funken',        mid: 'Lichtbogen',          high: 'Impuls-Lanze',     c1: '#38bdf8', c2: '#fbbf24', elem: 'electric' },
  { id: 'wasser',  code: 'T03', name: 'Wasser / Fluid',       low: 'Sprühnebel',           mid: 'Tiefsee-Strömung',    high: 'Hochdruck-Strahl', c1: '#0ea5e9', c2: '#22d3ee', elem: 'water' },
  { id: 'metall',  code: 'T04', name: 'Metall / Legierung',   low: 'Ferro-Flüssigmetall',  mid: 'Band- & Kettenmetall',high: 'Hartmetall',       c1: '#cbd5e1', c2: '#94a3b8', elem: 'metal' },
  { id: 'silikat', code: 'T05', name: 'Silikat / Glas',       low: 'Glasstaub',            mid: 'Splitter-Fasern',     high: 'Kristall-Prismen', c1: '#7dd3fc', c2: '#e0f2fe', elem: 'crystal' },
  { id: 'gewebe',  code: 'T06', name: 'Gewebe / Bio',         low: 'Zell-Aerosol',         mid: 'Sehnen-Stränge',      high: 'Knochen-Panzer',   c1: '#34d399', c2: '#10b981', elem: 'bio' },
  { id: 'akustik', code: 'T07', name: 'Akustik / Schall',     low: 'Echo-Rauschen',        mid: 'Resonanz-Impulse',    high: 'Druck-Knall',      c1: '#c4b5fd', c2: '#a855f7', elem: 'acoustic' },
  { id: 'kaelte',  code: 'T08', name: 'Kälte / Frost',        low: 'Raureif-Schleier',     mid: 'Eissplitter',         high: 'Kryo-Kristall',    c1: '#cffafe', c2: '#e7e5e4', elem: 'frost' },
  { id: 'rauch',   code: 'T09', name: 'Rauch / Gas',          low: 'Asche-Nebel',          mid: 'Schwel-Rauch',        high: 'Druck-Ruß',        c1: '#94a3b8', c2: '#fb923c', elem: 'smoke' },
  { id: 'signal',  code: 'T10', name: 'Signal / Muster',      low: 'Signal-Rauschen',      mid: 'Leit-Fäden',          high: 'Nerven-Nadel',     c1: '#fbbf24', c2: '#a855f7', elem: 'mind' }
];

export const MASTERIES = [
  'Klingen-Präzision', 'Schwerwaffen-Wucht', 'Fein-Skalpell', 'Schild-Geometrie',
  'Nadel-Fokus', 'Peitschen-Führung', 'Schnell-Rückfluss', 'Impuls-Parade',
  'Signal-Bruch', 'Druckzonen-Aufbau'
];

export const QUIRKS = [
  'Resonanz-Kipp-Punkt: Rücklaufende Konstrukte erstarren kurz steinhart (+Kipp-Schaden).',
  'Überdruck-Ventil: +12% Reichweite und stärkerer Rückstoß.',
  'Sollbruch-Fokus: Erhöhter Sprödbruch-Schaden gegen Panzerung.',
  'Rückfluss-Echo: Zurückgezogene Konstrukte regenerieren mehr Vorrat.',
  'Thermik-Drift: Geringere Dash-Kosten bei schneller Bewegung.',
  'Synapsen-Störung: Verlängert gegnerischen Lag bei Lücken-Treffern.'
];

export const ZONES = {
  head: 'Kopf',
  torso: 'Brust / Torso',
  rightArm: 'Rechter Arm',
  leftArm: 'Linker Arm',
  legs: 'Beine / Stiefel'
};

export const MARK_NAMES = {
  none: 'Unversehrt',
  riss: 'Riss-Narbe',
  lichtenberg: 'Lichtenberg-Narbe',
  spiral: 'Spiral-Mal',
  ring: 'Ring-Mal',
  wabe: 'Waben-Mal',
  leit: 'Leit-Mal'
};

export function makeDefaultZones(overrides = {}) {
  const base = {
    head:     { m: 'none', f: false },
    torso:    { m: 'none', f: false },
    rightArm: { m: 'none', f: false },
    leftArm:  { m: 'none', f: false },
    legs:     { m: 'none', f: false }
  };
  Object.entries(overrides).forEach(([k, v]) => {
    base[k] = typeof v === 'string' ? { m: v, f: false } : { m: v.m || 'none', f: !!v.f };
  });
  return base;
}

export const BUILTIN_CHARS = [
  {
    id: 'jonas', custom: false, name: 'Jonas Vester', nick: 'Vex',
    archetype: 'entropy', path: 2, t1: 'feuer', t2: 'silikat', mastery: 'Impuls-Parade',
    density: 62, seed: 48291, mass: 55, age: 26,
    zones: makeDefaultZones(),
    overrideColors: ['#38bdf8', '#fb923c'],
    lmbName: 'Kristallklinge', rmbName: 'Splitter-Dolch', recName: 'Dolch-Rückzug'
  },
  {
    id: 'maren', custom: false, name: 'Maren Dalen', nick: 'Sog',
    archetype: 'matter', path: 3, t1: 'wasser', t2: 'gewebe', mastery: 'Druckzonen-Aufbau',
    density: 58, seed: 71304, mass: 72, age: 34,
    zones: makeDefaultZones({ leftArm: 'riss' }),
    overrideColors: ['#0ea5e9', '#22d3ee'],
    lmbName: 'Wasserlanze', rmbName: 'Gezeiten-Anker', recName: 'Anker-Sog'
  },
  {
    id: 'kaspar', custom: false, name: 'Kaspar Holm', nick: 'Raster',
    archetype: 'mind', path: 6, t1: 'signal', t2: 'blitz', mastery: 'Signal-Bruch',
    density: 52, seed: 19057, mass: 38, age: 54,
    zones: makeDefaultZones({ leftArm: 'lichtenberg', rightArm: 'lichtenberg' }),
    overrideColors: ['#fbbf24', '#a855f7'],
    lmbName: 'Synapsen-Klaue', rmbName: 'Prismen-Relais', recName: 'Fäden reißen'
  },
  {
    id: 'nadia', custom: false, name: 'Nadia „Spindel“', nick: 'Spindel',
    archetype: 'matter', path: 4, t1: 'metall', t2: 'akustik', mastery: 'Schild-Geometrie',
    density: 26, seed: 88210, mass: 44, age: 31,
    zones: makeDefaultZones({ rightArm: 'spiral' }),
    overrideColors: ['#cbd5e1', '#94a3b8'],
    lmbName: 'Bohrspindel', rmbName: 'Metall-Cluster', recName: 'Kipp-Punkt'
  },
  {
    id: 'boris', custom: false, name: 'Boris Jay „Bob“', nick: 'Bob',
    archetype: 'entropy', path: 1, t1: 'kaelte', t2: 'signal', mastery: 'Klingen-Präzision',
    density: 26, seed: 48291, mass: 50, age: 40,
    zones: makeDefaultZones({ torso: 'ring', legs: 'leit' }),
    overrideColors: ['#cffafe', '#e7e5e4'],
    lmbName: 'Raureif-Klauen', rmbName: 'Splitterfächer', recName: 'Frost-Rückzug'
  }
];

export let customChars = [];

export function loadCustomChars() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) customChars = parsed;
    }
  } catch (e) {}
}

export function saveCustomChars() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(customChars)); } catch (e) {}
}

export function upsertCustomChar(charObj) {
  const idx = customChars.findIndex(c => c.id === charObj.id);
  if (idx >= 0) customChars[idx] = charObj;
  else customChars.push(charObj);
  saveCustomChars();
}

export function deleteCustomChar(id) {
  customChars = customChars.filter(c => c.id !== id);
  saveCustomChars();
}

export function getAllChars() {
  return [...BUILTIN_CHARS, ...customChars];
}

export function getCharById(id) {
  return getAllChars().find(c => c.id === id) || BUILTIN_CHARS[0];
}

export function getTalent(id) {
  return TALENTS.find(t => t.id === id) || TALENTS[0];
}

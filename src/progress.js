// Story-Fortschritt je Charakter: Level, Resonanz, Ruheort, Male und Tätowierungen
import { state } from './state.js';
import { syncMarks } from './combat/marks.js';
import { makeDefaultZones } from './data/universeData.js';

const KEY = 'partikelverse_save';
export const MAX_LEVEL = 20;
let memory = {}; // Rückfall, wenn der Browser nicht speichern lässt
let stamp = 0; // zählt jedes Speichern, damit Zwischenspeicher neu lesen
export const saveStamp = () => stamp;

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { return memory; }
}
const fresh = () => ({ level: 1, res: 0, orb: null, seed: null, point: 0, run: null, echo: 0, marks: {} });
export const loadSave = id => ({ ...fresh(), ...readAll()[id] });
export function writeSave(id, save) {
  stamp++;
  const all = readAll(); all[id] = { ...save, at: Date.now() }; memory = all;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* dann gilt es nur bis zum Schließen */ }
}

// Alle begonnenen Spielstände, zuletzt gespielte zuerst
export const listSaves = () => Object.entries(readAll()).filter(([, s]) => s && s.seed != null)
  .map(([id, s]) => ({ ...fresh(), ...s, id })).sort((a, b) => (b.at || 0) - (a.at || 0));

// Der laufende Spielstand
export const save = () => loadSave(state.selectedCharId);
export function change(fn) { const s = save(); fn(s); writeSave(state.selectedCharId, s); return s; }

// ---------- Level ----------
export const levelCost = level => 100 + (level - 1) * 50;
export const slotsFor = level => 2 + (level >= 3 ? 1 : 0) + (level >= 6 ? 1 : 0) + (level >= 10 ? 1 : 0);
export const nextSlotAt = level => [3, 6, 10].find(l => l > level) || 0;
export const hpBonus = level => (level - 1) * 5;

export function levelUp() {
  const s = save(), cost = levelCost(s.level);
  if (s.level >= MAX_LEVEL || s.res < cost) return false;
  change(x => { x.res -= cost; x.level++; });
  return true;
}

// Grundwert eines Gegners, zugleich seine Erfahrung
export const killXp = en => (en.type === 'boss' ? 80 : en.small ? (en.type === 'fluid' ? 6 : 5) : en.type === 'ghost' ? 14 : 15);

export function killValue(en, area) {
  const base = killXp(en);
  return Math.round(base * (1 + Math.floor(area / 5) * 0.3));
}

// ---------- Male (angeboren, dauerhaft) ----------
const ORDER = ['rightArm', 'leftArm', 'torso', 'legs', 'head'];
export const markCount = zones => ORDER.filter(z => zones && zones[z] && zones[z].m !== 'none').length;

// Charakter, wie er in der Story antritt: am Ruheort ergänzte Male dazu, überzählige schlafen noch
export function storyChar(ch) {
  const s = loadSave(ch.id), zones = makeDefaultZones();
  let free = slotsFor(s.level);
  ORDER.forEach(z => {
    const own = ch.zones && ch.zones[z] && ch.zones[z].m !== 'none' ? ch.zones[z] : s.marks[z];
    if (own && own.m !== 'none' && free > 0) { zones[z] = { m: own.m, f: !!own.f }; free--; }
  });
  return { ...ch, zones };
}

// ---------- Male erwachen einzeln ----------
// Am Anfang schlafen alle Male (Angaben in Erfahrung). Zwischen den Stufen erwacht je eines, damit nie alles auf einmal kommt.
export const WAKE_AT = [120, 980, 2880, 5400, 6760];
const WAKE_ORDER = ['rightArm', 'legs', 'torso', 'head', 'leftArm'];
const marked = (zones, z) => !!(zones[z] && zones[z].m !== 'none');
// Das Bein-Mal ersetzt den Schub. Es ist von Anfang an wach, damit sich die Bewegung nicht mitten im Spiel ändert.
const withLegs = (s, zones) => (marked(zones, 'legs') && !s.woken.includes('legs') ? { ...s, woken: [...s.woken, 'legs'] } : s);
const due = streak => WAKE_AT.filter(at => at <= streak).length;

// Spielstände von früher behalten alles, was sie schon konnten
function ensureWoken(ch) {
  const s = loadSave(ch.id);
  if (s.woken) return withLegs(s, storyChar(ch).zones);
  const begun = s.echo > 1 || s.point > 0, zones = storyChar(ch).zones;
  const next = { ...s, woken: begun ? WAKE_ORDER.filter(z => marked(zones, z)) : marked(zones, 'legs') ? ['legs'] : [], wakes: 0, best: 0 };
  writeSave(ch.id, next);
  return next;
}

// Zonen, wie sie in diesem Moment wirken: schlafende Male zählen als keine
export function awakeZones(ch) {
  const { woken } = ensureWoken(ch), full = storyChar(ch).zones, out = makeDefaultZones();
  woken.forEach(z => { if (marked(full, z)) out[z] = { ...full[z] }; });
  return out;
}

export const sleepingCount = ch => markCount(storyChar(ch).zones) - markCount(awakeZones(ch));

// Nach einem Gebiet: welche Male erwachen jetzt?
export function wakeMarks(ch, streak) {
  const s = ensureWoken(ch), zones = storyChar(ch).zones, fresh = [];
  const woken = [...s.woken], best = Math.max(s.best || 0, streak);
  let wakes = s.wakes || 0;
  while (wakes < due(best)) {
    // Der Helfer am linken Arm braucht Stufe 2, er ist frühestens beim zweiten Erwachen dran
    const next = WAKE_ORDER.find(z => marked(zones, z) && !woken.includes(z) && !(z === 'leftArm' && wakes < 1));
    if (next) { woken.push(next); fresh.push(next); }
    wakes++;
  }
  writeSave(ch.id, { ...loadSave(ch.id), woken, wakes, best });
  return fresh;
}

export const NEW_MARKS = {
  head: [['riss', 'Du siehst brüchige Deckungen'], ['lichtenberg', 'Du siehst, welche Gegner zusammen angreifen'], ['spiral', 'Du siehst die Flugbahnen von Geschossen'], ['ring', 'Pfeile zeigen Gegner außerhalb des Bildes'], ['wabe', 'Du siehst nutzbare Fässer und Öl'], ['leit', 'Deine Konstrukte markieren Gegner in ihrer Nähe']],
  rightArm: [['riss', 'Riss-Narbe (Druck & Rückstoß)'], ['spiral', 'Spiral-Mal (Reichweite, weniger Block)'], ['lichtenberg', 'Lichtenberg-Narbe (Ketten-Fäden)']],
  leftArm: ['riss', 'lichtenberg', 'spiral', 'ring', 'wabe', 'leit'].map(m => [m, 'Helfer am linken Arm (ab Stufe 2)']),
  torso: [['ring', 'Ring-Mal (360°-Wellen)'], ['wabe', 'Waben-Mal (günstiger, träger Wechsel)']],
  legs: [['leit', 'Leit-Mal (schneller Dash, empfindlicher)']]
};
const SLOT = { rightArm: 'arms', torso: 'chest', legs: 'legs' };

// Kopf und linker Arm wirken erst bei neueren Figuren (Kopf ab gen 3, linker Arm ab gen 3)
const usable = (ch, z) => (z !== 'head' && z !== 'leftArm') || ch.gen >= 3;

export function openZones(ch) {
  const zones = storyChar(ch).zones, level = loadSave(ch.id).level;
  if (markCount(zones) >= slotsFor(level)) return [];
  // Vor gen 4 teilen sich beide Arme die Waffenwirkung, deshalb dort kein rechtes Mal nach einem linken
  return Object.keys(NEW_MARKS).filter(z => zones[z].m === 'none' && usable(ch, z) && !(z === 'rightArm' && !(ch.gen >= 4) && zones.leftArm.m !== 'none'));
}

// Neues Mal sofort wirken lassen
export function addMark(zone, m) {
  // Ein selbst gewähltes Mal ist sofort wach: es ist genau eine neue Fähigkeit
  change(s => { s.marks[zone] = { m, f: false }; s.newMarks = { ...s.newMarks, [zone]: s.point }; if (s.woken && !s.woken.includes(zone)) s.woken.push(zone); });
  const p = state.player;
  if (p.allZones) p.allZones = { ...p.allZones, [zone]: { m, f: false } };
  p.zones = { ...(p.zones || makeDefaultZones()), [zone]: { m, f: false } };
  syncMarks();
}

// ---------- Tätowierer (bis zum Tod) ----------
// Keine Zahlenboni: ein Zeichen ändert nur, WAS ein Körperteil kann. Stärker wird man über Level.
export const INK_ZONES = {
  head: 'Kopf', chest: 'Brust', rightArm: 'Rechter Arm', leftArm: 'Linker Arm', legs: 'Beine'
};
const LIMBS = ['legs', 'rightArm', 'leftArm'];
export const INKS = {
  auge: { title: 'Auge', level: 2, zones: ['head'] },
  herz: { title: 'Herz', level: 2, zones: ['chest'] },
  spiral: { title: 'Spiral', level: 2, zones: LIMBS },
  riss: { title: 'Riss', level: 3, zones: LIMBS },
  impuls: { title: 'Impuls', level: 4, zones: LIMBS },
  lichtenberg: { title: 'Lichtenberg', level: 5, zones: LIMBS },
  leit: { title: 'Leit', level: 6, zones: LIMBS },
  ring: { title: 'Ring', level: 7, zones: [...LIMBS, 'chest'] },
  waben: { title: 'Waben', level: 8, zones: LIMBS }
};

// Der Tätowierer ändert nur, was schon da ist. Gibt den Grund zurück, warum eine Stelle gesperrt ist ('' = frei)
export function inkBlock(ch, zone) {
  const z = zone === 'chest' ? 'torso' : zone, p = state.player;
  if (p.ink?.[zone] || !usable(ch, z)) return '';
  if (p.zones?.[z]?.m && p.zones[z].m !== 'none') {
    const s = loadSave(ch.id);
    return s.newMarks?.[z] === s.point ? 'erst ausprobieren' : '';
  }
  return storyChar(ch).zones[z].m !== 'none' ? 'Mal schläft noch' : 'kein Mal';
}

// Jedes weitere Tattoo im selben Leben wird teurer
export const inkCost = count => Math.round(60 * 1.5 ** count / 5) * 5;

// ---------- Lauf-Stand am Ruheort ----------
function runState(s) {
  const p = state.player, st = state.story;
  return {
    stage: p.stage, streak: st.streak, mods: JSON.parse(JSON.stringify(p.mods)), runMarks: { ...p.runMarks }, ink: { ...p.ink },
    maxPool: p.maxPool, hpExtra: p.maxHp - state.currentEval.hp - hpBonus(s.level),
    tattooedAt: st.tattooedAt, inkCount: st.inkCount || 0, memory: { ...p.memory }
  };
}
export function saveRun() {
  if (state.story) change(s => { s.run = runState(s); s.mid = null; });
}
// Zwischenstand nach jedem Gebiet, damit man jederzeit aufhören kann. Ein Tod löscht ihn: dann geht es am Ruheort weiter
export function saveMid(at) {
  if (state.story) change(s => { s.mid = { at, hp: state.player.hp, run: runState(s) }; s.res = state.story.res; });
}

// Tod: Die Stufe bleibt (echo = höchste erreichte Stufe), Tätowierungen sind weg, die Resonanz bleibt liegen (eine Chance)
export function die() {
  const p = state.player;
  return change(s => {
    s.orb = s.res > 0 ? { x: p.x, z: p.z, amount: s.res } : null;
    const inked = Object.keys(p.ink || {}).length > 0;
    s.story = { seen: [], pool: [], ...s.story, died: true, inkLost: inked, inked: false };
    s.story.inkDeaths = (s.story.inkDeaths || 0) + (inked ? 1 : 0);
    // Tattoo-Ränge halbiert der Tod (abgerundet), Mal-Ränge bleiben
    if (s.ranks) s.ranks = Object.fromEntries(Object.entries(s.ranks).map(([k, v]) => [k, k.startsWith('t:') ? Math.floor(v / 2) : v]));
    // Beim Wiedereinstieg öffnet der Ruheort; waren Tattoos dran, ist das erste neue frei (die Resonanz liegt ja noch draußen)
    s.respawn = true; s.freeInk = s.freeInk || inked;
    if (state.story) Object.assign(s, { xp: state.story.streak, xpv: 2, got: state.story.got }); // Erfahrung geht nie verloren
    // Prägungen und Spielstil gehören zum Körper und überstehen den Tod
    s.imprints = [...(p.mods?.badges || [])]; s.memory = { ...p.memory };
    s.res = 0; s.run = s.mid = null; s.newMarks = {}; s.echo = Math.max(s.echo, p.stage);
  });
}

// Neue Welt heißt von vorn: Level, Resonanz, Male, Ränge und Tattoos gehen mit. Sonst ließe sich endlos hochleveln.
// Nur die gefundenen Geschichtsfragmente bleiben.
export function newWorld(id) {
  writeSave(id, { ...fresh(), story: { seen: [], pool: [], fragments: loadSave(id).story?.fragments || [] } });
}

// Mini-Run: eigene Charaktere gehen so weit wie in der Story, neue bis Stufe 2. Die fertigen spielen alles.
export const runCap = ch => (ch.custom ? Math.max(2, Math.min(4, loadSave(ch.id).echo || 1)) : 4);

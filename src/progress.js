// Story-Fortschritt je Charakter: Level, Resonanz, Ruheort, Male und Tätowierungen
import { state } from './state.js';
import { makeDefaultZones } from './data/universeData.js';

const KEY = 'partikelverse_save';
export const MAX_LEVEL = 20;
let memory = {}; // Rückfall, wenn der Browser nicht speichern lässt

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { return memory; }
}
const fresh = () => ({ level: 1, res: 0, orb: null, seed: null, point: 0, run: null, echo: 0, marks: {} });
export const loadSave = id => ({ ...fresh(), ...readAll()[id] });
export function writeSave(id, save) {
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

export function killValue(en, area) {
  const base = en.type === 'boss' ? 80 : en.small ? (en.type === 'fluid' ? 6 : 5) : en.type === 'ghost' ? 14 : 15;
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

export const NEW_MARKS = {
  rightArm: [['riss', 'Riss-Narbe (Druck & Rückstoß)'], ['spiral', 'Spiral-Mal (Reichweite, weniger Block)'], ['lichtenberg', 'Lichtenberg-Narbe (Ketten-Fäden)']],
  torso: [['ring', 'Ring-Mal (360°-Wellen)'], ['wabe', 'Waben-Mal (günstiger, träger Wechsel)']],
  legs: [['leit', 'Leit-Mal (schneller Dash, empfindlicher)']]
};
const SLOT = { rightArm: 'arms', torso: 'chest', legs: 'legs' };

export function openZones(ch) {
  const zones = storyChar(ch).zones, level = loadSave(ch.id).level;
  if (markCount(zones) >= slotsFor(level)) return [];
  return Object.keys(NEW_MARKS).filter(z => zones[z].m === 'none' && !(z === 'rightArm' && zones.leftArm.m !== 'none'));
}

// Neues Mal sofort wirken lassen
export function addMark(zone, m) {
  change(s => { s.marks[zone] = { m, f: false }; });
  const p = state.player, mods = p.mods, slot = SLOT[zone];
  if (p.runMarks[slot] !== 'none') return; // dort liegt schon eine Tätowierung
  p.runMarks[slot] = m;
  if (m === 'riss') { mods.damageMult += 0.15; mods.ventMult += 0.15; mods.kbMult += 0.3; }
  if (m === 'spiral') { mods.rangeMult += 0.2; mods.blockMult -= 0.25; mods.pierce = true; }
  if (m === 'wabe') { mods.costMult *= 0.8; mods.constructCost *= 0.8; mods.blockCost *= 0.85; mods.stanceDelayAdd += 0.1; }
  if (m === 'leit') { mods.dashCdMult *= 0.78; mods.stanceDelayAdd -= 0.2; mods.hitTaken = 1.1; }
}

// ---------- Tätowierer (bis zum Tod) ----------
export const TATTOOS = [
  { id: 'spiral', level: 6, title: 'Spiral-Mal (Arm)', desc: '+35% Reichweite & +25% Schaden · Preis: -30% Block/Parade-Fenster.',
    apply: p => { p.mods.rangeMult += 0.35; p.mods.damageMult += 0.25; p.mods.blockMult *= 0.7; p.runMarks.arms = 'spiral'; p.mods.badges.push('Spiral-Mal'); } },
  { id: 'riss', level: 8, title: 'Riss-Narbe (Hochdruck-Düse)', desc: '+32% Schaden & +50% Rückstoß · Preis: +25% Verpuffung im ÜBERZUG.',
    apply: p => { p.mods.damageMult += 0.32; p.mods.kbMult += 0.5; p.mods.ventMult += 0.25; p.runMarks.arms = 'riss'; p.mods.badges.push('Riss-Narbe'); } },
  { id: 'wabe', level: 4, title: 'Waben-Mal (Brust)', desc: '-30% Partikelkosten · Preis: +0.25s Umschalt-Verzögerung.',
    apply: p => { p.mods.costMult *= 0.7; p.mods.stanceDelayAdd += 0.25; p.runMarks.chest = 'wabe'; p.mods.badges.push('Waben-Mal'); } },
  { id: 'leit', level: 2, title: 'Leit-Mal (Beine)', desc: '-40% Dash-Cooldown & sofortiger Wechsel · Preis: +20% Schaden kurz nach Dash.',
    apply: p => { p.mods.dashCdMult *= 0.6; p.mods.stanceDelayAdd = -0.5; p.mods.vulnAfterDash = true; p.runMarks.legs = 'leit'; p.mods.badges.push('Leit-Mal'); } }
];

// ---------- Lauf-Stand am Ruheort ----------
export function saveRun() {
  const p = state.player, st = state.story;
  if (!st) return;
  change(s => {
    s.run = {
      stage: p.stage, streak: st.streak, mods: JSON.parse(JSON.stringify(p.mods)), runMarks: { ...p.runMarks },
      maxPool: p.maxPool, hpExtra: p.maxHp - state.currentEval.hp - hpBonus(s.level),
      tattoos: [...st.tattoos], tattooedAt: st.tattooedAt, memory: { ...p.memory }
    };
  });
}

// Tod: Stufe und Tätowierungen sind weg, die Resonanz bleibt liegen (eine Chance)
export function die() {
  const p = state.player;
  return change(s => {
    s.orb = s.res > 0 ? { x: p.x, z: p.z, amount: s.res } : null;
    s.res = 0; s.run = null; s.echo = Math.max(s.echo, p.stage);
  });
}

export function newWorld(id) {
  writeSave(id, { ...loadSave(id), seed: null, point: 0, run: null, orb: null, echo: 0 });
}

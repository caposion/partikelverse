// Entdeckungsbuch: merkt sich über alle Charaktere, welche Fähigkeiten und Kombos gelungen sind
import { state } from '../state.js';
import { spawnFct, showToast } from '../ui/hud.js';

const KEY = 'partikel_buch_v1';
export const BOOK_MARKS = {
  arm: ['riss', 'lichtenberg', 'spiral', 'ring', 'wabe', 'leit', 'impuls'],
  chest: ['riss', 'lichtenberg', 'spiral', 'ring', 'wabe', 'leit'],
  legs: ['riss', 'lichtenberg', 'spiral', 'ring', 'wabe', 'leit', 'impuls']
};
export const ELEMENTS = {
  fire: ['Feuer', 'Flammenzungen'], electric: ['Blitz', 'Zickzack'], water: ['Wasser', 'Wellengang'], smoke: ['Rauch', 'Schwaden'],
  acoustic: ['Schall', 'Schallringe'], frost: ['Frost', 'Eissterne'], bio: ['Gewebe', 'Blattwerk'], mind: ['Signal', 'Strudel'],
  metal: ['Metall', 'Nieten'], crystal: ['Kristall', 'Facetten']
};
export const PAGE_SIZE = Object.values(BOOK_MARKS).reduce((n, list) => n + list.length, 0);
export const NEED_PATTERN = 6;                        // Einträge einer Seite für das Muster
export const COMBO_PATTERN = 25, COMBO_GLOW = 100;    // Kombos für die Sonder-Muster

let cache = null;
export function readBook() {
  if (cache) return cache;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* leeres Buch */ }
  return (cache = { found: saved?.found || {}, combos: saved?.combos || 0, feats: saved?.feats || {} });
}
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* nur für diese Sitzung */ } };

export const pageCount = elem => Object.keys(readBook().found).filter(k => k.startsWith(`${elem}|`)).length;
export const isFound = (elem, part, mark) => !!readBook().found[`${elem}|${part}|${mark}`];

// Freigeschaltete Stoffmuster für den Editor
export function unlockedPatterns() {
  const list = [];
  Object.entries(ELEMENTS).forEach(([elem, [, name]]) => {
    const n = pageCount(elem);
    if (n >= NEED_PATTERN) list.push([`e_${elem}`, name]);
    if (n >= PAGE_SIZE) list.push([`g_${elem}`, `${name} ✨`]);
  });
  const { combos } = readBook();
  if (combos >= COMBO_PATTERN) list.push(['e_kombo', 'Doppelschlag']);
  if (combos >= COMBO_GLOW) list.push(['g_kombo', 'Doppelschlag ✨']);
  return list;
}

// Im freien Training zählt nichts: dort kann man alles beliebig umstellen
const counts = () => state.gameMode !== 'train' && !state.intro && !!state.currentEval;

function reward(before) {
  const fresh = unlockedPatterns().slice().filter(([id]) => !before.includes(id));
  if (fresh.length) showToast(`📖 Neues Stoffmuster: ${fresh[0][1]} (im Editor unter „Muster“)`);
}

export function discover(part, mark, name) {
  const m = mark === 'waben' ? 'wabe' : mark;
  if (!counts() || !BOOK_MARKS[part]?.includes(m)) return;
  const book = readBook(), key = `${state.currentEval.t1.elem}|${part}|${m}`;
  if (book.found[key]) return;
  const before = unlockedPatterns().map(p => p[0]);
  book.found[key] = 1; write();
  spawnFct(`📖 Neu: ${name}`, state.player.x, 4.1, state.player.z, '#a7f3d0', 14);
  reward(before);
}

// Den Boss im Mini-Run mit Stufe 2 bezwungen: bleibt stehen, auch wenn der Charakter gelöscht wird
export function recordFeat(id, name) {
  const book = readBook();
  if (book.feats[id]) return false;
  book.feats[id] = name; write();
  return true;
}
export const feats = () => Object.values(readBook().feats);

export function countCombo() {
  if (!counts()) return;
  const before = unlockedPatterns().map(p => p[0]);
  readBook().combos++; write();
  reward(before);
}

// Boss-Trophäen: einmal verdient, für alle Charaktere wählbar. Reine Optik.
const KEY = 'partikel_trophies_v1';
export const TROPHIES = {
  schleuse: { name: 'Schleusenplatten', area: 5, slot: 'acc' },
  echo: { name: 'Echo-Visier', area: 10, slot: 'head' },
  riegel: { name: 'Riegelkern', area: 15, slot: 'acc' },
  mantel: { name: 'Truppmantel', area: 20, slot: 'acc' },
  asche: { name: 'Aschekapuze', area: 25, slot: 'head' },
  kranz: { name: 'Siegelkranz', area: 30, slot: 'acc' },
  // Sammelteile aus den Tiefen Zonen, in dieser Reihenfolge
  tiefenvisier: { name: 'Tiefen-Visier', deep: true, slot: 'head' },
  glutplatten: { name: 'Glutplatten', deep: true, slot: 'acc' },
  nachtmantel: { name: 'Nachtmantel', deep: true, slot: 'acc' }
};
let cache = null;

function read() {
  if (cache) return cache;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* noch keine */ }
  return (cache = Array.isArray(saved) ? saved : []);
}
export const hasTrophy = id => read().includes(id);
export function unlockTrophy(id) {
  if (hasTrophy(id)) return false;
  cache.push(id);
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* gilt dann nur für diese Sitzung */ }
  return true;
}
export function unlockDeep() {
  const next = Object.keys(TROPHIES).find(id => TROPHIES[id].deep && !hasTrophy(id));
  if (next) unlockTrophy(next);
  return next || null;
}

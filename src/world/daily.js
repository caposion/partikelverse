// Tagesarena: aus dem Datum berechnet, für alle dieselbe Arena und dieselben Gegner, ohne Server
import { mulberry32 } from '../data/dnaEngine.js';

const KEY = 'partikel_tagesarena_v1';
export const dailyKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dailyLabel = key => `${key.slice(8, 10)}.${key.slice(5, 7)}.`;

export function makeDaily(key = dailyKey()) {
  let seed = 2166136261;
  for (const c of `partikelverse ${key}`) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  return { key, seed: seed % 1e9, time: 0 };
}

// Gegnergruppen je Welle: [Art, Anzahl, Leben, klein]
const WAVES = [
  [[['breaker', 2, 190]], [['breaker', 5, 70, true], ['fluid', 1, 140]], [['fluid', 2, 140], ['breaker', 1, 200]]],
  [[['breaker', 1, 220], ['fluid', 2, 150]], [['breaker', 2, 210], ['ghost', 1, 150]], [['breaker', 6, 70, true], ['fluid', 2, 130]]],
  [[['ghost', 2, 140], ['breaker', 1, 240]], [['ghost', 1, 160], ['fluid', 2, 150], ['breaker', 1, 200]], [['breaker', 3, 190], ['ghost', 1, 160]]],
  [[['boss', 1, 620], ['fluid', 1, 150]], [['boss', 1, 600], ['ghost', 1, 140]], [['boss', 1, 580], ['breaker', 4, 70, true]]]
];

// Liefert die Gegner einer Welle als [Art, x, z, Leben, klein]
export function dailyWave(wave, seed) {
  const rng = mulberry32((seed + wave * 48611) >>> 0);
  const options = WAVES[Math.min(wave, WAVES.length) - 1];
  const group = options[Math.floor(rng() * options.length)];
  const spots = [-9, -6, -3, 0, 3, 6, 9].flatMap(x => [[x, -10], [x + 1, -13]]);
  return group.flatMap(([type, count, hp, small]) => Array.from({ length: count }, () => {
    const [x, z] = type === 'boss' ? [0, -11.5] : spots.splice(Math.floor(rng() * spots.length), 1)[0];
    return [type, x, z, hp, !!small];
  }));
}

export const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const bestToday = (key = dailyKey()) => all()[key] || null;

export function recordTime(key, time, name) {
  const list = all(), old = list[key];
  if (old && old.time <= time) return old;
  list[key] = { time, name };
  const keep = Object.fromEntries(Object.entries(list).sort().slice(-30));
  try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* nur für diese Sitzung */ }
  return list[key];
}

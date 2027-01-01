// Lernende Gegner: Das Spiel merkt sich je Charakter, wie du kämpfst. Ab Gebiet 31 reagieren die Gegner darauf.
import { state } from '../state.js';
import { save, change } from '../progress.js';

export const DEEP_FROM = 31;
const KEYS = ['light', 'heavy', 'parry', 'block', 'dodge', 'dash', 'hurt', 's0', 's1', 's2'];
let last = {};

// Neuere Gebiete zählen mehr als alte: so merkt es auch, wenn du dich umstellst
export function learnArea() {
  const m = state.player.memory || {};
  change(s => {
    const h = { ...s.habits };
    KEYS.forEach(k => {
      const fresh = (m[k] || 0) - (last[k] || 0);
      h[k] = Math.round(((h[k] || 0) * 0.8 + Math.max(0, fresh)) * 100) / 100;
    });
    s.habits = h;
  });
  last = { ...m };
}
export const markHabits = () => { last = { ...state.player.memory }; };

export function traitsFrom(h = {}) {
  const v = k => h[k] || 0, out = { feint: false, delay: false, stance: -1 };
  const defended = v('hurt') + v('parry') + v('block') + v('dodge');
  if (defended >= 12 && (v('parry') + v('block') * 0.6) / defended > 0.3) out.feint = true;
  const hits = v('light') + v('heavy');
  if ((defended >= 12 && v('dodge') / defended > 0.25) || (hits >= 30 && v('dash') / hits > 0.25)) out.delay = true;
  const stances = [v('s0'), v('s1'), v('s2')], sum = stances[0] + stances[1] + stances[2];
  const top = stances.indexOf(Math.max(...stances));
  if (sum >= 30 && stances[top] / sum > 0.6) out.stance = top;
  return out;
}

const STANCE = ['KERN', 'BALANCE', 'ÜBERZUG'];
export function describe(t) {
  const said = [];
  if (t.feint) said.push('du parierst gern');
  if (t.delay) said.push('du weichst viel aus');
  if (t.stance >= 0) said.push(`du bleibst in ${STANCE[t.stance]}`);
  return said.length ? `Die Stadt hat gelernt: ${said.join(', ')}.` : '';
}

export const learned = n => (n >= DEEP_FROM ? traitsFrom(save().habits) : null);

// Bleibst du in einer Haltung, kommen mehr Gegner, die sie nicht gut trifft.
// Haltung 0 trifft Panzer, 1 Schützen, 2 den Schwarm.
export function adaptPack(pack, t) {
  if (!t || t.stance < 0) return pack;
  const out = { ...pack }, from = ['breaker', 'spit', 'small'][t.stance];
  const to = [['spit', 'small'], ['breaker', 'small'], ['breaker', 'spit']][t.stance];
  const move = Math.floor((out[from] || 0) * 0.6);
  out[from] = (out[from] || 0) - move;
  for (let i = 0; i < move; i++) out[to[i % 2]] = (out[to[i % 2]] || 0) + 1;
  return out;
}

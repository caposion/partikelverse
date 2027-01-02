// Partikel-Gedächtnis: merkt sich den Spielstil und bietet passende organische Prägungen an (ohne Malus)
import { state } from '../state.js';

export function note(key, n = 1) {
  const m = state.player.memory;
  m[key] = (m[key] || 0) + n;
}

const STYLES = [
  { id: 'parade', key: 'parry', weight: 3, title: 'Kristall-Reflex', seen: n => `${n}× pariert`,
    desc: 'Paradefenster +40 %, Parade gibt mehr Partikel zurück.', apply: p => { p.mods.blockMult += 0.4; p.mods.parryBonus += 12; } },
  { id: 'block', key: 'block', weight: 2, title: 'Standfeste Struktur', seen: n => `${n}× geblockt`,
    desc: 'Blocken kostet 40 % weniger Partikel.', apply: p => { p.mods.blockCost *= 0.6; } },
  { id: 'dodge', key: 'dash', weight: 1.2, title: 'Leit-Jäger', seen: (n, m) => `${n}× Dash, ${m.dodge || 0}× knapp ausgewichen`,
    desc: 'Dash kostet 35 % weniger Partikel und lädt 20 % schneller.', apply: p => { p.mods.dashCost *= 0.65; p.mods.dashCdMult *= 0.8; } },
  { id: 'heavy', key: 'heavy', weight: 1.6, title: 'Wucht-Prägung', seen: n => `${n} schwere Treffer`,
    desc: 'Schwere Schläge +30 % Schaden und schneller geladen.', apply: p => { p.mods.heavyMult += 0.3; p.mods.chargeMs = Math.max(220, p.mods.chargeMs - 140); } },
  { id: 'flow', key: 'light', weight: 0.6, title: 'Klingenfluss', seen: n => `${n} schnelle Treffer`,
    desc: 'Leichte Schläge kosten 30 % weniger, der dritte Schlag trifft härter.', apply: p => { p.mods.lightCost *= 0.7; p.mods.finisherMult += 0.4; } },
  { id: 'hunter', key: 'opening', weight: 2, title: 'Jäger-Instinkt', seen: n => `${n}× Flanke oder Konter`,
    desc: 'Flanken- und Kontertreffer machen deutlich mehr Schaden.', apply: p => { p.mods.counterBonus += 0.35; } },
  { id: 'recall', key: 'construct', weight: 1.8, title: 'Rückfluss-Meister', seen: (n, m) => `${n}× Konstrukt, ${m.recycle || 0}× Recycling`,
    desc: 'Konstrukte kosten 30 % weniger, sie treffen 50 % härter.', apply: p => { p.mods.constructCost *= 0.7; p.mods.recallMult += 0.5; } },
  { id: 'env', key: 'env', weight: 2.5, title: 'Umwelt-Katalysator', seen: n => `${n}× Umwelt genutzt`,
    desc: 'Strom- und Trafo-Treffer +50 % Schaden.', apply: p => { p.mods.envMult += 0.5; } }
];

STYLES.push(
  { id: 'cauter', key: 'hurt', weight: 0.9, when: c => c.t1 === 'feuer', title: 'Kauterisier-Heiler', seen: n => `${n}× getroffen`,
    desc: 'Schwere Treffer brennen deine Wunden aus: +6 HP.', apply: p => { p.mods.cauter = (p.mods.cauter || 0) + 6; } },
  { id: 'tissue', key: 'light', weight: 0.9, when: c => c.t1 === 'gewebe' || c.t2 === 'gewebe', title: 'Gewebe-Schläger', seen: n => `${n} Nahkampftreffer`,
    desc: 'Jeder dritte Schlag heilt 5 HP und trifft härter.', apply: p => { p.mods.tissue = (p.mods.tissue || 0) + 5; p.mods.finisherMult += 0.25; } }
);

const BASE = { id: 'tough', title: 'Narbengewebe', desc: '+25 maximale HP.', apply: p => { p.maxHp += 25; p.hp += 25; } };

// Die drei Stile, die du am stärksten gezeigt hast
export function praegungChoices() {
  const p = state.player, m = { ...p.memory, env: p.stats.env };
  const ranked = STYLES.filter(s => m[s.key] > 0 && (!s.when || s.when(state.currentEval.raw)))
    .sort((a, b) => m[b.key] * b.weight - m[a.key] * a.weight)
    .slice(0, 3)
    .map(s => ({ ...s, why: `Weil du so kämpfst: ${s.seen(m[s.key], m)}` }));
  // Zu wenig gesehen? Narbengewebe höchstens einmal, sonst die Grundlagen jedes Kämpfers
  if (ranked.length < 2 && !p.mods.badges.includes(BASE.title)) ranked.push({ ...BASE, why: 'Noch wenig Spielstil erkennbar' });
  for (const id of ['flow', 'heavy']) if (ranked.length < 2 && !ranked.some(r => r.id === id)) ranked.push({ ...STYLES.find(s => s.id === id), why: 'Noch wenig Spielstil erkennbar' });
  return ranked.map((s, i) => {
    const level = p.mods.badges.filter(b => b.startsWith(s.title)).length;
    return { title: level ? `${s.title} ${'I'.repeat(level + 1)}` : s.title, desc: s.desc, why: s.why,
      apply: () => { s.apply(p); p.mods.badges.push(s.title); } };
  });
}

// Der Körper vergisst nicht: nach einem Tod gelten die gewählten Prägungen wieder
export function restorePraegungen(titles = []) {
  titles.forEach(t => { const s = [BASE, ...STYLES].find(x => x.title === t); if (s) { s.apply(state.player); state.player.mods.badges.push(t); } });
}
// Früher gab es nach einem Tod zweimal Narbengewebe ohne echte Wahl. Das wird einmalig zurückgenommen, sobald der Spielstil bekannt ist
export function undoDoubleScar() {
  const p = state.player, scars = p.mods.badges.filter(b => b === BASE.title).length;
  if (scars < 2 || STYLES.filter(s => p.memory[s.key] > 0).length < 2) return false;
  p.mods.badges = p.mods.badges.filter(b => b !== BASE.title);
  p.maxHp -= 25 * scars; p.hp = Math.min(p.hp, p.maxHp);
  return true;
}

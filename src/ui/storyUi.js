// Comic-Karte am oberen Rand. Vor Bossen wird abgedunkelt und kurz angehalten.
import { state } from '../state.js';
import { save, change } from '../progress.js';
import { SPEAKERS, MILESTONES, REACTIONS, TWIST, actFor, bossName } from '../data/storyData.js';

let timer = 0, paused = false;
const el = () => document.getElementById('vignette');
const mem = () => ({ seen: [], pool: [], ...save().story });
const keep = fn => change(s => { const st = { seen: [], pool: [], ...s.story }; fn(st); s.story = st; });

export function hideStory() {
  clearTimeout(timer);
  const box = el();
  if (box) box.className = 'hidden';
  if (paused && state.gameState === 'story') state.gameState = 'playing';
  paused = false;
}

function card(head, [who, text], hint, boss) {
  hideStory();
  const box = el();
  if (!box) return;
  const [name, color] = SPEAKERS[who];
  box.innerHTML = `<div class="vg-card" style="--who:${color}">
    <div class="vg-head">${head}${boss ? '<span class="vg-boss">BOSS</span>' : ''}</div>
    <div class="vg-text"><b>${name}</b> ${text}</div>
    ${hint ? `<div class="vg-hint">${hint}</div>` : ''}</div>`;
  box.className = boss ? 'vg-dim' : '';
  box.onclick = e => { e.stopPropagation(); hideStory(); };
  if (boss && state.gameState === 'playing') { paused = true; state.gameState = 'story'; state.chargeStart = 0; }
  // Lange Sätze bleiben länger stehen
  timer = setTimeout(hideStory, Math.min(8000, 3000 + text.length * 40));
}

// Welche Stimme passt gerade? Meilenstein vor Ereignis vor Stimmung.
export function pickLine(n, boss, m, hasOrb, rng = Math.random) {
  const tries = boss && m.bossTry?.n === n ? m.bossTry.count : 0;
  if (MILESTONES[n] && !m.seen.includes(n)) return { line: MILESTONES[n], seen: n };
  if (m.died && hasOrb) return { line: REACTIONS.orb, used: ['died', 'inkLost'] };
  if (tries > 0) return { line: REACTIONS.retry, used: ['died'] };
  for (const key of ['inkLost', 'died', 'symbiose', 'inked', 'marked']) if (m[key]) return { line: REACTIONS[key], used: key === 'inkLost' ? [key, 'died'] : [key] };
  const pool = actFor(n).pool;
  let open = pool.filter(l => !m.pool.includes(l[1]));
  const reset = !open.length;
  if (reset) open = pool;
  const line = open[Math.floor(rng() * open.length)];
  return { line, pooled: line[1], reset: reset ? pool.map(l => l[1]) : null };
}

export function areaStory(n, boss, count) {
  const m = mem(), act = actFor(n), pick = pickLine(n, boss, m, !!save().orb);
  keep(st => {
    if (pick.seen) st.seen.push(pick.seen);
    (pick.used || []).forEach(k => { st[k] = false; });
    if (pick.reset) st.pool = st.pool.filter(t => !pick.reset.includes(t));
    if (pick.pooled) st.pool.push(pick.pooled);
    if (boss) st.bossTry = { n, count: m.bossTry?.n === n ? m.bossTry.count + 1 : 1 };
  });
  const hint = boss ? bossName(n) : `${act.hint} · ${count} Gegner`;
  card(`GEBIET ${n} · ${act.place.toUpperCase()}`, pick.line, hint, boss);
}

// Halbzeit: nach dem Fall des Riegels kommt das Signal durch
export function twistStory() {
  if (mem().seen.includes('twist')) return;
  keep(st => { st.seen.push('twist'); });
  card('FUNK · NEUES SIGNAL', TWIST, 'Von jenseits der Hochbrücke', false);
}

export const noteStory = key => keep(st => { st[key] = true; });

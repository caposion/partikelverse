// Comic-Karte am oberen Rand. Vor Bossen wird abgedunkelt und kurz angehalten.
import { state } from '../state.js';
import { save, change } from '../progress.js';
import { SPEAKERS, MILESTONES, REACTIONS, TWIST, KAL_FREE, ENDING, actFor, bossName, portrait, restLine, FRAGMENTS, BOSS_TIPS, KAL_HELP, bossKind, placeOf, ACTS, GATES } from '../data/storyData.js';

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

const face = who => (portrait(who) ? `<img class="vg-face" src="${portrait(who)}" alt="" onerror="this.remove()">` : '');

function card(head, [who, text], hint, boss) {
  hideStory();
  const box = el();
  if (!box) return;
  const [name, color] = SPEAKERS[who], voice = who === 'akarin' || who === 'kal';
  box.innerHTML = `<div class="vg-card" style="--who:${color}">
    <div class="vg-head">${head}${boss ? '<span class="vg-boss">BOSS</span>' : ''}</div>
    <div class="vg-body">${face(who)}<div><div class="vg-text"><b>${voice ? 'Echo · ' : ''}${name}</b> ${text}</div>
    ${hint ? `<div class="vg-hint">${hint}</div>` : ''}</div></div></div>`;
  box.className = boss ? 'vg-dim' : 'vg-small';
  box.onclick = e => { e.stopPropagation(); hideStory(); };
  if (boss && state.gameState === 'playing') { paused = true; state.gameState = 'story'; state.chargeStart = 0; }
  // Lange Sätze bleiben länger stehen
  timer = setTimeout(hideStory, boss ? 7000 : Math.min(5000, 2000 + text.length * 32));
}

// Welche Stimme passt gerade? Meilenstein vor Ereignis vor Stimmung.
export function pickLine(n, boss, m, hasOrb, rng = Math.random) {
  const tries = boss && m.bossTry?.n === n ? m.bossTry.count : 0;
  const place = placeOf(n);
  if (MILESTONES[place] && !m.seen.includes(place)) return { line: MILESTONES[place], seen: place };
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
  // Nur beim Boss eine dritte Zeile: die Karte soll klein bleiben
  const hint = boss ? [bossName(n), BOSS_TIPS[bossKind(n)]].filter(Boolean).join(' — ') : '';
  card(`GEBIET ${n} · ${act.place.toUpperCase()}`, pick.line, hint, boss);
}

// Wird man getroffen, verschwindet die kleine Karte sofort
export const clearSmallStory = () => { if (el()?.className === 'vg-small') hideStory(); };

// Im Endkampf meldet sich Kal
export const kalHelp = i => card('FUNK · KAL', KAL_HELP[i], '', false);

// An einem der zwei Tore: wohin geht es hier?
export const gateStory = act => card(`WEG · ${ACTS[act].place.toUpperCase()}`, GATES[act][0], `Spur: ${GATES[act][1]}`, false);

// Ein früherer Charakter überfällt dich
export const raidStory = (name, own) => card('ÜBERFALL', ['lana', `Da ist noch jemand! <b>${String(name).replace(/[<&]/g, '')}</b> hat deine Spur gefunden.`],
  `${own ? 'Ein früherer Charakter von dir' : 'Ein Fremder'} · Ein Sieg bringt viel Erfahrung`, false);

// Halbzeit: nach dem dritten Boss kommt das Signal durch
export function twistStory() {
  if (mem().seen.includes('twist')) return;
  keep(st => { st.seen.push('twist'); });
  card('FUNK · NEUES SIGNAL', TWIST, 'Aus der Mitte der Stadt', false);
}

export function kalStory() {
  if (mem().seen.includes('kal')) return;
  keep(st => { st.seen.push('kal'); });
  card('ECHO · KAL', KAL_FREE, '', false);
}

// Nach dem Siegel: erst Kal, dann Lana
export function endStory() {
  if (mem().seen.includes('ende')) return;
  keep(st => { st.seen.push('ende'); });
  card('NULLPUNKT · STILLE', ENDING[0], '', false);
  setTimeout(() => card('FUNK', ENDING[1], '', false), 5500);
}

export const noteStory = key => keep(st => { st[key] = true; });

// Sprechblase unter den Reitern am Ruheort
export function restTalk(tab, ctx) {
  const box = document.getElementById('restTalk');
  if (!box) return;
  const [who, text] = restLine(tab, { ...ctx, m: save().story || {} });
  const [name, color] = SPEAKERS[who];
  box.style.setProperty?.('--who', color);
  box.innerHTML = `${face(who)}<div><b>${name}</b> ${text}</div>`;
}

// Archiv der Funk-Fragmente
export function refreshArchiveButton() {
  const btn = document.getElementById('btnArchive');
  if (!btn) return;
  btn.textContent = `Archiv (${(save().story?.fragments || []).length}/${FRAGMENTS.length})`;
  btn.onclick = openArchive;
}

export function openArchive() {
  const box = document.getElementById('archive'), found = save().story?.fragments || [];
  const entry = f => found.includes(f.id)
    ? `<article style="--who:${SPEAKERS[f.who][1]}">${face(f.who)}<div><h3>${f.title}</h3>${f.lines.map(l => `<p>${l}</p>`).join('')}</div></article>`
    : `<article class="arc-missing"><div><h3>Fragment ${f.id}</h3><p>Noch verschollen · ${ACTS[Math.floor((f.area - 1) / 5)].place}${f.area % 5 === 0 ? ' (Boss)' : ''}</p></div></article>`;
  box.innerHTML = `<div class="arc-sheet"><header><b>Funk-Archiv ${found.length}/${FRAGMENTS.length}</b><button id="btnArchiveClose">Schließen</button></header>
    <div class="arc-list">${FRAGMENTS.map(entry).join('')}<div class="arc-note">Verpasste Fragmente holst du dir in den Tiefen Zonen von den Bossen.</div></div></div>`;
  box.className = '';
  document.getElementById('btnArchiveClose').onclick = () => { box.className = 'hidden'; };
}
export const closeArchive = () => { const box = document.getElementById('archive'); if (box) box.className = 'hidden'; };

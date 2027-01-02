// Ruheort: heilen, Level aufsteigen, Tätowierer, neues Mal
import { state } from '../state.js';
import { getCharById, MARK_NAMES, ZONES } from '../data/universeData.js';
import {
  save, levelUp, levelCost, MAX_LEVEL, slotsFor, nextSlotAt, markCount, storyChar,
  openZones, addMark, NEW_MARKS, INKS, INK_ZONES, saveRun, hpBonus, inkCost, change, sleepingCount, inkBlock } from '../progress.js';
import { noteStory, restTalk, refreshArchiveButton, closeArchive } from './storyUi.js';
import { syncMarks } from '../combat/marks.js';
import { loadPlayerModel } from '../world/characterMesh.js';
import { sfx, updateHud, showToast } from './hud.js';
import { renderInkPicker, setInk, inkZone, chooseInkZone } from './inkPicker.js';
import { rankInfo } from '../data/ranks.js';
import { HELPER } from '../combat/strikeMarks.js';
import { helperInfo } from '../data/armMoves.js';
import { chestInfo } from '../data/chestMoves.js';
import { syncStageVisuals } from '../combat/evolution.js';
import { bodyHtml } from './bodyOverview.js';
import { showFigure, resetFigure, setFree, figureZone } from './restFigure.js';

const el = id => document.getElementById(id);
let markZone = null; // freies Körperteil, für das gerade Male zur Wahl stehen

let tab = 'level', savedAt = '';

const talk = () => {
  const s = save();
  restTalk(tab, { point: s.point, level: s.level, canLevel: s.level < MAX_LEVEL && s.res >= levelCost(s.level) });
};

// Aufteilung des Ruheorts: Funkspruch scrollt mit, das Archiv liegt beim Speichern
function arrange() {
  const scroll = el('restPanel-level').parentElement;
  if (!scroll || scroll.id === 'restScroll') return;
  scroll.id = 'restScroll';
  scroll.prepend(el('restTalk'));
  el('restPanel-save').appendChild(el('btnArchive'));
}

function showTab(id) {
  tab = id;
  talk();
  const scroll = el('restScroll');
  if (scroll) scroll.scrollTop = 0;
  ['level', 'tattoo', 'mark', 'save'].forEach(t => {
    el(`restPanel-${t}`).classList.toggle('hidden', t !== id);
    el(`restTab-${t}`).classList.toggle('bg-amber-500', t === id);
    el(`restTab-${t}`).style.backgroundColor = t === id ? '#f59e0b' : ''; // sonst gewinnt das Grau und die Schrift ist unlesbar
    el(`restTab-${t}`).classList.toggle('text-slate-950', t === id);
  });
  // Tätowierer beginnt bei einer Stelle, an der es auch etwas zu ändern gibt
  if (id === 'tattoo') {
    const ch = getCharById(state.selectedCharId);
    if (inkBlock(ch, inkZone())) chooseInkZone(Object.keys(INK_ZONES).find(z => !inkBlock(ch, z)) || inkZone());
  }
  // Bei der Figur rückt der Funkspruch ans Ende, damit Name und Wirkung sichtbar bleiben
  const words = el('restTalk');
  if (scroll && words) scroll[id === 'mark' || id === 'tattoo' ? 'append' : 'prepend']?.(words);
  placeFigure();
  if (id === 'mark') renderMarks();
  if (id === 'tattoo') renderTattoo();
}

// Bei Malen und Tätowierer steht die Figur oben; ohne 3D bleibt die Textliste
let figureOk = false;
const toInk = z => (z === 'torso' ? 'chest' : z);
const toBody = z => (z === 'chest' ? 'torso' : z);

function placeFigure() {
  if (tab !== 'mark' && tab !== 'tattoo') return;
  const host = el(`restPanel-${tab}`), ink = tab === 'tattoo';
  setFree(freeZones(getCharById(state.selectedCharId)));
  const ok = showFigure(host, zone => {
    if (ink) { if (zone) { chooseInkZone(toInk(zone)); render(); } return; }
    // Ein angetipptes freies Körperteil wählt gleich die passenden Male aus
    // Die Auswahl gibt es nur oben an der Figur; darunter stehen die Male für dieses Körperteil
    renderMarks();
  }, () => render(), ink ? 'ink' : 'rank', ink ? toBody(inkZone()) : null);
  figureOk = ok;
  if (ok || !host?.prepend) return;
  let box = el(`restBody-${tab}`);
  if (!box) { box = document.createElement('details'); box.id = `restBody-${tab}`; box.className = 'body-box'; box.open = tab === 'mark'; host.prepend(box); }
  box.innerHTML = `<summary>Was habe ich?</summary><div class="body-list">${bodyHtml()}</div>`;
}

export function openRest(start = 'level') {
  const p = state.player;
  state.gameState = 'upgrade';
  state.chargeStart = 0; state.aimHold = false; state.buffered = null;
  p.hp = p.maxHp; p.pool = p.maxPool;
  savedAt = '';
  resetFigure();
  arrange();
  refreshArchiveButton();
  saveRun();
  render();
  // Ohne freigeschaltete Tätowierung gibt es dort noch nichts zu tun
  showTab(start === 'tattoo' && Object.values(INKS).some(i => i.level <= save().level) ? 'tattoo' : 'level');
  el('restOverlay').classList.remove('hidden');
  el('btnRestClose').onclick = closeRest;
  ['level', 'tattoo', 'mark', 'save'].forEach(t => { el(`restTab-${t}`).onclick = () => { sfx.ui(); showTab(t); }; });
  el('btnSaveNow').onclick = () => {
    saveRun();
    const now = new Date();
    savedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    sfx.parry(); render();
  };
}

export function closeRest() {
  closeArchive();
  state.story.res = save().res;
  saveRun();
  el('restOverlay').classList.add('hidden');
  state.gameState = 'playing';
  updateHud();
}

// Male neu verrechnen; ändert sich dadurch die Waffenform, wird die Figur neu gebaut
export function refreshBody() {
  const p = state.player;
  if (syncMarks()) {
    loadPlayerModel(state.currentEval);
    document.getElementById('lblLmb').textContent = state.currentEval.lmbName;
  }
  if (p.model) p.model.applyMarkVisuals(p.runMarks, p.ink);
  syncStageVisuals();
}

const card = (id, title, desc) => `
  <button data-pick="${id}" class="text-left rounded-xl p-2.5 bg-slate-900/90 border border-amber-500/40 hover:border-amber-300 transition">
    <div class="text-xs font-black text-white">${title}</div>
    <div class="text-[10.5px] text-slate-300 mt-0.5">${desc}</div>
  </button>`;

// Tätowierer: ändern, eine Tätowierung je Ruheort
function renderTattoo() {
  const s = save(), st = state.story, p = state.player, ch = getCharById(state.selectedCharId);
  const cost = s.freeInk ? 0 : inkCost(st.inkCount || 0);
  const closed = st.tattooedAt === s.point ? 'Für diesen Ruheort bist du fertig.'
    : !Object.values(INKS).some(i => i.level <= s.level) ? 'Die erste Tätowierung gibt es ab Charakter-Level 2.' : '';
  renderInkPicker(el('restTattoos'), s.level, (zone, mark) => {
    if (save().res < cost) return;
    const gift = save().freeInk;
    st.res = change(x => { x.res -= cost; x.freeInk = false; }).res;
    // Das geschenkte Tattoo macht die folgenden nicht teurer
    setInk(p, zone, mark); noteStory('inked'); st.tattooedAt = s.point; st.inkCount = (st.inkCount || 0) + (gift ? 0 : 1);
    refreshBody(); saveRun();
    sfx.parry(); showToast(`Gestochen: ${INKS[mark].title} (${INK_ZONES[zone]})`); render();
  }, { cost, res: s.res }, zone => inkBlock(ch, zone), { bare: figureOk, closed });
}

function render() {
  const s = save(), st = state.story, p = state.player, ch = getCharById(state.selectedCharId);
  state.story.res = s.res;
  const cost = levelCost(s.level), slots = slotsFor(s.level), used = markCount(storyChar(ch).zones);
  el('restStats').textContent = `Charakter-Level ${s.level} · ✦ ${s.res} Resonanz · Male ${used}/${slots}${sleepingCount(ch) ? ` (${sleepingCount(ch)} schläft noch)` : ''}`;
  el('restSaveInfo').textContent = `${savedAt ? `Gespeichert um ${savedAt}. ` : ''}Stand: Gebiet ${s.point}, Stufe ${p.stage}, Level ${s.level}, ✦ ${s.res}${p.mods.badges.length ? `, ${p.mods.badges.join(', ')}` : ''}${Object.entries(p.ink || {}).map(([z, m]) => `, ${INKS[m].title} (${INK_ZONES[z]})`).join('')}.`;

  const up = el('btnLevelUp');
  up.textContent = s.level >= MAX_LEVEL ? 'Höchstes Level' : `Level ${s.level + 1} für ✦ ${cost}`;
  up.disabled = s.level >= MAX_LEVEL || s.res < cost;
  up.style.opacity = up.disabled ? '0.45' : '1';
  up.onclick = () => {
    if (!levelUp()) return;
    p.maxHp += 5; p.hp = p.maxHp; saveRun();
    sfx.levelUp(); render(); talk();
  };
  const next = nextSlotAt(s.level), unlock = Object.values(INKS).find(i => i.level > s.level);
  el('restNext').textContent = [`Jedes Level: +5 Leben (jetzt +${hpBonus(s.level)})`,
    next ? `neues Mal ab Level ${next}` : '', unlock ? `${unlock.title}-Tattoo ab Level ${unlock.level}` : ''].filter(Boolean).join(' · ');

  const zones = freeZones(ch);
  // Punkt am Reiter: hier gibt es gerade etwas zu tun
  const used2 = st.tattooedAt === s.point, free = Object.values(INKS).some(i => i.level <= s.level);
  const rankable = ['head', 'torso', 'rightArm', 'leftArm', 'legs'].some(z => { const i = rankInfo(z); return i?.next && !i.block; });
  const todo = { level: !up.disabled, tattoo: !used2 && free && Object.keys(INK_ZONES).some(z => !inkBlock(ch, z)) && s.res >= (s.freeInk ? 0 : inkCost(st.inkCount || 0)), mark: zones.length > 0 || rankable, save: false };
  const names = { level: 'Aufsteigen', tattoo: 'Tätowieren', mark: 'Male', save: 'Speichern' };
  Object.keys(names).forEach(t => { el(`restTab-${t}`).textContent = todo[t] ? `${names[t]} •` : names[t]; });
  placeFigure();
  renderTattoo();
  renderMarks();
}

// Eine alte Tätowierung würde das neue Mal verdecken
const freeZones = ch => openZones(ch).filter(z => !state.player.ink?.[z === 'torso' ? 'chest' : z]);

function renderMarks() {
  const ch = getCharById(state.selectedCharId), s = save();
  const slots = slotsFor(s.level), used = markCount(storyChar(ch).zones);
  if (figureOk) markZone = figureZone();
  const zones = freeZones(ch);
  el('restMarkNone').textContent = zones.length ? (figureOk && !zones.includes(markZone) ? 'Platz für ein neues Mal: tippe oben auf ein freies Körperteil.' : '') : used >= slots
    ? (nextSlotAt(s.level) ? `Alle Plätze belegt. Der nächste kommt mit Level ${nextSlotAt(s.level)}.` : 'Alle Plätze belegt.')
    : 'Keine freie Körperstelle mehr.';
  // Ohne 3D-Figur wählt man das Körperteil hier unten
  if (!figureOk && !zones.includes(markZone)) markZone = zones[0];
  const open = zones.includes(markZone);
  const chips = zones.map(z => `<button data-markzone="${z}" class="rounded-lg px-2 py-1.5 text-[11px] font-black text-white border ${z === markZone ? 'bg-amber-500/25 border-amber-300' : 'bg-slate-900/80 border-slate-700'}">${ZONES[z]}</button>`).join('');
  const hint = markZone === 'leftArm' && ch.gen >= 4 ? '<div class="text-[10.5px] text-amber-200">Mit einem Mal am linken Arm kostet Blocken nicht mehr 20 % weniger.</div>' : '';
  const label = (z, m, text) => (z === 'torso' && chestInfo(m, state.currentEval.t1.elem) ? `${chestInfo(m, state.currentEval.t1.elem)[0]}: ${chestInfo(m, state.currentEval.t1.elem)[1]}` : z === 'leftArm' && ch.gen >= 4 && HELPER[m] ? `${helperInfo(m, state.currentEval.t1.elem)[0]}: ${helperInfo(m, state.currentEval.t1.elem)[1]} (ab Stufe 2)` : text);
  el('restMarks').innerHTML = !open ? '' : `${figureOk ? `<div class="text-[12px] font-black text-amber-200">Neues Mal: ${ZONES[markZone]}</div>` : `<div class="flex flex-wrap gap-1">${chips}</div>`}${hint}`
    + NEW_MARKS[markZone].map(([m, text]) => card(`${markZone}:${m}`, figureOk ? MARK_NAMES[m] : `${ZONES[markZone]}: ${MARK_NAMES[m]}`, label(markZone, m, text))).join('');
  el('restMarks').querySelectorAll('[data-markzone]').forEach(b => { b.onclick = () => { markZone = b.dataset.markzone; sfx.ui(); render(); }; });
  el('restMarks').querySelectorAll('[data-pick]').forEach(b => {
    b.onclick = () => {
      const [z, m] = b.dataset.pick.split(':');
      addMark(z, m); noteStory('marked'); refreshBody(); saveRun();
      sfx.levelUp(); showToast(`${MARK_NAMES[m]} bleibt für immer`); render();
    };
  });
}

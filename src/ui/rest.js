// Ruheort: heilen, Level aufsteigen, Tätowierer, neues Mal
import { state } from '../state.js';
import { getCharById, MARK_NAMES, ZONES } from '../data/universeData.js';
import {
  save, levelUp, levelCost, MAX_LEVEL, slotsFor, nextSlotAt, markCount, storyChar,
  openZones, addMark, NEW_MARKS, INKS, INK_ZONES, saveRun, hpBonus, inkCost, change, sleepingCount } from '../progress.js';
import { syncMarks } from '../combat/marks.js';
import { loadPlayerModel } from '../world/characterMesh.js';
import { sfx, updateHud, showToast } from './hud.js';
import { renderInkPicker, setInk } from './inkPicker.js';
import { syncStageVisuals } from '../combat/evolution.js';

const el = id => document.getElementById(id);

let tab = 'level', savedAt = '';

function showTab(id) {
  tab = id;
  ['level', 'tattoo', 'mark', 'save'].forEach(t => {
    el(`restPanel-${t}`).classList.toggle('hidden', t !== id);
    el(`restTab-${t}`).classList.toggle('bg-amber-500', t === id);
    el(`restTab-${t}`).classList.toggle('text-slate-950', t === id);
  });
}

export function openRest() {
  const p = state.player;
  state.gameState = 'upgrade';
  state.chargeStart = 0; state.aimHold = false; state.buffered = null;
  p.hp = p.maxHp; p.pool = p.maxPool;
  savedAt = '';
  saveRun();
  render();
  showTab('level');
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
    sfx.levelUp(); render();
  };
  const next = nextSlotAt(s.level), unlock = Object.values(INKS).find(i => i.level > s.level);
  el('restNext').textContent = [`Jedes Level: +5 Leben (jetzt +${hpBonus(s.level)})`,
    next ? `neues Mal ab Level ${next}` : '', unlock ? `${unlock.title}-Tattoo ab Level ${unlock.level}` : ''].filter(Boolean).join(' · ');

  // Tätowierer: eine Tätowierung je Ruheort
  const free = Object.values(INKS).some(i => i.level <= s.level);
  const used2 = st.tattooedAt === s.point;
  if (used2) el('restTattoos').innerHTML = '<div class="text-[11px] text-slate-400">Für diesen Ruheort bist du fertig.</div>';
  else if (!free) el('restTattoos').innerHTML = '<div class="text-[11px] text-slate-400">Die erste Tätowierung gibt es ab Charakter-Level 2.</div>';
  else {
    const cost = inkCost(st.inkCount || 0);
    renderInkPicker(el('restTattoos'), s.level, (zone, mark) => {
      if (save().res < cost) return;
      st.res = change(x => { x.res -= cost; }).res;
      setInk(p, zone, mark); st.tattooedAt = s.point; st.inkCount = (st.inkCount || 0) + 1;
      refreshBody(); saveRun();
      sfx.parry(); showToast(`Gestochen: ${INKS[mark].title} (${INK_ZONES[zone]})`); render();
    }, { cost, res: s.res });
  }

  const zones = openZones(ch);
  el('restMarkNone').textContent = zones.length ? '' : used >= slots
    ? (nextSlotAt(s.level) ? `Alle Plätze belegt. Der nächste kommt mit Level ${nextSlotAt(s.level)}.` : 'Alle Plätze belegt.')
    : 'Keine freie Körperstelle mehr.';
  // Punkt am Reiter: hier gibt es gerade etwas zu tun
  const todo = { level: !up.disabled, tattoo: !used2 && free && s.res >= inkCost(st.inkCount || 0), mark: zones.length > 0, save: false };
  const names = { level: 'Aufsteigen', tattoo: 'Tätowieren', mark: 'Male', save: 'Speichern' };
  Object.keys(names).forEach(t => { el(`restTab-${t}`).textContent = todo[t] ? `${names[t]} •` : names[t]; });
  el('restMarks').innerHTML = zones.flatMap(z => NEW_MARKS[z].map(([m, label]) => card(`${z}:${m}`, `${ZONES[z]}: ${MARK_NAMES[m]}`, label))).join('');
  el('restMarks').querySelectorAll('[data-pick]').forEach(b => {
    b.onclick = () => {
      const [z, m] = b.dataset.pick.split(':');
      addMark(z, m); refreshBody(); saveRun();
      sfx.levelUp(); showToast(`${MARK_NAMES[m]} bleibt für immer`); render();
    };
  });
}

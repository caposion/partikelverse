// Eigenes HUD: Sticks am Finger und Knöpfe frei verschieben. Gespeichert im Browser, getrennt für Hoch- und Querformat
import { state } from '../state.js';
import { showToast } from './hud.js';

const KEY = 'partikelverse_hud';
const IDS = ['moveJoyBase', 'aimJoyBase', 'mobStanceBtn', 'mobSymBtn', 'mobArmBtn', 'mobBlockBtn', 'mobRecBtn', 'mobDashBtn', 'mobRmbBtn'];
const el = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const orientation = () => (window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape');

export const hudPrefs = { float: true };
let saved = {}, draft = null, drag = null, back = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (data && typeof data === 'object') saved = data;
  } catch (e) {}
  hudPrefs.float = saved.float !== false;
}

function store() {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) { return false; }
}

// Ein Knopf an seinem gespeicherten Platz (Mitte als Anteil des Bildschirms), sonst an seinem Standardplatz
function place(node, pos) {
  if (!pos) { Object.assign(node.style, { position: '', left: '', top: '', margin: '', translate: '' }); return; }
  Object.assign(node.style, { position: 'fixed', left: `${pos[0] * 100}%`, top: `${pos[1] * 100}%`, margin: '0', translate: '-50% -50%' });
}

export function applyHudLayout() {
  const layout = draft || saved[orientation()] || {};
  IDS.forEach(id => place(el(id), layout[id]));
  el('mobileControls').classList.toggle('float', hudPrefs.float);
}

// Aktuelle Plätze ablesen, damit beim Verschieben nichts nachrutscht
function measure() {
  const out = {};
  IDS.forEach(id => {
    const r = el(id).getBoundingClientRect();
    out[id] = [(r.left + r.width / 2) / window.innerWidth, (r.top + r.height / 2) / window.innerHeight];
  });
  return out;
}

function openEdit() {
  if (state.gameState !== 'playing') return;
  state.gameState = 'hudedit'; // Spiel pausiert
  state.chargeStart = 0; state.aimHold = false; state.joyMove.active = false; state.joyAim.active = false; state.player.blocking = false;
  const sym = el('mobSymBtn');
  back = { float: hudPrefs.float, sym: sym.style.display };
  sym.style.display = ''; // auch schon vor Stufe 4 verschiebbar
  el('moveJoyBase').style.transform = ''; el('aimJoyBase').style.transform = '';
  applyHudLayout();
  draft = measure();
  applyHudLayout();
  el('hudFloat').checked = hudPrefs.float;
  el('mobileControls').classList.add('editing');
  el('hudEditBar').classList.remove('hidden');
  el('hudTop').classList.add('hidden');
}

function closeEdit() {
  draft = null; drag = null;
  el('mobSymBtn').style.display = back.sym;
  el('mobileControls').classList.remove('editing');
  el('hudEditBar').classList.add('hidden');
  el('hudTop').classList.remove('hidden');
  applyHudLayout();
  if (state.gameState === 'hudedit') state.gameState = 'playing';
}

export function initHudLayout() {
  load();
  const controls = el('mobileControls');

  // Im Bearbeiten-Modus fängt das HUD jede Berührung ab, bevor ein Knopf auslöst
  controls.addEventListener('pointerdown', e => {
    if (!draft) return;
    e.preventDefault(); e.stopPropagation();
    const id = IDS.find(i => el(i) === e.target || (el(i).contains && el(i).contains(e.target)));
    if (!id) return;
    const [fx, fy] = draft[id];
    drag = { id, pointer: e.pointerId, dx: fx * window.innerWidth - e.clientX, dy: fy * window.innerHeight - e.clientY };
  }, true);
  window.addEventListener('pointermove', e => {
    if (!draft || !drag || e.pointerId !== drag.pointer) return;
    draft[drag.id] = [
      clamp((e.clientX + drag.dx) / window.innerWidth, 0.06, 0.94),
      clamp((e.clientY + drag.dy) / window.innerHeight, 0.06, 0.95)
    ];
    place(el(drag.id), draft[drag.id]);
  });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => { if (drag && e.pointerId === drag.pointer) drag = null; }));

  el('btnHudLayout').onclick = openEdit;
  el('hudFloat').onchange = () => { hudPrefs.float = el('hudFloat').checked; el('mobileControls').classList.toggle('float', hudPrefs.float); };
  el('btnHudSave').onclick = () => {
    saved[orientation()] = draft; saved.float = hudPrefs.float;
    const ok = store();
    closeEdit();
    showToast(ok ? 'HUD gespeichert' : 'Speichern nicht möglich, gilt nur bis zum Neuladen');
  };
  el('btnHudCancel').onclick = () => { hudPrefs.float = back.float; closeEdit(); };
  el('btnHudReset').onclick = () => {
    delete saved[orientation()]; store();
    draft = null; applyHudLayout();
    draft = measure(); applyHudLayout();
  };

  // Beim Drehen des Handys gilt das Layout der neuen Ausrichtung
  window.addEventListener('resize', () => { if (draft) { hudPrefs.float = back.float; closeEdit(); } else applyHudLayout(); });
  applyHudLayout();
}

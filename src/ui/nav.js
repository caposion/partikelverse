// Zurück von überall, Pause im Kampf und Rückfragen auf der Seite (confirm() gibt es in manchen Ansichten nicht)
import { setQuality, nextChoice, qualityLabel } from '../quality.js';
import { state } from '../state.js';

const $ = id => document.getElementById(id);
const shown = id => { const e = $(id); return !!e && !e.classList.contains('hidden'); };

function sheet(id) {
  let box = $(id);
  if (!box) { box = document.createElement('div'); box.id = id; box.className = 'sheet hidden'; document.body.appendChild(box); }
  return box;
}

export function ask({ title, text, yes, onYes }) {
  const box = sheet('askSheet');
  box.innerHTML = `<div class="sheet-card danger"><h3></h3><p></p><button id="btnAskNo" class="sheet-btn">Abbrechen</button><button id="btnAskYes" class="sheet-btn red"></button></div>`;
  box.querySelector('h3').textContent = title;
  box.querySelector('p').textContent = text;
  $('btnAskYes').textContent = yes;
  box.classList.remove('hidden');
  $('btnAskNo').onclick = () => box.classList.add('hidden');
  $('btnAskYes').onclick = () => { box.classList.add('hidden'); onYes(); };
}

let actions = {};

export function openPause() {
  if (state.gameState !== 'playing') return;
  state.gameState = 'paused';
  state.chargeStart = 0; state.aimHold = false; state.buffered = null;
  const note = state.gameMode === 'story' ? 'Beim Verlassen geht es am letzten Ruheort weiter.'
    : state.gameMode === 'train' ? '' : 'Beim Verlassen ist dieser Lauf verloren.';
  const box = sheet('pauseSheet');
  box.innerHTML = `<div class="sheet-card"><h3>Pause</h3>
    <button id="btnResume" class="sheet-btn blue">Weiterspielen</button>
    <button id="btnPauseBook" class="sheet-btn">📖 Entdeckungsbuch</button>
    <button id="btnPauseQuality" class="sheet-btn">🎨 Grafik: ${qualityLabel()}</button>
    <p>${note}</p>
    <button id="btnPauseChar" class="sheet-btn">Charakter wählen</button>
    <button id="btnPauseTitle" class="sheet-btn">Hauptmenü</button></div>`;
  if (state.intro) box.innerHTML = `<div class="sheet-card"><h3>Pause</h3><button id="btnResume" class="sheet-btn blue">Weiterspielen</button><button id="btnPauseSkip" class="sheet-btn">Intro überspringen</button></div>`;
  box.classList.remove('hidden');
  $('btnResume').onclick = closePause;
  if (state.intro) { $('btnPauseSkip').onclick = () => { box.classList.add('hidden'); actions.skip(); }; return; }
  $('btnPauseQuality').onclick = () => setQuality(nextChoice());
  $('btnPauseBook').onclick = () => actions.book();
  $('btnPauseChar').onclick = () => { box.classList.add('hidden'); actions.chars(); };
  $('btnPauseTitle').onclick = () => { box.classList.add('hidden'); actions.title(); };
}

export function closePause() {
  $('pauseSheet')?.classList.add('hidden');
  state.gameState = 'playing';
}

const press = id => { $(id)?.click(); return true; };
const hide = id => { $(id).classList.add('hidden'); return true; };

// Schließt genau eine Ebene. false = wir sind auf der Titelseite, ab hier darf man die Seite verlassen
export function goBack() {
  if (shown('introEnd')) return press('btnIntroCreate');
  if (shown('askSheet')) return hide('askSheet');
  if (shown('bookSheet')) return hide('bookSheet');
  if (shown('bodySheet')) return press('btnBodyClose');
  if (shown('archive')) return hide('archive');
  if (shown('hudEditBar')) return press('btnHudCancel');
  if (shown('pauseSheet')) { closePause(); return true; }
  if (shown('editorOverlay')) return press(state.editorStep === 3 ? 'btnBackStep2' : 'btnCloseEditor');
  if (shown('restOverlay')) return press('btnRestClose');
  if (shown('upgradeOverlay')) return true; // die Prägung muss gewählt werden
  if (shown('endOverlay')) return press('btnBackMenu');
  if (state.gameState === 'playing') { openPause(); return true; }
  const back = { menuLoad: 'btnLoadBack', menuHelp: 'btnCloseHelp', menuChar: 'btnBackMode', menuMode: 'btnBackTitle' };
  const screen = Object.keys(back).find(shown);
  return screen ? press(back[screen]) : false;
}

export function initNav(acts) {
  actions = acts;
  // Überall dasselbe Wort für denselben Weg
  ['btnCloseEditor', 'btnFinMenu'].forEach(id => { if ($(id)) $(id).textContent = '← Zurück'; });
  const home = document.createElement('button');
  home.id = 'btnEndTitle'; home.textContent = 'Hauptmenü';
  home.className = 'px-5 py-2.5 rounded-xl font-bold text-xs uppercase bg-slate-800 border border-slate-600 text-white';
  $('btnBackMenu')?.parentElement?.appendChild(home);
  home.onclick = () => actions.title();

  window.addEventListener('keydown', e => { if (e.key === 'Escape' && goBack()) e.preventDefault(); });
  // Zurück-Taste am Handy: ein Eintrag im Verlauf fängt sie ab
  let armed = false;
  const arm = () => { if (!armed) { try { history.pushState({ pv: 1 }, ''); armed = true; } catch { /* ohne Verlauf bleibt nur der Knopf */ } } };
  window.addEventListener('pointerdown', arm, true);
  window.addEventListener('popstate', () => {
    if (!armed) return;
    armed = false;
    if (goBack()) arm(); else history.back();
  });
}

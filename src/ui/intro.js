// Die ersten 60 Sekunden: immer nur eine neue Sache, der nächste Schritt kommt erst, wenn es geklappt hat
import { state, poolCap } from '../state.js';
import { createEnemy, spawnBurst, setStance } from '../combat/combatSystem.js';
import { setPlayerStage } from '../combat/evolution.js';
import { loadPlayerModel } from '../world/characterMesh.js';
import { evaluateChar } from '../data/dnaEngine.js';
import { ARCHETYPES, TALENTS, MASTERIES, makeDefaultZones } from '../data/universeData.js';
import { markIntroSeen, unlockCrown } from '../data/introState.js';
import { sfx } from './hud.js';

const $ = id => document.getElementById(id);
const touch = () => state.deviceMode === 'mobile';
let api = null, cycle = 0;

const TEXT = [
  () => ['Lauf los', touch() ? 'Linken Daumen ziehen' : 'W A S D'],
  () => [touch() ? 'Tippen = Schlag' : 'Klicken = Schlag', touch() ? 'Rechter Daumen auf ⚔️' : 'Linke Maustaste'],
  () => ['Halten und loslassen', 'Der schwere Schlag bricht die Deckung'],
  () => ['Schub, dann schwer zuschlagen', `${touch() ? 'Erst ⚡, dann ⚔️ halten' : 'Erst Leertaste, dann Maustaste halten'}. Gelbe Raute = offen`],
  () => ['', '']
];

function prompt() {
  const [big, small] = TEXT[state.intro.step]();
  const box = $('introText');
  box.innerHTML = big ? `<b>${big}</b><small>${small}</small>` : '';
  document.body.dataset.intro = state.intro.step;
}

const clamp = v => Math.max(-12, Math.min(12, v));
function foe(type, dx, hp, small = false) {
  const p = state.player, ahead = p.z > -3 ? -7 : 7;
  createEnemy(type, clamp(p.x + dx), clamp(p.z + ahead), false, hp, small);
  return state.enemies[state.enemies.length - 1];
}

// Stellt die Gegner des Schritts auf (auch erneut, wenn es noch nicht geklappt hat)
function spawn() {
  const i = state.intro;
  if (i.step === 1) foe('breaker', (i.killed - 1) * 3, 45, true);
  if (i.step === 2) foe('breaker', 0, 150);
  if (i.step === 3) { foe('breaker', -3, 230); foe('breaker', 3, 230); }
  if (i.step === 4) foe('boss', 0, 380).phases = 2; // ohne Schild-Phase
}

function next() {
  const i = state.intro;
  i.step++; i.wait = 0.6; i.spawned = false; i.heavy = 0; i.combos = 0; i.hits = 0;
  sfx.levelUp();
  if (i.step === 4) {
    setPlayerStage(3, true, spawnBurst);
    state.player.stanceLock = 0; setStance(2);
  }
  prompt();
}

export function updateIntro(dt) {
  const i = state.intro, p = state.player;
  if (!i) return;
  p.pool = poolCap();
  if (i.step === 0) {
    i.walked += Math.hypot(p.x - i.x, p.z - i.z); i.x = p.x; i.z = p.z;
    if (i.walked > 7) next();
    return;
  }
  if (i.step === 5) {
    i.wait -= dt;
    if (i.wait <= 0 && !i.gone) {
      // Die geliehene Figur zerfällt
      i.gone = true; i.wait = 1.5; p.model.group.visible = false; sfx.down();
      for (let n = 0; n < 8; n++) spawnBurst(p.x, 0.4 + n * 0.3, p.z, state.currentEval.colorHex, 14, 6, 0.6, 2);
    } else if (i.wait <= 0) finish();
    return;
  }
  if (i.wait > 0) { i.wait -= dt; return; }
  if (!i.spawned) { i.spawned = true; spawn(); return; }
  if (state.enemies.length) return;

  if (i.step === 1) {
    if (++i.killed < 3) { i.spawned = false; i.wait = 0.4; } else next();
  } else if ((i.step === 2 && !i.heavy) || (i.step === 3 && !i.combos)) {
    i.spawned = false; i.wait = 0.8;
  } else if (i.step === 4) {
    if (!i.hits) { unlockCrown(); i.crown = true; }
    i.step = 5; i.wait = 0.9; prompt_clear();
  } else next();
}
const prompt_clear = () => { $('introText').innerHTML = ''; document.body.dataset.intro = 5; };

function leave() {
  const i = state.intro;
  state.intro = null;
  document.body.classList.remove('intro');
  $('introText').innerHTML = '';
  if (state.player.model) state.player.model.group.visible = true;
  state.selectedCharId = i.before;
  return i;
}

export function skipIntro() {
  if (!state.intro) return;
  leave();
  api.skip();
}

export function startIntro(hooks) {
  api = hooks;
  markIntroSeen(); // nur einmal, auch wenn mittendrin neu geladen wird
  state.intro = { step: 0, walked: 0, x: 0, z: 11, killed: 0, heavy: 0, combos: 0, hits: 0, wait: 0, before: state.selectedCharId };
  state.daily = null;
  state.gameMode = 'intro';
  state.selectedCharId = 'jonas';
  document.body.classList.add('intro');
  api.start();
  prompt();
}

// ---------- Abschluss: die Möglichkeiten rattern durch ----------
const pick = list => list[Math.floor(Math.random() * list.length)];
let female = false; // die Figuren wechseln sich ab
function randomFigure() {
  female = !female;
  const archetype = pick(Object.keys(ARCHETYPES));
  return {
    id: 'custom_intro', custom: true, body: female ? 'f' : 'm', name: `Funke ${Math.random()}`, nick: '', archetype, path: pick(ARCHETYPES[archetype].paths),
    t1: pick(TALENTS).id, t2: pick(TALENTS).id, mastery: pick(MASTERIES), density: 8 + Math.floor(Math.random() * 88),
    gen: 5, seed: 10000 + Math.floor(Math.random() * 89999), mass: 45 + Math.floor(Math.random() * 25), age: 29, zones: makeDefaultZones()
  };
}

function finish() {
  const i = leave();
  api.menu();
  $('startOverlay').classList.add('hidden');
  let box = $('introEnd');
  if (!box) { box = document.createElement('div'); box.id = 'introEnd'; document.body.appendChild(box); }
  box.innerHTML = `<div class="intro-card">
    <p>Das war nicht dein Charakter.</p>
    <h2>Über eine Milliarde sind möglich.<br>Welcher wird deiner?</h2>
    ${i.crown ? '<p class="intro-crown">👑 Ohne Treffer besiegt: <b>Splitterkrone</b> freigeschaltet</p>' : ''}
    <button id="btnIntroCreate" class="menu-primary">Erschaffen</button></div>`;
  box.className = '';
  const show = () => { state.currentEval = evaluateChar(randomFigure()); state.player.stage = 3; loadPlayerModel(state.currentEval); };
  show();
  cycle = setInterval(show, 280);
  $('btnIntroCreate').onclick = () => {
    clearInterval(cycle);
    box.className = 'hidden';
    $('startOverlay').classList.remove('hidden');
    sfx.ui();
    api.create();
  };
}

export function initIntroUi() {
  const text = document.createElement('div');
  text.id = 'introText';
  $('hud').appendChild(text);
  const skip = document.createElement('button');
  skip.id = 'introSkip'; skip.className = 'glass rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200';
  skip.textContent = 'Überspringen ›';
  ($('hudTop') || $('hud')).appendChild(skip);
  skip.onclick = skipIntro;
}

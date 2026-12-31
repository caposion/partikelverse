// Übersicht "Dein Körper": was jedes Körperteil hat und gerade kann
import { state } from '../state.js';
import { getCharById, MARK_NAMES } from '../data/universeData.js';
import { storyChar, INKS } from '../progress.js';
import { EYE, HEART } from '../data/organs.js';
import { HEAD_SIGHT } from '../data/markEffects.js';
import { chestInfo } from '../data/chestMoves.js';
import { ROUTES, legsType, armType } from '../combat/routing.js';
import { STRIKE, markKey, armMark, isForged } from '../combat/strikeMarks.js';
import { helperInfo } from '../data/armMoves.js';
import { sfx } from './hud.js';

// [angeborene Stelle, Tattoo-Stelle, Name]
const PARTS = [['head', 'head', 'Kopf'], ['torso', 'chest', 'Brust'], ['rightArm', 'rightArm', 'Rechter Arm'], ['leftArm', 'leftArm', 'Linker Arm'], ['legs', 'legs', 'Beine']];

const pair = e => (e ? { name: e[0], text: e[1] } : null);

// Was das Körperteil gerade tut
function ability(zone, innate, ink) {
  const elem = state.currentEval.t1.elem;
  if (zone === 'head') {
    if (ink) return pair(EYE[elem]);
    return innate && HEAD_SIGHT[innate] ? { name: 'SINN', text: HEAD_SIGHT[innate] } : null;
  }
  if (zone === 'torso') {
    if (ink === 'herz') return pair(HEART[elem]);
    if (ink) return { name: 'RUNDUM', text: 'Deine Schläge treffen ringsum, auch hinter dir.' };
    const chest = innate && chestInfo(innate, elem);
    return chest ? { name: chest[0], text: chest[1] } : null;
  }
  if (zone === 'legs') {
    const r = ROUTES[legsType()]?.leg;
    return r ? { name: r[0], text: r[1] } : null;
  }
  if (isForged()) {
    const key = markKey(armMark(zone).mark);
    if (zone === 'rightArm') return pair(STRIKE[key] || STRIKE.none);
    const help = helperInfo(key, elem);
    return help ? { name: help[0], text: `${help[1]} (ab Stufe 2)` }
      : { name: 'BLOCK', text: 'Keine zweite Fähigkeit, dafür kostet Blocken 20 % weniger.' };
  }
  const type = armType(zone), r = type && ROUTES[type]?.arm;
  return r ? { name: r[0], text: r[1] } : null;
}

export function bodyRows() {
  const ch = getCharById(state.selectedCharId) || state.currentEval.raw;
  const owned = (state.gameMode === 'story' && ch ? storyChar(ch) : state.currentEval.raw).zones || {};
  return PARTS.map(([zone, inkZone, label]) => {
    const own = owned[zone]?.m && owned[zone].m !== 'none' ? owned[zone] : null;
    const awake = state.player.zones?.[zone]?.m;
    const sleeping = !!own && (!awake || awake === 'none');
    const ink = state.player.ink?.[inkZone] || null;
    const marks = [];
    if (own) marks.push(`${MARK_NAMES[own.m] || own.m}${sleeping ? ' (schläft noch)' : ink ? ' (überdeckt)' : ''}`);
    if (ink) marks.push(`${INKS[ink].title}-Tattoo`);
    const now = ability(zone, own && !sleeping ? markKey(own.m) : null, ink);
    return { label, marks: marks.join(' · ') || 'kein Zeichen', has: marks.length > 0, ability: now };
  });
}

export const bodyHtml = () => bodyRows().map(r => `
  <div class="body-row${r.has ? ' body-has' : ''}">
    <div class="body-head"><b>${r.label}</b><span>${r.marks}</span></div>
    ${r.ability ? `<div class="body-now"><strong>${r.ability.name}</strong> ${r.ability.text}</div>` : ''}
  </div>`).join('');

// Knopf neben "Menü": öffnet die Übersicht und hält das Spiel an
export function initBodyButton() {
  const menu = document.getElementById('btnMenuToggle');
  if (!menu?.parentElement || document.getElementById('btnHudBody')) return;
  const btn = document.createElement('button');
  btn.id = 'btnHudBody'; btn.className = menu.className; btn.textContent = '✦ Male';
  menu.parentElement.insertBefore(btn, menu);
  const box = document.createElement('div');
  box.id = 'bodySheet'; box.className = 'hidden';
  document.body.appendChild(box);
  const close = () => {
    if (box.className === 'hidden') return;
    box.className = 'hidden';
    if (state.gameState === 'upgrade') state.gameState = 'playing';
  };
  btn.onclick = () => {
    if (state.gameState !== 'playing') return;
    sfx.ui();
    state.gameState = 'upgrade'; state.chargeStart = 0; state.aimHold = false; state.buffered = null;
    box.innerHTML = `<div class="body-card"><header><b>Dein Körper</b><button id="btnBodyClose">Weiter</button></header><div class="body-list">${bodyHtml()}</div></div>`;
    box.className = '';
    document.getElementById('btnBodyClose').onclick = close;
  };
}

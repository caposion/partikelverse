import { state } from '../state.js';
import { renderer } from '../world/arena3d.js';
import { doLmbAttack, doRmbConstruct, symbiose, doRecycle, doDash, doArm, setStance, setBlock } from '../combat/combatSystem.js';
import { sfx, showToast } from './hud.js';
import { initHudLayout, applyHudLayout, hudPrefs } from './hudLayout.js';

export function applyDeviceMode() {
  const isMob = state.deviceMode === 'mobile';
  const txt = isMob ? '📱 Mobil' : '🖥️ Desktop';
  document.getElementById('btnStartDevice').textContent = txt;
  document.getElementById('btnHudDevice').textContent = txt;
  document.getElementById('desktopBottomHud').classList.toggle('hidden', isMob);
  document.getElementById('mobileControls').classList.toggle('hidden', !isMob);
  document.getElementById('hud').classList.toggle('touch', isMob);
  applyHudLayout();
}

export function toggleDeviceMode() {
  state.deviceMode = state.deviceMode === 'desktop' ? 'mobile' : 'desktop';
  applyDeviceMode();
  sfx.init(); sfx.ui();
  showToast(state.deviceMode === 'mobile' ? '📱 Mobil-Steuerung aktiv' : '🖥️ Desktop-Steuerung aktiv');
}

// Angriff: kurz = leichter Schlag, gehalten = schwerer Schlag. Ausgelöst wird immer erst beim Loslassen.
const TAP_MS = 180;
function aimNearest() {
  const p = state.player;
  if (!state.enemies.length) return;
  const best = [...state.enemies].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  p.angle = Math.atan2(best.x - p.x, best.z - p.z);
}

// Kein Zielautomatismus: ohne Ziehen geht der Schlag dorthin, wohin die Figur schaut
function release() {
  if (!state.chargeStart) return;
  const heavy = performance.now() - state.chargeStart >= state.player.mods.chargeMs;
  state.chargeStart = 0;
  if (state.player.attackCd > 0 || state.player.stanceLock > 0) state.buffered = { heavy, angle: state.player.angle, t: 0.35 };
  else doLmbAttack(heavy);
}

// KONSTR und FUSION: drücken, zum Zielen ziehen, loslassen. Ohne Ziehen zählt autoAim
function bindAimButton(id, fire, autoAim = true) {
  const btn = document.getElementById(id);
  let start = null, aimed = false;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); btn.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, id: e.pointerId }; aimed = false; state.aimHold = true;
  });
  btn.addEventListener('pointermove', e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 14) { aimed = true; state.player.angle = Math.atan2(dx, dy); }
  });
  const end = e => {
    if (!start || e.pointerId !== start.id) return;
    start = null; state.aimHold = false;
    if (e.type !== 'pointerup') return;
    if (!aimed && autoAim) aimNearest();
    fire();
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
}

function bindJoystick(baseId, knobId, zoneId, stateObj, isAttack) {
  const base = document.getElementById(baseId);
  const knob = document.getElementById(knobId);
  const zone = document.getElementById(zoneId);
  const maxR = 42;
  const update = (cx, cy) => {
    const r = base.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2);
    let dy = cy - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    if (d > 8) stateObj.moved = true;
    stateObj.dx = dx / maxR;
    stateObj.dy = dy / maxR;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  // Der Stick erscheint dort, wo der Finger aufsetzt, und kehrt danach an seinen Platz zurück
  const summon = e => {
    base.style.transform = '';
    const r = base.getBoundingClientRect();
    base.style.transform = `translate(${e.clientX - (r.left + r.width / 2)}px, ${e.clientY - (r.top + r.height / 2)}px)`;
  };
  const end = e => {
    if (!stateObj.active || e.pointerId !== stateObj.id) return;
    e.stopPropagation();
    if (isAttack) {
      const pull = Math.hypot(stateObj.dx, stateObj.dy);
      // Kurzes Antippen: leichtes Verrutschen des Fingers lenkt nicht und bricht nichts ab
      const tap = e.timeStamp - stateObj.downAt < TAP_MS && pull < 0.6;
      // Stick zurück in die Mitte ziehen bricht den Angriff ab
      if (e.type !== 'pointerup' || (!tap && stateObj.moved && pull < 0.2)) state.chargeStart = 0;
      else {
        if (tap) state.player.angle = stateObj.facing;
        else if (stateObj.moved) state.player.angle = Math.atan2(stateObj.dx, stateObj.dy);
        release();
      }
    }
    stateObj.active = false; stateObj.dx = 0; stateObj.dy = 0;
    knob.style.transform = 'translate(-50%, -50%)';
    base.style.transform = ''; base.classList.remove('live');
  };
  [base, zone].forEach(area => {
    area.addEventListener('pointerdown', e => {
      if (area === zone && !hudPrefs.float) return;
      e.preventDefault(); e.stopPropagation(); area.setPointerCapture(e.pointerId);
      if (area === zone) summon(e);
      base.classList.add('live');
      stateObj.active = true; stateObj.id = e.pointerId; stateObj.moved = false;
      if (isAttack) { state.chargeStart = performance.now(); stateObj.facing = state.player.angle; stateObj.downAt = e.timeStamp; }
      update(e.clientX, e.clientY);
    });
    area.addEventListener('pointermove', e => {
      if (!stateObj.active || e.pointerId !== stateObj.id) return;
      e.stopPropagation(); update(e.clientX, e.clientY);
    });
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
  });
}

export function initControls() {
  window.addEventListener('keydown', e => {
    if (state.gameState !== 'playing') return;
    state.keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); doDash(); }
    if (e.code === 'KeyF' && !e.repeat) setBlock(true);
    if (e.code === 'KeyC') doArm();
    if (e.code === 'KeyX') doArm('leftArm');
    if (e.code === 'KeyR') doRecycle();
    if (e.code === 'KeyE') doRmbConstruct();
    if (e.code === 'KeyV' && !e.repeat) symbiose();
    if (e.code === 'KeyQ') setStance((state.player.stance + 1) % 3);
    if (e.code === 'Digit1') setStance(0);
    if (e.code === 'Digit2') setStance(1);
    if (e.code === 'Digit3') setStance(2);
  });
  window.addEventListener('keyup', e => { state.keys[e.code] = false; if (e.code === 'KeyF') setBlock(false); });

  window.addEventListener('mousemove', e => {
    state.mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  renderer.domElement.addEventListener('mousedown', e => {
    if (state.gameState !== 'playing' || state.deviceMode !== 'desktop') return;
    if (e.button === 0) state.chargeStart = performance.now();
    if (e.button === 2) doRmbConstruct();
  });

  window.addEventListener('mouseup', e => { if (e.button === 0) release(); });

  window.addEventListener('wheel', e => {
    if (state.gameState !== 'playing' || state.deviceMode !== 'desktop') return;
    setStance((state.player.stance + (e.deltaY > 0 ? 1 : 2)) % 3);
  });

  document.querySelectorAll('.mode-pill').forEach(b => {
    b.onclick = () => setStance(Number(b.dataset.stance));
  });

  bindJoystick('moveJoyBase', 'moveJoyKnob', 'zoneMove', state.joyMove);
  bindJoystick('aimJoyBase', 'aimJoyKnob', 'zoneAim', state.joyAim, true);
  initHudLayout();

  const block = document.getElementById('mobBlockBtn');
  block.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); block.setPointerCapture(e.pointerId); setBlock(true); });
  ['pointerup', 'pointercancel'].forEach(t => block.addEventListener(t, () => setBlock(false)));

  bindAimButton('mobRmbBtn', doRmbConstruct, false); // fliegt dorthin, wohin die Figur schaut
  bindAimButton('mobSymBtn', symbiose);

  ['mobDashBtn', 'mobArmBtn', 'mobArm2Btn', 'mobRecBtn', 'mobStance0', 'mobStance1', 'mobStance2'].forEach(id => {
    document.getElementById(id).addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (id === 'mobDashBtn') doDash();
      if (id === 'mobArmBtn') doArm();
      if (id === 'mobArm2Btn') doArm('leftArm');
      if (id === 'mobRecBtn') doRecycle();
      if (id.startsWith('mobStance')) setStance(Number(id.slice(-1)));
    });
  });

  document.getElementById('btnStartDevice').onclick = toggleDeviceMode;
  document.getElementById('btnHudDevice').onclick = toggleDeviceMode;
}

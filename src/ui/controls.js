import { state } from '../state.js';
import { renderer } from '../world/arena3d.js';
import { doLmbAttack, doRmbConstruct, doRecycle, doDash, setStance } from '../combat/combatSystem.js';
import { sfx, showToast } from './hud.js';

export function applyDeviceMode() {
  const isMob = state.deviceMode === 'mobile';
  const txt = isMob ? '📱 Mobil' : '🖥️ Desktop';
  document.getElementById('btnStartDevice').textContent = txt;
  document.getElementById('btnHudDevice').textContent = txt;
  document.getElementById('desktopBottomHud').classList.toggle('hidden', isMob);
  document.getElementById('mobileControls').classList.toggle('hidden', !isMob);
}

export function toggleDeviceMode() {
  state.deviceMode = state.deviceMode === 'desktop' ? 'mobile' : 'desktop';
  applyDeviceMode();
  sfx.init(); sfx.ui();
  showToast(state.deviceMode === 'mobile' ? '📱 Mobil-Steuerung aktiv' : '🖥️ Desktop-Steuerung aktiv');
}

function bindJoystick(baseId, knobId, stateObj, onTap) {
  const base = document.getElementById(baseId);
  const knob = document.getElementById(knobId);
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
  base.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); base.setPointerCapture(e.pointerId);
    stateObj.active = true; stateObj.id = e.pointerId; stateObj.moved = false;
    update(e.clientX, e.clientY);
  });
  base.addEventListener('pointermove', e => {
    if (!stateObj.active || e.pointerId !== stateObj.id) return;
    e.stopPropagation(); update(e.clientX, e.clientY);
  });
  const end = e => {
    if (!stateObj.active || e.pointerId !== stateObj.id) return;
    e.stopPropagation();
    if (!stateObj.moved && onTap) onTap();
    stateObj.active = false; stateObj.dx = 0; stateObj.dy = 0;
    knob.style.transform = 'translate(-50%, -50%)';
  };
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
}

export function initControls() {
  window.addEventListener('keydown', e => {
    if (state.gameState !== 'playing') return;
    state.keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); doDash(); }
    if (e.code === 'KeyR') doRecycle();
    if (e.code === 'KeyE') doRmbConstruct();
    if (e.code === 'KeyQ') setStance((state.player.stance + 1) % 3);
    if (e.code === 'Digit1') setStance(0);
    if (e.code === 'Digit2') setStance(1);
    if (e.code === 'Digit3') setStance(2);
  });
  window.addEventListener('keyup', e => { state.keys[e.code] = false; });

  window.addEventListener('mousemove', e => {
    state.mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  renderer.domElement.addEventListener('mousedown', e => {
    if (state.gameState !== 'playing' || state.deviceMode !== 'desktop') return;
    if (e.button === 0) doLmbAttack();
    if (e.button === 2) doRmbConstruct();
  });

  window.addEventListener('wheel', e => {
    if (state.gameState !== 'playing' || state.deviceMode !== 'desktop') return;
    setStance((state.player.stance + (e.deltaY > 0 ? 1 : 2)) % 3);
  });

  document.querySelectorAll('.mode-pill').forEach(b => {
    b.onclick = () => setStance(Number(b.dataset.stance));
  });

  bindJoystick('moveJoyBase', 'moveJoyKnob', state.joyMove);
  bindJoystick('aimJoyBase', 'aimJoyKnob', state.joyAim, () => {
    if (state.enemies.length > 0) {
      let best = state.enemies[0], bd = 999;
      state.enemies.forEach(en => {
        const d = Math.hypot(en.x - state.player.x, en.z - state.player.z);
        if (d < bd) { bd = d; best = en; }
      });
      state.player.angle = Math.atan2(best.x - state.player.x, best.z - state.player.z);
    }
    doLmbAttack();
  });

  ['mobDashBtn', 'mobRmbBtn', 'mobRecBtn', 'mobStanceBtn'].forEach(id => {
    document.getElementById(id).addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (id === 'mobDashBtn') doDash();
      if (id === 'mobRmbBtn') doRmbConstruct();
      if (id === 'mobRecBtn') doRecycle();
      if (id === 'mobStanceBtn') setStance((state.player.stance + 1) % 3);
    });
  });

  document.getElementById('btnStartDevice').onclick = toggleDeviceMode;
  document.getElementById('btnHudDevice').onclick = toggleDeviceMode;
}

import { setBtnLabel } from '../ui/btnLabel.js';
import { refreshBody } from '../ui/rest.js';
import { state, constructsOn } from '../state.js';
import { STAGE_NAMES } from '../data/universeData.js';
import { praegungChoices } from './memory.js';
import { saveRun, save } from '../progress.js';
import { ROUTES, legsType, armType } from './routing.js';
import { renderInkPicker, setInk } from '../ui/inkPicker.js';
import { sfx, showStageBanner, updateHud } from '../ui/hud.js';

export function updateWeaponVisual() {
  const { player, currentEval } = state;
  if (!player.model || !currentEval) return;
  const wm = player.model.weaponMesh;
  if (currentEval.raw.gen >= 2) {
    // Kern: blanke Waffe · Balance: leichter Überzug · Überzug: ganz umhüllt, immer im Primär-Element
    const st = player.stance;
    const size = [[1.15, 1.05, 1.1], [1, 1, 1], [1.2, 1.1, 1.15]][st];
    wm.scale.set(...size); wm.userData.stanceScale?.(...size);
    player.model.shieldMesh.material.opacity = st === 0 ? Math.max(0.08, 0.28 * player.mods.blockMult) : st === 1 ? 0.08 : 0;
    wrap(wm, st, currentEval.colorHex);
    coat(player.model, st === 2 ? currentEval.colorHex : null);
    return;
  }
  if (player.stance === 0) {
    wm.scale.set(1.15, 1.05, 1.1);
    if (wm.material && wm.material.color) wm.material.color.setHex(0xc3ccd8); // blanker Stahl
    player.model.shieldMesh.material.opacity = Math.max(0.08, 0.28 * player.mods.blockMult);
  } else if (player.stance === 1) {
    wm.scale.set(1.0, 1.0, 1.0);
    if (wm.material && wm.material.color) wm.material.color.setHex(currentEval.colorHex);
    player.model.shieldMesh.material.opacity = 0.08;
  } else {
    wm.scale.set(1.6, 0.72, 1.42);
    if (wm.material && wm.material.color) wm.material.color.setHex(currentEval.accentHex);
    player.model.shieldMesh.material.opacity = 0.0;
  }
  coat(player.model, player.stance === 2 ? currentEval.accentHex : null);
}

// Elementschicht in Waffenform (ab gen 2)
function wrap(weapon, stance, color) {
  if (!weapon.userData.shells) {
    const THREE = window.THREE, mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const parts = [];
    // Umgeformte Arme bringen ihre Körperteile selbst mit (Waffe und Unterarm)
    if (weapon.userData.parts) parts.push(...weapon.userData.parts);
    else weapon.traverse(o => { if (o.material === weapon.material) parts.push(o); });
    weapon.userData.shells = parts.map(p => {
      const m = new THREE.Mesh(p.geometry, mat); p.add(m);
      p.geometry.computeBoundingBox();
      m.userData.center = p.geometry.boundingBox.getCenter(new THREE.Vector3());
      return m;
    });
  }
  weapon.userData.shells.forEach(m => {
    m.visible = stance > 0;
    // Um die eigene Mitte wachsen, sonst rutscht die Hülle vom Arm weg
    const s = stance === 2 ? 1.35 : 1.12;
    m.scale.setScalar(s); m.position.copy(m.userData.center).multiplyScalar(1 - s);
    m.material.opacity = stance === 2 ? 0.75 : 0.28;
  });
}

// Überzug: leuchtender Elementmantel um die ganze Waffe
function coat(model, color) {
  if (!model.coat) {
    const THREE = window.THREE;
    model.coat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    model.coat.scale.set(0.9, 0.9, 2.6); model.coat.position.z = 0.55;
    model.weaponGroup.add(model.coat);
  }
  model.coat.visible = color !== null;
  if (color !== null) model.coat.material.color.setHex(color);
}

export function syncStageVisuals() {
  const { player } = state;
  if (!player.model) return;
  const st = player.stage;
  player.model.weaponGroup.visible = st >= 2;
  player.model.formArm?.(st >= 2);
  player.model.weaponGroup.scale.setScalar(st === 4 ? 1.08 : st === 3 ? 1.0 : 0.92);
  player.model.symbioseAura.material.opacity = st === 4 ? 0.65 : 0.0;

  // Was noch nicht freigeschaltet ist, erscheint gar nicht erst
  const show = (id, on) => { document.getElementById(id).style.display = on ? '' : 'none'; };
  ['mobRmbBtn', 'actRmb'].forEach(id => show(id, constructsOn())); // Konstrukt ab Prägung
  ['mobArmBtn', 'armHint'].forEach(id => show(id, st >= 2 && !!armType())); // Arm-Fähigkeit ab Formung; ab gen 4 ist rechts die Waffe
  ['mobArm2Btn', 'arm2Hint'].forEach(id => show(id, st >= 2 && !!armType('leftArm'))); // zweiter Arm nur tätowiert
  // Beschriftung folgt den Tätowierungen
  const text = (ids, t) => ids.forEach(id => { document.getElementById(id).textContent = t; });
  text(['lblDash'], ROUTES[legsType()].leg[0]); setBtnLabel('mobDashLbl', ROUTES[legsType()].leg[0]);
  if (armType()) { text(['lblArm'], ROUTES[armType()].arm[0]); setBtnLabel('mobArmLbl', ROUTES[armType()].arm[0]); }
  if (armType('leftArm')) { text(['lblArm2'], ROUTES[armType('leftArm')].arm[0]); setBtnLabel('mobArm2Lbl', ROUTES[armType('leftArm')].arm[0]); }
  ['mobSymBtn', 'actSym'].forEach(id => show(id, st >= 4));
  document.getElementById('lockRec').classList.add('hidden'); // lose Partikel kann man immer rufen
  document.getElementById('actRec').classList.remove('locked');
  document.getElementById('mobRecBtn').classList.remove('locked');
  document.getElementById('actRmb').classList.remove('locked');
  document.getElementById('mobRmbBtn').classList.remove('locked');
  document.getElementById('lockRmb').classList.add('hidden');

  const baseDelay = st === 1 ? 0.45 : st === 2 ? 0.20 : st === 3 ? 0.12 : 0.0;
  const totalDelay = Math.max(0, baseDelay + player.mods.stanceDelayAdd);
  document.getElementById('stanceDelayBadge').textContent = totalDelay > 0 ? `${totalDelay.toFixed(2)}s` : 'Sofort';

  document.querySelectorAll('.tr-st-btn').forEach(b => {
    const on = Number(b.dataset.setstage) === st;
    b.className = `tr-st-btn px-2 py-1 rounded-lg text-[10px] font-extrabold ${on ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'}`;
  });
  updateWeaponVisual();
}

export function setPlayerStage(newStage, announce = true, spawnBurstFn = null) {
  const { player, currentEval } = state;
  const next = Math.max(1, Math.min(4, state.gameMode === 'run' ? state.stageCap || 4 : 4, newStage));
  if (announce && next < newStage && next === player.stage) return; // an der Grenze wird nichts erneut gefeiert
  player.stage = next;
  player.resXp = 0;
  syncStageVisuals();
  if (announce) {
    sfx.levelUp();
    if (spawnBurstFn && currentEval) {
      spawnBurstFn(player.x, 1.3, player.z, currentEval.colorHex, 24, 7.5, 0.55, 3.2);
    }
    showStageBanner(player.stage, `STUFE ${player.stage}: ${STAGE_NAMES[player.stage].toUpperCase()}!`);
  }
}

export function addResonanz(amt, onStage3Training, spawnBurstFn) {
  const { player } = state;
  if (player.stage >= (state.gameMode === 'run' ? state.stageCap || 4 : 4) || state.gameMode === 'story' || state.intro) return; // Story: Stufen über Gebiete
  player.resXp += state.gameMode === 'run' ? amt * 0.3 : amt;
  if (player.resXp >= 100) {
    player.resXp = 0;
    if (player.stage === 1) setPlayerStage(2, true, spawnBurstFn);
    else if (player.stage === 2) {
      setPlayerStage(3, true, spawnBurstFn);
      if (state.gameMode === 'train' && onStage3Training) onStage3Training();
    } else if (player.stage === 3) {
      setPlayerStage(4, true, spawnBurstFn);
    }
  }
}

export function openPragungModal(fromTraining = false, onWaveAdvance = null) {
  const { player, currentEval } = state;
  state.gameState = 'upgrade';
  document.getElementById('btnCloseUpg').classList.toggle('hidden', !fromTraining);
  // In der Story gibt es die Tätowierer noch nicht an dieser Stelle
  const story = state.gameMode === 'story';
  document.getElementById('tattooBox').classList.toggle('hidden', story);
  document.getElementById('upgradeTitle').textContent = story ? 'Dein Partikel-Gedächtnis' : 'Organisches Partikel-Gedächtnis oder Partikel-Tätowierer?';
  document.getElementById('upgradeSub').textContent = story ? `Stufe ${player.stage}` : player.stage === 4
    ? 'Stufe 4: Symbiose · Letzte Abstimmung vor dem Boss'
    : 'Stufe 3: Prägung · Partikel-Gedächtnis & Tätowierer';

  const orgChoices = praegungChoices();

  const finishPick = fn => {
    fn(player);
    if (player.model) player.model.applyMarkVisuals(player.runMarks, player.ink);
    player.hp = Math.min(player.maxHp, player.hp + 35);
    player.pool = player.maxPool;
    state.chargeStart = 0; state.aimHold = false; state.buffered = null;
    syncStageVisuals();
    sfx.parry();
    document.getElementById('upgradeOverlay').classList.add('hidden');
    state.gameState = 'playing';
    if (!fromTraining && onWaveAdvance) onWaveAdvance();
    if (story && state.story.cleared % 5 === 0) saveRun();
    updateHud();
  };

  const og = document.getElementById('organicGrid');
  og.innerHTML = orgChoices.map((o, i) => `
    <button data-org="${i}" class="text-left rounded-xl p-3 bg-slate-900/90 border border-emerald-500/40 hover:border-emerald-300 transition">
      <div class="text-sm font-black text-white">${o.title}</div>
      <div class="text-[11px] text-slate-300 mt-0.5">${o.desc}</div>
      <div class="text-[10px] font-bold text-emerald-300 mt-1">${o.why}</div>
    </button>
  `).join('');
  og.querySelectorAll('[data-org]').forEach(b => { b.onclick = () => finishPick(orgChoices[Number(b.dataset.org)].apply); });

  // Training und Mini-Run: alle Zeichen stehen offen
  // Eigene Charaktere sehen im Mini-Run nur Tattoos, die sie sich in der Story erschlossen haben
  const own = state.gameMode === 'run' && currentEval?.raw?.custom, inkLevel = own ? save().level : 99;
  if (own) document.getElementById('tattooBox').classList.toggle('hidden', inkLevel < 2);
  renderInkPicker(document.getElementById('tattooGrid'), inkLevel, (zone, mark) => finishPick(p => { setInk(p, zone, mark); refreshBody(); }));

  document.getElementById('upgradeOverlay').classList.remove('hidden');
}

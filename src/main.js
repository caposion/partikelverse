import { buildStory } from './world/story.js';
import { state } from './state.js';
import { loadCustomChars, getCharById } from './data/universeData.js';
import { evaluateChar } from './data/dnaEngine.js';
import {
  initArena3D, updateEnvironmentAmbient,
  renderer, scene, camera, playerGroup, dynamicGroup
} from './world/arena3d.js';
import { loadArena } from './world/arenaGen.js';
import { loadPlayerModel } from './world/characterMesh.js';
import {
  resetDynamicEntities, spawnWave, updateCombatStep, setStance, spawnBurst
} from './combat/combatSystem.js';
import { syncStageVisuals, setPlayerStage, openPragungModal } from './combat/evolution.js';
import { sfx, showToast, showStageBanner, updateFcts, updateHud, renderCharCards } from './ui/hud.js';
import { applyTraits } from './data/traits.js';
import { ROUTES, routeOf } from './combat/routing.js';
import { initControls, applyDeviceMode } from './ui/controls.js';
import { initEditorUi, openEditor, tickEditorParticleCanvas } from './ui/editorUi.js';

if (typeof window.THREE === 'undefined') {
  document.getElementById('loadError').classList.remove('hidden');
  throw new Error('Three.js missing');
}

function showMenu(screen) {
  ['menuTitle', 'menuMode', 'menuChar', 'menuHelp'].forEach(id => document.getElementById(id).classList.toggle('hidden', id !== screen));
}

function chooseMode(mode) {
  state.gameMode = mode;
  document.getElementById('menuModeLabel').textContent = mode === 'run' ? 'Mini-Run · 4 Wellen' : mode === 'story' ? 'Story · Endlos' : 'Freies Training';
  sfx.init(); sfx.ui();
  showMenu('menuChar');
}

function returnToMenu(screen = 'menuChar') {
  showMenu(screen);
  state.gameState = 'menu';
  resetDynamicEntities();
  loadArena();
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('editorOverlay').classList.add('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  document.getElementById('upgradeOverlay').classList.add('hidden');
  document.getElementById('startOverlay').classList.remove('hidden');

  state.currentEval = evaluateChar(getCharById(state.selectedCharId));
  state.player.stage = 3;
  loadPlayerModel(state.currentEval);
  syncStageVisuals();
  renderCharCards(ch => openEditor(ch), syncStageVisuals);
}

function startGame() {
  sfx.init(); sfx.ui();
  resetDynamicEntities();
  loadArena();
  state.runSeed = Math.floor(Math.random() * 1e9);

  const ev = evaluateChar(getCharById(state.selectedCharId));
  state.currentEval = ev;
  const { player } = state;

  player.x = 0; player.z = 11; player.h = 0; player.px = 0; player.pz = 11; player.vx = 0; player.vz = 0; player.angle = Math.PI;
  player.maxHp = ev.hp; player.hp = ev.hp;
  player.maxPool = 100; player.pool = 100; player.poolDelay = 0;
  player.stance = 1; player.stage = 1; player.resXp = 0; player.stanceLock = 0;
  player.blocking = false; player.stunTimer = 0; player.combo = 0; player.comboTimer = 0;
  state.chargeStart = 0;
  player.attackCd = 0; player.rmbCd = 0; player.dashCd = 0; player.dashTimer = 0; player.parryWindow = 0;
  player.runMarks = JSON.parse(JSON.stringify(ev.runMarks));
  player.mods = {
    rangeMult: 1 + (player.runMarks.arms === 'spiral' ? 0.2 : 0),
    blockMult: 1 - (player.runMarks.arms === 'spiral' ? 0.25 : 0),
    costMult: player.runMarks.chest === 'wabe' ? 0.8 : 1.0,
    damageMult: 1 + (player.runMarks.arms === 'riss' ? 0.15 : 0) + (ev.hasForced ? 0.12 : 0),
    parryBonus: 18,
    dashCdMult: player.runMarks.legs === 'leit' ? 0.78 : 1.0,
    kbMult: 1,
    ventMult: ev.hasForced ? 1.12 : 1.0,
    stanceDelayAdd: 0,
    vulnAfterDash: false,
    badges: [],
    heavyMult: 2.1, chargeMs: 450, lightCost: 1, finisherMult: 1.5, counterBonus: 0, blockCost: 1, dashCost: 1, constructCost: 1, recallMult: 1, envMult: 1,
  };
  applyTraits(player, ev);
  player.mods.costMult *= 100 / ev.poolMax; // großer Vorrat = geringerer Verbrauch
  player.memory = {};
  state.buffered = null; state.aimHold = false;
  player.stats = { parries: 0, dashes: 0, recycles: 0, env: 0, kills: 0 };
  state.wave = 1;

  loadPlayerModel(ev);
  document.getElementById('lblLmb').textContent = ev.lmbName;
  document.getElementById('lblRmb').textContent = ev.rmbName;
  document.getElementById('lblRec').textContent = ev.recName;
  const route = routeOf(ev), leg = ROUTES[route.legs].leg, arm = ROUTES[route.arms].arm;
  document.getElementById('lblDash').textContent = document.getElementById('mobDashLbl').textContent = leg[0];
  document.getElementById('lblArm').textContent = document.getElementById('mobArmLbl').textContent = arm[0];
  document.getElementById('trainToolbar').classList.toggle('hidden', state.gameMode !== 'train');

  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('editorOverlay').classList.add('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  document.getElementById('upgradeOverlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');

  applyDeviceMode();
  setStance(1);
  syncStageVisuals();
  state.gameState = 'playing';
  // Story: die Welt wird gebaut, die Gegner erscheinen beim Betreten der Gebiete
  if (state.gameMode === 'story') buildStory(state.runSeed);
  else spawnWave(1);
  showStageBanner(1, 'STUFE 1: ERWACHEN');
  showToast(`${leg[0]}: ${leg[1]} · ${arm[0]} (ab Stufe 2): ${arm[1]}`);
  updateHud();
}

function wireUiButtons() {
  document.getElementById('btnStart').onclick = startGame;
  document.getElementById('btnRetry').onclick = startGame;
  document.getElementById('btnMenuToggle').onclick = () => returnToMenu('menuTitle');
  document.getElementById('btnBackMenu').onclick = () => returnToMenu('menuChar');

  document.getElementById('btnOpenEditor').onclick = () => openEditor(null);
  document.getElementById('btnHudEditor').onclick = () => openEditor(getCharById(state.selectedCharId));

  document.getElementById('btnAudioToggle').onclick = () => {
    sfx.init();
    document.getElementById('btnAudioToggle').textContent = sfx.cycle();
  };
  document.getElementById('btnAudioToggle').textContent = sfx.icon;

  document.getElementById('btnModeRun').onclick = () => chooseMode('run');
  document.getElementById('btnModeTrain').onclick = () => chooseMode('train');
  document.getElementById('btnModeStory').onclick = () => chooseMode('story');
  const go = (id, screen) => { document.getElementById(id).onclick = () => { sfx.init(); sfx.ui(); showMenu(screen); }; };
  go('btnPlay', 'menuMode'); go('btnHowTo', 'menuHelp'); go('btnCloseHelp', 'menuTitle');
  go('btnBackTitle', 'menuTitle'); go('btnBackMode', 'menuMode');

  // Training toolbar
  document.querySelectorAll('.tr-st-btn').forEach(b => {
    b.onclick = () => setPlayerStage(Number(b.dataset.setstage), true, spawnBurst);
  });
  document.getElementById('btnTrainTattoo').onclick = () => openPragungModal(true, null);
  document.getElementById('btnTrainRespawn').onclick = () => {
    state.enemies.forEach(e => { dynamicGroup.remove(e.model.group); dynamicGroup.remove(e.tele); });
    state.enemies = [];
    spawnWave(1);
    showToast('Gegner neu gespawnt!');
  };
  document.getElementById('btnCloseUpg').onclick = () => {
    document.getElementById('upgradeOverlay').classList.add('hidden');
    state.gameState = 'playing';
  };
}

let lastTime = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  const rawDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  updateEnvironmentAmbient(rawDt);
  const { model, pool, maxPool } = state.player;
  if (model && model.aura) model.aura.update(now * 0.001, state.gameState === 'playing' ? pool / maxPool : 1);

  if (state.gameState === 'editor') {
    tickEditorParticleCanvas();
    if (state.editorStep === 4) {
      // Showcase rotating 3D character framed nicely on the left side!
      state.menuOrbit += rawDt * 0.45;
      playerGroup.visible = true;
      playerGroup.position.set(0, 0, 0);
      playerGroup.rotation.y = state.menuOrbit;
      const isPortrait = window.innerHeight > window.innerWidth;
      if (isPortrait) {
        camera.position.set(0, 3.6, 8.2);
        camera.lookAt(0, 0.7, 0);
      } else {
        camera.position.set(3.2, 3.8, 8.6);
        camera.lookAt(2.3, 1.25, 0);
      }
    } else {
      // Keep 3D character hidden during blind steps 1-3
      playerGroup.visible = false;
      state.menuOrbit += rawDt * 0.15;
      camera.position.set(Math.sin(state.menuOrbit) * 20, 15, Math.cos(state.menuOrbit) * 20);
      camera.lookAt(0, 1, 0);
    }
    renderer.render(scene, camera);
    return;
  }

  playerGroup.visible = true;

  if (state.gameState === 'menu') {
    state.menuOrbit += rawDt * 0.22;
    camera.position.set(Math.sin(state.menuOrbit) * 10, 6, Math.cos(state.menuOrbit) * 10);
    camera.lookAt(0, 1.4, 0);
    playerGroup.position.set(0, 0, 0);
    playerGroup.rotation.y = -state.menuOrbit * 0.8;
    renderer.render(scene, camera);
    return;
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer -= rawDt;
    renderer.render(scene, camera);
    return;
  }

  if (state.gameState === 'playing') {
    updateCombatStep(rawDt);
    updateHud();
  }

  const { player } = state;
  // Feste Kamera schräg von oben; bei Boss oder großem Getümmel rückt sie etwas ab
  const zoom = state.deviceMode === 'mobile' ? (window.innerHeight < window.innerWidth ? 0.74 : 0.95) : 1;
  const busy = state.enemies.some(e => e.type === 'boss') || state.enemies.filter(e => Math.hypot(e.x - player.x, e.z - player.z) < 16).length >= 7;
  state.camFar = (state.camFar || 1) + ((busy ? 1.22 : 1) - (state.camFar || 1)) * Math.min(1, rawDt * 1.5);
  const targetDistY = 17 * zoom * state.camFar;
  const targetDistZ = 11.5 * zoom * state.camFar;
  const leadX = state.deviceMode === 'desktop' ? (state.aimWorld.x - player.x) * 0.14 : 0;
  const leadZ = state.deviceMode === 'desktop' ? (state.aimWorld.z - player.z) * 0.14 : 0;
  let sx = 0, sy = 0;
  if (state.shakeIntensity > 0.01) {
    sx = (Math.random() - 0.5) * state.shakeIntensity;
    sy = (Math.random() - 0.5) * state.shakeIntensity;
    state.shakeIntensity *= 0.86;
  }
  camera.position.x += (player.x + leadX + sx - camera.position.x) * Math.min(1, rawDt * 7.5);
  camera.position.y += (targetDistY + sy - camera.position.y) * Math.min(1, rawDt * 7.5);
  camera.position.z += (player.z + targetDistZ + leadZ - camera.position.z) * Math.min(1, rawDt * 7.5);
  camera.lookAt(player.x + leadX * 0.5, 0.5, player.z + leadZ * 0.5);

  updateFcts(rawDt);
  renderer.render(scene, camera);
}

// Boot
loadCustomChars();
initArena3D();
loadArena();
initControls();
wireUiButtons();
initEditorUi({ onStartGame: startGame, onReturnMenu: () => returnToMenu('menuChar') });

applyDeviceMode();
state.currentEval = evaluateChar(getCharById(state.selectedCharId));
state.player.stage = 3;
loadPlayerModel(state.currentEval);
syncStageVisuals();
renderCharCards(ch => openEditor(ch), syncStageVisuals);

lastTime = performance.now();
requestAnimationFrame(tick);

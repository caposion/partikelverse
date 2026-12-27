import { state } from './state.js';
import { loadCustomChars, getCharById } from './data/universeData.js';
import { evaluateChar } from './data/dnaEngine.js';
import {
  initArena3D, buildArenaProps, updateEnvironmentAmbient, updateLightAndRainAnchor,
  renderer, scene, camera, playerGroup, dynamicGroup
} from './world/arena3d.js';
import {
  createCityController, generateCityRoute, getCityGroundY, hasEnteredArena,
  renderCityMinimap, MENU_SHOWCASE_POS
} from './world/cityRoute.js';
import { loadPlayerModel } from './world/characterMesh.js';
import {
  resetDynamicEntities, spawnWave, updateCombatStep, setStance, spawnBurst, setOpenArenaCallback
} from './combat/combatSystem.js';
import { syncStageVisuals, setPlayerStage, openPragungModal } from './combat/evolution.js';
import { sfx, showToast, showStageBanner, updateFcts, updateHud, renderCharCards } from './ui/hud.js';
import { initControls, applyDeviceMode } from './ui/controls.js';
import { initEditorUi, openEditor, tickEditorParticleCanvas } from './ui/editorUi.js';

if (typeof window.THREE === 'undefined') {
  document.getElementById('loadError').classList.remove('hidden');
  throw new Error('Three.js missing');
}

let cityCtrl = null;
const minimapCanvas = document.getElementById('cityMinimap');

// Öffnet die aktuelle Arena nach besiegter Welle & aktiviert den Weg zur nächsten Arena
function openCurrentArenaForTravel() {
  state.arenaPhase = 'travel';
  const cur = state.cityRoute[state.cityIndex];
  const next = state.cityRoute[state.cityIndex + 1];
  if (cityCtrl && cur && next) {
    cityCtrl.renderArenaState(cur, next, false);
    sfx.snap();
    showToast(next.isBridge
      ? '★ Arena geöffnet! Lauf über die Straßen hoch zur Hochbrücke!'
      : `➡️ Arena geöffnet! Folge dem Leuchtpfad zu: ${next.label}`
    );
  }
  updateHud();
}

// Schließt die nächste Arena beim Betreten & startet die neue Welle
function enterNextArena() {
  state.cityIndex++;
  state.wave = state.cityIndex + 1;
  state.arenaPhase = 'combat';

  const cur = state.cityRoute[state.cityIndex];
  const next = state.cityRoute[state.cityIndex + 1] || null;
  buildArenaProps(cur);
  if (cityCtrl) cityCtrl.renderArenaState(cur, next, true);

  sfx.snap();
  if (cur.isBridge) {
    showStageBanner(4, 'ENDKAMPF: HOCHBRÜCKE!', 'Final-Arena · Boss-Begegnung');
  } else {
    showStageBanner(state.player.stage, `ARENA ${state.wave}/4: ${cur.label.toUpperCase()}`, 'Neue Kampfzone verriegelt');
  }
  spawnWave(state.wave);
  updateHud();
}

function returnToMenu() {
  state.gameState = 'menu';
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('editorOverlay').classList.add('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  document.getElementById('upgradeOverlay').classList.add('hidden');
  document.getElementById('startOverlay').classList.remove('hidden');

  if (cityCtrl) cityCtrl.renderArenaState(null, null, false);
  state.currentEval = evaluateChar(getCharById(state.selectedCharId));
  state.player.stage = 3;
  loadPlayerModel(state.currentEval);
  syncStageVisuals();
  renderCharCards(ch => openEditor(ch), syncStageVisuals);
}

function startGame() {
  sfx.init(); sfx.ui();
  resetDynamicEntities();

  // Neuen, noch nicht direkt zuvor gelaufenen Weg von der Ost-Stadt zur Brücke generieren!
  const { route, sig } = generateCityRoute(state.lastRouteSig);
  state.cityRoute = route;
  state.lastRouteSig = sig;
  state.cityIndex = 0;
  state.wave = 1;
  state.arenaPhase = 'combat';

  const startArena = state.cityRoute[0];
  const nextArena = state.cityRoute[1];
  buildArenaProps(startArena);
  if (cityCtrl) cityCtrl.renderArenaState(startArena, nextArena, true);

  const ev = evaluateChar(getCharById(state.selectedCharId));
  state.currentEval = ev;
  const { player } = state;

  // Spieler am Rand der Start-Arena platzieren (Blick Richtung Stadt & Brücke)
  player.x = startArena.x + Math.min(4.5, startArena.r * 0.35);
  player.z = startArena.z + Math.min(3.5, startArena.r * 0.25);
  player.vx = 0; player.vz = 0; player.angle = -Math.PI / 2;
  player.maxHp = ev.hp; player.hp = ev.hp;
  player.maxPool = ev.poolMax; player.pool = ev.poolMax;
  player.stance = 1; player.stage = 1; player.resXp = 0; player.stanceLock = 0;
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
    badges: []
  };
  player.stats = { parries: 0, dashes: 0, recycles: 0, env: 0, kills: 0 };

  // Kamera direkt nah an die neue Start-Arena setzen (kein langer Flug durch die Stadt)
  const py = getCityGroundY(player.x, player.z);
  camera.position.set(player.x, py + 24, player.z + 24);
  playerGroup.position.set(player.x, py, player.z);
  updateLightAndRainAnchor(player.x, py, player.z);

  loadPlayerModel(ev);
  document.getElementById('hudCharName').textContent = ev.raw.name;
  document.getElementById('hudCharDot').style.background = ev.css1;
  document.getElementById('lblLmb').textContent = ev.lmbName;
  document.getElementById('lblRmb').textContent = ev.rmbName;
  document.getElementById('lblRec').textContent = ev.recName;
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
  spawnWave(1);
  showStageBanner(1, `ARENA 1: ${startArena.label.toUpperCase()}`, 'Neuer Weg zur Hochbrücke generiert');
  updateHud();
}

function wireUiButtons() {
  document.getElementById('btnStart').onclick = startGame;
  document.getElementById('btnRetry').onclick = startGame;
  document.getElementById('btnMenuToggle').onclick = returnToMenu;
  document.getElementById('btnBackMenu').onclick = returnToMenu;

  document.getElementById('btnOpenEditor').onclick = () => openEditor(null);
  document.getElementById('btnHudEditor').onclick = () => openEditor(getCharById(state.selectedCharId));

  document.getElementById('btnCamToggle').onclick = () => {
    state.camPreset = state.camPreset === 'alienation' ? 'brawl' : 'alienation';
    document.getElementById('btnCamToggle').textContent = state.camPreset === 'alienation' ? 'Alienation 44°' : 'Brawl Stars 58°';
    sfx.ui();
  };
  document.getElementById('btnAudioToggle').onclick = () => {
    sfx.enabled = !sfx.enabled;
    document.getElementById('btnAudioToggle').textContent = sfx.enabled ? '🔊' : '🔇';
  };
  document.getElementById('btnMapToggle').onclick = () => {
    state.minimapVisible = !state.minimapVisible;
    document.getElementById('minimapWrap').classList.toggle('hidden', !state.minimapVisible);
    sfx.ui();
  };

  document.getElementById('btnModeRun').onclick = () => {
    state.gameMode = 'run';
    document.getElementById('btnModeRun').className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-sky-500 text-slate-950 transition';
    document.getElementById('btnModeTrain').className = 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition';
  };
  document.getElementById('btnModeTrain').onclick = () => {
    state.gameMode = 'train';
    document.getElementById('btnModeTrain').className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-sky-500 text-slate-950 transition';
    document.getElementById('btnModeRun').className = 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition';
  };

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

  const sxBase = MENU_SHOWCASE_POS.x;
  const szBase = MENU_SHOWCASE_POS.z;

  if (state.gameState === 'editor') {
    tickEditorParticleCanvas();
    updateLightAndRainAnchor(sxBase, 0, szBase);
    if (state.editorStep === 4) {
      state.menuOrbit += rawDt * 0.45;
      playerGroup.visible = true;
      playerGroup.position.set(sxBase, 0.04, szBase);
      playerGroup.rotation.y = state.menuOrbit;
      camera.position.set(sxBase + 4.2, 4.0, szBase + 9.2);
      camera.lookAt(sxBase + 3.0, 1.3, szBase);
    } else {
      playerGroup.visible = false;
      state.menuOrbit += rawDt * 0.14;
      camera.position.set(sxBase + Math.sin(state.menuOrbit) * 28, 19, szBase + Math.cos(state.menuOrbit) * 28);
      camera.lookAt(sxBase, 2, szBase);
    }
    renderer.render(scene, camera);
    return;
  }

  playerGroup.visible = true;

  if (state.gameState === 'menu') {
    state.menuOrbit += rawDt * 0.18;
    updateLightAndRainAnchor(sxBase, 0, szBase);
    camera.position.set(sxBase + Math.sin(state.menuOrbit) * 22, 14, szBase + Math.cos(state.menuOrbit) * 22);
    camera.lookAt(sxBase - 6, 2.2, szBase);
    playerGroup.position.set(sxBase, 0.04, szBase);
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

    // Prüfen, ob Spieler bei geöffneter Arena die nächste Arena betreten hat!
    if (state.gameMode === 'run' && state.arenaPhase === 'travel') {
      const nextArena = state.cityRoute[state.cityIndex + 1];
      if (nextArena && hasEnteredArena(state.player.x, state.player.z, nextArena)) {
        enterNextArena();
      }
    }

    updateHud();
    renderCityMinimap(minimapCanvas, state);
  }

  const { player } = state;
  const py = getCityGroundY(player.x, player.z);
  updateLightAndRainAnchor(player.x, py, player.z);
  if (cityCtrl) {
    cityCtrl.updateCityEffects(rawDt, player.x, player.z, state.arenaPhase === 'combat');
  }

  const targetDistY = state.camPreset === 'brawl' ? 24 : 17.5;
  const targetDistZ = state.camPreset === 'brawl' ? 15.5 : 18.5;
  const leadX = state.deviceMode === 'desktop' ? (state.aimWorld.x - player.x) * 0.13 : 0;
  const leadZ = state.deviceMode === 'desktop' ? (state.aimWorld.z - player.z) * 0.13 : 0;
  let sx = 0, sy = 0;
  if (state.shakeIntensity > 0.01) {
    sx = (Math.random() - 0.5) * state.shakeIntensity;
    sy = (Math.random() - 0.5) * state.shakeIntensity;
    state.shakeIntensity *= 0.86;
  }
  camera.position.x += (player.x + leadX + sx - camera.position.x) * Math.min(1, rawDt * 7.5);
  camera.position.y += (py + targetDistY + sy - camera.position.y) * Math.min(1, rawDt * 7.5);
  camera.position.z += (player.z + targetDistZ + leadZ - camera.position.z) * Math.min(1, rawDt * 7.5);
  camera.lookAt(player.x + leadX * 0.5, py + 0.6, player.z + leadZ * 0.5);

  updateFcts(rawDt);
  renderer.render(scene, camera);
}

// Boot
loadCustomChars();
initArena3D();
setOpenArenaCallback(openCurrentArenaForTravel);

cityCtrl = createCityController(scene, ok => {
  state.cityLoaded = ok;
  const pill = document.getElementById('cityLoadPill');
  if (pill) pill.classList.add('hidden');
  if (ok) showToast('🏙️ 3D-Stadt geladen · Bereit für den Weg zur Brücke!');
});

initControls();
wireUiButtons();
initEditorUi({ onStartGame: startGame, onReturnMenu: returnToMenu });

applyDeviceMode();
state.currentEval = evaluateChar(getCharById(state.selectedCharId));
state.player.stage = 3;
loadPlayerModel(state.currentEval);
syncStageVisuals();
renderCharCards(ch => openEditor(ch), syncStageVisuals);

lastTime = performance.now();
requestAnimationFrame(tick);

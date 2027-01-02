import { quality, initQuality, setQuality, nextChoice, qualityLabel, meter } from './quality.js';
import { startIntro, skipIntro, updateIntro, initIntroUi } from './ui/intro.js';
import { initVault, openVault } from './vault.js';
import { introSeen } from './data/introState.js';
import { initNav, openPause } from './ui/nav.js';
import { openBook } from './ui/bookSheet.js';
import { makeDaily, dailyLabel, bestToday, clock } from './world/daily.js';
import { makeLayout } from './world/arenaGen.js';
import { resetReport } from './combat/report.js';
import { refreshBody } from './ui/rest.js';
import { initBodyButton } from './ui/bodyOverview.js';
import { STAGE_NAMES , getAllChars } from './data/universeData.js';
import { buildStory, areaAt, stageStreak, areasToXp, spawnSpots } from './world/story.js';
import { buildCamp } from './world/camp.js';
import { openRest } from './ui/rest.js';
import { closeRest } from './ui/rest.js';
import { hideStory } from './ui/storyUi.js';
import { loadSave, change, storyChar, hpBonus, newWorld, listSaves, awakeZones, runCap, saveRun, saveMid } from './progress.js';
import { state } from './state.js';
import { loadCustomChars, getCharById } from './data/universeData.js';
import { evaluateChar, zonesToRunMarks } from './data/dnaEngine.js';
import {
  initArena3D, updateEnvironmentAmbient, applyQuality,
  renderer, scene, camera, playerGroup, dynamicGroup
} from './world/arena3d.js';
import { loadArena } from './world/arenaGen.js';
import { loadPlayerModel } from './world/characterMesh.js';
import {
  resetDynamicEntities, spawnWave, updateCombatStep, setStance, spawnBurst
} from './combat/combatSystem.js';
import { syncStageVisuals, setPlayerStage, openPragungModal } from './combat/evolution.js';
import { restorePraegungen, undoDoubleScar } from './combat/memory.js';
import { sfx, showToast, showStageBanner, updateFcts, updateHud, renderCharCards } from './ui/hud.js';
import { applyTraits } from './data/traits.js';
import { ROUTES, legsType, armType } from './combat/routing.js';
import { isForged } from './combat/strikeMarks.js';
import { initControls, applyDeviceMode } from './ui/controls.js';
import { initEditorUi, openEditor, tickEditorParticleCanvas } from './ui/editorUi.js';

if (typeof window.THREE === 'undefined') {
  document.getElementById('loadError').classList.remove('hidden');
  throw new Error('Three.js missing');
}

function showMenu(screen) {
  ['menuTitle', 'menuMode', 'menuChar', 'menuHelp', 'menuLoad'].forEach(id => document.getElementById(id).classList.toggle('hidden', id !== screen));
}

function modeLabel() {
  const m = state.gameMode;
  document.getElementById('menuModeLabel').textContent = state.daily ? `Tagesarena · ${dailyLabel(state.daily.key)} · 4 Wellen auf Zeit`
    : m === 'run' ? 'Mini-Run · 4 Wellen' : m === 'story' ? 'Story · Endlos' : 'Freies Training';
}

// Die Tagesarena ist ein Mini-Run mit festem Aufbau
function chooseMode(mode) {
  state.daily = mode === 'daily' ? makeDaily() : null;
  state.gameMode = mode === 'daily' ? 'run' : mode;
  modeLabel();
  sfx.init(); sfx.ui();
  const own = getAllChars().filter(c => c.custom);
  if (mode === 'story' && own.length && !getCharById(state.selectedCharId).custom) selectChar(own[own.length - 1].id);
  renderCharCards(ch => openEditor(ch), syncStageVisuals);
  showMenu('menuChar');
  refreshStoryInfo();
}

function selectChar(id) {
  state.selectedCharId = id;
  state.currentEval = evaluateChar(getCharById(id));
  loadPlayerModel(state.currentEval);
  syncStageVisuals();
}

const ownChar = () => !!getCharById(state.selectedCharId).custom;

function returnToMenu(screen = 'menuChar') {
  state.intro = null;
  document.body.classList.remove('intro');
  if (state.gameMode === 'intro') state.gameMode = 'run';
  hideStory();
  showMenu(screen);
  modeLabel();
  state.gameState = 'menu';
  document.getElementById('dailyTimer')?.classList.add('hidden');
  document.getElementById('endDaily')?.remove();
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
  document.getElementById('restOverlay').classList.add('hidden');
  refreshStoryInfo();
  refreshTitle();
}

function startGame() {
  if (state.gameMode === 'story' && !ownChar()) { openEditor(null); return; }
  sfx.init(); sfx.ui();
  hideStory();
  resetDynamicEntities();
  if (state.daily) state.daily = makeDaily();
  loadArena(state.daily ? makeLayout(2, state.daily.seed) : null);
  state.runSeed = Math.floor(Math.random() * 1e9);
  document.getElementById('dailyTimer').classList.toggle('hidden', !state.daily);
  if (state.gameMode !== 'intro') { state.intro = null; document.body.classList.remove('intro'); }

  const story = state.gameMode === 'story', saved = story ? loadSave(state.selectedCharId) : null;
  const ch = getCharById(state.selectedCharId);
  state.stageCap = state.gameMode === 'run' ? runCap(ch) : 4;
  const ev = evaluateChar(story ? storyChar(ch) : ch);
  state.currentEval = ev;
  const { player } = state;
  // Story: nur erwachte Male wirken
  const awake = story ? awakeZones(ch) : null;
  if (awake) {
    ev.runMarks = zonesToRunMarks(awake, ev.raw.gen);
    ev.hasForced = Object.values(awake).some(z => z.m !== 'none' && z.f);
  }
  player.allZones = awake ? JSON.parse(JSON.stringify(ev.raw.zones || {})) : null;

  player.x = 0; player.z = 11; player.h = 0; player.px = 0; player.pz = 11; player.vx = 0; player.vz = 0; player.angle = Math.PI;
  player.maxHp = ev.hp; player.hp = ev.hp;
  player.maxPool = 100; player.pool = 100; player.poolDelay = 0;
  player.stance = 1; player.stage = 1; player.resXp = 0; player.stanceLock = 0;
  player.blocking = false; player.stunTimer = 0; player.combo = 0; player.comboTimer = 0;
  state.chargeStart = 0;
  player.attackCd = 0; player.rmbCd = 0; player.dashCd = 0; player.dashTimer = 0; player.parryWindow = 0;
  player.runMarks = JSON.parse(JSON.stringify(ev.runMarks));
  player.ink = {};
  player.zones = JSON.parse(JSON.stringify(awake || ev.raw.zones || {}));
  player.armCd = player.armCd2 = 0;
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
  resetReport();
  if (story) enterStory(saved);
  else spawnWave(1);
  if (state.intro) { updateHud(); return; }
  showStageBanner(player.stage, `STUFE ${player.stage}: ${STAGE_NAMES[player.stage].toUpperCase()}`);
  const leg = ROUTES[legsType()].leg, side = isForged() ? 'leftArm' : 'rightArm', arm = ROUTES[armType(side)]?.arm;
  const weapon = isForged() ? `${ev.lmbName} (ab Stufe 2) · ` : '';
  showToast(`${weapon}${leg[0]}: ${leg[1]}${arm ? ` · ${arm[0]} (ab Stufe 2): ${arm[1]}` : ''}`);
  updateHud();
}

// Story: dieselbe Welt ab dem letzten Ruheort, mit dem dort gespeicherten Lauf
function enterStory(saved) {
  const { player, currentEval } = state;
  // Zwischenstand seit dem letzten Ruheort, falls man mittendrin aufgehört hat
  const mid = saved.mid?.at > saved.point ? saved.mid : null, from = mid ? mid.at : saved.point;
  const seed = saved.seed ?? state.runSeed, run = mid ? mid.run : saved.run;
  state.runSeed = seed;
  change(x => { x.seed = seed; });
  const s = buildStory(seed, from, saved);
  Object.assign(s, { res: saved.res, orb: saved.orb, // Erfahrung bleibt auch nach einem Tod; ältere Stände werden übernommen
    got: saved.got || null,
    streak: saved.xpv === 2 ? saved.xp : Math.max(areasToXp(saved.xp ?? Math.max(run?.streak || 0, saved.point)), stageStreak(saved.echo || 1)), far: saved.far ?? saved.point, tattooedAt: run ? run.tattooedAt : undefined, inkCount: run ? run.inkCount || 0 : 0 });
  player.maxHp = currentEval.hp + hpBonus(saved.level) + (run ? run.hpExtra : 0);
  player.hp = player.maxHp;
  if (run) {
    player.stage = run.stage;
    player.mods = JSON.parse(JSON.stringify(run.mods));
    player.runMarks = { ...run.runMarks };
    player.ink = { ...run.ink };
    player.maxPool = player.pool = run.maxPool;
    player.memory = { ...run.memory };
    refreshBody();
  } else {
    player.memory = { ...saved.memory };
    restorePraegungen(saved.imprints);
  }
  // Die höchste erreichte Stufe geht nicht verloren
  const kept = Math.min(4, saved.echo || 1);
  if (kept > player.stage) { player.stage = kept; s.streak = Math.max(s.streak, stageStreak(kept)); }
  state.wave = from + 1;
  syncStageVisuals();
  if (mid) {
    player.hp = Math.max(1, Math.min(player.maxHp, mid.hp));
    const area = areaAt(s, from - 1), near = o => Math.hypot(o[0] - area.cx, o[1] - area.cz);
    const [x, z] = spawnSpots(area, 12).sort((a, b) => near(a) - near(b))[0] || [area.cx, area.cz];
    Object.assign(player, { x, z, px: x, pz: z });
    camera.position.set(x, 17, z + 11.5);
  } else if (saved.point) {
    const camp = buildCamp(areaAt(s, saved.point - 1));
    camp.armed = false;
    Object.assign(player, { x: camp.x, z: camp.z + 2.2, px: camp.x, pz: camp.z + 2.2 });
    camera.position.set(player.x, 17, player.z + 11.5);
  }
  // Nach einem Tod geht der Ruheort von selbst auf, zum Anpassen beim Tätowierer
  const back = saved.respawn && saved.point ? () => openRest('tattoo') : null;
  if (saved.respawn) change(x => { x.respawn = false; });
  // Stufe 3 und 4 geben je eine Prägung. Gefragt wird nur, wenn noch eine offen ist
  const redo = undoDoubleScar();
  const ask = () => {
    if (player.stage - 2 > player.mods.badges.length) openPragungModal(false, ask);
    else { if (redo) { if (mid) saveMid(mid.at); else saveRun(); } back?.(); }
  };
  if (!run || redo) ask(); else back?.();
}

// ---------- Fortsetzen & Laden ----------
const saves = () => listSaves().filter(s => getCharById(s.id).id === s.id && getCharById(s.id).custom);

function describe(s) {
  const when = s.at ? new Date(s.at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '';
  return [`Level ${s.level}`, `✦ ${s.res}`, s.mid?.at > s.point ? `weiter bei Gebiet ${s.mid.at + 1}` : s.point ? `Ruheort bei Gebiet ${s.point}` : 'vor dem ersten Ruheort', when].filter(Boolean).join(' · ');
}

function resume(id) {
  state.selectedCharId = id;
  state.gameMode = 'story';
  state.daily = null;
  startGame();
}

function refreshTitle() {
  const list = saves(), last = list[0];
  ['btnContinue', 'continueInfo', 'btnLoad'].forEach(id => document.getElementById(id).classList.toggle('hidden', !last));
  if (!last) return;
  document.getElementById('continueInfo').textContent = `${getCharById(last.id).name} · ${describe(last)}`;
  document.getElementById('btnContinue').onclick = () => resume(last.id);
}

function showSaves() {
  const list = document.getElementById('loadList');
  list.innerHTML = saves().map(s => `
    <button data-load="${s.id}" class="glass rounded-xl p-3 text-left">
      <div class="text-sm font-black text-white">${getCharById(s.id).name.replace(/</g, '&lt;')}</div>
      <div class="text-[11px] text-slate-300">${describe(s)}</div>
    </button>`).join('');
  list.querySelectorAll('[data-load]').forEach(b => { b.onclick = () => resume(b.dataset.load); });
  sfx.init(); sfx.ui();
  showMenu('menuLoad');
}

// Spielstand-Zeile auf der Charakterauswahl
function refreshStoryInfo() {
  const box = document.getElementById('storyInfo'), story = state.gameMode === 'story';
  box.classList.toggle('hidden', !story && !state.daily);
  if (state.daily) {
    const best = bestToday();
    document.getElementById('storyInfoText').textContent = best ? `Bestzeit heute: ${clock(best.time)} mit ${best.name}` : 'Heute noch keine Bestzeit. Alle spielen dieselbe Arena.';
    document.getElementById('btnNewWorld').classList.add('hidden');
  }
  const s = story ? loadSave(state.selectedCharId) : null;
  const own = ownChar();
  document.getElementById('btnStart').textContent = !story ? 'Arena starten' : !own ? 'Charakter erstellen' : s.seed === null ? 'Welt betreten' : 'Weiterspielen';
  if (!story) return;
  box.classList.toggle('hidden', !own);
  document.getElementById('storyInfoText').textContent = `Level ${s.level} · ✦ ${s.res} · ${s.mid?.at > s.point ? `weiter bei Gebiet ${s.mid.at + 1}` : s.point ? `Ruheort bei Gebiet ${s.point}` : 'noch kein Ruheort'}`;
  const btn = document.getElementById('btnNewWorld');
  btn.textContent = 'Neue Welt'; btn.dataset.sure = '';
  btn.classList.toggle('hidden', s.seed === null);
  btn.onclick = () => {
    if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Wirklich? Alles zurück auf Level 1'; return; }
    newWorld(state.selectedCharId); refreshStoryInfo();
    showToast('Neuer Anfang: Level 1, ohne Resonanz, Ränge und neue Male.');
  };
}

// Zusätzliche Knöpfe, damit die index.html unverändert bleiben kann
function addMenuButtons() {
  const daily = document.createElement('button');
  daily.id = 'btnModeDaily'; daily.className = 'glass rounded-2xl p-4 text-left col-span-2';
  daily.innerHTML = '<div class="text-base font-black text-white">📅 Tagesarena</div><div class="text-[11px] text-slate-300 mt-0.5">Heute für alle gleich. 4 Wellen auf Zeit.</div>';
  document.getElementById('btnModeRun').parentElement.appendChild(daily);
  daily.onclick = () => chooseMode('daily');

  const book = document.createElement('button');
  book.id = 'btnBook'; book.className = 'menu-small text-emerald-300'; book.textContent = '📖 Entdeckungsbuch';
  document.getElementById('btnHowTo').parentElement.prepend(book);
  book.onclick = () => { sfx.init(); sfx.ui(); openBook(); };

  const keep = document.createElement('button');
  keep.id = 'btnVault'; keep.className = 'menu-small text-sky-300'; keep.textContent = '💾 Sichern';
  book.after?.(keep);
  keep.onclick = () => { sfx.init(); sfx.ui(); openVault(); };
  initVault();

  const replay = document.createElement('button');
  replay.id = 'btnIntroReplay'; replay.className = 'menu-small text-sky-300'; replay.textContent = '▶ Intro ansehen';
  document.getElementById('btnCloseHelp').before(replay);
  replay.onclick = () => { sfx.init(); sfx.ui(); startIntro(introHooks); };

  const timer = document.createElement('div');
  timer.id = 'dailyTimer'; timer.className = 'hidden';
  (document.getElementById('hudTop') || document.getElementById('hud')).appendChild(timer);
}

const introHooks = {
  start: startGame,
  menu: () => returnToMenu('menuTitle'),
  skip: () => returnToMenu('menuMode'),
  create: () => { chooseMode('story'); openEditor(null); }
};

function wireUiButtons() {
  document.getElementById('charGrid').addEventListener('click', refreshStoryInfo);
  document.getElementById('btnStart').addEventListener('chargone', () => { refreshStoryInfo(); refreshTitle(); });
  document.getElementById('btnLoad').onclick = showSaves;
  document.getElementById('btnLoadBack').onclick = () => { sfx.ui(); showMenu('menuTitle'); };
  document.getElementById('btnSaveQuit').onclick = () => { closeRest(); returnToMenu('menuTitle'); };
  document.getElementById('btnStart').onclick = startGame;
  document.getElementById('btnRetry').onclick = startGame;
  window.addEventListener('enterstory', () => { state.gameMode = 'story'; state.daily = null; startGame(); });
  document.getElementById('btnMenuToggle').onclick = openPause;
  buildQualityButton();
  initNav({ skip: skipIntro, book: openBook, chars: () => returnToMenu('menuChar'), title: () => returnToMenu('menuTitle') });
  addMenuButtons();
  initIntroUi();
  initBodyButton();
  document.getElementById('btnBackMenu').onclick = () => returnToMenu('menuChar');

  document.getElementById('btnOpenEditor').onclick = () => openEditor(null);

  document.getElementById('btnAudioToggle').onclick = () => {
    sfx.init();
    document.getElementById('btnAudioToggle').textContent = sfx.cycle();
  };
  document.getElementById('btnAudioToggle').textContent = sfx.icon;

  document.getElementById('btnModeRun').onclick = () => chooseMode('run');
  // Das freie Training gibt es nicht mehr; der Mini-Run bekommt die ganze Zeile
  document.getElementById('btnModeTrain')?.remove?.();
  document.getElementById('btnModeRun').classList.add('col-span-2');
  const runText = document.getElementById('btnModeRun').querySelector?.('div:last-child');
  if (runText) runText.textContent = '4 Wellen mit Boss. Probier deine Charaktere aus.';
  document.getElementById('btnModeStory').onclick = () => chooseMode('story');
  const go = (id, screen) => { document.getElementById(id).onclick = () => { sfx.init(); sfx.ui(); showMenu(screen); }; };
  go('btnPlay', 'menuMode'); 
  // Wer neu ist, steht beim ersten „Spielen“ sofort im Kampf
  document.getElementById('btnPlay').onclick = () => {
    sfx.init(); sfx.ui();
    if (!introSeen() && !getAllChars().some(c => c.custom)) startIntro(introHooks);
    else showMenu('menuMode');
  };
  const help = [...(document.getElementById('menuHelp').querySelectorAll?.('p') || [])].find(p => p.textContent.startsWith('Verteidigung'));
  if (help) help.innerHTML = '<strong class="text-lime-300">Verteidigung:</strong> BLOCK halten lässt wenig Schaden durch und sammelt einen Konter: Der nächste Treffer wird stärker und bricht die Deckung. Drückst du BLOCK erst kurz vor dem Treffer, solange der Schild hell leuchtet, ist es eine Parade: kein Schaden, der Gegner ist betäubt und der Konter sofort voll. Im KERN wehrt auch ein gut getimter Schlag ab, aber schwächer. Violette Ringe sind nicht blockbar. Ein gelber Ring unter dem Gegner ist dein Konterfenster. Treffer von hinten zählen mehr.';
  go('btnHowTo', 'menuHelp'); go('btnCloseHelp', 'menuTitle');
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

// Grafikstufe: Knopf im Startmenü (und in der Pause)
function showQuality() {
  ['btnQuality', 'btnPauseQuality'].forEach(id => { const b = document.getElementById(id); if (b) b.textContent = `🎨 Grafik: ${qualityLabel()}`; });
}
function buildQualityButton() {
  const b = document.createElement('button');
  b.id = 'btnQuality'; b.className = 'menu-small text-sky-300';
  b.onclick = () => { sfx.init(); sfx.ui(); setQuality(nextChoice()); };
  document.getElementById('btnStartDevice').after?.(b);
  const css = document.createElement('style');
  css.textContent = '.lowfx *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';
  document.head?.appendChild(css);
  showQuality();
}

let lastTime = performance.now();

// Look-Editor: Figur (oder Kopf) passend in den freien Bereich über den Reitern stellen
function frameLook() {
  const r = document.getElementById('lkStage').getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight, head = state.lookFocus === 'head';
  const tall = head ? 1.05 : 2.9, y = head ? 2.18 : 1.25;
  const dist = tall * H / (Math.max(120, r.height) * 2 * Math.tan((camera.fov || 45) * Math.PI / 360));
  camera.position.set(0, y + dist * (head ? 0.06 : 0.16), dist);
  camera.lookAt(0, y, 0);
  // Kisten und Wände zwischen Kamera und Figur wegschneiden
  camera.userData.near = camera.userData.near ?? camera.near;
  camera.near = Math.max(camera.userData.near, dist - 1.7);
  camera.setViewOffset(W, H, W / 2 - (r.left + r.width / 2), H / 2 - (r.top + r.height / 2), W, H);
}

function tick(now) {
  requestAnimationFrame(tick);
  if (state.gameState === 'playing' && meter.tick((now - lastTime) / 1000)) showToast(`Grafik angepasst: ${quality.level}, damit es flüssig läuft`);
  const rawDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  updateEnvironmentAmbient(rawDt);
  const { model, pool, maxPool } = state.player;
  // Im Look-Editor (Stufe 1) verdeckt der Partikelschwarm die Kleidung
  if (model && model.aura) model.aura.group.visible = !(state.gameState === 'editor' && state.player.stage === 1);
  if (model && model.aura) model.aura.update(now * 0.001, state.gameState === 'playing' ? pool / maxPool : 1);

  if (camera.view?.enabled && !(state.gameState === 'editor' && state.editorStep === 4)) { camera.near = camera.userData.near; camera.clearViewOffset(); }
  if (state.gameState === 'editor') {
    tickEditorParticleCanvas();
    if (state.editorStep === 4) {
      playerGroup.visible = true;
      playerGroup.position.set(0, 0, 0);
      playerGroup.rotation.y = state.menuOrbit;
      frameLook();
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
    updateIntro(rawDt);
    updateHud();
    if (state.daily) document.getElementById('dailyTimer').textContent = `⏱ ${clock(state.daily.time)}`;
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
initQuality(q => { applyQuality(q); showQuality(); });
initArena3D();
applyQuality(quality);
loadArena();
initControls();
wireUiButtons();
initEditorUi({ onStartGame: () => { state.gameMode = 'run'; state.daily = null; startGame(); }, onReturnMenu: () => returnToMenu('menuChar') });

applyDeviceMode();
state.currentEval = evaluateChar(getCharById(state.selectedCharId));
state.player.stage = 3;
loadPlayerModel(state.currentEval);
syncStageVisuals();
renderCharCards(ch => openEditor(ch), syncStageVisuals);

lastTime = performance.now();
requestAnimationFrame(tick);
refreshTitle();

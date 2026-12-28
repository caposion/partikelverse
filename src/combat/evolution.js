import { state } from '../state.js';
import { STAGE_NAMES } from '../data/universeData.js';
import { praegungChoices } from './memory.js';
import { sfx, showStageBanner, updateHud } from '../ui/hud.js';

export function updateWeaponVisual() {
  const { player, currentEval } = state;
  if (!player.model || !currentEval) return;
  const wm = player.model.weaponMesh;
  if (player.stance === 0) {
    wm.scale.set(1.22, 1.05, 1.15);
    if (wm.material && wm.material.color) wm.material.color.setHex(currentEval.colorHex);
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
}

export function syncStageVisuals() {
  const { player } = state;
  if (!player.model) return;
  const st = player.stage;
  player.model.weaponGroup.visible = st >= 2;
  player.model.weaponGroup.scale.setScalar(st === 4 ? 1.08 : st === 3 ? 1.0 : 0.92);
  player.model.symbioseAura.material.opacity = st === 4 ? 0.65 : 0.0;

  const locked = st < 3; // Konstrukt ab Prägung, Arm-Fähigkeit ab Formung
  const symBtn = document.getElementById('mobSymBtn'), symAct = document.getElementById('actSym');
  symBtn.style.display = st >= 4 ? '' : 'none'; symAct.style.display = st >= 4 ? '' : 'none';
  document.getElementById('actRmb').classList.toggle('locked', locked);
  document.getElementById('actRec').classList.remove('locked');
  document.getElementById('lockRmb').classList.toggle('hidden', !locked);
  document.getElementById('lockRec').classList.add('hidden'); // lose Partikel kann man immer rufen
  document.getElementById('mobRmbBtn').classList.toggle('locked', locked);
  document.getElementById('mobRecBtn').classList.remove('locked');
  document.getElementById('mobArmBtn').classList.toggle('locked', st < 2);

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
  player.stage = Math.max(1, Math.min(4, newStage));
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
  if (player.stage >= 4 || state.gameMode === 'story') return; // Story: Stufen über Gebiete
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

  const tattoos = [
    {
      title: 'Spiral-Mal (Arm)',
      desc: '+35% Reichweite & +25% Schaden · Preis: -30% Block/Parade-Fenster.',
      warn: player.stance === 0 || currentEval.raw.path === 2 ? 'Konflikt: Schwächt dein KERN-Parade-Fenster!' : '',
      apply: () => {
        player.mods.rangeMult += 0.35; player.mods.damageMult += 0.25;
        player.mods.blockMult *= 0.7; player.runMarks.arms = 'spiral';
        player.mods.badges.push('Spiral-Mal');
      }
    },
    {
      title: 'Riss-Narbe (Hochdruck-Düse)',
      desc: '+32% Schaden & +50% Rückstoß · Preis: +25% Verpuffung im ÜBERZUG.',
      warn: '',
      apply: () => {
        player.mods.damageMult += 0.32; player.mods.kbMult += 0.5;
        player.mods.ventMult += 0.25; player.runMarks.arms = 'riss';
        player.mods.badges.push('Riss-Narbe');
      }
    },
    {
      title: 'Waben-Mal (Brust)',
      desc: '-30% Partikelkosten & +20% Regeneration · Preis: +0.25s Umschalt-Verzögerung.',
      warn: player.stage === 4 ? 'Achtung: Hebt sofortigen Symbiose-Wechsel teilweise auf!' : '',
      apply: () => {
        player.mods.costMult *= 0.7; currentEval.regen *= 1.2;
        player.mods.stanceDelayAdd += 0.25; player.runMarks.chest = 'wabe';
        player.mods.badges.push('Waben-Mal');
      }
    },
    {
      title: 'Leit-Mal (Beine)',
      desc: '-40% Dash-Cooldown & sofortiger Stance-Wechsel · Preis: +20% Schaden kurz nach Dash.',
      warn: '',
      apply: () => {
        player.mods.dashCdMult *= 0.6; player.mods.stanceDelayAdd = -0.5;
        player.mods.vulnAfterDash = true; player.runMarks.legs = 'leit';
        player.mods.badges.push('Leit-Mal');
      }
    }
  ];

  const finishPick = fn => {
    fn();
    if (player.model) player.model.applyMarkVisuals(player.runMarks);
    player.hp = Math.min(player.maxHp, player.hp + 35);
    player.pool = player.maxPool;
    state.chargeStart = 0; state.aimHold = false; state.buffered = null;
    syncStageVisuals();
    sfx.parry();
    document.getElementById('upgradeOverlay').classList.add('hidden');
    state.gameState = 'playing';
    if (!fromTraining && onWaveAdvance) onWaveAdvance();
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

  const tg = document.getElementById('tattooGrid');
  tg.innerHTML = tattoos.map((t, i) => `
    <button data-tat="${i}" class="text-left rounded-xl p-2.5 bg-slate-900/90 border border-amber-500/40 hover:border-amber-300 transition">
      <div class="text-xs font-black text-white">${t.title}</div>
      <div class="text-[10.5px] text-slate-300 mt-0.5">${t.desc}</div>
      ${t.warn ? `<div class="text-[10px] font-bold text-rose-300 mt-1">⚠ ${t.warn}</div>` : ''}
    </button>
  `).join('');
  tg.querySelectorAll('[data-tat]').forEach(b => { b.onclick = () => finishPick(tattoos[Number(b.dataset.tat)].apply); });

  document.getElementById('upgradeOverlay').classList.remove('hidden');
}

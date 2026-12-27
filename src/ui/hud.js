import { state, MAX_WAVES } from '../state.js';
import { STAGE_NAMES, ARCHETYPES, PATHS, getAllChars, getCharById, deleteCustomChar } from '../data/universeData.js';
import { evaluateChar } from '../data/dnaEngine.js';
import { camera, hpRing, hpRingMat, poolRing } from '../world/arena3d.js';
import { loadPlayerModel } from '../world/characterMesh.js';

const THREE = window.THREE;

class SoundFX {
  constructor() { this.enabled = true; this.ctx = null; }
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  tone(freq, endFreq, dur, type = 'triangle', gain = 0.09) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(now); o.stop(now + dur);
  }
  noise(dur, filterFreq = 900, gain = 0.08) {
    if (!this.enabled || !this.ctx) return;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
    const g = this.ctx.createGain(); const now = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    src.start(now);
  }
  parry() { this.tone(980, 1840, 0.22, 'triangle', 0.14); this.tone(620, 1240, 0.16, 'sine', 0.1); }
  hit() { this.tone(180, 65, 0.11, 'sawtooth', 0.08); }
  fire() { this.noise(0.18, 520, 0.1); }
  steam() { this.noise(0.45, 2200, 0.08); }
  water() { this.noise(0.16, 1100, 0.09); this.tone(420, 180, 0.14, 'sine', 0.06); }
  electric() { this.tone(1100, 260, 0.12, 'sawtooth', 0.06); this.noise(0.09, 3200, 0.06); }
  ping() { this.tone(1420, 1180, 0.12, 'sine', 0.09); }
  snap() { this.tone(540, 190, 0.14, 'triangle', 0.11); }
  ice() { this.tone(1280, 740, 0.18, 'triangle', 0.07); }
  crack() { this.noise(0.26, 380, 0.13); this.tone(110, 42, 0.24, 'square', 0.08); }
  ui() { this.tone(640, 820, 0.06, 'sine', 0.05); }
  levelUp() {
    this.tone(440, 660, 0.16, 'triangle', 0.11);
    setTimeout(() => this.tone(660, 880, 0.22, 'triangle', 0.12), 110);
    setTimeout(() => this.tone(880, 1320, 0.30, 'sine', 0.11), 220);
  }
}

export const sfx = new SoundFX();

export function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

export function showStageBanner(stageNum, title, customSub = null) {
  const b = document.getElementById('stageBanner');
  document.getElementById('stageBannerSub').textContent = customSub || `Partikel-Evolution · Stufe ${stageNum}/4`;
  document.getElementById('stageBannerTitle').textContent = title;
  b.classList.add('show');
  clearTimeout(showStageBanner._t);
  showStageBanner._t = setTimeout(() => b.classList.remove('show'), 2300);
}

export function flashActionEl(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('lit');
  setTimeout(() => el.classList.remove('lit'), 160);
}

export function spawnFct(text, x, y, z, color = '#ffffff', size = 14) {
  const el = document.createElement('div');
  el.className = 'fct';
  el.textContent = text;
  el.style.color = color;
  el.style.fontSize = size + 'px';
  document.getElementById('fctLayer').appendChild(el);
  state.fcts.push({ el, x: x + (Math.random() - 0.5) * 0.6, y, z, vy: 2.3, life: 0.95, maxLife: 0.95 });
}

export function updateFcts(dt) {
  const v = new THREE.Vector3();
  for (let i = state.fcts.length - 1; i >= 0; i--) {
    const f = state.fcts[i];
    f.life -= dt; f.y += f.vy * dt; f.vy *= 0.94;
    if (f.life <= 0) { f.el.remove(); state.fcts.splice(i, 1); continue; }
    v.set(f.x, f.y, f.z).project(camera);
    f.el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    f.el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    f.el.style.opacity = String(Math.min(1, f.life / (f.maxLife * 0.45)));
  }
}

export function updateHud() {
  const { player } = state;
  document.getElementById('hudStageBadge').textContent = `Stufe ${player.stage} · ${STAGE_NAMES[player.stage]}`;
  document.getElementById('hudResText').textContent = player.stage >= 4 ? 'MAX' : `${Math.round(player.resXp)}%`;
  document.getElementById('hudResFill').style.width = player.stage >= 4 ? '100%' : `${Math.min(100, player.resXp)}%`;
  document.getElementById('hudHpText').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  document.getElementById('hudHpFill').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

  const pPct = Math.round((player.pool / player.maxPool) * 100);
  document.getElementById('hudPoolText').textContent = `${pPct}%`;
  document.getElementById('hudPoolFill').style.width = `${Math.max(0, pPct)}%`;
  document.getElementById('hudWaveBadge').textContent = state.gameMode === 'run' ? `Arena ${state.wave}/${MAX_WAVES}` : 'Training';
  document.getElementById('hudEnemyText').textContent = state.arenaPhase === 'travel' ? 'Weg frei!' : `Gegner: ${state.enemies.length}`;
  document.getElementById('mobRecCount').textContent = String(state.constructs.length);

  // Stadt-Routen-Status & Minimap-Untertitel
  const curArena = state.cityRoute[state.cityIndex];
  const nextArena = state.cityRoute[state.cityIndex + 1];
  const promptEl = document.getElementById('routePrompt');
  const mapSub = document.getElementById('minimapLabel');

  if (state.gameMode === 'run' && curArena) {
    if (state.arenaPhase === 'travel' && nextArena) {
      const dist = Math.round(Math.hypot(nextArena.x - player.x, nextArena.z - player.z));
      promptEl.classList.remove('hidden');
      promptEl.className = `route-prompt-travel glass-strong rounded-full px-4 py-1.5 text-[11px] font-extrabold tracking-wide border ${nextArena.isBridge ? 'border-amber-400/80 text-amber-300' : 'border-emerald-400/80 text-emerald-300'}`;
      promptEl.textContent = nextArena.isBridge
        ? `★ ARENA OFFEN · Auf zur Hochbrücke (Endkampf) · ${dist}m`
        : `➡️ ARENA OFFEN · Folge dem Pfad zu: ${nextArena.label} · ${dist}m`;
      if (mapSub) mapSub.textContent = `Ziel: ${nextArena.label}`;
    } else {
      promptEl.classList.remove('hidden');
      promptEl.className = `glass rounded-full px-3.5 py-1 text-[10.5px] font-bold tracking-wide border ${curArena.isBridge ? 'border-amber-400/60 text-amber-300' : 'border-sky-400/40 text-sky-200'}`;
      promptEl.textContent = curArena.isBridge
        ? `★ ENDKAMPF AUF DER HOCHBRÜCKE · Besiege den Boss!`
        : `⚔️ Arena ${state.cityIndex + 1}/${MAX_WAVES}: ${curArena.label}`;
      if (mapSub) mapSub.textContent = `${state.cityIndex + 1}/${MAX_WAVES} · ${curArena.label}`;
    }
  } else {
    promptEl.classList.add('hidden');
    if (mapSub && curArena) mapSub.textContent = `Training · ${curArena.label}`;
  }

  document.getElementById('cntPar').textContent = String(player.stats.parries);
  document.getElementById('cntDash').textContent = String(player.stats.dashes);
  document.getElementById('cntRec').textContent = String(player.stats.recycles);
  document.getElementById('cntEnv').textContent = String(player.stats.env);

  const now = performance.now();
  state.dmgEvents = state.dmgEvents.filter(e => now - e.t <= 3000);
  document.getElementById('hudLastHit').textContent = state.lastHitVal ? `-${state.lastHitVal}` : '—';
  document.getElementById('hudDps').textContent = String(Math.round(state.dmgEvents.reduce((s, e) => s + e.v, 0) / 3));

  document.getElementById('hudBadges').innerHTML = player.mods.badges.map(b =>
    `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300">${b}</span>`
  ).join('');

  hpRing.scale.setScalar(0.85 + 0.15 * (player.hp / player.maxHp));
  hpRingMat.color.setHex(player.hp / player.maxHp > 0.35 ? 0x34d399 : 0xf43f5e);
  poolRing.scale.setScalar(0.85 + 0.15 * (player.pool / player.maxPool));
}

export function renderCharCards(onEditChar, onSelectSync) {
  const grid = document.getElementById('charGrid');
  grid.innerHTML = getAllChars().map(ch => {
    const ev = evaluateChar(ch);
    return `
      <div data-cid="${ch.id}" class="char-card rounded-xl p-3 bg-slate-900/80 border border-slate-700/80 ${state.selectedCharId === ch.id ? 'selected' : ''}" style="--c-accent:${ev.css1}">
        <div class="flex items-center justify-between mb-1">
          <span class="w-3 h-3 rounded-full" style="background:${ev.css1};box-shadow:0 0 8px ${ev.css1}"></span>
          ${ch.custom
            ? `<div class="flex items-center gap-1"><span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-violet-500/30 border border-violet-400/60 text-violet-200">EIGEN</span><button data-edit="${ch.id}" class="text-[11px]" title="Bearbeiten">✏️</button><button data-del="${ch.id}" class="text-[11px]" title="Löschen">🗑️</button></div>`
            : `<span class="text-[9px] font-bold text-slate-400 uppercase">${ARCHETYPES[ch.archetype].name.split(' ')[0]}</span>`}
        </div>
        <div class="text-sm font-black text-white leading-tight truncate">${ch.name}</div>
        <div class="text-[10px] font-semibold mb-1 truncate" style="color:${ev.css1}">${ev.formName}</div>
        <div class="text-[10px] text-slate-300 truncate">${PATHS[ch.path].name}</div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-cid]').forEach(el => {
    el.onclick = () => {
      state.selectedCharId = el.dataset.cid;
      state.currentEval = evaluateChar(getCharById(state.selectedCharId));
      state.player.stage = 3;
      sfx.init(); sfx.ui();
      loadPlayerModel(state.currentEval);
      if (onSelectSync) onSelectSync();
      renderCharCards(onEditChar, onSelectSync);
    };
  });
  grid.querySelectorAll('[data-edit]').forEach(b => {
    b.onclick = e => { e.stopPropagation(); onEditChar(getCharById(b.dataset.edit)); };
  });
  grid.querySelectorAll('[data-del]').forEach(b => {
    b.onclick = e => {
      e.stopPropagation();
      deleteCustomChar(b.dataset.del);
      if (state.selectedCharId === b.dataset.del) state.selectedCharId = 'jonas';
      state.currentEval = evaluateChar(getCharById(state.selectedCharId));
      loadPlayerModel(state.currentEval);
      if (onSelectSync) onSelectSync();
      renderCharCards(onEditChar, onSelectSync);
      showToast('Charakter gelöscht.');
    };
  });
}

export function showEndScreen(victory) {
  state.gameState = victory ? 'victory' : 'defeat';
  const { player } = state;
  const routeNames = (state.cityRoute || []).map(a => a.label.replace(' (Endkampf)', '')).join(' → ');
  document.getElementById('endTitle').textContent = victory ? 'Hochbrücke erobert!' : 'Niederlage';
  document.getElementById('endTitle').className = `text-3xl font-black mb-2 ${victory ? 'text-emerald-400' : 'text-rose-400'}`;
  document.getElementById('endDesc').innerHTML = victory
    ? `Du hast dich durch die Stadt bis zum Endkampf auf der Hochbrücke durchgeschlagen!<div class="mt-2 text-[11px] font-bold text-sky-300">Route: ${routeNames}</div>`
    : `Ausgeschieden in Arena ${state.wave}/${MAX_WAVES} (${state.cityRoute[state.cityIndex]?.label || ''}) auf Stufe ${player.stage}.<div class="mt-1.5 text-[10.5px] text-slate-400">Nächster Run generiert wieder einen neuen Weg!</div>`;
  document.getElementById('endStats').innerHTML = `
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Paraden</div><div class="text-lg font-black text-sky-400">${player.stats.parries}</div></div>
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Umwelt</div><div class="text-lg font-black text-emerald-400">${player.stats.env}</div></div>
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Besiegt</div><div class="text-lg font-black text-amber-400">${player.stats.kills}</div></div>
  `;
  document.getElementById('endOverlay').classList.remove('hidden');
}

import { ask } from './nav.js';
import { clock, dailyLabel, recordTime, bestToday } from '../world/daily.js';
import { showReport } from '../combat/report.js';
import { state, MAX_WAVES, boundParticles } from '../state.js';
import { stageProgress, nextDirName, record } from '../world/story.js';
import { save, loadSave } from '../progress.js';
import { sfx } from './audio.js';
import { STAGE_NAMES, ARCHETYPES, PATHS, getAllChars, getCharById, deleteCustomChar } from '../data/universeData.js';
import { evaluateChar } from '../data/dnaEngine.js';
import { camera, playerGroup } from '../world/arena3d.js';
import { loadPlayerModel } from '../world/characterMesh.js';

import { groundY } from '../world/terrain.js';
import { recordFeat } from '../data/book.js';

const THREE = window.THREE;

export { sfx };

export function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2000);
}

export function showStageBanner(stageNum, title) {
  const b = document.getElementById('stageBanner');
  document.getElementById('stageBannerSub').textContent = `Partikel-Evolution · Stufe ${stageNum}/4`;
  document.getElementById('stageBannerTitle').textContent = title;
  b.classList.add('show');
  clearTimeout(showStageBanner._t);
  showStageBanner._t = setTimeout(() => b.classList.remove('show'), 2100);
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
  state.fcts.push({ el, x: x + (Math.random() - 0.5) * 0.6, y: y + groundY(x, z), z, vy: 2.3, life: 0.95, maxLife: 0.95 });
}

export function updateFcts(dt) {
  const v = new THREE.Vector3();
  // HP-Balken folgt der Figur, auch beim Sprung
  const p = state.player, hpEl = document.getElementById('playerHp');
  v.set(p.x, playerGroup.position.y + 3.0, p.z).project(camera);
  hpEl.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
  hpEl.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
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
  // Fortschritt bis zur nächsten Stufe: in der Story zählt Erfahrung aus besiegten Gegnern
  if (state.story) player.resXp = stageProgress(state.story.streak, player.stage);
  document.getElementById('hudStageBadge').textContent = `Stufe ${player.stage} · ${STAGE_NAMES[player.stage]}`;
  document.getElementById('hudResText').textContent = player.stage >= 4 ? 'MAX' : `${Math.round(player.resXp)}%`;
  document.getElementById('hudResFill').style.width = player.stage >= 4 ? '100%' : `${Math.min(100, player.resXp)}%`;
  document.getElementById('hudHpText').textContent = Math.ceil(player.hp);
  document.getElementById('hudDpsRow').classList.toggle('hidden', state.gameMode !== 'train');
  document.getElementById('hudHpFill').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

  // Abgerundet: 100 % steht erst da, wenn wirklich nichts mehr draußen liegt
  const pPct = Math.floor((player.pool / player.maxPool) * 100 + 0.01);
  const bPct = Math.round((boundParticles() / player.maxPool) * 100);
  document.getElementById('hudPoolText').textContent = bPct ? `${pPct}% · ${bPct}% gebunden` : `${pPct}%`;
  document.getElementById('hudBoundFill').style.width = `${Math.min(100, bPct)}%`;
  document.getElementById('hudPoolFill').style.width = `${Math.max(0, pPct)}%`;
  document.getElementById('hudWaveBadge').textContent = state.story ? `Gebiet ${state.story.area + 1} · ✦ ${state.story.res}` : state.gameMode === 'run' ? `Welle ${state.wave}/${MAX_WAVES}` : 'Training';
  const raider = state.enemies.find(en => en.raid);
  document.getElementById('hudEnemyText').textContent = state.story && !state.story.active && state.story.area > 0 ? `➤ ${state.story.fork ? 'Zwei Wege' : nextDirName(state.story)}` : state.gateOpen ? '↑ Zum Tor' : raider ? `⚔ ${raider.raid.ch.name}` : `Gegner: ${state.enemies.length}`;
  document.getElementById('mobRecCount').textContent = String(state.constructs.length + state.motes.length);


  const now = performance.now();
  state.dmgEvents = state.dmgEvents.filter(e => now - e.t <= 3000);
  document.getElementById('hudLastHit').textContent = state.lastHitVal ? `-${state.lastHitVal}` : '—';
  document.getElementById('hudDps').textContent = String(Math.round(state.dmgEvents.reduce((s, e) => s + e.v, 0) / 3));

  document.getElementById('hudBadges').innerHTML = player.mods.badges.map(b =>
    `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300">${b}</span>`
  ).join('');
}

export function renderCharCards(onEditChar, onSelectSync) {
  const grid = document.getElementById('charGrid');
  const own = state.gameMode === 'story';
  const list = getAllChars().filter(ch => !own || ch.custom);
  grid.innerHTML = !list.length ? `<div class="col-span-2 sm:col-span-5 rounded-xl p-4 bg-slate-900/80 border border-violet-500/50 text-center">
      <div class="text-sm font-black text-white mb-1">Die Story spielst du mit deinem eigenen Charakter</div>
      <div class="text-[11px] text-slate-300">Erstelle ihn unten in wenigen Schritten. Die fertigen Figuren findest du im Mini-Run.</div>
    </div>` : list.map(ch => {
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
      const id = b.dataset.del;
      ask({
        title: `„${getCharById(id).name}“ löschen?`,
        text: 'Der Charakter und sein Spielstand mit Level, Malen und Welt sind dann weg. Das lässt sich nicht rückgängig machen.',
        yes: 'Endgültig löschen',
        onYes: () => {
          deleteCustomChar(id);
          if (state.selectedCharId === id) state.selectedCharId = 'jonas';
          state.currentEval = evaluateChar(getCharById(state.selectedCharId));
          loadPlayerModel(state.currentEval);
          if (onSelectSync) onSelectSync();
          renderCharCards(onEditChar, onSelectSync);
          document.getElementById('btnStart')?.dispatchEvent(new CustomEvent('chargone'));
          showToast('Charakter gelöscht.');
        }
      });
    };
  });
}

// Tagesarena: Zeit, Bestzeit und ein Satz zum Verschicken
function showDaily(victory) {
  let box = document.getElementById('endDaily');
  if (!state.daily) { box?.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'endDaily'; box.className = 'death-report'; document.getElementById('endDesc').after(box); }
  const { key, time } = state.daily, name = getCharById(state.selectedCharId).name.replace(/</g, '&lt;');
  const best = victory ? recordTime(key, time, name) : bestToday(key);
  const line = victory ? `Partikelverse Tagesarena ${dailyLabel(key)}: ${clock(time)} mit ${name}` : `Partikelverse Tagesarena ${dailyLabel(key)}: Welle ${state.wave} von ${MAX_WAVES} nach ${clock(time)} mit ${name}`;
  box.innerHTML = `<p><b>${victory ? `Deine Zeit: ${clock(time)}` : `Gefallen in Welle ${state.wave} nach ${clock(time)}`}</b></p>
    <p>${best ? `Bestzeit heute: ${clock(best.time)} mit ${best.name}` : 'Heute noch keine Bestzeit.'}</p>
    <p id="dailyLine" style="user-select:all;-webkit-user-select:all">${line}</p>
    <button id="btnDailyCopy" class="sheet-btn">Ergebnis kopieren</button>`;
  const btn = document.getElementById('btnDailyCopy');
  btn.onclick = () => {
    const done = () => { btn.textContent = 'Kopiert'; }, fail = () => { btn.textContent = 'Text oben markieren und kopieren'; };
    if (navigator.clipboard) navigator.clipboard.writeText(line).then(done, fail); else fail();
  };
}

// Mini-Run mit eigenem Charakter, der noch wachsen kann: zeigen, wie knapp es war und wo es weitergeht
function showLab(victory) {
  document.getElementById('btnEnter')?.remove?.();
  const ch = state.currentEval?.raw, cap = state.stageCap || 4;
  if (state.story || state.gameMode !== 'run' || !ch?.custom || cap >= 4) return;
  const desc = document.getElementById('endDesc'), boss = state.enemies.find(e => e.type === 'boss');
  if (victory) {
    const first = cap < 3 && recordFeat(ch.id, ch.name);
    desc.textContent = `${ch.name} hat den Boss schon auf Stufe ${cap} bezwungen!${first ? ' Das steht jetzt im Entdeckungsbuch.' : ''} In der Story erwacht noch mehr.`;
  } else {
    const how = boss ? `Boss bei ${Math.max(1, Math.round(boss.hp / boss.maxHp * 100))} %.` : `Welle ${state.wave} von ${MAX_WAVES}.`;
    desc.textContent = `${how} ${ch.name} ist erst auf Stufe ${cap}. In der Story erwacht mehr.`;
  }
  const btn = document.createElement('button'), retry = document.getElementById('btnRetry');
  btn.id = 'btnEnter'; btn.className = 'px-5 py-2.5 rounded-xl font-black text-xs uppercase bg-amber-400 text-slate-950';
  btn.textContent = loadSave(ch.id).seed === null ? 'Welt betreten' : 'Zur Story';
  btn.onclick = () => window.dispatchEvent(new CustomEvent('enterstory'));
  retry.parentElement?.insertBefore(btn, retry);
}

export function showEndScreen(victory) {
  state.gameState = victory ? 'victory' : 'defeat';
  const { player } = state;
  document.getElementById('endTitle').textContent = victory ? 'Arena gemeistert!' : 'Niederlage';
  document.getElementById('endTitle').className = `text-3xl font-black mb-2 ${victory ? 'text-emerald-400' : 'text-rose-400'}`;
  document.getElementById('endDesc').textContent = state.story
    ? `Gefallen in Gebiet ${state.story.area + 1} auf Stufe ${player.stage}. Dein Rekord: Gebiet ${record(state.story.area + 1)}.${save().orb ? ` ✦ ${save().orb.amount} Resonanz liegt dort, wo du gefallen bist.` : ''}${state.enemies.some(en => en.raid) ? ` ${state.enemies.find(en => en.raid).raid.ch.name} zieht weiter und kommt an dieser Stelle nicht wieder.` : ''}`
    : victory
      ? 'Du hast alle 4 Wellen bis Stufe 4 (Symbiose) bezwungen!'
      : `Ausgeschieden in Welle ${state.wave}/${MAX_WAVES} auf Stufe ${player.stage}.`;
  showLab(victory);
  document.getElementById('btnRetry').textContent = state.story ? (save().point ? 'Am Ruheort weiter' : 'Nochmal (gleiche Welt)') : 'Nochmal';
  document.getElementById('endStats').innerHTML = `
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Paraden</div><div class="text-lg font-black text-sky-400">${player.stats.parries}</div></div>
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Umwelt</div><div class="text-lg font-black text-emerald-400">${player.stats.env}</div></div>
    <div class="rounded-lg bg-slate-900/90 p-2 border border-slate-700"><div class="text-slate-400">Besiegt</div><div class="text-lg font-black text-amber-400">${player.stats.kills}</div></div>
  `;
  showReport(victory);
  showDaily(victory);
  document.getElementById('endOverlay').classList.remove('hidden');
}

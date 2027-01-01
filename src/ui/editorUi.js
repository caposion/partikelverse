import { loadSave, slotsFor, markCount } from '../progress.js';
import { crownUnlocked } from '../data/introState.js';
import { unlockedPatterns } from '../data/book.js';
import { OUTFITS, ACCESSORIES, PATTERNS, BROWS, SCRATCHES, PAINTS } from '../data/appearance.js';
import { state } from '../state.js';
import {
  ARCHETYPES, PATHS, TALENTS, MASTERIES, ZONES, MARK_NAMES,
  makeDefaultZones, upsertCustomChar, getCharById, getAllChars
} from '../data/universeData.js';
import { evaluateChar } from '../data/dnaEngine.js';
import { loadPlayerModel } from '../world/characterMesh.js';
import { HAIR_STYLES, BEARD_STYLES } from '../world/hair.js';
import { HEADGEAR, BODIES, oneOnBack } from '../data/appearance.js';
import { TROPHIES, hasTrophy } from '../data/trophies.js';
import { syncStageVisuals } from '../combat/evolution.js';
import { ROUTES, routeOf, markType } from '../combat/routing.js';
import { legKey } from '../data/legMoves.js';
import { armKey } from '../data/armMoves.js';
import { STRIKE } from '../combat/strikeMarks.js';
import { sfx, showToast, renderCharCards } from './hud.js';
import { createParticleView } from './particleView.js';

let draft = null;
let focusedZone = 'rightArm';
let revealAt = 0;
const particles = createParticleView();
let callbacks = { onStartGame: null, onReturnMenu: null };

// Großer Zahlenraum: derselbe Seed zweimal ist praktisch ausgeschlossen
// Wie im Spiel: ein angeborenes Mal geht vor, sonst entscheidet das Element
function bodyType(ev, zone) {
  if (ev.raw.gen >= 4 && zone !== 'legs') {
    // Ab gen 4: rechts die Waffe (kein Knopf), links der Helfer
    const own = ev.raw.zones?.[zone]?.m;
    return zone === 'leftArm' && own && own !== 'none' ? armKey(own, ev.t1.elem) : null;
  }
  const m = ev.raw.gen >= 3 && ev.raw.zones?.[zone]?.m;
  if (m && m !== 'none') return zone === 'legs' ? legKey(m, markType(m, ev.t1.elem), ev.t1.elem) : markType(m, ev.t1.elem);
  return zone === 'legs' ? routeOf(ev).legs : zone === 'rightArm' ? routeOf(ev).arms : null;
}

// Ein ausgelöstes, noch nicht fertiggestelltes Ergebnis bleibt liegen: kein Neuwürfeln durch Schließen
const PENDING = 'partikelverse_pending';
const pending = {
  get() { try { return JSON.parse(localStorage.getItem(PENDING)); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem(PENDING, JSON.stringify(v)) : localStorage.removeItem(PENDING); } catch (e) { /* ohne Speicher gilt es nur bis zum Schließen */ } }
};

const newSeed = () => 1 + Math.floor(Math.random() * 2147480000);

// Kurze Erschaffung: Archetyp und Weg wählen, den Rest würfelt das Spiel (wirklich alles, auch die Male)
let quick = false;
const any = list => list[Math.floor(Math.random() * list.length)];
const between = id => { const el = document.getElementById(id), a = Number(el.min) || 0, b = Number(el.max) || 100; return a + Math.floor(Math.random() * (b - a + 1)); };

function rollDetails() {
  draft.t1 = any(TALENTS).id;
  draft.t2 = any(TALENTS).id;
  draft.mastery = any(MASTERIES);
  draft.density = 8 + Math.floor(Math.random() * 88);
}
function rollBody() {
  const marks = [...document.getElementById('edZoneMarkSel').options].map(o => o.value).filter(v => v !== 'none');
  const zones = makeDefaultZones(), free = Object.keys(zones);
  for (let n = 0; n < slotsFor(1) && marks.length; n++) {
    const zone = free.splice(Math.floor(Math.random() * free.length), 1)[0];
    zones[zone] = { m: any(marks), f: Math.random() < 0.5 };
  }
  draft.zones = zones;
  draft.mass = between('edMass');
  draft.age = between('edAge');
}

function renderQuick() {
  [document.getElementById('edTalent1'), document.getElementById('edDensity')].forEach(el => el.closest?.('.rounded-xl')?.classList.toggle('hidden', quick));
  let more = document.getElementById('btnEdMore');
  if (!more && quick) {
    more = document.createElement('button');
    more.id = 'btnEdMore'; more.className = 'sheet-btn';
    document.getElementById('edPathGrid').parentElement.after(more);
  }
  if (!more) return;
  more.textContent = 'Genauer festlegen';
  more.classList.toggle('hidden', !quick);
  more.onclick = () => { quick = false; sfx.ui(); renderStep1(); };
}

function createBlankDraft() {
  return {
    body: 'm',
    id: 'custom_' + Date.now(),
    custom: true,
    name: 'Unikat #' + Math.floor(100 + Math.random() * 899),
    nick: 'Funke',
    archetype: 'entropy',
    path: 1,
    t1: 'feuer',
    t2: 'metall',
    mastery: MASTERIES[0],
    density: 55,
    gen: 6,
    seed: newSeed(),
    mass: 52,
    age: 29,
    zones: makeDefaultZones()
  };
}

export function openEditor(existingChar = null) {
  const waiting = !existingChar && pending.get();
  draft = existingChar ? JSON.parse(JSON.stringify(existingChar)) : waiting || createBlankDraft();
  if (!draft.zones) draft.zones = makeDefaultZones();
  if (!draft.mastery) draft.mastery = MASTERIES[0];
  if (draft.mass === undefined) draft.mass = 52;
  if (draft.age === undefined) draft.age = 29;
  if (!existingChar) {
    delete draft.overrideColors; delete draft.lmbName; delete draft.rmbName; delete draft.recName;
  }

  quick = !existingChar && !waiting && !getAllChars().some(c => c.custom);
  focusedZone = 'rightArm';
  state.gameState = 'editor';
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('editorOverlay').classList.remove('hidden');

  setEditorStep(existingChar ? 4 : waiting ? 2 : 1);
  if (waiting) showToast('Dein Partikel steht schon fest. Stelle ihn fertig.');
}

function setEditorStep(step) {
  state.editorStep = step;
  const titles = {
    1: 'Schritt 1: Partikel-Anlagen (Verdeckt)',
    2: 'Schritt 2: Partikel-Enthüllung',
    3: 'Schritt 3: Körper als Leiter (Verdeckt)',
    4: 'Schritt 4: Finaler Charakter (Vollständige Ansicht)'
  };
  document.getElementById('edStepTitle').textContent = titles[step];

  // Backdrop & shell transparent in Step 4 so the 3D character spotlight is 100% unobstructed!
  const overlay = document.getElementById('editorOverlay');
  const shell = document.getElementById('editorShell');
  if (step === 4) {
    overlay.classList.remove('bg-slate-950/88', 'backdrop-blur-md');
    overlay.classList.add('bg-slate-950/15');
    shell.classList.remove('max-w-4xl', 'glass-strong', 'border-slate-600/50');
    shell.classList.add('max-w-6xl', 'bg-transparent', 'border-transparent', 'shadow-none');
  } else {
    overlay.classList.add('bg-slate-950/88', 'backdrop-blur-md');
    overlay.classList.remove('bg-slate-950/15');
    shell.classList.add('max-w-4xl', 'glass-strong', 'border-slate-600/50');
    shell.classList.remove('max-w-6xl', 'bg-transparent', 'border-transparent', 'shadow-none');
  }

  overlay.classList.toggle('lk', step === 4);
  if (step === 4) { state.menuOrbit = 0.35; state.lookFocus = lookTab === 'hair' || lookTab === 'face' ? 'head' : 'body'; }

  [1, 2, 3, 4].forEach(n => {
    document.getElementById(`edStep${n}`).classList.toggle('hidden', n !== step);
  });

  document.getElementById('edStepper').innerHTML = [1, 2, 3, 4].map(n => `
    <span class="px-2 py-0.5 rounded-full border ${n === step ? 'bg-sky-500 text-slate-950 border-sky-400' : n < step ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' : 'bg-slate-900 text-slate-500 border-slate-700'}">${n}</span>
  `).join('');

  if (step === 1) renderStep1();
  if (step === 2) renderStep2();
  if (step === 3) renderStep3();
  if (step === 4) renderStep4();
}

// Mann oder Frau: nur hier wählbar, danach bleibt es. Reine Optik.
function renderBodyChoice(anchor) {
  let box = document.getElementById('edBody');
  if (!box) {
    box = document.createElement('div');
    box.id = 'edBody'; box.className = 'rounded-xl bg-slate-900/80 border border-slate-700/70 p-3';
    anchor.before(box);
  }
  box.innerHTML = `<div class="text-[10px] font-black uppercase tracking-wider text-sky-400 mb-2">Körperform (gilt dauerhaft, nur Optik)</div>
    <div style="display:flex;gap:6px">${BODIES.map(([v, t]) => `<button data-eb="${v}" style="flex:1" class="p-2 rounded-xl border text-xs font-extrabold ${draft.body === v ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-slate-950 border-slate-700 text-slate-300'}">${t}</button>`).join('')}</div>`;
  box.querySelectorAll('[data-eb]').forEach(b => { b.onclick = () => { draft.body = b.dataset.eb; sfx.ui(); renderBodyChoice(anchor); }; });
}

function renderStep1() {
  renderQuick();
  const ag = document.getElementById('edArchGrid');
  renderBodyChoice(ag.parentElement);
  ag.innerHTML = Object.entries(ARCHETYPES).map(([id, a]) => `
    <button data-ea="${id}" class="p-2 rounded-xl border text-left transition ${draft.archetype === id ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'}">
      <div class="text-xs font-extrabold">${a.name}</div>
      <div class="text-[10px] text-slate-400 mt-0.5">${a.desc}</div>
    </button>
  `).join('');
  ag.querySelectorAll('[data-ea]').forEach(b => {
    b.onclick = () => {
      draft.archetype = b.dataset.ea;
      draft.path = ARCHETYPES[draft.archetype].paths[0];
      sfx.ui(); renderStep1();
    };
  });

  const pg = document.getElementById('edPathGrid');
  pg.innerHTML = ARCHETYPES[draft.archetype].paths.map(pid => `
    <button data-ep="${pid}" class="p-2 rounded-xl border text-left transition ${draft.path === pid ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'}">
      <div class="text-xs font-extrabold">Weg ${pid}: ${PATHS[pid].name}</div>
      <div class="text-[10px] text-slate-400">${PATHS[pid].desc}</div>
    </button>
  `).join('');
  pg.querySelectorAll('[data-ep]').forEach(b => {
    b.onclick = () => { draft.path = Number(b.dataset.ep); sfx.ui(); renderStep1(); };
  });

  const s1 = document.getElementById('edTalent1');
  const s2 = document.getElementById('edTalent2');
  if (!s1.options.length) {
    const opts = TALENTS.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    s1.innerHTML = opts; s2.innerHTML = opts;
  }
  s1.value = draft.t1; s2.value = draft.t2;

  const sm = document.getElementById('edMastery');
  if (!sm.options.length) {
    sm.innerHTML = MASTERIES.map(m => `<option value="${m}">${m}</option>`).join('');
  }
  sm.value = draft.mastery;

  document.getElementById('edDensity').value = draft.density;
  document.getElementById('edDensityVal').textContent = `${draft.density}%`;
}

// Seltene Zustände bleiben bis zum Aha-Moment verdeckt
function showBind(ev, hide = false) {
  const el = document.getElementById('edRevBind');
  el.textContent = hide ? '???' : ev.rare ? `✦ ${ev.bindType}` : ev.bindType;
  el.style.color = ev.rare && !hide ? '#fde68a' : '';
}

function renderStep2() {
  const go = document.getElementById('btnToStep3');
  go.dataset.text = go.dataset.text ?? go.textContent;
  go.textContent = quick ? 'Charakter fertigstellen →' : go.dataset.text;
  const note = document.getElementById('edSwatch1').parentElement?.nextElementSibling;
  if (note) {
    note.dataset.text = note.dataset.text ?? note.textContent;
    note.textContent = quick ? 'Wie dein Körper diese Partikel leitet, würfelt jetzt das Spiel.' : note.dataset.text;
  }
  const ev = evaluateChar(draft);
  particles.reset();
  // Aha-Moment: erst die gewohnte Farbe, dann flammt die seltene auf
  const aha = ev.special || ev.rare;
  revealAt = aha ? Date.now() + 1400 : 0;
  if (aha) setTimeout(() => {
    if (state.gameState !== 'editor' || state.editorStep !== 2 || evaluateChar(draft).dnaCode !== ev.dnaCode) return;
    particles.reset(); sfx.levelUp(); showToast(ev.rare ? `✦ Seltener Zustand: ${ev.rare.name}${ev.special ? ` in ${ev.special.name}` : ''}` : `✦ Seltene Farbe: ${ev.special.name}`);
    showBind(ev);
    document.getElementById('edRevForm').style.color = ev.css1;
    document.getElementById('edSwatch1').style.background = ev.css1;
  }, 1400);
  document.getElementById('edRevForm').textContent = ev.formName;
  document.getElementById('edRevForm').style.color = ev.special ? ev.special.base : ev.css1;
  showBind(ev, !!ev.rare);
  document.getElementById('edRevDna').textContent = ev.dnaCode;
  document.getElementById('edRevDeviation').textContent = ev.deviated
    ? `⚡ Evolutions-Abweichung! Effektive Dichte kippte auf ${ev.effectiveDensity}% → ${ev.formName}.`
    : `Stabile Ausprägung bei effektiver Dichte ${ev.effectiveDensity}% (${ev.formName}).`;
  document.getElementById('edRevQuirk').textContent = ev.quirk;
  document.getElementById('edSwatch1').style.background = ev.special ? ev.special.base : ev.css1;
  document.getElementById('edSwatch2').style.background = ev.css2;
}

function renderStep3() {
  document.getElementById('edName').value = draft.name;
  document.getElementById('edNick').value = draft.nick || '';
  document.getElementById('edMass').value = draft.mass;
  document.getElementById('edMassVal').textContent = `${draft.mass}%`;
  document.getElementById('edAge').value = draft.age;
  document.getElementById('edAgeVal').textContent = `${draft.age} J.`;

  const fz = draft.zones[focusedZone];
  document.getElementById('edFocusedZoneLbl').textContent = `Zone: ${ZONES[focusedZone]}`;
  document.getElementById('edZoneMarkSel').value = fz.m;
  document.getElementById('btnZoneOrigin').textContent = fz.f ? 'Ursprung: Erzwungen (Branding)' : 'Ursprung: Angeboren / Natürlich';

  document.querySelectorAll('#edBodySvg .svg-zone').forEach(el => {
    el.classList.toggle('focused', el.dataset.zone === focusedZone);
  });

  const ev = evaluateChar(draft);
  const coords = { head: [100, 44], torso: [100, 118], rightArm: [46, 136], leftArm: [154, 136], legs: [100, 222] };
  document.getElementById('edSvgMarks').innerHTML = Object.entries(draft.zones).map(([zid, z]) => {
    if (z.m === 'none') return '';
    const [x, y] = coords[zid];
    const col = z.f ? '#f59e0b' : ev.css1;
    if (z.m === 'ring') return `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${col}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="${col}" stroke-width="1.3" stroke-dasharray="3 2"/>`;
    if (z.m === 'spiral') return `<path d="M${x} ${y} m-2 0 a4 4 0 1 0 8 0 a8 8 0 1 0 -16 0" fill="none" stroke="${col}" stroke-width="2"/>`;
    if (z.m === 'leit') return `<line x1="${x}" y1="${y - 22}" x2="${x}" y2="${y + 22}" stroke="${col}" stroke-width="2.6"/>`;
    if (z.m === 'wabe') return `<polygon points="${x},${y - 11} ${x + 10},${y - 5} ${x + 10},${y + 5} ${x},${y + 11} ${x - 10},${y + 5} ${x - 10},${y - 5}" fill="none" stroke="${col}" stroke-width="2"/>`;
    return `<path d="M${x - 9} ${y - 10} L${x + 3} ${y} L${x - 4} ${y + 6} L${x + 9} ${y + 12}" fill="none" stroke="${col}" stroke-width="2.2"/>`;
  }).join('');

  const active = Object.entries(draft.zones).filter(([, z]) => z.m !== 'none');
  document.getElementById('edZoneChips').innerHTML = active.length
    ? active.map(([zid, z]) => `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-sky-300">${ZONES[zid]}: ${MARK_NAMES[z.m]}</span>`).join('')
    : '<span class="text-[10px] text-slate-500">Noch keine Male oder Narben gesetzt</span>';
}

function saveDraftToStorage() {
  const copy = JSON.parse(JSON.stringify(draft));
  copy.custom = true;
  delete copy.overrideColors; delete copy.lmbName; delete copy.rmbName; delete copy.recName;
  if (!copy.id || !copy.id.startsWith('custom_')) {
    copy.id = 'custom_' + Date.now();
    draft.id = copy.id;
  }
  upsertCustomChar(copy);
  state.selectedCharId = copy.id;
  renderCharCards(ch => openEditor(ch), syncStageVisuals);
  return copy;
}

function renderStep4() {
  const ev = evaluateChar(draft);
  state.currentEval = ev;
  state.player.stage = 3;
  loadPlayerModel(ev);
  syncStageVisuals();

  document.getElementById('edFinDnaBadge').textContent = ev.dnaCode;
  document.getElementById('edFinName').textContent = `${draft.name}${draft.nick ? ` „${draft.nick}“` : ''}`;
  document.getElementById('edFinSub').textContent = `${ARCHETYPES[draft.archetype].name} · Weg ${draft.path}: ${PATHS[draft.path].name} · ${ev.formName} (${ev.bindType})`;
  document.getElementById('edFinSub').style.color = ev.css1;
  document.getElementById('edFinQuirk').textContent = `✦ 20%-Eigenart: ${ev.quirk}`;

  renderLook();

  document.getElementById('edFinStats').innerHTML = [
    { l: 'HP', v: ev.hp, c: 'text-emerald-300' },
    { l: 'Verbrauch', v: `${Math.round(10000 / ev.poolMax)}%`, c: 'text-sky-300' },
    { l: 'Sammelradius', v: `${(1.35 + Math.min(0.9, ev.regen / 25)).toFixed(1)} m`, c: 'text-cyan-300' },
    { l: 'Tempo', v: ev.speed, c: 'text-amber-300' }
  ].map(s => `
    <div class="rounded-xl bg-slate-900/90 border border-slate-700 p-2">
      <div class="text-[9px] font-bold uppercase text-slate-400">${s.l}</div>
      <div class="mono text-sm font-black ${s.c}">${s.v}</div>
    </div>
  `).join('');

  document.getElementById('edFinRouting').innerHTML = `
    <div class="rounded-xl bg-slate-900/85 border border-slate-700/80 p-2.5">
      <div class="text-[9.5px] font-black uppercase text-slate-400">Körper-Routing</div>
      <div class="text-slate-200 mt-0.5"><strong>Beine:</strong> ${ROUTES[bodyType(ev, 'legs')].leg[1]}</div>
      <div class="text-slate-200"><strong>${ev.raw.gen >= 4 ? 'Schlagarm' : 'Rechter Arm'}:</strong> ${ev.raw.gen >= 4 ? STRIKE[ev.raw.zones?.rightArm?.m || 'none'][1] : ROUTES[bodyType(ev, 'rightArm')].arm[1]}</div>
      ${bodyType(ev, 'leftArm') ? `<div class="text-slate-200"><strong>Linker Arm:</strong> ${ROUTES[bodyType(ev, 'leftArm')].arm[1]}</div>` : ''}
    </div>
    <div class="rounded-xl bg-slate-900/85 border border-slate-700/80 p-2.5">
      <div class="text-[9.5px] font-black uppercase text-slate-400">Kampf-Kit &amp; Physis</div>
      <div class="text-slate-200 mt-0.5">${ev.lmbName} · ${ev.rmbName} · ${ev.recName}</div>
      <div class="text-slate-400">Masse ${draft.mass}% · Alter ${draft.age} J. · ${draft.mastery}</div>
    </div>
  `;

  document.getElementById('edFinBars').innerHTML = [
    { l: 'Überzug-Fläche', r: 'Kern-Härte', v: ev.bars.kern },
    { l: 'Regeneration', r: 'Kapazität', v: ev.bars.cap },
    { l: 'Schub-Tempo', r: 'Masse / HP', v: ev.bars.mass }
  ].map(b => `
    <div>
      <div class="flex justify-between text-[9.5px] font-bold text-slate-400 mb-0.5"><span>${b.l}</span><span>${b.r}</span></div>
      <div class="relative h-2 rounded-full bg-slate-950 border border-slate-700">
        <div class="absolute top-1/2 w-3 h-3 rounded-full border-2 border-slate-950" style="left:${b.v}%;background:${ev.css1};transform:translate(-50%,-50%)"></div>
      </div>
    </div>
  `).join('');

  const marksSummary = Object.entries(draft.zones)
    .filter(([, z]) => z.m !== 'none')
    .map(([zid, z]) => `${ZONES[zid]}: ${MARK_NAMES[z.m]}${z.f ? ' (Branding)' : ''}`);

  document.getElementById('edFinMarksAndConflicts').innerHTML = [
    `<div class="text-[10.5px] px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-300"><strong>Körper-Leiter:</strong> ${marksSummary.length ? marksSummary.join(' · ') : 'Unversehrter Fluss'}</div>`,
    ...ev.insights.map(ins => `
      <div class="text-[10.5px] px-2.5 py-1 rounded-lg border ${ins.type === 'warn' ? 'bg-amber-500/10 border-amber-500/45 text-amber-200' : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'}">${ins.text}</div>
    `)
  ].join('');

  // Stufe 1: keine Waffe und keine Aura verdecken die Kleidung
  highlightPreviewStage(1);
}

const HAIRS = HAIR_STYLES, BOOTS = [['0.09', 'Schuhe'], ['0.3', 'Stiefel'], ['0.5', 'Hohe Stiefel']];
const SKINS = ['#f2c7a5', '#e8ad80', '#c98d68', '#9a6444', '#6e4530', '#4a2e22'];
const HAIRCOLORS = ['#241c22', '#5a3520', '#9a5a28', '#d8b56a', '#c2471c', '#d8d4d0', '#1d4f66', '#5b3a86'];
const CLOTHCOLORS = ['#2f3440', '#55503f', '#14586e', '#2e2744', '#7c3a2e', '#44627a', '#3f5a34', '#c9a24a', '#c4c2bd', '#1b191f'];
const EYECOLORS = ['#3b2418', '#2a6f9e', '#3f7a4a', '#8a8f98', '#e0a020', '#b83a3a'];
const PAINTCOLORS = ['#b8342a', '#1b191f', '#e8e4da', '#2fb5c4', '#d7a21f', '#6d4aa8'];
// Jeder Reiter: [Art, Schlüssel, Beschriftung, Auswahl]
const TABS = [
  ['hair', 'Haare', [['pick', 'hair', 'Frisur', HAIRS], ['color', 'hairColor', 'Haarfarbe', HAIRCOLORS], ['pick', 'beard', 'Bart', BEARD_STYLES], ['pick', 'head', 'Kopfbedeckung', HEADGEAR]]],
  ['face', 'Gesicht', [['color', 'skin', 'Haut', SKINS], ['color', 'eyeColor', 'Augen', EYECOLORS], ['pick', 'brows', 'Brauen', BROWS], ['pick', 'scratch', 'Kratzer (nur Optik)', SCRATCHES], ['pick', 'paint', 'Bemalung', PAINTS], ['color', 'paintColor', 'Farbe der Bemalung', PAINTCOLORS]]],
  ['clothes', 'Kleidung', [['pick', 'outfit', 'Überwurf', OUTFITS], ['pick', 'top', 'Oberteil', [['langarm', 'Langarm'], ['shirt', 'Shirt'], ['weste', 'Ärmellos'], ['haut', 'Ohne']]], ['color', 'topColor', 'Farbe Oberteil', CLOTHCOLORS], ['pick', 'pants', 'Hose', [['lang', 'Lang'], ['kurz', 'Kurz']]], ['color', 'pantsColor', 'Farbe Hose', CLOTHCOLORS], ['pick', 'boots', 'Schuhwerk', BOOTS], ['pick', 'gloves', 'Handschuhe', [['ja', 'Ja'], ['nein', 'Nein']]]]],
  ['pattern', 'Muster', [['pick', 'pattern', 'Stoff', PATTERNS], ['color', 'color2', 'Zweite Farbe', CLOTHCOLORS]]],
  ['gear', 'Zubehör', [['multi', 'acc', 'Mehrere möglich (Rücken und Schultern: je eins)', ACCESSORIES]]],
  ['body', 'Körper', [['slider', 'height', 'Größe', 0.9, 1.1], ['slider', 'shoulders', 'Schultern', 0.82, 1.25], ['slider', 'chest', 'Brust', 0.82, 1.3], ['slider', 'waist', 'Taille', 0.78, 1.35], ['slider', 'hips', 'Hüfte', 0.85, 1.2], ['slider', 'arms', 'Arme', 0.75, 1.45], ['slider', 'legs', 'Beine', 0.8, 1.3]]],
  ['info', 'Info', []]
];
let lookTab = 'clothes';

const attr = v => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Speichern, Figur neu aufbauen, Reiter auffrischen
function applyLook(key, value) {
  draft.appearance = { ...(draft.appearance || {}), [key]: value };
  const stage = state.player.stage;
  saveDraftToStorage();
  state.currentEval = evaluateChar(draft);
  loadPlayerModel(state.currentEval);
  highlightPreviewStage(stage);
  renderLook();
}

function renderLook() {
  const a = { pants: 'lang', ...state.player.model.appearance };
  const tabs = document.getElementById('lkTabs');
  tabs.innerHTML = TABS.map(([id, label]) => `<button data-tab="${id}" class="lk-tab ${id === lookTab ? 'on' : ''}">${label}</button>`).join('');
  tabs.querySelectorAll('[data-tab]').forEach(b => {
    b.onclick = () => { lookTab = b.dataset.tab; state.lookFocus = lookTab === 'hair' || lookTab === 'face' ? 'head' : 'body'; sfx.ui(); renderLook(); };
  });
  const box = document.getElementById('edFinLook');
  box.classList.toggle('hidden', lookTab === 'info');
  document.getElementById('lkInfo').classList.toggle('hidden', lookTab !== 'info');

  if (lookTab === 'info') renderParticleBox();

  const chip = (key, v, t, on) => `<button class="lk-chip ${on ? 'on' : ''}" data-look="${key}" data-value="${v}">${t}</button>`;
  const row = ([kind, key, label, x, y]) => {
    if (key === 'pattern') x = [...x, ...unlockedPatterns()];
    if (key === 'acc' && crownUnlocked()) x = [...x, ['krone', 'Splitterkrone']];
    // Boss-Trophäen; den Wächter bekommt auch, wer ihn früher schon besiegt hat
    Object.entries(TROPHIES).forEach(([id, t]) => {
      if (t.slot === key && (hasTrophy(id) || (id === 'schleuse' && draft.id && loadSave(draft.id).far >= t.area))) x = [...x, [id, t.name]];
    });
    if (kind === 'slider') return `<label class="lk-slider"><span>${label}</span><input type="range" data-slide="${key}" min="${x}" max="${y}" step="0.01" value="${a[key]}"></label>`;
    let inner;
    if (kind === 'color') inner = x.map(c => `<button class="lk-swatch ${String(a[key]).toLowerCase() === c ? 'on' : ''}" style="background:${c}" data-look="${key}" data-value="${c}" aria-label="${c}"></button>`).join('')
      + `<input type="color" class="lk-own" data-slide="${key}" value="${a[key]}" aria-label="Eigene Farbe">`;
    else inner = x.map(item => {
      const [v, t] = Array.isArray(item) ? item : [item, item];
      return chip(key, v, t, kind === 'multi' ? (a[key] || []).includes(v) : String(a[key]) === String(v));
    }).join('');
    return `<div class="lk-row"><div class="lk-label">${label}</div><div class="lk-chips">${inner}</div></div>`;
  };
  const names = lookTab === 'body' ? `<div class="lk-names">${[['name', 'Name'], ['nick', 'Spitzname']].map(([key, label]) =>
    `<label>${label}<input type="text" maxlength="28" data-rename="${key}" value="${attr(draft[key])}"></label>`).join('')}</div>` : '';
  box.innerHTML = names + (TABS.find(t => t[0] === lookTab)[2] || []).filter(([, key]) => key !== 'beard' || a.body !== 'f').map(row).join('')
    + (lookTab === 'pattern' ? '<div class="lk-hint">Weitere Muster gibt es durch das Entdeckungsbuch.</div>' : '');

  // Umbenennen ändert nur die Anzeige: das Aussehen bleibt am ursprünglichen Namen hängen
  box.querySelectorAll('[data-rename]').forEach(el => {
    el.onchange = () => {
      const key = el.dataset.rename, value = el.value.trim();
      if (draft.lookName === undefined) { draft.lookName = draft.name; draft.lookNick = draft.nick || ''; }
      draft[key] = key === 'name' ? value || 'Unikat' : value;
      el.value = draft[key];
      saveDraftToStorage();
      state.currentEval = evaluateChar(draft);
      document.getElementById('edFinName').textContent = `${draft.name}${draft.nick ? ` „${draft.nick}“` : ''}`;
    };
  });
  box.querySelectorAll('[data-look]').forEach(el => {
    el.onclick = () => {
      const key = el.dataset.look, v = el.dataset.value;
      if (key === 'acc') applyLook(key, a.acc.includes(v) ? a.acc.filter(e => e !== v) : oneOnBack([...a.acc, v]));
      else applyLook(key, key === 'boots' ? Number(v) : v);
    };
  });
  box.querySelectorAll('[data-slide]').forEach(el => {
    el.onchange = () => applyLook(el.dataset.slide, el.type === 'range' ? Number(el.value) : el.value);
  });
}

function highlightPreviewStage(st) {
  state.player.stage = st;
  syncStageVisuals();
  document.querySelectorAll('.fin-st-btn').forEach(b => {
    const on = Number(b.dataset.prevst) === st;
    b.className = `fin-st-btn px-2.5 py-1 rounded-lg text-[10px] ${on ? 'font-extrabold bg-sky-500 text-slate-950' : 'font-bold text-slate-300 hover:text-white'}`;
  });
}

export function tickEditorParticleCanvas() {
  if (state.gameState !== 'editor' || !draft) return;
  const info = state.editorStep === 4 && lookTab === 'info';
  if (state.editorStep !== 2 && !info) return;
  const ev = evaluateChar(draft);
  particles.draw(document.getElementById(info ? 'lkParticles' : 'edParticleCanvas'), ev,
    ...(!info && Date.now() < revealAt ? [ev.special ? ev.special.base : ev.css1, null] : []));
}

// Info-Reiter: das Partikel-Fenster aus der Evolution sitzt oben
function buildParticleBox() {
  const box = document.createElement('div');
  box.innerHTML = `<style>
#lkPartBox { position: relative; height: 170px; margin-bottom: 10px; background: #020617; border: 3px solid #0d0a0c; border-radius: 12px; overflow: hidden; }
#lkPartBox canvas { display: block; width: 100%; height: 100%; }
.lk-pname { position: absolute; left: 8px; top: 8px; display: flex; flex-direction: column; background: rgba(2,6,23,.85); border: 1px solid #334155; border-radius: 8px; padding: 4px 9px; pointer-events: none; }
.lk-pname small { font-size: 9px; font-weight: 900; text-transform: uppercase; color: #94a3b8; }
.lk-pname b { font-size: 14px; line-height: 1.2; }
.lk-pname span { font-size: 10px; color: #cbd5e1; }
#lkPartBind { position: absolute; right: 8px; top: 8px; font-size: 10px; font-weight: 700; color: #e2e8f0; background: rgba(15,23,42,.9); border: 1px solid #334155; border-radius: 6px; padding: 4px 8px; }
</style><canvas id="lkParticles"></canvas>
    <div class="lk-pname"><small>Partikel-Form</small><b id="lkPartName"></b><span id="lkPartMix"></span></div><span id="lkPartBind" class="mono"></span>`;
  box.id = 'lkPartBox';
  document.getElementById('lkInfo').prepend(box);
}

function renderParticleBox() {
  const ev = evaluateChar(draft), set = (id, text) => { document.getElementById(id).textContent = text; };
  particles.reset();
  set('lkPartName', ev.formName); set('lkPartBind', ev.rare ? `✦ ${ev.bindType}` : ev.bindType);
  document.getElementById('lkPartBind').style.color = ev.rare ? '#fde68a' : '';
  document.getElementById('lkPartBind').title = ev.rare ? ev.rare.text : '';
  document.getElementById('lkPartName').style.color = ev.css1;
  const short = t => t.name.split(' /')[0];
  set('lkPartMix', ev.t1.id === ev.t2.id ? short(ev.t1) : `${short(ev.t1)} + ${short(ev.t2)}`);
}

function finalizeChar() {
  if (!draft.name.trim()) draft.name = 'Unikat';
  // Die im Intro verdiente Krone sitzt gleich auf dem ersten eigenen Charakter
  if (crownUnlocked() && !getAllChars().some(c => c.custom)) {
    loadPlayerModel(evaluateChar(draft));
    draft.appearance = { acc: [...(state.player.model.appearance?.acc || []), 'krone'] };
  }
  saveDraftToStorage();
  pending.set(null);
  sfx.levelUp();
  setEditorStep(4);
  showToast(`Finaler Charakter erstellt & gespeichert: ${draft.name}`);
}

export function initEditorUi(cbs) {
  callbacks = cbs;
  buildParticleBox();

  document.getElementById('edTalent1').onchange = e => { draft.t1 = e.target.value; };
  document.getElementById('edTalent2').onchange = e => { draft.t2 = e.target.value; };
  document.getElementById('edMastery').onchange = e => { draft.mastery = e.target.value; };
  document.getElementById('edDensity').oninput = e => {
    draft.density = Number(e.target.value);
    document.getElementById('edDensityVal').textContent = `${draft.density}%`;
  };

  document.getElementById('btnEdRandom1').onclick = () => {
    const archs = ['entropy', 'matter', 'mind'];
    const a = archs[Math.floor(Math.random() * 3)];
    draft.archetype = a;
    draft.path = ARCHETYPES[a].paths[Math.floor(Math.random() * 2)];
    draft.t1 = TALENTS[Math.floor(Math.random() * TALENTS.length)].id;
    draft.t2 = TALENTS[Math.floor(Math.random() * TALENTS.length)].id;
    draft.mastery = MASTERIES[Math.floor(Math.random() * MASTERIES.length)];
    draft.density = 8 + Math.floor(Math.random() * 88);
    draft.seed = draft.gen >= 2 ? newSeed() : 10000 + Math.floor(Math.random() * 89999);
    sfx.ui(); renderStep1(); showToast('Zufällige Anlagen vorbereitet!');
  };

  document.getElementById('btnTriggerEvo').onclick = () => {
    if (quick) rollDetails();
    draft.seed = draft.gen >= 2 ? newSeed() : 10000 + Math.floor(Math.random() * 89999);
    pending.set(draft);
    sfx.levelUp(); setEditorStep(2);
  };

  document.getElementById('btnToStep3').onclick = () => {
    sfx.ui();
    if (!quick) { setEditorStep(3); return; }
    rollBody();
    finalizeChar();
  };

  // Step 3 inputs
  document.getElementById('edName').oninput = e => { draft.name = e.target.value; };
  document.getElementById('edNick').oninput = e => { draft.nick = e.target.value; };
  document.getElementById('edMass').oninput = e => {
    draft.mass = Number(e.target.value);
    document.getElementById('edMassVal').textContent = `${draft.mass}%`;
  };
  document.getElementById('edAge').oninput = e => {
    draft.age = Number(e.target.value);
    document.getElementById('edAgeVal').textContent = `${draft.age} J.`;
  };
  document.querySelectorAll('#edBodySvg .svg-zone').forEach(el => {
    el.onclick = () => { focusedZone = el.dataset.zone; sfx.ui(); renderStep3(); };
  });
  document.getElementById('edZoneMarkSel').onchange = e => {
    const level = draft.id ? loadSave(draft.id).level : 1, max = slotsFor(level);
    if (e.target.value !== 'none' && draft.zones[focusedZone].m === 'none' && markCount(draft.zones) >= max) {
      showToast(`Höchstens ${max} Male oder Narben. Mehr gibt es durch Charakter-Level in der Story.`);
      renderStep3(); return;
    }
    draft.zones[focusedZone].m = e.target.value;
    renderStep3();
  };
  document.getElementById('btnZoneOrigin').onclick = () => {
    draft.zones[focusedZone].f = !draft.zones[focusedZone].f;
    sfx.ui(); renderStep3();
  };

  document.getElementById('btnBackStep2').onclick = () => { sfx.ui(); setEditorStep(2); };
  document.getElementById('btnFinalizeChar').onclick = finalizeChar;

  // Step 4 controls
  const stage = document.getElementById('lkStage');
  let dragX = null;
  stage.onpointerdown = e => { if (e.target.closest('button')) return; dragX = e.clientX; stage.setPointerCapture?.(e.pointerId); };
  stage.onpointermove = e => { if (dragX === null) return; state.menuOrbit += (e.clientX - dragX) * 0.012; dragX = e.clientX; };
  stage.onpointerup = stage.onpointercancel = () => { dragX = null; };
  document.querySelectorAll('.fin-st-btn').forEach(b => {
    b.onclick = () => { sfx.ui(); highlightPreviewStage(Number(b.dataset.prevst)); };
  });
  // Jeder Charakter ist einmalig: weder DNA kopieren noch den fertigen Look neu würfeln
  ['btnCopyFinDna', 'btnFinSkin'].forEach(id => document.getElementById(id)?.remove?.());
  document.getElementById('btnFinMenu').onclick = () => {
    if (callbacks.onReturnMenu) callbacks.onReturnMenu();
  };
  document.getElementById('btnFinPlay').onclick = () => {
    if (callbacks.onStartGame) callbacks.onStartGame();
  };
  document.getElementById('btnCloseEditor').onclick = () => {
    if (callbacks.onReturnMenu) callbacks.onReturnMenu();
  };
}

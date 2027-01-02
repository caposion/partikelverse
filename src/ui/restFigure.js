// Ruheort: die eigene Figur mit ihren Malen. Drehen, Körperteil antippen, nachsehen was es kann.
import { state } from '../state.js';
import { buildCharacterMesh } from '../world/characterMesh.js';
import { bodyRows } from './bodyOverview.js';
import { sfx, showToast } from './hud.js';
import { rankInfo, buyRank } from '../data/ranks.js';
import { save } from '../progress.js';

const ZONE_IDS = ['head', 'torso', 'rightArm', 'leftArm', 'legs'];
const NAMES = ['Kopf', 'Brust', 'R. Arm', 'L. Arm', 'Beine'];
// Blickhöhe und Abstand je Ausschnitt
const VIEWS = { all: [1.25, 4.9], head: [2.15, 1.9], torso: [1.7, 2.6], rightArm: [1.4, 3], leftArm: [1.4, 3], legs: [0.65, 3.2] };
const COLORS = { mark: 0xfbbf24, ink: 0x22d3ee, sleep: 0x8b8b95 };

let view = null, figure = null, key = '', focus = null, angle = 0.35, onPick = null, onBuy = null, mode = 'rank';
const cam = { x: 0, y: 1.25, d: 4.9 };

const CSS = `
.rf{margin-bottom:8px}
.rf canvas{display:block;width:100%;height:230px;border-radius:12px;background:radial-gradient(ellipse at 50% 40%,#26334d,#0b1020 75%);border:1px solid rgba(245,158,11,.35);touch-action:pan-y;cursor:grab}
.rf-chips{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:6px}
.rf-chips button{border:1px solid #334155;border-radius:8px;padding:6px 2px;font-size:10.5px;white-space:nowrap;font-weight:900;color:#fff;background:#0f172a}
.rf-chips button.on{border-color:#fcd34d;background:#422d08}
.rf-chips i{display:inline-block;width:6px;height:6px;border-radius:99px;margin-right:3px;background:#334155}
.rf-info{margin-top:6px;padding:8px 10px;border-radius:10px;background:#0f172a;border:1px solid #334155;font-size:11.5px;color:#cbd5e1}
.rf-info b{color:#fff}
.rf-list button{display:flex;justify-content:space-between;gap:8px;width:100%;margin-top:4px;padding:7px 8px;border-radius:8px;border:1px solid #334155;background:#111c33;color:#fff;font-size:11.5px;text-align:left}
.rf-list span{color:#fcd34d;white-space:nowrap}
.rf-rank{margin-top:6px;border-top:1px solid #334155;padding-top:6px}
.rf-rank ul{list-style:none;margin:3px 0 0;padding:0}
.rf-rank li{padding:1px 0;color:#64748b}
.rf-rank li.got{color:#fde68a}
.rf-rank li.next{color:#fff}
.rf-rank button{margin-top:6px;width:100%;border-radius:8px;border:1px solid #fcd34d;background:#92400e;color:#fff;font-weight:900;font-size:12px;padding:8px}
.rf-rank button:disabled{opacity:.5;background:#1e293b;border-color:#475569}`;

function setup() {
  const THREE = window.THREE;
  const root = document.createElement('div'); root.className = 'rf';
  const style = document.createElement('style'); style.textContent = CSS;
  const canvas = document.createElement('canvas');
  const chips = document.createElement('div'); chips.className = 'rf-chips';
  const info = document.createElement('div'); info.className = 'rf-info';
  root.append(style, canvas, chips, info);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1.5, 0.1, 40);
  const sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(2.5, 4, 3);
  scene.add(sun, new THREE.HemisphereLight(0xdbe7ff, 0x3b2f4a, 0.65));
  const turn = new THREE.Group(); scene.add(turn);

  // Ziehen dreht die Figur, kurzes Antippen wählt das nächste Körperteil
  let down = null;
  canvas.onpointerdown = e => { down = { x: e.clientX, y: e.clientY, a: angle, moved: false }; canvas.setPointerCapture?.(e.pointerId); };
  canvas.onpointermove = e => {
    if (!down) return;
    if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
    if (down.moved) angle = down.a + (e.clientX - down.x) * 0.012;
  };
  canvas.onpointercancel = () => { down = null; };
  canvas.onpointerup = e => {
    const tap = down && !down.moved; down = null;
    if (!tap || !figure) return;
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 70;
    ZONE_IDS.forEach(z => {
      const v = figure.spots[z].clone(); v.applyMatrix4(turn.matrixWorld).project(camera);
      const d = Math.hypot((v.x + 1) / 2 * r.width - mx, (1 - v.y) / 2 * r.height - my);
      if (d < bd) { bd = d; best = z; }
    });
    if (best || mode === 'rank') select(best === focus ? null : best);
  };
  return { root, canvas, chips, info, renderer, scene, camera, turn, running: false };
}

function select(zone) {
  focus = zone; sfx.ui(); describe();
  onPick?.(zone);
}

// Was steht unter der Figur?
function rankHtml() {
  const i = focus && rankInfo(focus);
  if (!i) return '';
  const list = i.texts.map((t, n) => `<li class="${n < i.rank ? 'got' : n === i.rank ? 'next' : ''}">${n < i.rank ? '✔' : '○'} <b>+${n + 1}</b> ${t}</li>`).join('');
  const button = !i.next ? '' : `<button data-rank ${i.block ? 'disabled' : ''}>+${i.next} für ✦ ${i.cost}${i.block ? ` · ${i.block}` : ''}</button>`;
  return `<div class="rf-rank">Rang +${i.rank} · ${i.kind === 't' ? 'Tattoo, der Tod halbiert den Rang' : 'bleibt für immer'} · du hast ✦ ${save().res}<ul>${list}</ul>${button}</div>`;
}

// Ohne Auswahl: alle Zeichen auf einen Blick, Male und Tattoos
function overview() {
  const list = ZONE_IDS.map((z, n) => {
    const i = rankInfo(z);
    if (!i && free.includes(z)) return `<button data-open="${z}"><b>${NAMES[n]}</b><span style="color:#94a3b8">frei</span></button>`;
    return i ? `<button data-open="${z}"><b>${NAMES[n]} · ${i.kind === 't' ? `${i.name === 'Tattoo' ? '' : `${i.name}-`}Tattoo` : i.name}</b><span>Rang ${i.rank}${i.next && !i.block ? ` ▲ ✦ ${i.cost}` : ''}</span></button>` : '';
  }).join('');
  return list ? `Hier levelst du <b>Male und Tattoos</b> · du hast ✦ ${save().res}<div class="rf-list">${list}</div>`
    : 'Zieh zum Drehen, tippe auf ein Körperteil.';
}

function describe() {
  const rows = bodyRows();
  view.chips.innerHTML = rows.map((r, i) => {
    const sleeping = r.marks.includes('schläft'), ink = r.marks.includes('Tattoo');
    const dot = !r.has ? '' : `style="background:#${COLORS[ink ? 'ink' : sleeping ? 'sleep' : 'mark'].toString(16)}"`;
    return `<button data-zone="${ZONE_IDS[i]}" class="${focus === ZONE_IDS[i] ? 'on' : ''}"><i ${dot}></i>${NAMES[i]}</button>`;
  }).join('');
  view.chips.querySelectorAll('button').forEach(b => { b.onclick = () => select(b.dataset.zone === focus && mode === 'rank' ? null : b.dataset.zone); });
  const row = focus && rows[ZONE_IDS.indexOf(focus)];
  view.info.innerHTML = !row ? overview()
    : `<b>${row.label}</b> · ${row.marks}${row.ability ? `<div style="margin-top:3px"><b>${row.ability.name}</b> ${row.ability.text}</div>` : ''}${mode === 'rank' ? rankHtml() : ''}`;
  view.info.querySelectorAll?.('[data-open]').forEach(b => { b.onclick = () => select(b.dataset.open); });
  const buy = view.info.querySelector?.('[data-rank]');
  if (buy) buy.onclick = () => {
    if (!buyRank(focus)) return;
    const i = rankInfo(focus);
    sfx.levelUp(); showToast(`${i.name} jetzt +${i.rank}`); describe(); onBuy?.();
  };
}

function build() {
  const THREE = window.THREE, p = state.player;
  const next = JSON.stringify([state.selectedCharId, p.runMarks, p.ink, p.zones, state.currentEval.weaponKind]);
  if (next === key && figure) return;
  key = next;
  if (figure) view.turn.remove(figure.group);
  const model = buildCharacterMesh(state.currentEval, false);
  model.applyMarkVisuals?.(p.runMarks, p.ink);
  const group = new THREE.Group(); group.add(model.group); view.turn.add(group);
  group.updateMatrixWorld(true);
  const hand = new THREE.Vector3(); (model.hand || model.armR).getWorldPosition(hand);
  const side = Math.sign(hand.x) || -1;
  const spots = {
    head: new THREE.Vector3(0, 2.2, 0.2), torso: new THREE.Vector3(0, 1.75, 0.25),
    rightArm: new THREE.Vector3(side * 0.55, 1.35, 0.15), leftArm: new THREE.Vector3(-side * 0.55, 1.35, 0.15),
    legs: new THREE.Vector3(0, 0.7, 0.2)
  };
  // Leuchtpunkte zeigen, wo ein Zeichen sitzt
  const rows = bodyRows();
  rows.forEach((r, i) => {
    if (!r.has) return;
    const color = COLORS[r.marks.includes('Tattoo') ? 'ink' : r.marks.includes('schläft') ? 'sleep' : 'mark'];
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color, depthTest: false }));
    dot.position.copy(spots[ZONE_IDS[i]]); dot.renderOrder = 10; group.add(dot);
  });
  figure = { group, spots };
}

function frame(now) {
  if (!view.running) return;
  if (!view.canvas.isConnected || !view.canvas.clientWidth) { view.running = false; return; }
  requestAnimationFrame(frame);
  const { canvas, renderer, camera, turn } = view, w = canvas.clientWidth, h = canvas.clientHeight;
  if (view.w !== w || view.h !== h) { view.w = w; view.h = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  turn.rotation.y = angle + (focus ? 0 : Math.sin(now * 0.0004) * 0.12);
  turn.updateMatrixWorld(true);
  const [y, d] = VIEWS[focus || 'all'];
  const spot = focus ? figure.spots[focus].clone().applyMatrix4(turn.matrixWorld) : null;
  cam.x += ((spot ? spot.x * 0.8 : 0) - cam.x) * 0.15; cam.y += (y - cam.y) * 0.15; cam.d += (d - cam.d) * 0.15;
  camera.position.set(cam.x, cam.y + 0.1, cam.d); camera.lookAt(cam.x, cam.y, 0);
  renderer.render(view.scene, camera);
}

// Figur oben in ein Feld des Ruheorts setzen; false, wenn der Browser das nicht kann
// mode 'rank' = Male (leveln), 'ink' = Tätowierer (ändern, ohne Ränge)
export function showFigure(host, pick, bought, next = 'rank', zone = null) {
  try {
    if (!host?.prepend) return false;
    view = view ?? setup();
    onPick = pick; onBuy = bought;
    if (mode !== next) { mode = next; focus = null; }
    if (mode === 'ink') focus = zone;
    view.canvas.style.height = mode === 'ink' ? '180px' : '';
    host.prepend(view.root);
    build(); describe();
    if (!view.running) { view.running = true; requestAnimationFrame(frame); }
    return true;
  } catch (e) {
    console.warn('Figur am Ruheort nicht verfügbar', e);
    view?.root.remove?.(); view = figure = null; key = '';
    return false;
  }
}
// Körperteile, an denen noch ein Mal Platz hat
let free = [];
export const figureZone = () => (mode === 'rank' ? focus : null);
export const setFree = list => { free = list; };
export const resetFigure = () => { mode = 'rank'; focus = null; cam.x = 0; cam.y = 1.25; cam.d = 4.9; angle = 0.35; };

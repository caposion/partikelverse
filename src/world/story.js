// Story-Modus: endlos neu gewürfelte Gebiete in wechselnden Formen, über Durchgänge verbunden
import { bakeStatic } from './bake.js';
import { ARENA_HALF, state, poolCap } from '../state.js';
import { mulberry32 } from '../data/dnaEngine.js';
import { makeLayout, loadArena } from './arenaGen.js';
import { themeGroup, worldGroup, dynamicGroup, box, container, addFloor, setOpenWorld, followFocus, setArenaLook, buildArenaProps, setMood } from './arena3d.js';
import { moodFor } from './weather.js';
import { ACTS, ROUTE } from '../data/storyData.js';
import { world, outside } from './bounds.js';
import { DOCK } from './terrain.js';
import { flat } from './comicStyle.js';
import { jerseyBarrier, sandbags } from './scenery.js';
import { setBiomeSource, BIOMES, GROUND } from './outskirts.js';

const THREE = window.THREE;
const SPACING = 40, GATE = 7, H = ARENA_HALF;
export const ZONE = 5; // Gebiete je Zone, am Ende steht ein Boss
const DIRS = { n: [0, -1, 'Norden'], e: [1, 0, 'Osten'], w: [-1, 0, 'Westen'] };
const opposite = { n: 's', s: 'n', e: 'w', w: 'e' };

// ---------- Fortschritt ----------
// Stufen nach Erfahrung aus besiegten Gegnern. Einmal erreicht, bleiben sie auch nach einem Tod (bis zur neuen Welt).
// Wer alles einmal besiegt, steigt damit nach etwa 6, 18 und 26 Gebieten auf.
const NEED = { 1: 0, 2: 350, 3: 1800, 4: 2880 };
const NEED_AREA = { 2: 6, 3: 18, 4: 26 };
// Gegner in einem neuen Gebiet zählen voll, wiederholte nur ein Drittel.
// Stufe 4 gibt es trotzdem nie vor Akt V.
export const REPEAT_XP = 1 / 3, STAGE4_FROM = 21;
// s.got merkt sich, wie viel das neueste Gebiet schon gegeben hat: auch mehrfaches Sterben darin bringt nicht mehr
export function gainXp(s, n, value) {
  if (n <= s.far) { s.streak += value * REPEAT_XP; return; }
  if (s.got?.n !== n) s.got = { n, v: 0 };
  const full = Math.min(value, Math.max(0, packXp(n) - s.got.v));
  s.got = { n, v: s.got.v + full };
  s.streak += full + (value - full) * REPEAT_XP;
}
export const stageAt = (xp, n) => (stageFor(xp) === 4 && n < STAGE4_FROM ? 3 : stageFor(xp));
// Gegner sind auf die späteren Stufen abgestimmt: langsamer aufsteigen soll nicht schwerer heißen
const STAGE_POWER = [0, 0.78, 1, 1.15, 1.3];
const BEFORE = n => [[15, 4], [8, 3], [3, 2]].find(([need]) => n >= need)?.[1] || 1;
const stageByArea = n => [4, 3, 2].find(st => n >= NEED_AREA[st]) || 1;
const ease = n => STAGE_POWER[stageByArea(n)] / STAGE_POWER[BEFORE(n)];
export const stageStreak = stage => NEED[stage] || 0;
export const stageFor = streak => [4, 3, 2].find(st => streak >= NEED[st] - 0.01) || 1;
export function stageProgress(streak, stage) {
  if (stage >= 4) return 100;
  return Math.max(0, Math.min(99, (streak - NEED[stage]) / (NEED[stage + 1] - NEED[stage]) * 100));
}
export const isBossArea = n => n % ZONE === 0;

// Gegnergruppe für Gebiet n (ab 1), wird mit jeder Zone größer und stärker
export function packFor(n) {
  const zone = Math.floor((n - 1) / ZONE), pos = (n - 1) % ZONE;
  const hpScale = (1 + Math.max(0, n - 5) * 0.06) * ease(n - 1), dmgScale = Math.min(1.8, 1 + Math.max(0, n - 5) * 0.025);
  const early = [{ small: 5 }, { small: 6, spit: 2 }, { small: 6, spit: 2, breaker: 1 }, { small: 7, spit: 2, ghost: 1 }];
  let pack;
  if (isBossArea(n)) pack = { boss: 1, small: 4 + Math.min(zone, 4), spit: Math.min(zone, 2), bossHp: Math.round(([520, 760, 1100][zone] || 1100 + (zone - 2) * 220) * ease(n - 1)) };
  else if (n < ZONE) pack = early[pos];
  else pack = { small: 6 + pos + Math.min(zone, 2), spit: 2 + Math.min(zone, 2), breaker: Math.min(3, zone + (pos > 1 ? 1 : 0)), ghost: pos > 0 ? Math.min(2, zone) : 0 };
  return { ...pack, hpScale, dmgScale };
}

// Erfahrung, die ein Gebiet bei vollem Räumen gibt
export function packXp(n) {
  const k = packFor(n);
  return (k.boss || 0) * 80 + (k.small || 0) * 5 + (k.spit || 0) * 6 + (k.breaker || 0) * 15 + (k.ghost || 0) * 14;
}
// Spielstände von früher zählten Gebiete statt Erfahrung
export function areasToXp(areas) {
  let xp = 0;
  for (let n = 1; n <= areas; n++) xp += packXp(n);
  return Math.round(xp + (areas % 1) * packXp(Math.floor(areas) + 1));
}

// ---------- Weg ----------
// Nur nach Norden, Osten oder Westen, nie direkt zurück: so überlappt auch endlos nichts
function extendPath(s, upTo) {
  while (s.dirs.length <= upTo) {
    const last = s.dirs[s.dirs.length - 1];
    const options = ['n', 'e', 'w'].filter(d => !(d === 'e' && last === 'w') && !(d === 'w' && last === 'e'));
    const rolled = options[Math.floor(s.rng() * options.length)], d = s.turns?.[s.dirs.length] || rolled;
    const [x, z] = s.cells[s.cells.length - 1];
    s.dirs.push(d); s.cells.push([x + DIRS[d][0], z + DIRS[d][1]]);
  }
}
export function makePath(seed, length = 6) {
  const s = newPath(seed);
  extendPath(s, length - 2);
  return { cells: s.cells, dirs: s.dirs };
}
const newPath = seed => ({ rng: mulberry32((seed ^ 0x5f3759df) >>> 0), cells: [[0, 0]], dirs: [] });

// ---------- Wahl zwischen zwei Toren ----------
const actOf = (s, i) => { const k = Math.floor(i / ZONE); return k < 6 ? s.acts[k] ?? k : k; };
// Bleibt nur noch ein Ort übrig, gibt es nichts zu wählen; am Ende steht immer der Nullpunkt
const fillActs = acts => (acts.length === 4 ? [...acts, [1, 2, 3, 4].find(a => !acts.includes(a)), 5] : acts);

// Nach Boss 1, 2 und 3: zwei verschiedene Orte hinter zwei verschiedenen Toren
function forkAt(s, i) {
  const k = (i + 1) / ZONE;
  if (![1, 2, 3].includes(k) || s.acts[k] !== undefined) return null;
  const rng = mulberry32((s.seed + k * 7919) >>> 0), rest = [1, 2, 3, 4].filter(a => !s.acts.includes(a));
  const acts = [0, 1].map(() => rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  const last = s.dirs[i - 1], others = ['n', 'e', 'w'].filter(d => d !== s.dirs[i] && d !== opposite[last]);
  return { dirs: [s.dirs[i], others[Math.floor(rng() * others.length)]], acts };
}

// Dieselbe Welt, falls man durch dieses Tor geht
function throughGate(s, i, dir, act) {
  const v = { ...s, ...newPath(s.seed), turns: { ...s.turns, [i]: dir }, acts: fillActs([...s.acts, act]), shapeOf: [...s.shapeOf] };
  extendPath(v, i + 1);
  return v;
}

function buildNext(s, i) {
  const fork = forkAt(s, i), from = areaAt(s, i);
  if (!fork) { buildArea(s, i + 1); return; }
  s.fork = { i, options: fork.dirs.map((dir, j) => {
    const view = throughGate(s, i, dir, fork.acts[j]), area = buildArea(view, i + 1);
    return { dir, act: fork.acts[j], view, area, passage: from.passages[j], sign: buildSign(from, from.passages[j], fork.acts[j]) };
  }) };
}

// Entschieden ist erst, wenn man im neuen Gebiet steht. Dann fällt das andere Tor zu.
function takeGate(s, way, api) {
  const other = s.fork.options.find(o => o !== way), { turns, acts, cells, dirs, rng, shapeOf } = way.view;
  Object.assign(s, { turns, acts, cells, dirs, rng, shapeOf, fork: null });
  ROUTE.acts = acts;
  removeArea(s, other.area);
  setGate(other.passage, false); other.sign.visible = false;
  areaAt(s, way.area.i - 1).passage = way.passage;
  refreshBounds(s); reclaim();
  api.route?.(acts, turns);
}

// ---------- Formen (Rechtecke [x0, x1, z0, z1] um die Gebietsmitte) ----------
const flip = ([x0, x1, z0, z1]) => [z0, z1, x0, x1];
const ARMS = { n: [-8, 8, -H, 0], s: [-8, 8, 0, H], e: [0, H, -8, 8], w: [-H, 0, -8, 8] };
export const SHAPES = {
  platz: { name: 'Platz', rects: () => [[-H, H, -H, H]] },
  gasse: { name: 'Lange Gasse', straight: true, rects: (sides, alongX) => [[-8, 8, -H, H]].map(r => alongX ? flip(r) : r) },
  winkel: { name: 'Winkel', turn: true, rects: sides => [[-8, 8, -8, 8], ...sides.map(d => ARMS[d])] },
  kreuz: { name: 'Kreuzung', rects: () => [[-7.5, 7.5, -H, H], [-H, H, -7.5, 7.5]] },
  hof: { name: 'Ringhof', rects: () => [[-H, H, -H, -5.5], [-H, H, 5.5, H], [-H, -5.5, -H, H], [5.5, H, -H, H]] },
  stege: { name: 'Stege', straight: true, rects: (sides, alongX) => [[-13, 13, 6, H], [-13, 13, -H, -6], [-9, 9, -9, 9]].map(r => alongX ? flip(r) : r) }
};

function pickShape(s, i, entry, exit) {
  if (i === 0 || isBossArea(i + 1)) return 'platz';
  const straight = entry === opposite[exit], before = s.shapeOf[i - 1];
  const rng = mulberry32((s.seed + i * 104729) >>> 0);
  const options = Object.keys(SHAPES).filter(k => k !== before && (straight ? !SHAPES[k].turn : !SHAPES[k].straight));
  return options[Math.floor(rng() * options.length)];
}

const inside = (rects, x, z, m = 0) => rects.some(([x0, x1, z0, z1]) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m);
// Sockelwände reichen bis in die Landschaft darunter
const DEPTH = -Math.min(...Object.values(GROUND)) + 0.3;
const rectAt = (cx, cz, [x0, x1, z0, z1]) => ({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1 });

// Raster aus allen Kanten: ergibt Bodenfelder ohne Überlappung und die Außenkanten für Mauern
function buildShell(area, open) {
  const { cx, cz, rects, layout, group } = area, colors = layout.theme.colors;
  const marks = i => [...new Set(rects.flatMap(r => [r[i], r[i + 1]]))].sort((a, b) => a - b);
  const xs = marks(0), zs = marks(2);
  const filled = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < zs.length - 1 && inside(rects, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2);
  const height = { n: 2.6, e: 1.7, w: 1.7, s: 0.7 };
  let count = 0;

  const wall = (side, from, to, at) => {
    const alongX = side === 'n' || side === 's', out = side === 'n' || side === 'w' ? -0.6 : 0.6;
    const outer = Math.abs(at) === H;
    // Lücke für den Durchgang
    const pieces = outer && open.includes(side) ? [[from, Math.min(to, -GATE / 2)], [Math.max(from, GATE / 2), to]] : [[from, to]];
    pieces.forEach(([a, b]) => {
      if (b - a < 0.4) return;
      const n = Math.ceil((b - a) / 4.5), len = (b - a) / n;
      const edge = at + out, mid0 = (a + b) / 2;
      box(group, alongX ? b - a : 1.2, DEPTH, alongX ? 1.2 : b - a, 0x55565a, cx + (alongX ? mid0 : edge), -DEPTH / 2 - 0.02, cz + (alongX ? edge : mid0), 0);
      for (let q = a + 0.6; q < b; q += 3.6) {
        const far = edge + out * 1.3;
        box(group, alongX ? 0.7 : 0.6, DEPTH - 0.5, alongX ? 0.6 : 0.7, 0x45464b, cx + (alongX ? q : far), -DEPTH / 2 - 0.4, cz + (alongX ? far : q), 0.05);
      }
      for (let k = 0; k < n; k++, count++) {
        const mid = a + len * (k + 0.5), px = cx + (alongX ? mid : at + out), pz = cz + (alongX ? at + out : mid);
        const tall = outer && len > 2.5 && (side === 'n' ? count % 4 !== 3 : side !== 's' && count % 3 === 0);
        if (tall) {
          // Zerschossene Container, im Norden hoch, an den Seiten niedriger
          const h = height[side] * (count % 2 ? 1 : 0.8);
          container(group, alongX ? len - 0.15 : 1.3, h, alongX ? 1.3 : len - 0.15, colors[count % colors.length], px, h / 2, pz);
        } else {
          jerseyBarrier(group, px, pz, len, alongX, side === 's' || !outer ? 0.8 : 1.15);
          if (count % 5 === 2) sandbags(group, px + (alongX ? 0 : out * 1.7), pz + (alongX ? out * 1.7 : 0), alongX ? 0 : Math.PI / 2);
        }
      }
    });
  };

  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (!filled(i, j)) continue;
      addFloor(layout.theme, cx + (xs[i] + xs[i + 1]) / 2, cz + (zs[j] + zs[j + 1]) / 2, xs[i + 1] - xs[i], zs[j + 1] - zs[j], group, cx, cz);
      if (!filled(i, j - 1)) wall('n', xs[i], xs[i + 1], zs[j]);
      if (!filled(i, j + 1)) wall('s', xs[i], xs[i + 1], zs[j + 1]);
      if (!filled(i - 1, j)) wall('w', zs[j], zs[j + 1], xs[i]);
      if (!filled(i + 1, j)) wall('e', zs[j], zs[j + 1], xs[i + 1]);
    }
  }
}

// Sperre im Durchgang; Pfosten werden grün, sobald er offen ist
function buildBarrier(parent, x, z, alongX) {
  const bars = new THREE.Group(), lamps = [];
  for (let i = 0; i < 6; i++) {
    const o = -GATE / 2 + (i + 0.5) * GATE / 6;
    box(bars, 0.28, 2.6, 0.28, 0x6b3b36, alongX ? x + o : x, 1.3, alongX ? z : z + o, 0.05);
  }
  box(bars, alongX ? GATE : 0.24, 0.3, alongX ? 0.24 : GATE, 0x6b3b36, x, 2.2, z, 0.05);
  parent.add(bars);
  [-1, 1].forEach(s => {
    const px = alongX ? x + s * (GATE / 2 + 0.3) : x, pz = alongX ? z : z + s * (GATE / 2 + 0.3);
    box(parent, 0.7, 3.4, 0.7, 0x2a2d33, px, 1.7, pz, 0.08);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: 0xb8473c }));
    lamp.position.set(px, 3.65, pz); parent.add(lamp); lamps.push(lamp);
  });
  return { bars, lamps, x, z };
}

// Verbindung vom Gebiet i zum nächsten
function buildPassage(area, dir) {
  const [dx, dz, name] = DIRS[dir], alongX = dz !== 0, { cx, cz, group, layout } = area;
  const mx = cx + dx * SPACING / 2, mz = cz + dz * SPACING / 2, len = SPACING - H * 2;
  addFloor(layout.theme, mx, mz, alongX ? GATE : len, alongX ? len : GATE, group, cx, cz);
  [-1, 1].forEach(s => box(group, alongX ? 0.6 : len - 1.2, 0.9, alongX ? len - 1.2 : 0.6, 0x3b414c,
    mx + (alongX ? s * (GATE / 2 + 0.3) : 0), 0.45, mz + (alongX ? 0 : s * (GATE / 2 + 0.3)), 0.05));
  box(group, alongX ? GATE + 1.2 : len, DEPTH, alongX ? len : GATE + 1.2, 0x4b4c52, mx, -DEPTH / 2 - 0.05, mz, 0);
  const barrier = buildBarrier(group, cx + dx * (H + 0.6), cz + dz * (H + 0.6), alongX);
  // Der Durchgang ragt in beide Gebiete hinein, damit man ohne Kante hindurchläuft
  const reach = len / 2 + 2.5, hx = alongX ? GATE / 2 : reach, hz = alongX ? reach : GATE / 2;
  return { dir, name, x: mx, z: mz, barrier, open: false, rect: { x0: mx - hx, x1: mx + hx, z0: mz - hz, z1: mz + hz } };
}

// Zone = ein gemeinsames Aussehen für 5 Gebiete
const zoneTheme = (s, i) => makeLayout(actOf(s, i) + 2, s.seed).theme;

// Straßenschild und Spuren des Bosses neben einem offenen Tor
const TRACE = { 1: 0x67e8f9, 2: 0x9aa7b5, 3: 0xe8edf3, 4: 0xff6a1f };
function buildSign(area, passage, act) {
  const g = new THREE.Group(), [dx, dz] = DIRS[passage.dir], rng = mulberry32(act * 97 + area.i);
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const x = c.getContext('2d');
  if (x) {
    x.fillStyle = '#1d4f73'; x.fillRect(0, 0, 512, 112); x.strokeStyle = '#e8edf3'; x.lineWidth = 8; x.strokeRect(10, 10, 492, 92);
    x.fillStyle = '#f4f7fa'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${ACTS[act].place.length > 15 ? 42 : 52}px sans-serif`; x.fillText(ACTS[act].place, 256, 60);
  }
  // Quer über dem Tor, zur Kamera gekippt
  const px = area.cx + dx * (H + 0.6), pz = area.cz + dz * (H + 0.6), side = dz === 0;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
  board.position.set(px - dx * 1.2, side ? 4.9 : 4.3, pz - (side ? GATE / 2 + 0.4 : 0)); board.rotation.x = -0.75; g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.7, 1.7, 0.12), flat(0x14171c));
  back.position.copy(board.position); back.position.y -= 0.07; back.position.z -= 0.08; back.rotation.x = -0.75; g.add(back);
  const put = (geo, color, a, b, y, opacity = 1) => {
    const m = new THREE.Mesh(geo, flat(color, opacity));
    m.position.set(px - dx * a + (dz ? b : 0), y, pz - dz * a + (dx ? b : 0)); g.add(m); return m;
  };
  for (let i = 0; i < 14; i++) {
    const a = 4.5 - i * 0.75 + rng() * 0.5, b = (rng() - 0.5) * 5.4, spin = rng() * 6.3, color = TRACE[act];
    if (act === 1) for (let k = 0; k < 3; k++) { const m = put(new THREE.BoxGeometry(0.62, 0.03, 0.09), k % 2 ? 0xffffff : color, a + (k % 2) * 0.25, b + k * 0.42, 0.07); m.rotation.y = spin * 0.2 + (k % 2 ? 0.9 : -0.9); }
    if (act === 2) for (let k = 0; k < 3; k++) { const m = put(new THREE.TorusGeometry(0.2, 0.06, 6, 12), color, a, b + k * 0.3, 0.08); m.rotation.set(k % 2 ? 0.5 : Math.PI / 2, 0, spin); }
    if (act === 3) { put(new THREE.BoxGeometry(1.9, 0.02, 0.17), 0x14171c, a, b, 0.06).rotation.y = spin; if (i % 3 === 0) put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 6), 0xe0a526, a + 0.5, b, 0.08); }
    if (act === 4) { put(new THREE.CircleGeometry(0.45 + rng() * 0.4, 8), 0x140d0a, a, b, 0.05, 0.75).rotation.x = -Math.PI / 2; put(new THREE.OctahedronGeometry(0.1 + rng() * 0.12), i % 2 ? color : 0xffc04a, a, b, 0.14); }
  }
  g.visible = false; area.group.add(g);
  return g;
}

function buildArea(s, i) {
  extendPath(s, i);
  const [gx, gz] = s.cells[i], cx = gx * SPACING, cz = gz * SPACING;
  const fork = forkAt(s, i), exit = s.dirs[i], entry = i > 0 ? opposite[s.dirs[i - 1]] : null;
  const shape = pickShape(s, i, entry, exit), sides = [exit, entry].filter(Boolean);
  const open = fork ? [...sides, fork.dirs[1]] : sides;
  s.shapeOf[i] = shape;
  const alongX = exit === 'e' || exit === 'w';
  const rects = SHAPES[shape].rects(sides, alongX);

  // Deckungen, Pfützen und Trafos nur dort, wo auch Boden ist
  const raw = makeLayout(i + 2, s.seed);
  const fits = (x, z, hw, hd) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => inside(rects, x + a * hw, z + b * hd));
  const layout = {
    ...raw, theme: zoneTheme(s, i), docks: false,
    covers: raw.covers.filter(c => fits(c.x, c.z, c.w / 2 + 0.4, c.d / 2 + 0.4)),
    puddles: raw.puddles.filter(p => inside(rects, p.x, p.z, 1.5)),
    transformers: raw.transformers.filter(t => fits(t.x, t.z, 1.2, 1)),
    hazards: raw.hazards.filter(h => fits(h.x, h.z, h.kind === 'barrel' ? 0.8 : 1.6, h.kind === 'barrel' ? 0.8 : 1.6)),
    inside: (x, z, m) => inside(rects, x, z, m)
  };

  const group = new THREE.Group(); themeGroup.add(group);
  const area = { i, act: actOf(s, i), cx, cz, shape, name: SHAPES[shape].name, rects, walk: rects.map(r => rectAt(cx, cz, r)), layout, group };
  buildShell(area, open);
  bakeStatic(group);

  const marks = [worldGroup.children.length, state.covers.length, state.puddles.length, state.transformers.length, state.hazards.length];
  const more = s.areas.length > 0;
  buildArenaProps(layout, cx, cz, more);
  area.props = more ? worldGroup.children.slice(marks[0]) : worldGroup.children.slice();
  area.covers = state.covers.slice(more ? marks[1] : 0);
  area.puddles = state.puddles.slice(more ? marks[2] : 0);
  area.transformers = state.transformers.slice(more ? marks[3] : 0);
  area.hazards = state.hazards.slice(more ? marks[4] : 0);
  area.passages = (fork ? fork.dirs : [exit]).map(d => buildPassage(area, d));
  area.passage = area.passages[0];
  s.areas.push(area);
  return area;
}

export const areaAt = (s, i) => s.areas.find(a => a.i === i);

function refreshBounds(s) {
  world.rects = s.areas.flatMap(a => [...a.walk, ...a.passages.filter(p => p.open).map(p => p.rect)]);
}

function setGate(p, open) {
  p.open = open; p.barrier.bars.visible = !open;
  p.barrier.lamps.forEach(l => l.material.color.setHex(open ? 0x34d399 : 0xb8473c));
}

function removeArea(s, a) {
  s.areas.splice(s.areas.indexOf(a), 1);
  themeGroup.remove(a.group);
  a.props.forEach(o => worldGroup.remove(o));
  state.covers = state.covers.filter(c => !a.covers.includes(c));
  state.puddles = state.puddles.filter(c => !a.puddles.includes(c));
  state.transformers = state.transformers.filter(c => !a.transformers.includes(c));
  state.hazards = state.hazards.filter(c => !a.hazards.includes(c));
}

// Weit zurückliegende Gebiete entfernen, damit es flüssig bleibt
function dropArea(s, i) {
  const a = areaAt(s, i);
  if (!a) return;
  removeArea(s, a);
  // Der Rückweg ist ab hier zu
  const next = areaAt(s, i + 1), [dx, dz] = DIRS[s.dirs[i]];
  buildBarrier(next.group, next.cx - dx * (H + 0.6), next.cz - dz * (H + 0.6), dz !== 0);
  refreshBounds(s); reclaim();
}

// Partikel, die außerhalb lagen oder in Konstrukten steckten, kehren in den Körper zurück
function reclaim() {
  const p = state.player;
  state.motes = state.motes.filter(m => {
    if (!outside(m.x, m.z, 0)) return true;
    p.pool = Math.min(poolCap(), p.pool + m.amount); dynamicGroup.remove(m.mesh); return false;
  });
  state.constructs = state.constructs.filter(c => {
    if (!outside(c.x, c.z, 0)) return true;
    p.pool = Math.min(poolCap(), p.pool + (c.bound || 0)); dynamicGroup.remove(c.mesh); return false;
  });
}

// from = Zahl der schon geräumten Gebiete (0 oder der letzte Ruheort), way = gespeicherte Entscheidungen an den Toren
export function buildStory(seed, from = 0, way = {}) {
  loadArena();
  DOCK.on = false;
  // Ältere Stände ohne Wahl: bis hierher galt die feste Reihenfolge
  const acts = fillActs(way.acts || [0, 1, 2, 3, 4, 5].slice(0, Math.max(1, Math.ceil(from / ZONE))));
  ROUTE.acts = acts;
  const s = { ...newPath(seed), seed, acts, turns: way.turns || {}, fork: null, got: null, areas: [], shapeOf: [], area: from, active: false, cleared: from, far: from, t: 0, zone: Math.floor(from / ZONE), streak: 0, tattoos: [], res: 0, orb: null };
  state.story = s;
  extendPath(s, from);
  setArenaLook({ theme: zoneTheme(s, from), docks: false });
  setMood(moodFor(from));
  setOpenWorld(true);
  // Formen hängen vom Vorgänger ab: für dieselbe Welt von vorn bestimmen
  for (let i = 0; i < from - 1; i++) s.shapeOf[i] = pickShape(s, i, i > 0 ? opposite[s.dirs[i - 1]] : null, s.dirs[i]);
  if (from > 0) {
    const camp = buildArea(s, from - 1);
    camp.passages.forEach(p => setGate(p, true));
    if (from > 1) {
      const [dx, dz] = DIRS[s.dirs[from - 2]];
      buildBarrier(camp.group, camp.cx - dx * (H + 0.6), camp.cz - dz * (H + 0.6), dz !== 0);
    }
  } else buildArea(s, 0);
  buildNext(s, from > 0 ? from - 1 : 0);
  s.fork?.options.forEach(o => { o.sign.visible = true; });
  refreshBounds(s);

  // Jede Zone hat ihre eigene Landschaft: Hafenbecken, Ruinenstraße, Rohrschacht
  setBiomeSource((x, z) => {
    let best = s.areas[0], bd = Infinity;
    s.areas.forEach(a => { const d = (a.cx - x) ** 2 + (a.cz - z) ** 2; if (d < bd) { bd = d; best = a; } });
    return BIOMES[best.act % BIOMES.length];
  });
  followFocus(state.player.x, state.player.z);

  s.arrows = [0, 1].map(() => {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 4), flat(0x6ee7b7, 0.9));
    arrow.visible = false; themeGroup.add(arrow);
    return arrow;
  });
  return s;
}

function openPassage(s, i) {
  areaAt(s, i).passages.forEach(p => setGate(p, true));
  s.fork?.options.forEach(o => { o.sign.visible = true; });
  refreshBounds(s);
}

// Richtung zum nächsten Gebiet (für die Anzeige)
export const nextDirName = s => (s.fork ? s.fork.options.map(o => DIRS[o.dir][2]).join(' oder ') : DIRS[s.dirs[s.area - 1]][2]);

// Gegner im Gebiet verteilen: auf festem Boden, nicht in Deckungen, nicht direkt neben dem Spieler
export function spawnSpots(area, count, rng = Math.random) {
  const spots = [], p = state.player;
  for (let tries = 0; tries < 900 && spots.length < count; tries++) {
    const lx = (rng() - 0.5) * 31, lz = (rng() - 0.5) * 31, x = area.cx + lx, z = area.cz + lz;
    if (!inside(area.rects, lx, lz, 1.2)) continue;
    if (Math.hypot(x - p.x, z - p.z) < (tries < 600 ? 11 : 6)) continue;
    if (state.covers.some(c => c.alive && Math.abs(x - c.x) < c.w / 2 + 1 && Math.abs(z - c.z) < c.d / 2 + 1)) continue;
    if (state.hazards.some(h => h.kind !== 'oil' && Math.hypot(x - h.x, z - h.z) < 2.2)) continue;
    if (spots.some(o => Math.hypot(o[0] - x, o[1] - z) < (tries < 600 ? 2.2 : 1.2))) continue;
    spots.push([x, z]);
  }
  return spots;
}

// Ablauf: Gebiet betreten → Gegner erscheinen → alle besiegt → nächster Durchgang öffnet
export function updateStory(dt, api) {
  const s = state.story, p = state.player;
  if (!s) return;
  s.t += dt;
  followFocus(p.x, p.z);
  const choosing = !s.active && s.cleared === s.area && s.fork;
  if (choosing) {
    const way = s.fork.options.find(o => Math.abs(p.x - o.area.cx) < H - 2.5 && Math.abs(p.z - o.area.cz) < H - 2.5);
    if (way) takeGate(s, way, api);
    else s.fork.options.forEach(o => {
      // Nah an einem Tor sagt eine Stimme, wohin es geht
      if (o.heard || Math.hypot(p.x - o.passage.barrier.x, p.z - o.passage.barrier.z) > 9) return;
      o.heard = true; api.gate?.(o.act);
    });
  }
  const area = areaAt(s, s.area);
  if (!s.active && s.cleared === s.area && Math.abs(p.x - area.cx) < H - 2.5 && Math.abs(p.z - area.cz) < H - 2.5) {
    s.active = true;
    if (!areaAt(s, s.area + 1)) buildNext(s, s.area); // das nächste Stück Welt ist schon zu sehen
    dropArea(s, s.area - 2);
    refreshBounds(s);
    const zone = Math.floor(s.area / ZONE);
    if (zone !== s.zone) { s.zone = zone; setArenaLook({ theme: zoneTheme(s, s.area), docks: false }); setMood(moodFor(s.area)); }
    api.spawnPack(area, packFor(s.area + 1));
  } else if (s.active && !s.hold && state.enemies.length === 0) {
    s.active = false; s.cleared = s.area + 1;
    openPassage(s, s.area); s.area++;
    api.cleared(s.cleared);
  }
  // Pfeile zeigen den Weg zum nächsten Gebiet, bei zwei Toren auf beide
  const from = !s.active && s.cleared === s.area && s.area > 0 ? areaAt(s, s.area - 1) : null;
  s.arrows.forEach(a => { a.visible = false; });
  if (!from) return;
  // Solange man im alten Gebiet ist, zum Durchgang, danach ins neue Gebiet
  const inOld = Math.abs(p.x - from.cx) <= H - 1 && Math.abs(p.z - from.cz) <= H - 1;
  const ways = s.fork ? s.fork.options : [{ passage: from.passage, area: areaAt(s, s.area) }];
  const near = o => Math.hypot(p.x - o.passage.x, p.z - o.passage.z);
  const goals = inOld ? ways.map(o => o.passage) : [[...ways].sort((a, b) => near(a) - near(b))[0].area].map(a => ({ x: a.cx, z: a.cz }));
  goals.forEach((goal, i) => {
    const ang = Math.atan2(goal.x - p.x, goal.z - p.z), r = 2.4 + Math.sin(s.t * 6) * 0.25, arrow = s.arrows[i];
    arrow.visible = true;
    arrow.position.set(p.x + Math.sin(ang) * r, 0.4, p.z + Math.cos(ang) * r);
    arrow.rotation.set(Math.PI / 2, 0, -ang);
  });
}

// ---------- Rekord ----------
const KEY = 'partikelverse_record';
export function record(depth = 0) {
  let best = 0;
  try { best = Number(localStorage.getItem(KEY)) || 0; if (depth > best) localStorage.setItem(KEY, String(depth)); } catch (e) { /* ohne Speicher kein Rekord */ }
  return Math.max(best, depth);
}

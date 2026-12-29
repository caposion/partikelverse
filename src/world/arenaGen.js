// Arena-Generator: Arena 1 ist immer der Hafenkai, jede weitere wird neu gewürfelt
import { ARENA_HALF } from '../state.js';
import { mulberry32 } from '../data/dnaEngine.js';
import { themeGroup, box, container, setArenaLook, buildArenaProps, clearGroup, setOpenWorld, followFocus } from './arena3d.js';
import { setBiomeSource, BIOMES } from './outskirts.js';
import { resetBounds } from './bounds.js';
import { toon, flat, outline } from './comicStyle.js';
import { DOCK } from './terrain.js';

const THREE = window.THREE;

// Bewusst gedämpfte Farben
export const THEMES = [
  { id: 'werft',    name: 'Trockendock',   floor: '#45423f', line: 'rgba(190,170,130,0.3)', sky: 0x14130f, colors: [0x57504a, 0x4b4a48, 0x5e4a40], rain: false, wall: 'girder' },
  { id: 'deck',     name: 'Frachtdeck',    floor: '#35404a', line: 'rgba(200,210,220,0.25)', sky: 0x0a111c, colors: [0x3f4a55, 0x4d4a46, 0x574542], rain: true, wall: 'stack' },
  { id: 'frost',    name: 'Kühlhaus',      floor: '#56626c', line: 'rgba(220,235,245,0.3)', sky: 0x1a232c, colors: [0x6d7a85, 0x5d6b74, 0x7a858c], rain: false, wall: 'panel' },
  { id: 'refinery', name: 'Raffinerie',    floor: '#3b3835', line: 'rgba(180,120,90,0.35)', sky: 0x17100e, colors: [0x5a534d, 0x4a4643, 0x5c4034], rain: false, wall: 'tank' },
  { id: 'scrap',    name: 'Schrottplatz',  floor: '#40423c', line: 'rgba(160,160,130,0.22)', sky: 0x101310, colors: [0x50544a, 0x5b4c3f, 0x474b50], rain: true, wall: 'scrap' }
];

const overlaps = (a, b, gap) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;

// index ab 2. Freie Zonen: Start des Spielers (Süden) und Gegner-Start (Norden)
export function makeLayout(index, seed) {
  const rng = mulberry32((seed + index * 7919) >>> 0);
  const pick = (a, b) => a + rng() * (b - a);
  // Nie zweimal dasselbe Thema hintereinander
  const order = [...THEMES.keys()];
  const mix = mulberry32(seed >>> 0);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(mix() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const theme = THEMES[order[(index - 2) % order.length]];

  const covers = [];
  const mirrored = rng() < 0.6;
  const target = 4 + Math.floor(rng() * 4);
  for (let tries = 0; tries < 300 && covers.length < target; tries++) {
    const wide = rng() < 0.5, big = pick(2.4, 3.8), small = pick(1.5, 2.2);
    const c = { w: wide ? big : small, d: wide ? small : big, h: pick(1.7, 2.6), hp: 140 + Math.round(rng() * 80), x: pick(mirrored ? 2.6 : -10.5, 10.5), z: pick(-6.5, 6.5) };
    const set = mirrored ? [c, { ...c, x: -c.x, z: -c.z }] : [c];
    if (set.every(n => covers.every(o => !overlaps(n, o, 2.1))) && (set.length < 2 || !overlaps(set[0], set[1], 2.1))) covers.push(...set);
  }

  const puddles = [];
  const wet = theme.id === 'frost' || theme.rain ? 3 : 2;
  for (let tries = 0; tries < 200 && puddles.length < wet; tries++) {
    const p = { x: pick(-9, 9), z: pick(-7, 7), r: pick(2.2, 3.4) };
    if (puddles.every(o => Math.hypot(o.x - p.x, o.z - p.z) > o.r + p.r + 0.5)) puddles.push(p);
  }

  const transformers = [];
  const count = 1 + Math.floor(rng() * 3);
  for (let tries = 0; tries < 200 && transformers.length < count; tries++) {
    const t = { x: pick(-12, 12), z: pick(-9, 9), w: 1.6, d: 1.2 };
    if (covers.every(c => !overlaps(t, c, 1.4)) && transformers.every(o => Math.hypot(o.x - t.x, o.z - t.z) > 8)) transformers.push({ x: t.x, z: t.z });
  }

  const docks = rng() < 0.5;
  // Eigener Zufallsstrom, damit gespeicherte Welten ihre Form behalten
  const hr = mulberry32((seed * 31 + index * 2741) >>> 0), hazards = [];
  const want = ['fire', 'barrel', 'oil', 'fire', 'barrel', ...(hr() < 0.5 ? ['oil'] : []), ...(hr() < 0.5 ? ['barrel'] : [])];
  want.forEach(kind => {
    for (let tries = 0; tries < 60; tries++) {
      const x = -13 + hr() * 26, z = -13 + hr() * 26, r = kind === 'oil' ? 1.9 : kind === 'fire' ? 1.3 : 0.7;
      const box = { x, z, w: r * 2, d: r * 2 };
      if (covers.some(c => overlaps(box, c, 0.8)) || transformers.some(t => Math.hypot(t.x - x, t.z - z) < r + 1.6)) continue;
      if (puddles.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r) || hazards.some(o => Math.hypot(o.x - x, o.z - z) < 3.4)) continue;
      if (Math.hypot(x, z - 12) < 5) continue;
      hazards.push({ kind, x, z });
      break;
    }
  });

  return { index, theme, name: theme.name, covers, puddles, transformers, hazards, docks };
}

function walls(theme) {
  const half = ARENA_HALF, rng = mulberry32(theme.sky);
  const col = i => theme.colors[i % theme.colors.length];
  // Nordwand und Seiten, Süden bleibt niedrig für freie Sicht
  const spots = [];
  for (let i = 0; i < 6; i++) {
    const p = -half + 2.9 + i * 5.7;
    spots.push({ x: p, z: -half - 1.3, along: 'x', tall: 1 }, { x: -half - 1.1, z: p, along: 'z', tall: 0.7 }, { x: half + 1.1, z: p, along: 'z', tall: 0.7 });
  }
  spots.forEach((s, i) => {
    const w = s.along === 'x' ? 5.4 : 2, d = s.along === 'x' ? 2 : 5.4, h = 3.6 * s.tall;
    if (theme.wall === 'stack') {
      container(themeGroup, w, h * 0.7, d, col(i), s.x, h * 0.35, s.z);
      if (i % 2) container(themeGroup, w, h * 0.6, d, col(i + 1), s.x, h * 1.0, s.z);
    } else if (theme.wall === 'girder') {
      box(themeGroup, w, h * 0.45, d * 0.6, col(i), s.x, h * 0.22, s.z);
      [-2.4, 2.4].forEach(o => box(themeGroup, 0.45, h * 1.9, 0.45, 0x55514a, s.x + (s.along === 'x' ? o : 0), h * 0.95, s.z + (s.along === 'z' ? o : 0), 0.08));
      box(themeGroup, s.along === 'x' ? 5.4 : 0.35, 0.35, s.along === 'z' ? 5.4 : 0.35, 0x55514a, s.x, h * 1.7, s.z);
    } else if (theme.wall === 'panel') {
      box(themeGroup, w, h * 1.1, d, col(i), s.x, h * 0.55, s.z, 0.08);
      box(themeGroup, w + 0.1, 0.22, d + 0.1, 0x93a4b0, s.x, h * 0.75, s.z, 0.03);
    } else if (theme.wall === 'tank') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, h * (i % 2 ? 1.5 : 1.1), 24), toon({ color: col(i) }));
      tank.position.set(s.x * (s.along === 'z' ? 1.06 : 1), h * 0.6, s.z * (s.along === 'x' ? 1.06 : 1));
      themeGroup.add(outline(tank, 0.08));
      box(themeGroup, s.along === 'x' ? 5.7 : 0.3, 0.3, s.along === 'z' ? 5.7 : 0.3, 0x6a5a50, s.x, h * 0.8, s.z, 0.04);
    } else {
      for (let k = 0; k < 4; k++) {
        const size = 1.2 + rng() * 1.6;
        const junk = box(themeGroup, size, size * 0.7, size * 0.9, col(i + k), s.x + (rng() - 0.5) * (s.along === 'x' ? 4 : 0.8), 0.5 + k * 0.7 * s.tall, s.z + (rng() - 0.5) * (s.along === 'z' ? 4 : 0.8));
        junk.rotation.set((rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
      }
    }
  });
  box(themeGroup, half * 2 + 2, 0.6, 0.9, 0x4b5058, 0, 0.3, half + 0.5);
  for (let x = -half + 3; x <= half - 3; x += 7) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), flat(0xc9b78f));
    lamp.position.set(x, 4.6, -half - 0.1); themeGroup.add(lamp);
  }
}

// layout = null lädt den festen Hafenkai (Arena 1)
export function loadArena(layout = null) {
  clearGroup(themeGroup);
  resetBounds();
  const biome = BIOMES[layout ? (layout.index - 1) % BIOMES.length : 0];
  setBiomeSource(() => biome);
  setOpenWorld(false);
  DOCK.on = layout ? layout.docks : true;
  setArenaLook(layout);
  if (layout) walls(layout.theme);
  buildArenaProps(layout);
}

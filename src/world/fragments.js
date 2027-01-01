// Funk-Fragmente als leuchtende Splitter in der Welt
import { state } from '../state.js';
import { save, change } from '../progress.js';
import { FRAGMENTS, placeOf } from '../data/storyData.js';
import { themeGroup } from './arena3d.js';
import { outside } from './bounds.js';
import { areaAt, isBossArea } from './story.js';

const BONUS = 25;
export const foundFragments = () => save().story?.fragments || [];

// Welches Fragment gehört zu Gebiet n? In der Tiefe liefern Bosse die verpassten nach
export function fragmentFor(n, found) {
  if (n > 30) return isBossArea(n) ? FRAGMENTS.find(f => !found.includes(f.id)) : undefined;
  return FRAGMENTS.find(f => f.area === placeOf(n) && !found.includes(f.id));
}

// Begehbare Stelle nah am gewünschten Punkt
function freeSpot(cx, cz, radius, start) {
  for (let r = radius; r >= 0; r -= 1.5) for (let k = 0; k < 16; k++) {
    const a = start + k * Math.PI / 8, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (outside(x, z, 0.9)) continue;
    if ((state.covers || []).some(c => c.alive && Math.abs(x - c.x) < c.w / 2 + 1 && Math.abs(z - c.z) < c.d / 2 + 1)) continue;
    return { x, z };
  }
  return { x: cx, z: cz };
}

function build(x, z) {
  const THREE = window.THREE, group = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  gem.position.y = 1;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.4, 5, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 2.5;
  group.add(gem, beam); group.position.set(x, 0, z); themeGroup.add(group);
  return { group, gem };
}

// api.pickup(fragment, anzahl, bonus)
export function updateFragments(dt, api) {
  const s = state.story, p = state.player;
  if (!s) return;
  if (!s.shards) s.shards = [];
  // Versteckte liegen im laufenden Gebiet, Boss-Fragmente nach dem Sieg
  const due = [];
  if (s.active && !isBossArea(s.area + 1)) due.push(s.area + 1);
  if (!s.active && s.cleared > 0 && isBossArea(s.cleared)) due.push(s.cleared);
  due.forEach(n => {
    if (s.shards.some(o => o.n === n)) return;
    const found = foundFragments(), frag = fragmentFor(n, found), area = areaAt(s, n - 1);
    if (!frag || !area) return;
    // Hinter der Mauer noch nichts anlegen, solange das Gebiet nicht begehbar ist
    const spot = isBossArea(n) ? freeSpot(area.cx, area.cz, 6, 0.6) : freeSpot(area.cx, area.cz, 13.5, n * 2.4);
    s.shards.push({ n, frag, ...spot, ...build(spot.x, spot.z) });
  });
  for (let i = s.shards.length - 1; i >= 0; i--) {
    const o = s.shards[i];
    if (!areaAt(s, o.n - 1)) { themeGroup.remove(o.group); s.shards.splice(i, 1); continue; }
    if (o.taken) continue;
    o.gem.rotation.y += dt * 2.2; o.gem.position.y = 1 + Math.sin((s.t || 0) * 3) * 0.14;
    if (Math.hypot(p.x - o.x, p.z - o.z) > 1.6) continue;
    o.taken = true; o.group.visible = false;
    const found = [...foundFragments(), o.frag.id];
    change(x => { x.story = { seen: [], pool: [], ...x.story, fragments: found }; });
    s.res += BONUS; change(x => { x.res = s.res; });
    api.pickup(o.frag, found.length, BONUS);
  }
}

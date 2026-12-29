// Ruheort (Feuerstelle) und liegen gebliebene Resonanz
import { state } from '../state.js';
import { themeGroup, box } from './arena3d.js';
import { flat } from './comicStyle.js';
import { save, change } from '../progress.js';

const THREE = window.THREE;

// Freie Stelle nahe der Gebietsmitte
function freeSpot(area) {
  const spots = [[0, 0], [0, 3], [0, -3], [3, 0], [-3, 0], [0, 6], [6, 0], [-6, 0]];
  const [x, z] = spots.find(([x, z]) => !state.covers.some(c => c.alive
    && Math.abs(area.cx + x - c.x) < c.w / 2 + 1.2 && Math.abs(area.cz + z - c.z) < c.d / 2 + 1.2)) || spots[0];
  return [area.cx + x, area.cz + z];
}

export function buildCamp(area) {
  const [x, z] = freeSpot(area), g = new THREE.Group();
  for (let i = 0; i < 6; i++) box(g, 0.34, 0.24, 0.34, 0x4b5058, x + Math.cos(i * 1.047) * 0.8, 0.12, z + Math.sin(i * 1.047) * 0.8, 0.04);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 6), flat(0xffc46b, 0.95));
  flame.position.set(x, 0.75, z); g.add(flame);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.65, 32), flat(0xffc46b, 0.5));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); g.add(ring);
  area.group.add(g);
  // Erst auslösen, wenn man die Stelle einmal verlassen hat oder neu hinzukommt
  state.story.camp = { x, z, flame, armed: true, t: 0 };
  return state.story.camp;
}

function buildOrb(orb) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), flat(0xc4b5fd, 0.95));
  m.position.set(orb.x, 0.9, orb.z); themeGroup.add(m);
  return m;
}

export function updateCamp(dt, api) {
  const s = state.story, p = state.player;
  if (!s) return;
  if (s.camp) {
    const c = s.camp, d = Math.hypot(p.x - c.x, p.z - c.z);
    c.t += dt; c.flame.scale.y = 1 + Math.sin(c.t * 9) * 0.14; c.flame.rotation.y += dt * 2;
    if (d > 2.8) c.armed = true;
    else if (d < 1.7 && c.armed && !s.active) { c.armed = false; api.rest(); }
  }
  const orb = s.orb;
  if (orb) {
    s.orbMesh = s.orbMesh || buildOrb(orb);
    s.orbMesh.rotation.y += dt * 2;
    if (Math.hypot(p.x - orb.x, p.z - orb.z) < 1.6) {
      change(x => { x.res += orb.amount; x.orb = null; });
      s.res = save().res; s.orb = null; s.orbMesh.visible = false;
      api.pickup(orb.amount);
    }
  }
}

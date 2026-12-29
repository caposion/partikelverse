// Ruheort (Partikelquelle) und liegen gebliebene Resonanz
import { state } from '../state.js';
import { themeGroup } from './arena3d.js';
import { flat } from './comicStyle.js';
import { makeParticle } from './particleForm.js';
import { save, change } from '../progress.js';

const THREE = window.THREE;

// Freie Stelle nahe der Gebietsmitte
function freeSpot(area) {
  const spots = [[0, 0], [0, 3], [0, -3], [3, 0], [-3, 0], [0, 6], [6, 0], [-6, 0]];
  const [x, z] = spots.find(([x, z]) => !state.covers.some(c => c.alive
    && Math.abs(area.cx + x - c.x) < c.w / 2 + 1.2 && Math.abs(area.cz + z - c.z) < c.d / 2 + 1.2)
    && !state.hazards.some(h => Math.hypot(area.cx + x - h.x, area.cz + z - h.z) < 3)) || spots[0];
  return [area.cx + x, area.cz + z];
}

// Schwebende Ansammlung aus den Partikeln des eigenen Charakters
export function buildCamp(area) {
  const [x, z] = freeSpot(area), g = new THREE.Group(), ev = state.currentEval;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), flat(ev.colorHex, 0.9));
  core.position.set(x, 1.25, z); g.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), flat(ev.accentHex, 0.22));
  halo.position.set(x, 1.25, z); g.add(halo);
  const bits = [];
  for (let i = 0; i < 36; i++) {
    const mesh = makeParticle(ev, i, 1.3 + (i % 4) * 0.2);
    g.add(mesh);
    // Verschiedene Bahnen: Radius, Höhe, Tempo und Phase
    bits.push({ mesh, r: 0.55 + (i % 5) * 0.2, a: i * 2.4, y: 0.35 + (i % 9) * 0.24, v: (i % 2 ? 1 : -1) * (0.7 + (i % 4) * 0.3) });
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.65, 40), flat(ev.colorHex, 0.5));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); g.add(ring);
  area.group.add(g);
  // Erst auslösen, wenn man die Stelle einmal verlassen hat oder neu hinzukommt
  state.story.camp = { x, z, core, halo, bits, armed: true, t: 0 };
  swirl(state.story.camp);
  return state.story.camp;
}

function swirl(c) {
  c.core.scale.setScalar(1 + Math.sin(c.t * 3) * 0.12);
  c.halo.scale.setScalar(1 + Math.sin(c.t * 3 + 1.5) * 0.18);
  c.bits.forEach((b, i) => {
    const a = b.a + c.t * b.v, r = b.r * (1 + Math.sin(c.t * 1.6 + i) * 0.18);
    b.mesh.position.set(c.x + Math.cos(a) * r, b.y + Math.sin(c.t * 2 + i) * 0.16, c.z + Math.sin(a) * r);
    b.mesh.rotation.z += 0.03;
  });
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
    c.t += dt; swirl(c);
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

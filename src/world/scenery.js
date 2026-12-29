// Kriegsschauplatz: Betonsperren, Sandsäcke, Geröll, Schäden an Containern, glühende Risse
import { toon, flat, outline, roundBox } from './comicStyle.js';

const THREE = window.THREE;
const pick = (a, b) => a + Math.random() * (b - a);

function add(parent, geo, mat, x, y, z, ink = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(ink ? outline(m, ink) : m);
  return m;
}

// Unregelmäßige Fläche für Einschüsse, Rost und Ölflecken
export function blob(radius, points = 9, rough = 0.45) {
  const s = new THREE.Shape();
  for (let i = 0; i <= points; i++) {
    const a = (i % points) / points * Math.PI * 2, r = radius * (1 - rough + Math.random() * rough * 2);
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(s);
}

// Aufgerissene Löcher und Rostflecken auf den Seiten eines Containers
export function damageContainer(body, w, h, d) {
  const sides = [[0, d / 2 + 0.1, 0, w], [0, -d / 2 - 0.1, Math.PI, w], [w / 2 + 0.1, 0, Math.PI / 2, d], [-w / 2 - 0.1, 0, -Math.PI / 2, d]];
  sides.forEach(([x, z, turn, len]) => {
    if (len < 1.2) return;
    for (let i = 0; i < 2; i++) {
      const at = pick(-len / 2 + 0.6, len / 2 - 0.6), y = pick(-h / 2 + 0.45, h / 2 - 0.45);
      const hole = i === 1 && Math.random() < 0.5;
      const m = new THREE.Mesh(blob(hole ? pick(0.22, 0.42) : pick(0.3, 0.6)), flat(hole ? 0x0d0c0c : 0x6e3f28, hole ? 1 : 0.75));
      m.position.set(x ? x : at, y, z ? z : at); m.rotation.y = turn; body.add(m);
    }
  });
}

// Fahrbahnsperre aus Beton, Länge entlang x (alongX) oder z
export function jerseyBarrier(parent, x, z, len, alongX, h = 1) {
  const s = new THREE.Shape();
  [[-0.55, 0], [0.55, 0], [0.55, 0.22], [0.22, 0.5], [0.18, 1], [-0.18, 1], [-0.22, 0.5], [-0.55, 0.22]]
    .forEach(([px, py], i) => s[i ? 'lineTo' : 'moveTo'](px, py * h));
  const geo = new THREE.ExtrudeGeometry(s, { depth: len - 0.14, bevelEnabled: false });
  geo.translate(0, 0, -(len - 0.14) / 2);
  const m = add(parent, geo, toon({ color: Math.random() < 0.5 ? 0x77746c : 0x66645f }), x, 0, z, 0.06);
  m.rotation.y = (alongX ? Math.PI / 2 : 0) + pick(-0.05, 0.05);
  // Ausgebrochene Stelle mit Armierung
  if (Math.random() < 0.35) for (let i = 0; i < 3; i++) {
    const rod = add(parent, new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), toon({ color: 0x5a3426 }),
      x + (alongX ? pick(-len / 4, len / 4) : 0), h + 0.15, z + (alongX ? 0 : pick(-len / 4, len / 4)));
    rod.rotation.z = pick(-0.6, 0.6); rod.rotation.x = pick(-0.6, 0.6);
  }
  return m;
}

export function sandbags(parent, x, z, turn = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn;
  const geo = new THREE.SphereGeometry(0.45, 10, 8);
  [[-0.75, 0.18, 0], [0, 0.18, 0.05], [0.75, 0.18, 0], [-0.38, 0.47, 0], [0.38, 0.47, 0.03], [0, 0.75, 0]].forEach(([px, py, pz]) => {
    const bag = add(g, geo, toon({ color: Math.random() < 0.5 ? 0x8a7b59 : 0x7a6c4f }), px, py, pz, 0.04);
    bag.scale.set(1, 0.42, 0.68); bag.rotation.y = pick(-0.2, 0.2);
  });
  parent.add(g);
}

// Viele kleine Brocken in einem einzigen Zeichenaufruf
export function rubble(parent, spots) {
  if (!spots.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.2, 0), toon({ color: 0x5d5b57 }), spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach(([x, z, s = 1], i) => {
    dummy.position.set(x, 0.06 * s, z);
    dummy.rotation.set(pick(0, 3), pick(0, 3), pick(0, 3));
    dummy.scale.set(s * pick(0.6, 1.6), s * pick(0.3, 0.9), s * pick(0.6, 1.4));
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.receiveShadow = true;
  parent.add(mesh);
}

// Leuchtender Riss im Boden als Zickzack aus schmalen Streifen
export function fissure(parent, x, z, color, steps = 7) {
  let px = x, pz = z, dir = pick(0, 6.28);
  const mat = flat(color, 0.85), core = flat(0xfff3d6, 0.8);
  for (let i = 0; i < steps; i++) {
    dir += pick(-0.9, 0.9);
    const len = pick(0.5, 1), nx = px + Math.cos(dir) * len, nz = pz + Math.sin(dir) * len;
    const width = 0.13 * (1 - i / (steps + 1));
    [[width, mat, 0.022], [width * 0.35, core, 0.026]].forEach(([w, m, y]) => {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.05, w), m);
      seg.rotation.set(-Math.PI / 2, 0, -dir); seg.position.set((px + nx) / 2, y, (pz + nz) / 2); parent.add(seg);
    });
    px = nx; pz = nz;
  }
}

// Trümmer einer Arena: Brocken an den Rändern, dazu ein paar glühende Risse
export function litter(parent, ox, oz, inside) {
  const spots = [];
  for (let tries = 0; tries < 400 && spots.length < 90; tries++) {
    // Mehr Geröll am Rand als in der Mitte, damit die Kampffläche lesbar bleibt
    const edge = Math.random() < 0.7;
    let x = pick(-16.4, 16.4), z = pick(-16.4, 16.4);
    if (edge) { if (Math.random() < 0.5) x = Math.sign(x) * pick(13.5, 16.4); else z = Math.sign(z) * pick(13.5, 16.4); }
    if (inside(x, z, 0.3)) spots.push([ox + x, oz + z, edge ? pick(0.8, 1.7) : pick(0.35, 0.7)]);
  }
  rubble(parent, spots);
  let cracks = 0;
  for (let tries = 0; tries < 60 && cracks < 4; tries++) {
    const x = pick(-12, 12), z = pick(-12, 12);
    if (inside(x, z, 3)) { fissure(parent, ox + x, oz + z, cracks % 2 ? 0x3fc4e8 : 0xf08a3a); cracks++; }
  }
}

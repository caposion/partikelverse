// Anzeigen, die jedes Bild neu gesetzt werden: Meshes werden wiederverwendet statt neu gebaut
import { dynamicGroup } from '../world/arena3d.js';
import { flat, ball } from '../world/comicStyle.js';

const THREE = window.THREE;
const SHAPES = {
  heat: () => ball(0.55),
  lane: () => new THREE.BoxGeometry(0.22, 0.05, 1),
  beam: () => new THREE.BoxGeometry(0.07, 0.07, 1),
  arrow: () => new THREE.ConeGeometry(0.2, 0.55, 3),
  shard: () => new THREE.OctahedronGeometry(0.3, 0),
  shield: () => new THREE.TorusGeometry(1.5, 0.07, 6, 6)
};
const geos = {}, pool = {};
let used = [];

export function clearMarkers() {
  used.forEach(m => { dynamicGroup.remove(m); pool[m.userData.key].push(m); });
  used = [];
}

export function marker(shape, color, x, y, z) {
  const key = shape + color;
  pool[key] = pool[key] || [];
  let m = pool[key].pop();
  if (!m) {
    geos[shape] = geos[shape] || SHAPES[shape]();
    m = new THREE.Mesh(geos[shape], flat(color, shape === 'heat' ? 0.7 : 0.9));
    m.material.depthTest = false; m.renderOrder = 20; m.userData.key = key;
  }
  m.position.set(x, y, z); dynamicGroup.add(m); used.push(m);
  return m;
}

export const markerCount = () => used.length + Object.values(pool).reduce((n, list) => n + list.length, 0);

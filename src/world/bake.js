// Viele kleine Teile zu wenigen großen verschmelzen: sieht gleich aus, kostet aber nur einen Bruchteil der Zeichenbefehle
import { toon } from './comicStyle.js';

const THREE = window.THREE;
const cache = {}, INK = 0x0d0a0c;
let ink = null;

// pivots: bewegliche Gruppen (Arme, Beine ...). Verschmolzen wird nur innerhalb einer Gruppe und je Material.
// key: gleiche Figur = gleiche Geometrie, sie wird dann geteilt statt neu gebaut
// tint: für feste Kulisse. Verschiedenfarbige Teile wandern mit Eckfarben in ein einziges Material
export const bakeStatic = (root, keep = []) => bake(root, [], null, keep, true);

const tinted = {};
function tintMaterial(mat) {
  const id = mat.type + mat.side;
  if (!tinted[id]) {
    tinted[id] = mat.type === 'MeshToonMaterial' ? toon({ color: 0xffffff, vertexColors: true, side: mat.side }) : new THREE.MeshBasicMaterial({ vertexColors: true, side: mat.side });
  }
  return tinted[id];
}
const plain = m => (m.type === 'MeshToonMaterial' && !m.emissive.getHex()) || m.type === 'MeshBasicMaterial';

export function bake(root, pivots = [], key = null, keep = [], tint = false) {
  const stops = new Set([root, ...pivots]);
  root.updateMatrixWorld(true);
  [...stops].forEach((pivot, pi) => {
    const groups = new Map(), inv = pivot.matrixWorld.clone().invert();
    const collect = o => {
      if (!o.visible || keep.includes(o)) return;
      if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.geometry?.isBufferGeometry === true) {
        // Alle Tusche-Konturen teilen sich ein Material
        const line = o.material.side === THREE.BackSide && o.material.color?.getHex() === INK;
        if (line) ink = ink || o.material;
        let mat = line ? ink : o.material, id = mat.uuid;
        if (tint && !line && !mat.map && plain(mat)) {
          const shade = (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
          if (!mat.transparent) { mat = tintMaterial(mat); id = mat.uuid + shade; }
          else id = `${mat.type}${mat.side}${mat.color.getHex()}/${mat.opacity}${shade}`;
        }
        if (!groups.has(id)) groups.set(id, { mat, list: [] });
        groups.get(id).list.push(o);
      }
      (o.children || []).forEach(c => { if (!stops.has(c)) collect(c); });
    };
    (pivot.children || []).slice().forEach(c => { if (!stops.has(c)) collect(c); });
    let n = 0;
    groups.forEach(({ mat, list }) => {
      const id = key && `${key}/${pi}/${n++}`;
      if (list.length < 2) return;
      let geo = id && cache[id];
      if (!geo) {
        geo = merge(list, inv, !!mat.map, mat.vertexColors);
        if (id) { geo.userData.shared = true; cache[id] = geo; }
      }
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = list.some(o => o.castShadow); m.receiveShadow = list.some(o => o.receiveShadow);
      m.userData.baked = true;
      pivot.add(m);
      // Nur das Bild ersetzen: Gruppen und Kinder bleiben, wo sie sind
      list.forEach(o => { if (!o.geometry.userData.shared) o.geometry.dispose(); o.userData.gone = true; });
    });
    const prune = o => [...(o.children || [])].forEach(c => {
      if (stops.has(c) || keep.includes(c)) return;
      prune(c);
      if (c.userData.gone && !c.children.length) o.remove(c);
      else if (c.userData.gone) { c.geometry = EMPTY(); c.castShadow = false; }
      else if (c.type === 'Group' && !c.children.length) o.remove(c);
    });
    prune(pivot);
  });
}

let empty = null;
const EMPTY = () => { if (!empty) { empty = new THREE.BufferGeometry(); empty.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); empty.userData.shared = true; } return empty; };

function merge(list, inv, uv, colors) {
  let verts = 0, count = 0;
  list.forEach(o => { const g = o.geometry; verts += g.attributes.position.count; count += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uvs = uv ? new Float32Array(verts * 2) : null;
  const idx = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count), v = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
  const col = colors ? new Float32Array(verts * 3) : null;
  let vo = 0, io = 0;
  list.forEach(o => {
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m);
    const flip = m.determinant() < 0;
    if (col) for (let i = 0; i < p.count; i++) o.material.color.toArray(col, (vo + i) * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (vo + i) * 3);
      if (n) v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(nor, (vo + i) * 3);
      if (uvs && t) { uvs[(vo + i) * 2] = t.getX(i); uvs[(vo + i) * 2 + 1] = t.getY(i); }
    }
    const c = g.index ? g.index.count : p.count;
    for (let i = 0; i < c; i++) {
      const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      idx[io + i] = vo + (g.index ? g.index.getX(j) : j);
    }
    vo += p.count; io += c;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// Werkstoff der Waffe aus dem Sekundär-Talent
import { toon, flat } from './comicStyle.js';
import { MATERIALS } from '../data/wege.js';

const THREE = window.THREE;

export function weaponMaterial(ev) {
  if (ev.raw.t1 === ev.raw.t2) return flat(ev.colorHex, 0.95);
  const m = MATERIALS[ev.raw.t2];
  if (m.solid) return toon({ color: m.color });
  if (m.wire) return new THREE.MeshBasicMaterial({ color: m.color, wireframe: true });
  return flat(m.color, m.opacity || 1);
}

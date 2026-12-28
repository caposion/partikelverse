// Begehbare Fläche: normalerweise eine Arena, im Story-Modus alle Gebiete samt offener Durchgänge
import { ARENA_HALF } from '../state.js';

const single = [{ x0: -ARENA_HALF, x1: ARENA_HALF, z0: -ARENA_HALF, z1: ARENA_HALF }];
export const world = { rects: single };

export function resetBounds() { world.rects = single; }

const inRect = (q, x, z, m) => x >= q.x0 + m && x <= q.x1 - m && z >= q.z0 + m && z <= q.z1 - m;

export const outside = (x, z, m = 0) => !world.rects.some(q => inRect(q, x, z, m));

// Schiebt eine Figur an den nächsten begehbaren Punkt zurück
export function clampInside(ent, r) {
  if (!outside(ent.x, ent.z, r)) return;
  let best = null, bd = Infinity;
  world.rects.forEach(q => {
    const x = Math.max(q.x0 + r, Math.min(q.x1 - r, ent.x)), z = Math.max(q.z0 + r, Math.min(q.z1 - r, ent.z));
    const d = (x - ent.x) ** 2 + (z - ent.z) ** 2;
    if (d < bd) { bd = d; best = [x, z]; }
  });
  [ent.x, ent.z] = best;
}

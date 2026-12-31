// Angeborene Male an Brust (Reaktion auf Treffer) und Kopf (Wahrnehmung), ab gen 3
import { discover } from '../data/book.js';
import { chestInfo } from '../data/chestMoves.js';
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { liveZones } from './marks.js';
import { marker } from './markers.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { chestMove } from '../data/chestMoves.js';
import { runChest } from './chestMore.js';
import { legHelpers } from './routing.js';

const THREE = window.THREE;
const KIND = { fire: 'fire', electric: 'electric', water: 'water', frost: 'frost', bio: 'bio', mind: 'mind' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isDummy = en => en.type === 'dummy' || en.type === 'armorDummy';

export function innateMark(zone) {
  if (!(state.currentEval?.raw.gen >= 3)) return null;
  const m = liveZones(state.player)[zone]?.m;
  return m && m !== 'none' ? m : null;
}

let cooldown = 0, shield = 0;
export const innateState = () => ({ cooldown, shield });
export function resetInnate() { cooldown = 0; shield = 0; }

function ring(x, z, r, color, time = 0.35) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 28), flat(color, 0.7));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25, z);
  addEffect(m, time, k => m.scale.setScalar(0.4 + k * 0.8), false);
}

function line(a, b, color) {
  const len = Math.max(0.1, dist(a, b)), m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, len), flat(color, 0.95));
  m.position.set((a.x + b.x) / 2, 1.2, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  addEffect(m, 0.22);
}

// ---------- Brust ----------
export function chestReaction(api) {
  const mark = innateMark('torso');
  if (!mark || cooldown > 0) return;
  cooldown = 5;
  const elem = state.currentEval.t1.elem;
  sfx.crack();
  discover('chest', mark, chestInfo(mark, elem)?.[0] || mark);
  // Eigene Antwort je Element; ohne Eintrag gilt die ursprüngliche
  const move = chestMove(mark, elem);
  if (move) {
    const p = state.player;
    spawnFct(`${move[0]}!`, p.x, 3.1, p.z, '#e2e8f0', 13);
    runChest(mark === 'waben' ? 'wabe' : mark, elem, api, legHelpers);
    return;
  }
  const p = state.player, color = state.currentEval.colorHex, kind = KIND[state.currentEval.t1.elem] || 'normal';
  const hit = (en, dmg, label) => {
    api.damage(en, dmg, kind, 0, 0, true, label);
    if (state.enemies.includes(en)) api.element?.(en, dmg);
  };
  const near = r => state.enemies.filter(en => dist(en, p) < r);
  if (mark === 'riss') {
    const fx = Math.sin(p.angle), fz = Math.cos(p.angle);
    line(p, { x: p.x + fx * 6, z: p.z + fz * 6 }, color);
    state.enemies.filter(en => {
      const dx = en.x - p.x, dz = en.z - p.z, along = dx * fx + dz * fz;
      return along > 0 && along < 6.5 && Math.abs(dx * fz - dz * fx) < (en.r || 0.6) + 0.9;
    }).forEach(en => hit(en, 14, 'AUSBRUCH!'));
  } else if (mark === 'lichtenberg') {
    let from = p;
    const done = [];
    for (let i = 0; i < 3; i++) {
      const t = state.enemies.filter(en => !done.includes(en) && dist(en, from) < 7).sort((a, b) => dist(a, from) - dist(b, from))[0];
      if (!t) break;
      done.push(t); line(from, t, color); from = { x: t.x, z: t.z };
      hit(t, 9, 'SPRUNG!');
    }
  } else if (mark === 'spiral') {
    ring(p.x, p.z, 6, color);
    near(6).forEach(en => {
      if (!isDummy(en)) { const d = dist(en, p) || 1; en.kx = (p.x - en.x) / d * 14; en.kz = (p.z - en.z) / d * 14; }
      hit(en, 6, 'WIRBEL!');
    });
  } else if (mark === 'ring') {
    ring(p.x, p.z, 4, color);
    near(4).forEach(en => hit(en, 10, 'WELLE!'));
  } else if (mark === 'wabe') {
    shield = 3;
    spawnFct('SCHUTZGITTER!', p.x, 3.1, p.z, '#e2e8f0', 13);
  } else if (mark === 'leit') {
    const from = p.stage >= 3 ? state.constructs.filter(c => !c.returning) : [];
    (from.length ? from : [p]).forEach(c => {
      ring(c.x, c.z, 2.5, color);
      if (c !== p) line(p, c, color);
      state.enemies.filter(en => dist(en, c) < 2.5).forEach(en => hit(en, 10, 'LEITUNG!'));
    });
  }
}

// ---------- Kopf ----------
function sight(mark) {
  const p = state.player;
  if (mark === 'riss') state.covers.forEach(c => {
    if (c.alive && dist(c, p) < 10) markerAt('shard', c.hp <= c.maxHp * 0.5 ? 0xf43f5e : 0xfbbf24, c.x, (c.h || 1.4) + 0.6, c.z);
  });
  if (mark === 'lichtenberg') {
    const attackers = state.enemies.filter(en => en.ai === 'engage' || en.ai === 'windup');
    attackers.forEach((a, i) => attackers.slice(i + 1).forEach(b => {
      if (dist(a, b) > 9) return;
      const m = marker('beam', 0xfbbf24, (a.x + b.x) / 2, 0.3, (a.z + b.z) / 2);
      m.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0); m.scale.set(1, 1, dist(a, b));
    }));
  }
  if (mark === 'spiral') state.projectiles.forEach(q => {
    if (q.fromPlayer) return;
    const v = Math.hypot(q.vx, q.vz) || 1, len = 5;
    const m = marker('beam', 0x38bdf8, q.x + q.vx / v * len / 2, q.y || 1.05, q.z + q.vz / v * len / 2);
    m.rotation.set(0, Math.atan2(q.vx, q.vz), 0); m.scale.set(1, 1, len);
  });
  if (mark === 'ring') state.enemies.filter(en => !isDummy(en) && dist(en, p) > 9).forEach(en => {
    const a = Math.atan2(en.x - p.x, en.z - p.z);
    const m = marker('arrow', 0xfde047, p.x + Math.sin(a) * 2.3, 0.5 + (p.h || 0), p.z + Math.cos(a) * 2.3);
    m.rotation.set(Math.PI / 2, 0, -a);
  });
  if (mark === 'wabe') (state.hazards || []).forEach(h => {
    if ((h.kind === 'barrel' && !h.dead) || (h.kind === 'oil' && !h.used)) markerAt('shard', 0x34d399, h.x, 2, h.z);
  });
  if (mark === 'leit' && p.stage >= 3) {
    const eyes = state.constructs.filter(c => !c.returning);
    state.enemies.filter(en => eyes.some(c => dist(en, c) < 5)).forEach(en => markerAt('shard', 0xc084fc, en.x, 3.5 + (en.h || 0), en.z));
  }
}
const markerAt = (shape, color, x, y, z) => { const m = marker(shape, color, x, y, z); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); return m; };

export function updateInnate(dt) {
  if (cooldown > 0) cooldown -= dt;
  if (shield > 0) {
    shield -= dt;
    const p = state.player;
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const q = state.projectiles[i];
      if (!q.fromPlayer && dist(q, p) < 2.2) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
    }
    marker('shield', 0xe2e8f0, p.x, 1.1 + (p.h || 0), p.z).scale.set(1, 1, 1);
  }
  const head = innateMark('head');
  if (head) sight(head);
}

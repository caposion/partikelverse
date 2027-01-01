// Was ein Kopf-Mal zeigt, und was seine Ränge dazugeben
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { marker } from './markers.js';
import { spawnFct, sfx } from '../ui/hud.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isDummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const alive = en => state.enemies.includes(en);
const markerAt = (shape, color, x, y, z, s = 1) => { const m = marker(shape, color, x, y, z); m.rotation.set(0, 0, 0); m.scale.set(s, s, s); return m; };
// Verletzen ohne Umweg über den Kampf: nie tödlich, das bleibt deinen Schlägen
const graze = (en, dmg, label) => { if (en.hp > 1) { en.hp = Math.max(1, en.hp - dmg); spawnFct(label, en.x, 3, en.z, '#fde68a', 12); } };

let s = { covers: new Set(), leader: null, marked: new Map(), tick: 0, time: 0 };
export const headReset = () => { s = { covers: new Set(), leader: null, marked: new Map(), tick: 0, time: 0 }; };
export const headMarked = () => [...s.marked.keys()];

const SIGHT = {
  riss(r) {
    const p = state.player;
    state.covers.forEach(c => {
      if (c.alive && dist(c, p) < (r >= 1 ? 17 : 10)) { s.covers.add(c); markerAt('shard', c.hp <= c.maxHp * 0.5 ? 0xf43f5e : 0xfbbf24, c.x, (c.h || 1.4) + 0.6, c.z); }
    });
    if (r >= 2) state.enemies.filter(en => !isDummy(en) && en.hp < (en.maxHp || en.hp) * 0.5).forEach(en => markerAt('shard', 0xf43f5e, en.x, 3.5 + (en.h || 0), en.z));
    if (r >= 3) s.covers.forEach(c => {
      if (c.alive) return;
      s.covers.delete(c); sfx.crack();
      state.enemies.filter(en => dist(en, c) < 4.5).forEach(en => graze(en, 14, 'SPLITTER'));
    });
  },
  lichtenberg(r) {
    const attackers = state.enemies.filter(en => en.ai === 'engage' || en.ai === 'windup' || (r >= 1 && en.ai === 'position'));
    attackers.forEach((a, i) => attackers.slice(i + 1).forEach(b => {
      if (dist(a, b) > (r >= 1 ? 13 : 9)) return;
      const m = marker('beam', 0xfbbf24, (a.x + b.x) / 2, 0.3, (a.z + b.z) / 2);
      m.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0); m.scale.set(1, 1, dist(a, b));
    }));
    if (r < 2) return;
    // Anführer: der Zäheste
    const leader = state.enemies.filter(en => !isDummy(en)).sort((a, b) => (b.maxHp || 0) - (a.maxHp || 0))[0];
    if (r >= 3 && s.leader && !alive(s.leader) && s.leader.hp <= 0) {
      spawnFct('ANFÜHRER GEFALLEN!', s.leader.x, 3.4, s.leader.z, '#fde047', 15);
      state.enemies.forEach(en => { if (en.ai && en.type !== 'boss') { en.ai = 'stunned'; en.t = 1.6; if (en.tele) en.tele.material.opacity = 0; } });
      s.leader = null;
      return;
    }
    s.leader = leader || null;
    if (leader) markerAt('shard', 0xffffff, leader.x, 3.9 + (leader.h || 0), leader.z, 1.4);
  },
  spiral(r) {
    state.projectiles.forEach(q => {
      if (q.fromPlayer) return;
      const v = Math.hypot(q.vx, q.vz) || 1, len = r >= 1 ? 9 : 5;
      const m = marker('beam', 0x38bdf8, q.x + q.vx / v * len / 2, q.y || 1.05, q.z + q.vz / v * len / 2);
      m.rotation.set(0, Math.atan2(q.vx, q.vz), 0); m.scale.set(1, 1, len);
      if (r >= 2) markerAt('shard', 0xf43f5e, q.x + q.vx / v * len, 0.4, q.z + q.vz / v * len, 0.8);
    });
  },
  ring(r) {
    const p = state.player;
    state.enemies.filter(en => !isDummy(en)).forEach(en => {
      const d = dist(en, p), warn = r >= 2 && en.ai === 'windup';
      if (d <= 9 && !(warn && d > 3)) return;
      if (warn && Math.floor(s.time * 8) % 2) return; // blinkt
      const a = Math.atan2(en.x - p.x, en.z - p.z);
      const m = marker('arrow', warn ? 0xf43f5e : r >= 1 && d < 14 ? 0xfb923c : 0xfde047, p.x + Math.sin(a) * 2.3, 0.5 + (p.h || 0), p.z + Math.cos(a) * 2.3);
      m.rotation.set(Math.PI / 2, 0, -a);
      const size = r >= 1 ? Math.max(0.7, Math.min(1.5, 14 / d)) : 1; m.scale.set(size, size, size);
    });
  },
  wabe(r) {
    (state.hazards || []).forEach(h => {
      const barrel = h.kind === 'barrel' && !h.dead;
      if (barrel || (h.kind === 'oil' && !h.used)) markerAt('shard', 0x34d399, h.x, 2, h.z);
      if (barrel && r >= 1) markerAt('shield', 0x34d399, h.x, 0.3, h.z, 2.2);
      else if (r >= 2 && !h.dead && !h.used && h.kind !== 'oil') markerAt('shard', 0xfb923c, h.x, 1.6, h.z);
    });
    if (r >= 2) (state.puddles || []).forEach(pd => markerAt('shard', 0xfb923c, pd.x, 1.2, pd.z));
  },
  leit(r, dt) {
    const p = state.player;
    if (p.stage < 3) return;
    const eyes = state.constructs.filter(c => !c.returning);
    const range = r >= 1 ? 8 : 5;
    // +3: die Markierung eines Gefallenen springt auf den Nächsten
    s.marked.forEach((left, en) => {
      if (!alive(en)) {
        s.marked.delete(en);
        if (r >= 3) {
          const next = state.enemies.filter(o => !isDummy(o) && !s.marked.has(o)).sort((a, b) => dist(a, en) - dist(b, en))[0];
          if (next) s.marked.set(next, 6);
        }
      } else if (left - dt <= 0) s.marked.delete(en);
      else s.marked.set(en, left - dt);
    });
    state.enemies.filter(en => eyes.some(c => dist(en, c) < range)).forEach(en => s.marked.set(en, Math.max(s.marked.get(en) || 0, r >= 3 ? 1 : 0.05)));
    s.marked.forEach((left, en) => markerAt('shard', 0xc084fc, en.x, 3.5 + (en.h || 0), en.z));
    s.tick -= dt;
    if (r >= 2 && s.tick <= 0) {
      s.tick = 1.5;
      eyes.forEach(c => {
        const t = [...s.marked.keys()].filter(en => dist(en, c) < 10).sort((a, b) => dist(a, c) - dist(b, c))[0];
        if (!t) return;
        const m = marker('beam', 0xc084fc, (c.x + t.x) / 2, 1.3, (c.z + t.z) / 2);
        m.rotation.set(0, Math.atan2(t.x - c.x, t.z - c.z), 0); m.scale.set(1, 1, dist(c, t));
        graze(t, 5, 'ANVISIERT');
      });
    }
  }
};

export function headSight(mark, rank, dt = 0) {
  s.time += dt;
  SIGHT[mark === 'waben' ? 'wabe' : mark]?.(rank, dt);
}

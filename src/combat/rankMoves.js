// Was die Ränge +1 bis +3 im Kampf tun. Hängt sich an jeden Einsatz eines Körperteils.
import { state, poolCap } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { marker } from './markers.js';
import { rankOf, signAt } from '../data/ranks.js';
import { spawnFct, sfx } from '../ui/hud.js';

const THREE = window.THREE;
const COOL = { rightArm: 2.5, leftArm: 1.5, legs: 1.5, torso: 0 };
const KIND = { fire: 'fire', electric: 'electric', water: 'water', frost: 'frost', bio: 'bio', mind: 'mind' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const alive = en => state.enemies.includes(en);
const near = (at, r) => state.enemies.filter(en => dist(en, at) < r + (en.r || 0.6));
const color = () => state.currentEval.colorHex;
const power = () => state.player.mods.damageMult || 1;

let cool = {}, guard = { back: 0 };
export const resetRanks = () => { cool = {}; guard = { back: 0 }; };

function wave(at, r, tint, inward = false) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 36), flat(tint, 0.75));
  m.rotation.x = -Math.PI / 2; m.position.set(at.x, 0.28, at.z);
  addEffect(m, 0.38, k => m.scale.setScalar(inward ? 1.05 - k * 0.85 : 0.25 + k * 0.8), false);
}
function bolt(a, b, tint) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, Math.max(0.1, dist(a, b))), flat(tint, 0.95));
  m.position.set((a.x + b.x) / 2, 1.25, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  addEffect(m, 0.25);
}
// Läuft über die Effekte mit: pausiert und endet mit dem Gebiet
function after(time, fn) { let t = time; addEffect(new THREE.Group(), time + 0.2, (k, step) => { if (t > -99) { t -= step; if (t <= 0) { t = -99; fn(); } } }, false); }
function during(time, fn) { addEffect(new THREE.Group(), time, (k, step) => fn(step), false); }

function hit(api, en, dmg, label, kx = 0, kz = 0) { if (alive(en)) api.damage(en, dmg * power(), 'normal', kx, kz, label); }
function push(en, at, force) {
  if (dummy(en)) return;
  const d = dist(en, at) || 1;
  en.kx = (en.x - at.x) / d * force; en.kz = (en.z - at.z) / d * force;
}

const SIGNS = {
  riss(r, at, hits, api) {
    wave(at, 6, 0xf1f5f9);
    near(at, 6).filter(en => !hits.has(en)).forEach(en => { hit(api, en, 5, 'NACHDRUCK'); push(en, at, 14); });
    if (r >= 2) {
      state.covers.forEach(c => { if (c.alive && c !== state.player.perch && dist(c, at) < 5) api.hitCover?.(c, 40); });
      near(at, 5).filter(en => en.guard).forEach(en => { en.guard = false; api.stun(en, 0.7); spawnFct('AUFGEBROCHEN!', en.x, 2.9, en.z, '#fbbf24', 13); });
    }
    if (r >= 3) after(0.7, () => {
      sfx.crack(); wave(at, 6, color()); state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
      near(at, 6).forEach(en => { hit(api, en, 10, 'NACHBEBEN'); push(en, at, 12); });
    });
  },
  lichtenberg(r, at, hits, api) {
    const chain = (from, dmg, label, skip) => {
      const t = state.enemies.filter(en => !skip.has(en) && dist(en, from) < 7).sort((a, b) => dist(a, from) - dist(b, from))[0];
      if (!t) return null;
      skip.add(t); bolt(from, t, 0xfbbf24); const pos = { x: t.x, z: t.z }; hit(api, t, dmg, label);
      return { t, pos };
    };
    const done = new Set(hits);
    chain([...hits][0] || at, 6, 'FUNKE', done);
    if (r >= 2) hits.forEach(en => { if (alive(en)) api.stun(en, 0.5); });
    if (r >= 3) {
      let dead = [...done].filter(en => !alive(en)).map(en => ({ x: en.x, z: en.z }));
      for (let i = 0; i < 4 && dead.length; i++) {
        const next = chain(dead.shift(), 10, 'GEWITTER', done);
        if (next && !alive(next.t)) dead.push(next.pos);
      }
    }
  },
  spiral(r, at, hits, api) {
    wave(at, 9, 0x22d3ee, true);
    near(at, 9).forEach(en => {
      if (dummy(en)) return;
      const d = dist(en, at) || 1, pull = Math.max(0, d - 2.2) * 5;
      en.kx = (at.x - en.x) / d * pull; en.kz = (at.z - en.z) / d * pull;
      if (r >= 2) en.chillT = Math.max(en.chillT || 0, 2.5);
    });
    if (r >= 3) during(1.6, () => state.projectiles.forEach(q => {
      if (!q.fromPlayer && dist(q, at) < 5) { q.fromPlayer = true; q.vx *= -1.3; q.vz *= -1.3; q.life = 1.1; q.kind = 'normal'; sfx.ping(); }
    }));
  },
  ring(r, at, hits, api) {
    wave(at, 7, 0x93c5fd);
    near(at, 7).filter(en => !hits.has(en)).forEach(en => hit(api, en, 4, 'AUSLÄUFER'));
    if (r >= 2) {
      const kind = KIND[state.currentEval.t1.elem] || 'normal';
      const field = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.5, 36), flat(color(), 0.35));
      field.rotation.x = -Math.PI / 2; field.position.set(at.x, 0.14, at.z);
      let tick = 0.4;
      addEffect(field, 2.5, (k, step) => {
        tick -= step;
        if (tick <= 0) { tick = 0.6; near(at, 3.5).forEach(en => api.damage(en, 3 * power(), kind, 0, 0, '')); }
      }, false);
    }
    if (r >= 3) after(0.8, () => {
      sfx.metal(); wave(at, 6, color(), true);
      near(at, 6).forEach(en => { hit(api, en, 8, 'ECHO'); push(en, at, -10); });
    });
  },
  wabe(r, at, hits, api, zone) {
    const p = state.player, time = 1.1;
    p.hiveT = Math.max(p.hiveT || 0, time); p.hiveStrong = false;
    if (r >= 2) guard.back = time;
    during(time, () => marker('shield', 0x34d399, p.x, 1.1 + (p.h || 0), p.z).scale.set(0.8, 0.8, 0.8));
    if (r >= 3) after(time, () => {
      sfx.crack(); wave(p, 4, 0x34d399);
      near(p, 4).forEach(en => { hit(api, en, 10, 'BIENENSTOCK'); push(en, p, 15); });
    });
  },
  leit(r, at, hits, api) {
    const far = state.enemies.filter(en => !hits.has(en) && dist(en, at) < 11).sort((a, b) => dist(a, at) - dist(b, at));
    far.slice(0, r >= 2 ? 2 : 1).forEach(en => { bolt(at, en, 0xc084fc); hit(api, en, 6, 'LEITUNG'); });
    if (r >= 3) {
      const own = state.constructs.filter(c => !c.returning);
      const points = (own.length ? own : [...hits].filter(alive)).map(c => ({ x: c.x, z: c.z }));
      const done = new Set();
      points.forEach(c => {
        wave(c, 3, 0xc084fc);
        near(c, 3).forEach(en => { if (!done.has(en)) { done.add(en); hit(api, en, 8, 'KURZSCHLUSS'); } });
      });
    }
  },
  impuls(r, at, hits, api) {
    const p = state.player, list = [...hits].filter(alive);
    list.forEach(en => { api.stun(en, 1); if (r >= 3) p.pool = Math.min(poolCap(), p.pool + 6); });
    if (r >= 2) list.forEach(en => near(en, 3).filter(o => !hits.has(o)).forEach(o => { api.stun(o, 0.8); wave(o, 1.4, 0xfbbf24); }));
  }
};

// Vor dem Einsatz eines Körperteils aufrufen; gibt die API zurück, mit der er laufen soll
export function ranked(zone, api, known = []) {
  const rank = rankOf(zone), at = rank && signAt(zone);
  if (!at || !SIGNS[at.sign] || cool[zone] > 0) return api;
  cool[zone] = COOL[zone];
  const p = state.player, start = { x: p.x, z: p.z }, hits = new Set(known);
  const tagged = { ...api, damage: (en, ...rest) => { hits.add(en); api.damage(en, ...rest); } };
  after(zone === 'legs' ? 0.45 : 0.15, () => {
    // Beine: der Rang wirkt dort, wo du ankommst
    const origin = zone === 'legs' ? { x: p.x, z: p.z } : start;
    if (zone === 'legs') near(origin, 2.5).forEach(en => hits.add(en));
    SIGNS[at.sign](rank, origin, hits, api, zone);
  });
  return tagged;
}

export function updateRanks(dt) {
  for (const z in cool) if (cool[z] > 0) cool[z] -= dt;
  if (guard.back <= 0) return;
  guard.back -= dt;
  const p = state.player, fx = Math.sin(p.angle), fz = Math.cos(p.angle);
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (!q.fromPlayer && dist(q, p) < 2.2 && (q.x - p.x) * fx + (q.z - p.z) * fz < 0) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
  }
}

// Kopf-Mal: Parade
export const parriesBehind = () => signAt('head')?.sign === 'ring' && rankOf('head') >= 3;
export function headParry() {
  if (signAt('head')?.sign !== 'spiral' || rankOf('head') < 3) return;
  const p = state.player;
  state.projectiles.forEach(q => {
    if (q.fromPlayer || dist(q, p) > 7) return;
    const t = [...state.enemies].sort((a, b) => dist(a, q) - dist(b, q))[0];
    const v = Math.hypot(q.vx, q.vz) * 1.3, d = t ? dist(t, q) || 1 : 0;
    if (t) { q.vx = (t.x - q.x) / d * v; q.vz = (t.z - q.z) / d * v; } else { q.vx *= -1.3; q.vz *= -1.3; }
    q.fromPlayer = true; q.life = 1.2; q.kind = 'normal';
  });
}

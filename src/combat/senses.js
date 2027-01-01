// Wirkung von "Auge" (Kopf) und "Herz" (Brust)
import { state, poolCap } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { inSmoke, smokeBetween } from './routing.js';
import { marker, clearMarkers } from './markers.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { rankOf } from '../data/ranks.js';

const THREE = window.THREE;
const RANGED = { fluid: true, ghost: true };
const isDummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const around = (from, r) => state.enemies.filter(en => dist(en, from) < r + (en.r || 0));

const elem = () => state.currentEval?.t1.elem;
export const eye = () => (state.player.ink?.head === 'auge' ? elem() : null);
export const heart = () => (state.player.ink?.chest === 'herz' ? elem() : null);
// Rang von Auge und Herz (0 bis 3)
const er = () => (eye() ? rankOf('head') : 0);
const hr = () => (heart() ? rankOf('torso') : 0);
const step = values => values[Math.min(hr(), values.length - 1)];
const eyeStep = values => values[Math.min(er(), values.length - 1)];
const blockShots = (from, r) => {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (!q.fromPlayer && dist(q, from) < r) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
  }
};

const fresh = () => ({ cells: [], calm: 0, still: 0, zapCd: 0, slow: 0, decoy: null, breathArea: null, breaths: 0, eyeCd: 0, healCd: 0, tick: 0, marked: new Set(), hurt: new Map() });
let s = fresh();
export const sensesState = () => s;

export function resetSenses() {
  clearMarkers();
  s.cells.forEach(c => dynamicGroup.remove(c.mesh));
  if (s.decoy) dynamicGroup.remove(s.decoy.mesh);
  state.decoy = null;
  s = fresh();
}

function ring(x, z, r, color, time = 0.35) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 28), flat(color, 0.7));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25, z);
  addEffect(m, time, k => m.scale.setScalar(0.4 + k * 0.8), false);
}

// ---------- Treffer ----------
// Panzerplatte fängt den Treffer ab, bevor er zählt
export function blockHit() {
  const ready = s.calm >= step([6, 5, 4, 4]);
  s.calm = 0;
  if (heart() !== 'metal' || !ready) return false;
  const p = state.player;
  spawnFct('PLATTE HÄLT!', p.x, 2.9, p.z, '#cbd5e1', 16); ring(p.x, p.z, 1.6, 0xcbd5e1); sfx.metal();
  if (hr() >= 3) {
    ring(p.x, p.z, 4, 0xcbd5e1);
    around(p, 4).filter(en => !isDummy(en)).forEach(en => { const d = dist(en, p) || 1; en.kx = (en.x - p.x) / d * 18; en.kz = (en.z - p.z) / d * 18; });
  }
  return true;
}

export function afterHit(source, api) {
  const h = heart(), p = state.player, melee = source && source.ai && state.enemies.includes(source);
  if (h === 'fire' && melee) {
    const time = step([3, 4, 5, 5]);
    (hr() >= 3 ? [source, ...around(source, 3)] : [source]).forEach(en => { en.burnT = Math.max(en.burnT || 0, time); });
  }
  if (h === 'frost' && melee) {
    const time = step([1.2, 1.7, 2.2, 2.2]);
    if (hr() >= 3) ring(source.x, source.z, 3, 0xcffafe);
    (hr() >= 3 ? [source, ...around(source, 3).filter(en => en !== source)] : [source]).forEach(en => api.stun(en, time));
    spawnFct('EINGEFROREN!', source.x, 3, source.z, '#cffafe', 13);
  }
  if (h === 'crystal') {
    const r = step([3, 4, 5, 5]);
    ring(p.x, p.z, r, 0x7dd3fc); api.burst(p.x, 1.2, p.z, 0x7dd3fc, 14, 7, 0.3, 1);
    around(p, r).forEach(en => api.damage(en, 10, 'normal', 0, 0, true, 'SPLITTER!'));
    if (hr() >= 3) blockShots(p, r);
  }
}

export function afterBlock() {
  if (heart() !== 'water') return;
  const p = state.player, r = step([3.5, 4.5, 5.5, 5.5]);
  ring(p.x, p.z, r, 0x22d3ee);
  if (hr() >= 3 && s.healCd <= 0 && p.hp < p.maxHp) { s.healCd = 4; p.hp = Math.min(p.maxHp, p.hp + 5); spawnFct('+5', p.x, 2.8, p.z, '#22d3ee', 14); }
  around(p, r).filter(en => !isDummy(en)).forEach(en => { const d = dist(en, p) || 1; en.kx = (en.x - p.x) / d * 18; en.kz = (en.z - p.z) / d * 18; });
}

// Zweiter Atem: einmal je Gebiet
export function surviveDeath() {
  if (heart() !== 'bio') return false;
  const area = state.story ? state.story.area : state.wave, p = state.player;
  if (s.breathArea !== area) { s.breathArea = area; s.breaths = 0; }
  if (s.breaths >= (hr() >= 3 ? 2 : 1)) return false;
  s.breaths++; p.hp = Math.round(p.maxHp * step([0.3, 0.4, 0.5, 0.5]));
  spawnFct('ZWEITER ATEM!', p.x, 3.2, p.z, '#34d399', 19); ring(p.x, p.z, 2.4, 0x34d399, 0.6);
  return true;
}

export function onParried(api) {
  const e = eye(), p = state.player;
  if (e === 'frost') {
    s.slow = eyeStep([1.6, 2.4, 3.2, 3.2]); spawnFct('KÜHLER KOPF', p.x, 3.4, p.z, '#cffafe', 14);
    if (er() >= 3) { ring(p.x, p.z, 5, 0xcffafe); around(p, 5).forEach(en => api.stun(en, 1.4)); }
  }
  if (e === 'crystal') {
    const r = eyeStep([6, 8, 8, 8]);
    state.projectiles.forEach(q => {
      if (!q.fromPlayer && dist(q, p) < r) { q.fromPlayer = true; q.vx *= -1.4; q.vz *= -1.4; q.dmg *= er() >= 2 ? 3 : 2; q.life = 1.2; q.kind = 'normal'; }
    });
    ring(p.x, p.z, r, 0x7dd3fc);
    if (er() >= 3) around(p, 6).forEach(en => api.damage(en, 12, 'normal', 0, 0, true, 'SPLITTERREGEN'));
  }
}

export function onDodged(source) {
  if (eye() !== 'smoke' || !source || s.decoy) return;
  const p = state.player;
  const mesh = new THREE.Group();
  [[0.45, 0.6], [0.4, 1.25], [0.28, 1.85]].forEach(([r, y]) => { const puff = new THREE.Mesh(ball(r), flat(0xcfc6d6, 0.6)); puff.position.y = y; mesh.add(puff); });
  mesh.position.set(p.x, p.h || 0, p.z); dynamicGroup.add(mesh);
  s.decoy = { x: p.x, z: p.z, t: eyeStep([2.5, 3.5, 4.5, 4.5]), mesh };
  state.decoy = { x: p.x, z: p.z, h: p.h || 0, vx: 0, vz: 0, angle: p.angle, swingId: p.swingId, perch: null };
  spawnFct('TRUGBILD!', p.x, 3, p.z, '#e2e8f0', 14);
}

export function onHeavy() {
  if (heart() !== 'acoustic') return;
  const p = state.player, fx = Math.sin(p.angle), fz = Math.cos(p.angle), reach = step([6, 8, 10, 10]);
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (!q.fromPlayer && dist(q, p) < reach && (q.x - p.x) * fx + (q.z - p.z) * fz > 0) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
  }
  ring(p.x + fx * 2, p.z + fz * 2, 2.6, 0xc4b5fd);
  // +3: der nächste Aktualisierungsschritt betäubt, dort liegt die passende Schnittstelle
  if (hr() >= 3) s.shout = true;
}

export function onKill(en) {
  if (eye() === 'fire' && er() >= 3) { ring(en.x, en.z, 3, 0xff6a1a); around(en, 3).filter(o => o !== en).forEach(o => { o.burnT = Math.max(o.burnT || 0, 3); }); }
  if (eye() !== 'bio' || Math.random() > eyeStep([0.3, 0.45, 0.6, 0.6])) return;
  const mesh = new THREE.Mesh(ball(0.24), flat(0x34d399, 0.95));
  mesh.position.set(en.x, 0.45, en.z); dynamicGroup.add(mesh);
  s.cells.push({ x: en.x, z: en.z, t: 9, mesh });
}

// Wie schnell die Zeit für diesen Gegner läuft
export function enemyTime(en) {
  let k = s.slow > 0 ? 0.45 : 1;
  if (heart() === 'mind' && state.player.stage >= 3) {
    const slow = step([0.5, 0.4, 0.3, 0.3]);
    const p = state.player;
    const caught = state.constructs.some(c => {
      const dx = c.x - p.x, dz = c.z - p.z, len = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((en.x - p.x) * dx + (en.z - p.z) * dz) / len));
      return Math.hypot(en.x - p.x - dx * t, en.z - p.z - dz * t) < 1.1;
    });
    if (caught) { k *= slow; if (hr() >= 3) s.hurt.set(en, true); }
  }
  return k;
}

// ---------- Anzeigen, die jedes Bild neu gesetzt werden ----------
const covered = (a, b) => state.covers.some(c => {
  if (!c.alive) return false;
  for (let i = 1; i < 10; i++) {
    if (Math.abs(a.x + (b.x - a.x) * i / 10 - c.x) < c.w / 2 && Math.abs(a.z + (b.z - a.z) * i / 10 - c.z) < c.d / 2) return true;
  }
  return false;
});

function show(e) {
  const p = state.player;
  if (e === 'fire') {
    state.enemies.filter(en => inSmoke(en.x, en.z) || smokeBetween(p.x, p.z, en.x, en.z) || covered(p, en) || (er() >= 1 && !isDummy(en) && en.hp < (en.maxHp || en.hp) * 0.5))
      .forEach(en => marker('heat', 0xff6a1a, en.x, 1.3 + (en.h || 0), en.z));
    if (er() >= 2) state.enemies.filter(en => en.ai === 'windup').forEach(en => { en.burnT = Math.max(en.burnT || 0, 1.5); });
  }
  if (e === 'electric') state.enemies.filter(en => en.ai === 'windup' || (er() >= 2 && en.ai === 'engage')).forEach(en => {
    const len = (RANGED[en.type] ? 13 : 4.2) * (er() >= 1 ? 1.4 : 1);
    const m = marker('lane', 0x38bdf8, en.x + Math.sin(en.angle) * len / 2, 0.2 + (en.h || 0), en.z + Math.cos(en.angle) * len / 2);
    m.rotation.set(0, en.angle, 0); m.scale.set(1, 1, len);
  });
  if (e === 'acoustic') state.enemies.filter(en => !isDummy(en)).forEach(en => {
    const d = dist(en, p), front = ((en.x - p.x) * Math.sin(p.angle) + (en.z - p.z) * Math.cos(p.angle)) / (d || 1);
    if (front > 0 && d < 10) return;
    if (er() < 1 && d < 3) return;
    const a = Math.atan2(en.x - p.x, en.z - p.z);
    marker('arrow', er() >= 2 && en.ai === 'windup' ? 0xf43f5e : 0xc4b5fd, p.x + Math.sin(a) * 2.3, 0.5 + (p.h || 0), p.z + Math.cos(a) * 2.3).rotation.set(Math.PI / 2, 0, -a);
  });
  if (e === 'mind') {
    state.enemies.filter(en => !isDummy(en) && en.ai !== 'stunned' && en.ai !== 'recover')
      .sort((a, b) => urge(a) - urge(b)).slice(0, eyeStep([1, 2, 3, 3]))
      .forEach(next => marker('shard', 0xf0abfc, next.x, 3.6 + (next.h || 0), next.z));
  }
}
const urge = en => (en.ai === 'windup' ? 0 : en.ai === 'engage' ? 1 : 2 + Math.max(0, en.atkTimer || 0));

export function updateSenses(dt, api) {
  const p = state.player, e = eye(), h = heart();
  s.calm += dt;
  if (s.slow > 0) s.slow -= dt;
  if (s.zapCd > 0) s.zapCd -= dt;
  if (s.eyeCd > 0) s.eyeCd -= dt;
  if (s.healCd > 0) s.healCd -= dt;
  s.tick -= dt;
  const pulse = s.tick <= 0;
  if (pulse) s.tick = 0.5;
  if (s.shout) {
    s.shout = false;
    const fx = Math.sin(p.angle), fz = Math.cos(p.angle);
    around(p, 5).filter(en => (en.x - p.x) * fx + (en.z - p.z) * fz > 0).forEach(en => api.stun(en, 1));
  }
  if (pulse) { s.hurt.forEach((v, en) => { if (state.enemies.includes(en)) api.damage(en, 3, 'mind', 0, 0, false); }); s.hurt.clear(); }
  // Auge +3: wirkt alle paar Sekunden auf einen Angreifer
  if (er() >= 3 && s.eyeCd <= 0) {
    const behind = en => (en.x - p.x) * Math.sin(p.angle) + (en.z - p.z) * Math.cos(p.angle) < 0;
    const t = state.enemies.find(en => !isDummy(en) && en.type !== 'boss' && en.ai === 'windup' && (e !== 'acoustic' || behind(en)));
    if (t && (e === 'electric' || e === 'acoustic')) { s.eyeCd = 6; api.stun(t, 1.1); spawnFct(e === 'electric' ? 'GEERDET!' : 'NACHHALL!', t.x, 3, t.z, '#fde047', 14); }
    if (t && e === 'mind') { s.eyeCd = 5; t.ai = 'retreat'; t.t = 0.6; t.atkTimer = Math.max(t.atkTimer || 0, 2); if (t.tele) t.tele.material.opacity = 0; spawnFct('ZWEIFEL', t.x, 3, t.z, '#f0abfc', 14); }
  }
  s.still = Math.hypot(p.vx || 0, p.vz || 0) < 0.6 ? s.still + dt : 0;
  clearMarkers();
  if (e) show(e);

  if (e === 'water') {
    const r = eyeStep([6.5, 9, 12, 12]), fast = er() >= 2;
    state.motes.forEach(m => {
      if (!m.recall && m.t > 0.6 && Math.hypot(m.x - p.x, m.z - p.z) < r) Object.assign(m, { recall: true, speed: fast ? 5 : 2, accel: fast ? 22 : 14, wait: 0 });
      if (er() >= 3 && pulse && m.recall) around(m, 0.6).forEach(en => api.damage(en, 4, 'water', 0, 0, false));
    });
  }
  if (e === 'metal' && state.chargeStart) state.projectiles.forEach(q => {
    const front = er() >= 2 || (q.x - p.x) * Math.sin(p.angle) + (q.z - p.z) * Math.cos(p.angle) > 0;
    if (!q.fromPlayer && front && dist(q, p) < eyeStep([2.6, 3.6, 3.6, 3.6])) { q.fromPlayer = true; q.vx *= -1.2; q.vz *= -1.2; q.life = 1; q.kind = 'normal'; if (er() >= 3) q.dmg *= 2; sfx.ping(); }
  });

  if (h === 'electric' && p.pool < step([6, 14, 14, 14]) && s.zapCd <= 0) {
    s.zapCd = step([10, 10, 7, 7]);
    if (hr() >= 3) p.pool = Math.min(poolCap(), p.pool + 25); ring(p.x, p.z, 4.5, 0xfbbf24); sfx.electric();
    spawnFct('NOTENTLADUNG!', p.x, 3.2, p.z, '#fde047', 16);
    around(p, 4.5).forEach(en => { api.damage(en, 8, 'electric', 0, 0, true, 'BLITZ!'); api.stun(en, 1.4); });
  }
  if (h === 'smoke' && s.still > step([1, 0.7, 0.4, 0.4])) state.enemies.forEach(en => { if (RANGED[en.type] || (hr() >= 3 && en.type !== 'boss')) en.atkTimer = Math.max(en.atkTimer || 0, 0.4); });

  if (s.decoy) {
    s.decoy.t -= dt;
    state.decoy.swingId = p.swingId;
    if (s.decoy.t <= 0) {
      if (er() >= 3) { ring(s.decoy.x, s.decoy.z, 3.5, 0xcfc6d6); around(s.decoy, 3.5).forEach(en => api.damage(en, 12, 'normal', 0, 0, true, 'RAUCHBOMBE')); }
      dynamicGroup.remove(s.decoy.mesh); s.decoy = null; state.decoy = null;
    }
  }

  for (let i = s.cells.length - 1; i >= 0; i--) {
    const c = s.cells[i];
    c.t -= dt;
    const full = p.hp >= p.maxHp, got = dist(c, p) < 1.3 && (!full || er() >= 3);
    if (got && full) { p.pool = Math.min(poolCap(), p.pool + 15); spawnFct('+15 ✦', p.x, 2.8, p.z, '#34d399', 15); sfx.pickup(); }
    else if (got) { p.hp = Math.min(p.maxHp, p.hp + 8); spawnFct('+8', p.x, 2.8, p.z, '#34d399', 15); sfx.pickup(); }
    if (got || c.t <= 0) { dynamicGroup.remove(c.mesh); s.cells.splice(i, 1); }
  }
}

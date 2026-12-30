// Wirkung von "Auge" (Kopf) und "Herz" (Brust)
import { state, poolCap } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { inSmoke, smokeBetween } from './routing.js';
import { spawnFct, sfx } from '../ui/hud.js';

const THREE = window.THREE;
const RANGED = { fluid: true, ghost: true };
const isDummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const around = (from, r) => state.enemies.filter(en => dist(en, from) < r + (en.r || 0));

const elem = () => state.currentEval?.t1.elem;
export const eye = () => (state.player.ink?.head === 'auge' ? elem() : null);
export const heart = () => (state.player.ink?.chest === 'herz' ? elem() : null);

const fresh = () => ({ marks: [], cells: [], calm: 0, still: 0, zapCd: 0, slow: 0, decoy: null, breathArea: null });
let s = fresh();
export const sensesState = () => s;

export function resetSenses() {
  s.marks.forEach(m => dynamicGroup.remove(m));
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
  const ready = s.calm >= 6;
  s.calm = 0;
  if (heart() !== 'metal' || !ready) return false;
  const p = state.player;
  spawnFct('PLATTE HÄLT!', p.x, 2.9, p.z, '#cbd5e1', 16); ring(p.x, p.z, 1.6, 0xcbd5e1); sfx.metal();
  return true;
}

export function afterHit(source, api) {
  const h = heart(), p = state.player, melee = source && source.ai && state.enemies.includes(source);
  if (h === 'fire' && melee) source.burnT = Math.max(source.burnT || 0, 3);
  if (h === 'frost' && melee) { api.stun(source, 1.2); spawnFct('EINGEFROREN!', source.x, 3, source.z, '#cffafe', 13); }
  if (h === 'crystal') {
    ring(p.x, p.z, 3, 0x7dd3fc); api.burst(p.x, 1.2, p.z, 0x7dd3fc, 14, 7, 0.3, 1);
    around(p, 3).forEach(en => api.damage(en, 10, 'normal', 0, 0, true, 'SPLITTER!'));
  }
}

export function afterBlock() {
  if (heart() !== 'water') return;
  const p = state.player;
  ring(p.x, p.z, 3.5, 0x22d3ee);
  around(p, 3.5).filter(en => !isDummy(en)).forEach(en => { const d = dist(en, p) || 1; en.kx = (en.x - p.x) / d * 18; en.kz = (en.z - p.z) / d * 18; });
}

// Zweiter Atem: einmal je Gebiet
export function surviveDeath() {
  if (heart() !== 'bio') return false;
  const area = state.story ? state.story.area : state.wave, p = state.player;
  if (s.breathArea === area) return false;
  s.breathArea = area; p.hp = Math.round(p.maxHp * 0.3);
  spawnFct('ZWEITER ATEM!', p.x, 3.2, p.z, '#34d399', 19); ring(p.x, p.z, 2.4, 0x34d399, 0.6);
  return true;
}

export function onParried(api) {
  const e = eye(), p = state.player;
  if (e === 'frost') { s.slow = 1.6; spawnFct('KÜHLER KOPF', p.x, 3.4, p.z, '#cffafe', 14); }
  if (e === 'crystal') {
    state.projectiles.forEach(q => {
      if (!q.fromPlayer && dist(q, p) < 6) { q.fromPlayer = true; q.vx *= -1.4; q.vz *= -1.4; q.dmg *= 2; q.life = 1.2; q.kind = 'normal'; }
    });
    ring(p.x, p.z, 6, 0x7dd3fc);
  }
}

export function onDodged(source) {
  if (eye() !== 'smoke' || !source || s.decoy) return;
  const p = state.player;
  const mesh = new THREE.Group();
  [[0.45, 0.6], [0.4, 1.25], [0.28, 1.85]].forEach(([r, y]) => { const puff = new THREE.Mesh(ball(r), flat(0xcfc6d6, 0.6)); puff.position.y = y; mesh.add(puff); });
  mesh.position.set(p.x, p.h || 0, p.z); dynamicGroup.add(mesh);
  s.decoy = { x: p.x, z: p.z, t: 2.5, mesh };
  state.decoy = { x: p.x, z: p.z, h: p.h || 0, vx: 0, vz: 0, angle: p.angle, swingId: p.swingId, perch: null };
  spawnFct('TRUGBILD!', p.x, 3, p.z, '#e2e8f0', 14);
}

export function onHeavy() {
  if (heart() !== 'acoustic') return;
  const p = state.player, fx = Math.sin(p.angle), fz = Math.cos(p.angle);
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (!q.fromPlayer && dist(q, p) < 6 && (q.x - p.x) * fx + (q.z - p.z) * fz > 0) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
  }
  ring(p.x + fx * 2, p.z + fz * 2, 2.6, 0xc4b5fd);
}

export function onKill(en) {
  if (eye() !== 'bio' || Math.random() > 0.3) return;
  const mesh = new THREE.Mesh(ball(0.24), flat(0x34d399, 0.95));
  mesh.position.set(en.x, 0.45, en.z); dynamicGroup.add(mesh);
  s.cells.push({ x: en.x, z: en.z, t: 9, mesh });
}

// Wie schnell die Zeit für diesen Gegner läuft
export function enemyTime(en) {
  let k = s.slow > 0 ? 0.45 : 1;
  if (heart() === 'mind' && state.player.stage >= 3) {
    const p = state.player;
    const caught = state.constructs.some(c => {
      const dx = c.x - p.x, dz = c.z - p.z, len = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((en.x - p.x) * dx + (en.z - p.z) * dz) / len));
      return Math.hypot(en.x - p.x - dx * t, en.z - p.z - dz * t) < 1.1;
    });
    if (caught) k *= 0.5;
  }
  return k;
}

// ---------- Anzeigen, die jedes Bild neu gesetzt werden ----------
function clearMarks() { s.marks.forEach(m => dynamicGroup.remove(m)); s.marks = []; }
function mark(mesh, x, y, z) {
  mesh.position.set(x, y, z); mesh.renderOrder = 20;
  if (mesh.material) mesh.material.depthTest = false;
  dynamicGroup.add(mesh); s.marks.push(mesh);
}

const covered = (a, b) => state.covers.some(c => {
  if (!c.alive) return false;
  for (let i = 1; i < 10; i++) {
    if (Math.abs(a.x + (b.x - a.x) * i / 10 - c.x) < c.w / 2 && Math.abs(a.z + (b.z - a.z) * i / 10 - c.z) < c.d / 2) return true;
  }
  return false;
});

function show(e) {
  const p = state.player;
  if (e === 'fire') state.enemies.filter(en => inSmoke(en.x, en.z) || smokeBetween(p.x, p.z, en.x, en.z) || covered(p, en))
    .forEach(en => mark(new THREE.Mesh(ball(0.55), flat(0xff6a1a, 0.7)), en.x, 1.3 + (en.h || 0), en.z));
  if (e === 'electric') state.enemies.filter(en => en.ai === 'windup').forEach(en => {
    const len = RANGED[en.type] ? 13 : 4.2, m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, len), flat(0x38bdf8, 0.75));
    m.rotation.y = en.angle;
    mark(m, en.x + Math.sin(en.angle) * len / 2, 0.2 + (en.h || 0), en.z + Math.cos(en.angle) * len / 2);
  });
  if (e === 'acoustic') state.enemies.filter(en => !isDummy(en)).forEach(en => {
    const d = dist(en, p), front = ((en.x - p.x) * Math.sin(p.angle) + (en.z - p.z) * Math.cos(p.angle)) / (d || 1);
    if (front > 0 && d < 10) return;
    const a = Math.atan2(en.x - p.x, en.z - p.z), m = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 3), flat(0xc4b5fd, 0.9));
    m.rotation.set(Math.PI / 2, 0, -a);
    mark(m, p.x + Math.sin(a) * 2.3, 0.5 + (p.h || 0), p.z + Math.cos(a) * 2.3);
  });
  if (e === 'mind') {
    const next = state.enemies.filter(en => !isDummy(en) && en.ai !== 'stunned' && en.ai !== 'recover')
      .sort((a, b) => urge(a) - urge(b))[0];
    if (next) mark(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), flat(0xf0abfc, 0.95)), next.x, 3.6 + (next.h || 0), next.z);
  }
}
const urge = en => (en.ai === 'windup' ? 0 : en.ai === 'engage' ? 1 : 2 + Math.max(0, en.atkTimer || 0));

export function updateSenses(dt, api) {
  const p = state.player, e = eye(), h = heart();
  s.calm += dt;
  if (s.slow > 0) s.slow -= dt;
  if (s.zapCd > 0) s.zapCd -= dt;
  s.still = Math.hypot(p.vx || 0, p.vz || 0) < 0.6 ? s.still + dt : 0;
  clearMarks();
  if (e) show(e);

  if (e === 'water') state.motes.forEach(m => {
    if (!m.recall && m.t > 0.6 && Math.hypot(m.x - p.x, m.z - p.z) < 6.5) Object.assign(m, { recall: true, speed: 2, accel: 14, wait: 0 });
  });
  if (e === 'metal' && state.chargeStart) state.projectiles.forEach(q => {
    const front = (q.x - p.x) * Math.sin(p.angle) + (q.z - p.z) * Math.cos(p.angle) > 0;
    if (!q.fromPlayer && front && dist(q, p) < 2.6) { q.fromPlayer = true; q.vx *= -1.2; q.vz *= -1.2; q.life = 1; q.kind = 'normal'; sfx.ping(); }
  });

  if (h === 'electric' && p.pool < 6 && s.zapCd <= 0) {
    s.zapCd = 10; ring(p.x, p.z, 4.5, 0xfbbf24); sfx.electric();
    spawnFct('NOTENTLADUNG!', p.x, 3.2, p.z, '#fde047', 16);
    around(p, 4.5).forEach(en => { api.damage(en, 8, 'electric', 0, 0, true, 'BLITZ!'); api.stun(en, 1.4); });
  }
  if (h === 'smoke' && s.still > 1) state.enemies.forEach(en => { if (RANGED[en.type]) en.atkTimer = Math.max(en.atkTimer, 0.4); });

  if (s.decoy) {
    s.decoy.t -= dt;
    state.decoy.swingId = p.swingId;
    if (s.decoy.t <= 0) { dynamicGroup.remove(s.decoy.mesh); s.decoy = null; state.decoy = null; }
  }

  for (let i = s.cells.length - 1; i >= 0; i--) {
    const c = s.cells[i];
    c.t -= dt;
    const got = dist(c, p) < 1.3 && p.hp < p.maxHp;
    if (got) { p.hp = Math.min(p.maxHp, p.hp + 8); spawnFct('+8', p.x, 2.8, p.z, '#34d399', 15); sfx.pickup(); }
    if (got || c.t <= 0) { dynamicGroup.remove(c.mesh); s.cells.splice(i, 1); }
  }
}

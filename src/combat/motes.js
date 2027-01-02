// Verbrauchte Partikel fallen aufs Feld und bleiben dort, bis du sie einsammelst oder mit REC rufst
import { state, poolCap, boundParticles } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { groundY } from '../world/terrain.js';
import { clampInside } from '../world/bounds.js';
import { makeParticle } from '../world/particleForm.js';
import { sfx } from '../ui/audio.js';

const THREE = window.THREE;
const LIMIT = 48;

export const fieldParticles = () => state.motes.reduce((sum, m) => sum + m.amount, 0);
export const pickupRadius = ev => 1.35 + Math.min(0.9, (ev.regen || 10) / 25);

const blocked = (x, z) => state.covers.some(c => c.alive && Math.abs(x - c.x) < c.w / 2 + 0.35 && Math.abs(z - c.z) < c.d / 2 + 0.35);

// Liegeplatz neben dem Trefferpunkt; aus Containern wird Richtung Spieler herausgeschoben
function restSpot(x, z) {
  const p = state.player, spot = { x: x + (Math.random() - 0.5) * 2.2, z: z + (Math.random() - 0.5) * 2.2 };
  clampInside(spot, 0.9);
  let tx = spot.x, tz = spot.z;
  for (let i = 0; i < 12 && blocked(tx, tz); i++) { tx += (p.x - tx) * 0.2; tz += (p.z - tz) * 0.2; }
  return [tx, tz];
}

function drop(total, x, z) {
  const p = state.player, n = Math.max(1, Math.min(4, Math.round(total / 5)));
  for (let k = 0; k < n; k++) {
    const amount = total / n, [tx, tz] = restSpot(x, z);
    // Kleinstmengen und volles Feld: auf einen vorhandenen Haufen legen, statt neue zu zeigen
    const loose = state.motes.filter(m => !m.recall && !m.held);
    const near = loose.find(m => Math.hypot(m.tx - tx, m.tz - tz) < 0.6)
      || ((amount < 2 || state.motes.length >= LIMIT) && loose.length
        ? loose.reduce((a, b) => (Math.hypot(a.tx - tx, a.tz - tz) < Math.hypot(b.tx - tx, b.tz - tz) ? a : b)) : null);
    if (near) { near.amount += amount; continue; }
    // Nach der Fusion fallen sie dort herab, wo sie endet, statt noch einmal von dir loszufliegen
    const sx = p.dropHere ? x + (tx - x) * 0.3 : p.x + Math.sin(p.angle) * 0.8, sz = p.dropHere ? z + (tz - z) * 0.3 : p.z + Math.cos(p.angle) * 0.8;
    spawnMote(amount, sx, sz, tx, tz, 0.3 + Math.random() * 0.2, p.dropHere ? 0.3 : 0.7);
  }
}

// Angriffspartikel fliegen mit dem Schlag mit: jedes zu seinem Endpunkt im Trefferbereich
export function flingMotes(total, targets, { dur = 0.24, lift = 0.15 } = {}) {
  const p = state.player;
  if (!(total > 0) || !targets.length) return;
  const n = Math.max(1, Math.min(targets.length, Math.round(total / 2)));
  const sx = p.x + Math.sin(p.angle) * 0.8, sz = p.z + Math.cos(p.angle) * 0.8;
  for (let k = 0; k < n; k++) {
    const amount = total / n, spot = { x: targets[k][0] + (Math.random() - 0.5) * 0.3, z: targets[k][1] + (Math.random() - 0.5) * 0.3 };
    clampInside(spot, 0.9);
    let { x: tx, z: tz } = spot;
    for (let i = 0; i < 16 && blocked(tx, tz); i++) { tx += (p.x - tx) * 0.12; tz += (p.z - tz) * 0.12; }
    const loose = state.motes.filter(m => !m.recall && !m.held);
    if (state.motes.length >= LIMIT && loose.length) {
      loose.reduce((a, b) => (Math.hypot(a.tx - tx, a.tz - tz) < Math.hypot(b.tx - tx, b.tz - tz) ? a : b)).amount += amount;
      continue;
    }
    spawnMote(amount, sx, sz, tx, tz, dur * (0.9 + Math.random() * 0.2), lift);
  }
}

function spawnMote(amount, sx, sz, tx, tz, dur, lift) {
  const mesh = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const bit = makeParticle(state.currentEval, i, 0.8);
    bit.position.set((i - 1) * 0.16, i === 1 ? 0.1 : 0, (i % 2) * 0.14);
    mesh.add(bit);
  }
  mesh.position.set(sx, 1.4 + (state.player.h || 0), sz); dynamicGroup.add(mesh);
  state.motes.push({ mesh, amount, x: sx, z: sz, tx, tz, sx, sz, sy: mesh.position.y, t: 0, dur, lift, recall: false });
}

// Ruft alles Lose zurück, auch Reste, die noch nicht auf dem Boden angekommen sind
export function recallMotes() {
  const p = state.player, missing = p.maxPool - boundParticles() - p.pool - fieldParticles();
  if (missing > 0.001) drop(missing, p.useX ?? p.x, p.useZ ?? p.z);
  // Nacheinander abheben und langsam anziehen, damit man den Rückstrom sieht
  state.motes.forEach((m, i) => { if (!m.recall && !m.held) { m.recall = true; m.speed = 1.5; m.accel = 11; m.wait = i * 0.07 + Math.random() * 0.08; } });
  return state.motes.length;
}

export function updateMotes(dt) {
  const p = state.player, radius = pickupRadius(state.currentEval) * (p.stage === 4 ? 1.7 : 1);
  // Alles, was nicht im Körper, in Konstrukten oder auf dem Feld ist, fällt an den letzten Einsatzort
  const missing = p.maxPool - boundParticles() - p.pool - fieldParticles();
  if (missing >= 4 || (missing > 0.05 && p.poolDelay <= 0)) drop(missing, p.useX ?? p.x, p.useZ ?? p.z);
  else if (missing < -0.001) {
    let extra = -missing;
    for (let i = state.motes.length - 1; i >= 0 && extra > 0; i--) {
      const m = state.motes[i], cut = Math.min(extra, m.amount);
      if (m.held) continue;
      m.amount -= cut; extra -= cut;
      if (m.amount <= 0.5 && state.motes.length) { p.pool = Math.min(poolCap(), p.pool + Math.max(0, m.amount)); dynamicGroup.remove(m.mesh); state.motes.splice(i, 1); }
    }
  }

  for (let i = state.motes.length - 1; i >= 0; i--) {
    const m = state.motes[i];
    m.t += dt;
    // Gestohlen: kreist um den, der sie hält
    if (m.held) {
      const a = m.t * 2.2 + i;
      m.x = m.held.x + Math.sin(a) * 1.7; m.z = m.held.z + Math.cos(a) * 1.7;
      m.mesh.position.set(m.x, 1.5 + Math.sin(a * 2) * 0.2, m.z);
      continue;
    }
    const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
    if (!m.recall && m.t > m.dur + 0.35 && d < radius) { m.recall = true; m.speed = 3; m.accel = 18; m.wait = 0; }
    if (m.recall) {
      if (m.wait > 0) {
        // Kurz vom Boden lösen, bevor es losgeht
        m.wait -= dt; m.mesh.position.y += dt * 2.2; m.mesh.rotation.y += dt * 8;
        continue;
      }
      m.speed = Math.min(16, m.speed + m.accel * dt);
      const step = Math.min(d, m.speed * dt);
      if (d > 0.001) { m.x += dx / d * step; m.z += dz / d * step; }
      m.mesh.position.set(m.x, m.mesh.position.y + ((p.h || 0) + 1.1 - m.mesh.position.y) * Math.min(1, dt * 8), m.z);
      if (d < 0.6) {
        p.pool = Math.min(poolCap(), p.pool + m.amount);
        sfx.pickup();
        dynamicGroup.remove(m.mesh); state.motes.splice(i, 1);
      }
      continue;
    }
    const k = Math.min(1, m.t / m.dur);
    m.x = m.sx + (m.tx - m.sx) * k; m.z = m.sz + (m.tz - m.sz) * k;
    const floor = groundY(m.tx, m.tz) + 0.16;
    m.mesh.position.set(m.x, m.sy + (floor - m.sy) * k + Math.sin(Math.PI * k) * m.lift + (k === 1 ? Math.sin(m.t * 3 + i) * 0.04 : 0), m.z);
    m.mesh.rotation.y += dt * (k < 1 ? 9 : 0.8);
  }
}

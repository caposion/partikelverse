// Verteidigung aus Partikeln: Schild beim Blocken, Konter-Ladung am Arm, Bindung nach einer Parade
import { state } from '../state.js';
import { playerGroup, dynamicGroup } from '../world/arena3d.js';
import { makeParticle, formOf } from '../world/particleForm.js';
import { groundY } from '../world/terrain.js';
import { addEffect } from './effects.js';
import { spawnFct } from '../ui/hud.js';

const THREE = window.THREE;
export const PERFECT = 0.25, BLADE = 0.18; // Zeitfenster: perfekter Block, Klingenparade
const BONUS = [0, 0.4, 0.5, 0.6], HOLD = 5; // Konter je Ladung, Haltbarkeit in Sekunden
const SPAM = 0.45; // so lange zählt ein neu gedrückter Block nicht als perfekt

<<<<<<< HEAD
// Je nach Partikelform kleiner, damit man den Gegner durch den Schild sieht
const FINE = { metall: 0.7, wasser: 0.78, rauch: 0.6, akustik: 0.9, signal: 0.85 };

// Plätze im Schild: vier versetzte Reihen als Bogen vor dem Körper
const SLOTS = [];
[0.55, 0.95, 1.35, 1.75].forEach((y, row) => {
  const n = row === 3 ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const a = ((i + (row % 2 ? 0.5 : 0)) / (n - 0.5) - 0.5) * 1.75, r = 0.95 - Math.abs(y - 1.1) * 0.16;
=======
// Plätze im Schild: vier versetzte Reihen als Bogen vor dem Körper
const SLOTS = [];
[0.45, 0.95, 1.45, 1.95].forEach((y, row) => {
  const n = row === 3 ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const a = ((i + (row % 2 ? 0.5 : 0)) / (n - 0.5) - 0.5) * 1.9, r = 1.15 - Math.abs(y - 1.1) * 0.16;
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
    SLOTS.push([Math.sin(a) * r, y, Math.cos(a) * r]);
  }
});

<<<<<<< HEAD
const fresh = () => ({ form: 0, dent: 0, charge: 0, left: 0, spam: 0, touched: false, time: 0, away: 0, ghost: 0 });
=======
const fresh = () => ({ form: 0, dent: 0, charge: 0, left: 0, spam: 0, touched: false, time: 0, away: 0 });
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
let s = fresh(), rig = null, hints = 0;
export const guardState = () => s;

function build(ev) {
  if (rig) playerGroup.remove(rig.group);
  const group = new THREE.Group();
  const make = (i, size) => {
    const m = makeParticle(ev, i, size);
    m.userData.hex = i % 3 === 2 ? ev.accentHex : ev.colorHex;
    m.userData.size = [m.scale.x, m.scale.y, m.scale.z];
    m.visible = false; group.add(m);
    return m;
  };
<<<<<<< HEAD
  rig = { ev, group, shield: SLOTS.map((_, i) => make(i, 0.9 * (FINE[(i % 3 === 2 ? ev.t2 : ev.t1).id] || 1) * (ev.tier === 'high' ? 0.8 : 1))), orbit: Array.from({ length: 9 }, (_, i) => make(i, 0.95)) };
=======
  rig = { ev, group, shield: SLOTS.map((_, i) => make(i, 1.15)), orbit: Array.from({ length: 9 }, (_, i) => make(i, 0.95)) };
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
  playerGroup.add(group);
}

const sized = (m, k) => { const b = m.userData.size; m.scale.set(b[0] * k, b[1] * k, b[2] * k); };

export function resetGuard() {
  s = fresh();
  if (rig) { playerGroup.remove(rig.group); rig = null; }
}

// ---------- Regeln ----------
export const perfectOpen = () => state.player.blockAge < PERFECT * state.player.mods.blockMult;

export function raiseGuard() {
  // Wildes Tippen soll keine Paraden schenken
  state.player.blockAge = s.spam > 0 ? 1 : 0;
  s.touched = false;
}
export function lowerGuard() { s.spam = s.touched ? 0 : SPAM; }

function load(n) {
  s.charge = Math.min(3, Math.max(s.charge, 0) + n); s.left = HOLD; s.touched = true;
  const p = state.player;
  if (hints < 2) { hints++; spawnFct('Konter geladen: jetzt zuschlagen', p.x, 2.9, p.z, '#fde68a', 13); }
}
export function onBlocked() { s.dent = 1; load(1); }
export const counterBonus = () => BONUS[s.charge];

// Die Ladung springt vom Arm in den Gegner
export function spendCounter(en) {
  const n = s.charge * 4, p = state.player;
  s.charge = 0; s.left = 0;
  const x = p.x + Math.cos(p.angle) * -0.5, z = p.z + Math.sin(p.angle) * 0.5, y = groundY(p.x, p.z) + 1.3;
  for (let i = 0; i < n; i++) {
    const m = makeParticle(state.currentEval, i, 1.1), a = i / n * Math.PI * 2, b = [m.scale.x, m.scale.y, m.scale.z];
    m.position.set(x, y, z);
    addEffect(m, 0.42, k => {
      const fly = Math.min(1, k / 0.3), out = Math.max(0, k - 0.3) * 3.2, size = 1 - Math.max(0, k - 0.3) / 0.7;
      m.position.set(x + (en.x - x) * fly + Math.cos(a) * out, y + Math.sin(a * 2) * out * 0.5, z + (en.z - z) * fly + Math.sin(a) * out);
      m.scale.set(b[0] * size, b[1] * size, b[2] * size);
    }, false);
  }
}

// ---------- Bilder ----------
// Partikel fliegen zum Angreifer und kreisen um ihn, solange er betäubt ist
function bind(en, count, time) {
  const p = state.player, life = time + 0.15;
  for (let i = 0; i < count; i++) {
    const m = makeParticle(state.currentEval, i, 1.05), b = [m.scale.x, m.scale.y, m.scale.z];
    const side = (i / (count - 1 || 1) - 0.5) * 1.8, sx = p.x + Math.sin(p.angle + side) * 1.1, sz = p.z + Math.cos(p.angle + side) * 1.1;
    const sy = groundY(p.x, p.z) + 0.6 + (i % 4) * 0.4, a0 = i / count * Math.PI * 2, r = (en.r || 0.7) + 0.55;
    m.position.set(sx, sy, sz);
    addEffect(m, life, k => {
      const t = k * life, fly = Math.min(1, t / 0.2), a = a0 + t * 5 * (i % 2 ? 1 : -1), end = Math.max(0, Math.min(1, (life - t) / 0.25));
      const gone = !state.enemies.includes(en) ? 0.01 : 1;
      const tx = en.x + Math.cos(a) * r, tz = en.z + Math.sin(a) * r, ty = (en.h || 0) + 0.8 + (i % 3) * 0.5;
      m.position.set(sx + (tx - sx) * fly, sy + (ty - sy) * fly, sz + (tz - sz) * fly);
      m.scale.set(b[0] * end * gone, b[1] * end * gone, b[2] * end * gone);
    }, false);
  }
}

// Bogen aus Partikeln, der nach vorn wegspringt
function crescent(count, reach, time, spread) {
  const p = state.player, y = groundY(p.x, p.z) + 1.25, ax = p.x, az = p.z, angle = p.angle;
  for (let i = 0; i < count; i++) {
    const m = makeParticle(state.currentEval, i, 1.2), b = [m.scale.x, m.scale.y, m.scale.z], off = (i / (count - 1) - 0.5) * spread;
    m.material.color.setHex(0xffffff);
    addEffect(m, time, k => {
      const r = 1 + reach * k, size = 1.25 * (1 - k * k);
      m.position.set(ax + Math.sin(angle + off) * r, y + off * 0.7, az + Math.cos(angle + off) * r);
      m.scale.set(b[0] * size, b[1] * size, b[2] * size);
    }, false);
  }
}

// Perfekter Block: der ganze Schild springt auf den Angreifer über
export function showParry(source, time) {
  s.form = 0; s.away = 0.55; load(3); // der Schild ist kurz beim Gegner
  crescent(13, 2.6, 0.3, 2);
  if (source && source.ai) bind(source, 14, time);
}

// Klingenparade: kurzer Funkenbogen, der Gegner taumelt nur
export function showBladeParry(source, time) {
  crescent(7, 1.1, 0.2, 1.1);
  if (source && source.ai) bind(source, 4, time);
}

<<<<<<< HEAD
// Ausgewichen: ein Nachbild aus Partikeln bleibt stehen und verweht
const BODY = [[0, 1.95], [-0.14, 1.75], [0.14, 1.75], [-0.38, 1.45], [0, 1.45], [0.38, 1.45], [-0.48, 1.1], [0, 1.1], [0.48, 1.1], [-0.16, 0.75], [0.16, 0.75], [-0.2, 0.4], [0.2, 0.4], [-0.24, 0.12], [0.24, 0.12]];
export function showDodge() {
  if (s.ghost > 0) return;
  s.ghost = 0.3;
  const p = state.player, c = Math.cos(p.angle), d = Math.sin(p.angle), x = p.x, z = p.z, y = groundY(x, z) + (p.h || 0);
  BODY.forEach(([side, up], i) => {
    const m = makeParticle(state.currentEval, i, 1), b = [m.scale.x, m.scale.y, m.scale.z], a = m.userData.alpha, out = Math.random() * 6.3;
    addEffect(m, 0.5, k => {
      const gone = Math.max(0, k - 0.35) / 0.65, size = 1 - gone * 0.7;
      m.position.set(x + side * c + Math.cos(out) * gone * 0.8, y + up + gone * 0.5, z - side * d + Math.sin(out) * gone * 0.8);
      m.scale.set(b[0] * size, b[1] * size, b[2] * size); m.material.opacity = a * (1 - gone);
    }, false);
  });
}

// Deckung gebrochen: der Schild zerfällt und rieselt zu Boden
export function showBreak() {
  const p = state.player, y0 = groundY(p.x, p.z);
  s.form = 0; s.charge = 0;
  SLOTS.forEach(([lx, ly, lz], i) => {
    if (i % 2) return;
    const form = formOf(state.currentEval, i), m = makeParticle(state.currentEval, i), c = Math.cos(p.angle), d = Math.sin(p.angle);
=======
// Deckung gebrochen: der Schild zerfällt und rieselt zu Boden
export function showBreak() {
  const p = state.player, form = formOf(state.currentEval), y0 = groundY(p.x, p.z);
  s.form = 0; s.charge = 0;
  SLOTS.forEach(([lx, ly, lz], i) => {
    if (i % 2) return;
    const m = makeParticle(state.currentEval, i), c = Math.cos(p.angle), d = Math.sin(p.angle);
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
    m.position.set(p.x + lx * c + lz * d, y0 + ly, p.z - lx * d + lz * c); dynamicGroup.add(m);
    state.particles.push({ mesh: m, vx: (Math.random() - 0.5) * 2, vy: 1, vz: (Math.random() - 0.5) * 2, life: 0.7, maxLife: 0.7, grav: 11, grow: form.grow, spin: form.spin, alpha: m.userData.alpha });
  });
}

export function updateGuard(dt) {
  const p = state.player, ev = state.currentEval;
  if (!ev) return;
  if (!rig || rig.ev !== ev || rig.group.parent !== playerGroup) build(ev);
  s.time += dt;
  if (s.spam > 0) s.spam -= dt;
  if (s.left > 0 && (s.left -= dt) <= 0) s.charge = 0;
  s.dent = Math.max(0, s.dent - dt * 5);
  if (s.away > 0) s.away -= dt;
<<<<<<< HEAD
  if (s.ghost > 0) s.ghost -= dt;
=======
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
  s.form = Math.max(0, Math.min(1, s.form + dt * (p.blocking && s.away <= 0 ? 9 : -7)));

  // Hell und dicht = jetzt wäre der Block perfekt. Danach nimmt der Schild die Elementfarbe an
  const ease = 1 - (1 - s.form) ** 2, flash = p.blocking && perfectOpen();
  rig.shield.forEach((m, i) => {
    m.visible = s.form > 0.02;
    if (!m.visible) return;
    const [x, y, z] = SLOTS[i], push = s.dent * 0.45 * Math.max(0, 1 - Math.hypot(x, y - 1.2) / 1.1);
    const sway = Math.sin(s.time * 4 + i * 1.7) * 0.035;
    m.position.set(x * ease, 1.1 + (y - 1.1) * ease + sway, z * ease - push);
    m.material.color.setHex(flash || s.dent > 0.6 ? 0xffffff : m.userData.hex);
<<<<<<< HEAD
    sized(m, ease * (flash ? 1.2 : 1 + s.dent * 0.3));
=======
    sized(m, ease * (flash ? 1.25 : 1.1 + s.dent * 0.3));
>>>>>>> 6869e270502eaa2e3d4f84a59c8092c6f29feffb
  });

  // Gespeicherter Konter kreist um den Schlagarm und flackert, bevor er verfällt
  const fading = s.left < 1.2 && Math.sin(s.time * 26) < 0;
  rig.orbit.forEach((m, i) => {
    m.visible = i < s.charge * 3 && !fading;
    if (!m.visible) return;
    const a = s.time * (5 + s.charge * 1.5) + i / (s.charge * 3) * Math.PI * 2;
    m.position.set(-0.55 + Math.cos(a) * 0.42, 1.2 + Math.sin(a * 2 + i) * 0.16, 0.35 + Math.sin(a) * 0.42);
    m.material.color.setHex(s.charge === 3 ? 0xffffff : m.userData.hex);
    sized(m, 1);
  });
}

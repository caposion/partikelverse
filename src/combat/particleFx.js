// Bausteine für Arm-, Bein- und Brust-Fähigkeiten: alles besteht aus den Partikeln des Charakters.
// Dünne Linien und zarte Flächen zeigen nur noch, wie weit etwas reicht
import { state } from '../state.js';
import { quality } from '../quality.js';
import { flat } from '../world/comicStyle.js';
import { makeParticle, formOf } from '../world/particleForm.js';
import { addEffect } from './effects.js';

const THREE = window.THREE;
const TAU = Math.PI * 2;

// Helle Töne stehen für die Zweitfarbe, alles andere ist deine Hauptfarbe
const LIGHT = new Set([0xffffff, 0xf1f5f9, 0xe9d5ff, 0xe0f2fe, 0x93c5fd]);
export const ownTint = tint => { const ev = state.currentEval; return LIGHT.has(tint) ? ev.accentHex : ev.colorHex; };

// Ist viel los, kommen weniger Partikel dazu; Linien und Flächen bleiben immer sichtbar
function amount(n) {
  const live = state.effects.reduce((sum, e) => sum + (Number(e.mesh.userData?.bits) || 0), 0);
  const room = live > 520 ? 0 : live > 300 ? 0.35 : live > 160 ? 0.65 : 1;
  return Math.round(n * room * quality.bits);
}

// Ein Partikel mit festem Platz; die Drehung hängt am Index, damit jedes Bild neu gezogene Linien nicht flimmern
function bit(g, i, size, x, y, z) {
  const m = makeParticle(state.currentEval, i, size);
  if (!formOf(state.currentEval, i).upright) m.rotation.set(i * 1.3, i * 2.1, i * 0.7);
  m.position.set(x, y, z);
  m.userData.base = [m.scale.x, m.scale.y, m.scale.z];
  g.add(m); g.userData.list.push(m);
  return m;
}
function group(x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); g.userData = { list: [], bits: 0 }; return g; }
const sized = (m, k) => { const b = m.userData.base; m.scale.set(b[0] * k, b[1] * k, b[2] * k); };
const faded = (m, k) => { m.material.opacity = m.userData.alpha * Math.max(0, k); };
function run(g, life, step, lift = true) { g.userData.bits = g.userData.list.length; addEffect(g, life, step, lift); return g; }

// Welle am Boden: wächst nach außen (oder zieht sich zusammen)
export function pfRing(x, z, r, tint, time = 0.3, inward = false, y = 0.2) {
  const g = group(x, y, z), color = ownTint(tint), n = amount(Math.min(38, 9 + r * 5.5));
  const edge = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 40), flat(color, 0.55));
  edge.rotation.x = -Math.PI / 2; g.add(edge);
  for (let i = 0; i < n; i++) bit(g, i, 1.35 + Math.min(0.5, r * 0.08), 0, 0, 0);
  return run(g, time, f => {
    const s = r * (inward ? 1 - f * 0.85 : 0.35 + 0.65 * Math.min(1, f * 1.3));
    edge.scale.set(s, s, 1); edge.material.opacity = 0.55 * (1 - f);
    g.userData.list.forEach((m, i) => {
      const a = i / n * TAU + (inward ? f * 1.5 : 0);
      m.position.set(Math.cos(a) * s, 0.1 + Math.sin(f * Math.PI) * (i % 2 ? 0.45 : 0.15), Math.sin(a) * s);
      sized(m, 1 - f * 0.45); faded(m, 1 - f * f);
    });
  });
}

// Strang von A nach B. Breite Stränge bekommen eine zarte Fläche, damit man die Bahn erkennt
export function pfLine(x1, z1, x2, z2, width, tint, life, y = 0.12, lift = true) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.max(0.05, Math.hypot(dx, dz)), g = group((x1 + x2) / 2, y, (z1 + z2) / 2), color = ownTint(tint);
  g.rotation.y = Math.atan2(dx, dz);
  const core = new THREE.Mesh(new THREE.BoxGeometry(width >= 0.4 ? width : Math.max(0.03, width * 0.4), 0.03, len), flat(color, width >= 0.4 ? 0.28 : 0.7)), shown = core.material.opacity;
  g.add(core);
  const n = Math.max(0, Math.min(18, amount(2 + len * 1.7)));
  for (let i = 0; i < n; i++) {
    const side = ((i * 0.618) % 1 - 0.5) * Math.max(0.14, width);
    bit(g, i, 0.7 + Math.min(0.5, width), side, 0.06 + (i % 3) * 0.05, ((i + 0.5) / n - 0.5) * len);
  }
  return run(g, life, f => {
    const k = Math.min(1, (1 - f) * 3);
    core.material.opacity = shown * k;
    g.userData.list.forEach((m, i) => { faded(m, k); sized(m, Math.min(1, 0.4 + f * life * 12) * (0.6 + 0.4 * k)); m.position.y = 0.06 + (i % 3) * 0.05 + Math.sin(f * life * 7 + i) * 0.05; });
  }, lift);
}

// Fläche am Boden, die liegen bleibt
export function pfDisc(x, z, r, tint, life, opacity = 0.55, sides = 18) {
  const g = group(x, 0.1, z), sheet = new THREE.Mesh(new THREE.CircleGeometry(r, sides), flat(ownTint(tint), Math.min(0.9, opacity * 0.45)));
  sheet.rotation.x = -Math.PI / 2; g.add(sheet);
  const veil = opacity * (life < 0.6 ? 0.2 : 0.45); // kurze Flächen liegen oft übereinander
  const n = Math.min(20, amount(2 + r * r * 2.2));
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = r * 0.92 * Math.sqrt((i + 0.5) / n); bit(g, i, 0.95, Math.cos(a) * d, 0.1, Math.sin(a) * d); }
  return run(g, life, f => {
    const k = Math.min(1, (1 - f) * 2.5), grow = Math.min(1, 0.3 + f * life * 8);
    sheet.material.opacity = veil * k;
    g.userData.list.forEach((m, i) => { faded(m, k); sized(m, grow); m.position.y = 0.12 + Math.abs(Math.sin(f * life * 2.5 + i * 1.7)) * 0.16; });
  });
}

// Kleiner Schub Partikel an einem Punkt; große werden zu einer Wolke
export function pfPuff(x, y, z, r, life, opacity = 0.55) {
  const g = group(x, y, z), n = Math.max(r < 0.3 ? 1 : 0, amount(r < 0.3 ? 1 : 2 + r * 4)), shift = Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = r < 0.3 ? 0 : r * (0.35 + (i % 3) * 0.25);
    bit(g, r < 0.3 ? shift : i, Math.max(0.75, Math.min(1.9, r < 0.3 ? r * 9 : r * 2.2)), Math.cos(a) * d, Math.sin(a * 1.7) * d * 0.7, Math.sin(a) * d);
  }
  return run(g, life, f => {
    g.userData.list.forEach(m => { sized(m, 0.8 + f * 0.5); faded(m, (1 - f) * Math.min(1, opacity + 0.35)); });
    if (r >= 0.3) g.scale.setScalar(0.8 + f * 0.5);
  });
}

// Brennende Stelle: Partikel steigen auf, solange sie lebt
export function pfFire(x, z, life, size = 0.65) {
  const g = group(x, 0.15, z), n = Math.max(1, amount(3)), at = Math.random();
  for (let i = 0; i < n; i++) bit(g, i, 1.1 + size * 1.3, Math.cos(i * 2.4) * size * 0.35, 0, Math.sin(i * 2.4) * size * 0.35);
  return run(g, life, f => {
    g.userData.list.forEach((m, i) => {
      const u = (at + f * life * 1.5 + i / n) % 1;
      m.position.y = u * (0.5 + size * 0.9); sized(m, Math.sin(Math.min(1, u * 1.2 + 0.15) * Math.PI) * (1 - f * 0.4)); faded(m, Math.min(1, (1 - f) * 4));
    });
  });
}

// Spitze aus dem Boden: ein großer Partikel, zwei kleine daneben
export function pfSpike(x, z, size, tint, life) {
  const g = group(x, 0, z), n = Math.max(1, amount(3));
  for (let i = 0; i < n; i++) {
    const big = i === 0, m = bit(g, big ? 0 : i, size * (big ? 2.7 : 1.5), big ? 0 : (i === 1 ? 0.24 : -0.22) * size, size * (big ? 0.42 : 0.2), big ? 0 : 0.1 * size);
    m.rotation.set(0, x * 3 + z, big ? 0 : i === 1 ? -0.45 : 0.45);
  }
  return run(g, life, f => g.scale.setScalar(Math.max(0.01, Math.min(1, f * 14) * (f > 0.85 ? (1 - f) / 0.15 : 1))));
}

// Abbild aus Partikeln in Körperform
const BODY = [[0, 1.9], [-0.15, 1.72], [0.15, 1.72], [-0.36, 1.4], [0, 1.42], [0.36, 1.4], [-0.46, 1.05], [0, 1.08], [0.46, 1.05], [-0.16, 0.74], [0.16, 0.74], [-0.2, 0.4], [0.2, 0.4], [-0.23, 0.12], [0.23, 0.12]];
export function pfGhost(x, z, life, step = null, lift = true) {
  const g = group(x, 0, z), a = state.player.angle, c = Math.cos(a), s = Math.sin(a);
  BODY.forEach(([side, up], i) => bit(g, i, 1.05, side * c, up, -side * s));
  return run(g, life, f => {
    g.userData.list.forEach((m, i) => { faded(m, 0.75 * Math.min(1, (1 - f) * 3)); m.position.y = BODY[i][1] + Math.sin(f * life * 5 + i) * 0.04; });
    step?.(f, g);
  }, lift);
}

// Schutzwand: dichte Reihen wie beim Schild, unten eine Linie
export function pfWall(x, z, dx, dz, width, life, tint, y = 0) {
  const g = group(x, y, z), cols = Math.max(4, Math.round(width / 0.52)), home = [], keep = quality.bits < 0.75 ? 2 : 1;
  g.rotation.y = Math.atan2(dx, dz);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, 1.9), flat(ownTint(tint), 0.14)); sheet.position.y = 0.98;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, 0.1), flat(ownTint(tint), 0.7)); foot.position.y = 0.06;
  g.add(sheet, foot);
  for (let row = 0; row < 4; row++) for (let i = 0; i < cols; i++) {
    if ((row + i) % keep) continue;
    const px = (i + (row % 2 ? 0.75 : 0.25)) / cols * width - width / 2, py = 0.3 + row * 0.46;
    bit(g, home.length, 1.15, px, py, 0); home.push([px, py]);
  }
  return run(g, life, f => {
    const t = f * life, up = Math.min(1, t * 6), end = f > 0.9 ? (1 - f) * 10 : 1;
    sheet.material.opacity = 0.14 * end; foot.material.opacity = 0.7 * end;
    g.userData.list.forEach((m, i) => {
      m.position.set(home[i][0], home[i][1] * up + Math.sin(t * 3 + i) * 0.03 - (1 - end) * 0.3, Math.sin(t * 2.2 + i * 1.3) * 0.04);
      sized(m, up); faded(m, end);
    });
  });
}

// Sichtwand: die Ballen müssen dicht bleiben, weil sie den Blick versperren. Farbe und Partikel sind deine
export function pfSmoke(x, z, r, life, ball) {
  const g = group(x, 0, z), tint = new THREE.Color(0xcfc6d6).lerp(new THREE.Color(state.currentEval.colorHex), 0.35), puffs = [];
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(ball(r * (0.35 + Math.random() * 0.2)), flat(0xcfc6d6, 0.4));
    puff.material.color.copy(tint);
    puff.position.set((Math.random() - 0.5) * r, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * r);
    g.add(puff); puffs.push(puff);
  }
  const n = amount(4 + r * 3);
  for (let i = 0; i < n; i++) bit(g, i, 1.1, 0, 0, 0);
  return run(g, life, f => {
    const t = f * life, end = Math.min(1, (1 - f) * 5);
    puffs.forEach(p => { p.scale.setScalar(0.7 + Math.min(1, f * 5) * 0.3); p.material.opacity = 0.4 * end; });
    g.userData.list.forEach((m, i) => { const a = i * 2.4 + t * (i % 2 ? 0.7 : -0.6), d = r * (0.55 + (i % 3) * 0.2); m.position.set(Math.cos(a) * d, 0.5 + (i % 4) * 0.5 + Math.sin(t * 2 + i) * 0.15, Math.sin(a) * d); faded(m, end); });
  });
}

// Strudel aus drei Armen
export function pfWhirl(x, y, z, r, life) {
  const g = group(x, y, z), n = Math.max(6, amount(30)); g.userData.keep = true;
  for (let i = 0; i < n; i++) bit(g, i, 1, 0, 0, 0);
  return run(g, life, f => g.userData.list.forEach((m, i) => {
    const u = ((i / n) + f * 0.5) % 1, a = (i % 3) * TAU / 3 + u * 4 - f * 9, d = r * (1 - u);
    m.position.set(Math.cos(a) * d, 0.2 + u * 1.1, Math.sin(a) * d); faded(m, Math.min(1, (1 - f) * 3)); sized(m, 0.6 + u * 0.6);
  }), false);
}

// Fester Körper aus Partikeln zum Selbstbewegen: Wurfring, Trugbild oder Säule
export function pfSolid(kind) {
  const g = group(0, 0, 0), ev = state.currentEval;
  if (kind === 'ring') {
    const core = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 24), flat(ev.colorHex, 0.9)); g.add(core);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; bit(g, i, 1.05, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); }
  } else if (kind === 'body') BODY.forEach(([side, up], i) => bit(g, i, 1.3, side, up, 0));
  else {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 1.7, 6), flat(ev.colorHex, 0.35)); g.add(core);
    for (let i = 0; i < 22; i++) { const u = i / 21, a = i * 2.1, d = 0.62 - u * 0.4; bit(g, i, 1.35, Math.cos(a) * d, u * 1.9 - 0.85, Math.sin(a) * d); }
  }
  return g;
}

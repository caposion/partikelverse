// Sichtbare Kampfeffekte: Klingenschweif, Element-Angriffe, Auflösung besiegter Gegner
import { wanted } from '../quality.js';
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat, shard, lathe, ball } from '../world/comicStyle.js';
import { makeParticle } from '../world/particleForm.js';
import { sfx } from '../ui/hud.js';

import { groundY } from '../world/terrain.js';

const THREE = window.THREE;

// Ein Effekt lebt `life` Sekunden; step(k) bekommt den Fortschritt 0..1
export function addEffect(mesh, life, step, lift = true) {
  if (lift) mesh.position.y += groundY(mesh.position.x, mesh.position.z);
  dynamicGroup.add(mesh);
  state.effects.push({ mesh, life, max: life, step });
}

export function updateEffects(dt) {
  for (let i = state.effects.length - 1; i >= 0; i--) {
    const e = state.effects[i];
    e.life -= dt;
    if (e.life <= 0) { dynamicGroup.remove(e.mesh); state.effects.splice(i, 1); continue; }
    if (e.step) e.step(1 - e.life / e.max, dt);
  }
}

// Ein Partikel des Charakters. Andere Schlagfarbe (Kern, Mantel) färbt ihn um; viel los = weniger Partikel
const LIMIT = 150;
function bit(i, color, size, x, y, z, life, step) {
  const ev = state.currentEval;
  if (!ev || state.effects.length > LIMIT || !wanted()) return;
  const m = makeParticle(ev, i, size), alpha = m.userData.alpha, b = [m.scale.x, m.scale.y, m.scale.z];
  if (color !== ev.colorHex && i % 3 !== 2) m.material.color.setHex(color);
  m.position.set(x, y, z);
  addEffect(m, life, (k, dt) => {
    const s = (step && step(m, k, dt)) || 1;
    m.scale.set(b[0] * s, b[1] * s, b[2] * s);
    m.material.opacity = alpha * (1 - k * k);
  });
}
// Partikel auf einem Bogen vor der Figur, die in Schwungrichtung nachziehen
function arcBits(x, z, angle, r, spread, color, count, life, turn = 0, size = 1) {
  for (let i = 0; i < count; i++) {
    const a = angle + (i / (count - 1) - 0.5) * spread;
    bit(i, color, size, x + Math.sin(a) * r, 1.2, z + Math.cos(a) * r, life, (m, k) => {
      const now = a + (k - 0.5) * turn, d = r + k * 0.35;
      m.position.x = x + Math.sin(now) * d; m.position.z = z + Math.cos(now) * d;
      return 1 - k * 0.5;
    });
  }
}

function sector(x, z, angle, inner, outer, spread, color, opacity) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32, 1, angle - Math.PI / 2 - spread / 2, spread), flat(color, opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 1.15, z);
  return m;
}

export function slashTrail(x, z, angle, range, color) {
  arcBits(x, z, angle, range * 0.88, 2.1, color, 11, 0.26, 0.9);
  [[range * 0.45, range * 0.95, color, 0.2], [range * 0.9, range * 0.93, 0xffffff, 0.6]].forEach(([a, b, c, o]) => {
    const m = sector(x, z, angle, a, b, 2.1, c, o);
    addEffect(m, 0.18, k => { m.rotation.z = (k - 0.5) * 0.9; m.material.opacity = o * (1 - k); });
  });
}

// Jedes Element schlägt mit seinen eigenen Partikeln zu, jedes bewegt sich anders
// out = Tempo nach vorn, up = Steigen, drop = Fallen, grow = Wachsen, far = Startabstand
const STRIKE = {
  fire:     { sound: 'fire', n: 9, size: 1.7, life: 0.4, far: 0.5, out: 1.2, up: 2.6, grow: 0.2 },
  water:    { sound: 'water', n: 10, size: 1.3, life: 0.45, far: 0.35, out: 4.5, up: 2.6, drop: 9 },
  frost:    { sound: 'ice', n: 7, size: 1.3, life: 0.5, far: 0.55, out: 1, up: 0.8, grow: 0.3 },
  electric: { sound: 'electric', n: 7, size: 1.3, life: 0.2, far: 0.5, out: 3, shake: 0.5 },
  metal:    { sound: 'metal', n: 7, size: 1.3, life: 0.28, far: 0.35, out: 9 },
  acoustic: { sound: 'acoustic', n: 7, size: 1.2, life: 0.34, far: 0.4, out: 4, grow: 1.8 },
  smoke:    { sound: 'smoke', n: 7, size: 1.2, life: 0.55, far: 0.5, out: 1.2, up: 0.6, grow: 1.4 },
  bio:      { sound: 'bio', n: 8, size: 1.4, life: 0.34, far: 0.35, out: 6, up: 0.8, spin: 9 },
  mind:     { sound: 'ping', n: 9, size: 1.5, life: 0.3, far: 0.35, out: 7 },
  crystal:  { sound: 'crystal', n: 8, size: 1.5, life: 0.3, far: 0.35, out: 7.5, spin: 6 }
};

export function elementAttack(elem, x, z, angle, range, color) {
  const at = (dist, off = 0) => [x + Math.sin(angle + off) * dist, z + Math.cos(angle + off) * dist];
  const S = STRIKE[elem] || STRIKE.crystal;
  sfx[S.sound]();
  for (let i = 0; i < S.n; i++) {
    const o = (i / (S.n - 1) - 0.5) * 1, a = angle + o, [px, pz] = at(range * (S.far + (i % 3) * 0.16), o);
    let vy = S.up || 0;
    bit(i, color, S.size, px, 0.9 + (i % 2) * 0.35, pz, S.life, (m, k, dt) => {
      const speed = S.out * (1 - k * 0.5) * dt;
      m.position.x += Math.sin(a) * speed + (S.shake ? (Math.random() - 0.5) * S.shake * 0.4 : 0);
      m.position.z += Math.cos(a) * speed + (S.shake ? (Math.random() - 0.5) * S.shake * 0.4 : 0);
      vy -= (S.drop || 0) * dt; m.position.y += vy * dt;
      if (S.spin) m.rotation.z += S.spin * dt;
      return 1 + (S.grow || 0) * k;
    });
  }
  if (elem === 'frost') {
    [0.45, 0.75, 1.0].forEach((d, i) => [-0.25, 0.25].forEach(o => {
      const spike = new THREE.Mesh(lathe([[0.17, 0], [0.1, 0.35], [0, 0.8 + i * 0.15]]), flat(color, 0.8)), [px, pz] = at(range * d, o * (0.5 + i * 0.2));
      spike.position.set(px, 0, pz);
      addEffect(spike, 0.5, k => spike.scale.set(1, Math.min(1, k * 6) * (1 - Math.max(0, k - 0.7) * 3), 1));
    }));
  } else if (elem === 'electric') {
    [-0.35, 0.35].forEach(o => {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const [px, pz] = at(range * i / 8, o * i / 8);
        pts.push(new THREE.Vector3(px + (Math.random() - 0.5) * 0.5, 1.2 + (Math.random() - 0.5) * 0.6, pz + (Math.random() - 0.5) * 0.5));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 24, 0.04, 5, false), flat(color, 0.95));
      tube.position.y = groundY(x, z);
      addEffect(tube, 0.16, null, false);
    });
  }
}

// Besiegter Gegner wirbelt nach oben und zerfällt in Partikel
export function dissolve(model, color) {
  const g = model.group, y = g.position.y, s = g.scale.x;
  addEffect(g, 0.55, (k, dt) => {
    g.position.y = y + k * 0.8;
    g.rotation.y += dt * 14 * k;
    g.scale.set(s * (1 - k * 0.8), s * (1 - k * k), s * (1 - k * 0.8));
  }, false);
  if (model.shatter) { model.shatter(addEffect); return; }
  for (let i = 0; i < 14; i++) {
    const p = shard(0.09, color);
    p.position.set(g.position.x + (Math.random() - 0.5), 0.4 + Math.random() * 1.8, g.position.z + (Math.random() - 0.5));
    const vx = (Math.random() - 0.5) * 3, vz = (Math.random() - 0.5) * 3, vy = 1 + Math.random() * 3;
    addEffect(p, 0.6 + Math.random() * 0.4, (k, dt) => { p.position.x += vx * dt; p.position.y += vy * dt; p.position.z += vz * dt; p.material.opacity = 1 - k; });
  }
}

// ---------- Schwungspuren je Waffe ----------
const flatOn = (geo, color, opacity, x, y, z) => { const m = new THREE.Mesh(geo, flat(color, opacity)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };
const fade = (m, o, life, step) => addEffect(m, life, (k, dt) => { m.material.opacity = o * (1 - k); if (step) step(k, dt); });
const arcAt = (x, z, angle, inner, outer, spread, color, o, life, turn = 0) => {
  // Fläche nur noch als Hauch, die Partikel tragen den Schwung
  const m = sector(x, z, angle, inner, outer, spread, color, o *= color === 0xffffff ? 0.55 : 0.3);
  fade(m, o, life, k => { m.rotation.z = (k - 0.5) * turn; });
};
// Gerade Bahn vor der Figur, die nach vorn schießt
const bolt = (x, z, angle, from, len, width, color, o, life, side = 0) => {
  if (color !== 0xffffff) {
    const n = Math.max(5, Math.round(len * 2)), sx = x + Math.cos(angle) * side, sz = z - Math.sin(angle) * side;
    for (let i = 0; i < n; i++) {
      const d = from + len * i / (n - 1);
      bit(i, color, 0.95, sx + Math.sin(angle) * d * 0.5, 1.2, sz + Math.cos(angle) * d * 0.5, life + 0.08, (m, k) => {
        const r = d * (0.5 + Math.min(1, k * 3) * 0.5);
        m.position.x = sx + Math.sin(angle) * r; m.position.z = sz + Math.cos(angle) * r;
        return 1 - k * 0.5;
      });
    }
    o *= 0.35;
  }
  const g = new THREE.Group();
  g.position.set(x + Math.cos(angle) * side, 1.15, z - Math.sin(angle) * side); g.rotation.y = angle;
  const m = flatOn(new THREE.PlaneGeometry(width, len), color, o, 0, 0, from + len / 2);
  const tip = flatOn(new THREE.CircleGeometry(width * 1.1, 3, Math.PI / 2), 0xffffff, o, 0, 0.01, from + len);
  g.add(m, tip);
  addEffect(g, life, k => { g.scale.z = 0.45 + Math.min(1, k * 3) * 0.55; m.material.opacity = tip.material.opacity = o * (1 - k); });
};

// Stehender Partikelkranz vor der Figur (Faust, Bohrer)
function ringBits(x, z, angle, r, grow, color, count, life, spin = 0) {
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2, base = groundY(x, z) + 1.2;
    bit(i, color, 0.85, x, 1.2, z, life, (m, k) => {
      const d = r + grow * k * 0.6, now = a + spin * k * life * 2;
      m.position.set(x + Math.cos(angle) * Math.cos(now) * d, base + Math.sin(now) * d, z - Math.sin(angle) * Math.cos(now) * d);
      return 1 - k * 0.5;
    });
  }
}

export function weaponTrail(kind, x, z, angle, range, color, dir = 1, radius = 2.3) {
  const at = (d, off = 0) => [x + Math.sin(angle + off) * d, z + Math.cos(angle + off) * d];
  if (kind === 'sweep') {
    arcBits(x, z, angle, range * 0.88, 3.6, color, 16, 0.3, dir * 1.6, 1.05);
    arcAt(x, z, angle, range * 0.7, range * 0.95, 3.6, color, 0.65, 0.22, dir * 1.6);
    arcAt(x, z, angle, range * 0.9, range * 0.96, 3.6, 0xffffff, 0.95, 0.2, dir * 1.6);
  } else if (kind === 'slam') {
    const [px, pz] = at(range);
    const ring = flatOn(new THREE.RingGeometry(radius * 0.72, radius, 32), color, 0.3, px, 0.15, pz);
    fade(ring, 0.3, 0.34, k => ring.scale.setScalar(0.35 + Math.min(1, k * 2.2) * 0.65));
    const core = flatOn(new THREE.CircleGeometry(radius * 0.55, 24), 0xffffff, 0.5, px, 0.17, pz);
    fade(core, 0.5, 0.12);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, high = i % 2;
      bit(i, color, 1.25, px, 0.25, pz, 0.42, (m, k) => {
        const r = radius * Math.min(1, 0.25 + k * 1.6);
        m.position.x = px + Math.cos(a) * r; m.position.z = pz + Math.sin(a) * r;
        m.position.y = groundY(px, pz) + 0.25 + Math.sin(k * Math.PI) * (high ? 1.1 : 0.35);
        return 1 - k * 0.4;
      });
    }
  } else if (kind === 'cross') {
    [-1, 1].forEach(s => bolt(x, z, angle + s * 0.22, 0.5, range * 0.85, 0.16, s > 0 ? color : 0xffffff, 0.9, 0.13, s * 0.25));
  } else if (kind === 'bash') {
    arcBits(x, z, angle, range * 0.88, 2.5, color, 13, 0.26, 0, 1.15);
    arcAt(x, z, angle, range * 0.72, range, 2.5, color, 0.85, 0.2);
    const [px, pz] = at(range * 0.75);
    const wall = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.8, 6), flat(0xffffff, 0.8));
    wall.position.set(px, 1.2, pz); wall.rotation.y = angle;
    fade(wall, 0.8, 0.2, k => wall.scale.setScalar(1 + k * 1.3));
  } else if (kind === 'thrust') {
    bolt(x, z, angle, 0.7, range - 0.7, 0.28, color, 0.85, 0.18);
    bolt(x, z, angle, 0.9, range - 0.9, 0.08, 0xffffff, 0.95, 0.15);
  } else if (kind === 'fork') {
    [-0.34, 0.34].forEach(o => bolt(x, z, angle + o, 0.7, range - 0.7, 0.2, color, 0.9, 0.19));
  } else if (kind === 'lash') {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14, [px, pz] = at(0.5 + (range - 0.5) * k, Math.sin(k * Math.PI * 1.6) * 0.3 * dir * (1 - k * 0.6));
      pts.push(new THREE.Vector3(px, 1.2 + Math.sin(k * Math.PI) * 0.6, pz));
      bit(i, color, 1, px, 1.2 + Math.sin(k * Math.PI) * 0.6, pz, 0.28, (m, q) => 1 - q * 0.5);
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 5, false), flat(color, 0.95));
    tube.position.y = groundY(x, z);
    addEffect(tube, 0.2, k => { tube.material.opacity = 0.95 * (1 - k * k); }, false);
    const [tx, tz] = at(range), crack = new THREE.Mesh(ball(0.22), flat(0xffffff, 0.95));
    crack.position.set(tx, 1.2, tz);
    fade(crack, 0.95, 0.18, k => crack.scale.setScalar(1 + k * 2));
  } else if (kind === 'punch') {
    const [px, pz] = at(range * 0.8);
    ringBits(px, pz, angle, 0.35, 1.5, color, 10, 0.26);
    [0.35].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.8, r, 20), flat(0xffffff, 0.9));
      ring.position.set(px, 1.2, pz); ring.rotation.y = angle;
      fade(ring, 0.9, 0.14 + i * 0.07, k => ring.scale.setScalar(0.7 + k * 1.6));
    });
  } else if (kind === 'claw') {
    [0.62, 0.78, 0.94].forEach((r, i) => {
      arcBits(x, z, angle + dir * 0.12, range * r, 1.5, color, 7, 0.22, dir * 1.1, 0.8);
      arcAt(x, z, angle + dir * 0.12, range * r - 0.05, range * r, 1.5, 0xffffff, 0.9, 0.15, dir * 1.1);
    });
  } else if (kind === 'drill') {
    bolt(x, z, angle, 0.7, range - 0.7, 0.14, color, 0.8, 0.3);
    for (let i = 0; i < 4; i++) {
      const [px, pz] = at(1 + (range - 1) * i / 3.4);
      ringBits(px, pz, angle, 0.45 - i * 0.06, 0.2, color, 7, 0.32, 9);
    }
  } else slashTrail(x, z, angle, range, color);
}

// Geworfener Ring: fliegt hinaus, kehrt zur Figur zurück. turn() am Wendepunkt, sweep() jedes Bild
export function throwRing(x, z, angle, range, color, sweep, turn, form) {
  const g = new THREE.Group();
  if (form === 'f_bumerang') {
    [-1, 1].forEach(s => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.28), flat(color, 0.95));
      bar.position.set(s * 0.36, 0, -s * 0); bar.rotation.y = s * 0.6; bar.position.z = -0.24;
      g.add(bar);
    });
  } else if (form === 'f_wurfklingen') {
    [0, 2.1, 4.2].forEach(a => {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.75, 4).rotateX(Math.PI / 2), flat(color, 0.95));
      blade.position.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45); blade.rotation.y = a + Math.PI / 2;
      g.add(blade);
    });
  } else {
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 8, 22), flat(color, 0.95)));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 6), flat(0xffffff, 0.95)));
    g.children.forEach(m => { m.rotation.x = Math.PI / 2; });
  }
  g.position.set(x, 1.15, z);
  let back = false, px = x, pz = z;
  addEffect(g, 0.74, (k0, dt) => {
    const k = Math.min(1, k0 / 0.84), out = Math.sin(k * Math.PI);   // am Ende Luft, damit der Rückweg nicht abreißt
    if (!back && k >= 0.5) { back = true; turn(); }
    const p = state.player, home = k >= 0.5 ? (k - 0.5) * 2 : 0;
    const ox = x + (p.x - x) * home, oz = z + (p.z - z) * home;
    g.position.x = ox + Math.sin(angle) * range * out; g.position.z = oz + Math.cos(angle) * range * out;
    g.rotation.y += dt * 22;
    // Die Strecke seit dem letzten Bild abtasten: auch bei wenig Bildern pro Sekunde wird niemand übersprungen
    const steps = Math.max(1, Math.ceil(Math.hypot(g.position.x - px, g.position.z - pz) / 0.45));
    for (let i = 1; i <= steps; i++) sweep(px + (g.position.x - px) * i / steps, pz + (g.position.z - pz) * i / steps, back);
    px = g.position.x; pz = g.position.z;
  });
}

// Sichtbare Kampfeffekte: Klingenschweif, Element-Angriffe, Auflösung besiegter Gegner
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat, fx, flame, shard, lathe, ball } from '../world/comicStyle.js';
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

function sector(x, z, angle, inner, outer, spread, color, opacity) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32, 1, angle - Math.PI / 2 - spread / 2, spread), flat(color, opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 1.15, z);
  return m;
}

export function slashTrail(x, z, angle, range, color) {
  [[range * 0.45, range * 0.95, color, 0.6], [range * 0.82, range * 0.93, 0xffffff, 0.9]].forEach(([a, b, c, o]) => {
    const m = sector(x, z, angle, a, b, 2.1, c, o);
    addEffect(m, 0.18, k => { m.rotation.z = (k - 0.5) * 0.9; m.material.opacity = o * (1 - k); });
  });
}

// Jedes Element hat eigene Form und eigenen Klang
export function elementAttack(elem, x, z, angle, range, color) {
  const at = (dist, off = 0) => [x + Math.sin(angle + off) * dist, z + Math.cos(angle + off) * dist];
  const spawn = (mesh, dist, off, y, life, step) => {
    const [px, pz] = at(dist, off);
    mesh.position.set(px, y, pz);
    addEffect(mesh, life, step);
    return mesh;
  };
  const spread = [-0.45, -0.22, 0, 0.22, 0.45];

  if (elem === 'fire') {
    sfx.fire();
    spread.forEach((o, i) => {
      const f = flame(0.55 + (i % 2) * 0.25);
      spawn(f, range * (0.55 + (i % 2) * 0.25), o, 0.7, 0.35, (k, dt) => { f.position.y += dt * 2.2; });
    });
  } else if (elem === 'water') {
    sfx.water();
    [0, 1, 2].forEach(i => {
      const m = sector(x, z, angle, range * 0.3, range * 0.38, 1.4, color, 0.8);
      addEffect(m, 0.25 + i * 0.09, k => { m.scale.setScalar(1 + k * (1.2 + i * 0.3)); m.material.opacity = 0.8 * (1 - k); });
    });
    spread.forEach(o => {
      const b = fx('bubble', color, 0.4);
      spawn(b, range * 0.6, o, 0.9, 0.45, (k, dt) => { b.position.x += Math.sin(angle + o) * dt * 4; b.position.z += Math.cos(angle + o) * dt * 4; });
    });
  } else if (elem === 'frost') {
    sfx.ice();
    [0.35, 0.6, 0.85, 1.05].forEach((d, i) => [-0.25, 0.25].forEach(o => {
      const spike = new THREE.Mesh(lathe([[0.2, 0], [0.12, 0.35], [0, 0.9 + i * 0.15]]), flat(i % 2 ? 0xffffff : color, 0.9));
      spawn(spike, range * d, o * (0.5 + i * 0.2), 0, 0.5, k => spike.scale.set(1, Math.min(1, k * 6) * (1 - Math.max(0, k - 0.7) * 3), 1));
    }));
  } else if (elem === 'electric') {
    sfx.electric();
    [-0.4, 0, 0.4].forEach(o => {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const [px, pz] = at(range * i / 8, o * i / 8);
        pts.push(new THREE.Vector3(px + (Math.random() - 0.5) * 0.5, 1.2 + (Math.random() - 0.5) * 0.6, pz + (Math.random() - 0.5) * 0.5));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 24, 0.045, 5, false), flat(o ? color : 0xffffff, 0.95));
      tube.position.y = groundY(x, z);
      addEffect(tube, 0.16, null, false);
    });
  } else if (elem === 'metal') {
    sfx.metal();
    [-0.3, 0, 0.3].forEach(o => {
      const gear = fx('gear', 0xd8dde6, 0.6);
      spawn(gear, 1, o, 1.0, 0.28, (k, dt) => { gear.position.x += Math.sin(angle + o) * dt * range * 3; gear.position.z += Math.cos(angle + o) * dt * range * 3; });
    });
  } else if (elem === 'acoustic') {
    sfx.acoustic();
    [0.4, 0.65, 0.9].forEach((d, i) => {
      const m = sector(x, z, angle, range * d - 0.09, range * d, 1.7, color, 0.9);
      addEffect(m, 0.16 + i * 0.08, k => { m.scale.setScalar(1 + k * 0.35); m.material.opacity = 0.9 * (1 - k); });
    });
  } else if (elem === 'smoke') {
    sfx.smoke();
    spread.forEach(o => {
      const puff = new THREE.Mesh(ball(0.4), flat(0x6f6872, 0.55));
      spawn(puff, range * 0.65, o, 1.0, 0.55, k => { puff.scale.setScalar(0.6 + k * 1.4); puff.material.opacity = 0.55 * (1 - k); });
    });
  } else {
    const type = elem === 'bio' ? 'leaf' : elem === 'mind' ? 'cube' : 'shard';
    if (elem === 'bio') sfx.bio(); else if (elem === 'mind') sfx.ping(); else sfx.crystal();
    spread.forEach(o => {
      const p = type === 'shard' ? shard(0.14, color) : fx(type, color, 0.5);
      spawn(p, 1.1, o, 1.1, 0.3, (k, dt) => { p.position.x += Math.sin(angle + o) * dt * range * 2.5; p.position.z += Math.cos(angle + o) * dt * range * 2.5; });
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
  const m = sector(x, z, angle, inner, outer, spread, color, o);
  fade(m, o, life, k => { m.rotation.z = (k - 0.5) * turn; });
};
// Gerade Bahn vor der Figur, die nach vorn schießt
const bolt = (x, z, angle, from, len, width, color, o, life, side = 0) => {
  const g = new THREE.Group();
  g.position.set(x + Math.cos(angle) * side, 1.15, z - Math.sin(angle) * side); g.rotation.y = angle;
  const m = flatOn(new THREE.PlaneGeometry(width, len), color, o, 0, 0, from + len / 2);
  const tip = flatOn(new THREE.CircleGeometry(width * 1.1, 3, Math.PI / 2), 0xffffff, o, 0, 0.01, from + len);
  g.add(m, tip);
  addEffect(g, life, k => { g.scale.z = 0.45 + Math.min(1, k * 3) * 0.55; m.material.opacity = tip.material.opacity = o * (1 - k); });
};

export function weaponTrail(kind, x, z, angle, range, color, dir = 1, radius = 2.3) {
  const at = (d, off = 0) => [x + Math.sin(angle + off) * d, z + Math.cos(angle + off) * d];
  if (kind === 'sweep') {
    arcAt(x, z, angle, range * 0.7, range * 0.95, 3.6, color, 0.65, 0.22, dir * 1.6);
    arcAt(x, z, angle, range * 0.9, range * 0.96, 3.6, 0xffffff, 0.95, 0.2, dir * 1.6);
  } else if (kind === 'slam') {
    const [px, pz] = at(range);
    const ring = flatOn(new THREE.RingGeometry(radius * 0.72, radius, 32), color, 0.8, px, 0.15, pz);
    fade(ring, 0.8, 0.34, k => ring.scale.setScalar(0.35 + Math.min(1, k * 2.2) * 0.65));
    const core = flatOn(new THREE.CircleGeometry(radius * 0.55, 24), 0xffffff, 0.75, px, 0.17, pz);
    fade(core, 0.75, 0.14);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, rock = new THREE.Mesh(shard(0.17).geometry, flat(i % 2 ? color : 0x6b6570, 0.95));
      rock.position.set(px, 0.2, pz);
      fade(rock, 0.95, 0.42, (k, dt) => { rock.position.x += Math.cos(a) * dt * 5; rock.position.z += Math.sin(a) * dt * 5; rock.position.y += (0.5 - k) * dt * 7; });
    }
  } else if (kind === 'cross') {
    [-1, 1].forEach(s => bolt(x, z, angle + s * 0.22, 0.5, range * 0.85, 0.16, s > 0 ? color : 0xffffff, 0.9, 0.13, s * 0.25));
  } else if (kind === 'bash') {
    arcAt(x, z, angle, range * 0.72, range, 2.5, color, 0.85, 0.2);
    const [px, pz] = at(range * 0.75);
    const wall = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 6), flat(0xffffff, 0.8));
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
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.09, 6, false), flat(color, 0.95));
    tube.position.y = groundY(x, z);
    addEffect(tube, 0.2, k => { tube.material.opacity = 0.95 * (1 - k * k); }, false);
    const [tx, tz] = at(range), crack = new THREE.Mesh(ball(0.22), flat(0xffffff, 0.95));
    crack.position.set(tx, 1.2, tz);
    fade(crack, 0.95, 0.18, k => crack.scale.setScalar(1 + k * 2));
  } else if (kind === 'punch') {
    const [px, pz] = at(range * 0.8);
    [0.35, 0.65].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.7, r, 20), flat(i ? color : 0xffffff, 0.9));
      ring.position.set(px, 1.2, pz); ring.rotation.y = angle;
      fade(ring, 0.9, 0.14 + i * 0.07, k => ring.scale.setScalar(0.7 + k * 1.6));
    });
  } else if (kind === 'claw') {
    [0.62, 0.78, 0.94].forEach((r, i) => arcAt(x, z, angle + dir * 0.12, range * r - 0.09, range * r, 1.5, i === 1 ? 0xffffff : color, 0.9, 0.15, dir * 1.1));
  } else if (kind === 'drill') {
    bolt(x, z, angle, 0.7, range - 0.7, 0.14, color, 0.8, 0.3);
    for (let i = 0; i < 4; i++) {
      const [px, pz] = at(1 + (range - 1) * i / 3.4), ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 - i * 0.06, 0.05, 6, 18), flat(i % 2 ? 0xffffff : color, 0.9));
      ring.position.set(px, 1.2, pz); ring.rotation.y = angle;
      fade(ring, 0.9, 0.3, k => { ring.rotation.z = k * 9 + i; ring.scale.setScalar(1 + k * 0.5); });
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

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

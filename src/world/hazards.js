// Lebendige Umgebung: Brandherde, Öllachen und Fässer, die auf Elemente reagieren
import { state } from '../state.js';
import { toon, flat, outline } from './comicStyle.js';
import { blob } from './scenery.js';

const THREE = window.THREE;
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

export const HARBOR_HAZARDS = [
  { kind: 'fire', x: -12, z: 6 }, { kind: 'fire', x: 11.5, z: -3 },
  { kind: 'oil', x: 4.5, z: 3 }, { kind: 'oil', x: -4, z: -3 },
  { kind: 'barrel', x: -11, z: -4 }, { kind: 'barrel', x: 10, z: 8.5 }, { kind: 'barrel', x: 3.5, z: -11 }
];

// Flammen, Funken und Rauch eines brennenden Flecks
function buildFlames(g) {
  const parts = { flames: [], embers: [], smoke: [] };
  parts.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 28), glow(0xff7a1f, 0.28));
  parts.disc.rotation.x = -Math.PI / 2; parts.disc.position.y = 0.045; g.add(parts.disc);
  for (let i = 0; i < 9; i++) {
    const inner = i > 5, m = new THREE.Mesh(new THREE.ConeGeometry(inner ? 0.16 : 0.26, inner ? 0.7 : 1.1, 7), glow(inner ? 0xffe08a : 0xff6a1a, inner ? 0.9 : 0.7));
    g.add(m); parts.flames.push({ m, a: i * 2.4, r: inner ? 0.18 : 0.25 + (i % 3) * 0.25, phase: i * 1.7, h: inner ? 0.35 : 0.5 });
  }
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), glow(0xffc04a, 0.95));
    g.add(m); parts.embers.push({ m, a: i * 2.1, t: i / 10 });
  }
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2b2a2c, transparent: true, opacity: 0.3, depthWrite: false }));
    g.add(m); parts.smoke.push({ m, t: i / 4 });
  }
  return parts;
}

function animateFlames(f, t, scale) {
  f.disc.scale.setScalar(scale * (1.25 + Math.sin(t * 7) * 0.08));
  f.flames.forEach(b => {
    const k = 0.75 + Math.sin(t * 9 + b.phase) * 0.25 + Math.sin(t * 15 + b.phase * 2) * 0.12;
    b.m.scale.set(scale, scale * k, scale);
    b.m.position.set(Math.cos(b.a) * b.r * scale, b.h * scale * k, Math.sin(b.a) * b.r * scale);
  });
  f.embers.forEach((e, i) => {
    const k = (t * 0.7 + e.t) % 1;
    e.m.position.set(Math.cos(e.a + t) * scale * (0.3 + k * 0.7), k * 2.6 * scale, Math.sin(e.a + t * 1.3) * scale * (0.3 + k * 0.7));
    e.m.material.opacity = 1 - k;
  });
  f.smoke.forEach((s, i) => {
    const k = (t * 0.28 + s.t) % 1;
    s.m.position.set(Math.sin(t + i) * 0.3 + k * 0.6, (1 + k * 2.4) * scale, Math.cos(t * 0.7 + i) * 0.3);
    s.m.scale.setScalar(scale * (0.5 + k)); s.m.material.opacity = 0.34 * (1 - k);
  });
}

const BUILD = {
  fire(h, g) {
    h.r = 1.1; h.big = 0; h.off = 0;
    for (let i = 0; i < 5; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.16), toon({ color: 0x2a2220 }));
      plank.position.set(Math.cos(i * 1.3) * 0.3, 0.1, Math.sin(i * 1.3) * 0.3); plank.rotation.y = i * 1.25; g.add(plank);
    }
    h.parts = buildFlames(g);
  },
  oil(h, g) {
    h.r = 1.9; h.burn = 0; h.used = false;
    const mat = new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: 0.08, metalness: 0.85, transparent: true, opacity: 0.9 });
    h.pool = new THREE.Mesh(blob(h.r, 14, 0.18), mat);
    h.pool.rotation.x = -Math.PI / 2; h.pool.position.y = 0.032; g.add(h.pool);
    const sheen = new THREE.Mesh(blob(h.r * 0.45, 10, 0.3), flat(0x6a4f8a, 0.3));
    sheen.rotation.x = -Math.PI / 2; sheen.position.set(0.25, 0.038, -0.2); g.add(sheen); h.sheen = sheen;
    h.flameGroup = new THREE.Group(); h.flameGroup.visible = false; g.add(h.flameGroup);
    h.parts = buildFlames(h.flameGroup);
  },
  barrel(h, g) {
    h.r = 0.55; h.hp = 30; h.fuse = 0; h.dead = false;
    h.body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.25, 16), toon({ color: 0x9a3b2c }));
    h.body.position.y = 0.63; h.body.castShadow = true; outline(h.body, 0.05); g.add(h.body);
    [[-0.45, 0x2c2a2a], [0.45, 0x2c2a2a], [0.05, 0xc9a23a]].forEach(([y, c]) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.505, 0.505, c === 0xc9a23a ? 0.22 : 0.09, 16), toon({ color: c }));
      ring.position.y = y; h.body.add(ring);
    });
    h.scorch = new THREE.Mesh(blob(1.6, 14, 0.3), flat(0x0a0908, 0.65));
    h.scorch.rotation.x = -Math.PI / 2; h.scorch.position.y = 0.03; h.scorch.visible = false; g.add(h.scorch);
  }
};

export function buildHazards(parent, list, ox = 0, oz = 0) {
  list.forEach((src, i) => {
    const h = { kind: src.kind, x: src.x + ox, z: src.z + oz, t: i * 1.3, tick: 0, cd: 0 };
    h.group = new THREE.Group(); h.group.position.set(h.x, 0, h.z);
    BUILD[h.kind](h, h.group);
    parent.add(h.group);
    state.hazards.push(h);
    if (h.kind === 'fire') animateFlames(h.parts, h.t, 1);
  });
}

export const burning = h => (h.kind === 'fire' && h.off <= 0) || (h.kind === 'oil' && h.burn > 0);
const reachOf = h => (h.kind === 'fire' && h.big > 0 ? 2.6 : h.r);
const near = (h, x, z, r) => Math.hypot(h.x - x, h.z - z) < r;

function ignite(h, api) {
  if (h.kind !== 'oil' || h.used || h.burn > 0) return;
  h.burn = 6; h.flameGroup.visible = true; h.sheen.visible = false;
  api.say('ÖL BRENNT!', h.x, 2.4, h.z, '#ffb347'); api.sfx.fire();
}

function arm(h, time) {
  if (h.kind === 'barrel' && !h.dead) h.fuse = h.fuse > 0 ? Math.min(h.fuse, time) : time;
}

// Eine Attacke trifft eine Gefahr. elem = Element des Angriffs, power = Schaden
export function touchHazard(h, elem, power, api) {
  if (h.kind === 'barrel') {
    if (h.dead) return false;
    h.hp -= power;
    h.body.rotation.z = (Math.random() - 0.5) * 0.25;
    if (elem === 'fire' || elem === 'electric') arm(h, 0.25);
    else if (h.hp <= 0) arm(h, 0.6);
    api.burst(h.x, 0.8, h.z, 0xffc04a, 5, 4, 0.2);
    return true;
  }
  if (h.kind === 'oil') {
    if (elem === 'fire' || elem === 'electric') { ignite(h, api); return true; }
    return false;
  }
  if (h.off > 0) return false;
  if (elem === 'fire') {
    if (h.big <= 0) { api.say('AUFLODERN!', h.x, 2.8, h.z, '#ffb347'); api.sfx.fire(); api.used(); }
    h.big = 6; h.tick = 0;
    api.burst(h.x, 0.8, h.z, 0xff7a1f, 18, 7, 0.45);
  } else if (elem === 'water' || elem === 'frost') {
    h.off = 12; h.big = 0; h.group.visible = false;
    api.say('GELÖSCHT!', h.x, 2.6, h.z, '#cffafe'); api.steam(h.x, h.z);
  } else if (h.cd <= 0) {
    // Alle anderen Elemente schleudern Glut in die Umgebung
    h.cd = 1.5;
    if (elem === 'smoke') { api.smoke(h.x, h.z); api.say('QUALMWAND!', h.x, 2.6, h.z, '#cbd5e1'); }
    else {
      api.say('FUNKENWURF!', h.x, 2.6, h.z, '#ffd27a');
      api.burst(h.x, 0.6, h.z, 0xffc04a, 22, 9, 0.5);
      api.enemies().forEach(en => { if (near(h, en.x, en.z, 3.4)) api.hurtEnemy(en, 14, 'FUNKEN!'); });
      if (elem === 'acoustic') state.hazards.forEach(o => { if (o !== h && near(o, h.x, h.z, 5)) ignite(o, api); });
    }
    api.used();
  }
  return true;
}

function explode(h, api) {
  h.dead = true; h.fuse = 0; h.body.visible = false; h.scorch.visible = true;
  api.say('BUMM!', h.x, 2.8, h.z, '#ffb347'); api.boom(h.x, h.z); api.used();
  const hot = api.fireTalent();
  api.enemies().slice().forEach(en => { if (near(h, en.x, en.z, 3.6 + en.r)) api.hurtEnemy(en, hot ? 80 : 60, 'EXPLOSION!'); });
  const p = api.player();
  if (near(h, p.x, p.z, 3) && !hot) api.hurtPlayer(16);
  api.cover(h.x, h.z, 3.6, 70);
  state.hazards.forEach(o => {
    if (o === h || !near(o, h.x, h.z, 4)) return;
    ignite(o, api); arm(o, 0.3);
    if (o.kind === 'fire' && o.off <= 0) o.big = Math.max(o.big, 4);
  });
}

export function updateHazards(dt, api) {
  state.hazards.forEach(h => {
    h.t += dt;
    if (h.cd > 0) h.cd -= dt;
    if (h.kind === 'barrel') {
      if (h.dead || h.fuse <= 0) return;
      h.fuse -= dt; h.body.scale.setScalar(1 + Math.sin(h.t * 40) * 0.08);
      if (h.fuse <= 0) explode(h, api);
      return;
    }
    if (h.kind === 'fire') {
      if (h.off > 0) { h.off -= dt; if (h.off <= 0) h.group.visible = true; return; }
      if (h.big > 0) h.big -= dt;
      h.scale = (h.scale || 1) + ((h.big > 0 ? 2.1 : 1) - (h.scale || 1)) * Math.min(1, dt * 5);
      animateFlames(h.parts, h.t, h.scale);
    } else {
      if (h.burn <= 0) return;
      h.burn -= dt;
      animateFlames(h.parts, h.t, 1.7);
      if (h.burn <= 0) { h.used = true; h.flameGroup.visible = false; h.pool.material.opacity = 0.35; return; }
    }
    // Schaden an allem, was im Feuer steht
    const big = h.kind === 'oil' || h.big > 0, r = reachOf(h);
    h.tick -= dt;
    if (h.tick > 0) return;
    h.tick = 0.55;
    api.enemies().slice().forEach(en => {
      if ((en.h || 0) > 1 || !near(h, en.x, en.z, r + en.r * 0.5)) return;
      en.burnT = Math.max(en.burnT || 0, 1.5);
      api.hurtEnemy(en, big ? 14 : 5, 'BRAND!');
    });
    const p = api.player();
    if ((p.h || 0) < 0.6 && near(h, p.x, p.z, r * 0.85) && !api.fireTalent()) api.hurtPlayer(big ? 7 : 3);
    if (big) state.hazards.forEach(o => {
      if (o !== h && near(o, h.x, h.z, r + o.r)) { ignite(o, api); arm(o, 0.5); }
    });
  });
}

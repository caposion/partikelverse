// Konstrukte ab gen 5: aus Partikeln geformt, schießen nie von selbst.
// Alle liegen in state.constructs und kommen über REC zurück wie bisher.
import { state, poolCap } from '../state.js';
import { dynamicGroup, scene } from '../world/arena3d.js';
import { makeParticle } from '../world/particleForm.js';
import { groundY } from '../world/terrain.js';
import { clampInside, outside } from '../world/bounds.js';
import { BUILD } from '../data/constructForms.js';
import { addEffect } from './effects.js';
import { sfx, spawnFct } from '../ui/hud.js';

const THREE = window.THREE;
const ring = (n, r, y = 0) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, y, Math.sin(i / n * Math.PI * 2) * r]);
const line = (n, z0, z1, y = 0) => Array.from({ length: n }, (_, i) => [0, y, z0 + (z1 - z0) * i / (n - 1)]);

// Bauplan jeder Form: Partikelpositionen, +z ist vorn
const SHAPES = {
  dolch: () => [...line(7, -0.5, 0.75), [-0.22, 0, -0.3], [0.22, 0, -0.3], [-0.12, 0, 0], [0.12, 0, 0]],
  scherben: () => [...ring(8, 1.4), ...ring(8, 1.4, 0.3), ...ring(4, 0.7), ...ring(4, 0.7, 0.45), [0, 0.6, 0]],
  zuendkern: () => [...ring(6, 0.32), ...ring(4, 0.22, 0.24), ...ring(4, 0.22, -0.24), [0, 0, 0]],
  scheibe: () => [...ring(10, 0.55), ...ring(5, 0.25), [0, 0, 0]],
  welle: () => [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap(i => [[i * 0.32, 0, -i * i * 0.045], [i * 0.32, 0.4 - Math.abs(i) * 0.06, -i * i * 0.045 - 0.1]]),
  anker: () => [...ring(20, 1.1), ...ring(4, 0.35)],
  cluster: () => [...ring(6, 0.34), ...ring(6, 0.26, 0.22), ...ring(6, 0.26, -0.22), [0, 0.36, 0], [0, -0.36, 0], [0, 0, 0]],
  bollwerk: () => [-3, -2, -1, 0, 1, 2, 3].flatMap(i => [0, 0.4, 0.8, 1.2].map(y => [i * 0.38, y, 0])),
  speer: () => [...line(12, -0.9, 1.1), [-0.16, 0, 0.75], [0.16, 0, 0.75]],
  trugbild: () => [[0, 1.75, 0], [0, 1.55, 0], ...[1.3, 1.05, 0.85].flatMap(y => [[-0.14, y, 0], [0.14, y, 0]]),
    [-0.36, 1.2, 0], [0.36, 1.2, 0], [-0.4, 0.95, 0], [0.4, 0.95, 0], [-0.14, 0.55, 0], [0.14, 0.55, 0], [-0.16, 0.25, 0], [0.16, 0.25, 0]],
  prisma: () => [[0, 0.5, 0], [0, -0.5, 0], ...ring(6, 0.32), ...ring(4, 0.17, 0.27), ...ring(4, 0.17, -0.27)],
  pfosten: () => [0, 0.3, 0.6, 0.9, 1.2].map(y => [0, y, 0]).concat(ring(6, 0.3, 1.5), [[0, 1.85, 0]], ring(8, 0.55, 0.05))
};

const ATTACK = ['dolch', 'zuendkern', 'welle', 'cluster', 'speer'];
export const isBuilt = () => state.currentEval?.raw.gen >= 5;

// Fester Kern mit dunkler Kontur, damit die Form auch aus der Schrägsicht lesbar bleibt
const oct = r => new THREE.OctahedronGeometry(r, 0), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
// [Geometrie, Position, Drehung, Streckung, Zweitfarbe, Deckkraft]
const BODIES = {
  dolch: () => [[oct(0.5), [0, 0, 0.15], 0, [0.4, 0.25, 1.6]], [box(0.62, 0.09, 0.13), [0, 0, -0.42], 0, 0, 1]],
  scherben: () => [[cyl(1.45, 1.45, 0.04, 20), [0, -0.06, 0], 0, 0, 0, 0.22], ...[...ring(7, 1.05), ...ring(3, 0.45), [0, 0, 0]].map(([x, , z], i) => [new THREE.ConeGeometry(0.17, 0.55 + (i % 3) * 0.2, 4), [x, 0.3 + (i % 3) * 0.1, z], [(z || 0) * 0.25, 0, -x * 0.25], 0, i % 2])],
  zuendkern: () => [[new THREE.IcosahedronGeometry(0.3, 0), [0, 0, 0]], [new THREE.TorusGeometry(0.42, 0.05, 4, 14), [0, 0, 0], [1.57, 0, 0], 0, 1]],
  scheibe: () => [[cyl(0.55, 0.55, 0.1, 10), [0, 0, 0]], [new THREE.TorusGeometry(0.58, 0.07, 4, 10), [0, 0, 0], [1.57, 0, 0], 0, 1]],
  welle: () => [-3, -2, -1, 0, 1, 2, 3].map(i => [box(0.46, 0.75 - Math.abs(i) * 0.13, 0.22), [i * 0.42, 0.08, -i * i * 0.08], [-0.35, i * 0.22, 0], 0, Math.abs(i) % 2, 0.75]),
  anker: () => [[new THREE.TorusGeometry(1.1, 0.09, 6, 28), [0, 0, 0], [1.57, 0, 0]], [cyl(1.05, 1.05, 0.03, 24), [0, -0.04, 0], 0, 0, 1, 0.2], [new THREE.ConeGeometry(0.22, 0.5, 4), [0, 0.22, 0], [3.14, 0, 0]]],
  cluster: () => [[new THREE.DodecahedronGeometry(0.4, 0), [0, 0, 0]], ...[[0.45, 0, 0], [-0.45, 0, 0], [0, 0.45, 0], [0, 0, 0.45], [0, 0, -0.45]].map(p => [oct(0.15), p, 0, 0, 1])],
  bollwerk: () => [-3, -2, -1, 0, 1, 2, 3].map(i => [box(0.36, 1.15 + (i & 1 ? 0.25 : 0), 0.3), [i * 0.38, (1.15 + (i & 1 ? 0.25 : 0)) / 2, 0], 0, 0, i & 1, 0.88]),
  speer: () => [[cyl(0.06, 0.06, 1.8, 6), [0, 0, 0], [1.57, 0, 0]], [new THREE.ConeGeometry(0.17, 0.48, 4), [0, 0, 1.1], [1.57, 0, 0], 0, 1]],
  trugbild: () => [[oct(0.22), [0, 1.68, 0], 0, 0, 0, 0.55], [box(0.52, 0.6, 0.28), [0, 1.12, 0], 0, 0, 0, 0.55],
    ...[-1, 1].flatMap(s => [[box(0.16, 0.62, 0.18), [s * 0.14, 0.45, 0], 0, 0, 1, 0.55], [box(0.12, 0.58, 0.14), [s * 0.36, 1.12, 0], [0, 0, s * 0.14], 0, 1, 0.55]])],
  prisma: () => [[oct(0.55), [0, 0, 0], 0, [0.75, 1.5, 0.75]], [new THREE.TorusGeometry(0.5, 0.035, 4, 16), [0, 0, 0], [1.57, 0, 0], 0, 1]],
  pfosten: () => [[cyl(0.11, 0.17, 1.4, 6), [0, 0.7, 0]], [oct(0.32), [0, 1.72, 0], 0, 0, 1], [new THREE.TorusGeometry(0.55, 0.06, 4, 18), [0, 0.05, 0], [1.57, 0, 0], 0, 1]]
};

function addBody(g, ev, id, size) {
  const ink = new THREE.LineBasicMaterial({ color: 0x0b0e14 });
  BODIES[id]().forEach(([geo, pos, rot, scale, second, alpha]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: second ? ev.accentHex : ev.colorHex, transparent: !!alpha, opacity: alpha || 1, depthWrite: !alpha }));
    m.position.set(pos[0] * size, pos[1] * size, pos[2] * size);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    const st = scale || [1, 1, 1];
    m.scale.set(st[0] * size, st[1] * size, st[2] * size);
    if (!alpha || alpha > 0.4) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), ink));
    g.add(m);
  });
}

export function buildMesh(ev, id, size) {
  const g = new THREE.Group();
  addBody(g, ev, id, size);
  SHAPES[id]().forEach(([x, y, z], i) => {
    const bit = makeParticle(ev, i, 0.95 * Math.max(0.8, size));
    bit.position.set(x * size, y * size, z * size); g.add(bit);
  });
  return g;
}

// Höhe über dem Boden: Wurfkörper in Brusthöhe, Aufbauten am Boden
const REST = { scherben: 0.15, anker: 0.12, bollwerk: 0.15, trugbild: 0.05, pfosten: 0.1, welle: 0.35 };
const flyY = id => REST[id] ?? 1.1;
// Geschwindigkeit und Flugweite (0 = bis zum Hindernis)
const FLIGHT = { dolch: [22, 0], scherben: [15, 5], zuendkern: [18, 9], welle: [11, 8], anker: [16, 3.5], cluster: [17, 8], bollwerk: [14, 2.4], speer: [24, 11], trugbild: [15, 3.8], prisma: [18, 8], pfosten: [15, 4], scheibe: [0, 0] };
const LIFE = { scherben: 9, anker: 9, bollwerk: 10, pfosten: 10, scheibe: 8 };

export function launch(bound) {
  const { player, currentEval: ev } = state, { id } = ev.construct, b = BUILD[ev.tier] || BUILD.mid;
  const power = 1 / b.count, [speed, reach] = FLIGHT[id];
  const mine = state.constructs.filter(c => c.form === 'prisma' && !c.returning);
  if (id === 'prisma') mine.slice(0, Math.max(0, mine.length + b.count - 3 * b.count)).forEach(c => { c.returning = true; c.stuck = false; });
  for (let k = 0; k < b.count; k++) {
    const spread = b.count === 1 ? 0 : (k - 1) * (ATTACK.includes(id) ? 0.17 : 0.36), ang = player.angle + spread;
    const mesh = buildMesh(ev, id, b.size);
    const x = player.x + Math.sin(ang) * 1.1, z = player.z + Math.cos(ang) * 1.1;
    mesh.position.set(x, (player.h || 0) + flyY(id), z); mesh.rotation.y = ang; dynamicGroup.add(mesh);
    const v = speed * b.speed;
    state.constructs.push({
      v2: true, form: id, kind: id === 'prisma' ? 'prism' : id, mesh, x, z, bound: bound / b.count, power, size: b.size, ang,
      vx: Math.sin(ang) * v, vz: Math.cos(ang) * v, left: reach ? Math.max(0.5, reach - 1.1) : 99,
      stuck: id === 'scheibe', life: LIFE[id] || 12, returning: false, orbit: player.angle + k * Math.PI * 2 / b.count,
      hit: new Set(), cd: new Map(), live: 4 * power
    });
  }
  sfx[{ fire: 'fire', water: 'water', frost: 'ice', electric: 'electric', metal: 'metal' }[ev.t1.elem] || 'hit']();
}

const near = (c, r) => state.enemies.filter(en => Math.hypot(en.x - c.x, en.z - c.z) < r + en.r && Math.abs((en.h || 0) - (c.mesh.position.y - flyY(c.form))) < 1.6);
const fixed = en => en.type === 'dummy' || en.type === 'armorDummy';
const mult = () => state.player.mods.damageMult * state.player.mods.recallMult;

// Wirkung eines Talents; strength 1 = Primär beim Treffer, 0.5 = Sekundär als Nachwirkung
function talent(id, en, dmg, strength, api, c) {
  if (!state.enemies.includes(en)) return;
  const { player } = state, full = strength >= 1;
  if (id === 'feuer') en.burnT = Math.max(en.burnT || 0, full ? 3 : 1.6);
  else if (id === 'kaelte') en.chillT = Math.max(en.chillT || 0, full ? 2.5 : 1.3);
  else if (id === 'blitz') {
    const o = state.enemies.find(e => e !== en && Math.hypot(e.x - en.x, e.z - en.z) < 6);
    if (o) { api.arc(en.x, 1.2, en.z, o.x, 1.2, o.z, 0xfbbf24, 0.22); api.damage(o, dmg * 0.5 * strength, 'electric'); }
  } else if (id === 'wasser' && !fixed(en)) {
    const d = Math.hypot(en.x - c.x, en.z - c.z) || 1;
    en.kx = (en.x - c.x) / d * 22 * strength; en.kz = (en.z - c.z) / d * 22 * strength;
  } else if (id === 'metall' && en.shieldActive) api.damage(en, dmg * 0.5 * strength, 'normal', 0, 0, true, 'DURCHSCHLAG');
  else if (id === 'silikat') state.enemies.filter(o => o !== en && Math.hypot(o.x - en.x, o.z - en.z) < 2.6).forEach(o => api.damage(o, dmg * 0.35 * strength, 'normal', 0, 0, true, 'SPLITTER'));
  else if (id === 'gewebe') player.hp = Math.min(player.maxHp, player.hp + 4 * strength);
  else if (id === 'akustik' && en.ai) api.stun(en, 0.7 * strength);
  else if (id === 'rauch' && state.smokes.length < 2) api.smoke(en.x, en.z, 1.4 + strength, 2);
  else if (id === 'signal') en.lagTimer = Math.max(en.lagTimer || 0, 0.5 * strength);
}

// Schaden samt Material. wait verhindert, dass Flächen jeden Bildschritt treffen
function hit(c, en, base, api, label = '', wait = 99) {
  if ((c.cd.get(en) || 0) > 0 || en.hp <= 0) return false;
  c.cd.set(en, wait);
  const ev = state.currentEval, dmg = base * c.power * mult();
  api.damage(en, dmg, ev.t1.elem, 0, 0, !!label, label);
  talent(ev.raw.t1, en, dmg, 1, api, c);
  return true;
}

function brittle(en) {
  if (en.shieldActive) { en.shieldActive = false; en.shieldBack = true; en.guard = false; spawnFct('BRUCH!', en.x, 3.2, en.z, '#fbbf24', 14); }
  en.brittleT = Math.max(en.brittleT || 0, 2.5);
}

function flash(x, z, r, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.7, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25 + groundY(x, z), z);
  addEffect(m, 0.3, k => m.scale.setScalar(0.3 + k * 0.7), false);
}

function halt(c) { c.stuck = true; c.vx = 0; c.vz = 0; c.cd.clear(); }

function fly(c, dt, api) {
  const sx = c.vx * dt, sz = c.vz * dt, len = Math.hypot(sx, sz), steps = Math.max(1, Math.ceil(len / 0.35));
  for (let s = 0; s < steps && !c.stuck; s++) {
    c.x += sx / steps; c.z += sz / steps; c.left -= len / steps;
    const y = c.mesh.position.y, wall = api.cover(c.x, c.z, y);
    const attack = ATTACK.includes(c.form);
    if (attack) {
      const reach = c.form === 'welle' ? 1.4 * c.size : 0.4;
      for (const en of near(c, reach)) {
        const base = { dolch: 80, zuendkern: 15, welle: 45, cluster: 60, speer: 40 }[c.form];
        if (!hit(c, en, base, api)) continue;
        if (c.form === 'welle' && !fixed(en)) { en.kx = c.vx / len * dt * 20; en.kz = c.vz / len * dt * 20; }
        if (c.form === 'speer') c.hit.add(en);
        if (c.form === 'dolch' || c.form === 'zuendkern' || c.form === 'cluster') { if (c.form !== 'cluster') c.host = en; halt(c); break; }
      }
      api.hazards(c, c.power * 60);
    }
    if (wall && attack) api.hitCover(wall, 30 * c.power * mult());
    if (wall || outside(c.x, c.z, 0.8) || c.left <= 0) {
      if (wall || outside(c.x, c.z, 0.8)) { c.x -= sx / steps; c.z -= sz / steps; }
      halt(c);
    }
  }
  c.mesh.position.set(c.x, c.mesh.position.y, c.z);
}

// Was die liegende Form tut
function hold(c, dt, api) {
  const { player, currentEval: ev } = state;
  const live = c.life > 0;
  if (c.form === 'scherben' && live) near(c, 1.5 * c.size).forEach(en => { brittle(en); hit(c, en, 7, api, '', 0.5); });
  if (c.form === 'anker' && live) {
    c.mesh.rotation.y += dt * 2.5;
    near(c, 1.25 * c.size).forEach(en => hit(c, en, 11, api, '', 0.5));
    state.enemies.forEach(en => {
      const dx = c.x - en.x, dz = c.z - en.z, d = Math.hypot(dx, dz);
      if (d > 0.6 && d < 4.2 && !fixed(en)) { en.x += dx / d * 1.6 * c.power * dt; en.z += dz / d * 1.6 * c.power * dt; }
    });
  }
  if (c.form === 'scheibe') {
    c.orbit += dt * (live ? 4 : 1.2);
    c.x = player.x + Math.sin(c.orbit) * 1.9; c.z = player.z + Math.cos(c.orbit) * 1.9;
    c.mesh.position.set(c.x, (player.h || 0) + 1.1, c.z); c.mesh.rotation.y += dt * 12;
    if (!live) return;
    near(c, 0.5 * c.size).forEach(en => hit(c, en, 12, api, '', 0.6));
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (p.fromPlayer || Math.hypot(p.x - c.x, p.z - c.z) > 0.75 * c.size + 0.2) continue;
      api.burst(p.x, 1.1, p.z, ev.colorHex, 6, 4, 0.25, 1);
      dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); sfx.metal();
    }
  }
  if (c.form === 'bollwerk' && live) {
    // Wand quer zur Wurfrichtung
    const fx = Math.sin(c.ang), fz = Math.cos(c.ang), half = 1.3 * c.size;
    const local = (x, z) => [(x - c.x) * fz - (z - c.z) * fx, (x - c.x) * fx + (z - c.z) * fz];
    state.enemies.forEach(en => {
      const [side, front] = local(en.x, en.z), min = en.r + 0.25;
      if (Math.abs(side) > half + en.r * 0.5 || Math.abs(front) > min) return;
      hit(c, en, 6, api, '', 1.5);
      if (fixed(en)) return;
      const push = (min - Math.abs(front)) * (front < 0 ? -1 : 1);
      en.x += fx * push; en.z += fz * push; en.kx = 0; en.kz = 0;
    });
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i], [side, front] = local(p.x, p.z);
      if (p.fromPlayer || Math.abs(side) > half || Math.abs(front) > 0.55) continue;
      dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); sfx.metal();
    }
  }
  if (c.form === 'trugbild') {
    if (c.live > 0 && !c.decoy) c.decoy = { x: c.x, z: c.z, h: c.mesh.position.y - flyY(c.form), vx: 0, vz: 0, angle: c.ang, swingId: player.swingId, perch: null };
    if (c.live > 0 && !state.decoy) state.decoy = c.decoy;
    if (state.decoy && state.decoy === c.decoy) { c.live -= dt; if (c.live <= 0) state.decoy = null; }
    c.mesh.visible = c.live > 0 || Math.floor(c.life * 4) % 2 === 0;
  }
  if (c.form === 'prisma') {
    c.mesh.rotation.y += dt * 3;
    state.transformers.forEach(tf => { if (Math.hypot(tf.x - c.x, tf.z - c.z) < 2.6) api.transformer(tf); });
  }
  if ((c.form === 'dolch' || c.form === 'zuendkern') && c.host) {
    if (!state.enemies.includes(c.host)) c.host = null;
    else { c.x = c.host.x; c.z = c.host.z; c.mesh.position.set(c.x, (c.host.h || 0) + 1.2, c.z); }
  }
}

// Einmalig beim Abheben
function release(c, api) {
  const ev = state.currentEval;
  if (state.decoy && state.decoy === c.decoy) state.decoy = null;
  c.cd.clear(); c.mesh.visible = true;
  const after = (en, dmg) => talent(ev.raw.t2, en, dmg * c.power * mult(), 0.5, api, c);
  const burstAt = (r, base, label) => { flash(c.x, c.z, r, ev.colorHex); near(c, r).forEach(en => { if (hit(c, en, base, api, label)) after(en, base); }); };
  if (c.form === 'dolch' && c.host && state.enemies.includes(c.host)) { brittle(c.host); if (hit(c, c.host, 25, api, 'AUFGERISSEN!')) after(c.host, 25); }
  if (c.form === 'zuendkern') { sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.55); api.burst(c.x, 1, c.z, ev.colorHex, 20, 9, 0.45, 3); burstAt(2.6 * c.size, 95, 'ZÜNDUNG!'); }
  if (c.form === 'anker') burstAt(1.4 * c.size, 60, 'SOG!');
  if (c.form === 'trugbild') burstAt(2 * c.size, 30, 'ZERPLATZT!');
  if (c.form === 'speer') c.hit.forEach(en => {
    if (!state.enemies.includes(en)) return;
    if (hit(c, en, 30, api, 'ZUG!')) after(en, 30);
    const d = Math.hypot(state.player.x - en.x, state.player.z - en.z) || 1;
    if (!fixed(en)) { en.kx = (state.player.x - en.x) / d * 20; en.kz = (state.player.z - en.z) / d * 20; }
  });
  c.host = null;
}

const RETURN = { cluster: [110, 'KIPP-PUNKT!'], prisma: [90, 'SCHNITT!'] };

export function updateConstruct(c, dt, api) {
  const { player, currentEval: ev } = state;
  c.cd.forEach((t, en) => c.cd.set(en, t - dt));
  if (c.returning) {
    if (!c.retSpeed) { release(c, api); c.retSpeed = 5; c.mesh.position.y = Math.max((player.h || 0) + 0.6, c.mesh.position.y); }
    const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz) || 1;
    c.retSpeed = Math.min(20, c.retSpeed + 18 * dt);
    const step = Math.min(d, c.retSpeed * dt);
    c.x += dx / d * step; c.z += dz / d * step; c.mesh.position.set(c.x, c.mesh.position.y, c.z);
    // Auf dem Rückweg: eigener Treffer (Cluster, Prisma) und die Nachwirkung des zweiten Talents
    near(c, 0.85).forEach(en => {
      if (c.hit.has(en) && c.form !== 'speer') return;
      if (c.form !== 'speer') c.hit.add(en);
      const [base, label] = RETURN[c.form] || [0, ''];
      if (base) { c.cd.delete(en); hit(c, en, base, api, label); }
      else if (c.cd.get(en) > 0) return;
      c.cd.set(en, 99);
      talent(ev.raw.t2, en, (base || 20) * c.power * mult(), 0.5, api, c);
    });
    if (d < 1.1) {
      dynamicGroup.remove(c.mesh); state.constructs.splice(state.constructs.indexOf(c), 1);
      player.pool = Math.min(poolCap(), player.pool + c.bound);
      api.returned();
      api.burst(player.x, 1.2, player.z, ev.colorHex, 5, 2.5, 0.25, 1);
    } else if (Math.random() < dt * 30) api.stream(c.x, c.mesh.position.y, c.z, ev.colorHex, 7);
    return;
  }
  if (c.stuck) hold(c, dt, api); else fly(c, dt, api);
  if (c.form === 'prisma') {
    const dist = Math.hypot(player.x - c.x, player.z - c.z), tense = dist > 11.5;
    if (tense) player.pool = Math.max(0, player.pool - (dist - 11.5) * 0.45 * dt * c.power);
    const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(player.x, 1.25, player.z), new THREE.Vector3(c.x, 1.25, c.z)]),
      new THREE.LineBasicMaterial({ color: tense ? 0xef4444 : 0xfbbf24 }));
    scene.add(thread); state.tetherLines.push(thread);
  }
}

// Leitpfosten: ein Schlag, der ihn erfasst, springt auf die Gegner daneben
export function relayHit(inArea, dmg, api) {
  state.constructs.forEach(c => {
    if (c.form !== 'pfosten' || c.returning || !c.stuck || c.life <= 0 || c.relayT > performance.now() || !inArea(c.x, c.z, 0.5)) return;
    c.relayT = performance.now() + 350;
    const targets = near(c, 4.5 * c.size);
    flash(c.x, c.z, 1.2, state.currentEval.colorHex);
    targets.forEach(en => {
      api.arc(c.x, 1.6, c.z, en.x, 1.2, en.z, state.currentEval.colorHex, 0.22);
      const out = dmg * 0.7 * c.power;
      api.damage(en, out, 'electric', 0, 0, true, 'GELEITET!');
      talent(state.currentEval.raw.t1, en, out, 1, api, c);
    });
    if (targets.length) sfx.electric();
  });
}

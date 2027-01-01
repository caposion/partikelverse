// Gegner als zerbrochene Partikelkörper: dunkle Hülle, rote Glut, und was sie zusammenhält, sind Partikel.
// Die festen Teile werden je Art einmal gebaut und verschmolzen, jeder Gegner bekommt nur eine Kopie
import { state } from '../state.js';
import { quality } from '../quality.js';
import { toon, flat, outline, ball, roundBox, setDetail } from './comicStyle.js';
import { makeParticle } from './particleForm.js';
import { bake } from './bake.js';
import { moodFor } from './weather.js';

const THREE = window.THREE;
const GLOW = 0xff4a2a, HOT = 0xffc27a, TAU = Math.PI * 2;

// Aussehen der Partikel: wie ein Charakter, nur mit festen Werten
export const ev = (t1, t2, tier, colorHex, accentHex) => ({ t1: { id: t1 }, t2: { id: t2 }, tier, colorHex, accentHex, form: null, raw: {}, state: null, bindType: '' });
// Umgebung: im Hafen Rost, auf der Brücke Wasser, im Asche-Viertel Ruß, im Riss Kristall
const PLACE = {
  none:  { dark: 0x2b2733, extra: 'metall' },
  storm: { dark: 0x24313f, extra: 'wasser' },
  ash:   { dark: 0x322722, extra: 'rauch' },
  rift:  { dark: 0x2a2448, extra: 'silikat' }
};
const place = () => PLACE[(state.story && moodFor(state.story.area)) || 'none'];

let sd = 3;
export const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };

// ---------- Werkzeuge ----------
// Kantige Scherbe
export function shard(w, h, d) {
  const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position, seen = {};
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000)).join(), j = seen[key] = seen[key] || [0, 0, 0].map(() => 0.78 + rnd() * 0.44);
    p.setXYZ(i, p.getX(i) * w * j[0], p.getY(i) * h * j[1], p.getZ(i) * d * j[2]);
  }
  g.computeVertexNormals();
  return g;
}
// Abgeschrägte Platte
export function plate(w, h, d, cut = 0.22) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, c = Math.min(w, h) * cut;
  [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c * 1.4], [x - c, y], [-x + c, y], [-x, y - c * 1.4], [-x, -y + c]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  g.translate(0, 0, -d / 2);
  return g;
}

// Bauplatz: Gruppen mit Namen, alle Maße in Körperkoordinaten (Füße bei 0, +z ist vorn)
export function site(scale) {
  const root = new THREE.Group(), pivots = [], origin = new Map(), bits = [];
  root.scale.set(...scale); origin.set(root, [0, 0, 0]);
  const mats = { dark: toon({ color: 0x2b2733 }), tint: toon({ color: 0xffffff }), glow: flat(GLOW), hot: flat(HOT) };
  mats.dark.userData.role = 'dark'; mats.tint.userData.role = 'tint';
  // Bewegliche Gruppe. below: verschwindet, sobald das Leben (oder eine andere Anzeige, gate) unter diesen Anteil fällt
  const group = (name, parent = root, x = 0, y = 0, z = 0, below = 0, gate = 'life') => {
    const g = new THREE.Group(), o = origin.get(parent);
    g.name = name; g.userData.below = below; g.userData.gate = gate; g.position.set(x - o[0], y - o[1], z - o[2]);
    origin.set(g, [x, y, z]); parent.add(g); pivots.push(g);
    return g;
  };
  const broken = (parent, below, gate) => { const o = origin.get(parent); return group(`break${pivots.length}`, parent, o[0], o[1], o[2], below, gate); };
  const add = (p, geo, mat, x, y, z, ink = 0.03) => {
    const m = new THREE.Mesh(geo, mats[mat] || mat), o = origin.get(p);
    m.position.set(x - o[0], y - o[1], z - o[2]); m.castShadow = true;
    p.add(ink ? outline(m, ink) : m);
    return m;
  };
  const bit = (p, role, i, size, x, y, z, more = {}) => { const o = origin.get(p); bits.push({ in: p.name, role, i, size, x: x - o[0], y: y - o[1], z: z - o[2], a: rnd() * TAU, ...more }); };
  return { root, mats, group, broken, add, bit, pivots, bits };
}

// ---------- Die vier Arten ----------
export const BUILD = {
  // Schwarm: Splitterklumpen auf vier Gliedern
  swarm() {
    const s = site([1.25, 1.25, 1.25]), { root, group, broken, add, bit } = s;
    const body = group('body', root, 0, 0.78, 0), b60 = broken(body, 0.6), b30 = broken(body, 0.3);
    add(body, ball(0.27, 1.1, 0.9, 1.3), 'glow', 0, 0.78, 0, 0); add(body, ball(0.13), 'hot', 0, 0.81, 0.33, 0);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, v = (i + 0.5) / 15 * 2 - 1, r = Math.sqrt(1 - v * v) * 0.42;
      if (Math.abs(a % TAU - 1.57) < 0.35 && Math.abs(v) < 0.4) continue;
      const m = add(i % 3 === 0 ? b60 : i % 3 === 1 ? b30 : body, shard(0.3, 0.5, 0.24), i % 4 === 1 ? 'tint' : 'dark', Math.cos(a) * r, 0.83 + v * 0.36, Math.sin(a) * r * 1.25 - 0.06, 0.025);
      m.rotation.set(-v * 0.9, Math.PI / 2 - a, 0.3);
    }
    for (let i = 0; i < 5; i++) add(i % 2 ? b60 : body, new THREE.ConeGeometry(0.08, 0.5, 4), i % 2 ? 'tint' : 'dark', i % 2 ? 0.14 : -0.14, 1.2, 0.18 - i * 0.14, 0.02).rotation.set(-0.5 - i * 0.12, 0, i % 2 ? -0.3 : 0.3);
    [-1, 1].forEach(q => {
      const side = q < 0 ? 'L' : 'R', arm = group('arm' + side, root, q * 0.38, 0.76, 0.24), gait = group('gait' + side, arm, q * 0.38, 0.76, 0.24), leg = group('leg' + side, root, q * 0.3, 0.55, -0.36);
      [[0.42, 0.72, 0.28, 0.9], [0.74, 0.5, 0.52, 0.5], [0.8, 0.2, 0.72, 0.2]].forEach(([x, y, z, t], i) => add(gait, shard(0.22, 0.46, 0.22), i === 1 ? 'tint' : 'dark', q * x, y, z, 0.022).rotation.set(0.5 - i * 0.3, 0, q * t));
      [[0, 0], [0.12, 0.05], [-0.12, 0.02]].forEach(([o, z]) => { add(gait, new THREE.ConeGeometry(0.05, 0.3, 4), flat(0xe9dccb), q * 0.8 + o, 0.07, 0.95 + z, 0.015).rotation.x = 1.5; });
      add(gait, ball(0.06), 'glow', q * 0.6, 0.62, 0.4, 0);
      add(leg, shard(0.2, 0.55, 0.22), 'dark', q * 0.34, 0.32, -0.42, 0.022).rotation.set(-0.5, 0, q * 0.35);
    });
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.45 + rnd() * 0.4; bit(body, 'drift', i, 1.1, Math.cos(a) * r, 0.55 + rnd() * 0.95, Math.sin(a) * r - 0.1); }
    return s;
  },

  // Panzer: dicke Platten über einem glühenden Kern
  tank() {
    const s = site([0.78, 1, 0.84]), { root, group, broken, add, bit } = s;
    const body = group('body'), b75 = broken(body, 0.75), b50 = broken(body, 0.5), b25 = broken(body, 0.25);
    add(body, ball(0.5, 1.05, 1.15, 0.8), 'glow', 0, 1.5, 0, 0); add(body, ball(0.2), 'hot', 0, 1.5, 0.4, 0); add(body, ball(0.3, 1.1, 0.7, 0.8), 'glow', 0, 0.98, 0, 0);
    const P = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, plate(w, h, d), mat, x, y, z, 0.035).rotation.set(rx, ry, rz);
    P(b75, 0.56, 0.62, 0.16, 'tint', -0.35, 1.8, 0.42, -0.25, -0.35, 0.06); P(b25, 0.56, 0.62, 0.16, 'tint', 0.35, 1.8, 0.42, -0.25, 0.35, -0.06);
    P(b50, 0.5, 0.46, 0.14, 'dark', -0.31, 1.15, 0.42, 0.2, -0.35, -0.08); P(b25, 0.5, 0.46, 0.14, 'dark', 0.31, 1.15, 0.42, 0.2, 0.35, 0.08);
    P(body, 1.1, 0.95, 0.16, 'dark', 0, 1.65, -0.46, 0.1, 0, 0); P(b50, 0.5, 0.7, 0.14, 'dark', -0.62, 1.4, 0, 0, -1.57, 0); P(body, 0.5, 0.7, 0.14, 'dark', 0.62, 1.4, 0, 0, 1.57, 0);
    P(body, 0.62, 0.36, 0.14, 'dark', 0, 0.84, 0.3, 0.1, 0, 0); P(b50, 0.9, 0.24, 0.12, 'tint', 0, 2.08, 0.34, -0.5, 0, 0);
    add(body, roundBox(0.42, 0.4, 0.4, 0.07), 'dark', 0, 2.26, 0.12, 0.03); add(body, new THREE.BoxGeometry(0.34, 0.07, 0.05), 'hot', 0, 2.28, 0.33, 0);
    [-1, 1].forEach(q => {
      const side = q < 0 ? 'L' : 'R', arm = group('arm' + side, root, q * 0.86, 1.92, 0), loose = broken(arm, q < 0 ? 0.6 : 0.3), leg = group('leg' + side, root, q * 0.32, 0.92, 0);
      add(arm, ball(0.25), 'glow', q * 0.82, 1.9, 0, 0);
      add(loose, plate(0.72, 0.72, 0.46, 0.3), 'tint', q * 0.9, 2.02, 0, 0.045).rotation.z = -q * 0.45; add(loose, plate(0.5, 0.5, 0.5, 0.3), 'dark', q * 1.08, 1.78, 0, 0.035).rotation.z = -q * 0.8;
      add(arm, ball(0.16, 1, 1.8, 1), 'glow', q * 0.98, 1.42, 0.06, 0);
      add(arm, plate(0.3, 0.42, 0.32), 'dark', q * 1.02, 1.42, 0.08, 0.03).rotation.set(-0.2, 0, q * 0.1);
      add(arm, roundBox(0.52, 0.66, 0.56, 0.09), 'dark', q * 1.08, 0.86, 0.28, 0.045).rotation.x = -0.25; add(loose, plate(0.5, 0.46, 0.12), 'tint', q * 1.08, 0.94, 0.62, 0.03).rotation.x = -0.25;
      [0, 1, 2].forEach(i => add(arm, new THREE.BoxGeometry(0.1, 0.16, 0.06), 'glow', q * 1.08 + (i - 1) * 0.15, 0.6, 0.62, 0));
      add(leg, ball(0.17, 1, 1.5, 1), 'glow', q * 0.32, 0.66, 0, 0);
      add(leg, plate(0.42, 0.42, 0.4), 'dark', q * 0.33, 0.7, 0.02, 0.035); add(leg, plate(0.48, 0.42, 0.5, 0.18), 'tint', q * 0.34, 0.27, 0.06, 0.035);
    });
    // Aus den Lücken steigt Glut: je weniger Platten, desto mehr
    for (let i = 0; i < 26; i++) bit(body, 'leak', i, 0.95 + (i % 3) * 0.15, (i % 3 === 0 ? 0.5 : -0.5) * rnd(), 1.15 + rnd() * 0.8, 0.35 + rnd() * 0.25, { at: 1 - (i + 1) / 26 * 0.95 });
    return s;
  },

  // Schütze: Oberkörper aus schwebenden Tropfen, ein Auge statt Kopf
  shooter() {
    const s = site([1, 1, 1]), { root, group, broken, add, bit } = s;
    const body = group('body'), b65 = broken(body, 0.65), b35 = broken(body, 0.35);
    for (let i = 0; i < 4; i++) [-1, 1].forEach(q => add(q < 0 ? (i > 1 ? b65 : b35) : i > 2 ? b35 : body, new THREE.TorusGeometry(0.34 - i * 0.035, 0.05, 5, 10, 2.1), i % 2 ? 'tint' : 'dark', 0, 1.78 - i * 0.17, 0, 0.022).rotation.set(Math.PI / 2, 0, q > 0 ? -1.4 : Math.PI - 0.7));
    add(body, shard(0.16, 0.9, 0.16), 'dark', 0, 1.5, -0.3, 0.025); add(body, ball(0.17), 'glow', 0, 1.55, 0, 0);
    const eye = group('eye', body, 0, 2.32, 0.08), orbit = group('orbit', eye, 0, 2.32, 0.08);
    add(eye, ball(0.2), flat(0x0b1018), 0, 2.32, 0.08, 0.02); add(eye, ball(0.11), 'glow', 0, 2.32, 0.21, 0); add(eye, ball(0.045), flat(0xffffff), 0.03, 2.35, 0.31, 0);
    add(orbit, new THREE.TorusGeometry(0.32, 0.045, 6, 20, 4.9), 'dark', 0, 2.32, 0.08, 0.018).rotation.set(0.25, 0.3, 0.6);
    add(orbit, new THREE.TorusGeometry(0.4, 0.028, 5, 20, 3.6), flat(0x8be9ff), 0, 2.32, 0.08, 0).rotation.set(1.2, 0.3, 0);
    [-1, 1].forEach(q => {
      const side = q < 0 ? 'L' : 'R', arm = group('arm' + side, root, q * 0.5, 1.88, 0);
      add(q < 0 ? broken(arm, 0.5) : arm, shard(0.5, 0.3, 0.4), 'tint', q * 0.48, 1.93, -0.02, 0.03).rotation.z = -q * 0.35;
      // Der schwache Arm verliert seine Tropfen zuerst
      for (let i = 0; i < 6; i++) { const u = i / 5; bit(arm, 'arm', i, 1.9 - u * 0.4, q * (0.55 + u * 0.2), 1.85 - u * 0.45, 0.05 + u * 0.55, { at: q < 0 ? 0.3 + u * 0.35 : 0 }); }
    });
    const gun = group('gun', body, 0.78, 1.38, 0.78);
    add(gun, ball(0.17), 'glow', 0.78, 1.38, 0.78, 0); add(gun, ball(0.09), flat(0xfff0d8), 0.78, 1.38, 0.9, 0);
    for (let i = 0; i < 9; i++) bit(body, 'shot', i, 0.95, 0.78, 1.38, 0.78);
    for (let i = 0; i < 34; i++) bit(body, 'tail', i, 1.9 - i / 34 * 0.6, 0, 0, 0, { u: i / 34, at: 1 - (i + 1) / 34 * 0.95 });
    for (let i = 0; i < 6; i++) bit(body, 'rest', i, 1.5, (rnd() - 0.5) * 0.44, 1.25 + rnd() * 0.45, (rnd() - 0.3) * 0.4, { at: 0.2 + i * 0.12 });
    return s;
  },

  // Geist: leerer Umriss aus Fäden
  ghost() {
    const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, inkM = flat(0x140b22), thread = flat(0xa855f7), pale = flat(0xeec6ff);
    const body = group('body'), b70 = broken(body, 0.7), b45 = broken(body, 0.45), b20 = broken(body, 0.2);
    const line = (p, pts, r, mat, n) => { const c = new THREE.CatmullRomCurve3(pts); add(p, new THREE.TubeGeometry(c, n, r * 1.65, 4), inkM, 0, 0, -0.02, 0); add(p, new THREE.TubeGeometry(c, n, r, 4), mat, 0, 0, 0.03, 0); };
    const prof = [[0.66, 0.15], [0.52, 0.5], [0.42, 0.95], [0.46, 1.35], [0.58, 1.66], [0.42, 1.86], [0.28, 2.0], [0.34, 2.24], [0.27, 2.48], [0.05, 2.62]];
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * TAU + 0.14;
      if (Math.sin(a) > 0.82) continue;
      const pts = prof.slice(Math.floor(rnd() * 2)).map(([r, y], k) => new THREE.Vector3(Math.cos(a + k * 0.07) * r, y, Math.sin(a + k * 0.07) * r * 0.72));
      line([b70, body, b45, b20][i % 4], pts, 0.034, i % 3 ? thread : pale, 15);
    }
    add(body, new THREE.TorusGeometry(0.29, 0.045, 6, 20, 4.2), pale, 0, 2.27, 0.17, 0).rotation.z = -0.53;
    add(body, ball(0.25, 1, 1.1, 0.5), flat(0x0a0612), 0, 2.27, 0.02, 0);
    [-1, 1].forEach(q => { add(body, ball(0.07, 1.5, 0.65, 0.6), 'glow', q * 0.11, 2.27, 0.2, 0).rotation.z = q * 0.35; });
    [-1, 1].forEach(q => {
      const arm = group(q < 0 ? 'armL' : 'armR', root, q * 0.5, 1.66, 0), part = q < 0 ? broken(arm, 0.5) : arm;
      for (let k = 0; k < 4; k++) { const o = (k - 1.5) * 0.07; line(part, [[0.5, 1.66 + o, 0], [0.82, 1.5 + o, 0.16], [0.88 + o, 1.15, 0.5], [0.82 + o * 2.6, 0.92, 0.85]].map(([x, y, z]) => new THREE.Vector3(q * x - q * 0.0, y, z)), 0.034, k % 2 ? thread : pale, 10); }
    });
    for (let i = 0; i < 20; i++) bit(body, 'haze', i, 1.1, 0, 0.3 + rnd() * 1.9, 0, { r: 0.55 + rnd() * 0.4 });
    return s;
  }
};
export const LOOK = {
  swarm:   { tint: 0x8f2438, bits: p => ev('feuer', p.extra, 'low', GLOW, 0xf43f5e), flesh: ev('silikat', 'silikat', 'mid', 0x8f2438, 0x3a3446) },
  tank:    { tint: 0xb02a45, bits: p => ev('feuer', p.extra, 'mid', GLOW, 0xfb7185), flesh: ev('metall', 'metall', 'high', 0xb02a45, 0x3a3446) },
  shooter: { tint: 0x1d6b8f, bits: p => ev('wasser', p.extra === 'wasser' ? 'akustik' : p.extra, 'mid', 0x22b8e6, 0x8be9ff), flesh: ev('wasser', 'wasser', 'mid', 0x22b8e6, 0x8be9ff) },
  ghost:   { tint: 0x6d3fb0, bits: p => ev('signal', p.extra === 'metall' ? 'akustik' : p.extra, 'mid', 0xb36bff, 0xf0a6ff), flesh: ev('signal', 'akustik', 'mid', 0xb36bff, 0xf0a6ff) }
};
const SHOT = ev('wasser', 'wasser', 'mid', GLOW, HOT);

// ---------- Vorlage und Kopie ----------
const templates = {};
function template(kind) {
  if (templates[kind]) return templates[kind];
  sd = 3; setDetail(0.65);
  const s = BUILD[kind]();
  setDetail(1);
  // Jede schattierte Fläche bekommt je Gegner eine eigene Kopie, damit nur der Getroffene aufleuchtet
  s.root.traverse(o => { const m = o.material; if (m && m.type === 'MeshToonMaterial' && !m.userData.role) m.userData.role = m.uuid; });
  bake(s.root, s.pivots);
  s.root.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
  return (templates[kind] = s);
}

export const enemyKind = (type, small) => (type === 'breaker' ? (small ? 'swarm' : 'tank') : type === 'fluid' ? 'shooter' : type === 'ghost' ? 'ghost' : null);

export function buildEnemyBody(kind) {
  const tpl = template(kind), look = LOOK[kind], here = place(), g = new THREE.Group(), body = tpl.root.clone(true), parts = {}, breaks = [], mats = {};
  g.add(body); g.scale.setScalar(look.scale || (kind === 'swarm' || kind === 'tank' ? 1.15 : 1));
  body.traverse(o => {
    if (o.name) parts[o.name] = o;
    if (o.userData.below) breaks.push(o);
    const role = o.material?.userData?.role;
    if (role && !o.userData.gone) o.material = mats[role] = mats[role] || o.material.clone();
  });
  mats.dark?.color.setHex(look.dark || here.dark); mats.tint?.color.setHex(look.tint);
  const part = name => parts[name] || (parts[name] = new THREE.Group());

  // Partikel: auf schwachen Geräten weniger
  const own = look.bits(here), bits = tpl.bits.filter((b, n) => quality.bits >= 1 || Math.floor((n + 1) * quality.bits) > Math.floor(n * quality.bits)).map(b => {
    const m = makeParticle(b.role === 'shot' ? SHOT : look.sets?.[b.set] || own, b.i, b.size);
    m.position.set(b.x, b.y, b.z); part(b.in).add(m);
    return { ...b, m, base: [m.scale.x, m.scale.y, m.scale.z], alpha: m.material.opacity };
  });
  const sized = (b, k) => b.m.scale.set(b.base[0] * k, b.base[1] * k, b.base[2] * k);

  let t = rnd() * 9, charge = 0, blur = 0, life = 1, first = true;
  const gates = { life: 1, open: 1, seals: 1 };
  const throwOff = (count, x, y, z, speed) => {
    for (let i = 0; i < count; i++) {
      const m = makeParticle(look.flesh, i, 1.3 + (i % 3) * 0.4), a = i * 2.4 + t, sp = speed * (0.5 + (i % 4) * 0.25);
      m.position.set(x, y, z); g.parent?.add(m);
      state.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: 2.5 + (i % 3), vz: Math.sin(a) * sp, life: 0.8, maxLife: 0.8, grav: 13, grow: 0, spin: 9, alpha: 1 });
    }
  };

  // Jedes Bild: Leben am Körper zeigen und die Partikel bewegen
  function tick(en, dt) {
    t += dt;
    life = gates.life = Math.max(0, en.hp / en.maxHp);
    look.gates?.(en, gates);
    breaks.forEach(b => {
      const shown = gates[b.userData.gate || 'life'] >= b.userData.below;
      if (b.visible && !shown) { b.visible = false; if (!first) throwOff(look.spill ?? (kind === 'tank' ? 7 : 5), en.x, (en.h || 0) + 1.4 * g.scale.y, en.z, 5); }
      else if (!b.visible && shown) b.visible = true;
    });
    first = false;
    const k = en.ai === 'windup' ? 1 - Math.max(0, en.t) / (en.windupMax || 1) : 0;
    charge += (k - charge) * Math.min(1, dt * 16);
    // Der Geist löst sich beim Wegspringen auf und setzt sich wieder zusammen
    if (kind === 'ghost' && Math.hypot(en.kx, en.kz) > 9) blur = 1;
    blur = Math.max(0, blur - dt * 3);

    if (kind === 'swarm') {
      // Pfoten nur anheben, nie in den Boden drücken
      part('gaitL').rotation.x = -Math.max(0, Math.sin(en.animTime)) * 0.5; part('gaitR').rotation.x = -Math.max(0, -Math.sin(en.animTime)) * 0.5;
      part('body').position.y = 0.78 + Math.abs(Math.sin(en.animTime)) * 0.06;
    } else if (kind === 'tank') part('body').position.y = Math.abs(Math.sin(en.animTime)) * 0.04;
    else if (kind === 'shooter') {
      body.position.y = Math.sin(t * 2.2) * 0.07;
      part('orbit').rotation.z = t * 2.2; part('eye').rotation.y = Math.sin(t * 1.3) * 0.25 * (1 - charge);
      part('gun').scale.setScalar(0.25 + charge * 1.1);
    } else if (look.move) look.move({ part, body, t, dt, en, charge });
    else if (kind === 'ghost') {
      const thin = 1 - blur * 0.85;
      body.scale.set(thin, 1 + blur * 0.35, thin); part('body').rotation.y = Math.sin(t * 1.4) * 0.16;
      part('armL').rotation.z = Math.sin(t * 1.9) * 0.1; part('armR').rotation.z = -Math.sin(t * 1.9 + 1) * 0.1;
    }

    bits.forEach((b, n) => {
      const p = b.m.position, level = gates[b.gate || 'life'], on = b.at === undefined || (b.role === 'leak' ? level <= b.at : level >= b.at);
      b.m.visible = on;
      if (!on) return;
      if (b.role === 'drift') p.set(b.x + Math.sin(t * 2 + b.a) * 0.12, b.y + Math.sin(t * 3 + n) * 0.1, b.z + Math.cos(t * 1.7 + b.a) * 0.12);
      else if (b.role === 'leak') {
        const u = (t * 0.7 + b.a / TAU) % 1;
        p.set(b.x + Math.sin(b.a + t) * 0.1 * u, b.y + u * 0.9, b.z + u * 0.35); sized(b, Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI));
      } else if (b.role === 'tail') {
        const a = b.u * 14 - t * 3.2, r = 0.44 * (1 - b.u) ** 0.8 + 0.05;
        p.set(Math.cos(a) * r, 1.15 - b.u * 0.95, Math.sin(a) * r);
      } else if (b.role === 'shot') {
        // Vor dem Schuss ziehen sich die Tropfen im Arm zusammen
        const a = n * 0.7 + t * (3 + charge * 9), r = charge > 0.03 ? 0.75 - charge * 0.5 : 0.24;
        p.set(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, b.z + Math.sin(a * 0.7) * 0.12); sized(b, 0.55 + charge * 0.6);
      } else if (b.role === 'haze') {
        const a = b.a + t * 0.8, r = b.r * (1 + blur * 1.6 + (1 - life) * 0.5);
        p.set(Math.cos(a) * r, b.y + Math.sin(t * 1.5 + n) * 0.12, Math.sin(a) * r * 0.75);
      } else if (b.role === 'fix') return;
      else p.set(b.x + Math.sin(t * 2.3 + n) * 0.03, b.y + Math.sin(t * 2.9 + n * 1.7) * 0.04, b.z);
    });
  }

  // Tod: der Körper zerfällt in das, woraus er besteht. Splitter vom Schwarm kriechen noch kurz weiter
  function shatter(addEffect) {
    const { x, y, z } = g.position, count = Math.round((kind === 'swarm' ? 8 : look.scale ? 40 : 20) * Math.max(0.5, quality.bits));
    for (let i = 0; i < count; i++) {
      const inner = i % 3 === 2, m = makeParticle(inner ? own : look.flesh, i, 1.4 + (i % 4) * 0.3), b = [m.scale.x, m.scale.y, m.scale.z], a = i * 2.4, out = (0.9 + (i % 5) * 0.35) * (look.scale ? 1.5 : 1), crawl = kind === 'swarm';
      const h = (0.3 + (i % 6) * 0.35) * g.scale.y, jump = crawl ? 0.5 : 1.2 + (i % 3) * 0.5, time = crawl ? 1.3 : 0.75 + (i % 4) * 0.12;
      m.position.set(x, y + h, z);
      addEffect(m, time, (k, dt) => {
        const fly = Math.min(1, k * (crawl ? 3 : 1.3)), d = out * fly + (crawl ? Math.max(0, k - 0.33) * 0.9 + Math.abs(Math.sin(k * 22)) * 0.06 : 0);
        m.position.set(x + Math.cos(a) * d, y + Math.max(0.1, h + jump * 4 * fly * (1 - fly) - h * fly * fly), z + Math.sin(a) * d);
        if (fly < 1) m.rotation.z += dt * 10;
        const s = k > 0.75 ? (1 - k) * 4 : 1; m.scale.set(b[0] * s, b[1] * s, b[2] * s);
      }, false);
    }
  }

  // Aufleuchten beim Treffer trifft die ganze Hülle
  const shell = Object.values(mats);
  const torsoMat = { emissive: { setHex: h => shell.forEach(m => m.emissive?.setHex(h)) }, set emissiveIntensity(v) { shell.forEach(m => { m.emissiveIntensity = v; }); } };
  return {
    skinTitle: '', group: g, legL: part('legL'), legR: part('legR'), armL: part('armL'), armR: part('armR'), torsoMat,
    part, mats, bits, tick, shatter, spark: own.colorHex, low: look.low ?? (kind === 'swarm' ? 0.72 : 0), shadow: look.shadow, applyMarkVisuals: () => {}
  };
}

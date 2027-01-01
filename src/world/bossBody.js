// Die sechs Bosse im Stil der Partikel-Gegner. Was an ihnen zerbricht, zeigt ihre Regel:
// gate 'open' = Panzer oder Klammern offen, 'seals' = Siegel am Arm, 'life' = Leben
import { BUILD, LOOK, site, shard, plate, ev, rnd, buildEnemyBody } from './enemyBody.js';
import { toon, flat, ball, roundBox, lathe } from './comicStyle.js';
const THREE = window.THREE, TAU = Math.PI * 2, GLOW = 0xff4a2a, HOT = 0xffc27a;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (pts, r, n = 20, tension) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', tension ?? 0.5), n, r, 5);
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tor = (r, t, a = TAU, n = 24) => new THREE.TorusGeometry(r, t, 6, n, a);

// 5 · Schleusen-Wächter: Mensch und Tor sind verwachsen
BUILD.waechter = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), front = broken(body, 0.5, 'open');
  const steel = toon({ color: 0x4f6272 }), rust = toon({ color: 0x9a5a34 }), yel = toon({ color: 0xe0a526 });
  // Rumpf: Glut, davor zwei Torflügel mit Handrad
  add(body, ball(0.46, 1, 1.25, 0.75), 'glow', 0, 1.5, 0, 0); add(body, ball(0.2), 'hot', 0, 1.55, 0.3, 0); add(body, plate(1.0, 1.15, 0.2), 'dark', 0, 1.55, -0.34, 0.04);
  [-1, 1].forEach(q => { add(front, plate(0.5, 1.1, 0.16, 0.12), steel, q * 0.27, 1.55, 0.4, 0.04).rotation.y = q * 0.22; [0, 1, 2].forEach(i => add(front, box(0.4, 0.06, 0.06), rust, q * 0.28, 1.2 + i * 0.34, 0.51, 0.012)); });
  add(front, tor(0.24, 0.045), yel, 0, 1.56, 0.6, 0.02); [0, 1, 2].forEach(i => { add(front, box(0.46, 0.05, 0.05), yel, 0, 1.56, 0.6, 0.012).rotation.z = i * 1.047; }); add(front, ball(0.07), rust, 0, 1.56, 0.62, 0.015);
  add(body, plate(0.8, 0.4, 0.5), 'dark', 0, 0.9, 0, 0.04);
  // Torrahmen wächst aus dem Rücken
  add(body, box(0.26, 2.9, 0.26), steel, 0.72, 1.75, -0.48, 0.045); add(body, box(0.26, 1.7, 0.26), steel, -0.72, 2.0, -0.48, 0.045); add(body, box(2.0, 0.28, 0.3), steel, 0, 3.0, -0.48, 0.045);
  for (let i = 0; i < 6; i++) add(body, box(0.16, 0.3, 0.02), i % 2 ? yel : flat(0x1a1a20), -0.8 + i * 0.32, 3.0, -0.32, 0).rotation.z = 0.5;
  add(body, roundBox(0.42, 0.46, 0.42, 0.08), 'dark', 0, 2.38, 0.08, 0.035); add(body, box(0.3, 0.06, 0.05), 'hot', 0, 2.4, 0.3, 0); add(body, plate(0.54, 0.16, 0.5), rust, 0, 2.64, 0.06, 0.03);
  // Linker Arm: ein ganzer Schleusenflügel
  const L = group('armL', root, -0.72, 2.0, 0); add(L, ball(0.26), 'glow', -0.72, 2.0, 0, 0); add(L, plate(0.52, 0.5, 0.5, 0.3), rust, -0.78, 2.12, 0, 0.04);
  add(L, box(0.2, 0.9, 0.22), 'dark', -0.9, 1.55, 0.2, 0.03);
  add(L, box(1.05, 2.3, 0.18), steel, -1.05, 1.28, 0.62, 0.05); [0.45, 1.0, 1.55, 2.1].forEach(y => add(L, box(1.08, 0.12, 0.1), rust, -1.05, y, 0.75, 0.02)); [-1.42, -0.68].forEach(x => add(L, box(0.1, 2.3, 0.1), rust, x, 1.28, 0.75, 0.02));
  for (let i = 0; i < 5; i++) add(L, box(0.15, 0.2, 0.03), i % 2 ? flat(0x1a1a20) : yel, -1.45 + i * 0.2, 0.25, 0.74, 0).rotation.z = 0.5;
  // Rechter Arm: Rammfaust
  const R = group('armR', root, 0.72, 2.0, 0); add(R, ball(0.26), 'glow', 0.72, 2.0, 0, 0); add(R, plate(0.6, 0.56, 0.5, 0.3), rust, 0.8, 2.12, 0, 0.04); add(R, cyl(0.16, 0.2, 0.7), 'dark', 0.95, 1.5, 0.1, 0.03); add(R, cyl(0.34, 0.4, 0.75, 8), steel, 1.0, 0.95, 0.36, 0.045).rotation.x = 0.5; add(R, cyl(0.42, 0.42, 0.14, 8), yel, 1.0, 0.76, 0.26, 0.03).rotation.x = 0.5; add(R, ball(0.26, 1, 0.6, 1), 'glow', 1.0, 0.6, 0.17, 0);
  [-1, 1].forEach(q => { const l = group(q < 0 ? 'legL' : 'legR', root, q * 0.3, 0.9, 0); add(l, plate(0.38, 0.5, 0.4), 'dark', q * 0.32, 0.66, 0, 0.035); add(l, plate(0.48, 0.42, 0.6, 0.16), steel, q * 0.34, 0.24, 0.06, 0.04); });
  for (let i = 0; i < 26; i++) { const k = i / 26; bit(body, 'rest', i, 1.0, -1.5 + k * 2.6, 0.15 + rnd() * 2.6, 0.5 + rnd() * 0.45); }
  for (let i = 0; i < 26; i++) bit(body, 'leak', i, 1.2, (rnd() - 0.5) * 0.7, 1.1 + rnd() * 0.8, 0.4, { at: 0.5, gate: 'open', set: 'hot' });
  return s;
};
LOOK.waechter = { spill: 0, shadow: 0.95, gates: (en, g) => { g.open = en.ai === 'stunned' ? 0 : 1; }, move: ({ part, en }) => { part('body').position.y = Math.abs(Math.sin(en.animTime)) * 0.05; }, scale: 1.3, tint: 0x9a5a34, dark: 0x2a3440, bits: () => ev('wasser', 'metall', 'mid', 0x49c8f0, 0xb98a5a), flesh: ev('metall', 'metall', 'high', 0x4f6272, 0x9a5a34), sets: { hot: ev('feuer', 'feuer', 'mid', GLOW, HOT) } };

// 10 · Kals Nachhall: nur Strom, keine Hülle
BUILD.nachhall = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), half = broken(body, 0.55), core = flat(0xf2feff), cy = flat(0x22d3ee), deep = flat(0x0b5c86);
  const zig = (p, a, b, n, amp, r) => { const pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, j = i && i < n ? amp : 0; return [a[0] + (b[0] - a[0]) * k + (rnd() - 0.5) * j, a[1] + (b[1] - a[1]) * k + (rnd() - 0.5) * j, a[2] + (b[2] - a[2]) * k + (rnd() - 0.5) * j]; }); add(p, tube(pts, r * 2.1, n * 5, 0.05), deep, 0, 0, -0.03, 0); add(p, tube(pts, r * 1.35, n * 5, 0.05), cy, 0, 0, 0, 0); add(p, tube(pts, r * 0.6, n * 5, 0.05), core, 0, 0, 0.035, 0); return pts; };
  const bolts = (p, pts, size, set) => pts.forEach((q, i) => bit(p, 'rest', i, size, q[0], q[1], q[2], set));
  const L = group('armL', body, -0.42, 1.85, 0), R = group('armR', body, 0.42, 1.85, 0), la = broken(L, 0.55);
  [[0, 0.15, 7], [0.12, 0.2, 6], [-0.12, 0.2, 6]].forEach(([x, a, n]) => bolts(body, zig(body, [x * 1.6, 2.0, 0], [x * 0.9, 1.02, 0], n, a, 0.035), 1.1));
  zig(body, [-0.44, 1.88, 0], [0.44, 1.88, 0], 6, 0.12, 0.04); zig(half, [-0.3, 1.5, 0.08], [0.3, 1.45, 0.08], 5, 0.14, 0.03); zig(body, [-0.24, 1.05, 0], [0.24, 1.05, 0], 4, 0.08, 0.035);
  bolts(la, zig(la, [-0.44, 1.86, 0], [-0.78, 1.2, 0.2], 5, 0.14, 0.038), 1.2); bolts(la, zig(la, [-0.78, 1.2, 0.2], [-0.7, 0.72, 0.6], 4, 0.14, 0.032), 1.1);
  bolts(R, zig(R, [0.44, 1.86, 0], [0.84, 1.35, 0.25], 5, 0.14, 0.04), 1.2); bolts(R, zig(R, [0.84, 1.35, 0.25], [0.86, 1.05, 0.85], 4, 0.14, 0.036), 1.2);
  [-1, 1].forEach(q => { const l = group(q < 0 ? 'legL' : 'legR', root, q * 0.2, 1.05, 0); bolts(l, zig(l, [q * 0.2, 1.05, 0], [q * 0.3, 0.55, 0.1], 4, 0.14, 0.038), 1.1); bolts(l, zig(l, [q * 0.3, 0.55, 0.1], [q * 0.28, 0.06, 0], 4, 0.12, 0.032), 1.0); });
  // Kopf: Lichtkugel in zerrissenen Ringen
  add(body, ball(0.16), core, 0, 2.3, 0, 0); add(body, ball(0.2), flat(0x67e8f9, 0.45), 0, 2.3, 0, 0); [[0.27, 0.4, 0.3, 4.4], [0.33, 1.2, -0.5, 3.4], [0.3, -0.7, 0.9, 2.8]].forEach(([r, x, y, a]) => add(body, tor(r, 0.022, a), cy, 0, 2.3, 0, 0).rotation.set(x, y, a));
  add(body, ball(0.13), core, 0, 1.6, 0.05, 0);
  for (let i = 0; i < 26; i++) { bit(body, 'haze', i, 1.25, 0, 0.3 + rnd() * 2.2, 0, { r: 0.55 + rnd() * 0.5 }); }
  return s;
};
LOOK.nachhall = { spill: 6, move: ({ body, t }) => { const jolt = Math.sin(Math.floor(t * 16) * 12.9); body.position.set(jolt * 0.025, Math.abs(Math.sin(t * 2)) * 0.05, 0); body.scale.x = 1 + jolt * 0.03; }, scale: 1.38, tint: 0x22d3ee, bits: () => { const e = ev('blitz', 'blitz', 'mid', 0x22d3ee, 0xe6fdff); e.bindType = 'Plasma'; return e; }, flesh: ev('blitz', 'blitz', 'mid', 0x22d3ee, 0xffffff) };

// 15 · Brücken-Riegel: liegender Bolzen auf vier Ankern
BUILD.riegel = () => {
  const s = site([0.84, 1, 0.9]), { root, group, broken, add, bit } = s, body = group('body'), clamp = broken(body, 0.5, 'open'), steel = toon({ color: 0x56677a }), yel = toon({ color: 0xe0a526 }), cy = flat(0x67e8f9), rust = toon({ color: 0x8a5233 });
  const lie = (p, a, b, h, mat, x, n = 10, ink = 0.05) => { add(p, cyl(a, b, h, n), mat, x, 1.55, 0, ink).rotation.z = Math.PI / 2; };
  lie(body, 0.3, 0.3, 4.6, 'dark', 0, 8); add(body, ball(0.5, 1.15, 1, 1), cy, 0, 1.55, 0, 0); add(body, ball(0.3), flat(0xf2feff), 0, 1.55, 0.3, 0);
  [-1, 1].forEach(q => { lie(body, 0.62, 0.62, 1.15, steel, q * 1.35, 8, 0.06); lie(body, 0.72, 0.72, 0.2, yel, q * 0.84, 8, 0.04); lie(body, 0.72, 0.72, 0.2, yel, q * 1.9, 8, 0.04); lie(body, q > 0 ? 0.3 : 0.56, q > 0 ? 0.56 : 0.3, 0.5, 'dark', q * 2.25, 8, 0.05);
    for (let i = 0; i < 4; i++) add(body, ball(0.07), rust, q * 1.35, 1.55 + Math.cos(i * 0.9 - 0.5) * 0.62, Math.sin(i * 0.9 - 0.3) * 0.62, 0.015); });
  // Klammern halten den Kern zu
  [-0.42, 0, 0.42].forEach((x, i) => { add(clamp, tor(0.66, 0.1, 4.6), i === 1 ? rust : steel, x, 1.55, 0, 0.035).rotation.set(0, Math.PI / 2, 0.5); });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    const g = group(['legL', 'legR', 'armL', 'armR'][(a > 0 ? 1 : 0) + (b > 0 ? 2 : 0)], root, a * 1.35, 1.2, b * 0.3);
    const m = add(g, box(0.28, 1.5, 0.3), 'dark', a * 1.6, 0.72, b * 0.78, 0.045); m.rotation.set(-b * 0.55, 0, a * 0.3); add(g, plate(0.7, 0.24, 0.62, 0.3), steel, a * 1.84, 0.13, b * 1.15, 0.045); add(g, new THREE.ConeGeometry(0.16, 0.42, 5), rust, a * 1.84, 0.4, b * 1.2, 0.025);
    for (let i = 0; i < 9; i++) { const k = i / 8; bit(body, 'fix', i * 3, 1.7, a * (0.55 + k * 1.3), 1.75 - k * 1.3 + Math.sin(k * Math.PI) * 0.35, b * (0.5 + k * 0.75), {}); }
  });
  for (let i = 0; i < 22; i++) bit(body, 'leak', i, 1.5, (rnd() - 0.5) * 1.1, 1.3 + rnd() * 0.6, 0.45, { at: 0.5, gate: 'open', set: 'hot' });
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; bit(body, 'rest', i * 3 + 2, 1.5, Math.cos(a) * 0.3, 1.55 + Math.sin(a) * 0.9, Math.cos(a) * 0.9); }
  return s;
};
LOOK.riegel = { scale: 1.06, low: 0.7, shadow: 1.5, spill: 14, gates: (en, g) => { g.open = !en.boss?.anchors || en.boss.anchors.some(a => a.hp > 0) ? 1 : 0; }, move: () => {}, tint: 0xe0a526, dark: 0x252c36, bits: () => ev('metall', 'blitz', 'mid', 0xaab8c8, 0x67e8f9), flesh: ev('metall', 'metall', 'high', 0x56677a, 0xe0a526), sets: { hot: ev('blitz', 'blitz', 'mid', 0x67e8f9, 0xffffff) } };

// 20 · Brücken-Kommandant: fast noch ein Mensch
BUILD.kommandant = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), coatL = broken(body, 0.55), coat = toon({ color: 0x34463c, side: THREE.DoubleSide }), inner = toon({ color: 0x7d2b2b, side: THREE.DoubleSide }), gold = toon({ color: 0xe3b341 }), skin = toon({ color: 0xcdb8a6 }), steel = toon({ color: 0x8b97a6 });
  // Darunter: Platten, zwischen denen es glüht
  add(body, ball(0.3, 1, 1.4, 0.75), 'glow', 0, 1.55, 0, 0); for (let i = 0; i < 9; i++) { const a = 1.3 + i * 0.5; add(body, plate(0.26, 0.24, 0.07), i % 2 ? steel : 'dark', Math.cos(a) * 0.3, 1.25 + (i % 3) * 0.27, Math.sin(a) * 0.26, 0.018).rotation.y = Math.PI / 2 - a; }
  // Mantel: Schale links bricht ab
  const shell = (p, from, len) => { const pts = [[0.5, 0.42], [0.45, 0.7], [0.35, 1.05], [0.34, 1.25], [0.41, 1.55], [0.44, 1.82], [0.3, 1.98], [0.15, 2.03]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(pts, 12, from, len); g.scale(1, 1, 0.74); g.userData.smooth = true; add(p, g, coat, 0, 0, 0, 0.035); };
  shell(body, 0.16, Math.PI - 0.1); shell(coatL, Math.PI + 0.1, Math.PI - 0.26);
  [1.75, 1.52, 1.29].forEach(y => { add(body, ball(0.035), gold, 0.11, y, 0.33, 0.008); add(coatL, ball(0.035), gold, -0.11, y, 0.33, 0.008); });
  add(body, box(0.72, 0.09, 0.54), 'dark', 0, 1.16, 0, 0.025); add(body, box(0.14, 0.12, 0.05), gold, 0, 1.16, 0.3, 0.012);
  add(body, lathe([[0.2, 1.94], [0.25, 2.06], [0.27, 2.2]]), coat, 0, 0, -0.02, 0.025);
  // Gesicht: eine Hälfte Mensch, eine Hälfte Maske mit glühendem Auge
  add(body, ball(0.21, 0.88, 1.16, 0.95), skin, 0, 2.32, 0.02, 0.025);
  const half = new THREE.SphereGeometry(0.235, 12, 12, Math.PI * 0.5, Math.PI * 0.5, 0.35, 2.1); add(body, half, steel, 0.005, 2.32, 0.02, 0.014).scale.set(0.9, 1.14, 0.97);
  add(body, ball(0.045, 1.2, 0.8, 0.6), flat(GLOW), 0.085, 2.35, 0.225, 0.012); add(body, box(0.075, 0.03, 0.02), flat(0x1a1416), -0.08, 2.35, 0.215, 0); add(body, box(0.1, 0.022, 0.02), flat(0x8d877f), -0.08, 2.4, 0.212, 0); add(body, box(0.09, 0.02, 0.02), flat(0x6b3a33), -0.045, 2.2, 0.205, 0);
  add(body, ball(0.225, 0.92, 0.7, 1), flat(0xbdb8b2), 0, 2.45, -0.035, 0.022);
  [-1, 1].forEach(q => {
    const a = group(q < 0 ? 'armL' : 'armR', root, q * 0.44, 1.84, 0); add(a, plate(0.34, 0.12, 0.34, 0.3), gold, q * 0.46, 1.95, 0, 0.022).rotation.z = -q * 0.2; for (let i = 0; i < 5; i++) add(a, box(0.03, 0.14, 0.03), gold, q * 0.62, 1.84, -0.12 + i * 0.06, 0);
    add(a, tube([[q * 0.45, 1.85, 0], [q * 0.6, 1.5, 0.02], [q * 0.56, 1.2, 0.28]], 0.105, 12), coat, 0, 0, 0, 0.025); add(a, ball(0.1), 'dark', q * 0.56, 1.17, 0.33, 0.02);
    const l = group(q < 0 ? 'legL' : 'legR', root, q * 0.17, 1.05, 0); add(l, cyl(0.13, 0.1, 0.6), 'dark', q * 0.17, 0.72, 0, 0.025); add(l, cyl(0.115, 0.13, 0.42), flat(0x17141a), q * 0.18, 0.25, 0.01, 0.025); add(l, ball(0.13, 0.9, 0.55, 1.6), flat(0x17141a), q * 0.18, 0.07, 0.08, 0.02);
    if (q > 0) { add(a, cyl(0.03, 0.03, 0.22, 6), gold, 0.56, 1.17, 0.33, 0.012).rotation.x = 1.3; add(a, tor(0.1, 0.018, 3.4), gold, 0.56, 1.17, 0.38, 0); add(a, box(0.07, 0.02, 1.25), flat(0xf3f6fa), 0.56, 1.35, 1.0, 0.02).rotation.x = -0.27; for (let i = 0; i < 12; i++) bit(a, 'rest', i, 0.5, 0.56 + (i % 2 ? 0.07 : -0.07), 1.25 + i * 0.027, 0.55 + i * 0.09, { set: 'edge' }); }
  });
  add(coatL, new THREE.PlaneGeometry(0.95, 1.5), inner, 0, 1.22, -0.44, 0).rotation.x = 0.14; add(body, new THREE.PlaneGeometry(0.4, 1.0), inner, 0.3, 1.45, -0.42, 0).rotation.x = 0.1;
  for (let i = 0; i < 24; i++) bit(body, 'leak', i, 1.2, -0.12 - rnd() * 0.25, 1.1 + rnd() * 0.75, 0.15 + rnd() * 0.2, { at: 0.55, set: 'hot' });
  for (let i = 0; i < 14; i++) bit(body, 'leak', i, 0.7, -0.35 - rnd() * 0.45, 0.5 + rnd() * 1.1, 0.1 + rnd() * 0.4, { at: 0.55 });
  return s;
};
LOOK.kommandant = { spill: 10, move: ({ body, t, en }) => { body.position.y = Math.abs(Math.sin(en.animTime)) * 0.04; body.rotation.z = Math.sin(t * 1.6) * 0.012; }, scale: 1.38, tint: 0x34463c, dark: 0x2b2f38, bits: () => ev('metall', 'metall', 'high', 0x8b97a6, 0xe3b341), flesh: ev('metall', 'metall', 'high', 0x8b97a6, 0x34463c), sets: { hot: ev('feuer', 'feuer', 'low', GLOW, HOT), edge: ev('silikat', 'silikat', 'low', 0xdfe8f2, 0xffffff) } };

// 25 · Der Ausgebrannte: verkohlte Hülle, drei Siegel am Arm
BUILD.ausgebrannt = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), crust = broken(body, 0.55), coal = toon({ color: 0x35302e }), ash = toon({ color: 0x6b625c }), seal = flat(0xffe066);
  const skin = (p, list, rough) => list.forEach(([x, y, z, rx, ry, rz, n]) => { add(p, ball(1, rx * 0.9, ry * 0.93, rz * 0.9), 'glow', x, y, z, 0); for (let i = 0; i < n; i++) { const a = i * 2.4, v = (i + 0.5) / n * 2 - 1, r = Math.sqrt(1 - v * v); const q = add(p === body && i % 3 === 0 && rough ? crust : p, shard(rough * 1.0, rough * 1.25, rough * 0.55), i % 5 === 2 ? ash : coal, x + Math.cos(a) * r * rx, y + v * ry, z + Math.sin(a) * r * rz, 0.02); q.rotation.set(-v * 0.9, Math.PI / 2 - a, i * 0.7); } });
  skin(body, [[0, 1.55, 0, 0.42, 0.5, 0.3, 30]], 0.33); skin(body, [[0, 0.98, 0, 0.28, 0.22, 0.24, 11]], 0.26);
  // Kopf: aufgebrochener Schädel, aus dem es brennt
  skin(body, [[0, 2.24, 0.06, 0.2, 0.22, 0.21, 13]], 0.18); [-1, 1].forEach(q => add(body, ball(0.055), 'hot', q * 0.085, 2.25, 0.3, 0));
  for (let i = 0; i < 12; i++) bit(body, 'leak', i, 0.8, (rnd() - 0.5) * 0.3, 2.2 + rnd() * 0.15, -0.3 + rnd() * 0.15);
  [-1, 1].forEach(q => { const a = group(q < 0 ? 'armL' : 'armR', root, q * 0.5, 1.88, 0), big = q > 0 ? 1.35 : 0.8;
    skin(a, [[q * 0.56, 1.9, 0, 0.22 * big, 0.2 * big, 0.2 * big, 9], [q * (0.68 + (big - 1) * 0.1), 1.42, 0.08, 0.15 * big, 0.3, 0.15 * big, 10], [q * (0.72 + (big - 1) * 0.1), 0.88, 0.26, 0.19 * big, 0.26, 0.19 * big, 11]], 0.2 * Math.sqrt(big));
    if (q > 0) {
      [1.58, 1.3, 1.02].forEach((y, i) => {
        const ring = group('seal' + i, a, 0.5, 1.88, 0);
        add(ring, tor(0.34, 0.06), seal, 0.715, y, 0.08 + i * 0.07, 0.022).rotation.x = Math.PI / 2 + 0.15;
        for (let k = 0; k < 4; k++) add(ring, new THREE.OctahedronGeometry(0.075, 0), seal, 0.715 + Math.cos(k * 1.57 + 0.78) * 0.37, y, 0.08 + i * 0.07 + Math.sin(k * 1.57 + 0.78) * 0.37, 0.015);
      });
      // Mit jedem gebrochenen Siegel brennt der Arm stärker
      for (let i = 0; i < 20; i++) bit(a, 'leak', i, 1.6, 0.55 + rnd() * 0.4, 0.8 + rnd() * 1.0, 0.15 + rnd() * 0.3, { at: 0.67 - (i % 3) * 0.33, gate: 'seals' });
    }
    const l = group(q < 0 ? 'legL' : 'legR', root, q * 0.22, 0.9, 0); skin(l, [[q * 0.24, 0.62, 0, 0.16, 0.28, 0.16, 9], [q * 0.26, 0.2, 0.05, 0.16, 0.2, 0.19, 8]], 0.22); });
  for (let i = 0; i < 16; i++) bit(body, 'leak', i * 3 + 2, 1.5, (rnd() - 0.5) * 0.7, 1.5 + rnd() * 0.5, -0.5);
  return s;
};
LOOK.ausgebrannt = { spill: 9, gates: (en, g) => { g.seals = en.boss?.seals ? en.boss.seals.length / 3 : 1; }, move: ({ part, t }) => { part('body').scale.setScalar(1 + Math.sin(t * 1.8) * 0.015); }, scale: 1.4, tint: 0x6b625c, dark: 0x35302e, bits: () => ev('feuer', 'rauch', 'mid', GLOW, 0x8a7f78), flesh: ev('rauch', 'feuer', 'high', 0x4a4340, GLOW) };

// 30 · Das Siegel: ein Tattoo in der Luft um einen leeren Körper
BUILD.siegel = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), sign = group('sign', root, 0, 2.05, -0.6), lost = broken(sign, 0.55), cloth = toon({ color: 0xd9d2c0, side: THREE.DoubleSide }), dark = flat(0x0c0a14, 1), ink = flat(0xdbe3ee), trim = toon({ color: 0x3d5fa8 });
  ink.userData.role = 'ink';
  // Leeres Gewand, vorne offen
  const robe = (from, len) => { const pts = [[0.66, 0.2], [0.5, 0.6], [0.36, 1.05], [0.37, 1.35], [0.46, 1.68], [0.4, 1.86], [0.22, 1.98]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(pts, 20, from, len); g.scale(1, 1, 0.75); return g; };
  add(body, robe(0.42, TAU - 0.84), cloth, 0, 0, 0, 0); add(body, robe(0.5, TAU - 1.0), dark, 0, 0, 0, 0).scale.set(0.94, 1, 0.94);
  [-1, 1].forEach(q => add(body, tube([[q * 0.27, 0.2, 0.46], [q * 0.2, 0.62, 0.35], [q * 0.145, 1.05, 0.25], [q * 0.15, 1.35, 0.26], [q * 0.18, 1.68, 0.32], [q * 0.14, 1.9, 0.27]], 0.032, 22), trim, 0, 0, 0, 0.012));
  const hood = new THREE.SphereGeometry(0.33, 20, 14, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.78); add(body, hood, cloth, 0, 2.22, 0, 0); add(body, ball(0.28), dark, 0, 2.2, -0.03, 0); add(body, tor(0.285, 0.032, 4.6), trim, 0, 2.22, 0.15, 0.01).rotation.z = -0.73;
  [-1, 1].forEach(q => { const a = group(q < 0 ? 'armL' : 'armR', root, q * 0.44, 1.75, 0); add(a, cyl(0.12, 0.24, 0.85, 14), cloth, q * 0.64, 1.42, 0.2, 0.03).rotation.set(-0.55, 0, q * 0.4); add(a, ball(0.19, 1, 0.35, 1), dark, q * 0.79, 1.07, 0.41, 0).rotation.set(-0.55, 0, q * 0.4); for (let i = 0; i < 5; i++) bit(a, 'rest', i, 1.15, q * 0.82 + (i - 2) * 0.06, 0.96 - (i % 2) * 0.05, 0.5 + i * 0.03); group(q < 0 ? 'legL' : 'legR', root, q * 0.2, 0.9, 0); });
  // Das Zeichen: Kreis, Dreieck, Bögen und Strahlen, gezeichnet aus Partikeln
  const C = [0, 2.05, -0.6]; let n = 0;
  const dot = (p, x, y, size) => bit(p, 'fix', n++, size, C[0] + x, C[1] + y, C[2] + (n % 3) * 0.03);
  const stroke = (pts, step, size) => pts.forEach((a, i) => { const b = pts[i + 1]; if (!b) return; const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / step)); const right = (a[0] + b[0]) / 2 > 0.25 && (a[1] + b[1]) / 2 > -0.4, p = right ? lost : sign; const m = add(p, box(0.06, len + 0.05, 0.03), ink, C[0] + (a[0] + b[0]) / 2, C[1] + (a[1] + b[1]) / 2, C[2], 0.02); m.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]); for (let j = 0; j < k; j++) dot(p, a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, size); });
  const arc = (r, a0, a1, m, cx = 0, cy = 0) => Array.from({ length: m + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / m; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  stroke(arc(1.5, 0, TAU, 36), 0.24, 1.3); stroke(arc(1.16, 0.25, TAU - 0.25, 28), 0.3, 1.1);
  stroke([[0, 1.16], [1.0, -0.58], [-1.0, -0.58], [0, 1.16]], 0.28, 1.2);
  [0, 1, 2].forEach(i => { const a = Math.PI / 2 + i * TAU / 3; stroke(arc(0.3, a - 2.1, a + 2.1, 8, Math.cos(a) * 1.5, Math.sin(a) * 1.5), 0.3, 0.9); });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.26; stroke([[Math.cos(a) * 1.58, Math.sin(a) * 1.58], [Math.cos(a) * (i % 2 ? 1.95 : 1.78), Math.sin(a) * (i % 2 ? 1.95 : 1.78)]], 0.3, 1.1); }
  return s;
};
LOOK.siegel = { spill: 12, move: ({ body, part, t }) => { part('body').position.y = 0.1 + Math.sin(t * 1.7) * 0.08; part('armL').rotation.z = Math.sin(t * 1.3) * 0.08; part('armR').rotation.z = -Math.sin(t * 1.3) * 0.08; }, scale: 1.45, tint: 0x3d5fa8, dark: 0x0c0a14, bits: () => ev('silikat', 'blitz', 'low', 0xffffff, 0x8fb4ff), flesh: ev('silikat', 'signal', 'high', 0xbfd4ff, 0x5b8cff) };

// Anker neben dem Riegel: Pfosten mit Kristall, von Ketten umschlungen
BUILD.anker = () => {
  const s = site([1, 1, 1]), { root, group, broken, add, bit } = s, body = group('body'), plates = broken(body, 0.5), steel = toon({ color: 0x56677a }), rust = toon({ color: 0x8a5233 }), yel = toon({ color: 0xe0a526 });
  add(body, cyl(0.72, 0.86, 0.26, 8), steel, 0, 0.13, 0, 0.045); add(body, cyl(0.24, 0.34, 1.7, 8), 'dark', 0, 1.05, 0, 0.04); add(body, cyl(0.42, 0.42, 0.14, 8), yel, 0, 1.85, 0, 0.03);
  add(body, new THREE.OctahedronGeometry(0.36, 0), flat(0xffd23f), 0, 2.3, 0, 0.03).scale.set(0.8, 1.3, 0.8);
  [0, 1, 2, 3].forEach(i => { const a = i * TAU / 4 + 0.78, m = add(plates, plate(0.4, 1.0, 0.1), i % 2 ? rust : steel, Math.cos(a) * 0.36, 0.95, Math.sin(a) * 0.36, 0.03); m.rotation.y = Math.PI / 2 - a; });
  ['armL', 'armR', 'legL', 'legR'].forEach(n => group(n));
  for (let i = 0; i < 20; i++) { const a = i * 0.75, k = i / 19; bit(body, 'fix', i * 3, 1.5, Math.cos(a) * (0.62 - k * 0.14), 0.35 + k * 1.4, Math.sin(a) * (0.62 - k * 0.14)); }
  for (let i = 0; i < 7; i++) bit(body, 'rest', i * 3 + 2, 1.1, Math.cos(i * 0.9) * 0.42, 2.3 + Math.sin(i * 1.9) * 0.25, Math.sin(i * 0.9) * 0.42);
  return s;
};
LOOK.anker = { scale: 1.05, low: 0.1, tint: 0x8a5233, dark: 0x252c36, move: () => {}, bits: () => ev('metall', 'blitz', 'mid', 0xaab8c8, 0xffd23f), flesh: ev('metall', 'metall', 'high', 0x56677a, 0xe0a526) };

// Modell samt den Griffen, die die Bosse im Kampf brauchen
export function buildBoss(kind) {
  const m = buildEnemyBody(kind);
  if (kind === 'ausgebrannt') m.seals = [0, 1, 2].map(i => m.part('seal' + i));
  if (kind === 'siegel') {
    m.halo = m.part('sign');
    // Das Zeichen trägt die Farbe der Haltung
    m.haloMat = { color: { setHex(h) { m.mats.ink?.color.setHex(h); m.bits.forEach(b => { if (b.role === 'fix' && b.i % 3 !== 2) b.m.material.color.setHex(h); }); } } };
    m.haloMat.color.setHex(0xdbe3ee);
  }
  return m;
}

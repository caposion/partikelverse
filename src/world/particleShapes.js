// Die 30 Gestalten: jedes Talent hat je Dichtestufe (low, mid, high) eine eigene.
// Gebaut wird erst beim ersten Zeichnen, danach teilen sich alle Partikel dieselbe Geometrie.
// grav < 0 = steigt auf, grow = wächst, spin = dreht sich, soft = durchscheinend, link = hängt sich an Nachbarn
const S = (form, more = {}) => ({ grav: 5, grow: 0, spin: 4, form, ...more });

export const SHAPES = {
  feuer: {
    low:  S('ember',   { grav: -5, grow: -0.6, spin: 3 }),
    mid:  S('flame',   { grav: -4, grow: -0.6, spin: 0, upright: true }),
    high: S('blade',   { grav: -2, grow: -0.3, spin: 0, upright: true })
  },
  blitz: {
    low:  S('cross',   { grav: 0, spin: 16 }),
    mid:  S('bolt',    { grav: 0, spin: 14 }),
    high: S('lance',   { grav: 0, spin: 9 })
  },
  wasser: {
    low:  S('puff',    { grav: -1, grow: 1, spin: 0, alpha: 0.5, soft: true }),
    mid:  S('drop',    { grav: 12, spin: 0, upright: true }),
    high: S('jet',     { grav: 7, spin: 3 })
  },
  metall: {
    low:  S('pearl',   { grav: 14, spin: 0 }),
    mid:  S('chain',   { grav: 14, spin: 5 }),
    high: S('block',   { grav: 16, spin: 4 })
  },
  silikat: {
    low:  S('glitter', { grav: 4, spin: 9 }),
    mid:  S('shard',   { grav: 9, spin: 6 }),
    high: S('prism',   { grav: 11, spin: 4 })
  },
  gewebe: {
    low:  S('spore',   { grav: 1, spin: 1.5 }),
    mid:  S('tendril', { grav: 5, spin: 4 }),
    high: S('bone',    { grav: 12, spin: 5 })
  },
  akustik: {
    low:  S('waves',   { grav: 0, grow: 1.6, spin: 0 }),
    mid:  S('ring',    { grav: 0, grow: 3.2, spin: 0 }),
    high: S('disc',    { grav: 0, grow: 2, spin: 0 })
  },
  kaelte: {
    low:  S('flake',   { grav: 1.2, spin: 2 }),
    mid:  S('needle',  { grav: 6, spin: 3 }),
    high: S('crystal', { grav: 10, spin: 2 })
  },
  rauch: {
    low:  S('ash',     { grav: 0.8, spin: 5 }),
    mid:  S('cloud',   { grav: -1.6, grow: 1.6, spin: 0, alpha: 0.4, soft: true }),
    high: S('slag',    { grav: 11, spin: 4 })
  },
  signal: {
    low:  S('pixel',   { grav: 0.5, spin: 0 }),
    mid:  S('dash',    { grav: 0.5, spin: 5, link: true }),
    high: S('pin',     { grav: 2, spin: 7 })
  }
};

export const shapeOf = (talent, tier) => (SHAPES[talent] || SHAPES.silikat)[tier] || SHAPES.silikat.mid;

// ---------- Geometrie ----------
// Jede Gestalt ist eine Liste von Teilen [Geometrie, Ton]. Ton > 0 = heller, < 0 = dunkler
const TAU = Math.PI * 2;

function build(form) {
  const T = window.THREE;
  const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n), ball = (r, w = 8, h = 6) => new T.SphereGeometry(r, w, h);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), at = (g, x, y = 0, z = 0) => g.translate(x, y, z);
  const torus = (r, t, a = TAU, n = 14) => new T.TorusGeometry(r, t, 5, n, a);
  const flat = pts => { const s = new T.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new T.ShapeGeometry(s); };
  const star = (n, a, b) => flat(Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, w = i / (n * 2) * TAU; return [Math.cos(w) * r, Math.sin(w) * r]; }));
  const spun = (g, z) => g.rotateZ(z), oct = r => new T.OctahedronGeometry(r, 0);
  switch (form) {
    case 'ember': return [[oct(0.085), 0], [oct(0.045).translate(0.03, 0.05, 0.05), 0.7]];
    case 'flame': return [[cyl(0, 0.1, 0.3, 7).translate(0, 0.06, 0), 0], [ball(0.1, 7, 4).translate(0, -0.09, 0), 0], [cyl(0, 0.05, 0.16, 5).translate(0, 0, 0.07), 0.65]];
    case 'blade': return [[cyl(0, 0.055, 0.42, 4).scale(1, 1, 0.5).translate(0, 0.1, 0), 0.25], [cyl(0.055, 0, 0.16, 4).scale(1, 1, 0.5).translate(0, -0.19, 0), 0], [cyl(0, 0.022, 0.34, 4).translate(0, 0.07, 0.025), 0.95]];
    case 'cross': return [[box(0.2, 0.026, 0.026), 0.4], [box(0.026, 0.2, 0.026), 0.4], [oct(0.045), 1]];
    case 'bolt': return [[flat([[0.02, 0.2], [-0.09, -0.02], [-0.01, -0.01], [-0.05, -0.2], [0.09, 0.04], [0.01, 0.03], [0.07, 0.2]]), 0]];
    case 'lance': return [[cyl(0.018, 0.018, 0.5, 4), 0.6], [cyl(0, 0.055, 0.16, 4).translate(0, 0.31, 0), 0], [cyl(0.04, 0, 0.1, 4).translate(0, -0.28, 0), 0]];
    case 'puff': return [[at(ball(0.12), 0), 0.25], [at(ball(0.085), 0.11, -0.03), 0.25], [at(ball(0.09), -0.1, 0.02, 0.03), 0.25]];
    case 'drop': return [[ball(0.1, 9, 7), 0], [cyl(0, 0.082, 0.15, 9).translate(0, 0.11, 0), 0], [ball(0.03, 5, 4).translate(-0.045, 0.03, 0.08), 0.8]];
    case 'jet': return [[cyl(0.03, 0.045, 0.4, 6), 0], [cyl(0, 0.03, 0.1, 6).translate(0, 0.25, 0), 0], [cyl(0.014, 0.014, 0.34, 4).translate(-0.02, 0, 0.035), 0.8]];
    case 'pearl': return [[ball(0.115, 10, 8).scale(1.15, 0.9, 1.15), 0], [ball(0.035, 5, 4).translate(-0.05, 0.05, 0.085), 1]];
    case 'chain': return [[torus(0.075, 0.026, TAU, 10).scale(0.75, 1.15, 1).translate(0, 0.07, 0), 0], [torus(0.075, 0.026, TAU, 10).scale(0.75, 1.15, 1).rotateY(Math.PI / 2).translate(0, -0.065, 0), 0.25]];
    case 'block': return [[box(0.19, 0.15, 0.15), 0], [box(0.15, 0.02, 0.11).translate(0, 0.08, 0), 0.6]];
    case 'glitter': return [[star(4, 0.1, 0.028), 0.45]];
    case 'shard': return [[flat([[-0.13, -0.08], [-0.02, -0.01], [0.13, -0.03], [0.05, 0.08], [-0.06, 0.07]]).translate(0, 0, 0.012), 0.3], [flat([[-0.13, -0.08], [-0.02, -0.01], [0.13, -0.03], [0.05, 0.08], [-0.06, 0.07]]).rotateX(0.5), -0.15]];
    case 'prism': return [[cyl(0.055, 0.055, 0.26, 6), 0], [cyl(0, 0.055, 0.1, 6).translate(0, 0.18, 0), 0.2], [cyl(0.055, 0, 0.06, 6).translate(0, -0.16, 0), -0.1]];
    case 'spore': return [[ball(0.07), 0], ...Array.from({ length: 7 }, (_, i) => [spun(cyl(0.006, 0.01, 0.1, 3).translate(0, 0.1, 0), i / 7 * TAU), 0.35])];
    case 'tendril': return [[torus(0.12, 0.034, Math.PI * 1.15, 12), 0], [ball(0.045, 6, 5).translate(0.12, 0, 0), 0.25]];
    case 'bone': return [[cyl(0.1, 0.12, 0.05, 6).scale(1, 1, 0.75), 0], [cyl(0, 0.045, 0.2, 5).translate(0, 0.12, 0), 0.4]];
    case 'waves': return [0.06, 0.11, 0.16].map((r, i) => [torus(r, 0.01, 1.7, 8).rotateZ(-0.85).translate(-0.08, 0, 0), i * 0.15]);
    case 'ring': return [[torus(0.12, 0.022, TAU, 18), 0]];
    case 'disc': return [[torus(0.13, 0.045, TAU, 14), 0], [cyl(0.1, 0.1, 0.02, 12).rotateX(Math.PI / 2), 0.35]];
    case 'flake': return [0, 1, 2].map(i => [spun(box(0.22, 0.018, 0.018), i * Math.PI / 3), 0.3]).concat([0, 1, 2, 3, 4, 5].map(i => [spun(box(0.018, 0.07, 0.018).translate(0.075, 0, 0), i * Math.PI / 3), 0]));
    case 'needle': return [[cyl(0, 0.032, 0.3, 4).translate(0, 0.07, 0), 0], [cyl(0.032, 0, 0.12, 4).translate(0, -0.14, 0), 0.3]];
    case 'crystal': return [[oct(0.11).scale(0.8, 1.7, 0.8), 0], [oct(0.065).scale(0.8, 1.6, 0.8).rotateZ(0.7).translate(-0.09, -0.05, 0), 0.25], [oct(0.06).scale(0.8, 1.6, 0.8).rotateZ(-0.8).translate(0.09, -0.06, 0.02), 0.1]];
    case 'ash': return [[flat([[-0.09, -0.02], [-0.02, -0.07], [0.08, -0.04], [0.06, 0.05], [-0.04, 0.06]]), -0.1], [flat([[-0.09, -0.02], [0.08, -0.04], [0.06, 0.05]]).rotateX(1), 0.15]];
    case 'cloud': return [[ball(0.16, 10, 8), 0], [at(ball(0.1), 0.13, -0.03), 0], [at(ball(0.11), -0.12, 0.03), 0.1]];
    case 'slag': return [[new T.DodecahedronGeometry(0.12, 0).scale(1.1, 0.85, 1), -0.4], [oct(0.05).translate(0.05, 0.05, 0.07), 0.15]];
    case 'pixel': return [[box(0.085, 0.085, 0.02), 0], [box(0.045, 0.045, 0.02).translate(0.085, 0.07, 0), 0.4]];
    case 'dash': return [[box(0.026, 0.4, 0.026), 0]];
    default: return [[cyl(0, 0.024, 0.46, 4).translate(0, 0.08, 0), 0], [oct(0.045).translate(0, -0.15, 0), 0.6]]; // pin
  }
}

// Alle Teile in eine Geometrie; der Ton je Ecke enthält auch das Licht auf den Flächen
const cache = {};
export function shapeGeometry(form) {
  if (cache[form]) return cache[form];
  const T = window.THREE, pos = [], tone = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  build(form).forEach(([geo, lift]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.copy(b).sub(a).cross(c.clone().sub(a));
      if (n.lengthSq() < 1e-14) continue;
      n.normalize();
      const light = lift + Math.max(-0.28, Math.min(0.22, n.y * 0.16 + n.x * -0.1 + (n.z - 0.5) * 0.08));
      [a, b, c].forEach(v => { pos.push(v.x, v.y, v.z); tone.push(light); });
    }
  });
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('aTone', new T.Float32BufferAttribute(tone, 1));
  out.userData.shared = true;
  return (cache[form] = out);
}

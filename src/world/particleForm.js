// Sichtbare Partikelform aus der Partikel-Evolution: Talent bestimmt die Gestalt, Dichte die Ausprägung
const THREE = window.THREE;
const cache = {};

function star(points, outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const a = i / (points * 2) * Math.PI * 2, r = i % 2 ? inner : outer;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(s);
}

function bolt() {
  const s = new THREE.Shape();
  [[0.02, 0.2], [-0.09, -0.02], [-0.01, -0.01], [-0.05, -0.2], [0.09, 0.04], [0.01, 0.03], [0.07, 0.2]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ShapeGeometry(s);
}

// grav < 0 = steigt auf, grow = wächst, spin = dreht sich
export const FORMS = {
  feuer:   { geo: () => new THREE.ConeGeometry(0.1, 0.34, 7), grav: -4, grow: -0.6, spin: 0, upright: true },
  blitz:   { geo: bolt, grav: 0, grow: 0, spin: 14 },
  wasser:  { geo: () => new THREE.SphereGeometry(0.1, 10, 8), grav: 12, grow: 0, spin: 0, stretch: [1, 1.45, 1] },
  metall:  { geo: () => new THREE.IcosahedronGeometry(0.13, 1), grav: 14, grow: 0, spin: 3, stretch: [1.15, 0.8, 1.15], shine: true },
  silikat: { geo: () => new THREE.OctahedronGeometry(0.11, 0), grav: 9, grow: 0, spin: 6, stretch: [0.7, 1.8, 0.7] },
  gewebe:  { geo: () => new THREE.TorusGeometry(0.12, 0.035, 6, 12, Math.PI * 1.2), grav: 5, grow: 0, spin: 4 },
  akustik: { geo: () => new THREE.TorusGeometry(0.12, 0.022, 6, 20), grav: 0, grow: 3.2, spin: 0 },
  kaelte:  { geo: () => star(6, 0.16, 0.05), grav: 1.5, grow: 0, spin: 2.5 },
  rauch:   { geo: () => new THREE.SphereGeometry(0.18, 10, 8), grav: -1.6, grow: 1.6, spin: 0, alpha: 0.4 },
  signal:  { geo: () => new THREE.BoxGeometry(0.022, 0.46, 0.022), grav: 0.5, grow: 0, spin: 5 }
};

const TIER = { low: { size: 0.8, alpha: 0.7 }, mid: { size: 1, alpha: 0.95 }, high: { size: 1.35, alpha: 1 } };

// Jeder dritte Partikel trägt Form und Farbe des zweiten Talents
const talentOf = (ev, i) => (i % 3 === 2 && ev.t2 ? ev.t2 : ev.t1);
export function formOf(ev, i = 0) { return FORMS[talentOf(ev, i).id] || FORMS.silikat; }

export function makeParticle(ev, i = 0, size = 1) {
  const id = talentOf(ev, i).id, form = formOf(ev, i), tier = TIER[ev.tier] || TIER.mid;
  if (!cache[id]) { cache[id] = form.geo(); cache[id].userData.shared = true; }
  const color = i % 3 === 2 ? ev.accentHex : ev.colorHex;
  const alpha = tier.alpha * (form.alpha || 1) * (ev.form && ev.raw.archetype === 'mind' && i % 2 ? 0.55 : 1);
  const m = new THREE.Mesh(cache[id], new THREE.MeshBasicMaterial({ color, transparent: true, opacity: alpha, side: THREE.DoubleSide }));
  // Ab gen 3: die Form ändert Größe und Streckung, der Archetyp die Anmutung
  const shape = ev.form, arch = shape ? ev.raw.archetype : null;
  const k = size * tier.size * (shape ? shape.size : 1) * (arch === 'matter' ? 1.15 : arch === 'mind' ? 0.85 : 1);
  const st = [...(form.stretch || [1, 1, 1])];
  if (shape) st[1] *= shape.stretch;
  if (arch === 'entropy') st[i % 3] *= 1.45; // unruhig, ausgefranst
  if (arch === 'mind') { st[0] *= 0.7; st[2] *= 0.7; } // fein, fädig
  m.scale.set(k * st[0], k * st[1], k * st[2]);
  if (!form.upright) m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  if (form.shine) {
    const hl = new THREE.Mesh(cache[id], new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    hl.onBeforeRender = () => { hl.material.opacity = m.material.opacity; }; // Glanz verblasst mit
    hl.scale.setScalar(0.35); hl.position.set(0.05, 0.07, 0.06); m.add(hl);
  }
  m.userData.alpha = alpha;
  return m;
}

// Der rechte Arm wird zur Waffe: Partikel sammeln sich, Unterarm und Hand formen sich um.
// Alle Formen beginnen am Handgelenk (z = 0) und zeigen nach +z. Nichts davon wird "in der Hand gehalten".
import { flat, toon, outline, ball } from './comicStyle.js';


const THREE = window.THREE;

// Flache Form aus [x, z]-Punkten
function plate(points, depth = 0.06, y = 0) {
  const s = new THREE.Shape();
  points.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2); g.rotateX(Math.PI / 2); g.translate(0, y, 0);
  return g;
}
function rod(r0, r1, z0, z1, x = 0, y = 0, sides = 12) {
  const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, sides);
  g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2);
  return g;
}
function orb(r, x, y, z, sx = 1, sy = 1, sz = 1) { const g = ball(r, sx, sy, sz).clone(); g.translate(x, y, z); return g; }
function hoop(R, r, x, y, z, flatLying = false, seg = 28, arc = Math.PI * 2) {
  const g = new THREE.TorusGeometry(R, r, 8, seg, arc);
  if (flatLying) g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
function spike(r, len, x, z, yaw = 0, y = 0) {
  const g = new THREE.ConeGeometry(r, len, 6);
  g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2); g.rotateY(yaw); g.translate(x, y, z);
  return g;
}
function line(points, r = 0.04) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 48, r, 7, false);
}
const gem = (r, x, y, z) => { const g = new THREE.OctahedronGeometry(r, 0); g.translate(x, y, z); return g; };

// Jede Form: P.g = Waffenkörper (Werkstoff), P.t = heller Beschlag, P.d = dunkel, P.a = Leuchtpunkt
// Rückgabe: [Spitze (z), halbe Breite] für das Zufalls-Detail
const SHAPES = {
  bogenklinge(P) {
    P.g(plate([[-0.11, 0], [0.11, 0], [0.19, 0.55], [0.38, 1.35], [0.07, 0.98], [-0.07, 0.4]]));
    P.t(hoop(0.14, 0.035, 0, 0, 0.04));
    return [1.3, 0.16];
  },
  breitschwert(P) {
    P.g(plate([[-0.2, 0.08], [0.2, 0.08], [0.2, 1.05], [0, 1.36], [-0.2, 1.05]], 0.08));
    P.t(plate([[-0.34, 0], [0.34, 0], [0.24, 0.12], [-0.24, 0.12]], 0.14));
    P.d(rod(0.025, 0.025, 0.15, 1.1, 0, 0.07));
    return [1.34, 0.2];
  },
  phantomklinge(P) {
    P.g(plate([[-0.09, 0], [0.09, 0], [0.11, 0.9], [0, 1.45], [-0.11, 0.9]], 0.04));
    [-1, 1].forEach(s => P.a(plate([[s * 0.19, 0.3], [s * 0.25, 0.45], [s * 0.2, 1.15], [s * 0.16, 0.95]], 0.015)));
    return [1.43, 0.11];
  },
  spaltaxt(P) {
    P.g(rod(0.12, 0.09, 0, 1.05));
    P.g(plate([[0.04, 0.55], [0.52, 0.42], [0.66, 0.85], [0.52, 1.28], [0.04, 1.08]], 0.09));
    P.t(plate([[-0.04, 0.68], [-0.28, 0.85], [-0.04, 1.02]], 0.09));
    return [1.15, 0.45];
  },
  wuchthammer(P) {
    P.g(rod(0.13, 0.1, 0, 0.6));
    P.g(new THREE.BoxGeometry(0.86, 0.46, 0.48).translate(0, 0, 0.86));
    [-0.46, 0.46].forEach(x => P.t(new THREE.BoxGeometry(0.14, 0.56, 0.56).translate(x, 0, 0.86)));
    P.a(gem(0.11, 0, 0.27, 0.86));
    return [1.14, 0.42];
  },
  pendelkeule(P) {
    P.g(rod(0.12, 0.08, 0, 0.45));
    [0.54, 0.66].forEach((z, i) => P.d(hoop(0.09, 0.028, 0, 0, z, i % 2 === 0)));
    P.g(orb(0.34, 0, 0, 1.04));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.t(spike(0.07, 0.2, Math.sin(a) * 0.29, 1.04 + Math.cos(a) * 0.29, a)); }
    return [1.55, 0.34];
  },
  skalpell(P) {
    [-0.14, 0.14].forEach(x => {
      P.g(plate([[x - 0.05, 0], [x + 0.05, 0], [x + 0.08, 0.6], [x, 0.98], [x - 0.04, 0.55]], 0.04));
      P.t(hoop(0.07, 0.022, x, 0, 0.04));
    });
    return [0.95, 0.2];
  },
  sicheln(P) {
    [-1, 1].forEach(s => P.g(plate([[s * 0.06, 0], [s * 0.18, 0], [s * 0.24, 0.45], [s * 0.54, 0.82], [s * 0.3, 1.04], [s * -0.02, 0.96], [s * 0.24, 0.86], [s * 0.26, 0.68], [s * 0.08, 0.45]], 0.05)));
    return [1.0, 0.42];
  },
  faechermesser(P) {
    [-0.56, -0.28, 0, 0.28, 0.56].forEach((a, i) => {
      const g = plate([[-0.045, 0], [0.045, 0], [0.065, 0.7], [0, 0.98 - Math.abs(a) * 0.3], [-0.05, 0.65]], 0.028);
      g.rotateY(a); g.translate(0, (i % 2) * 0.02, 0);
      P.g(g);
    });
    P.t(orb(0.14, 0, 0, 0.06, 1, 0.7, 1));
    return [0.95, 0.35];
  },
  dornenschild(P) {
    P.g(rod(0.1, 0.15, 0, 0.3));
    P.g(new THREE.CylinderGeometry(0.5, 0.5, 0.09, 8).translate(0, 0.08, 0.6));
    P.t(hoop(0.5, 0.045, 0, 0.08, 0.6, true, 8));
    [-0.6, 0, 0.6].forEach(a => P.t(spike(0.08, 0.34, Math.sin(a) * 0.47, 0.6 + Math.cos(a) * 0.47, a, 0.08)));
    return [1.35, 0.5];
  },
  turmschild(P) {
    P.g(rod(0.1, 0.17, 0, 0.34));
    P.g(plate([[-0.58, 0.34], [0.58, 0.34], [0.64, 0.92], [0.34, 1.02], [-0.34, 1.02], [-0.64, 0.92]], 0.2, 0.1));
    [-0.38, 0.38].forEach(x => P.t(new THREE.BoxGeometry(0.1, 0.3, 0.58).translate(x, 0.12, 0.68)));
    P.a(gem(0.11, 0, 0.28, 0.7));
    return [1.04, 0.62];
  },
  prismenschild(P) {
    P.g(rod(0.1, 0.13, 0, 0.3));
    P.g(new THREE.CylinderGeometry(0.56, 0.56, 0.07, 6).translate(0, 0.06, 0.66));
    P.t(hoop(0.56, 0.045, 0, 0.06, 0.66, true, 6));
    P.a(gem(0.17, 0, 0.18, 0.66));
    return [1.2, 0.55];
  },
  stossdolch(P) {
    P.g(plate([[-0.17, 0.06], [0.17, 0.06], [0.1, 0.45], [0, 0.82], [-0.1, 0.45]], 0.08));
    P.t(plate([[-0.25, 0], [0.25, 0], [0.16, 0.1], [-0.16, 0.1]], 0.16));
    return [0.8, 0.14];
  },
  lanze(P) {
    P.g(rod(0.13, 0.07, 0, 0.9));
    P.g(rod(0.17, 0.004, 0.9, 1.85, 0, 0, 6));
    P.t(hoop(0.17, 0.04, 0, 0, 0.9));
    P.t(hoop(0.14, 0.028, 0, 0, 0.25));
    return [1.83, 0.14];
  },
  nadeldegen(P) {
    P.g(rod(0.06, 0.004, 0, 1.9));
    P.t(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.04));
    return [1.86, 0.08];
  },
  funkenpeitsche(P) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push([Math.sin(k * 8) * 0.32 * k, 0, k * 2.0]); }
    P.g(line(pts, 0.055));
    P.g(rod(0.12, 0.07, 0, 0.22));
    P.a(gem(0.11, pts[14][0], 0, 2.04));
    [5, 10].forEach(i => P.a(gem(0.06, pts[i][0], 0.08, pts[i][2])));
    return [2.0, 0.2];
  },
  kettenflegel(P) {
    P.g(rod(0.13, 0.09, 0, 0.35));
    for (let i = 0; i < 6; i++) P.g(hoop(0.085, 0.026, Math.sin(i * 1.1) * 0.08, 0, 0.45 + i * 0.13, i % 2 === 0, 12));
    P.g(orb(0.24, 0, 0, 1.42));
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.75; P.t(spike(0.06, 0.18, Math.sin(a) * 0.2, 1.42 + Math.cos(a) * 0.2, a)); }
    return [1.8, 0.24];
  },
  fadenschlinge(P) {
    P.g(rod(0.11, 0.06, 0, 0.25));
    [-0.05, 0.05].forEach((x, i) => P.g(line([[x, 0, 0.2], [x * 3, i * 0.05, 0.65], [-x, 0, 1.05], [0, 0, 1.3]], 0.022)));
    P.g(hoop(0.3, 0.028, 0, 0, 1.6, true));
    P.a(gem(0.08, 0, 0, 1.3));
    return [1.92, 0.3];
  },
  wurfklingen(P) {
    P.g(rod(0.1, 0.14, 0, 0.2));
    [-0.42, 0, 0.42].forEach(a => {
      const g = plate([[0, 0.3], [0.09, 0.55], [0, 0.98 - Math.abs(a) * 0.25], [-0.09, 0.55]], 0.035);
      g.rotateY(a); P.g(g);
    });
    P.t(hoop(0.14, 0.03, 0, 0, 0.22));
    return [0.96, 0.3];
  },
  bumerang(P) {
    P.g(rod(0.1, 0.11, 0, 0.35));
    P.g(plate([[-0.72, 0.42], [-0.5, 0.36], [0, 0.82], [0.5, 0.36], [0.72, 0.42], [0.34, 0.92], [0, 1.18], [-0.34, 0.92]], 0.08));
    P.a(gem(0.08, 0, 0.09, 0.98));
    return [1.17, 0.4];
  },
  rueckflussring(P) {
    P.g(rod(0.1, 0.12, 0, 0.22));
    P.g(hoop(0.45, 0.07, 0, 0, 0.72, true, 40));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.4; P.t(spike(0.07, 0.22, Math.sin(a) * 0.49, 0.72 + Math.cos(a) * 0.49, a + 0.7)); }
    P.a(gem(0.1, 0, 0, 0.72));
    return [1.2, 0.48];
  },
  partikelklinge(P) {
    P.g(plate([[-0.13, 0], [0.13, 0], [0.17, 0.75], [0, 1.22], [-0.17, 0.75]], 0.06));
    P.a(rod(0.025, 0.025, 0.1, 0.95, 0, 0.06));
    return [1.2, 0.16];
  },
  kampfstab(P) {
    P.g(rod(0.085, 0.085, 0, 1.75));
    [0.15, 1.6].forEach(z => P.t(rod(0.12, 0.12, z - 0.1, z + 0.1)));
    P.a(orb(0.1, 0, 0, 1.8));
    return [1.78, 0.1];
  },
  spiegelklinge(P) {
    P.g(plate([[-0.1, 0], [0.22, 0], [0.34, 0.55], [0.14, 1.2], [-0.1, 0.9]], 0.05));
    P.t(plate([[-0.3, 0.05], [-0.16, 0.05], [-0.16, 0.75], [-0.26, 0.6]], 0.05));
    P.a(plate([[0.0, 0.2], [0.12, 0.25], [0.1, 0.8], [0.0, 0.7]], 0.09));
    return [1.18, 0.28];
  },
  bruchgabel(P) {
    P.g(rod(0.12, 0.09, 0, 0.45));
    P.g(new THREE.BoxGeometry(0.56, 0.12, 0.14).translate(0, 0, 0.45));
    [-0.22, 0.22].forEach(x => P.g(plate([[x - 0.06, 0.45], [x + 0.06, 0.45], [x + 0.06, 1.0], [x + (x > 0 ? -0.07 : 0.07), 1.1], [x + 0.02, 1.4], [x - 0.06, 1.05]], 0.08)));
    return [1.35, 0.28];
  },
  dreizack(P) {
    P.g(rod(0.11, 0.06, 0, 0.95));
    P.g(plate([[-0.07, 0.95], [0.07, 0.95], [0.13, 1.15], [0, 1.6], [-0.13, 1.15]], 0.07));
    [-1, 1].forEach(s => P.g(plate([[0, 0.82], [s * 0.42, 1.0], [s * 0.42, 1.45], [s * 0.3, 1.14], [0, 0.98]], 0.06)));
    P.t(hoop(0.14, 0.028, 0, 0, 0.55));
    return [1.57, 0.4];
  },
  stimmgabel(P) {
    P.g(rod(0.12, 0.08, 0, 0.5));
    P.g(line([[-0.2, 0, 1.45], [-0.2, 0, 0.7], [0, 0, 0.5], [0.2, 0, 0.7], [0.2, 0, 1.45]], 0.065));
    P.a(orb(0.08, 0, 0, 1.05));
    P.t(hoop(0.3, 0.018, 0, 0, 1.45, false, 28));
    return [1.45, 0.22];
  },
  druckfaust(P) {
    P.g(orb(0.34, 0, 0, 0.36, 1, 0.82, 1.1));
    [-0.18, 0, 0.18].forEach(x => P.t(orb(0.11, x, 0.05, 0.7)));
    [0.04, 0.18].forEach(z => P.d(hoop(0.26, 0.05, 0, 0, z)));
    return [0.76, 0.3];
  },
  rammhandschuh(P) {
    P.g(rod(0.2, 0.3, 0, 0.4));
    P.g(new THREE.BoxGeometry(0.68, 0.46, 0.44).translate(0, 0, 0.6));
    P.t(new THREE.BoxGeometry(0.76, 0.52, 0.12).translate(0, 0, 0.87));
    [-0.26, 0.26].forEach(x => P.d(rod(0.06, 0.06, -0.1, 0.55, x, 0.28)));
    return [0.92, 0.36];
  },
  klauen(P) {
    P.g(orb(0.24, 0, 0, 0.18, 1.3, 0.75, 1));
    [-0.2, 0, 0.2].forEach(x => P.g(plate([[x - 0.065, 0.24], [x + 0.065, 0.24], [x + 0.11, 0.66], [x + 0.02, 1.16], [x, 0.69]], 0.045)));
    return [1.1, 0.28];
  }
};

// Zufalls-Detail an jeder Form
function addDetail(P, id, tip, half) {
  if (id === 'zacken') [-1, 1].forEach(s => [0.42, 0.66].forEach(k => P.t(spike(0.05, 0.17, s * half * 0.85, tip * k, s * 1.2))));
  else if (id === 'haken') P.t(line([[half * 0.5, 0.04, tip * 0.78], [half + 0.2, 0.04, tip * 0.86], [half + 0.24, 0.04, tip * 0.7], [half + 0.12, 0.04, tip * 0.6]], 0.035));
  else [-0.12, 0.12].forEach(x => P.t(spike(0.05, 0.3, x, tip * 0.9, x * 1.2)));
}

const smooth = k => k * k * (3 - 2 * k);

// Umriss um die eigene Mitte: die Teile liegen weit vor dem Handgelenk
function ink(mesh, t) {
  outline(mesh, t);
  const g = mesh.geometry, o = mesh.children[mesh.children.length - 1];
  if (!g.userData.smooth) {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    o.position.set(c.x * (1 - o.scale.x), c.y * (1 - o.scale.y), c.z * (1 - o.scale.z));
  }
  return mesh;
}

// form: 'f_…', material: Werkstoff vom Sekundär-Talent, build: { w, l }, detail: id
export function forgeArm({ form, color, material, build, detail, armRadius, armLength }) {
  const glow = material || flat(color, 0.95);
  const steel = toon({ color: 0xcfd6df }), dark = toon({ color: 0x2b2730 }), bright = flat(color, 0.95);
  const head = new THREE.Mesh(new THREE.BufferGeometry(), glow);
  const body = [];
  const add = mat => geo => {
    geo.scale(build.w, build.w, build.l);
    const m = new THREE.Mesh(geo, mat);
    if (mat === glow) body.push(m);
    head.add(mat === bright ? m : ink(m, 0.022));
    return m;
  };
  const P = { g: add(glow), t: add(steel), d: add(dark), a: add(bright) };
  const [tip, half] = (SHAPES[form.slice(2)] || SHAPES.partikelklinge)(P);
  addDetail(P, detail, tip, half);
  const grow = new THREE.Group(); grow.add(head);

  // Der umgeformte Unterarm: liegt in Körperkoordinaten vom Ellbogen (0) bis zum Handgelenk (+y)
  const sleeve = new THREE.Group();
  const r = armRadius * (0.85 + build.w * 0.2), len = armLength;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.05, len * 0.86, 8), glow);
  shaft.position.y = len * 0.57; sleeve.add(ink(shaft, 0.008));
  body.push(shaft);
  [0.2, 0.55, 0.96].forEach((t, i) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * (1.22 + i * 0.12), r * 0.2, 6, 8), i === 2 ? bright : steel);
    band.rotation.x = Math.PI / 2; band.position.y = len * t; sleeve.add(band);
  });
  const moteGeo = new THREE.OctahedronGeometry(1, 0);
  // Lose Partikel: am Arm und an der Waffe, beim Umformen fliegen sie zusammen
  const motes = [];
  const rand = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 30; i++) {
    const onArm = i < 10, m = new THREE.Mesh(moteGeo, bright);
    const home = onArm
      ? new THREE.Vector3((rand(i, 1) - 0.5) * r * 3.4, len * rand(i, 2), (rand(i, 3) - 0.5) * r * 3.4)
      : new THREE.Vector3((rand(i, 1) - 0.5) * (half * 2 + 0.22) * build.w, (rand(i, 2) - 0.5) * 0.3, tip * build.l * rand(i, 3));
    const s = onArm ? 1.6 : 1;
    const away = new THREE.Vector3(rand(i, 4) - 0.5, rand(i, 5) - 0.5, rand(i, 6) - 0.5).multiplyScalar(onArm ? 0.55 : 2.2);
    m.userData = { home, away, size: onArm ? r * 0.22 : 0.03 + rand(i, 7) * 0.035, phase: rand(i, 8) * 6.28, drift: s };
    (onArm ? sleeve : grow).add(m); motes.push(m);
  }

  // hidden: so lange bleibt die Waffe weg (Wurf), dann bildet sie sich neu
  let start = -10, hidden = 0;
  const update = now => {
    const gone = now < hidden;
    const k = gone ? 0 : Math.min(1, Math.max(0, (now - start) / 0.6));
    head.visible = !gone && k > 0.05;
    head.scale.z = head.userData.sz * (0.15 + 0.85 * smooth(k));
    head.scale.x = head.userData.sx * smooth(k); head.scale.y = head.userData.sy * smooth(k);
    const scatter = (1 - k) * (1 - k);
    motes.forEach(m => {
      const u = m.userData;
      m.visible = !gone || u.drift > 1;
      m.position.copy(u.home).addScaledVector(u.away, scatter);
      m.position.x += Math.sin(now * 3 + u.phase) * u.size * 0.7;
      m.position.y += Math.cos(now * 2.4 + u.phase) * u.size * 0.7;
      m.rotation.set(now * 2 + u.phase, now * 1.5, 0);
      m.scale.setScalar(u.size * (1 + scatter));
    });
  };
  // Die Haltung (Kern/Balance/Überzug) skaliert die Waffe; die Werte merken, damit das Wachsen sie nicht überschreibt
  const stanceScale = (x, y, z) => Object.assign(head.userData, { sx: x, sy: y, sz: z });
  stanceScale(1, 1, 1);
  head.userData.parts = body;
  head.userData.stanceScale = stanceScale;
  // Der Arm ist immer sichtbar, wenn umgeformt: er treibt die Bewegung an
  shaft.onBeforeRender = () => update(performance.now() / 1000);
  update(performance.now() / 1000);

  return {
    head, grow, sleeve, update,
    form: () => { start = performance.now() / 1000; hidden = 0; },
    throwAway: seconds => { const t = performance.now() / 1000; hidden = t + seconds; start = hidden; }
  };
}

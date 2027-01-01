// Comic-Stil: Cel-Shading, Tusche-Konturen, gemalte Canvas-Texturen (nur Optik, keine Spiellogik)
const THREE = window.THREE;

let gradient = null;
function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([85,80,95, 165,160,165, 255,255,255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

export function toon(params) {
  return new THREE.MeshToonMaterial(Object.assign({ gradientMap: toonGradient() }, params));
}

export function flat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 });
}

// Tusche-Kontur: schwarze Rückseiten-Hülle. Glatte Formen werden entlang der Normalen aufgeblasen,
// kantige (Splitter, Trümmer) nur vergrößert.
export function outline(mesh, t = 0.06) {
  let g = mesh.geometry;
  const mat = new THREE.MeshBasicMaterial({ color: 0x0d0a0c, side: THREE.BackSide });
  let o;
  if (g.userData.smooth) {
    g = g.clone();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + n.getX(i) * t * 0.55, p.getY(i) + n.getY(i) * t * 0.55, p.getZ(i) + n.getZ(i) * t * 0.55);
    }
    o = new THREE.Mesh(g, mat);
  } else {
    g.computeBoundingBox();
    const s = new THREE.Vector3();
    g.boundingBox.getSize(s);
    o = new THREE.Mesh(g, mat);
    o.scale.set(1 + (t * 2) / Math.max(s.x, 0.05), 1 + (t * 2) / Math.max(s.y, 0.05), 1 + (t * 2) / Math.max(s.z, 0.05));
  }
  mesh.add(o);
  return mesh;
}

// Kleine Gegnerteile brauchen weniger Ecken als die eigene Figur im Editor
let detail = 1;
export function setDetail(k) { detail = k; }
const seg = n => Math.max(6, Math.round(n * detail));

function smooth(g) { g.userData.smooth = true; return g; }

export function ball(r, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, seg(r < 0.15 ? 14 : 20), seg(r < 0.15 ? 10 : 14));
  g.scale(sx, sy, sz);
  g.computeVertexNormals();
  // Normalen direkt aus dem Ellipsoid, damit an Naht und Polen keine Risse entstehen
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) / (sx * sx), p.getY(i) / (sy * sy), p.getZ(i) / (sz * sz)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return smooth(g);
}

// Drehkörper aus [Radius, Höhe]-Paaren (Höhe aufsteigend): Gliedmaßen, Rumpf, Rohre
export function lathe(profile, flatten = 1) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y));
  const g = new THREE.LatheGeometry(pts, seg(20));
  if (flatten !== 1) { g.scale(1, 1, flatten); g.computeVertexNormals(); }
  return smooth(g);
}

// Muskel-Glied von y=0 (Gelenk) nach unten
export function limb(len, top, belly, end) {
  return lathe([[0, -len - end * 0.7], [end * 0.8, -len - end * 0.35], [end, -len], [(belly + end) / 2, -len * 0.7],
    [belly, -len * 0.35], [top, -len * 0.08], [top * 0.8, top * 0.45], [0, top * 0.7]]);
}

export function roundBox(w, h, d, r = 0.12) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  // Unterteilt wird nur an den Rundungen, die großen Flächen bleiben ein Stück
  const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5);
  const p = g.attributes.position, n = g.attributes.normal;
  const edge = (x, size) => { const k = Math.round((x / size + 0.5) * 5), half = size / 2; return [-half, -half + r * 0.4, -half + r, half - r, half - r * 0.4, half][k] ?? x; };
  for (let i = 0; i < p.count; i++) p.setXYZ(i, edge(p.getX(i), w), edge(p.getY(i), h), edge(p.getZ(i), d));
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  const lim = (x, m) => Math.max(-m, Math.min(m, x));
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    c.set(lim(v.x, w / 2 - r), lim(v.y, h / 2 - r), lim(v.z, d / 2 - r));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return smooth(g);
}

// Facettierte Kristallklinge entlang der y-Achse
export function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.08, -0.62);
  [[0.08, -0.62], [0.2, -0.42], [0.14, -0.3], [0.19, 0.3], [0, 0.82], [-0.17, 0.28], [-0.12, -0.3], [-0.2, -0.42]].forEach(([x, y]) => s.lineTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
  g.translate(0, 0, -0.02);
  return g;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return new THREE.CanvasTexture(c);
}

export function skyTexture() {
  return canvasTexture(16, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#24344f');
    g.addColorStop(0.45, '#4d5273');
    g.addColorStop(0.7, '#9a6a72');
    g.addColorStop(0.85, '#e39a63');
    g.addColorStop(1, '#4a3d48');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}

// Rissiger Beton mit Tuschestrichen
export function concreteTexture() {
  return canvasTexture(1024, 1024, (x, w, h) => {
    x.fillStyle = '#6f6869'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      x.fillStyle = Math.random() > 0.5 ? 'rgba(170,150,140,0.10)' : 'rgba(60,54,62,0.10)';
      x.beginPath();
      x.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 110, 10 + Math.random() * 55, Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
    x.strokeStyle = '#4a4248'; x.lineWidth = 4;
    for (let i = 0; i <= w; i += 256) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 6, h); x.moveTo(0, i); x.lineTo(w, i - 5); x.stroke();
    }
    x.strokeStyle = '#2b2529';
    for (let i = 0; i < 14; i++) {
      let px = Math.random() * w, py = Math.random() * h, a = Math.random() * 6.28;
      for (let k = 0; k < 7; k++) {
        x.lineWidth = Math.max(0.8, 4 - k * 0.5);
        x.beginPath(); x.moveTo(px, py);
        a += (Math.random() - 0.5) * 1.3;
        px += Math.cos(a) * 24; py += Math.sin(a) * 24;
        x.lineTo(px, py); x.stroke();
      }
    }
    x.lineWidth = 1.5;
    for (let i = 0; i < 60; i++) {
      const px = Math.random() * w, py = Math.random() * h;
      for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(px + k * 6, py); x.lineTo(px + k * 6 - 9, py + 12); x.stroke(); }
    }
  });
}

export function windowTexture() {
  return canvasTexture(128, 256, (x, w, h) => {
    x.fillStyle = '#4b4a5c'; x.fillRect(0, 0, w, h);
    for (let r = 8; r < h - 12; r += 22) {
      for (let c = 8; c < w - 12; c += 24) {
        x.fillStyle = Math.random() < 0.3 ? '#ffc977' : '#2c2e42';
        x.fillRect(c, r, 15, 12);
        x.strokeStyle = '#16121a'; x.lineWidth = 2; x.strokeRect(c, r, 15, 12);
      }
    }
  });
}

// Zackige Flamme (zweilagig), flackert selbstständig
export function flame(size = 0.5) {
  const tongue = (k) => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.25 * k);
    s.quadraticCurveTo(0.42 * k, -0.1 * k, 0.22 * k, 0.35 * k);
    s.lineTo(0.3 * k, 0.3 * k);
    s.quadraticCurveTo(0.2 * k, 0.7 * k, -0.05 * k, 1.0 * k);
    s.quadraticCurveTo(0.02 * k, 0.55 * k, -0.2 * k, 0.4 * k);
    s.lineTo(-0.22 * k, 0.6 * k);
    s.quadraticCurveTo(-0.45 * k, 0.05 * k, 0, -0.25 * k);
    return new THREE.ShapeGeometry(s);
  };
  const m = new THREE.Mesh(tongue(size), flat(0xff6a1a, 0.92));
  const core = new THREE.Mesh(tongue(size * 0.58), flat(0xffd45a, 0.95));
  core.position.z = 0.01;
  m.add(core);
  const phase = Math.random() * 6.28;
  m.onBeforeRender = () => {
    const t = performance.now() * 0.011 + phase;
    m.scale.set(1 + Math.sin(t * 1.7) * 0.16, 1 + Math.sin(t) * 0.3, 1);
    m.rotation.z = Math.sin(t * 0.6) * 0.2;
  };
  return m;
}

export function shard(size = 0.12, color = 0xa9f4ff) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), flat(color, 0.9));
  m.scale.y = 1.9;
  return outline(m, 0.018);
}

// Element-Effekte für Waffe, Rune und Orbit
export function fx(type, color, size = 0.2) {
  if (type === 'flame') return flame(size * 1.8);
  if (type === 'shard') return shard(size * 0.4, color);
  let m;
  if (type === 'bubble') {
    m = new THREE.Mesh(ball(size * 0.45), flat(color, 0.55));
    const glint = new THREE.Mesh(ball(size * 0.12), flat(0xffffff));
    glint.position.set(-size * 0.15, size * 0.18, size * 0.38);
    m.add(glint);
  } else if (type === 'spark') {
    const s = new THREE.Shape();
    [[0.1, 0.9], [-0.35, -0.05], [-0.02, -0.02], [-0.2, -0.8], [0.38, 0.15], [0.03, 0.12]].forEach(([x, y], i) => i ? s.lineTo(x * size * 1.5, y * size * 1.5) : s.moveTo(x * size * 1.5, y * size * 1.5));
    m = new THREE.Mesh(new THREE.ShapeGeometry(s), flat(color));
  } else if (type === 'gear') {
    m = new THREE.Mesh(new THREE.TorusGeometry(size * 0.5, size * 0.14, 8, 24), toon({ color }));
    for (let i = 0; i < 8; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(size * 0.2, size * 0.25, size * 0.2), m.material);
      const a = i * Math.PI / 4;
      tooth.position.set(Math.cos(a) * size * 0.68, Math.sin(a) * size * 0.68, 0); tooth.rotation.z = a - Math.PI / 2; m.add(tooth);
    }
  } else if (type === 'leaf') {
    m = new THREE.Mesh(ball(size * 0.45, 0.55, 1.35, 0.2), toon({ color }));
    outline(m, 0.015);
  } else if (type === 'wave') {
    m = new THREE.Mesh(new THREE.TorusGeometry(size * 0.6, size * 0.07, 8, 32, Math.PI * 1.3), flat(color, 0.85));
  } else if (type === 'smoke') {
    m = new THREE.Mesh(ball(size * 0.6), flat(color, 0.4));
  } else {
    m = new THREE.Mesh(new THREE.BoxGeometry(size * 0.6, size * 0.6, size * 0.6), flat(color, 0.85));
    outline(m, 0.015);
  }
  const phase = Math.random() * 6.28;
  m.onBeforeRender = () => {
    const t = performance.now() * 0.004 + phase;
    m.scale.setScalar(1 + Math.sin(t * 2) * 0.18);
    m.rotation.z += type === 'gear' || type === 'cube' ? 0.03 : Math.sin(t) * 0.006;
  };
  return m;
}

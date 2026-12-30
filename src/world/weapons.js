// Jede Waffenart hat eine eigene Silhouette. Alle zeigen nach +z und liegen flach (gut von oben lesbar)
import { flat, toon, outline, lathe, ball, roundBox, bladeGeometry, shard } from './comicStyle.js';

const THREE = window.THREE;

// Flache Form aus [x, Länge]-Punkten
function plate(points, depth = 0.05) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  g.rotateX(Math.PI / 2);
  return g;
}

function rod(r1, r2, len, z = 0) {
  const g = new THREE.CylinderGeometry(r2, r1, len, 16);
  g.rotateX(Math.PI / 2); g.translate(0, 0, z);
  return g;
}

export function buildWeapon(kind, color, material = null) {
  const glow = material || new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const steel = material || toon({ color: 0xcfd6df }), dark = toon({ color: 0x2b2730 });
  let main;
  const add = (geo, mat, x = 0, y = 0, z = 0, ink = 0.03) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    main.add(ink ? outline(m, ink) : m);
    return m;
  };
  const start = geo => { main = new THREE.Mesh(geo, glow); };

  if (kind === 'trident') {
    start(rod(0.055, 0.055, 1.5, 0.15));
    add(plate([[-0.08, 0], [0.08, 0], [0.14, 0.22], [0, 0.66], [-0.14, 0.22]]), glow, 0, 0, 0.85);
    [-1, 1].forEach(s => {
      add(plate([[0, -0.06], [s * 0.42, 0.12], [s * 0.42, 0.62], [s * 0.3, 0.3], [0, 0.08]]), glow, 0, 0, 0.78);
    });
    [0.1, 0.45].forEach(z => add(new THREE.TorusGeometry(0.14, 0.025, 8, 24), flat(0xbff6ff, 0.85), 0, 0, z, 0));
    add(ball(0.11), flat(0xbff6ff), 0, 0, -0.66);
  } else if (kind === 'drill') {
    start(new THREE.ConeGeometry(0.3, 1.1, 24));
    main.geometry.rotateX(Math.PI / 2); main.geometry.translate(0, 0, 0.55);
    const spin = new THREE.Group(); main.add(spin);
    const pts = [];
    for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * Math.PI * 7; pts.push(new THREE.Vector3(Math.cos(a) * 0.32 * (1 - k), Math.sin(a) * 0.32 * (1 - k), k * 1.1)); }
    const helix = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.04, 8, false), steel);
    spin.add(helix);
    helix.onBeforeRender = () => { spin.rotation.z = performance.now() * 0.012; };
    add(rod(0.3, 0.34, 0.38, -0.2), dark);
    add(new THREE.TorusGeometry(0.36, 0.075, 8, 12), steel, 0, 0, -0.02);
    add(new THREE.TorusGeometry(0.33, 0.05, 8, 24), flat(color), 0, 0, -0.36, 0);
  } else if (kind === 'claws') {
    start(roundBox(0.52, 0.24, 0.34, 0.1));
    [-0.2, 0, 0.2].forEach(x => {
      add(plate([[-0.065, 0], [0.065, 0], [0.11, 0.42], [0.02, 0.92], [0, 0.45]]), glow, x, 0, 0.14);
    });
    [-0.26, 0.26].forEach(x => { const s = shard(0.09, 0xdffcff); s.position.set(x, 0.14, -0.08); main.add(s); });
  } else if (kind === 'prism') {
    start(new THREE.OctahedronGeometry(0.28, 0));
    main.geometry.translate(0, 0, 0.35);
  } else if (kind === 'katana') {
    start(plate([[-0.06, -0.35], [0.07, -0.35], [0.13, 0.5], [0.3, 1.2], [0.04, 0.85], [-0.05, 0.3]]));
    add(new THREE.TorusGeometry(0.11, 0.035, 8, 20), steel, 0, 0, -0.37);
    add(rod(0.05, 0.05, 0.42, -0.6), dark);
  } else if (kind === 'hammer') {
    start(roundBox(0.82, 0.44, 0.42, 0.1));
    main.geometry.translate(0, 0, 0.8);
    add(rod(0.07, 0.07, 1.2, 0.05), dark);
    [-0.44, 0.44].forEach(x => add(roundBox(0.14, 0.52, 0.5, 0.05), steel, x, 0, 0.8));
  } else if (kind === 'daggers') {
    start(plate([[-0.07, -0.1], [0.07, -0.1], [0.1, 0.3], [0, 0.66], [-0.05, 0.3]]));
    main.geometry.translate(0.2, 0, 0.1);
    add(plate([[-0.07, -0.1], [0.07, -0.1], [0.05, 0.3], [0, 0.66], [-0.1, 0.3]]), glow, -0.24, 0, 0.1);
    [0.2, -0.24].forEach(x => { add(roundBox(0.24, 0.07, 0.07, 0.03), steel, x, 0, -0.03); add(rod(0.04, 0.04, 0.24, -0.18), dark, x, 0, 0); });
  } else if (kind === 'shield') {
    start(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 6));
    main.geometry.translate(0, 0, 0); main.geometry.translate(0, 0.04, 0.3);
    add(new THREE.TorusGeometry(0.55, 0.05, 8, 6), steel, 0, 0.04, 0.3).rotation.x = Math.PI / 2;
    add(ball(0.14, 1, 0.6, 1), flat(0xffffff), 0, 0.12, 0.3);
    add(plate([[-0.08, 0], [0.08, 0], [0, 0.55]]), steel, 0, 0, 0.78);
  } else if (kind === 'needle') {
    start(rod(0.05, 0.004, 1.7, 0.75));
    add(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 0, -0.1).rotation.x = Math.PI / 2;
    add(rod(0.04, 0.04, 0.32, -0.3), dark);
  } else if (kind === 'whip') {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const k = i / 24; pts.push(new THREE.Vector3(Math.sin(k * 8) * 0.34 * k, 0, k * 2.1)); }
    start(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.055, 8, false));
    add(shard(0.1, color), glow, pts[24].x, 0, 2.1, 0);
    add(rod(0.08, 0.06, 0.4, -0.15), dark);
  } else if (kind === 'chakram') {
    start(new THREE.TorusGeometry(0.46, 0.07, 10, 40));
    main.geometry.rotateX(Math.PI / 2); main.geometry.translate(0, 0, 0.5);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      add(plate([[-0.09, 0], [0.1, 0], [0.12, 0.3]]), steel, Math.sin(a) * 0.5, 0, 0.5 + Math.cos(a) * 0.5).rotation.y = a;
    }
  } else if (kind === 'fork') {
    start(rod(0.06, 0.06, 0.7, -0.05));
    [-1, 1].forEach(s => add(roundBox(0.1, 0.1, 0.9, 0.04), glow, s * 0.2, 0, 0.75));
    add(roundBox(0.5, 0.12, 0.12, 0.05), steel, 0, 0, 0.32);
    add(ball(0.09), flat(0xffffff), 0, 0, 0.95, 0);
  } else if (kind === 'gauntlet') {
    start(ball(0.34, 1, 0.8, 1.1));
    main.geometry.translate(0, 0, 0.2);
    [-0.18, 0, 0.18].forEach(x => add(ball(0.11), steel, x, 0.04, 0.55));
    [-0.08, -0.24].forEach(z => add(new THREE.TorusGeometry(0.27, 0.055, 8, 24), dark, 0, 0, z));
  } else {
    start(bladeGeometry());
    main.geometry.rotateX(Math.PI / 2); main.geometry.translate(0, 0, 0.45);
  }
  outline(main, 0.035);
  return main;
}

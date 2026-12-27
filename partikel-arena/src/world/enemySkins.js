// Eigene Silhouette je Gegnertyp (nur Optik)
import { toon, flat, outline, ball, lathe, roundBox } from './comicStyle.js';

const THREE = window.THREE;

export function dressEnemy(type, rig, primary, accent) {
  const { g, legL, legR, armL, armR, head } = rig;
  const part = (parent, geo, mat, x = 0, y = 0, z = 0, t = 0.035) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true;
    parent.add(t ? outline(m, t) : m);
    return m;
  };
  const dark = toon({ color: 0x2a2630 });
  const main = toon({ color: primary });
  const bone = toon({ color: 0xe6dccb });
  const horn = lathe([[0.09, 0], [0.06, 0.18], [0, 0.45]]);

  if (type === 'breaker') {
    // Rammbock: riesige Schultern, Brustplatte, Fäuste wie Hämmer
    [-1, 1].forEach(s => {
      part(g, ball(0.34, 1.1, 0.85, 1), main, s * 0.56, 1.84, 0);
      part(g, horn, bone, s * 0.68, 2.04, 0, 0.025).rotation.z = -s * 0.55;
    });
    part(g, roundBox(0.66, 0.46, 0.24, 0.1), main, 0, 1.56, 0.18);
    [armL, armR].forEach(a => part(a, roundBox(0.34, 0.34, 0.38, 0.12), dark, 0, -0.66, 0.34));
    part(head, roundBox(0.34, 0.14, 0.2, 0.06), main, 0, -0.14, 0.14);
  } else if (type === 'fluid') {
    // Fluid: Glaskuppel und Tanks mit Flüssigkeit
    part(head, ball(0.36), flat(accent, 0.45), 0, 0.02, 0, 0);
    part(g, lathe([[0, -0.4], [0.24, -0.32], [0.24, 0.26], [0.1, 0.38], [0, 0.4]]), flat(accent, 0.7), 0, 1.55, -0.38);
    part(g, ball(0.13), flat(primary), 0, 1.5, 0.24, 0.02);
    [armL, armR].forEach(a => part(a, ball(0.19), flat(accent, 0.75), 0, -0.64, 0.32, 0));
    part(g, new THREE.TorusGeometry(0.42, 0.055, 10, 32), main, 0, 1.08, 0).rotation.x = Math.PI / 2;
  } else if (type === 'ghost') {
    // Geist: schwebende Robe statt Beine, Kapuze, leuchtende Augen
    legL.visible = false; legR.visible = false;
    const robe = part(g, lathe([[0.62, 0.22], [0.42, 0.55], [0.3, 1.1], [0.34, 1.6], [0.12, 1.9]], 0.75), new THREE.MeshToonMaterial({ color: 0x3b2460, side: THREE.DoubleSide }), 0, 0, 0, 0);
    robe.onBeforeRender = () => { robe.rotation.y = Math.sin(performance.now() * 0.003) * 0.25; };
    part(head, new THREE.SphereGeometry(0.34, 24, 18, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.75), new THREE.MeshToonMaterial({ color: primary, side: THREE.DoubleSide }), 0, 0.02, -0.02, 0);
    [-1, 1].forEach(s => part(head, ball(0.045, 1.3, 0.8, 0.6), flat(0xf5d0fe), s * 0.085, 0.02, 0.23, 0));
  } else if (type === 'boss') {
    // Boss: Hörnerkrone, Umhang, Glutkern und Stacheln
    [-1, 1].forEach(s => {
      part(head, horn, bone, s * 0.18, 0.15, 0, 0.025).rotation.z = -s * 0.6;
      part(g, ball(0.3, 1.2, 0.8, 1), dark, s * 0.55, 1.86, 0);
      [0, 1, 2].forEach(i => part(g, horn, main, s * (0.45 + i * 0.14), 2.02 - i * 0.07, -0.05, 0.02).rotation.z = -s * (0.2 + i * 0.3));
    });
    [-0.14, 0, 0.14].forEach((x, i) => part(head, horn, main, x, 0.23 + (i === 1 ? 0.04 : 0), 0.06, 0.018).scale.setScalar(0.65));
    part(g, ball(0.16), flat(0xffd45a), 0, 1.56, 0.25, 0.04);
    const cape = new THREE.CylinderGeometry(0.4, 0.82, 1.55, 28, 1, true, Math.PI * 0.6, Math.PI * 0.8);
    part(g, cape, new THREE.MeshToonMaterial({ color: 0x7f1d1d, side: THREE.DoubleSide }), 0, 1.07, -0.05, 0);
  } else {
    // Übungspuppen: Zielscheibe auf der Brust
    [[0.26, 0xf1f4f6], [0.18, 0xd63a3a], [0.09, 0xf1f4f6]].forEach(([r, c], i) =>
      part(g, new THREE.CircleGeometry(r, 32), flat(c), 0, 1.5, 0.27 + i * 0.004, 0));
    part(head, roundBox(0.5, 0.1, 0.5, 0.05), bone, 0, 0.14, 0);
  }
}

import { actIndex } from '../data/storyData.js';
// Stimmung der späten Akte: Sturm auf der Brücke, Asche im Viertel, der Riss am Nullpunkt
const MOODS = {
  storm: { sky: 0x0a0f17, fog: 0.017, hemi: [0x7f93b4, 0x10141c, 0.62], sun: [0x9fb6d8, 0.6], warm: [0xd9a577, 0.25], cool: [0x9fc4ff, 0.6] },
  ash: { sky: 0x1b0e09, fog: 0.015, hemi: [0xc89a82, 0x2a150c, 0.7], sun: [0xffb37a, 0.6], warm: [0xff6a1f, 1.15], cool: [0x8a5a4a, 0.3] },
  rift: { sky: 0x0d0a24, fog: 0.012, hemi: [0x9a8cff, 0x0c2438, 0.78], sun: [0xb9d8ff, 0.65], warm: [0x8b5cf6, 1.0], cool: [0x22d3ee, 1.0] }
};

// Akt I–III wie gehabt, ab Akt IV eigene Stimmung; in der Tiefe wechseln sie sich ab
export function moodFor(area) {
  const act = actIndex(area + 1);
  if (act < 3) return null;
  return ['storm', 'ash', 'rift'][(act - 3) % 3];
}

const SPAN = 36;
// Platz in der Welt behalten, auch wenn das Wetter der Figur folgt
const wrap = v => ((v + SPAN / 2) % SPAN + SPAN) % SPAN - SPAN / 2;

export function createWeather(THREE, scene, lights) {
  const { hemi, sun, warm, cool } = lights;
  const all = [hemi, sun, warm, cool];
  const base = all.map(l => ({ color: l.color.getHex?.(), ground: l.groundColor?.getHex?.(), intensity: l.intensity }));
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  let kind = null, parts = null, t = 0, flash = 7, baseFog = scene.fog.density;

  const cloud = (count, color, size, opacity, glow) => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([(Math.random() - 0.5) * 38, Math.random() * 12, (Math.random() - 0.5) * 38], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
    mesh.frustumCulled = false; root.add(mesh);
    return { geo, pos, count };
  };
  const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

  function build(k) {
    while (root.children.length) { const o = root.children[0]; root.remove(o); o.geometry?.dispose?.(); o.material?.dispose?.(); }
    const p = {}; let heap;
    if (k === 'storm') {
      p.spray = cloud(500, 0xbcd4f2, 0.09, 0.55, false);
      // Zwei Suchscheinwerfer streifen über den Boden
      p.spots = [0, 1].map(() => {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), glowMat(0xdbe9ff, 0.13));
        disc.rotation.x = -Math.PI / 2; root.add(disc); return disc;
      });
    } else if (k === 'ash') {
      p.ash = cloud(420, 0xb9b2ac, 0.16, 0.75, false);
      p.embers = cloud(150, 0xff7a2a, 0.15, 0.95, true);
    } else if (k === 'rift') {
      p.motes = cloud(260, 0x67e8f9, 0.13, 0.85, true);
      // Kleine, blasse Splitterhaufen: Kulisse, nichts zum Einsammeln
      p.shards = Array.from({ length: 36 }, (_, i) => {
        if (i % 4 === 0) heap = [(Math.random() - 0.5) * SPAN, 2.6 + Math.random() * 1.6, (Math.random() - 0.5) * SPAN];
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.05 + Math.random() * 0.07), glowMat(i % 3 ? 0x6d5ae6 : 0x22d3ee, 0.3));
        m.scale.y = 2.2; m.rotation.z = Math.random() * 3;
        m.userData = { x: heap[0] + Math.random() - 0.5, y: heap[1] + Math.random() - 0.5, z: heap[2] + Math.random() - 0.5, phase: Math.random() * 6.3 };
        root.add(m); return m;
      });
    }
    return p;
  }

  function set(k) {
    if (k === kind) return;
    kind = k || null;
    const m = MOODS[kind];
    root.visible = !!m;
    all.forEach((l, i) => {
      const want = m && [m.hemi, m.sun, m.warm, m.cool][i];
      l.color.setHex(want ? want[0] : base[i].color);
      if (l.groundColor) l.groundColor.setHex(want ? want[1] : base[i].ground);
      l.intensity = want ? want[want.length - 1] : base[i].intensity;
    });
    scene.fog.density = m ? m.fog : baseFog;
    if (m) { scene.background.setHex(m.sky); scene.fog.color.setHex(m.sky); }
    parts = build(kind);
  }

  const drift = (c, dt, vy, sway) => {
    for (let i = 0; i < c.count; i++) {
      let y = c.pos[i * 3 + 1] + vy * dt;
      if (y < 0) y += 12; else if (y > 12) y -= 12;
      c.pos[i * 3 + 1] = y;
      c.pos[i * 3] += Math.sin(t * 0.8 + i) * sway * dt;
    }
    c.geo.attributes.position.needsUpdate = true;
  };

  function update(dt) {
    if (!kind) return;
    t += dt;
    if (kind === 'storm') {
      drift(parts.spray, dt, -14, 2.5);
      parts.spots.forEach((d, i) => { d.position.set(Math.sin(t * 0.33 + i * 3.1) * 12, 0.07 + i * 0.01, Math.cos(t * 0.21 + i * 1.7) * 9); });
      // Seltenes, schwaches Wetterleuchten
      flash -= dt;
      if (flash < 0) flash = 9 + Math.random() * 8;
      hemi.intensity = MOODS.storm.hemi[2] + (!calm && flash < 0.18 ? 0.55 : 0);
    } else if (kind === 'ash') {
      drift(parts.ash, dt, -0.9, 0.7);
      drift(parts.embers, dt, 1.3, 1.1);
      warm.intensity = MOODS.ash.warm[1] + Math.sin(t * 5.3) * 0.12 + Math.sin(t * 2.1) * 0.1;
    } else {
      drift(parts.motes, dt, 0.7, 0.4);
      parts.shards.forEach(s => { s.position.set(wrap(s.userData.x - root.position.x), s.userData.y + Math.sin(t * 0.7 + s.userData.phase) * 0.25, wrap(s.userData.z - root.position.z)); s.rotation.y += dt * 0.4; s.rotation.x += dt * 0.25; });
    }
  }

  return { set, update, follow: (x, z) => root.position.set(x, 0, z), get kind() { return kind; } };
}

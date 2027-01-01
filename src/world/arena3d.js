// =========================================================================
// EINGEFRORENES ARENA-MODUL: 34x34 Hafen-Arena, Beleuchtung, Regen & Props
// =========================================================================
import { bakeStatic } from './bake.js';
import { quality } from '../quality.js';
import { initParticles } from './particleForm.js';
import { ARENA_HALF, state } from '../state.js';
import { DOCK } from './terrain.js';
import { createWeather } from './weather.js';
import { damageContainer, litter } from './scenery.js';
import { buildHazards, HARBOR_HAZARDS } from './hazards.js';
import { createOutskirts, updateOutskirts } from './outskirts.js';

import { toon, flat, outline, canvasTexture, roundBox, lathe } from './comicStyle.js';

const THREE = window.THREE;

export let renderer, scene, camera;
export let worldGroup, dynamicGroup, playerGroup, aimGroup, themeGroup;
let harborGroup, dockGroup, floorMat, harborMap, rainMesh, gate;
const baseParts = []; // fester Boden der Einzel-Arena, in der offenen Welt ausgeblendet
const floorCache = {};
export let footRingMat, aimArrow, aimLine;
let rainGeo, rainCount = 420;
let weather, hemiLight, moonLight, warmAccent, coolAccent, moonBall, poles = [];

// Grafikspeicher freigeben (geteilte Geometrien ausgenommen)
export function release(obj) {
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.isSkinnedMesh && o.skeleton.dispose) o.skeleton.dispose();
  });
}

function autoRelease(group) {
  const remove = group.remove;
  group.remove = function (...objs) {
    objs.forEach(o => { if (o && o.traverse) release(o); });
    return remove.apply(this, objs);
  };
}

export function clearGroup(grp) {
  while (grp.children.length > 0) grp.remove(grp.children[0]);
}

// ---------- Hafenkulisse ----------
const CONTAINER_COLORS = [0x474d56, 0x3d4854, 0x504c47, 0x434b4d, 0x574542];

export function box(parent, w, h, d, color, x, y, z, ink = 0.06) {
  const m = new THREE.Mesh(roundBox(w, h, d, 0.06), toon({ color }));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(ink ? outline(m, ink) : m);
  return m;
}

// Seecontainer mit Sickenprofil, Länge entlang der längeren Seite
export function container(parent, w, h, d, color, x, y, z) {
  const body = box(parent, w, h, d, color, x, y, z, 0.07);
  const along = w >= d, len = along ? w : d, dark = new THREE.Color(color).multiplyScalar(0.7);
  for (let p = -len / 2 + 0.35; p < len / 2 - 0.2; p += 0.45) {
    [-1, 1].forEach(side => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(along ? 0.16 : 0.07, h - 0.3, along ? 0.07 : 0.16), toon({ color: dark }));
      rib.position.set(along ? p : side * w / 2, 0, along ? side * d / 2 : p);
      body.add(rib);
    });
  }
  damageContainer(body, w, h, d);
  return body;
}

function buildHarbor() {
  const half = ARENA_HALF;
  const pedestal = new THREE.Group(); scene.add(pedestal); baseParts.push(pedestal);
  box(pedestal, half * 2 + 3, 5, half * 2 + 3, 0x2c3038, 0, -2.55, 0, 0);
  // Nordwand: gestapelte Container. Seiten niedriger, Süden nur Kaimauer (freie Sicht)
  for (let i = 0; i < 6; i++) {
    const x = -half + 2.9 + i * 5.7;
    container(harborGroup, 5.5, 2.5, 2.4, CONTAINER_COLORS[i % 5], x, 1.25, -half - 1.3);
    if (i % 3 !== 1) container(harborGroup, 5.5, 2.5, 2.4, CONTAINER_COLORS[(i + 2) % 5], x + 0.3, 3.8, -half - 1.4);
  }
  [-1, 1].forEach(s => {
    for (let i = 0; i < 6; i++) container(harborGroup, 1.6, 3.2, 5.5, CONTAINER_COLORS[(i + (s > 0 ? 3 : 1)) % 5], s * (half + 0.9), 1.6, -half + 2.9 + i * 5.7);
  });
  box(harborGroup, half * 2 + 2, 0.7, 0.9, 0x515763, 0, 0.35, half + 0.5);
  for (let x = -half + 2; x <= half - 2; x += 5) {
    const bollard = new THREE.Mesh(lathe([[0.3, 0], [0.18, 0.15], [0.2, 0.5], [0.34, 0.62], [0, 0.72]]), toon({ color: 0x23262d }));
    bollard.position.set(x, 0.7, half + 0.5); harborGroup.add(outline(bollard, 0.05));
  }

  // Laderampen: begehbare Höhe
  [-1, 1].forEach(s => {
    const width = half - DOCK.x, cx = s * (DOCK.x + width / 2);
    box(dockGroup, width, DOCK.h, DOCK.half * 2, 0x5a616e, cx, DOCK.h / 2, 0, 0.07);
    box(dockGroup, 0.22, 0.12, DOCK.half * 2, 0x857a5c, s * (DOCK.x + 0.11), DOCK.h + 0.02, 0, 0.03);
    for (let z = -4; z <= 4; z += 2) box(dockGroup, 0.2, 1.0, 0.5, 0x1b1e24, s * DOCK.x, 0.8, z, 0);
    [-1, 1].forEach(end => {
      const run = DOCK.ramp - DOCK.half;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(run, 0); shape.lineTo(0, DOCK.h);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      geo.rotateY(-end * Math.PI / 2);
      const ramp = new THREE.Mesh(geo, toon({ color: 0x6a717d, side: THREE.DoubleSide }));
      ramp.position.set(cx + end * width / 2, 0, end * DOCK.half); ramp.receiveShadow = true;
      dockGroup.add(ramp);
      for (let i = 1; i < 6; i++) box(dockGroup, width - 0.3, 0.07, 0.14, 0x2c3038, cx, DOCK.h * (1 - i / 6) + 0.05, end * (DOCK.half + run * i / 6), 0);
    });
  });

  // Kräne, Frachter und Hafenlichter
  [-12, 14].forEach((x, i) => {
    const steel = 0x625c50;
    [-2, 2].forEach(dx => box(harborGroup, 0.6, 15, 0.6, steel, x + dx, 2.5, -29, 0.12));
    box(harborGroup, 5.4, 0.8, 1.2, steel, x, 10, -29, 0.12);
    box(harborGroup, 0.6, 0.6, 12, steel, x, 10.6, -25 + i, 0.1);
    box(harborGroup, 0.06, 4, 0.06, 0x14161a, x, 8.4, -20 + i, 0);
    container(harborGroup, 3.6, 1.6, 1.8, CONTAINER_COLORS[i * 2 + 1], x, 5.6, -20 + i);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), flat(0xb8473c)); beacon.position.set(x, 11.4, -29); harborGroup.add(beacon);
  });
  box(harborGroup, 26, 5.8, 7, 0x2a2c32, 4, -2.15, -40, 0.18);
  box(harborGroup, 24, 0.5, 6, 0x8b929c, 4, 1.0, -40, 0.1);
  box(harborGroup, 6, 4, 4.5, 0xc9ced6, 12, 3.2, -40, 0.14);
  for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.5), flat(0xc9b78f)); w.position.set(10 + i * 0.8, 4, -37.7); harborGroup.add(w); }
}

// Tor in der Nordwand: öffnet sich, wenn die Welle besiegt ist
function buildGate() {
  const g = new THREE.Group(); g.position.set(0, 0, -ARENA_HALF - 0.02);
  [-2.5, 2.5].forEach(x => box(g, 0.7, 4.2, 0.9, 0x2a2d33, x, 2.1, 0, 0.09));
  box(g, 5.7, 0.7, 0.9, 0x2a2d33, 0, 4.4, 0, 0.09);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4), flat(0xbfe8ff, 0.85));
  glow.position.set(0, 2.0, 0.05); glow.visible = false; g.add(glow);
  const doors = [-1, 1].map(side => {
    const d = box(g, 2.15, 4, 0.3, 0x555c66, side * 1.08, 2.0, 0.2, 0.06);
    d.userData.side = side;
    return d;
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshBasicMaterial({ color: 0xb8473c }));
  lamp.position.set(0, 5.05, 0); g.add(lamp);
  scene.add(g);
  gate = { group: g, glow, doors, lamp, open: false, t: 0 };
}

export function setGate(open) {
  gate.open = open;
  if (!open) gate.t = 0;
  gate.glow.visible = open;
  gate.lamp.material.color.setHex(open ? 0x34d399 : 0xb8473c);
  moveDoors();
}

function moveDoors() {
  gate.doors.forEach(d => { d.position.x = d.userData.side * (1.08 + gate.t * 1.9); });
}

// Aussehen je Arena: Hafenkulisse nur in Arena 1
export function setArenaLook(layout) {
  const theme = layout ? layout.theme : null;
  weather?.set(null);
  harborGroup.visible = !theme;
  dockGroup.visible = layout ? layout.docks : true;
  if (theme && !floorCache[theme.id]) floorCache[theme.id] = harborFloor(theme.floor, theme.line);
  floorMat.map = theme ? floorCache[theme.id] : harborMap;
  floorMat.needsUpdate = true;
  const sky = theme ? theme.sky : 0x0b1424;
  scene.background.setHex(sky); scene.fog.color.setHex(sky);
  rainMesh.visible = theme ? theme.rain : true;
  setGate(false);
}

// Wetter und Licht über dem Arena-Aussehen
export function setMood(kind) {
  if (!weather) return;
  weather.set(kind);
  if (kind) rainMesh.visible = kind === 'storm';
}

// Offene Welt: Kulisse ausblenden, die nur zu einer einzelnen Arena passt
export function setOpenWorld(on) {
  moonBall.visible = !on; gate.group.visible = !on;
  poles.forEach(o => { o.visible = !on; });
  baseParts.forEach(o => { o.visible = !on; });
  if (!on) followFocus(0, 0);
}

// Licht, Schatten und Regen wandern mit der Figur mit
export function followFocus(x, z) {
  moonLight.position.set(x - 14, 28, z - 10); moonLight.target.position.set(x, 0, z);
  warmAccent.position.set(x + 13, 6.5, z + 11); coolAccent.position.set(x - 13, 6.5, z - 11);
  rainMesh.position.set(x, 0, z);
  weather?.follow(x, z);
  updateOutskirts(x, z);
}

// Bodenfeld samt Sockel; die Textur läuft über das ganze Gebiet (ox/oz = Gebietsmitte) durch
export function addFloor(theme, x, z, w, d, parent = themeGroup, ox = x, oz = z) {
  if (!floorCache[theme.id]) floorCache[theme.id] = harborFloor(theme.floor, theme.line);
  const geo = new THREE.PlaneGeometry(w, d), uv = geo.attributes.uv, size = ARENA_HALF * 2;
  for (let i = 0; i < 4; i++) {
    uv.setXY(i, (x - ox - w / 2 + uv.getX(i) * w) / size + 0.5, (oz - z - d / 2 + uv.getY(i) * d) / size + 0.5);
  }
  floorCache[theme.id].wrapS = floorCache[theme.id].wrapT = THREE.RepeatWrapping;
  const mesh = new THREE.Mesh(geo, toon({ map: floorCache[theme.id] }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, 0.004, z); mesh.receiveShadow = true;
  parent.add(mesh);
  box(parent, w + 1.5, 5, d + 1.5, 0x2c3038, x, -2.56, z, 0);
}

// Nasser Beton mit Fahrbahnmarkierungen
function harborFloor(base = '#3a4352', line = 'rgba(170,160,130,0.28)') {
  return canvasTexture(1024, 1024, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      x.fillStyle = i % 2 ? 'rgba(165,150,130,0.09)' : 'rgba(14,11,9,0.2)';
      x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 10 + Math.random() * 40, Math.random() * 3, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(18,16,15,0.65)'; x.lineWidth = 5;
    for (let i = 0; i <= w; i += 171) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
    // Körnung, Brandflecken, Krater und Risse
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = i % 2 ? 'rgba(0,0,0,0.22)' : 'rgba(215,210,200,0.10)';
      x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 3);
    }
    for (let i = 0; i < 9; i++) {
      const cx = Math.random() * w, cy = Math.random() * h, r = 30 + Math.random() * 70;
      const g = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(8,6,5,0.75)'); g.addColorStop(1, 'rgba(8,6,5,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
    const crack = (px, py, dir, n, width) => {
      for (let i = 0; i < n; i++) {
        const nx = px + Math.cos(dir) * (14 + Math.random() * 26), ny = py + Math.sin(dir) * (14 + Math.random() * 26);
        x.lineWidth = Math.max(1, width * (1 - i / n));
        x.strokeStyle = 'rgba(12,10,10,0.85)'; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
        x.strokeStyle = 'rgba(230,225,215,0.12)'; x.beginPath(); x.moveTo(px + 3, py + 3); x.lineTo(nx + 3, ny + 3); x.stroke();
        if (width > 3 && Math.random() < 0.22) crack(nx, ny, dir + (Math.random() < 0.5 ? 1.1 : -1.1), 4, width * 0.5);
        px = nx; py = ny; dir += (Math.random() - 0.5) * 1.1;
      }
    };
    for (let i = 0; i < 20; i++) crack(Math.random() * w, Math.random() * h, Math.random() * 7, 8 + Math.floor(Math.random() * 8), 8);
    x.globalAlpha = 0.45; // abgeriebene Markierungen
    x.strokeStyle = line; x.lineWidth = 8; x.setLineDash([46, 30, 12, 90]);
    x.strokeRect(150, 150, w - 300, h - 300);
    x.setLineDash([]); x.strokeStyle = 'rgba(210,220,235,0.25)'; x.lineWidth = 6;
    x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, 150); x.moveTo(w / 2, h - 150); x.lineTo(w / 2, h); x.stroke();
    x.globalAlpha = 1;
  });
}

export function initArena3D() {
  const wrap = document.getElementById('gameCanvasWrap');
  renderer = new THREE.WebGLRenderer({ antialias: quality.level !== 'niedrig', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, state.deviceMode === 'mobile' ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; // klare, flächige Comicfarben
  wrap.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1424);
  scene.fog = new THREE.FogExp2(0x0b1424, 0.0095);

  initParticles(scene);

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0, 22, 20);

  // Lights
  hemiLight = new THREE.HemisphereLight(0x9fc0ee, 0x1a2236, 0.75);
  scene.add(hemiLight);

  moonLight = new THREE.DirectionalLight(0xcfe4ff, 0.75);
  moonLight.position.set(-14, 28, -10);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.setScalar(state.deviceMode === 'mobile' ? 1024 : 2048);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 70;
  const dShadow = 22;
  moonLight.shadow.camera.left = -dShadow;
  moonLight.shadow.camera.right = dShadow;
  moonLight.shadow.camera.top = dShadow;
  moonLight.shadow.camera.bottom = -dShadow;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);
  scene.add(moonLight.target);

  warmAccent = new THREE.PointLight(0xd9a577, 0.45, 34, 1.5);
  warmAccent.position.set(13, 6.5, 11);
  scene.add(warmAccent);

  coolAccent = new THREE.PointLight(0x7fa6c9, 0.45, 32, 1.5);
  coolAccent.position.set(-13, 6.5, -11);
  scene.add(coolAccent);

  // Floor
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2), toon({ map: harborFloor() }));
  floorMesh.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  baseParts.push(floorMesh);

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 4.45, 48),
    new THREE.MeshBasicMaterial({ color: 0x2b2529, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.02;
  scene.add(centerRing);
  baseParts.push(centerRing);

  // Wände, Rampen und Kulisse
  createOutskirts(scene);
  harborGroup = new THREE.Group(); dockGroup = new THREE.Group(); themeGroup = new THREE.Group();
  autoRelease(themeGroup);
  scene.add(harborGroup, dockGroup, themeGroup);
  floorMat = floorMesh.material; harborMap = floorMat.map;
  buildHarbor();
  bakeStatic(harborGroup); bakeStatic(dockGroup);
  buildGate();
  const wallMat = toon({ color: 0x3b414c });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 18), flat(0xeaf2ff));
  moon.position.set(-26, 14, -62); moon.material.fog = false; scene.add(moon);
  moonBall = moon; poles = [];

  [
    [-ARENA_HALF, -ARENA_HALF, 0x8fb0cc],
    [ARENA_HALF, -ARENA_HALF, 0xc7a27c],
    [-ARENA_HALF, ARENA_HALF, 0xc7a27c],
    [ARENA_HALF, ARENA_HALF, 0x8fb0cc]
  ].forEach(([lx, lz, col]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 3.8, 20), wallMat);
    pole.position.set(lx, 1.9, lz);
    scene.add(pole);
    poles.push(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), new THREE.MeshBasicMaterial({ color: col }));
    lamp.position.set(lx, 3.9, lz);
    scene.add(lamp);
    poles.push(lamp);
  });

  // Rain
  rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 40, y = Math.random() * 16, z = (Math.random() - 0.5) * 40;
    rainPos.set([x, y, z, x + 0.12, y + 0.75, z], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa9ccf0, transparent: true, opacity: 0.4, depthWrite: false }));
  rain.frustumCulled = false;
  scene.add(rain);
  rainMesh = rain;
  weather = createWeather(THREE, scene, { hemi: hemiLight, sun: moonLight, warm: warmAccent, cool: coolAccent });

  // Groups
  worldGroup = new THREE.Group();
  scene.add(worldGroup);

  dynamicGroup = new THREE.Group();
  autoRelease(worldGroup);
  autoRelease(dynamicGroup);
  scene.add(dynamicGroup);

  playerGroup = new THREE.Group();
  scene.add(playerGroup);

  // Ein einziger schmaler Ring zeigt, wo du stehst (HP und Partikel stehen in den Balken)
  footRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const footRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.8, 40), footRingMat);
  footRing.rotation.x = -Math.PI / 2; footRing.position.y = 0.05;
  playerGroup.add(footRing);

  aimGroup = new THREE.Group();
  scene.add(aimGroup);
  aimArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.72, 4),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
  );
  aimArrow.rotation.x = Math.PI / 2; aimArrow.position.y = 0.08;
  aimGroup.add(aimArrow);
  aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  aimLine.rotation.x = -Math.PI / 2; aimLine.position.set(0, 0.1, 0.9); aimLine.visible = false;
  aimGroup.add(aimLine);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// Grafikstufe auf Auflösung, Schatten und Lichter übertragen
export function applyQuality(q) {
  if (!renderer) return;
  const at = state.deviceMode === 'mobile' ? 0 : 1, size = q.shadow[at];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr[at]));
  moonLight.castShadow = size > 0;
  if (size && moonLight.shadow.mapSize.x !== size) {
    moonLight.shadow.mapSize.setScalar(size);
    if (moonLight.shadow.map) { moonLight.shadow.map.dispose(); moonLight.shadow.map = null; }
  }
  warmAccent.visible = coolAccent.visible = q.lights;
  dynamicGroup.children.forEach(g => {
    if (!g.userData.figure) return;
    g.traverse(o => {
      if (o.userData.blob) o.visible = !q.foes;
      if (o.castShadow || o.userData.casts) { o.userData.casts = true; o.castShadow = q.foes; }
    });
  });
  document.body?.classList?.toggle('lowfx', q.level === 'niedrig');
}

export function buildArenaProps(layout = null, ox = 0, oz = 0, append = false) {
  if (!append) {
    clearGroup(worldGroup);
    state.covers = [];
    state.puddles = [];
    state.transformers = [];
    state.hazards = [];
  }
  buildHazards(worldGroup, layout ? layout.hazards || [] : HARBOR_HAZARDS, ox, oz);
  const rubble = new THREE.Group(); worldGroup.add(rubble);
  litter(rubble, ox, oz, layout && layout.inside ? layout.inside : () => true);
  bakeStatic(rubble);

  (layout ? layout.covers : [
    { x: -7.5, z: -5.5, w: 3.4, d: 1.8, h: 2.2, hp: 160, color: 0x334155 },
    { x: 7.5, z: -5.5, w: 3.4, d: 1.8, h: 2.2, hp: 160, color: 0x3b4252 },
    { x: -7.5, z: 5.5, w: 3.4, d: 1.8, h: 2.2, hp: 160, color: 0x3b4252 },
    { x: 7.5, z: 5.5, w: 3.4, d: 1.8, h: 2.2, hp: 160, color: 0x334155 },
    { x: 0, z: -8.5, w: 2.4, d: 2.4, h: 2.6, hp: 200, color: 0x475569 },
    { x: 0, z: 8.5, w: 2.4, d: 2.4, h: 2.6, hp: 200, color: 0x475569 },
    { x: -11.5, z: 0, w: 1.6, d: 3.8, h: 1.9, hp: 150, color: 0x2e3b4e }
  ]).forEach(src => {
    const cd = { ...src, x: src.x + ox, z: src.z + oz };
    const tint = layout ? layout.theme.colors[state.covers.length % layout.theme.colors.length] : CONTAINER_COLORS[state.covers.length % 5];
    const mesh = container(worldGroup, cd.w, cd.h, cd.d, tint, cd.x, cd.h / 2, cd.z);
    const mat = mesh.material;
    const lid = new THREE.Mesh(roundBox(cd.w + 0.08, 0.14, cd.d + 0.08, 0.06), toon({ color: new THREE.Color(tint).multiplyScalar(1.1) }));
    lid.position.y = cd.h / 2; mesh.add(outline(lid, 0.04));
    bakeStatic(mesh);
    state.covers.push({ x: cd.x, z: cd.z, w: cd.w, d: cd.d, h: cd.h, hp: cd.hp, maxHp: cd.hp, alive: true, mesh, mat });
  });

  (layout ? layout.puddles : [{ x: 0, z: 0, r: 3.5 }, { x: -8.2, z: 0.5, r: 2.7 }, { x: 8.8, z: 0, r: 2.9 }]).forEach(src => {
    const pd = { x: src.x + ox, z: src.z + oz, r: src.r };
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e, emissive: 0x082f49, emissiveIntensity: 0.35,
      roughness: 0.12, metalness: 0.72, transparent: true, opacity: 0.76
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(pd.r, 72), mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pd.x, 0.03, pd.z); mesh.receiveShadow = true;
    worldGroup.add(mesh);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(pd.r - 0.12, pd.r + 0.04, 72),
      new THREE.MeshBasicMaterial({ color: 0x6f93ad, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2; rim.position.set(pd.x, 0.035, pd.z);
    worldGroup.add(rim);
    state.puddles.push({ x: pd.x, z: pd.z, r: pd.r, mesh, mat, frozenTimer: 0, electricTimer: 0, electricCd: 0 });
  });

  (layout ? layout.transformers : [{ x: -12.6, z: -8.2 }, { x: 12.6, z: 8.2 }]).forEach(src => {
    const td = { x: src.x + ox, z: src.z + oz };
    const group = new THREE.Group();
    group.position.set(td.x, 0, td.z);
    const body = new THREE.Mesh(
      roundBox(1.5, 2.0, 1.1, 0.28),
      toon({ color: 0x565a48 })
    );
    body.position.y = 1.0; body.castShadow = true;
    outline(body, 0.07);
    group.add(body);
    [-0.4, 0.4].forEach(ix => {
      const insulator = new THREE.Mesh(lathe([[0.14, 0], [0.07, 0.07], [0.13, 0.14], [0.07, 0.21], [0.11, 0.28], [0, 0.36]]), toon({ color: 0xd8cbb8 }));
      insulator.position.set(ix, 1.98, 0); group.add(outline(insulator, 0.03));
    });

    const coilMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const coil = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coilMat);
    coil.position.y = 2.35;
    group.add(coil);

    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 20),
      new THREE.MeshBasicMaterial({ color: 0xb89a52, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    warnRing.rotation.x = -Math.PI / 2; warnRing.position.y = 0.04;
    group.add(warnRing);

    worldGroup.add(group);
    state.transformers.push({ x: td.x, z: td.z, r: 1.05, alive: true, cooldown: 0, group, coil, coilMat });
  });
}

export function updateEnvironmentAmbient(rawDt) {
  weather?.update(rawDt);
  const rp = rainGeo.attributes.position.array;
  const drops = Math.round(rainCount * quality.rain);
  rainGeo.setDrawRange(0, drops * 2);
  for (let i = 0; i < drops; i++) {
    let y = rp[i * 6 + 1] - 20 * rawDt;
    if (y < 0) y += 16;
    rp[i * 6 + 1] = y; rp[i * 6 + 4] = y + 0.75;
  }
  rainGeo.attributes.position.needsUpdate = true;

  if (gate.open && gate.t < 1) { gate.t = Math.min(1, gate.t + rawDt * 1.6); moveDoors(); }

  state.transformers.forEach(tf => {
    tf.coil.rotation.y += rawDt * 2.4;
    tf.coil.rotation.x += rawDt * 1.2;
    if (tf.cooldown > 0) tf.cooldown -= rawDt;
    tf.coilMat.color.setHex(tf.cooldown > 0 ? 0x64748b : 0xfbbf24);
  });
}

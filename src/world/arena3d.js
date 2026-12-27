// =========================================================================
// 3D SZENE, DYNAMISCHE BELEUCHTUNG, REGEN & ARENA-PROPS FÜR DIE STADT-WELT
// =========================================================================
import { state } from '../state.js';
import { getCityGroundY, isPointInBuilding } from './cityRoute.js';

const THREE = window.THREE;

export let renderer, scene, camera;
export let worldGroup, dynamicGroup, playerGroup, aimGroup;
export let hpRing, hpRingMat, poolRing, poolRingMat, aimArrow;
let moonLight, warmAccent, coolAccent, rainPoints, rainGeo;
const rainCount = 420;

export function clearGroup(grp) {
  while (grp.children.length > 0) grp.remove(grp.children[0]);
}

export function initArena3D() {
  const wrap = document.getElementById('gameCanvasWrap');
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  wrap.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d18);
  scene.fog = new THREE.FogExp2(0x070d18, 0.0044);

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 460);
  camera.position.set(0, 22, 20);

  // Lights
  scene.add(new THREE.HemisphereLight(0x9ac5f4, 0x1a263d, 0.88));

  moonLight = new THREE.DirectionalLight(0xdbeafe, 1.4);
  moonLight.position.set(-22, 46, -18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 140;
  const dShadow = 36;
  moonLight.shadow.camera.left = -dShadow;
  moonLight.shadow.camera.right = dShadow;
  moonLight.shadow.camera.top = dShadow;
  moonLight.shadow.camera.bottom = -dShadow;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);
  scene.add(moonLight.target);

  warmAccent = new THREE.PointLight(0xff8c42, 1.5, 42, 1.4);
  warmAccent.position.set(13, 8, 11);
  scene.add(warmAccent);

  coolAccent = new THREE.PointLight(0x38bdf8, 1.4, 42, 1.4);
  coolAccent.position.set(-13, 8, -11);
  scene.add(coolAccent);

  // Rain (wandert immer mit dem Spieler durch die Stadt)
  rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 46;
    rainPos[i * 3 + 1] = Math.random() * 22;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.16, transparent: true, opacity: 0.34, depthWrite: false })
  );
  scene.add(rainPoints);

  // Groups
  worldGroup = new THREE.Group();
  scene.add(worldGroup);

  dynamicGroup = new THREE.Group();
  scene.add(dynamicGroup);

  playerGroup = new THREE.Group();
  scene.add(playerGroup);

  hpRingMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  hpRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 32), hpRingMat);
  hpRing.rotation.x = -Math.PI / 2; hpRing.position.y = 0.08;
  playerGroup.add(hpRing);

  poolRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  poolRing = new THREE.Mesh(new THREE.RingGeometry(1.10, 1.22, 32), poolRingMat);
  poolRing.rotation.x = -Math.PI / 2; poolRing.position.y = 0.075;
  playerGroup.add(poolRing);

  aimGroup = new THREE.Group();
  scene.add(aimGroup);
  aimArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.72, 4),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
  );
  aimArrow.rotation.x = Math.PI / 2; aimArrow.position.y = 0.14;
  aimGroup.add(aimArrow);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// Hält Schatten, Lichtakzente & Regen immer zentriert um den Spieler
export function updateLightAndRainAnchor(x, y, z) {
  moonLight.position.set(x - 22, y + 46, z - 18);
  moonLight.target.position.set(x, y, z);
  moonLight.target.updateMatrixWorld();

  warmAccent.position.set(x + 12, y + 7.5, z + 10);
  coolAccent.position.set(x - 12, y + 7.5, z - 10);

  if (rainPoints) {
    rainPoints.position.set(x, y, z);
  }
}

// Baut zerstörbare Deckungen, Pfützen & Trafos dynamisch in die aktive Stadt-Arena
export function buildArenaProps(arena = null) {
  clearGroup(worldGroup);
  state.covers = [];
  state.puddles = [];
  state.transformers = [];

  if (!arena) return;

  const ax = arena.x, az = arena.z;
  const coverDefs = [];
  const puddleDefs = [];
  const tfDefs = [];

  if (arena.isBridge) {
    // Endkampf auf der Hochbrücke: kompakte Barrikaden & Trafo entlang der Fahrbahn
    coverDefs.push(
      { x: ax - 9.5, z: az - 2.4, w: 2.2, d: 1.5, h: 1.8, hp: 160, color: 0x334155 },
      { x: ax - 9.5, z: az + 2.4, w: 2.2, d: 1.5, h: 1.8, hp: 160, color: 0x3b4252 },
      { x: ax + 6.5, z: az - 2.2, w: 2.0, d: 1.4, h: 1.8, hp: 150, color: 0x334155 },
      { x: ax + 6.5, z: az + 2.2, w: 2.0, d: 1.4, h: 1.8, hp: 150, color: 0x3b4252 }
    );
    puddleDefs.push(
      { x: ax - 2.0, z: az, r: 2.6 },
      { x: ax - 15.0, z: az, r: 2.4 }
    );
    tfDefs.push(
      { x: ax - 3.5, z: az - 3.4 },
      { x: ax - 13.5, z: az + 3.4 }
    );
  } else {
    const r = arena.r;
    const d1 = r * 0.48;
    const d2 = r * 0.56;
    [
      { x: ax - d1, z: az - d1 * 0.7, w: 2.8, d: 1.6, h: 2.1, hp: 160, color: 0x334155 },
      { x: ax + d1, z: az - d1 * 0.7, w: 2.8, d: 1.6, h: 2.1, hp: 160, color: 0x3b4252 },
      { x: ax - d1, z: az + d1 * 0.7, w: 2.8, d: 1.6, h: 2.1, hp: 160, color: 0x3b4252 },
      { x: ax + d1, z: az + d1 * 0.7, w: 2.8, d: 1.6, h: 2.1, hp: 160, color: 0x334155 }
    ].forEach(cd => {
      if (!isPointInBuilding(cd.x, cd.z, 1.5)) coverDefs.push(cd);
    });

    [
      { x: ax - d2 * 0.7, z: az + 0.5, r: 2.6 },
      { x: ax + d2 * 0.7, z: az - 0.5, r: 2.6 }
    ].forEach(pd => {
      if (!isPointInBuilding(pd.x, pd.z, 1.2)) puddleDefs.push(pd);
    });

    [
      { x: ax - d2 * 0.9, z: az - d2 * 0.45 },
      { x: ax + d2 * 0.9, z: az + d2 * 0.45 }
    ].forEach(td => {
      if (!isPointInBuilding(td.x, td.z, 1.2)) tfDefs.push(td);
    });
  }

  coverDefs.forEach(cd => {
    const gy = getCityGroundY(cd.x, cd.z);
    const mat = new THREE.MeshStandardMaterial({ color: cd.color, roughness: 0.65, metalness: 0.35 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(cd.w, cd.h, cd.d), mat);
    mesh.position.set(cd.x, gy + cd.h / 2, cd.z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    worldGroup.add(mesh);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(cd.w + 0.06, 0.14, cd.d + 0.06),
      new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 })
    );
    trim.position.y = cd.h / 2 - 0.1;
    mesh.add(trim);
    state.covers.push({ x: cd.x, z: cd.z, y: gy, w: cd.w, d: cd.d, h: cd.h, hp: cd.hp, maxHp: cd.hp, alive: true, mesh, mat });
  });

  puddleDefs.forEach(pd => {
    const gy = getCityGroundY(pd.x, pd.z);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e, emissive: 0x082f49, emissiveIntensity: 0.35,
      roughness: 0.12, metalness: 0.72, transparent: true, opacity: 0.76
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(pd.r, 28), mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pd.x, gy + 0.05, pd.z); mesh.receiveShadow = true;
    worldGroup.add(mesh);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(pd.r - 0.12, pd.r + 0.04, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2; rim.position.set(pd.x, gy + 0.06, pd.z);
    worldGroup.add(rim);
    state.puddles.push({ x: pd.x, z: pd.z, y: gy, r: pd.r, mesh, mat, frozenTimer: 0, electricTimer: 0, electricCd: 0 });
  });

  tfDefs.forEach(td => {
    const gy = getCityGroundY(td.x, td.z);
    const group = new THREE.Group();
    group.position.set(td.x, gy, td.z);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.0, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
    );
    body.position.y = 1.0; body.castShadow = true;
    group.add(body);

    const coilMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const coil = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coilMat);
    coil.position.y = 2.35;
    group.add(coil);

    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 20),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    warnRing.rotation.x = -Math.PI / 2; warnRing.position.y = 0.06;
    group.add(warnRing);

    worldGroup.add(group);
    state.transformers.push({ x: td.x, z: td.z, y: gy, r: 1.05, alive: true, cooldown: 0, group, coil, coilMat });
  });
}

export function updateEnvironmentAmbient(rawDt) {
  const rp = rainGeo.attributes.position.array;
  for (let i = 0; i < rainCount; i++) {
    rp[i * 3 + 1] -= 22 * rawDt;
    if (rp[i * 3 + 1] < -2) rp[i * 3 + 1] = 20;
  }
  rainGeo.attributes.position.needsUpdate = true;

  state.transformers.forEach(tf => {
    tf.coil.rotation.y += rawDt * 2.4;
    tf.coil.rotation.x += rawDt * 1.2;
    if (tf.cooldown > 0) tf.cooldown -= rawDt;
    tf.coilMat.color.setHex(tf.cooldown > 0 ? 0x64748b : 0xfbbf24);
  });
}

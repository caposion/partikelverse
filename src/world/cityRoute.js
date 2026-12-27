// =========================================================================
// STADT-WELT & PROZEDURALES ROUTEN-SYSTEM (Ost-Stadt -> Hochbrücke)
// =========================================================================
const THREE = window.THREE;

export const CITY_SCALE = 1.6;
export const MENU_SHOWCASE_POS = { x: -18.0 * CITY_SCALE, z: 0.0 * CITY_SCALE }; // Brückenkopf mit Blick auf Brücke & Skyline

// Exakte gedrehte Gebäude-Kollisionsboxen aus city_level.glb (Rohkoordinaten)
export const CITY_BUILDINGS = [
  {
    "name": "Box120",
    "cx": -4.28,
    "cz": 31.87,
    "hx": 10.12,
    "hz": 8.6,
    "h": 25.29,
    "yaw": 0.0
  },
  {
    "name": "Box121",
    "cx": -22.92,
    "cz": -32.16,
    "hx": 10.12,
    "hz": 11.38,
    "h": 30.35,
    "yaw": 0.0
  },
  {
    "name": "Box122",
    "cx": -5.91,
    "cz": 9.41,
    "hx": 7.08,
    "hz": 4.3,
    "h": 20.23,
    "yaw": 0.0
  },
  {
    "name": "Box127",
    "cx": 11.98,
    "cz": 9.69,
    "hx": 5.06,
    "hz": 5.37,
    "h": 10.12,
    "yaw": 0.0
  },
  {
    "name": "Box129",
    "cx": 25.66,
    "cz": 9.78,
    "hx": 7.08,
    "hz": 5.95,
    "h": 15.17,
    "yaw": 0.0
  },
  {
    "name": "Box138",
    "cx": -23.3,
    "cz": 18.23,
    "hx": 7.59,
    "hz": 12.64,
    "h": 35.4,
    "yaw": 0.0
  },
  {
    "name": "Box223",
    "cx": 12.46,
    "cz": -12.06,
    "hx": 4.63,
    "hz": 7.69,
    "h": 15.17,
    "yaw": 0.0
  },
  {
    "name": "Box286",
    "cx": -32.3,
    "cz": -12.04,
    "hx": 8.26,
    "hz": 7.55,
    "h": 17.7,
    "yaw": 0.0
  },
  {
    "name": "Box290",
    "cx": 24.21,
    "cz": -11.28,
    "hx": 5.56,
    "hz": 6.83,
    "h": 10.12,
    "yaw": 0.0
  },
  {
    "name": "Box291",
    "cx": 8.84,
    "cz": -32.25,
    "hx": 7.84,
    "hz": 8.09,
    "h": 22.76,
    "yaw": 0.79
  },
  {
    "name": "Box292",
    "cx": 35.19,
    "cz": -23.5,
    "hx": 6.32,
    "hz": 7.59,
    "h": 12.64,
    "yaw": -0.52
  },
  {
    "name": "Box299",
    "cx": 52.29,
    "cz": -5.72,
    "hx": 3.28,
    "hz": 6.11,
    "h": 12.64,
    "yaw": 0.44
  },
  {
    "name": "Box301",
    "cx": 43.43,
    "cz": 6.51,
    "hx": 6.58,
    "hz": 5.31,
    "h": 20.23,
    "yaw": 0.96
  },
  {
    "name": "Box351",
    "cx": -6.67,
    "cz": -11.94,
    "hx": 7.33,
    "hz": 7.08,
    "h": 25.29,
    "yaw": -1.57
  },
  {
    "name": "Box355",
    "cx": 13.69,
    "cz": 30.52,
    "hx": 6.87,
    "hz": 6.47,
    "h": 17.7,
    "yaw": 0.0
  }
];

// Zentrales Kreisel-Monument (Sphere01)
const ROUNDABOUT_MONUMENT = { x: 4.215 * CITY_SCALE, z: 0.374 * CITY_SCALE, r: 1.78 * CITY_SCALE };

// Exakte Straßenhöhe der Hochbrücke Box02 (X in Rohkoordinaten -> Y in Rohkoordinaten)
const BRIDGE_PROFILE = [
  [-82.0, 9.00], [-78.0, 8.77], [-74.0, 8.54], [-70.0, 8.22],
  [-66.0, 7.89], [-62.0, 7.52], [-58.0, 7.14], [-54.0, 6.72],
  [-50.0, 6.24], [-48.0, 5.97], [-46.0, 5.48], [-44.0, 4.73],
  [-42.0, 3.98], [-40.0, 3.12], [-38.0, 2.26], [-36.0, 1.53],
  [-34.0, 0.87], [-32.0, 0.31], [-30.0, 0.13], [-28.0, 0.03]
];

export const ARENA_NODES = {
  // Stufe 1: Ostseite (gegenüber der Brücke)
  s1_nordost:    { stage: 1, label: 'Nordost-Promenade',     x: 33.0,  z: 28.0,  r: 8.2, next: ['s2_nordallee', 's2_ostkreuz', 's2_zentrum'] },
  s1_strand:     { stage: 1, label: 'Ost-Strand',            x: 58.0,  z: 12.0,  r: 7.4, next: ['s2_nordallee', 's2_ostkreuz', 's2_suedplatz'] },
  s1_suedost:    { stage: 1, label: 'Südost-Bucht',          x: 47.0,  z: -33.0, r: 8.2, next: ['s2_ostkreuz', 's2_suedplatz', 's2_zentrum'] },

  // Stufe 2: Ost- & Mittelstadt
  s2_nordallee:  { stage: 2, label: 'Nord-Allee',            x: 25.0,  z: 21.0,  r: 6.4, next: ['s3_nordplatz', 's3_brueckkopf', 's3_nordkai'] },
  s2_ostkreuz:   { stage: 2, label: 'Ost-Kreuzung',          x: 34.0,  z: -3.0,  r: 5.8, next: ['s3_nordplatz', 's3_brueckkopf', 's3_suedgasse'] },
  s2_zentrum:    { stage: 2, label: 'Zentral-Kreisel',       x: 4.0,   z: 0.0,   r: 6.5, next: ['s3_brueckkopf', 's3_nordkai', 's3_suedkai'] },
  s2_suedplatz:  { stage: 2, label: 'Süd-Boulevard',         x: 24.0,  z: -39.0, r: 7.0, next: ['s3_suedgasse', 's3_suedkai', 's3_brueckkopf'] },

  // Stufe 3: Weststadt / Hafen / Vorfeld der Brücke
  s3_nordplatz:  { stage: 3, label: 'Nord-Kreuzung',         x: 4.0,   z: 19.0,  r: 5.8, next: ['s4_bruecke'] },
  s3_brueckkopf: { stage: 3, label: 'Brückenkopf',           x: -18.0, z: 0.0,   r: 6.5, next: ['s4_bruecke'] },
  s3_suedgasse:  { stage: 3, label: 'Süd-Platz',             x: -6.0,  z: -24.0, r: 5.8, next: ['s4_bruecke'] },
  s3_nordkai:    { stage: 3, label: 'Nord-Kai',              x: -40.0, z: 19.0,  r: 8.0, next: ['s4_bruecke'] },
  s3_suedkai:    { stage: 3, label: 'Süd-Kai',               x: -41.0, z: -28.0, r: 8.0, next: ['s4_bruecke'] },

  // Stufe 4: Endkampf auf der Hochbrücke!
  s4_bruecke:    { stage: 4, label: 'Hochbrücke (Endkampf)', x: -58.0, z: 0.35,  r: 12.0, isBridge: true, halfX: 16.0, halfZ: 3.1, next: [] }
};

// Kollisionsfrei berechnete Straßen-Wegpunkte (Rohkoordinaten)
const STREET_WAYPOINTS = {
  "s1_nordost__s2_nordallee": [],
  "s1_nordost__s2_ostkreuz": [
    [
      59.0,
      4.0
    ],
    [
      60.0,
      -11.0
    ],
    [
      48.0,
      -16.0
    ]
  ],
  "s1_nordost__s2_zentrum": [
    [
      16.0,
      20.0
    ],
    [
      5.0,
      16.0
    ]
  ],
  "s1_strand__s2_nordallee": [
    [
      26.0,
      22.0
    ]
  ],
  "s1_strand__s2_ostkreuz": [
    [
      60.0,
      -11.0
    ],
    [
      48.0,
      -16.0
    ]
  ],
  "s1_strand__s2_suedplatz": [
    [
      60.0,
      -15.0
    ],
    [
      33.0,
      -39.0
    ]
  ],
  "s1_suedost__s2_ostkreuz": [
    [
      46.0,
      -15.0
    ]
  ],
  "s1_suedost__s2_suedplatz": [],
  "s1_suedost__s2_zentrum": [
    [
      46.0,
      -15.0
    ],
    [
      27.0,
      0.0
    ]
  ],
  "s2_nordallee__s3_nordplatz": [],
  "s2_nordallee__s3_brueckkopf": [
    [
      6.0,
      17.0
    ],
    [
      4.0,
      10.0
    ],
    [
      3.0,
      4.0
    ]
  ],
  "s2_nordallee__s3_nordkai": [
    [
      22.0,
      39.0
    ],
    [
      5.0,
      42.0
    ],
    [
      -13.0,
      42.0
    ],
    [
      -15.0,
      42.0
    ],
    [
      -37.0,
      29.0
    ]
  ],
  "s2_ostkreuz__s3_nordplatz": [
    [
      5.0,
      3.0
    ]
  ],
  "s2_ostkreuz__s3_brueckkopf": [],
  "s2_ostkreuz__s3_suedgasse": [
    [
      6.0,
      -3.0
    ],
    [
      2.0,
      -20.0
    ],
    [
      -1.0,
      -23.0
    ]
  ],
  "s2_zentrum__s3_brueckkopf": [],
  "s2_zentrum__s3_nordkai": [
    [
      5.0,
      16.0
    ],
    [
      23.0,
      23.0
    ],
    [
      22.0,
      39.0
    ],
    [
      5.0,
      42.0
    ],
    [
      -13.0,
      42.0
    ],
    [
      -15.0,
      42.0
    ],
    [
      -37.0,
      29.0
    ]
  ],
  "s2_zentrum__s3_suedkai": [
    [
      2.0,
      -21.0
    ],
    [
      -13.0,
      -47.0
    ],
    [
      -35.0,
      -45.0
    ]
  ],
  "s2_suedplatz__s3_suedgasse": [
    [
      6.0,
      -47.0
    ],
    [
      -6.0,
      -30.0
    ]
  ],
  "s2_suedplatz__s3_suedkai": [
    [
      6.0,
      -47.0
    ],
    [
      -35.0,
      -45.0
    ]
  ],
  "s2_suedplatz__s3_brueckkopf": [
    [
      6.0,
      -47.0
    ],
    [
      -6.0,
      -30.0
    ],
    [
      4.0,
      -18.0
    ],
    [
      2.0,
      -4.0
    ],
    [
      -1.0,
      -1.0
    ]
  ],
  "s3_nordplatz__s4_bruecke": [
    [
      3.0,
      4.0
    ],
    [
      -45.0,
      0.0
    ]
  ],
  "s3_brueckkopf__s4_bruecke": [],
  "s3_suedgasse__s4_bruecke": [
    [
      1.0,
      -21.0
    ],
    [
      4.0,
      -17.0
    ],
    [
      2.0,
      -4.0
    ],
    [
      -1.0,
      -1.0
    ]
  ],
  "s3_nordkai__s4_bruecke": [
    [
      -29.0,
      37.0
    ],
    [
      -15.0,
      42.0
    ],
    [
      7.0,
      42.0
    ],
    [
      23.0,
      38.0
    ],
    [
      22.0,
      22.0
    ],
    [
      5.0,
      16.0
    ],
    [
      3.0,
      4.0
    ],
    [
      -45.0,
      0.0
    ]
  ],
  "s3_suedkai__s4_bruecke": [
    [
      -34.0,
      -46.0
    ],
    [
      -11.0,
      -45.0
    ],
    [
      4.0,
      -16.0
    ],
    [
      2.0,
      -4.0
    ],
    [
      -1.0,
      -1.0
    ]
  ]
};

// Erzeugt bei jedem Run einen neuen Weg (vermeidet Wiederholung des direkten Vorgängers)
export function generateCityRoute(prevSig = '') {
  const starts = ['s1_nordost', 's1_strand', 's1_suedost'];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  let ids = null;
  let sig = '';
  for (let attempt = 0; attempt < 12; attempt++) {
    const n1 = pick(starts);
    const n2 = pick(ARENA_NODES[n1].next);
    const n3 = pick(ARENA_NODES[n2].next);
    const cand = [n1, n2, n3, 's4_bruecke'];
    const s = cand.join('>');
    ids = cand;
    sig = s;
    if (s !== prevSig) break;
  }

  const route = ids.map((id, i) => {
    const raw = ARENA_NODES[id];
    const nextId = ids[i + 1];
    const rawWps = nextId ? (STREET_WAYPOINTS[`${id}__${nextId}`] || []) : [];
    return {
      id,
      stage: raw.stage,
      label: raw.label,
      x: raw.x * CITY_SCALE,
      z: raw.z * CITY_SCALE,
      r: raw.r * CITY_SCALE,
      isBridge: !!raw.isBridge,
      halfX: (raw.halfX || raw.r) * CITY_SCALE,
      halfZ: (raw.halfZ || raw.r) * CITY_SCALE,
      pathToNext: rawWps.map(([wx, wz]) => ({ x: wx * CITY_SCALE, z: wz * CITY_SCALE }))
    };
  });

  return { route, sig };
}

// Exakte Bodenhöhe (Straße = 0.04, Hochbrücke Box02 = interpoliertes Höhenprofil)
export function getCityGroundY(x, z) {
  const rx = x / CITY_SCALE;
  const rz = z / CITY_SCALE;
  if (rx <= -28.0 && rx >= -82.5 && rz >= -4.2 && rz <= 4.7) {
    if (rx <= BRIDGE_PROFILE[0][0]) return (BRIDGE_PROFILE[0][1] + 0.05) * CITY_SCALE;
    for (let i = 0; i < BRIDGE_PROFILE.length - 1; i++) {
      const [x0, y0] = BRIDGE_PROFILE[i];
      const [x1, y1] = BRIDGE_PROFILE[i + 1];
      if (rx >= x0 && rx <= x1) {
        const t = (rx - x0) / (x1 - x0);
        return (y0 + (y1 - y0) * t + 0.05) * CITY_SCALE;
      }
    }
  }
  return 0.04;
}

// Prüft, ob ein Punkt (z. B. Projektil oder Konstrukt) in einem Gebäude steckt
export function isPointInBuilding(x, z, pad = 0.25) {
  for (const b of CITY_BUILDINGS) {
    const cx = b.cx * CITY_SCALE, cz = b.cz * CITY_SCALE;
    const hx = b.hx * CITY_SCALE + pad, hz = b.hz * CITY_SCALE + pad;
    const dx = x - cx, dz = z - cz;
    const c = Math.cos(-b.yaw), s = Math.sin(-b.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < hx && Math.abs(lz) < hz) return true;
  }
  if (Math.hypot(x - ROUNDABOUT_MONUMENT.x, z - ROUNDABOUT_MONUMENT.z) < ROUNDABOUT_MONUMENT.r + pad) {
    return true;
  }
  return false;
}

// Prüft, ob Spieler die nächste Arena betreten hat
export function hasEnteredArena(x, z, arena) {
  if (!arena) return false;
  if (arena.isBridge) {
    // Betritt man die Brücke ab X <= -42 (Roh) auf der Fahrbahn, startet der Endkampf!
    const rx = x / CITY_SCALE;
    const rz = z / CITY_SCALE;
    return rx <= -43.0 && rz >= -3.6 && rz <= 4.2;
  }
  return Math.hypot(x - arena.x, z - arena.z) <= arena.r * 0.88;
}

// Hält Spieler & Gegner innerhalb geschlossener Arena ODER kollisionsfrei auf Straßen/Brücke
export function resolveCityMovement(ent, activeArena, isLocked) {
  // 1. Aktive Arena-Barriere (wenn Kampf aktiv)
  if (isLocked && activeArena) {
    if (activeArena.isBridge) {
      const minX = activeArena.x - activeArena.halfX + ent.r;
      const maxX = activeArena.x + activeArena.halfX - ent.r;
      const minZ = activeArena.z - activeArena.halfZ + ent.r;
      const maxZ = activeArena.z + activeArena.halfZ - ent.r;
      ent.x = Math.max(minX, Math.min(maxX, ent.x));
      ent.z = Math.max(minZ, Math.min(maxZ, ent.z));
    } else {
      const dx = ent.x - activeArena.x;
      const dz = ent.z - activeArena.z;
      const maxR = activeArena.r - ent.r;
      const d = Math.hypot(dx, dz);
      if (d > maxR && d > 0.001) {
        ent.x = activeArena.x + (dx / d) * maxR;
        ent.z = activeArena.z + (dz / d) * maxR;
      }
    }
  }

  // 2. OBB-Kollision gegen alle 15 Stadt-Gebäude
  for (const b of CITY_BUILDINGS) {
    const cx = b.cx * CITY_SCALE, cz = b.cz * CITY_SCALE;
    const hx = b.hx * CITY_SCALE + ent.r, hz = b.hz * CITY_SCALE + ent.r;
    const dx = ent.x - cx, dz = ent.z - cz;
    const c = Math.cos(-b.yaw), s = Math.sin(-b.yaw);
    let lx = dx * c - dz * s;
    let lz = dx * s + dz * c;
    if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
      const ox = hx - Math.abs(lx);
      const oz = hz - Math.abs(lz);
      if (ox < oz) lx = Math.sign(lx || 1) * hx;
      else lz = Math.sign(lz || 1) * hz;
      const rc = Math.cos(b.yaw), rs = Math.sin(b.yaw);
      ent.x = cx + lx * rc - lz * rs;
      ent.z = cz + lx * rs + lz * rc;
    }
  }

  // 3. Zentral-Kreisel-Monument (Sphere01)
  const mdx = ent.x - ROUNDABOUT_MONUMENT.x;
  const mdz = ent.z - ROUNDABOUT_MONUMENT.z;
  const md = Math.hypot(mdx, mdz);
  const mMin = ROUNDABOUT_MONUMENT.r + ent.r;
  if (md < mMin) {
    const k = mMin / (md || 0.001);
    ent.x = ROUNDABOUT_MONUMENT.x + mdx * k;
    ent.z = ROUNDABOUT_MONUMENT.z + mdz * k;
  }

  // 4. Brücken-Leitplanken & Insel-Küstenbegrenzung (verhindert Hinauslaufen ins Meer)
  let rx = ent.x / CITY_SCALE;
  let rz = ent.z / CITY_SCALE;
  const onBridgeDeck = rx < -28.0 && rz > -3.8 && rz < 4.4;

  if (onBridgeDeck) {
    // Auf der Brücke bleiben (zwischen den Bordsteinen Z: -3.05 .. +3.65, X: -79 .. -28)
    rx = Math.max(-79.0, rx);
    rz = Math.max(-3.0, Math.min(3.65, rz));
  } else {
    // Verhindert seitliches Durchlaufen unter/in die hohe Brückenrampe
    if (rx < -30.5 && rx > -52.5 && rz >= -4.7 && rz <= 5.2) {
      if (rz < 0.35) rz = -4.75;
      else rz = 5.25;
    }
    // Insel-Grenzen (Kaimauern & Ost-Strand)
    rx = Math.max(-49.0, Math.min(64.0, rx));
    rz = Math.max(-48.5, Math.min(43.0, rz));
  }
  ent.x = rx * CITY_SCALE;
  ent.z = rz * CITY_SCALE;
}

// =========================================================================
// 3D CITY LOADER, ARENA-BARRIEREN, LEUCHT-WEGFÜHRUNG & SICHT-FADING
// =========================================================================
export function createCityController(scene, onReady) {
  const cityGroup = new THREE.Group();
  const overlayGroup = new THREE.Group();
  const pathGroup = new THREE.Group();
  scene.add(cityGroup);
  scene.add(overlayGroup);
  overlayGroup.add(pathGroup);

  const buildingMeshes = [];
  let barrierObj = null;
  let barrierMat = null;
  let beaconObj = null;
  let pathOrbs = [];
  let activeWaypoints = [];
  let animClock = 0;

  const matWater = new THREE.MeshStandardMaterial({
    color: 0x0a223d, emissive: 0x041326, emissiveIntensity: 0.45,
    roughness: 0.22, metalness: 0.55
  });
  const matIsland = new THREE.MeshStandardMaterial({
    color: 0x1b2434, roughness: 0.82, metalness: 0.14
  });
  const matBridge = new THREE.MeshStandardMaterial({
    color: 0x334155, roughness: 0.48, metalness: 0.52
  });
  const matRoad = new THREE.MeshStandardMaterial({
    color: 0x263448, roughness: 0.62, metalness: 0.22
  });
  const matCar = new THREE.MeshStandardMaterial({
    color: 0x1e293b, emissive: 0x0c4a6e, emissiveIntensity: 0.25,
    roughness: 0.35, metalness: 0.72
  });
  const matRock = new THREE.MeshStandardMaterial({
    color: 0x2b3646, roughness: 0.9, metalness: 0.08
  });
  const matMonument = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55,
    roughness: 0.2, metalness: 0.7
  });

  const buildingNames = new Set(CITY_BUILDINGS.map(b => b.name));

  // Fallback-Boden solange GLB lädt
  const fallbackGround = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 260),
    new THREE.MeshStandardMaterial({ color: 0x111927, roughness: 0.85, metalness: 0.1 })
  );
  fallbackGround.rotation.x = -Math.PI / 2;
  fallbackGround.position.set(-10, -0.15, 0);
  fallbackGround.receiveShadow = true;
  cityGroup.add(fallbackGround);

  if (typeof THREE.GLTFLoader === 'function') {
    const loader = new THREE.GLTFLoader();
    loader.load(
      './assets/city_level.glb',
      gltf => {
        const root = gltf.scene;
        root.scale.setScalar(CITY_SCALE);

        root.traverse(obj => {
          if (!obj.isMesh) return;
          const n = obj.name || '';

          // Vertikale Hintergrund-Wand (Plane11) ausblenden
          if (n === 'Plane11') {
            obj.visible = false;
            return;
          }

          // Autos hinter dem West-Ende der Brücke (X < -80) ausblenden
          if (obj.position && obj.position.x < -80 && n !== 'Box02' && n !== 'Box03' && n !== 'Plane12') {
            obj.visible = false;
            return;
          }

          obj.receiveShadow = true;
          obj.castShadow = true;

          if (n === 'Plane12') {
            obj.material = matWater;
            obj.castShadow = false;
          } else if (n === 'Plane01') {
            obj.material = matIsland;
            obj.castShadow = false;
          } else if (n === 'Box02' || n === 'Box03') {
            obj.material = matBridge;
          } else if (n === 'Sphere01') {
            obj.material = matMonument;
          } else if (buildingNames.has(n)) {
            // Jedes Gebäude erhält eigenes transparent-fähiges Material für Kamera-Sichtschutz
            const shade = 0x192334 + ((n.charCodeAt(n.length - 1) % 3) * 0x050709);
            const bMat = new THREE.MeshStandardMaterial({
              color: shade, roughness: 0.56, metalness: 0.34,
              transparent: true, opacity: 1.0
            });
            obj.material = bMat;

            // Dezente leuchtende Dach-/Kanten-Kontur für stylischen Sci-Fi-Stadt-Look
            const edges = new THREE.EdgesGeometry(obj.geometry, 28);
            const eMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 });
            const edgeLines = new THREE.LineSegments(edges, eMat);
            obj.add(edgeLines);

            const bInfo = CITY_BUILDINGS.find(b => b.name === n);
            buildingMeshes.push({ mesh: obj, mat: bMat, edgeMat: eMat, info: bInfo });
          } else if (n.startsWith('Sphere')) {
            obj.material = matRock;
          } else if (n.startsWith('Box35') || n.startsWith('Box36') || n.startsWith('Box37') || n.startsWith('Box38') || n.startsWith('Box01.')) {
            obj.material = matCar;
          } else {
            obj.material = matRoad;
          }
        });

        cityGroup.add(root);
        fallbackGround.visible = false;

        // Leuchtende Brücken-Leitlinien (zeigen den Endkampf-Ort schon von weitem!)
        const railL = [], railR = [];
        for (const [bx, by] of BRIDGE_PROFILE) {
          railL.push(new THREE.Vector3(bx * CITY_SCALE, (by + 0.16) * CITY_SCALE, -3.15 * CITY_SCALE));
          railR.push(new THREE.Vector3(bx * CITY_SCALE, (by + 0.16) * CITY_SCALE, 3.85 * CITY_SCALE));
        }
        const railMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 });
        cityGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(railL), railMat));
        cityGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(railR), railMat));

        if (onReady) onReady(true);
      },
      undefined,
      err => {
        console.warn('city_level.glb konnte nicht geladen werden:', err);
        if (onReady) onReady(false);
      }
    );
  } else if (onReady) {
    onReady(false);
  }

  function clearGrp(g) {
    while (g.children.length > 0) g.remove(g.children[0]);
  }

  function renderArenaState(arena, nextArena, isLocked) {
    if (barrierObj) { overlayGroup.remove(barrierObj); barrierObj = null; barrierMat = null; }
    clearGrp(pathGroup);
    beaconObj = null;
    pathOrbs = [];
    activeWaypoints = [];
    if (!arena) return;

    const y = getCityGroundY(arena.x, arena.z);
    const isBoss = !!arena.isBridge;
    const colHex = isLocked ? (isBoss ? 0xf59e0b : 0x38bdf8) : 0x22c55e;

    // 1. Aktive Arena-Barriere (geschlossen = leuchtende Energiewand, offen = flacher grüner Ring)
    barrierObj = new THREE.Group();
    if (isBoss) {
      // Rechteckige Barriere auf der Hochbrücke, dem Höhenprofil angepasst!
      const h = isLocked ? 3.2 : 0.25;
      barrierMat = new THREE.MeshBasicMaterial({
        color: colHex, transparent: true, opacity: isLocked ? 0.24 : 0.45, side: THREE.DoubleSide, depthWrite: false
      });
      const x1 = arena.x - arena.halfX, x2 = arena.x + arena.halfX;
      const z1 = arena.z - arena.halfZ, z2 = arena.z + arena.halfZ;
      const y1 = getCityGroundY(x1, arena.z), y2 = getCityGroundY(x2, arena.z);
      // Ost- & West-Tore auf der Brücke
      [ [x1, y1], [x2, y2] ].forEach(([gx, gy]) => {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(arena.halfZ * 2, h), barrierMat);
        wall.rotation.y = Math.PI / 2;
        wall.position.set(gx, gy + h / 2, arena.z);
        barrierObj.add(wall);
      });
      // Boden-Rahmen entlang der Brückenrampe
      const pts = [
        new THREE.Vector3(x1, y1 + 0.18, z1),
        new THREE.Vector3(x2, y2 + 0.18, z1),
        new THREE.Vector3(x2, y2 + 0.18, z2),
        new THREE.Vector3(x1, y1 + 0.18, z2),
        new THREE.Vector3(x1, y1 + 0.18, z1)
      ];
      barrierObj.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: colHex })
      ));
    } else {
      const h = isLocked ? 2.9 : 0.16;
      barrierMat = new THREE.MeshBasicMaterial({
        color: colHex, transparent: true, opacity: isLocked ? 0.22 : 0.48, side: THREE.DoubleSide, depthWrite: false
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(arena.r, arena.r, h, 52, 1, true), barrierMat);
      cyl.position.set(arena.x, y + h / 2, arena.z);
      barrierObj.add(cyl);

      const rim = new THREE.Mesh(
        new THREE.RingGeometry(arena.r - 0.35, arena.r + 0.12, 52),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(arena.x, y + 0.08, arena.z);
      barrierObj.add(rim);
    }
    overlayGroup.add(barrierObj);

    // 2. Wenn offen -> Leuchtpfad + pulsierendes Ziel-Portal der nächsten Arena!
    if (!isLocked && nextArena) {
      const pts = [{ x: arena.x, z: arena.z }, ...(arena.pathToNext || []), { x: nextArena.x, z: nextArena.z }];
      // Dichte Zwischenpunkte entlang des Pfads für saubere Brückenrampe & laufende Orbs
      const dense = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.max(2, Math.ceil(segLen / 4.0));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const px = a.x + (b.x - a.x) * t;
          const pz = a.z + (b.z - a.z) * t;
          dense.push(new THREE.Vector3(px, getCityGroundY(px, pz) + 0.38, pz));
        }
      }
      const last = pts[pts.length - 1];
      dense.push(new THREE.Vector3(last.x, getCityGroundY(last.x, last.z) + 0.38, last.z));
      activeWaypoints = dense;

      const trailCol = nextArena.isBridge ? 0xfacc15 : 0x38bdf8;
      pathGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(dense),
        new THREE.LineBasicMaterial({ color: trailCol, transparent: true, opacity: 0.9 })
      ));

      // Laufende Leucht-Orbs entlang der Straße
      const orbGeo = new THREE.OctahedronGeometry(0.42, 0);
      const orbMat = new THREE.MeshBasicMaterial({ color: trailCol });
      const orbCount = 10;
      for (let k = 0; k < orbCount; k++) {
        const m = new THREE.Mesh(orbGeo, orbMat);
        pathGroup.add(m);
        pathOrbs.push({ mesh: m, phase: k / orbCount });
      }

      // Pulsierendes Ziel-Portal an der nächsten Arena (auf der Brücke am Brückeneingang!)
      const targetX = nextArena.isBridge ? -48.0 * CITY_SCALE : nextArena.x;
      const targetZ = nextArena.z;
      const targetY = getCityGroundY(targetX, targetZ);
      const targetR = nextArena.isBridge ? 4.6 : nextArena.r;
      const bCol = nextArena.isBridge ? 0xfacc15 : 0x22c55e;

      beaconObj = new THREE.Group();
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(targetR * 0.92, targetR, 7.5, 36, 1, true),
        new THREE.MeshBasicMaterial({ color: bCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.set(targetX, targetY + 3.75, targetZ);
      beaconObj.add(pillar);

      const groundRing = new THREE.Mesh(
        new THREE.RingGeometry(targetR - 0.55, targetR + 0.25, 42),
        new THREE.MeshBasicMaterial({ color: bCol, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.set(targetX, targetY + 0.14, targetZ);
      beaconObj.add(groundRing);

      pathGroup.add(beaconObj);
    }
  }

  function updateCityEffects(dt, playerX, playerZ, isLocked) {
    animClock += dt;

    // 1. Gebäude südlich des Spielers (+Z, zwischen Kamera und Spielfigur) sanft ausblenden
    for (const bm of buildingMeshes) {
      if (!bm.info) continue;
      const bx = bm.info.cx * CITY_SCALE;
      const bz = bm.info.cz * CITY_SCALE;
      const bh = bm.info.h * CITY_SCALE;
      const inFrontOfCam = (bz > playerZ + 2.0) && (bz < playerZ + 38.0) && (Math.abs(bx - playerX) < (bm.info.hx * CITY_SCALE + 11.0)) && bh > 12;
      const targetOp = inFrontOfCam ? 0.22 : 1.0;
      bm.mat.opacity += (targetOp - bm.mat.opacity) * Math.min(1, dt * 8);
      bm.mat.depthWrite = bm.mat.opacity > 0.85;
      bm.edgeMat.opacity = inFrontOfCam ? 0.08 : 0.22;
    }

    // 2. Barriere sanft pulsieren lassen
    if (barrierMat) {
      const base = isLocked ? 0.20 : 0.42;
      barrierMat.opacity = base + Math.sin(animClock * 3.5) * 0.06;
    }

    // 3. Laufende Leucht-Orbs entlang des Straßenpfads
    if (pathOrbs.length > 0 && activeWaypoints.length >= 2) {
      const n = activeWaypoints.length - 1;
      for (const o of pathOrbs) {
        o.phase = (o.phase + dt * 0.24) % 1.0;
        const f = o.phase * n;
        const idx = Math.min(n - 1, Math.floor(f));
        const frac = f - idx;
        const p0 = activeWaypoints[idx], p1 = activeWaypoints[idx + 1];
        o.mesh.position.set(
          p0.x + (p1.x - p0.x) * frac,
          p0.y + (p1.y - p0.y) * frac + 0.55 + Math.sin(animClock * 5 + o.phase * 12) * 0.22,
          p0.z + (p1.z - p0.z) * frac
        );
        o.mesh.rotation.y += dt * 3.0;
      }
    }

    if (beaconObj) {
      const s = 1.0 + Math.sin(animClock * 4.2) * 0.05;
      beaconObj.children[0].material.opacity = 0.16 + Math.sin(animClock * 4.2) * 0.08;
      beaconObj.children[1].scale.setScalar(s);
    }
  }

  return { renderArenaState, updateCityEffects };
}

// =========================================================================
// LIVE IN-GAME STADT-MINIMAP (zeigt Gebäude, Brücke, aktuelle Route & Spieler)
// =========================================================================
export function renderCityMinimap(canvas, state) {
  if (!canvas || !state.minimapVisible) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Welt-Mapping (Rohkoordinaten X: -86..68, Z: -54..46)
  const minX = -86, maxX = 68, minZ = -54, maxZ = 46;
  const toX = rx => ((rx - minX) / (maxX - minX)) * (w - 12) + 6;
  const toY = rz => ((rz - minZ) / (maxZ - minZ)) * (h - 12) + 6;
  const scX = (w - 12) / (maxX - minX);
  const scY = (h - 12) / (maxZ - minZ);

  // Wasser-Hintergrund
  ctx.fillStyle = '#071526';
  ctx.fillRect(0, 0, w, h);

  // Insel-Umriss
  ctx.fillStyle = '#142033';
  ctx.strokeStyle = 'rgba(56,189,248,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(toX(-51), toY(-49));
  ctx.lineTo(toX(22), toY(-50));
  ctx.lineTo(toX(52), toY(-38));
  ctx.lineTo(toX(66), toY(-10));
  ctx.lineTo(toX(64), toY(18));
  ctx.lineTo(toX(42), toY(42));
  ctx.lineTo(toX(-51), toY(42));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hochbrücke (links)
  ctx.fillStyle = 'rgba(245,158,11,0.28)';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.2;
  ctx.fillRect(toX(-82), toY(-3.9), (-27.5 - (-82)) * scX, (4.6 - (-3.9)) * scY);
  ctx.strokeRect(toX(-82), toY(-3.9), (-27.5 - (-82)) * scX, (4.6 - (-3.9)) * scY);

  // Alle 15 Gebäude (exakt gedreht)
  ctx.fillStyle = '#2b3a52';
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 0.7;
  for (const b of CITY_BUILDINGS) {
    ctx.save();
    ctx.translate(toX(b.cx), toY(b.cz));
    ctx.rotate(b.yaw);
    ctx.fillRect(-b.hx * scX, -b.hz * scY, b.hx * 2 * scX, b.hz * 2 * scY);
    ctx.strokeRect(-b.hx * scX, -b.hz * scY, b.hx * 2 * scX, b.hz * 2 * scY);
    ctx.restore();
  }

  const route = state.cityRoute || [];
  if (route.length > 0) {
    // Routen-Linien
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1];
      const pts = [{ x: a.x, z: a.z }, ...(a.pathToNext || []), { x: b.x, z: b.z }];
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const mx = toX(p.x / CITY_SCALE), my = toY(p.z / CITY_SCALE);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      const isActiveLeg = (i === state.cityIndex && state.arenaPhase === 'travel');
      const isDone = i < state.cityIndex;
      ctx.strokeStyle = isDone ? 'rgba(52,211,153,0.7)' : isActiveLeg ? (b.isBridge ? '#facc15' : '#38bdf8') : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = isActiveLeg ? 2.4 : 1.3;
      ctx.setLineDash(isActiveLeg || isDone ? [] : [3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Arena-Kreise
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() * 0.007);
    route.forEach((a, idx) => {
      const ax = toX(a.x / CITY_SCALE), ay = toY(a.z / CITY_SCALE);
      const isCur = idx === state.cityIndex;
      const isNext = idx === state.cityIndex + 1 && state.arenaPhase === 'travel';
      const isDone = idx < state.cityIndex;
      const rad = a.isBridge ? 6.5 : Math.max(4.5, (a.r / CITY_SCALE) * scX);

      ctx.beginPath();
      ctx.arc(ax, ay, rad, 0, Math.PI * 2);
      if (isDone) {
        ctx.fillStyle = 'rgba(34,197,94,0.22)';
        ctx.strokeStyle = '#22c55e';
      } else if (isCur) {
        ctx.fillStyle = a.isBridge ? 'rgba(245,158,11,0.35)' : 'rgba(56,189,248,0.32)';
        ctx.strokeStyle = a.isBridge ? '#facc15' : '#38bdf8';
      } else if (isNext) {
        ctx.fillStyle = `rgba(34,197,94,${0.25 * pulse})`;
        ctx.strokeStyle = a.isBridge ? '#facc15' : '#4ade80';
      } else {
        ctx.fillStyle = 'rgba(148,163,184,0.12)';
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      }
      ctx.lineWidth = (isCur || isNext) ? 1.8 : 1.0;
      ctx.fill();
      ctx.stroke();

      // Nummer 1..4 oder Krone auf der Brücke
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.isBridge ? '★' : String(idx + 1), ax, ay + 0.5);
    });
  }

  // Gegner-Punkte (rot)
  ctx.fillStyle = '#f43f5e';
  for (const en of state.enemies) {
    ctx.beginPath();
    ctx.arc(toX(en.x / CITY_SCALE), toY(en.z / CITY_SCALE), en.type === 'boss' ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spieler-Position + Blickrichtung
  const px = toX(state.player.x / CITY_SCALE);
  const py = toY(state.player.z / CITY_SCALE);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.cos(state.player.angle), Math.sin(state.player.angle)));
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(4.8, 0);
  ctx.lineTo(-3.2, -3.0);
  ctx.lineTo(-1.8, 0);
  ctx.lineTo(-3.2, 3.0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

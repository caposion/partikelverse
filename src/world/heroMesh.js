// Spielfigur: Grundkörper mit Skelett, erzeugte Haare, Farbzonen, Ausrüstung und Waffe
import { clearGroup } from './arena3d.js';
import { toon, flat, ball, lathe, roundBox, outline, fx } from './comicStyle.js';
import { decodeBody, zones, shapeBody } from './humanModel.js';
import { measureHead, buildHair, buildBrows, buildBeard, buildEyes, buildStripes } from './hair.js';
import { comic, hatchShader, PATTERN_GLSL, PATTERN_IDS } from './heroStyle.js';
import { restPose, targetPose, stepPose } from './animator.js';
import { state } from '../state.js';
import { generateSkin } from '../data/skinGenerator.js';
import { appearanceOf, OUTFITS } from '../data/appearance.js';
import { buildWeapon } from './weapons.js';
import { weaponMaterial } from './weaponMaterial.js';
import { forgeArm } from './armForge.js';
import { BUILDS, detailOf } from '../data/armForms.js';

const THREE = window.THREE;
const SCALE = 1.4;                       // Modell ist 1,75 m, das Spiel rechnet mit ca. 2,45
const HEAD = [0, 1.635, -0.012];

let base = null;
function baseData() {
  if (!base) {
    const body = decodeBody();
    base = { body, z: zones(body), head: measureHead(body.pos, body.idx) };
  }
  return base;
}

// Kleidungsgrenzen pro Pixel, dadurch saubere Kanten auf dem groben Netz
function bodyMaterial(a) {
  const m = toon({ color: 0xffffff, skinning: true });
  const u = {
    uSkin: { value: new THREE.Color(a.skin) }, uTop: { value: new THREE.Color(a.topColor) }, uPants: { value: new THREE.Color(a.pantsColor) },
    uBoot: { value: new THREE.Color(0x241e1e) }, uBelt: { value: new THREE.Color(0x6a4a2a) }, uGlove: { value: new THREE.Color(0x26222a) },
    uSleeve: { value: a.top === 'langarm' ? 0.93 : a.top === 'shirt' ? 0.34 : -1 }, uHasTop: { value: a.top === 'haut' ? 0 : 1 },
    uShort: { value: a.pants === 'kurz' ? 1 : 0 }, uBootH: { value: +a.boots }, uGloves: { value: a.gloves === 'ja' ? 1 : 0 },
    uSecond: { value: new THREE.Color(a.color2) }, uPattern: { value: PATTERN_IDS[a.pattern] || 0 }
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 bindPos; attribute vec3 limb; varying vec3 vBind; varying vec3 vLimb;\n'
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = bindPos; vLimb = limb;');
    s.fragmentShader = 'varying vec3 vBind; varying vec3 vLimb; uniform vec3 uSkin,uTop,uPants,uBoot,uBelt,uGlove; uniform float uSleeve,uHasTop,uShort,uBootH,uGloves,uPattern; uniform vec3 uSecond;\n' + PATTERN_GLSL + '\n'
      + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 c; float y = vBind.y;
      if (vLimb.x > 0.5 && vLimb.z > 0.93) c = uGloves > 0.5 ? uGlove : uSkin;
      else if (y < uBootH && vLimb.y > 0.3) c = uBoot;
      else if (vLimb.x > 0.5) c = vLimb.z < uSleeve ? uTop : uSkin;
      else if (y > 1.505 - 0.02 * (1.0 - smoothstep(0.0, 0.07, abs(vBind.x)))) c = uSkin;
      else if (y > 1.02) c = uHasTop > 0.5 ? uTop : uSkin;
      else if (y > 0.975) c = uBelt;
      else c = (uShort > 0.5 && y < 0.6) ? uSkin : uPants;
      if (c == uTop || c == uPants) c = cloth(c, vBind, uSecond, uPattern);
      // Tuschenähte an den Kleidungsgrenzen
      float seam = min(abs(y - 1.02), abs(y - 0.975));
      if (vLimb.x > 0.5) seam = uSleeve > 0.0 ? abs(vLimb.z - uSleeve) * 0.5 : 1.0;
      if (vLimb.y > 0.3) seam = min(seam, abs(y - uBootH));
      if (seam < 0.007) c = vec3(0.05, 0.035, 0.045);
      diffuseColor.rgb = c;`);
    // Leuchtende Muster strahlen in der zweiten Farbe
    if (u.uPattern.value > 99) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n if (distance(diffuseColor.rgb, uSecond) < 0.02) totalEmissiveRadiance += uSecond * 0.85;');
    hatchShader(s);
  };
  if (u.uPattern.value > 99) m.customProgramCacheKey = () => 'glow';
  return m;
}

function outlineMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: 0x0d0a0c, side: THREE.BackSide, skinning: true });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * 0.014;');
  };
  return m;
}

// Skelett ohne Ruhedrehungen: jede Knochendrehung wirkt um die Achsen der Figur
function buildSkeleton(body, shape) {
  const world = body.bones.map(b => {
    const p = b.pos.slice(), side = b.n.startsWith('Left') ? 1 : b.n.startsWith('Right') ? -1 : 0;
    if (/Arm|Hand|Shoulder/.test(b.n)) p[0] += side * (shape.shoulders - 1) * 0.17;
    if (/Leg|Foot|Toe/.test(b.n)) p[0] += side * (shape.hips - 1) * 0.09;
    return p;
  });
  const bones = body.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; });
  const roots = [];
  body.bones.forEach((b, i) => {
    const from = b.p >= 0 ? world[b.p] : [0, 0, 0];
    bones[i].position.set(world[i][0] - from[0], world[i][1] - from[1], world[i][2] - from[2]);
    if (b.p >= 0) bones[b.p].add(bones[i]); else roots.push(bones[i]);
  });
  const inverses = world.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  const index = Object.fromEntries(body.bones.map((b, i) => [b.n, i]));
  return { bones, roots, inverses, at: n => bones[index[n]], pos: n => world[index[n]] };
}

export function buildHeroMesh(evalDef) {
  const { body, z, head } = baseData();
  const ch = evalDef.raw || {};
  const look = generateSkin(evalDef), a = appearanceOf(ch, look);
  const primary = evalDef.colorHex, accent = evalDef.accentHex;

  const g = new THREE.Group();
  const figure = new THREE.Group(); figure.scale.setScalar(SCALE * a.height); g.add(figure);
  // Ab gen 4 spiegeln: so sitzt die Waffe auch anatomisch am rechten Arm der Figur
  if (ch.gen >= 4) figure.scale.x = -figure.scale.x;

  // --- Körper ---------------------------------------------------------
  const skel = buildSkeleton(body, a);
  const geo = new THREE.BufferGeometry();
  const limbs = new Float32Array(body.pos.length);
  for (let i = 0; i < limbs.length / 3; i++) limbs.set([z.arm[i], z.leg[i], z.armT[i]], i * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(shapeBody(body, z, a), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(body.nrm.slice(), 3));
  geo.setAttribute('bindPos', new THREE.BufferAttribute(body.pos.slice(), 3));
  geo.setAttribute('limb', new THREE.BufferAttribute(limbs, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(body.joints), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(body.weights.slice(), 4));
  geo.setIndex(new THREE.BufferAttribute(body.idx.slice(), 1));

  const torsoMat = bodyMaterial(a);
  const mesh = new THREE.SkinnedMesh(geo, torsoMat), rim = new THREE.SkinnedMesh(geo, outlineMaterial());
  skel.roots.forEach(b => mesh.add(b));
  figure.add(mesh, rim);
  const skeleton = new THREE.Skeleton(skel.bones, skel.inverses);
  mesh.bind(skeleton, new THREE.Matrix4()); rim.bind(skeleton, new THREE.Matrix4());
  mesh.castShadow = true; mesh.frustumCulled = rim.frustumCulled = false;

  // armR/legR liegen wie bisher auf +x und tragen die Waffe
  const armR = skel.at('LeftArm'), armL = skel.at('RightArm'), legR = skel.at('LeftUpLeg'), legL = skel.at('RightUpLeg');
  const joints = {
    hips: skel.at('Hips'), spine: skel.at('Spine'), chest: skel.at('Spine02'), head: skel.at('Head'), armR, armL,
    foreR: skel.at('LeftForeArm'), foreL: skel.at('RightForeArm'), legR, legL, kneeR: skel.at('LeftLeg'), kneeL: skel.at('RightLeg')
  };
  const hipsY = joints.hips.position.y;
  const anim = { speed: 0, swing: -1, dir: 1, heavy: false, charge: 0, block: false, glide: 0, dash: false, stun: false };
  const current = restPose(), memory = {};
  let last = 0;
  function animate(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    const playing = state.gameState === 'playing';
    const s = playing ? { ...anim, time: now / 1000 } : { speed: 0, swing: -1, time: now / 1000 };
    stepPose(current, targetPose(s, memory, dt), dt, s.swing >= 0);
    for (const k in joints) joints[k].rotation.set(current[k][0], current[k][1], current[k][2]);
    joints.hips.position.y = hipsY + current.hips[3];
  }
  animate(performance.now());
  mesh.onBeforeRender = () => animate(performance.now());

  // Gruppe an einem Knochen; Inhalt liegt in Körperkoordinaten um "origin"
  function onBone(name, origin, sx = 1, sy = 1, sz = 1) {
    const grp = new THREE.Group(), p = skel.pos(name);
    grp.position.set(origin[0] - p[0], origin[1] - p[1], origin[2] - p[2]);
    grp.scale.set(sx, sy, sz);
    skel.at(name).add(grp);
    return grp;
  }

  // --- Haare, Brauen, Bart -------------------------------------------
  const scalp = onBone('Head', [0, 0, 0]);
  const hairColor = new THREE.Color(a.hairColor);
  function strands(data, color) {
    if (!data.idx.length) return;
    const src = new THREE.BufferGeometry();
    src.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    src.setIndex(data.idx);
    const flatGeo = src.toNonIndexed(); flatGeo.computeVertexNormals(); src.dispose();
    const m = new THREE.Mesh(flatGeo, comic(toon({ color, side: THREE.DoubleSide })));
    m.castShadow = true; scalp.add(m);
  }
  // Glatte Hülle hinter den Haaren als Tuschelinie
  function inked(data) {
    if (!data.idx.length) return;
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    shell.setIndex(data.idx); shell.computeVertexNormals();
    const p = shell.attributes.position, n = shell.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.005, p.getY(i) + n.getY(i) * 0.005, p.getZ(i) + n.getZ(i) * 0.005);
    scalp.add(new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ color: 0x0d0a0c, side: THREE.BackSide })));
  }
  const paintStripes = (lines, color, lift) => strands(buildStripes(head, lines, lift), new THREE.Color(color));
  const mirror = line => line.map(([az, y, w]) => [-az, y, w]);
  if (a.head !== 'hood') { const hair = buildHair(head, a.hair, { seed: (ch.seed || 7) % 1000 }); strands(hair, hairColor); inked(hair); }
  strands(buildBeard(head, a.beard), hairColor);
  if (a.brows !== 'ohne') strands(buildBrows(head, { dick: 2, duenn: 0.5 }[a.brows] || 1), hairColor.clone().multiplyScalar(0.55));
  // Bemalung liegt unter den Augen, Kratzer darüber
  const cheek = [[[0.38, 1.6, 0.0028], [0.72, 1.597, 0.0012]], [[0.4, 1.588, 0.0028], [0.68, 1.583, 0.0012]]];
  const PAINT = {
    streifen: [...cheek, ...cheek.map(mirror)],
    band: [[[-0.95, 1.6235, 0.006], [-0.5, 1.624, 0.013], [0, 1.622, 0.009], [0.5, 1.624, 0.013], [0.95, 1.6235, 0.006]]],
    stirn: [[[-0.6, 1.668, 0.002], [0, 1.672, 0.006], [0.6, 1.668, 0.002]]],
    kinn: [[[0, 1.556, 0.004], [0, 1.53, 0.0015]]]
  };
  const SCRATCH = {
    wange: [[[0.42, 1.604, 0.0004], [0.56, 1.586, 0.0022], [0.7, 1.562, 0.0004]]],
    auge: [[[0.42, 1.672, 0.0004], [0.36, 1.652, 0.002], [0.33, 1.635, 0.0008]], [[0.31, 1.613, 0.0008], [0.27, 1.594, 0.002], [0.22, 1.578, 0.0004]]],
    nase: [[[-0.2, 1.605, 0.0004], [0, 1.601, 0.002], [0.2, 1.606, 0.0004]]]
  };
  if (PAINT[a.paint]) paintStripes(PAINT[a.paint], a.paintColor, 0.0022);
  if (SCRATCH[a.scratch]) paintStripes(SCRATCH[a.scratch], 0x6e2b26, 0.0062);
  const eyes = buildEyes(head);
  strands(eyes.white, new THREE.Color(0xf4efe9));
  const iris = a.eyeColor ? new THREE.Color(a.eyeColor) : new THREE.Color(look.eyes).lerp(new THREE.Color(primary), 0.35);
  a.eyeColor = '#' + iris.getHexString();
  strands(eyes.iris, iris);
  strands(eyes.dark, new THREE.Color(0x14101a));

  // --- Ausrüstung (Maße der alten Figur, auf den neuen Körper umgerechnet) ---
  const leather = comic(toon({ color: look.leather })), cloth = comic(toon({ color: look.accent }));
  const metal = comic(toon({ color: a.outfit === 'armor' ? look.accent : 0x8a909b }));
  const part = (parent, geometry, mat, x = 0, y = 0, z0 = 0, t = 0.035) => {
    const m = new THREE.Mesh(geometry, mat);
    m.position.set(x, y, z0); m.castShadow = true;
    parent.add(t ? outline(m, t * 1.6) : m);
    return m;
  };
  const wide = 0.74 * (a.shoulders + a.chest) / 2;
  const torso = onBone('Spine02', [0, 0.15 / SCALE, -0.01], wide / SCALE, 1 / SCALE, 0.68 * a.chest / SCALE);
  const belly = onBone('Hips', [0, 0.38 / SCALE, -0.012], 0.68 * a.waist / SCALE, 1 / SCALE, 0.66 * a.waist / SCALE);
  const gear = onBone('Head', HEAD, 0.6 / SCALE, 0.6 / SCALE, 0.6 / SCALE);

  addOutfit();
  addHeadGear();

  function addHeadGear() {
    const dark = toon({ color: 0x22202a }), glow = flat(look.effects.c1, 0.85);
    if (a.head === 'headband') part(gear, new THREE.TorusGeometry(0.228, 0.028, 10, 36), cloth, 0, 0.13, 0, 0).rotation.x = Math.PI / 2;
    if (a.head === 'goggles') [-1, 1].forEach(s => {
      const ringMesh = part(gear, new THREE.TorusGeometry(0.062, 0.022, 10, 24), dark, s * 0.08, 0.13, 0.23, 0);
      part(ringMesh, ball(0.055, 1, 1, 0.3), glow, 0, 0, 0, 0);
    });
    if (a.head === 'visor') part(gear, new THREE.CylinderGeometry(0.245, 0.245, 0.07, 32, 1, true, -1.05, 2.1), glow, 0, -0.03, 0.005, 0);
    if (a.head === 'mask') part(gear, ball(0.16, 1.12, 0.65, 0.9), cloth, 0, -0.13, 0.1, 0.015);
    if (a.head === 'headphones') {
      part(gear, new THREE.TorusGeometry(0.255, 0.028, 10, 32, Math.PI), dark, 0, 0.03, -0.02, 0);
      [-1, 1].forEach(s => part(gear, ball(0.09, 0.6, 1.1, 1), cloth, s * 0.25, -0.01, -0.01, 0.022));
    }
    if (a.head === 'hood') {
      const shell = new THREE.SphereGeometry(0.3, 28, 20, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.72);
      part(gear, shell, comic(toon({ color: look.accent, side: THREE.DoubleSide })), 0, 0.02, -0.02, 0);
    }
  }

  function addCape(width, length, zPos) {
    const sheet = new THREE.PlaneGeometry(width, length, 8, 16);
    sheet.rotateX(-Math.PI / 2); sheet.translate(0, 0, -length / 2);
    const m = part(torso, sheet, comic(toon({ color: look.accent, side: THREE.DoubleSide })), 0, 1.84, zPos, 0);
    m.onBeforeRender = () => {
      const p = sheet.attributes.position, t = performance.now() * 0.006;
      for (let i = 0; i < p.count; i++) {
        const d = -p.getZ(i);
        p.setY(i, Math.sin(t - d * 5 + p.getX(i) * 4) * 0.09 * d - d * d * 0.55);
      }
      p.needsUpdate = true;
    };
  }

  function addOutfit() {
    const has = e => a.acc.includes(e);
    // Gürtel mit Schnalle und Taschen
    part(belly, new THREE.TorusGeometry(0.2, 0.035, 8, 32), leather, 0, 1.04, 0, 0).rotation.x = Math.PI / 2;
    part(belly, roundBox(0.12, 0.1, 0.05, 0.02), toon({ color: 0xc4c2bd }), 0, 1.04, 0.22, 0.012);
    [-1, 1].forEach(s => part(belly, roundBox(0.12, 0.16, 0.09, 0.03), leather, s * 0.2, 0.98, 0.1, 0.018));

    if (a.outfit === 'coat') {
      const tail = new THREE.CylinderGeometry(0.29, 0.46, 0.85, 32, 1, true, Math.PI * 0.3, Math.PI * 1.4);
      part(belly, tail, comic(toon({ color: a.topColor, side: THREE.DoubleSide })), 0, 0.68, 0, 0);
    }
    if (a.outfit === 'parka') part(torso, new THREE.TorusGeometry(0.19, 0.09, 14, 28), cloth, 0, 1.87, -0.02).rotation.x = Math.PI / 2;
    if (a.outfit === 'armor') {
      part(torso, ball(0.27, 1.15, 0.95, 0.45), metal, 0, 1.6, 0.13);
      part(torso, ball(0.07, 1, 1, 0.5), flat(look.effects.c1), 0, 1.63, 0.27, 0.012);
    }
    if (a.outfit === 'suit') [-1, 1].forEach(s => part(torso, roundBox(0.035, 0.45, 0.03, 0.012), flat(look.accent), s * 0.12, 1.46, 0.21, 0).rotation.z = s * -0.2);
    if (a.outfit === 'jacket') {
      // Offene Jacke: Schalen um Brust und Bauch, vorne frei
      const shell = comic(toon({ color: look.leather, side: THREE.DoubleSide }));
      part(torso, new THREE.CylinderGeometry(0.33, 0.27, 0.56, 28, 1, true, 0.55, Math.PI * 2 - 1.1), shell, 0, 1.55, 0, 0).scale.z = 0.82;
      part(torso, new THREE.TorusGeometry(0.17, 0.05, 10, 24, Math.PI * 1.5), shell, 0, 1.85, -0.01, 0.014).rotation.set(Math.PI / 2, 0, Math.PI * 0.75);
    }
    if (a.outfit === 'harness') {
      [0.23, -0.23].forEach(z0 => [-1, 1].forEach(s => part(torso, roundBox(0.075, 0.68, 0.035, 0.012), leather, 0, 1.56, z0, 0.012).rotation.z = s * 0.62));
      part(torso, ball(0.075, 1, 1, 0.5), metal, 0, 1.56, 0.265, 0.014);
    }
    if (has('bandolier')) {
      const strap = part(torso, new THREE.TorusGeometry(0.29, 0.03, 8, 36), leather, 0, 1.55, 0, 0);
      strap.rotation.set(Math.PI / 2 - 0.05, 0.75, 0); strap.scale.y = 0.86;
      [-0.12, 0.02, 0.15].forEach(x => part(torso, roundBox(0.085, 0.1, 0.06, 0.018), cloth, x, 1.55 + x * 0.95, 0.245, 0.012));
    }
    if (has('backpack')) {
      part(torso, roundBox(0.4, 0.44, 0.2, 0.07), leather, 0, 1.52, -0.34, 0.022);
      part(torso, roundBox(0.42, 0.13, 0.22, 0.05), cloth, 0, 1.73, -0.34, 0.016);
    }
    if (has('bracers')) ['Left', 'Right'].forEach(side => {
      const from = skel.pos(side + 'ForeArm'), to = skel.pos(side + 'Hand');
      const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const arm = onBone(side + 'ForeArm', [0, 0, 0]);
      const m = part(arm, new THREE.CylinderGeometry(0.038 * a.arms, 0.052 * a.arms, d.length() * 0.55, 16), metal,
        from[0] + d.x * 0.6, from[1] + d.y * 0.6, from[2] + d.z * 0.6, 0.008);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    });
    if (has('knees')) ['Left', 'Right'].forEach(side => {
      const k = skel.pos(side + 'Leg'), leg = onBone(side + 'Leg', [0, 0, 0]);
      part(leg, ball(0.062 * a.legs, 0.95, 1.2, 0.55), metal, k[0], k[1] - 0.01, k[2] + 0.062 * a.legs, 0.01);
    });
    if (has('scarf')) {
      part(torso, new THREE.TorusGeometry(0.14, 0.065, 12, 24), cloth, 0, 1.89, 0, 0).rotation.x = Math.PI / 2;
      addCape(0.15, 0.95, -0.2);
    }
    if (has('cape')) addCape(0.7, 1.35, -0.27);
    if (has('pauldrons')) [-1, 1].forEach(s => {
      part(torso, ball(0.17, 1.1, 0.75, 1.15), metal, s * 0.4, 1.83, -0.04).rotation.z = s * -0.35;
    });
    if (has('tank')) [-1, 1].forEach(s => {
      part(torso, lathe([[0, -0.3], [0.11, -0.25], [0.11, 0.2], [0.05, 0.28], [0, 0.3]]), metal, s * 0.13, 1.5, -0.33);
      part(torso, ball(0.05), flat(look.effects.c1), s * 0.13, 1.83, -0.33, 0);
    });
    if (has('gears')) [[-0.22, 1.66, 0.34], [0.2, 1.4, 0.2]].forEach(([x, y, size]) => {
      const wheel = fx('gear', look.accent, size); wheel.position.set(x, y, -0.3); torso.add(wheel);
    });
  }

  const bootMat = new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.28 });

  // --- Male (Prägungen) auf der Haut ----------------------------------
  const glowMat = new THREE.MeshBasicMaterial({ color: primary }), accentMat = new THREE.MeshBasicMaterial({ color: accent });
  const marks = [onBone('Spine02', [0, 0, 0]), onBone('LeftForeArm', [0, 0, 0]), onBone('LeftLeg', [0, 0, 0]), onBone('RightLeg', [0, 0, 0]), onBone('RightForeArm', [0, 0, 0]), onBone('Head', [0, 0, 0])];
  // Tätowierte Zeichen: Form verrät das Zeichen (Spirale schräg, Impuls als Raute, Waben sechseckig, Leit als Linie)
  function drawInk(grp, from, to, mark, radius) {
    const a0 = skel.pos(from), b0 = skel.pos(to), d = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d).normalize());
    const at = t => [a0[0] + d[0] * t, a0[1] + d[1] * t, a0[2] + d[2] * t];
    if (mark === 'leit') {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, Math.hypot(...d) * 0.7), glowMat);
      const c = at(0.5); line.position.set(c[0], c[1], c[2] + radius); line.quaternion.copy(turn); grp.add(line);
      return;
    }
    if (mark === 'riss' || mark === 'lichtenberg') {
      const zig = [[0.25, -1], [0.4, 1], [0.55, -1], [0.7, 1], [0.82, -1]];
      const bit = (p, q) => {
        const v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, v.length()), glowMat);
        m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.normalize()); grp.add(m);
      };
      const pts = zig.map(([t, side]) => { const c = at(t); return [c[0] + side * radius * 0.45, c[1], c[2] + radius]; });
      for (let i = 0; i < pts.length - 1; i++) bit(pts[i], pts[i + 1]);
      if (mark === 'lichtenberg') [1, 3].forEach(i => bit(pts[i], [pts[i][0] + radius * 0.8, pts[i][1] - 0.04, pts[i][2]]));
      return;
    }
    if (mark === 'ring') {
      const r = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.15, 0.022, 8, 28), glowMat);
      r.position.set(...at(0.5)); r.quaternion.copy(turn); grp.add(r);
      return;
    }
    const seg = mark === 'waben' ? 6 : mark === 'impuls' ? 4 : 24;
    [0.3, 0.5, 0.7].forEach(t => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(radius * (1.15 - t * 0.3), 0.009, 6, seg), glowMat);
      r.position.set(...at(t)); r.quaternion.copy(turn);
      if (mark === 'spiral') r.rotateX(0.55);
      grp.add(r);
    });
  }
  function applyMarkVisuals(obj, ink = {}) {
    marks.forEach(clearGroup);
    if (!obj) return;
    const [onChest, onArm, onLegL, onLegR, onArmR, onHead] = marks;
    if (ink.chest === 'ring') {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 36), accentMat);
      c.position.set(0, 1.31, 0.115 * a.chest); onChest.add(c);
    }
    if (ink.chest === 'herz') {
      const h = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), accentMat);
      h.position.set(0, 1.31, 0.12 * a.chest); onChest.add(h);
    }
    if (ink.head === 'auge') {
      const c = skel.pos('Head');
      const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 20), accentMat);
      eyeRing.position.set(c[0], c[1] + 0.13, c[2] + 0.12); onHead.add(eyeRing);
    }
    if (ink.legs) { drawInk(onLegL, 'LeftLeg', 'LeftFoot', ink.legs, 0.07 * a.legs); drawInk(onLegR, 'RightLeg', 'RightFoot', ink.legs, 0.07 * a.legs); }
    // Die Knochen heißen gespiegelt: 'Left…' ist der rechte Arm der Figur (Waffenhand)
    if (ink.rightArm) drawInk(onArm, 'LeftForeArm', 'LeftHand', ink.rightArm, 0.05 * a.arms);
    if (ink.leftArm) drawInk(onArmR, 'RightForeArm', 'RightHand', ink.leftArm, 0.05 * a.arms);
    if (obj.chest === 'ring' || obj.chest === 'wabe') {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.011, 8, obj.chest === 'wabe' ? 6 : 36), glowMat);
      c.position.set(0, 1.31, 0.115 * a.chest); onChest.add(c);
    }
    if (obj.arms && obj.arms !== 'none') {
      const e = skel.pos('LeftForeArm'), h = skel.pos('LeftHand');
      const dir = new THREE.Vector3(h[0] - e[0], h[1] - e[1], h[2] - e[2]).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      [0.25, 0.48, 0.71].forEach(t => {
        const r = new THREE.Mesh(new THREE.TorusGeometry((0.052 - t * 0.02) * a.arms, 0.008, 8, 24), accentMat);
        r.position.set(e[0] + (h[0] - e[0]) * t, e[1] + (h[1] - e[1]) * t, e[2] + (h[2] - e[2]) * t);
        r.quaternion.copy(turn); onArm.add(r);
      });
    }
    if (obj.legs === 'leit') [[onLegL, 'Left'], [onLegR, 'Right']].forEach(([grp, side]) => {
      const knee = skel.pos(side + 'Leg');
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.02), glowMat);
      s.position.set(knee[0] * 1.15, 0.36, 0.045 * a.legs); grp.add(s);
    });
  }
  if (evalDef.runMarks) applyMarkVisuals(evalDef.runMarks);

  // --- Waffe in der Hand ----------------------------------------------
  const hand = skel.at('LeftHand');
  const grip = new THREE.Group();
  grip.position.set(0.035, -0.06, 0.012);
  grip.scale.setScalar(0.6 / (SCALE * a.height));
  // Ruhehaltung von Schulter und Ellbogen aufheben, damit die Waffe nach vorn zeigt
  grip.quaternion.setFromEuler(new THREE.Euler(0, 0, -0.4)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, 0, 0))).invert();
  hand.add(grip);
  const weaponGroup = new THREE.Group(); grip.add(weaponGroup);
  // Ab gen 2: Werkstoff vom Sekundär-Talent; zweimal dasselbe Talent = reine Form aus dem Element
  const made = evalDef.raw?.gen >= 2 ? weaponMaterial(evalDef) : null;
  let weaponMesh, forged = null, formArm = null;
  if (evalDef.raw?.gen >= 4) {
    // Ab gen 4 wird der Unterarm selbst zur Waffe
    const e = skel.pos('LeftForeArm'), h = skel.pos('LeftHand');
    const dir = new THREE.Vector3(h[0] - e[0], h[1] - e[1], h[2] - e[2]);
    forged = forgeArm({
      form: evalDef.weaponKind, color: primary, material: made, build: BUILDS[evalDef.tier] || BUILDS.mid,
      detail: detailOf(evalDef.raw).id, armRadius: 0.048 * a.arms, armLength: dir.length()
    });
    weaponMesh = forged.head;
    weaponGroup.add(forged.grow);
    const sleeve = forged.sleeve;
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    skel.at('LeftForeArm').add(sleeve);
    sleeve.visible = false;
    // Die Waffe setzt am Handgelenk an und läuft in Unterarm-Richtung etwas nach unten aus
    grip.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, 0)));
    const base = grip.scale.x;
    // Umformen an/aus: die Hand geht in der Waffe auf
    formArm = on => {
      const was = sleeve.visible, shrink = on ? 0.04 : 1;
      hand.scale.setScalar(shrink); grip.scale.setScalar(base / shrink);
      sleeve.visible = on;
      if (on && !was) forged.form();
    };
  } else {
    weaponMesh = buildWeapon(evalDef.weaponKind, primary, made);
    weaponGroup.add(weaponMesh);
  }
  const shieldMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.2, 40, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
  );
  shieldMesh.position.set(0, 1.2, 0.22); g.add(shieldMesh);
  const symbioseAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 12, 64),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0 })
  );
  symbioseAura.rotation.x = Math.PI / 2; symbioseAura.position.y = 1.15; g.add(symbioseAura);

  return {
    hand: skel.at('LeftHand'), skinTitle: `${look.title.split(' · ')[0]} · ${OUTFITS.find(o => o[0] === a.outfit)?.[1] || 'Weste'}`, look, appearance: a, pose: anim, group: g, legL, legR, armL, armR, weaponGroup, weaponMesh,
    bootMat, shieldMesh, symbioseAura, torsoMat, applyMarkVisuals, formArm, throwArm: forged?.throwAway
  };
}

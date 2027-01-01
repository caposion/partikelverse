import { bake } from './bake.js';
import { quality } from '../quality.js';
import { buildSwarm } from './swarm.js';
import { release, playerGroup, footRingMat, aimArrow } from './arena3d.js';
import { state } from '../state.js';

import { setDetail, toon, outline, ball, lathe, limb, roundBox } from './comicStyle.js';
import { buildHeroMesh } from './heroMesh.js';
import { dressEnemy } from './enemySkins.js';


const THREE = window.THREE;

export function buildCharacterMesh(evalDef, isEnemy = false, enemyType = 'breaker') {
  if (!isEnemy) return buildHeroMesh(evalDef);
  setDetail(0.65);
  const g = new THREE.Group();
  const primary = evalDef.colorHex;
  const accent = evalDef.accentHex;
  const armorMat = toon({ color: evalDef.armorColor || 0x1f2937 });
  const glowMat = new THREE.MeshBasicMaterial({ color: primary });

  g.scale.setScalar(enemyType === 'boss' ? 1.38 : enemyType === 'breaker' ? 1.15 : 1.0);
  const bulk = 1.0;

  const skin = armorMat, pants = armorMat, sleeves = skin;
  const leather = toon({ color: 0x26222a });
  const part = (parent, geo, mat, x = 0, y = 0, z = 0, t = 0.035) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true;
    parent.add(t ? outline(m, t) : m);
    return m;
  };

  // Beine: Drehpunkt an der Hüfte, mit Knie, Wade und Stiefel
  const bootMat = new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.28 });
  function makeLeg(side) {
    const leg = new THREE.Group(); leg.position.set(side * 0.19 * bulk, 1.02, 0); g.add(leg);
    part(leg, limb(0.46, 0.165 * bulk, 0.16 * bulk, 0.11 * bulk), pants);
    part(leg, limb(0.42, 0.12 * bulk, 0.13 * bulk, 0.085 * bulk), pants, 0, -0.46, 0.01);
    part(leg, ball(0.09, 1.05, 1.1, 0.8), leather, 0, -0.46, 0.09 * bulk, 0.025);
    part(leg, lathe([[0.13, -0.19], [0.125, -0.05], [0.14, 0.12], [0.115, 0.13]]), leather, 0, -0.8, 0.01);
    part(leg, ball(0.13, 0.95, 0.65, 1.55), leather, 0, -0.95, 0.07);
    part(leg, lathe([[0.15, -0.2], [0.145, 0.1]]), bootMat, 0, -0.8, 0.01, 0);
    return leg;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  // Rumpf: schmale Taille, breite Brust, abfallende Schultern
  const torso = part(g, lathe([[0, -0.42], [0.25, -0.38], [0.265, -0.27], [0.23, -0.1], [0.3, 0.1], [0.38, 0.27], [0.36, 0.38], [0.22, 0.47], [0.11, 0.54], [0, 0.56]], 0.64), armorMat, 0, 1.38, 0, 0.045);
  torso.scale.set(bulk, 1, bulk);
  [-1, 1].forEach(s => part(torso, ball(0.17, 1.05, 0.75, 0.5), armorMat, s * 0.14, 0.22, 0.18, 0.02));
  part(g, lathe([[0.1, -0.1], [0.095, 0.12]]), skin, 0, 1.95, 0, 0.02);

  // Kopf
  const head = part(g, ball(0.24, 0.92, 1.08, 0.98), toon({ color: 0x4a4650 }), 0, 2.21, 0.01);
  const visor = part(g, new THREE.TorusGeometry(0.205, 0.04, 10, 24, Math.PI * 0.8), glowMat, 0, 2.23, 0.035, 0);
  visor.rotation.set(Math.PI / 2, 0, Math.PI * 0.1);
  part(head, ball(0.2, 1.05, 0.55, 1.15), armorMat, 0, 0.16, -0.03);

  // Arme: Schulter, Bizeps, angewinkelter Unterarm, Hand
  function makeArm(side, bend) {
    const arm = new THREE.Group(); arm.position.set(side * 0.43 * bulk, 1.72, 0); g.add(arm);
    part(arm, ball(0.155 * bulk, 1, 0.95, 0.95), sleeves);
    const upper = part(arm, limb(0.38, 0.12 * bulk, 0.135 * bulk, 0.082 * bulk), sleeves, 0, 0, 0);
    upper.rotation.set(bend * 0.25, 0, side * 0.2);
    const elbow = new THREE.Group(); elbow.position.set(side * 0.075, -0.37, bend * -0.08); elbow.rotation.x = -bend; arm.add(elbow);
    part(elbow, limb(0.34, 0.092 * bulk, 0.105 * bulk, 0.065 * bulk), sleeves);
    part(elbow, lathe([[0.078, -0.14], [0.11, 0.08]]), leather, 0, -0.2, 0, 0.02);
    part(elbow, ball(0.092, 0.9, 1.15, 1), leather, 0, -0.41, 0.01, 0.025);
    return arm;
  }
  const armL = makeArm(-1, 0.55), armR = makeArm(1, 0.85);

  dressEnemy(enemyType, { g, legL, legR, armL, armR, head }, primary, accent);

  // Weapon Group on Right Arm
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0.08, -0.66, 0.28);
  armR.add(weaponGroup);

  const weaponMesh = new THREE.Mesh(roundBox(0.38, 0.34, 0.62, 0.15), toon({ color: primary, emissive: primary, emissiveIntensity: 0.3 }));
  outline(weaponMesh, 0.05);
  weaponMesh.position.z = 0.45;
  weaponGroup.add(weaponMesh);

  const shieldMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.2, 40, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
  );
  shieldMesh.position.set(0, 1.2, 0.22);
  g.add(shieldMesh);

  const symbioseAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 12, 64),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0 })
  );
  symbioseAura.rotation.x = Math.PI / 2;
  symbioseAura.position.y = 1.15;
  g.add(symbioseAura);

  // Unsichtbare Hüllen gar nicht erst zeichnen; feste Teile je Arm, Bein und Rumpf verschmelzen
  shieldMesh.visible = symbioseAura.visible = false;
  bake(g, [legL, legR, armL, armR], enemyType, [shieldMesh, symbioseAura]);
  addBlob(g);
  setDetail(1);

  return {
    skinTitle: '', group: g, legL, legR, armL, armR, weaponGroup, weaponMesh,
    bootMat, shieldMesh, symbioseAura, torsoMat: armorMat, applyMarkVisuals: () => {}
  };
}

// Einfacher runder Fleck statt berechnetem Schatten auf schwächeren Geräten
export function addBlob(g, r = 0.62) {
  const blob = new THREE.Mesh(new THREE.CircleGeometry(r, 18), new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.38, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.035; blob.renderOrder = -1;
  blob.userData.blob = true; blob.visible = !quality.foes;
  g.add(blob);
  g.userData.figure = true;
  if (!quality.foes) g.traverse?.(o => { if (o.castShadow) { o.castShadow = false; o.userData.casts = true; } });
}

export function loadPlayerModel(evalDef) {
  const { player } = state;
  if (player.model) { release(player.model.group); playerGroup.remove(player.model.group); }
  player.model = buildCharacterMesh(evalDef, false);
  player.model.aura = buildSwarm(evalDef, player.model);
  player.model.group.add(player.model.aura.group);
  playerGroup.add(player.model.group);
  footRingMat.color.setHex(evalDef.colorHex);
  aimArrow.material.color.setHex(evalDef.colorHex);
}

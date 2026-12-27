import { clearGroup, playerGroup, poolRingMat, aimArrow } from './arena3d.js';
import { state } from '../state.js';

const THREE = window.THREE;

export function buildCharacterMesh(evalDef, isEnemy = false, enemyType = 'breaker') {
  const g = new THREE.Group();
  const primary = evalDef.colorHex;
  const accent = evalDef.accentHex;
  const armorMat = new THREE.MeshStandardMaterial({ color: evalDef.armorColor || 0x1e293b, roughness: 0.48, metalness: 0.45 });
  const glowMat = new THREE.MeshBasicMaterial({ color: primary });
  const accentMat = new THREE.MeshBasicMaterial({ color: accent });

  const scale = isEnemy ? (enemyType === 'boss' ? 1.38 : enemyType === 'breaker' ? 1.15 : 1.0) : 1.0;
  const bulk = !isEnemy && evalDef.raw ? (0.88 + ((evalDef.raw.mass ?? 55) / 100) * 0.28) : 1.0;
  g.scale.setScalar(scale);

  const legGeo = new THREE.CylinderGeometry(0.16 * bulk, 0.14 * bulk, 0.85, 8);
  const legL = new THREE.Mesh(legGeo, armorMat); legL.position.set(-0.22 * bulk, 0.44, 0); legL.castShadow = true; g.add(legL);
  const legR = new THREE.Mesh(legGeo, armorMat); legR.position.set(0.22 * bulk, 0.44, 0); legR.castShadow = true; g.add(legR);

  const bootMat = new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.28 });
  const bootL = new THREE.Mesh(new THREE.CylinderGeometry(0.175 * bulk, 0.165 * bulk, 0.42, 8), bootMat); bootL.position.set(0, -0.18, 0); legL.add(bootL);
  const bootR = new THREE.Mesh(new THREE.CylinderGeometry(0.175 * bulk, 0.165 * bulk, 0.42, 8), bootMat); bootR.position.set(0, -0.18, 0); legR.add(bootR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86 * bulk, 0.92, 0.52 * bulk), armorMat); torso.position.set(0, 1.30, 0); torso.castShadow = true; g.add(torso);
  const shL = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bulk, 0.28, 0.46), armorMat); shL.position.set(-0.56 * bulk, 1.66, 0); shL.castShadow = true; g.add(shL);
  const shR = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bulk, 0.28, 0.46), armorMat); shR.position.set(0.56 * bulk, 1.66, 0); shR.castShadow = true; g.add(shR);

  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.55 }));
  head.position.set(0, 2.08, 0); head.castShadow = true; g.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.16), glowMat); visor.position.set(0, 2.1, 0.27); g.add(visor);

  const armL = new THREE.Group(); armL.position.set(-0.6 * bulk, 1.56, 0);
  const armLM = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * bulk, 0.11 * bulk, 0.72, 7), armorMat);
  armLM.position.set(0, -0.32, 0.12); armLM.rotation.x = -0.35; armLM.castShadow = true; armL.add(armLM); g.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.6 * bulk, 1.56, 0);
  const armRM = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * bulk, 0.11 * bulk, 0.72, 7), armorMat);
  armRM.position.set(0, -0.32, 0.18); armRM.rotation.x = -0.55; armRM.castShadow = true; armR.add(armRM); g.add(armR);

  // Dynamic 3D Skin Markings Container
  const marksGroup = new THREE.Group();
  g.add(marksGroup);

  function applyMarkVisuals(marksObj) {
    clearGroup(marksGroup);
    if (!marksObj) return;
    if (marksObj.chest === 'ring' || marksObj.chest === 'wabe') {
      const cr = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 22), glowMat);
      cr.position.set(0, 1.32, 0.29 * bulk);
      marksGroup.add(cr);
    }
    if (marksObj.arms === 'spiral') {
      for (let i = 0; i < 3; i++) {
        const sr = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 16), accentMat);
        sr.position.set(0.6 * bulk, 1.38 - i * 0.14, 0.18 + i * 0.06);
        sr.rotation.x = 1.1;
        marksGroup.add(sr);
      }
    } else if (marksObj.arms === 'riss' || marksObj.arms === 'lichtenberg') {
      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.18), accentMat);
      sc.position.set(-0.62 * bulk, 1.24, 0.16);
      sc.rotation.z = 0.22;
      marksGroup.add(sc);
    }
    if (marksObj.legs === 'leit') {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.06), glowMat); s1.position.set(-0.22 * bulk, 0.42, 0.16 * bulk); marksGroup.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.06), glowMat); s2.position.set(0.22 * bulk, 0.42, 0.16 * bulk); marksGroup.add(s2);
    }
  }
  if (!isEnemy && evalDef.runMarks) applyMarkVisuals(evalDef.runMarks);

  // Weapon Group on Right Arm
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.58, 0.45);
  armR.add(weaponGroup);

  let weaponMesh;
  if (!isEnemy) {
    const wk = evalDef.weaponKind;
    if (wk === 'drill') {
      weaponMesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.32, 6), new THREE.MeshStandardMaterial({ color: primary, metalness: 0.9, roughness: 0.2 }));
      weaponMesh.rotation.x = Math.PI / 2; weaponMesh.position.z = 0.48;
    } else if (wk === 'prism') {
      weaponMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: primary }));
      weaponMesh.position.z = 0.35;
    } else if (wk === 'lance') {
      weaponMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.15, 8), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.88 }));
      weaponMesh.rotation.x = Math.PI / 2; weaponMesh.position.z = 0.40;
    } else {
      weaponMesh = new THREE.Mesh(new THREE.ConeGeometry(0.23, 1.32, 4), new THREE.MeshBasicMaterial({ color: primary }));
      weaponMesh.rotation.x = Math.PI / 2; weaponMesh.position.z = 0.45;
    }
    weaponGroup.add(weaponMesh);
  } else {
    weaponMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.85), new THREE.MeshStandardMaterial({ color: primary, emissive: primary, emissiveIntensity: 0.45 }));
    weaponMesh.position.z = 0.45;
    weaponGroup.add(weaponMesh);
  }

  const shieldMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.2, 12, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
  );
  shieldMesh.position.set(0, 1.2, 0.22);
  g.add(shieldMesh);

  const symbioseAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 8, 28),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.0 })
  );
  symbioseAura.rotation.x = Math.PI / 2;
  symbioseAura.position.y = 1.15;
  g.add(symbioseAura);

  return {
    group: g, legL, legR, armL, armR, weaponGroup, weaponMesh,
    bootMat, shieldMesh, symbioseAura, torsoMat: armorMat, applyMarkVisuals
  };
}

export function loadPlayerModel(evalDef) {
  const { player } = state;
  if (player.model) playerGroup.remove(player.model.group);
  player.model = buildCharacterMesh(evalDef, false);
  playerGroup.add(player.model.group);
  poolRingMat.color.setHex(evalDef.colorHex);
  aimArrow.material.color.setHex(evalDef.colorHex);
}

import { MAX_WAVES, state } from '../state.js';
import { scene, camera, dynamicGroup, playerGroup, aimGroup, clearGroup } from '../world/arena3d.js';
import { buildCharacterMesh } from '../world/characterMesh.js';
import { getCityGroundY, resolveCityMovement, isPointInBuilding } from '../world/cityRoute.js';
import { sfx, spawnFct, flashActionEl, showEndScreen } from '../ui/hud.js';
import { setPlayerStage, addResonanz, openPragungModal, updateWeaponVisual } from './evolution.js';

const THREE = window.THREE;
const boxGeoSmall = new THREE.BoxGeometry(0.18, 0.18, 0.18);

let onOpenArenaCallback = null;
export function setOpenArenaCallback(fn) {
  onOpenArenaCallback = fn;
}

export function spawnBurst(x, y, z, color, count = 10, speed = 5.5, life = 0.42, upBoost = 2.4) {
  const gy = getCityGroundY(x, z);
  const wy = Math.max(y, gy + 0.15);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(boxGeoSmall, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    m.position.set(x, wy, z);
    const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
    dynamicGroup.add(m);
    state.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: upBoost * (0.5 + Math.random()), vz: Math.sin(a) * sp, life, maxLife: life, grav: 9.5 });
  }
}

export function spawnArcLine(x1, y1, z1, x2, y2, z2, color = 0xa855f7, life = 0.22) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, j = (i === 0 || i === 6) ? 0 : 0.45;
    pts.push(new THREE.Vector3(
      x1 + (x2 - x1) * t + (Math.random() - 0.5) * j,
      y1 + (y2 - y1) * t + (Math.random() - 0.5) * j,
      z1 + (z2 - z1) * t + (Math.random() - 0.5) * j
    ));
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
  dynamicGroup.add(line);
  state.arcLines.push({ line, life });
}

export function spawnDecal(x, z, r, color, life = 2.6) {
  const gy = getCityGroundY(x, z);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.06, z);
  dynamicGroup.add(m);
  state.decals.push({ mesh: m, life, maxLife: life });
}

export function spawnSteamCloud(x, z, radius = 2.8) {
  const gy = getCityGroundY(x, z);
  state.player.stats.env++; sfx.steam();
  const r = radius * (state.player.stage === 4 ? 1.3 : 1.0);
  spawnFct('DAMPF!', x, gy + 2.5, z, '#e2e8f0', 15);
  const g = new THREE.Group(); g.position.set(x, gy + 0.5, z);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(r * (0.36 + Math.random() * 0.25), 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.42 })
    );
    s.position.set((Math.random() - 0.5) * r * 0.7, Math.random() * 1.1, (Math.random() - 0.5) * r * 0.7);
    g.add(s);
  }
  dynamicGroup.add(g);
  state.clouds.push({ x, z, r, mesh: g, life: state.player.stage === 4 ? 6.0 : 4.5, maxLife: 4.5 });
  state.enemies.forEach(en => {
    if (en.isEcho && Math.hypot(en.x - x, en.z - z) < r + 1.2) {
      en.revealedTimer = 3.5;
      spawnFct('ECHO ENTLARVT!', en.x, getCityGroundY(en.x, en.z) + 2.9, en.z, '#fde047', 14);
    }
  });
}

export function resetDynamicEntities() {
  clearGroup(dynamicGroup);
  state.projectiles = []; state.constructs = []; state.clouds = [];
  state.particles = []; state.enemies = []; state.decals = []; state.arcLines = [];
  state.tetherLines.forEach(l => scene.remove(l)); state.tetherLines = [];
  state.fcts.forEach(f => f.el.remove()); state.fcts = [];
  state.dmgEvents = []; state.lastHitVal = 0;
}

export function resolveEntityCollisions(ent) {
  const curArena = state.cityRoute[state.cityIndex] || null;
  const isLocked = state.arenaPhase === 'combat';
  resolveCityMovement(ent, curArena, isLocked);

  for (const c of state.covers) {
    if (!c.alive) continue;
    const cx = Math.max(c.x - c.w / 2, Math.min(ent.x, c.x + c.w / 2));
    const cz = Math.max(c.z - c.d / 2, Math.min(ent.z, c.z + c.d / 2));
    const dx = ent.x - cx, dz = ent.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < ent.r * ent.r) {
      const d = Math.sqrt(d2) || 0.001;
      ent.x += (dx / d) * (ent.r - d);
      ent.z += (dz / d) * (ent.r - d);
    }
  }
}

export function pointInCover(x, z, pad = 0.15) {
  for (const c of state.covers) {
    if (!c.alive) continue;
    if (x > c.x - c.w / 2 - pad && x < c.x + c.w / 2 + pad && z > c.z - c.d / 2 - pad && z < c.z + c.d / 2 + pad) return c;
  }
  return null;
}

export function triggerPuddleInteraction(puddle, kind) {
  const { player } = state;
  const py = getCityGroundY(puddle.x, puddle.z);
  if (kind === 'fire') {
    spawnSteamCloud(puddle.x, puddle.z, puddle.r * 0.9);
  } else if (kind === 'electric' || kind === 'mind') {
    if (puddle.electricCd > 0) return;
    puddle.electricCd = 0.65; puddle.electricTimer = 1.6;
    player.stats.env++; sfx.electric();
    spawnFct('LEITFÄHIG!', puddle.x, py + 2.3, puddle.z, '#fbbf24', 15);
    spawnArcLine(puddle.x - puddle.r * 0.7, py + 0.25, puddle.z, puddle.x + puddle.r * 0.7, py + 0.25, puddle.z, 0xc084fc, 0.28);
    state.enemies.forEach(en => {
      if (Math.hypot(en.x - puddle.x, en.z - puddle.z) < puddle.r + en.r) {
        damageEnemy(en, 26 * player.mods.damageMult, 'electric', 0, 0, true, 'LEITFÄHIG!');
      }
    });
    if (Math.hypot(player.x - puddle.x, player.z - puddle.z) < puddle.r) damagePlayer(6, true);
  } else if (kind === 'frost') {
    puddle.frozenTimer = player.stage === 4 ? 7.0 : 5.0;
    player.stats.env++; sfx.ice();
    spawnFct('GEFROREN!', puddle.x, py + 2.2, puddle.z, '#cffafe', 14);
  }
}

export function damageCover(cov, dmg, isEntropy = false) {
  if (!cov.alive) return;
  const gy = cov.y || getCityGroundY(cov.x, cov.z);
  cov.hp -= dmg * (isEntropy ? 1.8 : 1.0);
  spawnBurst(cov.x, gy + 1.1, cov.z, isEntropy ? 0xcffafe : 0x94a3b8, 6, 4.5, 0.38);
  if (isEntropy && Math.random() < 0.5) spawnFct('SPRÖDBRUCH!', cov.x, gy + 2.4, cov.z, '#cffafe', 13);
  const ratio = Math.max(0, cov.hp / cov.maxHp);
  cov.mesh.scale.y = 0.35 + ratio * 0.65;
  cov.mesh.position.y = gy + (cov.h * cov.mesh.scale.y) / 2;
  if (cov.hp <= 0) {
    cov.alive = false; cov.mesh.visible = false;
    sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.55);
    spawnBurst(cov.x, gy + 1.0, cov.z, 0x64748b, 18, 7.5, 0.65, 3.8);
    spawnFct('ZERTRÜMMERT!', cov.x, gy + 2.2, cov.z, '#cbd5e1', 15);
  }
}

export function triggerTransformer(tf, isMind = false) {
  if (!tf.alive || tf.cooldown > 0) return;
  const gy = tf.y || getCityGroundY(tf.x, tf.z);
  tf.cooldown = 3.2; state.player.stats.env++; sfx.electric();
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
  spawnFct(isMind ? 'ÜBERLADUNG!' : 'FUNKEN-BLITZ!', tf.x, gy + 2.9, tf.z, '#fbbf24', 15);
  spawnBurst(tf.x, gy + 1.8, tf.z, 0xfbbf24, 16, 8, 0.45);
  let bestTarget = null, bestD = 14;
  state.enemies.forEach(en => { const d = Math.hypot(en.x - tf.x, en.z - tf.z); if (d < bestD) { bestD = d; bestTarget = en; } });
  state.puddles.forEach(p => {
    if (Math.hypot(p.x - tf.x, p.z - tf.z) < 16) {
      spawnArcLine(tf.x, gy + 2.1, tf.z, p.x, (p.y || gy) + 0.25, p.z, 0xfbbf24, 0.3);
      triggerPuddleInteraction(p, 'electric');
    }
  });
  if (bestTarget) {
    const ey = getCityGroundY(bestTarget.x, bestTarget.z);
    spawnArcLine(tf.x, gy + 2.1, tf.z, bestTarget.x, ey + 1.2, bestTarget.z, 0xfbbf24, 0.32);
    damageEnemy(bestTarget, isMind ? 46 : 28, 'electric', 0, 0, true, 'ÜBERLADUNG!');
    bestTarget.lagTimer = Math.max(bestTarget.lagTimer, 0.7);
  }
}

export function createEnemy(type, x, z, isEcho = false, customHp = null) {
  const cfg = {
    dummy:      { hp: 500, spd: 0,   col: 0x64748b, acc: 0x94a3b8, dmg: 0,  cd: 99,  shield: false },
    armorDummy: { hp: 500, spd: 0,   col: 0x38bdf8, acc: 0x7dd3fc, dmg: 0,  cd: 99,  shield: true },
    breaker:    { hp: 220, spd: 3.3, col: 0xf43f5e, acc: 0xfb7185, dmg: 18, cd: 2.3, shield: true },
    fluid:      { hp: 150, spd: 4.0, col: 0x0ea5e9, acc: 0x22d3ee, dmg: 14, cd: 2.5, shield: false },
    ghost:      { hp: 160, spd: 4.6, col: 0xa855f7, acc: 0xe879f9, dmg: 13, cd: 2.4, shield: false },
    boss:       { hp: 680, spd: 3.8, col: 0xf59e0b, acc: 0xef4444, dmg: 24, cd: 1.9, shield: true }
  }[type];

  const maxHp = customHp || (isEcho ? 60 : cfg.hp);
  const model = buildCharacterMesh({ colorHex: cfg.col, accentHex: cfg.acc, armorColor: isEcho ? 0x3b0764 : 0x1f2937 }, true, type);
  if (isEcho) {
    model.group.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } });
  }
  const ey = getCityGroundY(x, z);
  model.group.position.set(x, ey, z);
  dynamicGroup.add(model.group);

  const tele = new THREE.Mesh(
    type === 'fluid' || type === 'ghost' ? new THREE.PlaneGeometry(0.9, 6.2) : new THREE.RingGeometry(0.3, 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
  );
  tele.rotation.x = -Math.PI / 2; tele.position.set(x, ey + 0.08, z);
  dynamicGroup.add(tele);

  const barW = type === 'boss' ? 2.2 : 1.65;
  const hpBarBg = new THREE.Mesh(new THREE.PlaneGeometry(barW, 0.22), new THREE.MeshBasicMaterial({ color: cfg.shield ? 0x0ea5e9 : 0x0f172a, side: THREE.DoubleSide }));
  hpBarBg.position.set(0, type === 'boss' ? 3.55 : 2.75, 0);
  model.group.add(hpBarBg);
  const hpInner = new THREE.Mesh(new THREE.PlaneGeometry(barW - 0.08, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
  hpInner.position.set(0, 0, 0.005); hpBarBg.add(hpInner);
  const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(barW - 0.10, 0.12), new THREE.MeshBasicMaterial({ color: isEcho ? 0xc084fc : 0xf43f5e, side: THREE.DoubleSide }));
  hpBar.position.set(0, 0, 0.01); hpBarBg.add(hpBar);

  const en = {
    type, x, z, r: type === 'boss' ? 0.95 : 0.7,
    hp: maxHp, maxHp, spd: cfg.spd, dmg: cfg.dmg, cd: cfg.cd,
    atkTimer: 0.9 + Math.random() * 0.8, windupTimer: 0, windupMax: 0.58,
    lagTimer: 0, hurtFlash: 0, animTime: 0, shieldActive: cfg.shield, isEcho, revealedTimer: 0,
    angle: 0, model, tele, hpBar, hpBarBg
  };
  resolveEntityCollisions(en);
  en.model.group.position.set(en.x, getCityGroundY(en.x, en.z), en.z);
  state.enemies.push(en);
  return en;
}

// Berechnet freie Spawn-Position innerhalb der aktiven Arena (gegenüber vom Spieler)
function getSafeSpawn(arena, dx, dz) {
  let sx = arena.x + dx;
  let sz = arena.z + dz;
  if (!arena.isBridge) {
    const dist = Math.hypot(sx - arena.x, sz - arena.z);
    const maxR = Math.max(2.5, arena.r - 1.8);
    if (dist > maxR) {
      sx = arena.x + ((sx - arena.x) / dist) * maxR;
      sz = arena.z + ((sz - arena.z) / dist) * maxR;
    }
  } else {
    sx = Math.max(arena.x - arena.halfX + 2, Math.min(arena.x + arena.halfX - 2, sx));
    sz = Math.max(arena.z - arena.halfZ + 1.2, Math.min(arena.z + arena.halfZ - 1.2, sz));
  }
  if (isPointInBuilding(sx, sz, 1.0)) {
    sx = arena.x;
    sz = arena.z;
  }
  return { x: sx, z: sz };
}

export function spawnWave(w) {
  const arena = state.cityRoute[state.cityIndex] || { x: 0, z: 0, r: 12, isBridge: false, halfX: 12, halfZ: 12 };

  if (state.gameMode === 'train') {
    const p1 = getSafeSpawn(arena, -4.5, -4.0);
    const p2 = getSafeSpawn(arena, 4.5, -4.0);
    const p3 = getSafeSpawn(arena, 0, -6.5);
    createEnemy('dummy', p1.x, p1.z, false, 500);
    createEnemy('armorDummy', p2.x, p2.z, false, 500);
    createEnemy('breaker', p3.x, p3.z, false, 240);
    return;
  }

  // Gegner auf der gegenüberliegenden Seite der Arena vom Spieler aus spawnen
  const { player } = state;
  let oppAngle = Math.atan2(arena.z - player.z, arena.x - player.x);
  if (!Number.isFinite(oppAngle)) oppAngle = -Math.PI / 2;
  const distScale = Math.min(7.5, arena.r * 0.56);

  const mkPos = (angleOffset, mult = 1.0) => {
    const a = oppAngle + angleOffset;
    return getSafeSpawn(arena, Math.cos(a) * distScale * mult, Math.sin(a) * distScale * mult);
  };

  if (w === 1) {
    const p1 = mkPos(-0.5, 1.0), p2 = mkPos(0.5, 1.0);
    createEnemy('breaker', p1.x, p1.z, false, 190);
    createEnemy('breaker', p2.x, p2.z, false, 190);
  } else if (w === 2) {
    const p1 = mkPos(0, 0.9), p2 = mkPos(-0.75, 1.05), p3 = mkPos(0.75, 1.05);
    createEnemy('breaker', p1.x, p1.z, false, 220);
    createEnemy('fluid', p2.x, p2.z, false, 150);
    createEnemy('fluid', p3.x, p3.z, false, 150);
  } else if (w === 3) {
    const p1 = mkPos(0, 0.85), p2 = mkPos(-0.7, 1.0), p3 = mkPos(0.7, 1.0), p4 = mkPos(0, 1.15);
    createEnemy('ghost', p1.x, p1.z, false, 160);
    createEnemy('ghost', p2.x, p2.z, true, 60);
    createEnemy('ghost', p3.x, p3.z, true, 60);
    createEnemy('breaker', p4.x, p4.z, false, 240);
  } else {
    // Endkampf auf der Hochbrücke! Boss steht westlich (höher auf der Brücke)
    const pb = getSafeSpawn(arena, -13.5, 0);
    const pf1 = getSafeSpawn(arena, -7.5, -2.5);
    const pf2 = getSafeSpawn(arena, -7.5, 2.5);
    createEnemy('boss', pb.x, pb.z, false, 680);
    createEnemy('fluid', pf1.x, pf1.z, false, 150);
    createEnemy('fluid', pf2.x, pf2.z, false, 150);
  }
}

export function damageEnemy(en, dmg, kind = 'normal', kbX = 0, kbZ = 0, isBonus = false, bonusLabel = '') {
  if (en.hp <= 0) return;
  const { player } = state;
  let finalDmg = dmg;
  let bonus = isBonus;
  let label = bonusLabel;

  if (en.shieldActive && kind === 'frost') {
    finalDmg *= 1.55; bonus = true; label = 'SPRÖDBRUCH!';
  }

  en.hp -= finalDmg;
  en.hurtFlash = 0.12;
  if (en.type !== 'dummy' && en.type !== 'armorDummy') {
    en.x += kbX * 0.2; en.z += kbZ * 0.2;
  }

  const ey = getCityGroundY(en.x, en.z);
  const dmgInt = Math.max(1, Math.round(finalDmg));
  const colMap = { frost: '#cffafe', fire: '#fb923c', electric: '#fbbf24', mind: '#c084fc', water: '#22d3ee', bio: '#34d399', normal: '#f8fafc' };
  const dmgColor = colMap[kind] || (player.stance === 2 ? '#fb923c' : '#f8fafc');
  spawnFct(`-${dmgInt}${label ? ' ' + label : ''}`, en.x, ey + 2.4, en.z, dmgColor, bonus ? 18 : 15);

  state.lastHitVal = dmgInt;
  state.dmgEvents.push({ t: performance.now(), v: dmgInt });
  addResonanz(6, () => openPragungModal(true, null), spawnBurst);

  sfx.hit();
  spawnBurst(en.x, ey + 1.2, en.z, en.isEcho ? 0xc084fc : 0xf43f5e, 6, 4.5, 0.28);

  if (en.hp <= 0) {
    player.stats.kills++;
    addResonanz(28, () => openPragungModal(true, null), spawnBurst);
    spawnBurst(en.x, ey + 1.2, en.z, en.isEcho ? 0xc084fc : 0xf97316, 16, 6.8, 0.5, 3);
    dynamicGroup.remove(en.model.group);
    dynamicGroup.remove(en.tele);
    state.enemies.splice(state.enemies.indexOf(en), 1);

    if (state.gameMode === 'train' && state.enemies.length === 0) {
      setTimeout(() => { if (state.gameState === 'playing') spawnWave(1); }, 1000);
    } else if (state.gameMode === 'run' && state.enemies.length === 0 && state.arenaPhase === 'combat') {
      if (state.wave >= MAX_WAVES) {
        showEndScreen(true);
      } else if (state.wave === 1) {
        setPlayerStage(2, true, spawnBurst);
        player.hp = Math.min(player.maxHp, player.hp + 25);
        player.pool = player.maxPool;
        if (onOpenArenaCallback) onOpenArenaCallback();
      } else if (state.wave === 2) {
        setPlayerStage(3, true, spawnBurst);
        openPragungModal(false, () => { if (onOpenArenaCallback) onOpenArenaCallback(); });
      } else if (state.wave === 3) {
        setPlayerStage(4, true, spawnBurst);
        openPragungModal(false, () => { if (onOpenArenaCallback) onOpenArenaCallback(); });
      }
    }
  }
}

export function damagePlayer(dmg, skipParry = false) {
  const { player } = state;
  const py = getCityGroundY(player.x, player.z);
  if (player.dashTimer > 0.05) return;
  if (!skipParry && player.parryWindow > 0 && player.stance === 0) {
    player.stats.parries++; player.parryWindow = 0;
    player.pool = Math.min(player.maxPool, player.pool + player.mods.parryBonus);
    addResonanz(14, () => openPragungModal(true, null), spawnBurst);
    state.hitstopTimer = 0.065;
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.65);
    sfx.parry();
    spawnFct(`PARADE! +${player.mods.parryBonus}%`, player.x, py + 2.8, player.z, '#38bdf8', 17);
    spawnBurst(player.x, py + 1.2, player.z, 0x38bdf8, 16, 7.5, 0.42, 2.5);
    return;
  }
  const mult = player.postDashVuln > 0 ? 1.2 : 1.0;
  player.hp = Math.max(0, player.hp - dmg * mult);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.35);
  sfx.hit();
  spawnFct(`-${Math.round(dmg * mult)}`, player.x, py + 2.5, player.z, '#f87171', 15);
  if (player.hp <= 0) {
    if (state.gameMode === 'train') {
      player.hp = player.maxHp;
      spawnFct('AUTO-HEILUNG', player.x, py + 2.7, player.z, '#34d399', 14);
    } else {
      showEndScreen(false);
    }
  }
}

function consumePool(amount) {
  const { player } = state;
  const stageCostMult = player.stage === 1 ? 1.35 : (player.stage === 4 ? 0.75 : 1.0);
  const cost = amount * stageCostMult * player.mods.costMult * (player.stance === 2 ? player.mods.ventMult : 1.0);
  if (player.pool < cost * 0.4 && player.pool < 2) return false;
  player.pool = Math.max(0, player.pool - cost);
  return true;
}

export function doLmbAttack() {
  const { player, currentEval } = state;
  if (state.gameState !== 'playing' || player.attackCd > 0 || player.stanceLock > 0) return;
  sfx.init();
  const py = getCityGroundY(player.x, player.z);
  const dirX = Math.sin(player.angle), dirZ = Math.cos(player.angle);
  const weakFallback = player.pool < 4;
  if (!weakFallback) consumePool(player.stance === 2 ? 9 : 5);
  player.attackCd = weakFallback ? 0.38 : (player.stance === 2 ? 0.30 : 0.24);
  player.model.armR.rotation.x = -1.25;
  flashActionEl('actLmb');

  if (player.stance === 0) player.parryWindow = 0.28 * player.mods.blockMult;

  const stageDmgMult = player.stage === 1 ? 0.78 : player.stage === 2 ? 1.0 : player.stage === 3 ? 1.15 : 1.30;
  const stageRangeMult = player.stage === 1 ? 0.80 : player.stage === 4 ? 1.15 : 1.0;
  const baseRange = (player.stance === 2 ? 4.3 : 3.3) * stageRangeMult * player.mods.rangeMult;
  const baseDmg = (weakFallback ? 9 : (player.stance === 0 ? 18 : player.stance === 1 ? 23 : 28)) * stageDmgMult * player.mods.damageMult;
  const elem = currentEval.t1.elem;

  if (elem === 'fire') {
    sfx.fire();
    spawnBurst(player.x + dirX * 1.9, py + 1.1, player.z + dirZ * 1.9, player.stance === 2 ? currentEval.accentHex : currentEval.colorHex, 10, 4.8, 0.28, 1.2);
    if (player.stance === 2) spawnDecal(player.x + dirX * 2.1, player.z + dirZ * 2.1, 1.1, 0xea580c, 1.4);
  } else if (elem === 'water') {
    sfx.water(); spawnBurst(player.x + dirX * 2.2, py + 1.1, player.z + dirZ * 2.2, currentEval.accentHex, 10, 5.2, 0.28, 1.0);
  } else if (elem === 'mind' || elem === 'electric') {
    sfx.electric();
    const ty = getCityGroundY(player.x + dirX * baseRange, player.z + dirZ * baseRange);
    spawnArcLine(player.x, py + 1.2, player.z, player.x + dirX * baseRange, ty + 1.2, player.z + dirZ * baseRange, currentEval.colorHex, 0.16);
  } else if (elem === 'frost') {
    sfx.ice(); spawnBurst(player.x + dirX * 1.9, py + 1.1, player.z + dirZ * 1.9, currentEval.colorHex, 11, 4.8, 0.3, 1.2);
  } else {
    sfx.hit(); spawnBurst(player.x + dirX * 1.8, py + 1.1, player.z + dirZ * 1.8, currentEval.colorHex, 9, 5.2, 0.24, 1.3);
  }

  const hasRing = player.runMarks.chest === 'ring';
  if (hasRing) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 3.6, 24), new THREE.MeshBasicMaterial({ color: currentEval.colorHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(player.x, py + 0.18, player.z);
    dynamicGroup.add(ring); setTimeout(() => dynamicGroup.remove(ring), 170);
  }

  const hitCos = hasRing ? -1 : (player.stance === 2 ? 0.30 : 0.52);
  const hitEnemies = [];
  state.enemies.forEach(en => {
    const dx = en.x - player.x, dz = en.z - player.z, d = Math.hypot(dx, dz);
    if (d <= baseRange + en.r && (dx * dirX + dz * dirZ) / (d || 1) >= hitCos) {
      const ey = getCityGroundY(en.x, en.z);
      if (currentEval.raw.archetype === 'mind' && en.shieldActive && en.lagTimer <= 0 && en.windupTimer <= 0) {
        sfx.ping();
        spawnFct('ABGEPRALLT!', en.x, ey + 2.7, en.z, '#94a3b8', 13);
        spawnBurst(en.x, ey + 1.2, en.z, 0xe2e8f0, 5, 4, 0.2);
        return;
      }
      if (currentEval.raw.archetype === 'mind') {
        en.lagTimer = 0.55;
        spawnFct('LAG 0,5s!', en.x, ey + 2.9, en.z, '#c084fc', 14);
      }
      hitEnemies.push(en);
      const dmgKind = (elem === 'frost' || currentEval.raw.path === 1) ? 'frost' : (elem === 'fire' && player.stance === 2 ? 'fire' : elem);
      const kb = (elem === 'water' || player.runMarks.arms === 'riss' ? 6.5 : 3.0) * player.mods.kbMult;
      damageEnemy(en, baseDmg, dmgKind, dirX * kb, dirZ * kb, false);
    }
  });

  if (player.runMarks.arms === 'lichtenberg' && hitEnemies.length > 0) {
    const src = hitEnemies[0];
    const sy = getCityGroundY(src.x, src.z);
    state.enemies.forEach(other => {
      if (other !== src && Math.hypot(other.x - src.x, other.z - src.z) < 6.5) {
        const oy = getCityGroundY(other.x, other.z);
        spawnArcLine(src.x, sy + 1.2, src.z, other.x, oy + 1.2, other.z, currentEval.colorHex, 0.2);
        damageEnemy(other, baseDmg * 0.55, 'electric', 0, 0, false);
      }
    });
  }

  state.covers.forEach(c => {
    if (!c.alive) return;
    const dx = c.x - player.x, dz = c.z - player.z, d = Math.hypot(dx, dz);
    if (d <= baseRange + Math.max(c.w, c.d) * 0.55 && (dx * dirX + dz * dirZ) / (d || 1) >= 0.4) {
      damageCover(c, baseDmg, currentEval.raw.path === 1 || elem === 'frost');
    }
  });
  state.puddles.forEach(p => {
    if (Math.hypot(player.x + dirX * 2.1 - p.x, player.z + dirZ * 2.1 - p.z) < p.r) {
      if (elem === 'fire' && player.stance === 2) triggerPuddleInteraction(p, 'fire');
      if (elem === 'frost') triggerPuddleInteraction(p, 'frost');
      if (elem === 'electric' || currentEval.raw.archetype === 'mind') triggerPuddleInteraction(p, 'mind');
    }
  });
  state.transformers.forEach(tf => {
    if (Math.hypot(tf.x - (player.x + dirX * 2.0), tf.z - (player.z + dirZ * 2.0)) < 2.3) {
      triggerTransformer(tf, currentEval.raw.archetype === 'mind');
    }
  });
}

export function doRmbConstruct() {
  const { player, currentEval } = state;
  if (state.gameState !== 'playing' || player.rmbCd > 0) return;
  const py = getCityGroundY(player.x, player.z);
  if (player.stage < 2) {
    sfx.ping();
    spawnFct('🔒 FREISCHALTUNG AB STUFE 2!', player.x, py + 2.6, player.z, '#fbbf24', 13);
    return;
  }
  sfx.init();
  if (!consumePool(14)) { spawnFct('LEER!', player.x, py + 2.3, player.z, '#f87171', 13); return; }
  player.rmbCd = 0.42; flashActionEl('actRmb');
  const dirX = Math.sin(player.angle), dirZ = Math.cos(player.angle);

  if (currentEval.rmbKind === 'prism') {
    const myPrisms = state.constructs.filter(c => c.kind === 'prism');
    if (myPrisms.length >= 3) {
      const old = myPrisms[0]; dynamicGroup.remove(old.mesh);
      state.constructs.splice(state.constructs.indexOf(old), 1);
    }
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
    m.position.set(player.x + dirX * 1.1, py + 1.25, player.z + dirZ * 1.1); dynamicGroup.add(m);
    state.constructs.push({ kind: 'prism', mesh: m, x: m.position.x, z: m.position.z, yOff: 1.25, vx: dirX * 18, vz: dirZ * 18, stuck: false, life: 12, returning: false });
    sfx.electric();
  } else if (currentEval.rmbKind === 'anchor') {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: currentEval.accentHex, transparent: true, opacity: 0.85 }));
    m.rotation.x = Math.PI / 2; m.position.set(player.x + dirX * 1.1, py + 0.14, player.z + dirZ * 1.1); dynamicGroup.add(m);
    state.constructs.push({ kind: 'anchor', mesh: m, x: m.position.x, z: m.position.z, yOff: 0.14, vx: dirX * 16, vz: dirZ * 16, stuck: false, life: 9, returning: false });
    sfx.water();
  } else if (currentEval.rmbKind === 'cluster') {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: currentEval.colorHex, metalness: 0.95, roughness: 0.15 }));
    m.position.set(player.x + dirX * 1.0, py + 0.9, player.z + dirZ * 1.0); dynamicGroup.add(m);
    state.constructs.push({ kind: 'cluster', mesh: m, x: m.position.x, z: m.position.z, yOff: 0.9, vx: dirX * 17, vz: dirZ * 17, stuck: false, life: 10, returning: false });
    sfx.hit();
  } else if (currentEval.rmbKind === 'fan') {
    sfx.ice();
    [-0.26, 0, 0.26].forEach(offset => {
      const ang = player.angle + offset;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 4), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
      m.rotation.x = Math.PI / 2; m.position.set(player.x + Math.sin(ang) * 1.0, py + 1.1, player.z + Math.cos(ang) * 1.0); dynamicGroup.add(m);
      state.projectiles.push({ fromPlayer: true, kind: currentEval.t1.elem, mesh: m, x: m.position.x, z: m.position.z, vx: Math.sin(ang) * 20, vz: Math.cos(ang) * 20, dmg: 16 * player.mods.damageMult, life: 1.15 });
    });
  } else {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.0, 4), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
    m.rotation.x = Math.PI / 2; m.rotation.z = player.angle;
    m.position.set(player.x + dirX * 1.0, py + 1.1, player.z + dirZ * 1.0); dynamicGroup.add(m);
    state.constructs.push({ kind: 'dagger', mesh: m, x: m.position.x, z: m.position.z, yOff: 1.1, vx: dirX * 22, vz: dirZ * 22, stuck: false, life: 8, returning: false });
    sfx.fire();
  }
}

export function doRecycle() {
  const { player } = state;
  if (state.gameState !== 'playing') return;
  const py = getCityGroundY(player.x, player.z);
  if (player.stage < 2) {
    sfx.ping();
    spawnFct('🔒 RECYCLING AB STUFE 2!', player.x, py + 2.6, player.z, '#fbbf24', 13);
    return;
  }
  const active = state.constructs.filter(c => !c.returning);
  if (active.length === 0) return;
  sfx.init(); sfx.snap(); flashActionEl('actRec');
  player.stats.recycles++;
  active.forEach(c => { c.returning = true; c.stuck = false; });
  spawnFct('RECYCLING!', player.x, py + 2.5, player.z, '#38bdf8', 13);
}

export function doDash() {
  const { player, currentEval, keys, joyMove } = state;
  if (state.gameState !== 'playing' || player.dashCd > 0) return;
  sfx.init();
  if (!consumePool(11)) return;
  player.stats.dashes++; flashActionEl('actDash');

  let mx = joyMove.active ? joyMove.dx : ((keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0));
  let mz = joyMove.active ? joyMove.dy : ((keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0));
  if (Math.hypot(mx, mz) < 0.1) { mx = Math.sin(player.angle); mz = Math.cos(player.angle); }
  else { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }

  let puddleBoost = 1.0;
  state.puddles.forEach(p => { if (Math.hypot(player.x - p.x, player.z - p.z) < p.r && currentEval.t1.elem === 'water') puddleBoost = 1.35; });
  const spd = 22 * puddleBoost;
  player.dashVx = mx * spd; player.dashVz = mz * spd;
  player.dashTimer = 0.22;
  player.dashCd = (player.stage === 4 ? 0.55 : 0.72) * player.mods.dashCdMult;
  if (player.mods.vulnAfterDash) player.postDashVuln = 0.75;
  player.model.bootMat.opacity = 0.95;

  const py = getCityGroundY(player.x, player.z);
  if (currentEval.t1.elem === 'fire') { sfx.fire(); spawnBurst(player.x, py + 0.2, player.z, 0xfb923c, 12, 4.2, 0.35, 1.5); spawnDecal(player.x, player.z, 0.9, 0xea580c, 1.6); }
  else if (currentEval.t1.elem === 'frost') { sfx.ice(); spawnBurst(player.x, py + 0.2, player.z, 0xcffafe, 10, 4, 0.35, 1.2); spawnDecal(player.x, player.z, 0.85, 0xbae6fd, 1.6); }
  else { spawnBurst(player.x, py + 0.2, player.z, currentEval.colorHex, 9, 4, 0.3, 1.0); }
}

export function setStance(s) {
  const { player } = state;
  if (player.stance !== s) {
    const baseDelay = player.stage === 1 ? 0.45 : player.stage === 2 ? 0.20 : player.stage === 3 ? 0.12 : 0.0;
    player.stanceLock = Math.max(0, baseDelay + player.mods.stanceDelayAdd);
  }
  player.stance = s;
  document.querySelectorAll('.mode-pill').forEach(p => p.classList.toggle('active', Number(p.dataset.stance) === s));
  const mb = document.getElementById('mobStanceBtn');
  mb.textContent = s === 0 ? 'KERN' : s === 1 ? 'BAL' : 'ÜBZ';
  mb.className = `px-3.5 py-1.5 rounded-full text-xs font-black border-2 text-white shadow-lg touch-area ${s === 0 ? 'bg-sky-500/35 border-sky-400' : s === 1 ? 'bg-amber-500/30 border-amber-400' : 'bg-orange-500/35 border-orange-400'}`;
  updateWeaponVisual();
  sfx.ui();
}

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const mouseVec2 = new THREE.Vector2();
const aimVec3 = new THREE.Vector3();

export function updateCombatStep(dt) {
  const { player, currentEval, keys, joyMove, joyAim } = state;
  const curPy = getCityGroundY(player.x, player.z);

  player.pool = Math.min(player.maxPool, player.pool + currentEval.regen * dt);
  if (player.attackCd > 0) player.attackCd -= dt;
  if (player.rmbCd > 0) player.rmbCd -= dt;
  if (player.dashCd > 0) player.dashCd -= dt;
  if (player.parryWindow > 0) player.parryWindow -= dt;
  if (player.stanceLock > 0) player.stanceLock -= dt;
  if (player.postDashVuln > 0) player.postDashVuln -= dt;

  // Stage 1 raw leaking sparks & Stage 4 Symbiose trail
  player.sparkTimer -= dt;
  if (player.sparkTimer <= 0) {
    if (player.stage === 1) {
      player.sparkTimer = 0.16;
      spawnBurst(player.x + (Math.random() - 0.5) * 0.8, curPy + 1.2, player.z + (Math.random() - 0.5) * 0.8, currentEval.colorHex, 2, 2.2, 0.25, 1.2);
    } else if (player.stage === 4) {
      player.sparkTimer = 0.08;
      player.model.symbioseAura.rotation.z += 0.15;
      if (Math.hypot(player.vx, player.vz) > 1.5) spawnBurst(player.x, curPy + 0.4, player.z, currentEval.colorHex, 1, 1.2, 0.3, 0.4);
    }
  }

  // Aim (Ebene dynamisch auf aktuelle Bodenhöhe inkl. Hochbrücke anpassen)
  if (state.deviceMode === 'desktop') {
    groundPlane.constant = -curPy;
    mouseVec2.set(state.mouseNdc.x, state.mouseNdc.y);
    raycaster.setFromCamera(mouseVec2, camera);
    if (raycaster.ray.intersectPlane(groundPlane, aimVec3)) {
      state.aimWorld.x = aimVec3.x; state.aimWorld.y = curPy; state.aimWorld.z = aimVec3.z;
      player.angle = Math.atan2(aimVec3.x - player.x, aimVec3.z - player.z);
    }
  } else if (joyAim.active && Math.hypot(joyAim.dx, joyAim.dy) > 0.15) {
    player.angle = Math.atan2(joyAim.dx, joyAim.dy);
    doLmbAttack();
  }

  // Movement (leichter Sprint-Bonus während der Reise zur nächsten Arena)
  let mx = 0, mz = 0;
  if (state.deviceMode === 'mobile' && joyMove.active) { mx = joyMove.dx; mz = joyMove.dy; }
  else {
    if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  }

  const travelBoost = state.arenaPhase === 'travel' ? 1.38 : 1.0;
  if (player.dashTimer > 0) {
    player.dashTimer -= dt; player.vx = player.dashVx; player.vz = player.dashVz;
  } else if (Math.hypot(mx, mz) > 0.08) {
    const l = Math.hypot(mx, mz), sp = currentEval.speed * travelBoost * (player.stance === 0 ? 0.92 : 1.0);
    player.vx = (mx / l) * sp; player.vz = (mz / l) * sp;
    player.animTime += dt * (state.arenaPhase === 'travel' ? 14 : 11);
    player.model.legL.rotation.x = Math.sin(player.animTime) * 0.55;
    player.model.legR.rotation.x = -Math.sin(player.animTime) * 0.55;
  } else {
    player.vx *= 0.72; player.vz *= 0.72;
    player.model.legL.rotation.x *= 0.8; player.model.legR.rotation.x *= 0.8;
  }

  player.model.armR.rotation.x += (0 - player.model.armR.rotation.x) * Math.min(1, dt * 12);
  player.model.bootMat.opacity += (0.28 - player.model.bootMat.opacity) * Math.min(1, dt * 6);
  player.x += player.vx * dt; player.z += player.vz * dt;
  resolveEntityCollisions(player);

  const py = getCityGroundY(player.x, player.z);
  playerGroup.position.set(player.x, py, player.z);
  playerGroup.rotation.y = player.angle;
  const ax = player.x + Math.sin(player.angle) * 2.1;
  const az = player.z + Math.cos(player.angle) * 2.1;
  aimGroup.position.set(ax, getCityGroundY(ax, az), az);
  aimGroup.rotation.y = player.angle;

  // Puddles
  state.puddles.forEach(p => {
    if (p.electricCd > 0) p.electricCd -= dt;
    if (p.electricTimer > 0) p.electricTimer -= dt;
    if (p.frozenTimer > 0) { p.frozenTimer -= dt; p.mat.color.setHex(0xbae6fd); p.mat.emissive.setHex(0x38bdf8); }
    else if (p.electricTimer > 0) { p.mat.color.setHex(0x6b21a8); p.mat.emissive.setHex(0xa855f7); }
    else { p.mat.color.setHex(0x0c4a6e); p.mat.emissive.setHex(0x082f49); }
  });

  // Constructs & Faden-Spannung
  state.tetherLines.forEach(l => scene.remove(l));
  state.tetherLines = [];
  for (let i = state.constructs.length - 1; i >= 0; i--) {
    const c = state.constructs[i]; c.life -= dt;
    if (c.kind === 'prism') c.mesh.rotation.y += dt * 3;
    if (c.kind === 'cluster') c.mesh.rotation.z += dt * 6;
    if (c.returning) {
      const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz) || 1;
      c.x += (dx / d) * 28 * dt; c.z += (dz / d) * 28 * dt;
      c.mesh.position.set(c.x, getCityGroundY(c.x, c.z) + (c.yOff || 1.0), c.z);
      state.enemies.forEach(en => {
        if (Math.hypot(en.x - c.x, en.z - c.z) < en.r + 0.85) {
          damageEnemy(en, (c.kind === 'cluster' ? 32 : 18) * player.mods.damageMult, c.kind === 'cluster' ? 'electric' : 'normal', 0, 0, true, c.kind === 'cluster' ? 'KIPP-PUNKT!' : '');
          if (c.kind === 'cluster') state.hitstopTimer = 0.045;
        }
      });
      if (d < 1.1) { player.pool = Math.min(player.maxPool, player.pool + 12); dynamicGroup.remove(c.mesh); state.constructs.splice(i, 1); continue; }
    } else if (!c.stuck) {
      c.x += c.vx * dt; c.z += c.vz * dt;
      c.mesh.position.set(c.x, getCityGroundY(c.x, c.z) + (c.yOff || 1.0), c.z);
      if (pointInCover(c.x, c.z, 0.25) || isPointInBuilding(c.x, c.z, 0.25)) { c.stuck = true; c.vx = 0; c.vz = 0; }
      if (c.kind === 'prism' || c.kind === 'anchor' || c.kind === 'cluster') { c.vx *= 0.92; c.vz *= 0.92; if (Math.hypot(c.vx, c.vz) < 1.2) c.stuck = true; }
    }
    if (c.kind === 'prism') {
      const dist = Math.hypot(player.x - c.x, player.z - c.z), tense = dist > 11.5;
      if (tense) player.pool = Math.max(0, player.pool - (dist - 11.5) * 1.45 * dt);
      const cy = getCityGroundY(c.x, c.z);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(player.x, py + 1.25, player.z), new THREE.Vector3(c.x, cy + 1.25, c.z)]),
        new THREE.LineBasicMaterial({ color: tense ? 0xef4444 : 0xfbbf24 })
      );
      scene.add(line); state.tetherLines.push(line);
    }
    if (c.life <= 0) { dynamicGroup.remove(c.mesh); state.constructs.splice(i, 1); }
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i]; p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt;
    const pgy = getCityGroundY(p.x, p.z);
    p.mesh.position.set(p.x, pgy + 1.05, p.z);
    const hitCov = pointInCover(p.x, p.z, 0.15);
    if (hitCov) { damageCover(hitCov, p.dmg, p.kind === 'frost'); dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); continue; }
    if (isPointInBuilding(p.x, p.z, 0.15)) { spawnBurst(p.x, pgy + 1.0, p.z, 0x94a3b8, 4, 3.5, 0.22); dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); continue; }
    if (p.fromPlayer) {
      state.puddles.forEach(pd => { if (p.kind === 'frost' && Math.hypot(p.x - pd.x, p.z - pd.z) < pd.r) triggerPuddleInteraction(pd, 'frost'); });
      let hitEn = false;
      for (const en of state.enemies) {
        if (Math.hypot(en.x - p.x, en.z - p.z) < en.r + 0.4) { damageEnemy(en, p.dmg, p.kind); hitEn = true; break; }
      }
      if (hitEn || p.life <= 0) { dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
    } else {
      if (Math.hypot(player.x - p.x, player.z - p.z) < player.r + 0.4) { damagePlayer(p.dmg); dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
      else if (p.life <= 0) { dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
    }
  }

  // Enemies
  state.enemies.forEach(en => {
    en.hpBar.scale.x = Math.max(0.01, en.hp / en.maxHp);
    en.hpBarBg.lookAt(camera.position);
    if (en.hurtFlash > 0) { en.hurtFlash -= dt; en.model.torsoMat.emissive.setHex(0xffffff); en.model.torsoMat.emissiveIntensity = 0.7; }
    else { en.model.torsoMat.emissive.setHex(0x000000); en.model.torsoMat.emissiveIntensity = 0; }
    if (en.type === 'dummy' || en.type === 'armorDummy') return;
    if (en.lagTimer > 0) { en.lagTimer -= dt; en.tele.material.opacity = 0; return; }

    let slowMult = 1.0;
    state.puddles.forEach(p => { if (p.frozenTimer > 0 && Math.hypot(en.x - p.x, en.z - p.z) < p.r) slowMult = 0.45; });
    const dx = player.x - en.x, dz = player.z - en.z, d = Math.hypot(dx, dz) || 1;
    en.angle = Math.atan2(dx, dz);

    const ey = getCityGroundY(en.x, en.z);
    if (en.windupTimer > 0) {
      en.windupTimer -= dt; en.tele.position.set(en.x, ey + 0.08, en.z);
      if (en.type === 'fluid' || en.type === 'ghost') {
        en.tele.rotation.z = -en.angle; en.tele.position.x = en.x + Math.sin(en.angle) * 3.1; en.tele.position.z = en.z + Math.cos(en.angle) * 3.1;
      }
      en.tele.material.opacity = 0.25 + (1 - en.windupTimer / en.windupMax) * 0.55;
      if (en.windupTimer <= 0) {
        en.tele.material.opacity = 0;
        if (en.type === 'fluid' || en.type === 'ghost') {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: en.type === 'ghost' ? 0xc084fc : 0x22d3ee }));
          m.position.set(en.x, ey + 1.05, en.z); dynamicGroup.add(m);
          state.projectiles.push({ fromPlayer: false, kind: en.type, mesh: m, x: en.x, z: en.z, vx: Math.sin(en.angle) * 14, vz: Math.cos(en.angle) * 14, dmg: en.dmg, life: 1.5 });
        } else {
          spawnBurst(en.x, ey + 0.4, en.z, 0xf43f5e, 10, 5.5, 0.3, 1.2);
          if (d < 3.4) damagePlayer(en.dmg);
        }
        en.atkTimer = en.cd;
      }
    } else {
      en.tele.material.opacity = 0; en.atkTimer -= dt;
      const desiredDist = (en.type === 'fluid' || en.type === 'ghost') ? 8.0 : 2.3;
      if (d > desiredDist) {
        en.x += (dx / d) * en.spd * slowMult * dt; en.z += (dz / d) * en.spd * slowMult * dt;
        en.animTime += dt * 9;
        en.model.legL.rotation.x = Math.sin(en.animTime) * 0.45;
        en.model.legR.rotation.x = -Math.sin(en.animTime) * 0.45;
      }
      if (en.atkTimer <= 0 && d < desiredDist + 4.0) en.windupTimer = en.windupMax;
    }
    resolveEntityCollisions(en);
    en.model.group.position.set(en.x, getCityGroundY(en.x, en.z), en.z);
    en.model.group.rotation.y = en.angle;
  });

  // FX cleanup
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]; p.life -= dt; p.vy -= p.grav * dt;
    const minY = getCityGroundY(p.mesh.position.x, p.mesh.position.z) + 0.08;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y = Math.max(minY, p.mesh.position.y + p.vy * dt); p.mesh.position.z += p.vz * dt;
    p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    if (p.life <= 0) { dynamicGroup.remove(p.mesh); state.particles.splice(i, 1); }
  }
  for (let i = state.clouds.length - 1; i >= 0; i--) {
    const c = state.clouds[i]; c.life -= dt; c.mesh.position.y += dt * 0.16; c.mesh.scale.setScalar(1 + (1 - c.life / c.maxLife) * 0.35);
    if (c.life <= 0) { dynamicGroup.remove(c.mesh); state.clouds.splice(i, 1); }
  }
  for (let i = state.decals.length - 1; i >= 0; i--) {
    const dc = state.decals[i]; dc.life -= dt; dc.mesh.material.opacity = Math.max(0, (dc.life / dc.maxLife) * 0.52);
    if (dc.life <= 0) { dynamicGroup.remove(dc.mesh); state.decals.splice(i, 1); }
  }
  for (let i = state.arcLines.length - 1; i >= 0; i--) {
    state.arcLines[i].life -= dt;
    if (state.arcLines[i].life <= 0) { dynamicGroup.remove(state.arcLines[i].line); state.arcLines.splice(i, 1); }
  }
}

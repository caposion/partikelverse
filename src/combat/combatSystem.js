import { strikeAt } from '../world/animator.js';
import { pfLine, pfRing } from './particleFx.js';
import { wanted } from '../quality.js';
import { MARK_NAMES } from '../data/universeData.js';
import { getCharById } from '../data/universeData.js';
import { syncStageVisuals } from './evolution.js';
import { syncMarks } from './marks.js';
import { moveFor } from '../data/moves.js';
import { clampInside, outside } from '../world/bounds.js';
import { updateStory, spawnSpots, stageAt, gainXp, areaAt, nextDirName, isBossArea, record, packXp } from '../world/story.js';
import { save, change, die, killValue, killXp, saveRun, saveMid, wakeMarks } from '../progress.js';
import { areaStory, twistStory, gateStory, kalStory, endStory, noteStory, hideStory, clearSmallStory } from '../ui/storyUi.js';
import { bossName, bossKind, deepRule, placeOf } from '../data/storyData.js';
import { learnArea, markHabits, learned, adaptPack, describe, DEEP_FROM } from './adapt.js';
import { addRule, removeRule } from './deepRules.js';
import { makeWarden, removeWarden, armored, ARMOR } from './bossWarden.js';
import { makeNachhall, removeNachhall, nachhallModel } from './bossEcho.js';
import { TROPHIES, unlockTrophy, unlockDeep } from '../data/trophies.js';
import { BOSS_CTL } from './bosses.js';
import { buildCamp, updateCamp } from '../world/camp.js';
import { updateFragments } from '../world/fragments.js';
import { updateHazards, touchHazard } from '../world/hazards.js';
import { openRest } from '../ui/rest.js';
import { weaknessOf, weakMult, isWeakTarget, addBadge, updateBadge, STANCE_NAMES, STANCE_CSS } from './weakness.js';
import { updateFormations, FORM_TIME } from '../world/swarm.js';
import { doSymbiose, updateSymbiose, SYM_COST } from './symbiose.js';
import { launch, updateConstruct, relayHit, isBuilt } from './constructs.js';
import { updateMotes, recallMotes, flingMotes } from './motes.js';
import { MAX_WAVES, state, poolCap, constructsOn, constructTaste } from '../state.js';
import { scene, camera, dynamicGroup, playerGroup, aimGroup, aimArrow, aimLine, clearGroup, setGate } from '../world/arena3d.js';
import { dailyWave } from '../world/daily.js';
import { discover } from '../data/book.js';
import { loadArena, makeLayout } from '../world/arenaGen.js';
import { makeParticle, formOf } from '../world/particleForm.js';
import { showStageBanner, showToast } from '../ui/hud.js';
import { buildCharacterMesh, addBlob } from '../world/characterMesh.js';
import { buildEnemyBody, enemyKind } from '../world/enemyBody.js';
import { buildBoss } from '../world/bossBody.js';
import { armRaid, updateRaid } from './raid.js';
import { planSquad, updateSquad } from './squad.js';
import { sfx, spawnFct, flashActionEl, showEndScreen } from '../ui/hud.js';
import { note } from './memory.js';
import { resetSenses, updateSenses, blockHit, afterHit, afterBlock, surviveDeath, onParried, onDodged, onHeavy, onKill, enemyTime } from './senses.js';
import { chestReaction, updateInnate, resetInnate } from './innate.js';
import { openUp, takeCombo, updateCombo } from './combo.js';
import { noteAttack, noteHurt } from './report.js';
import { resetWege, updateWege, onParry, onSwing, onConstructReturn, wegeRange } from './wege.js';
import { groundY, applyHeight, coverTop } from '../world/terrain.js';
import { ranked, updateRanks, resetRanks, parriesBehind, headParry } from './rankMoves.js';
import { rankOf, signAt } from '../data/ranks.js';
import { strike as strikeArm, blockFactor, armMark, isForged } from './strikeMarks.js';
import { legsMark, ROUTES, legsType, armType, legRoute, armRoute, updateRouting, resetRouting, inSmoke, smokeWall, pullTo } from './routing.js';
import { initEnemyAI, updateEnemyAI, updateIcons, resolveHit, stun } from './ai.js';
import { elementAttack, updateEffects, dissolve, addEffect, weaponTrail, throwRing } from './effects.js';
import { BLADE, perfectOpen, raiseGuard, lowerGuard, onBlocked, counterBonus, spendCounter, showParry, showBladeParry, showBreak, showDodge, updateGuard, resetGuard } from './guard.js';
import { setPlayerStage, addResonanz, openPragungModal, updateWeaponVisual } from './evolution.js';

const THREE = window.THREE;
const shardGeo = new THREE.SphereGeometry(0.11, 8, 6);
shardGeo.userData.shared = true;

export function spawnBurst(x, y, z, color, count = 10, speed = 5.5, life = 0.42, upBoost = 2.4) {
  if (state.particles.length > 140) return;
  y += groundY(x, z);
  const ev = state.currentEval;
  const own = ev && (color === ev.colorHex || color === ev.accentHex);
  for (let i = 0; i < count; i++) {
    if (!wanted()) continue;
    if (own) {
      const n = color === ev.accentHex ? 2 : i, form = formOf(ev, n), m = makeParticle(ev, n);
      const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
      m.position.set(x, y, z); dynamicGroup.add(m);
      state.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: upBoost * (0.5 + Math.random()), vz: Math.sin(a) * sp, life, maxLife: life, grav: form.grav, grow: form.grow, spin: form.spin, alpha: m.userData.alpha });
      continue;
    }
    const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    m.scale.set(0.55, 1.5 + Math.random(), 0.55);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    m.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
    dynamicGroup.add(m);
    state.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: upBoost * (0.5 + Math.random()), vz: Math.sin(a) * sp, life, maxLife: life, grav: 9.5 });
  }
}

export function spawnArcLine(x1, y1, z1, x2, y2, z2, color = 0xa855f7, life = 0.22) {
  // In deiner Farbe ist es dein Angriff: dann fliegen deine Partikel mit
  if (state.currentEval && color === state.currentEval.colorHex) pfLine(x1, z1, x2, z2, 0.1, color, life + 0.06, (y1 + y2) / 2, false);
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
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04 + groundY(x, z), z);
  dynamicGroup.add(m);
  state.decals.push({ mesh: m, life, maxLife: life });
}

export function spawnSteamCloud(x, z, radius = 2.8) {
  state.player.stats.env++; sfx.steam();
  const r = radius * (state.player.stage === 4 ? 1.3 : 1.0);
  spawnFct('DAMPF!', x, 2.5, z, '#e2e8f0', 15);
  const g = new THREE.Group(); g.position.set(x, 0.5, z);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(r * (0.36 + Math.random() * 0.25), 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xd9cbc2, transparent: true, opacity: 0.5 })
    );
    s.position.set((Math.random() - 0.5) * r * 0.7, Math.random() * 1.1, (Math.random() - 0.5) * r * 0.7);
    g.add(s);
  }
  dynamicGroup.add(g);
  state.clouds.push({ x, z, r, mesh: g, life: state.player.stage === 4 ? 6.0 : 4.5, maxLife: 4.5 });
  state.enemies.forEach(en => {
    if (en.isEcho && Math.hypot(en.x - x, en.z - z) < r + 1.2) {
      en.revealedTimer = 3.5;
      spawnFct('ECHO ENTLARVT!', en.x, 2.9, en.z, '#fde047', 14);
    }
  });
}

export function resetDynamicEntities() {
  resetWege();
  resetSenses();
  resetInnate();
  clearGroup(dynamicGroup);
  state.projectiles = []; state.constructs = []; state.clouds = []; state.fusion = null; state.player.symCd = 0;
  state.followUps = [];
  state.squad = null; state.particles = []; state.enemies = []; state.decals = []; state.arcLines = []; state.motes = [];
  state.player.pool = state.player.maxPool;
  state.tetherLines.forEach(l => { scene.remove(l); l.geometry.dispose(); }); state.tetherLines = [];
  state.story = null;
  state.learned = null;
  state.fcts.forEach(f => f.el.remove()); state.fcts = []; state.effects = [];
  resetRouting(); resetRanks(); resetGuard();
  state.gateOpen = false;
  state.dmgEvents = []; state.lastHitVal = 0;
}

export function resolveEntityCollisions(ent) {
  clampInside(ent, ent.r);
  for (const h of state.hazards) {
    if (h.kind !== 'barrel' || h.dead) continue;
    const dx = ent.x - h.x, dz = ent.z - h.z, d = Math.hypot(dx, dz), min = ent.r + h.r;
    if (d < min) { const k = (min - d) / (d || 0.001); ent.x += dx * k; ent.z += dz * k; }
  }
  for (const c of state.covers) {
    if (!c.alive || c === ent.perch) continue;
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

export function pointInCover(x, z, pad = 0.15, y) {
  for (const c of state.covers) {
    if (!c.alive || (y !== undefined && y > coverTop(c) + 0.2)) continue;
    if (x > c.x - c.w / 2 - pad && x < c.x + c.w / 2 + pad && z > c.z - c.d / 2 - pad && z < c.z + c.d / 2 + pad) return c;
  }
  return null;
}

export function triggerPuddleInteraction(puddle, kind) {
  const { player } = state;
  if (kind === 'fire') {
    spawnSteamCloud(puddle.x, puddle.z, puddle.r * 0.9);
  } else if (kind === 'electric' || kind === 'mind') {
    if (puddle.electricCd > 0) return;
    puddle.electricCd = 0.65; puddle.electricTimer = 1.6;
    player.stats.env++; sfx.electric();
    spawnFct('LEITFÄHIG!', puddle.x, 2.3, puddle.z, '#fbbf24', 15);
    spawnArcLine(puddle.x - puddle.r * 0.7, 0.25, puddle.z, puddle.x + puddle.r * 0.7, 0.25, puddle.z, 0xc084fc, 0.28);
    state.enemies.forEach(en => {
      if (Math.hypot(en.x - puddle.x, en.z - puddle.z) < puddle.r + en.r) {
        damageEnemy(en, 26 * player.mods.damageMult, 'electric', 0, 0, true, 'LEITFÄHIG!');
      }
    });
    if (Math.hypot(player.x - puddle.x, player.z - puddle.z) < puddle.r) damagePlayer(6, true);
  } else if (kind === 'frost') {
    puddle.frozenTimer = player.stage === 4 ? 7.0 : 5.0;
    player.stats.env++; sfx.ice();
    spawnFct('GEFROREN!', puddle.x, 2.2, puddle.z, '#cffafe', 14);
  }
}

export function damageCover(cov, dmg, isEntropy = false) {
  if (!cov.alive) return;
  cov.hp -= dmg * (isEntropy ? 1.8 : 1.0);
  spawnBurst(cov.x, 1.1, cov.z, isEntropy ? 0xcffafe : 0x94a3b8, 6, 4.5, 0.38);
  if (isEntropy && Math.random() < 0.5) spawnFct('SPRÖDBRUCH!', cov.x, 2.4, cov.z, '#cffafe', 13);
  const ratio = Math.max(0, cov.hp / cov.maxHp);
  cov.mesh.scale.y = 0.35 + ratio * 0.65;
  cov.mesh.position.y = (cov.h * cov.mesh.scale.y) / 2;
  if (cov.hp <= 0) {
    cov.alive = false; cov.mesh.visible = false;
    sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.55);
    spawnBurst(cov.x, 1.0, cov.z, 0x64748b, 18, 7.5, 0.65, 3.8);
    spawnFct('ZERTRÜMMERT!', cov.x, 2.2, cov.z, '#cbd5e1', 15);
  }
}

export function triggerTransformer(tf, isMind = false) {
  if (!tf.alive || tf.cooldown > 0) return;
  tf.cooldown = 3.2; state.player.stats.env++; sfx.electric();
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
  spawnFct(isMind ? 'ÜBERLADUNG!' : 'FUNKEN-BLITZ!', tf.x, 2.9, tf.z, '#fbbf24', 15);
  spawnBurst(tf.x, 1.8, tf.z, 0xfbbf24, 16, 8, 0.45);
  let bestTarget = null, bestD = 12;
  state.enemies.forEach(en => { const d = Math.hypot(en.x - tf.x, en.z - tf.z); if (d < bestD) { bestD = d; bestTarget = en; } });
  bestTarget = state.enemies.find(en => en.dome) || bestTarget;
  state.puddles.forEach(p => {
    if (Math.hypot(p.x - tf.x, p.z - tf.z) < 14) {
      spawnArcLine(tf.x, 2.1, tf.z, p.x, 0.2, p.z, 0xfbbf24, 0.3);
      triggerPuddleInteraction(p, 'electric');
    }
  });
  state.hazards.forEach(h => { if (h.kind !== 'fire' && Math.hypot(h.x - tf.x, h.z - tf.z) < 8) touchHazard(h, 'electric', 40, hazardApi()); });
  if (bestTarget) {
    spawnArcLine(tf.x, 2.1, tf.z, bestTarget.x, 1.2, bestTarget.z, 0xfbbf24, 0.32);
    damageEnemy(bestTarget, isMind ? 46 : 28, 'electric', 0, 0, true, 'ÜBERLADUNG!');
    bestTarget.lagTimer = Math.max(bestTarget.lagTimer, 0.7);
  }
}

export function createEnemy(type, x, z, isEcho = false, customHp = null, small = false, look = null) {
  const cfg = {
    dummy:      { hp: 500, spd: 0,   col: 0x64748b, acc: 0x94a3b8, dmg: 0,  cd: 99,  shield: false },
    armorDummy: { hp: 500, spd: 0,   col: 0x38bdf8, acc: 0x7dd3fc, dmg: 0,  cd: 99,  shield: true },
    breaker:    { hp: 220, spd: 3.1, col: 0xf43f5e, acc: 0xfb7185, dmg: 18, cd: 2.3, shield: true },
    fluid:      { hp: 150, spd: 3.8, col: 0x0ea5e9, acc: 0x22d3ee, dmg: 14, cd: 2.5, shield: false },
    ghost:      { hp: 160, spd: 4.5, col: 0xa855f7, acc: 0xe879f9, dmg: 13, cd: 2.4, shield: false },
    boss:       { hp: 620, spd: 3.6, col: 0xf59e0b, acc: 0xef4444, dmg: 24, cd: 2.0, shield: true }
  }[type];

  const maxHp = customHp || (isEcho ? 60 : cfg.hp);
  const kind = look ? null : enemyKind(type, small);
  const model = look ? look() : kind ? buildEnemyBody(kind) : type === 'boss' ? buildBoss('waechter') : buildCharacterMesh({ colorHex: cfg.col, accentHex: cfg.acc, armorColor: isEcho ? 0x3b0764 : 0x1f2937 }, true, type);
  if (isEcho) {
    model.group.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } else if (o.material) o.material.opacity *= 0.6; });
  }
  if (model.tick) addBlob(model.group, model.shadow);
  if (small) model.group.scale.multiplyScalar(0.66);
  model.group.position.set(x, 0, z);
  dynamicGroup.add(model.group);

  const tele = new THREE.Mesh(
    type === 'fluid' || type === 'ghost' ? new THREE.PlaneGeometry(0.9, 6.2) : new THREE.RingGeometry(0.3, 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
  );
  tele.rotation.x = -Math.PI / 2; tele.position.set(x, 0.06, z);
  dynamicGroup.add(tele);

  const barW = type === 'boss' ? 2.1 : 1.65;
  const hpBarBg = new THREE.Mesh(new THREE.PlaneGeometry(barW, 0.22), new THREE.MeshBasicMaterial({ color: cfg.shield && !small ? 0x0ea5e9 : 0x0f172a, side: THREE.DoubleSide }));
  const low = model.low || 0; // flache Gegner tragen Balken und Zeichen tiefer
  hpBarBg.position.set(0, (type === 'boss' ? 3.55 : kind ? 2.95 : 2.75) - low, 0);
  model.group.add(hpBarBg);
  const hpInner = new THREE.Mesh(new THREE.PlaneGeometry(barW - 0.08, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
  hpInner.position.set(0, 0, 0.005); hpBarBg.add(hpInner);
  const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(barW - 0.10, 0.12), new THREE.MeshBasicMaterial({ color: isEcho ? 0xc084fc : 0xf43f5e, side: THREE.DoubleSide }));
  hpBar.position.set(0, 0, 0.01); hpBarBg.add(hpBar);

  const en = {
    type, small, x, z, r: type === 'boss' ? 0.95 : small ? 0.48 : 0.7,
    hp: maxHp, maxHp, spd: cfg.spd * (small ? 1.2 : 1), dmg: cfg.dmg * (small ? 0.4 : 1), cd: cfg.cd,
    atkTimer: 0.9 + Math.random() * 0.8, windupTimer: 0, windupMax: 0.58,
    lagTimer: 0, hurtFlash: 0, animTime: 0, shieldActive: cfg.shield && !small, isEcho, revealedTimer: 0,
    angle: 0, model, tele, hpBar, hpBarBg, kx: 0, kz: 0, baseScale: model.group.scale.x
  };
  initEnemyAI(en);
  [en.shieldIcon, en.stunIcon, en.openIcon].forEach(o => { if (o && low && o !== en.openIcon) o.position.y -= low; });
  if (state.gameMode === 'story' && type !== 'dummy' && type !== 'armorDummy') addBadge(en, (type === 'boss' ? 4.1 : kind ? 3.5 : 3.3) - low);
  state.enemies.push(en);
  return en;
}

// Story: die Gegnergruppe eines Gebiets
function spawnPack(area, basePack) {
  const n = area.i + 1;
  // Ab den Tiefen Zonen stellen sich die Gegner auf dich ein
  state.learned = learned(n);
  markHabits();
  const pack = adaptPack(basePack, state.learned);
  const kinds = [];
  const add = (n = 0, ...args) => { for (let i = 0; i < n; i++) kinds.push(args); };
  add(pack.boss, 'boss', pack.bossHp);
  const kind = pack.boss ? bossKind(n) : 0;
  const spec = BOSS_CTL[kind] || null;
  // Riegel und Siegel kämpfen ohne Begleiter
  if (!spec?.solo) {
    add(pack.breaker, 'breaker', 180); add(pack.ghost, 'ghost', 120);
    add(pack.small, 'breaker', 55, true); add(pack.spit, 'fluid', 45, true);
  }
  spawnSpots(area, kinds.length).forEach(([x, z], i) => {
    const [type, hp, small] = kinds[i];
    const nachhall = type === 'boss' && kind === 10;
    const en = createEnemy(type, x, z, false, Math.round(type === 'boss' ? hp : hp * pack.hpScale), small, nachhall ? nachhallModel : type === 'boss' && spec ? spec.look : null);
    en.dmg *= pack.dmgScale;
    // Erfahrung geben nur die Gegner des Gebiets, nicht herbeigerufene. Ein Boss ohne Begleiter zählt für sie mit.
    en.shift = (type === 'breaker' && !small && n > 10) || (type === 'fluid' && n > 20);
    en.xp = spec?.solo ? packXp(n) : killXp(en);
    // Beim Betreten erst orientieren: die ersten Angriffe kommen mit etwas Abstand
    en.atkTimer = (pack.boss ? 3 : 1.2) + Math.random() * (pack.boss ? 2.5 : 1.5);
    if (type === 'boss' && kind === 5) makeWarden(en);
    if (nachhall) makeNachhall(en);
    if (type === 'boss' && spec) {
      en.ctl = spec;
      spec.make(en, area, {
        breakCover: c => damageCover(c, 99999),
        spawn: (t, sx, sz, shp, look) => { const a = createEnemy(t, sx, sz, false, shp, false, look); a.dmg *= pack.dmgScale; return a; }
      });
    }
    if (type === 'boss' && deepRule(n)) addRule(en, deepRule(n));
    spawnBurst(x, 1, z, 0xf43f5e, 6, 3, 0.4, 2);
  });
  if (state.learned && describe(state.learned)) setTimeout(() => showToast(describe(state.learned || {})), 2600);
  if (n === 1) showToast('Das Zeichen zeigt die Schwäche: ◆ Kern · ● Balance · ◯ Überzug');
  if (!pack.boss) planSquad(n); // Bosskämpfe behalten ihren eigenen Ablauf
  armRaid(n);
  areaStory(n, !!pack.boss, state.enemies.length);
}

function storyCleared(n) {
  const { player } = state;
  state.projectiles.forEach(p => dynamicGroup.remove(p.mesh)); state.projectiles = [];
  state.wave = n + 1;
  record(n + 1);
  learnArea();
  const s = state.story;
  s.far = Math.max(s.far, n);
  change(x => { x.res = s.res; x.xp = s.streak; x.xpv = 2; x.far = s.far; });
  const boss = isBossArea(n);
  player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * (boss ? 1 : 0.35)));
  sfx.levelUp();
  let text = boss ? `${bossName(n)} besiegt! Voll geheilt – weiter nach ${nextDirName(state.story)}` : `Gebiet ${n} geschafft – weiter nach ${nextDirName(state.story)}`;
  // Kleine Belohnung kurz vor jedem Boss: ein größerer Partikelvorrat
  if (n % 5 === 4 && player.maxPool < 140) {
    player.maxPool += 8; player.pool = Math.min(poolCap(), player.pool + 8);
    text = `Belohnung: +8 Partikel! Weiter nach ${nextDirName(state.story)} zum Boss`;
  }
  showToast(text);
  // Nach jedem Boss brennt dort ein Ruheort und speichert
  if (boss) {
    const camp = buildCamp(areaAt(s, n - 1));
    camp.armed = false;
    change(x => { x.point = n; x.seed = s.seed; });
    text = `${bossName(n)} besiegt! An der Partikelquelle kannst du rasten und speichern.${s.fork ? ' Danach hast du die Wahl zwischen zwei Toren.' : ''}`;
    showToast(text);
  }
  // Zwischen den Stufen erwacht je ein Mal
  const woke = wakeMarks(getCharById(state.selectedCharId), s.streak);
  if (woke.length) {
    woke.forEach(awakenMark);
    const names = { rightArm: 'rechter Arm', leftArm: 'linker Arm', torso: 'Brust', legs: 'Beine', head: 'Kopf' };
    text = `${woke.map(z => `${MARK_NAMES[player.zones[z].m]} (${names[z]}) ist erwacht`).join(', ')}. ${text}`;
    // Nach einem Boss erst die Boss-Meldung stehen lassen
    const message = text;
    if (boss) setTimeout(() => showToast(message), 2600); else showToast(message);
  }
  const stage = stageAt(s.streak, n);
  if (stage && player.stage < stage) {
    setPlayerStage(stage, true, spawnBurst);
    change(x => { x.echo = Math.max(x.echo, stage); }); // bleibt ab jetzt erhalten
    if (stage === 4) noteStory('symbiose');
    if (stage >= 3) openPragungModal(false, null);
  }
  if (n === 15) twistStory();
  if (placeOf(n) === 10) kalStory();
  if (n === 30) endStory();
  // Trophäe des Bosses: ab jetzt im Editor wählbar
  const won = Object.keys(TROPHIES).find(id => TROPHIES[id].area === placeOf(n));
  if (won && unlockTrophy(won)) setTimeout(() => showToast(`Trophäe: ${TROPHIES[won].name} · im Editor wählbar`), 5200);
  // Tiefe Zonen: jeder Boss gibt das nächste Sammelteil
  const found = boss && n >= DEEP_FROM ? unlockDeep() : null;
  if (found) setTimeout(() => showToast(`Sammelteil aus der Tiefe: ${TROPHIES[found].name}`), 5200);
  if (boss) saveRun(); else s.midAt = n; // erst sichern, wenn eine offene Auswahl getroffen ist
}

function awakenMark(zone) {
  const { player } = state, mark = player.allZones?.[zone];
  if (!mark) return;
  const forcedBefore = Object.values(player.zones).some(z => z.m !== 'none' && z.f);
  player.zones = { ...player.zones, [zone]: { ...mark } };
  if (mark.f && !forcedBefore) { player.mods.damageMult += 0.12; player.mods.ventMult *= 1.12; }
  syncMarks();
  player.model?.applyMarkVisuals(player.runMarks, player.ink);
  syncStageVisuals();
}

// Richtige Haltung holt liegende Partikel beim Gegner zurück
function rewardStance(en) {
  const { player } = state;
  if (en.rewardSwing === player.swingId) return;
  en.rewardSwing = player.swingId;
  const mote = state.motes.find(m => !m.recall && !m.held && Math.hypot(m.x - en.x, m.z - en.z) < 6);
  if (mote) Object.assign(mote, { recall: true, speed: 3, accel: 18, wait: 0 });
}

export function spawnWave(w) {
  if (state.intro) return; // das Intro stellt seine Gegner selbst auf
  if (state.daily) {
    dailyWave(w, state.daily.seed).forEach(([type, x, z, hp, small]) => createEnemy(type, x, z, false, hp, small));
    return;
  }
  if (state.gameMode === 'train') {
    createEnemy('dummy', -5.5, -5.5, false, 500);
    createEnemy('armorDummy', 5.5, -5.5, false, 500);
    createEnemy('breaker', 0, -11.5, false, 240);
    return;
  }
  if (w === 1) {
    createEnemy('breaker', -4.5, -10.5, false, 190);
    createEnemy('breaker', 4.5, -10.5, false, 190);
  } else if (w === 2) {
    createEnemy('breaker', 0, -10.5, false, 220);
    createEnemy('fluid', -6.5, -11, false, 150);
    createEnemy('fluid', 6.5, -11, false, 150);
  } else if (w === 3) {
    createEnemy('ghost', 0, -11, false, 160);
    createEnemy('ghost', -6.5, -10, true, 60);
    createEnemy('ghost', 6.5, -10, true, 60);
    createEnemy('breaker', 0, -13, false, 240);
  } else {
    createEnemy('boss', 0, -11.5, false, 620);
    createEnemy('fluid', -8, -11, false, 150);
  }
}

// Umwelt trifft jeden Gegner voll
const ENVIRONMENT = ['LEITFÄHIG!', 'ÜBERLADUNG!', 'BRAND!', 'EXPLOSION!', 'FUNKEN!'];
let ignoreWeak = false; // Symbiose wirkt gegen alles

let sharing = false;
export function damageEnemy(en, dmg, kind = 'normal', kbX = 0, kbZ = 0, isBonus = false, bonusLabel = '') {
  if (en.hp <= 0) return;
  const { player } = state;
  let finalDmg = dmg * (bonusLabel === 'LEITFÄHIG!' || bonusLabel === 'ÜBERLADUNG!' ? player.mods.envMult : 1);
  let bonus = isBonus;
  let label = bonusLabel;

  if (en.shieldActive && kind === 'frost') {
    finalDmg *= 1.55; bonus = true; label = 'SPRÖDBRUCH!';
  }

  if (en.chillT > 0 && en.shieldActive) finalDmg *= 1.25;
  if (player.mods.openBonus && !en.shieldActive) finalDmg *= player.mods.openBonus;
  if (kind === 'fire' && en.shieldActive) en.burnT = Math.max(en.burnT || 0, 2);
  if (en.dome) {
    if (bonusLabel === 'LEITFÄHIG!' || bonusLabel === 'ÜBERLADUNG!') breakDome(en);
    else { finalDmg *= 0.12; bonus = false; label = 'SCHILD!'; }
  }

  if (en.warden && !ENVIRONMENT.includes(bonusLabel) && armored(en)) {
    finalDmg *= ARMOR; bonus = false; label = 'PANZER';
    if (!(en.armorT > performance.now())) { en.armorT = performance.now() + 4000; spawnFct('Lock ihn gegen eine Wand!', en.x, 3.6, en.z, '#9fd8ff', 14); }
  }

  if (en.ctl?.filter && !ENVIRONMENT.includes(bonusLabel)) {
    const [left, why] = en.ctl.filter(en, finalDmg);
    if (left < finalDmg) { bonus = false; if (why) label = why; }
    finalDmg = left;
  }

  if (isWeakTarget(en) && !ignoreWeak && !ENVIRONMENT.includes(bonusLabel)) {
    const m = weakMult(en, player.stance);
    finalDmg *= m;
    if (m < 1) {
      bonus = false; label = m <= 0.2 ? 'PRALLT AB' : 'SCHWACH';
      // Immer weiter mit der falschen Haltung draufhauen: er durchschaut dich und schlägt sofort zurück
      if (en.wrongSwing !== player.swingId) { en.wrongSwing = player.swingId; en.wrong = (en.wrong || 0) + 1; }
      if (en.wrong >= 4 && en.ai === 'position' && !en.ctl && en.type !== 'boss') { en.wrong = 0; en.ai = 'engage'; en.t = 2; en.atkTimer = 0; spawnFct('DURCHSCHAUT!', en.x, 3.5, en.z, '#fda4af', 14); }
      if (!(en.hintT > 0)) {
        en.hintT = 2.5;
        const w = en.type === 'ghost' ? 2 : weaknessOf(en);
        spawnFct(`${STANCE_NAMES[w]} hilft!`, en.x, 3.2, en.z, STANCE_CSS[w], 15);
      }
    } else { en.wrong = 0; rewardStance(en); }
  }

  en.hp -= finalDmg;
  en.hurtFlash = 0.12;
  // Sternennetz: verbundene Gegner nehmen den Schaden gemeinsam
  if (en.linkT > 0 && !sharing) {
    sharing = true;
    state.enemies.filter(o => o !== en && o.linkT > 0).forEach(o => damageEnemy(o, finalDmg * 0.3, 'normal', 0, 0, false, 'NETZ'));
    sharing = false;
  }
  hitReaction(en, finalDmg, kbX, kbZ);
  if (en.type !== 'dummy' && en.type !== 'armorDummy') {
    en.kx = kbX * 2.6; en.kz = kbZ * 2.6;
  }

  const dmgInt = Math.max(1, Math.round(finalDmg));
  const colMap = { frost: '#cffafe', fire: '#fb923c', electric: '#fbbf24', mind: '#c084fc', water: '#22d3ee', bio: '#34d399', normal: '#f8fafc' };
  const dmgColor = colMap[kind] || (player.stance === 2 ? '#fb923c' : '#f8fafc');
  spawnFct(`-${dmgInt}${label ? ' ' + label : ''}`, en.x, 2.4, en.z, dmgColor, bonus ? 18 : 15);

  state.lastHitVal = dmgInt;
  state.dmgEvents.push({ t: performance.now(), v: dmgInt });
  addResonanz(6, () => openPragungModal(true, null), spawnBurst);

  sfx.hit(Math.min(1, finalDmg / 55));
  spawnBurst(en.x, 1.2, en.z, en.isEcho ? 0xc084fc : en.model.spark || 0xf43f5e, 6, 4.5, 0.28);

  // Eisen-Richtmeister: zweimal eine Schild-Phase
  if (en.type === 'boss' && !en.warden && !en.nach && !en.ctl && en.hp > 0 && !en.dome && (en.phases || 0) < 2 && en.hp <= en.maxHp * (0.66 - (en.phases || 0) * 0.33)) raiseDome(en);

  // Halb besiegt ruft der Wächter Verstärkung
  if (en.warden && !en.called && en.hp > 0 && en.hp <= en.maxHp * 0.5 && state.story) {
    en.called = true;
    spawnSpots(areaAt(state.story, state.story.area), 2).forEach(([x, z]) => { createEnemy('breaker', x, z, false, 55, true).atkTimer = 2; });
    showToast('Der Wächter ruft Verstärkung!');
  }

  if (en.hp <= 0) {
    if (en.warden) removeWarden(en);
    if (en.nach) removeNachhall(en);
    en.ctl?.remove(en);
    if (en.extra) removeRule(en);
    player.stats.kills++;
    onKill(en);
    if (state.story) { state.story.res += killValue(en, state.story.area); if (en.xp) gainXp(state.story, state.story.area + 1, en.xp); }
    addResonanz(28, () => openPragungModal(true, null), spawnBurst);
    if (!en.model.shatter) spawnBurst(en.x, 1.2, en.z, en.isEcho ? 0xc084fc : 0xf97316, 16, 6.8, 0.5, 3);
    if (en.dome) { en.model.group.remove(en.dome); en.dome = null; }
    en.hpBarBg.visible = false;
    sfx.down();
    dissolve(en.model, en.isEcho ? 0xc084fc : 0xf97316);
    dynamicGroup.remove(en.tele);
    state.enemies.splice(state.enemies.indexOf(en), 1);

    if (state.gameMode === 'train' && state.enemies.length === 0) {
      setTimeout(() => { if (state.gameState === 'playing') spawnWave(1); }, 1000);
    } else if (state.gameMode === 'run' && state.enemies.length === 0) {
      if (state.wave >= MAX_WAVES) {
        showEndScreen(true);
      } else if (state.wave === 1) {
        if (player.stage < 2) setPlayerStage(2, true, spawnBurst);
        openGate();
      } else if (state.wave === 2) {
        if (player.stage < 3) setPlayerStage(3, true, spawnBurst);
        if (player.stage < 3) openGate(); else openPragungModal(false, openGate);
      } else if (state.wave === 3) {
        if (player.stage < 4) setPlayerStage(4, true, spawnBurst);
        if (player.stage < 3) openGate(); else openPragungModal(false, openGate);
      }
    }
  }
}

// Treffer sichtbar machen: Gegner kippt vom Schlag weg, reißt die Arme hoch, Blitz am Treffpunkt
function hitReaction(en, dmg, kbX, kbZ) {
  let x = kbX, z = kbZ;
  if (Math.hypot(x, z) < 0.01) { x = en.x - state.player.x; z = en.z - state.player.z; }
  const d = Math.hypot(x, z) || 1;
  const power = Math.max(0.2, Math.min(1, dmg / 45)) * (en.type === 'boss' ? 0.45 : 1);
  if (en.react && en.react.t < 0.15 && en.react.power > power) return;
  en.react = { t: 0, power, x: x / d, z: z / d };
  if (dmg < 8) return;
  const star = new THREE.Group(), h = 1.35 + (en.h || 0);
  star.position.set(en.x - x / d * 0.55, h, en.z - z / d * 0.55);
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.55 + 0.5 * power, 0.07), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xffd23f, transparent: true }));
    ray.rotation.z = i * Math.PI / 6; star.add(ray);
  }
  addEffect(star, 0.16, k => {
    star.lookAt(camera.position); star.scale.setScalar(0.5 + k * (0.8 + power));
    star.children.forEach(r => { r.material.opacity = 1 - k; });
  }, false);
}

function animateReaction(en, dt) {
  const g = en.model.group, r = en.react, dizzy = en.ai === 'stunned';
  let tx = 0, tz = 0, arms = 0;
  if (r) {
    r.t += dt;
    // Schnell wegkippen, dann federnd zurück
    const k = r.t < 0.07 ? r.t / 0.07 : Math.exp(-(r.t - 0.07) * 7) * Math.cos((r.t - 0.07) * 15);
    const a = en.angle || 0, lx = r.x * Math.cos(a) - r.z * Math.sin(a), lz = r.x * Math.sin(a) + r.z * Math.cos(a);
    const amount = 0.6 * r.power * k;
    tx = lz * amount; tz = -lx * amount; arms = -1.6 * r.power * Math.max(0, k);
    if (r.t > 0.6) en.react = null;
  }
  // Betäubt: sichtbares Taumeln
  if (dizzy) { const t = performance.now() * 0.008; tx += Math.cos(t * 0.8) * 0.1; tz += Math.sin(t) * 0.14; }
  g.rotation.order = 'YXZ'; g.rotation.x = tx; g.rotation.z = tz;
  if (r && en.model.armR) { en.model.armR.rotation.x = arms; en.model.armL.rotation.x = arms * 0.8; }
}

function openGate() {
  state.gateOpen = true; setGate(true);
  state.projectiles.forEach(p => dynamicGroup.remove(p.mesh)); state.projectiles = [];
  sfx.levelUp();
  showToast('Das Tor ist offen – geh hinten hindurch!');
}

// Durch das Tor in die nächste, neu gewürfelte Arena
export function enterNextArena() {
  const { player } = state;
  state.gateOpen = false;
  state.wave++;
  resetDynamicEntities();
  const layout = state.daily ? makeLayout(state.wave + 1, state.daily.seed) : makeLayout(state.wave, state.runSeed || 1);
  loadArena(layout);
  Object.assign(player, { x: 0, z: 13, px: 0, pz: 13, h: 0, vx: 0, vz: 0, dashTimer: 0, pulling: false, angle: Math.PI, blocking: false });
  player.hp = Math.min(player.maxHp, player.hp + 25);
  player.pool = player.maxPool;
  state.chargeStart = 0; state.buffered = null;
  const fade = document.getElementById('fade');
  fade.classList.add('on'); setTimeout(() => fade.classList.remove('on'), 120);
  showStageBanner(player.stage, `ARENA ${state.wave}: ${layout.name.toUpperCase()}`);
  spawnWave(state.wave);
  if (constructTaste()) { syncStageVisuals(); showToast('Vorgeschmack: Für den Bosskampf ist dein Konstrukt wach.'); }
}

function raiseDome(en) {
  en.phases = (en.phases || 0) + 1; en.domeHits = 0;
  en.dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 16), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.25, depthWrite: false }));
  en.dome.position.y = 1.3; en.model.group.add(en.dome);
  sfx.metal();
  spawnFct('SCHILD-PHASE!', en.x, 3.9, en.z, '#9fd8ff', 20);
  spawnFct('Trafo, Strom oder 3× schwer', en.x, 3.3, en.z, '#e2e8f0', 13);
}

export function breakDome(en) {
  if (!en.dome) return;
  en.model.group.remove(en.dome); en.dome = null;
  sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.8);
  spawnFct('SCHILD GEBROCHEN!', en.x, 3.6, en.z, '#fde047', 20);
  spawnBurst(en.x, 1.4, en.z, 0x9fd8ff, 24, 8, 0.6, 3);
  stun(en, 3);
}

// Zweit-Talent auf schwere und dritte Schläge
// Die drei Haltungen: reine Waffe, Waffe mit Element, voller Elementmantel
export const STANCES = [
  { dmg: 22, range: 3.1, arc: 0.62, cost: 0.6 },
  { dmg: 18, range: 3.5, arc: 0.45, cost: 1.0 },
  { dmg: 20, range: 4.5, arc: 0.1, cost: 1.2 }
];

// Was das eigene Element bei einem Treffer anrichtet; full = Überzug
function elementStatus(en, dmg, full, strong) {
  const { player, currentEval } = state, id = currentEval.t1.id;
  if (!state.enemies.includes(en)) return;
  const fixed = en.type === 'dummy' || en.type === 'armorDummy';
  if (id === 'feuer') en.burnT = Math.max(en.burnT || 0, full ? 3 : 1.6);
  else if (id === 'kaelte' || id === 'wasser') en.chillT = Math.max(en.chillT || 0, full ? 2.5 : 1.3);
  else if (id === 'blitz') {
    const o = state.enemies.find(e => e !== en && Math.hypot(e.x - en.x, e.z - en.z) < 6);
    if (o) { spawnArcLine(en.x, 1.2, en.z, o.x, 1.2, o.z, 0xfbbf24, 0.22); damageEnemy(o, dmg * (full ? 0.45 : 0.25), 'electric'); }
  } else if (id === 'metall' || id === 'silikat') damageEnemy(en, dmg * (full ? 0.35 : 0.2), 'normal', 0, 0, true, 'SPLITTER');
  else if (id === 'gewebe') player.hp = Math.min(player.maxHp, player.hp + (full ? 3 : 1.5));
  else if (id === 'akustik') { if (strong && en.ai && !fixed) stun(en, full ? 0.7 : 0.4); }
  else if (id === 'rauch') { if (strong && state.smokes.length < 2) smokeWall(en.x, en.z, full ? 2.2 : 1.6, 2); }
  else if (id === 'signal') en.lagTimer = Math.max(en.lagTimer, full ? 0.45 : 0.2);
}

function procSecond(en, dmg, dirX, dirZ) {
  const { player } = state, s = player.mods.second;
  if (en.hp <= 0 || !state.enemies.includes(en)) return;
  const near = r => state.enemies.filter(o => o !== en && Math.hypot(o.x - en.x, o.z - en.z) < r);
  const fixed = en.type === 'dummy' || en.type === 'armorDummy';
  if (s === 'feuer') en.burnT = 3;
  if (s === 'kaelte') en.chillT = 2.5;
  if (s === 'blitz') { const o = near(6)[0]; if (o) { spawnArcLine(en.x, 1.2, en.z, o.x, 1.2, o.z, 0xfbbf24, 0.22); damageEnemy(o, dmg * 0.4, 'electric'); } }
  if (s === 'wasser' && !fixed) { en.kx = dirX * 20; en.kz = dirZ * 20; }
  if (s === 'metall' && en.shieldActive) damageEnemy(en, dmg * 0.3, 'normal', 0, 0, true, 'DURCHSCHLAG');
  if (s === 'silikat') near(2.8).forEach(o => damageEnemy(o, dmg * 0.3, 'normal'));
  if (s === 'gewebe') { player.hp = Math.min(player.maxHp, player.hp + 4); spawnFct('+4 HP', player.x, 2.6, player.z, '#34d399', 13); }
  if (s === 'akustik' && en.ai && !fixed) stun(en, 0.5);
  if (s === 'rauch') smokeWall(en.x, en.z, 1.8, 2);
  if (s === 'signal') en.lagTimer = Math.max(en.lagTimer, 0.45);
}

// Ab Welle 3 etwas milder, Hologramm-Echos treffen nur schwach
function enemyPower(en) {
  return (en.isEcho ? 0.35 : 1) * (state.wave >= 3 && state.gameMode !== 'train' ? 0.75 : 1);
}

// Feuer-Talent (erstes oder zweites) entfacht Brände und ist dagegen unempfindlich
const fireTalent = () => !!state.currentEval && (state.currentEval.t1.elem === 'fire' || state.currentEval.t2.elem === 'fire');
const attackElem = () => (fireTalent() ? 'fire' : state.currentEval.t1.elem);

function hazardApi() {
  return {
    enemies: () => state.enemies, player: () => state.player, fireTalent, sfx,
    say: (text, x, y, z, color) => spawnFct(text, x, y, z, color, 16),
    burst: (...args) => spawnBurst(...args),
    used: () => { state.player.stats.env++; },
    steam: (x, z) => spawnSteamCloud(x, z, 2.2),
    smoke: (x, z) => smokeWall(x, z, 2.8, 3),
    hurtEnemy: (en, dmg, label) => { if (state.enemies.includes(en)) damageEnemy(en, dmg, 'fire', 0, 0, true, label); },
    hurtPlayer: dmg => { if (state.gameState === 'playing') damagePlayer(dmg, true); },
    cover: (x, z, r, dmg) => state.covers.forEach(c => { if (c.alive && Math.hypot(c.x - x, c.z - z) < r + 1) damageCover(c, dmg); }),
    boom: (x, z) => {
      sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.9);
      spawnBurst(x, 1, z, 0xff7a1f, 26, 9, 0.6, 3.5); spawnBurst(x, 0.8, z, 0x3a3532, 14, 6, 0.7, 2);
      spawnDecal(x, z, 2.6, 0x140f0c, 8);
    }
  };
}

// Angriff trifft alles Reaktive in Reichweite der Prüfpunkte
function strikeHazards(points, power, elem = attackElem()) {
  const api = hazardApi();
  state.hazards.forEach(h => {
    if (points.some(([x, z]) => Math.hypot(h.x - x, h.z - z) < h.r + 0.7)) touchHazard(h, elem, power, api);
  });
}

const stageCost = () => state.player.stage === 1 ? 1.35 : (state.player.stage === 4 ? 0.75 : 1.0);
export function particleCost(amount) {
  const { player } = state;
  return amount * stageCost() * player.mods.costMult * (player.stance === 2 ? player.mods.ventMult * 1.25 : 1.0);
}

// Partikel verlassen den Körper und fließen nach kurzer Pause wieder zurück
export function spend(amount, x = state.player.x, z = state.player.z) {
  const { player } = state;
  const cost = particleCost(amount);
  if (player.pool < cost * 0.75) return 0;
  const used = Math.min(cost, player.pool);
  player.pool -= used; player.poolDelay = 0.8; player.useX = x; player.useZ = z; player.dropHere = false;
  return used;
}

function noParticles() {
  const { player } = state;
  spawnFct('ZU WENIG PARTIKEL!', player.x, 2.5, player.z, '#f87171', 13);
}

// Ein Partikel, der in den Körper zurückströmt
function spawnReturn(x, y, z, color, speed = 6) {
  if (state.particles.length > 140) return;
  const ev = state.currentEval;
  const m = makeParticle(ev, Math.floor(Math.random() * 3), 0.85);
  m.position.set(x, y, z); dynamicGroup.add(m);
  state.particles.push({ mesh: m, home: true, speed, life: 1.6, maxLife: 1.6 });
}

export function setBlock(on) {
  const { player } = state;
  if (on && !player.blocking && !(player.noBlockT > 0) && state.gameState === 'playing' && player.stunTimer <= 0 && player.pool > 5) {
    player.blocking = true; raiseGuard(); sfx.init(); sfx.ui();
  } else if (!on) { if (player.blocking) lowerGuard(); player.blocking = false; }
}

// source: Angreifer oder Geschoss (für Blickrichtung), unblockable: nur Ausweichen hilft
export function damagePlayer(dmg, skipParry = false, source = null, unblockable = false) {
  const { player } = state;
  clearSmallStory();
  // Im Gleitflug gehen Nahkampfschläge unter dir durch
  if (player.glideT > 0.2 && !unblockable && source && source.ai) return 'dodge';
  if (player.dashTimer > Math.max(0.05, player.dodgeFloor || 0)) {
    if (source) {
      note('dodge');
      player.pool = Math.min(poolCap(), player.pool + 10);
      spawnFct('AUSGEWICHEN!', player.x, 2.8, player.z, '#7df3ff', 16);
      showDodge(); onDodged(source);
    }
    return 'dodge';
  }
  const front = source && ((source.x - player.x) * Math.sin(player.angle) + (source.z - player.z) * Math.cos(player.angle)) > 0;
  const covered = front || (source && parriesBehind());
  const perfect = player.blocking && covered && perfectOpen();
  // Klingenparade: nur aus dem eigenen Schlag heraus und schwächer als der perfekte Block
  const blade = !perfect && !skipParry && covered && player.parryWindow > 0;
  if (!unblockable && (perfect || blade)) {
    player.stats.parries++; player.parryWindow = 0; note('parry');
    player.pool = Math.min(poolCap(), player.pool + player.mods.parryBonus * (perfect ? 1 : 0.5));
    player.poolDelay = 0;
    addResonanz(perfect ? 14 : 5, () => openPragungModal(true, null), spawnBurst);
    state.hitstopTimer = perfect ? 0.09 : 0.05;
    state.shakeIntensity = Math.max(state.shakeIntensity, perfect ? 0.65 : 0.3);
    sfx.parry();
    const time = perfect ? 1.6 : 0.5, held = source && source.ai === 'stunned' ? source.t : 0;
    if (source && source.ai) { stun(source, time); source.t = Math.max(source.t, held); if (perfect) source.openT = 4; }
    (perfect ? showParry : showBladeParry)(source, source && source.ai ? source.t : time);
    onParry();
    onParried(routeApi());
    headParry();
    return 'parry';
  }
  if (blockHit()) return 'hit';
  let mult = (player.postDashVuln > 0 ? 1.2 : 1.0) * (player.mods.hitTaken || 1);
  note('hurt');
  if (!unblockable && player.blocking && front) {
    mult *= 0.15; note('block');
    player.pool -= dmg * 0.55 * player.mods.blockCost * player.mods.costMult * blockFactor(); player.poolDelay = 0.9;
    player.useX = player.x + Math.sin(player.angle) * 2; player.useZ = player.z + Math.cos(player.angle) * 2;
    sfx.metal();
    afterBlock(); onBlocked();
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.04);
    if (player.pool <= 0) {
      player.pool = 0; player.blocking = false; player.stunTimer = 0.9; mult = 0.7; showBreak();
      spawnFct('DECKUNG GEBROCHEN!', player.x, 2.9, player.z, '#fbbf24', 16);
    }
  }
  if (player.hiveT > 0) mult *= player.hiveStrong ? 0.4 : 0.6; // Wabenschutz
  player.hp = Math.max(0, player.hp - dmg * mult);
  noteHurt(dmg * mult, source);
  // Im Intro kann man nicht sterben
  if (state.intro) { state.intro.hits++; player.hp = Math.max(player.hp, player.maxHp * 0.5); }
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.35);
  sfx.hurt();
  spawnFct(`-${Math.round(dmg * mult)}`, player.x, 2.5, player.z, '#f87171', 15);
  afterHit(source, routeApi());
  chestReaction(routeApi());
  if (player.hp <= 0 && !surviveDeath()) {
    if (state.gameMode === 'train') {
      player.hp = player.maxHp;
      spawnFct('AUTO-HEILUNG', player.x, 2.7, player.z, '#34d399', 14);
    } else {
      if (state.story) { hideStory(); die(); }
      showEndScreen(false);
    }
  }
  return 'hit';
}

export function doLmbAttack(heavy = false) {
  const { player, currentEval } = state;
  state.player.aimLock = 0.45;
  if (state.gameState !== 'playing' || player.attackCd > 0 || player.stanceLock > 0 || player.stunTimer > 0 || player.blocking) return;
  if (heavy && state.intro) state.intro.heavy++;
  sfx.init();
  const reachX = player.x + Math.sin(player.angle) * 2.8, reachZ = player.z + Math.cos(player.angle) * 2.8;
  const tier = currentEval.tier;
  const thrift = tier === 'low' ? 0.85 : tier === 'high' ? 1.15 : 1;
  const st = STANCES[player.stance], pure = player.stance === 0, coated = player.stance === 2;
  const move = moveFor(currentEval.weaponKind);
  // Mal am Schlagarm (ab gen 4)
  const arm = strikeArm(), mark = arm?.mark;
  // Leit-Mal: erst der Satz zum Gegner, dann der Schlag
  if (mark === 'leit' && heavy && !player.leaping) {
    const dx0 = Math.sin(player.angle), dz0 = Math.cos(player.angle);
    const goal = state.enemies.map(en => ({ en, d: Math.hypot(en.x - player.x, en.z - player.z) }))
      .filter(o => o.d > 3 && o.d < (arm.forced ? 14 : 10) && ((o.en.x - player.x) * dx0 + (o.en.z - player.z) * dz0) / o.d > 0.6)
      .sort((a, b) => a.d - b.d)[0];
    if (goal) {
      if (arm.forced && spend(8)) spawnFct('GEZOGEN!', player.x, 2.9, player.z, '#fbbf24', 13);
      player.angle = Math.atan2(goal.en.x - player.x, goal.en.z - player.z);
      const time = pullTo(goal.en.x - (goal.en.x - player.x) / goal.d * 1.6, goal.en.z - (goal.en.z - player.z) / goal.d * 1.6);
      player.attackCd = time;
      state.followUps.push({ t: time, run: () => { player.attackCd = 0; player.leaping = true; doLmbAttack(true); player.leaping = false; } });
      return;
    }
  }
  const pureArm = mark === 'none' ? 0.85 : 1;
  let paid = spend((heavy ? 22 : 9 * player.mods.lightCost) * thrift * st.cost * move.cost * pureArm, reachX, reachZ);
  if (!paid && heavy) { heavy = false; paid = spend(9 * player.mods.lightCost * thrift * st.cost * move.cost * pureArm, reachX, reachZ); }
  noteAttack(player.stance);
  note(`s${player.stance}`);
  player.combo = !heavy && player.comboTimer > 0 ? (player.combo % 3) + 1 : 1;
  player.comboTimer = 1.1;
  player.swingId++;
  const finisher = player.combo === 3;
  const dirX = Math.sin(player.angle), dirZ = Math.cos(player.angle);
  const weakFallback = !paid;
  if (weakFallback) noParticles();
  player.attackCd = (heavy ? 0.75 : finisher ? 0.65 : 0.4) * move.cd;
  player.swingMax = (heavy ? 0.6 : 0.42) * Math.min(1.35, move.cd); player.swingAnim = move.anim; player.swingHeavy = heavy; player.cast = 0;
  // Die Waffe ist nach rund 0,09 s am Ziel, zugleich mit Treffer und Partikeln; ausgeholt ist beim Halten ja schon
  player.swing = player.swingMax * (1 - Math.max(0, strikeAt(move.anim, heavy) - 0.09 / player.swingMax));
  player.swingDir = -(player.swingDir || 1);
  sfx.swing(heavy);
  flashActionEl('actLmb');

  if (player.stance === 0) player.parryWindow = BLADE * player.mods.blockMult;
  if (move.guard) player.parryWindow = Math.max(player.parryWindow, move.guard * player.mods.blockMult);

  const stageDmgMult = player.stage === 1 ? 0.78 : player.stage === 2 ? 1.0 : player.stage === 3 ? 1.15 : 1.30;
  const stageRangeMult = player.stage === 1 ? 0.80 : player.stage === 4 ? 1.15 : 1.0;
  const baseRange = st.range * stageRangeMult * player.mods.rangeMult * (heavy ? 1.15 : 1) * wegeRange() * (currentEval.form?.range || 1) * move.reach
    * (mark === 'spiral' ? (arm.inked ? 1.15 : arm.forced ? 1.12 : 1) : 1);
  const baseDmg = move.dmg * (currentEval.form?.dmg || 1) * (weakFallback ? 9 : st.dmg) * stageDmgMult * player.mods.damageMult * (heavy ? player.mods.heavyMult : finisher ? player.mods.finisherMult : 1);
  if (heavy) { state.shakeIntensity = Math.max(state.shakeIntensity, 0.4); spawnFct('WUCHT!', player.x, 2.7, player.z, '#ffb347', 15); onHeavy(); }
  // Im Kern schlägt nur die Waffe: kein Element, keine Elementreaktion der Welt
  const elem = pure ? 'physical' : currentEval.t1.elem;
  // Komprimiert: schwerer Schlag wird zum durchdringenden Strahl bis zur ersten Deckung
  const beam = heavy && tier === 'high';
  let beamLen = baseRange * 2.3, beamCover = null;
  if (beam) {
    for (let l = 1; l <= beamLen; l += 0.3) {
      const hit = pointInCover(player.x + dirX * l, player.z + dirZ * l, 0.1, 1.2 + (player.h || 0));
      if (hit && hit !== player.perch) { beamCover = hit; beamLen = l; break; }
    }
  }
  const densDmg = tier === 'low' ? 0.8 : tier === 'high' ? (beam ? 1.1 : 1.15) : 1;

  const frostPath = currentEval.raw.path === 1 && !(currentEval.raw.gen >= 2);
  const gen2 = currentEval.raw.gen >= 2, coatHex = gen2 ? currentEval.colorHex : currentEval.accentHex;
  const hue = pure ? 0xdbe3ee : coated ? coatHex : currentEval.colorHex;
  if (beam) drawBeam(beamLen, hue);
  else state.followUps.push({ t: 0.05, run: () => {
    weaponTrail(move.trail, player.x, player.z, player.angle, baseRange, hue, player.swingDir, move.radius);
    if (player.stance === 1) elementAttack(elem, player.x, player.z, player.angle, baseRange * 0.75, hue);
    if (coated) {
      // Voller Mantel: breiter Doppelschwung, das Element bricht nach beiden Seiten aus
      weaponTrail(move.trail, player.x, player.z, player.angle, baseRange * 0.7, currentEval.colorHex, -player.swingDir, move.radius);
      [-0.55, 0.55].forEach(off => elementAttack(elem, player.x, player.z, player.angle + off, baseRange, hue));
    }
  } });
  if (heavy && tier === 'low' && !pure) spawnVeil(player.x + dirX * 2.6, player.z + dirZ * 2.6);
  if (coated) spawnDecal(player.x + dirX * 2.4, player.z + dirZ * 2.4, 1.3, coatHex, 1.2);

  const hasRing = player.runMarks.chest === 'ring' || player.ink?.chest === 'ring';
  if (hasRing) {
    pfRing(player.x, player.z, 3.6, currentEval.colorHex, 0.22);
  }

  const hitCos = st.arc + (tier === 'low' ? -0.3 : tier === 'high' ? 0.1 : 0) + (currentEval.form?.arc || 0) + (move.arc || 0);
  // Überzug, niedrige Dichte und Streuform machen auch Bahnen und Einschläge breiter
  const widen = [1, 1.2, 1.55][player.stance] * (tier === 'low' ? 1.25 : tier === 'high' ? 0.85 : 1) * (1 - (currentEval.form?.arc || 0));
  const ox = player.x, oz = player.z, aim = player.angle;
  const lane = (dx, dz, r, off) => {
    const fx = Math.sin(aim + off), fz = Math.cos(aim + off), along = dx * fx + dz * fz;
    return along > 0 && along <= baseRange + r && Math.abs(dx * fz - dz * fx) <= move.width * widen + r;
  };
  const inArea = (x, z, r) => {
    const dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz);
    if (beam) { const along = dx * dirX + dz * dirZ; return along > 0 && along < beamLen + r && Math.abs(dx * dirZ - dz * dirX) < r + 0.6; }
    if (hasRing && d <= 3.1 + r) return true;
    if (move.shape === 'line') return lane(dx, dz, r, 0);
    if (move.shape === 'fork') return lane(dx, dz, r, -move.spread) || lane(dx, dz, r, move.spread);
    if (move.shape === 'circle') return Math.hypot(dx - dirX * baseRange, dz - dirZ * baseRange) <= move.radius * Math.sqrt(widen) + r;
    if (move.shape === 'thrown') return false;
    return d <= baseRange + r && (dx * dirX + dz * dirZ) / (d || 1) >= hitCos;
  };
  const hitEnemies = [], counter = counterBonus();
  // Ein Treffer am einzelnen Gegner. first = false bei Folgetreffern: keine zweiten Zusatzwirkungen
  const strike = (en, first = true) => {
    const dx = en.x - player.x, dz = en.z - player.z, d = Math.hypot(dx, dz);
    if ((en.h || 0) - (player.h || 0) >= 1.2) return;
      // Nur ein erhobener Schild von vorn lässt leichte Geist-Angriffe abprallen
      const front = (Math.sin(en.angle) * -dx + Math.cos(en.angle) * -dz) / (d || 1) > -0.2;
      const shieldUp = en.type === 'armorDummy' || (en.guard && en.ai !== 'windup' && en.ai !== 'recover' && en.ai !== 'stunned');
      if (mark !== 'spiral' && currentEval.raw.archetype === 'mind' && !heavy && !counter && shieldUp && front && en.lagTimer <= 0 && !(en.burnT > 0 || en.chillT > 0)) {
        sfx.ping();
        spawnFct('ABGEPRALLT!', en.x, 2.7, en.z, '#94a3b8', 13);
        spawnBurst(en.x, 1.2, en.z, 0xe2e8f0, 5, 4, 0.2);
        return;
      }
      if (currentEval.raw.archetype === 'mind' && heavy) {
        en.lagTimer = 0.55;
        spawnFct('LAG 0,5s!', en.x, 2.9, en.z, '#c084fc', 14);
      }
      if (!hitEnemies.includes(en)) hitEnemies.push(en);
      const dmgKind = pure ? 'normal' : (elem === 'frost' || frostPath) ? 'frost' : elem;
      const kb = move.kb * (elem === 'water' || (!arm && player.runMarks.arms === 'riss') ? 6.5 : pure ? 4.5 : 3.0) * player.mods.kbMult * (currentEval.form && currentEval.raw.archetype === 'matter' ? 1.35 : 1);
      if (en.dome && heavy && ++en.domeHits >= 3) breakDome(en);
      // Offen vom Arm, Bein oder Betäubung? Vor resolveHit prüfen, das selbst betäuben kann
      const combo = heavy ? takeCombo(en) : 1;
      const res = resolveHit(en, heavy || (counter > 0 && en.guard));
      // Drall durchbohrt Schilde
      if (mark === 'spiral' && res.blocked) Object.assign(res, { blocked: false, mult: 1, label: 'DURCHBOHRT!' });
      if ((player.h || 0) - (en.h || 0) > 0.8 && !res.blocked) { res.mult *= 1.35; res.label = res.label || 'VON OBEN!'; }
      if (!res.blocked) note(heavy ? 'heavy' : 'light');
      if (res.label === 'KONTER!' || res.label === 'FLANKE!') note('opening');
      if (combo > 1 && !res.blocked) { res.mult *= combo; res.label = 'KOMBO!'; state.shakeIntensity = Math.max(state.shakeIntensity, 0.7); }
      // Gespeicherter Konter: addiert sich, damit er mit Kombo und Betäubung nicht ausufert
      if (counter && first && !res.blocked) { res.mult += counter; if (counterBonus()) spendCounter(en); }
      // Beim Einschlag fliegen Getroffene vom Aufschlagpunkt weg
      const away = move.shape === 'circle' ? Math.atan2(en.x - (ox + dirX * baseRange), en.z - (oz + dirZ * baseRange)) : aim;
      damageEnemy(en, baseDmg * densDmg * res.mult, dmgKind, res.blocked ? 0 : Math.sin(away) * kb, res.blocked ? 0 : Math.cos(away) * kb, res.mult > 1, res.label);
      if (!pure && !res.blocked) elementStatus(en, baseDmg * res.mult, coated, heavy || finisher);
      if (first && !pure && (heavy || finisher) && !res.blocked) procSecond(en, baseDmg * res.mult, dirX, dirZ);
      if (first && heavy && currentEval.raw.t1 === 'feuer' && player.mods.cauter) player.hp = Math.min(player.maxHp, player.hp + player.mods.cauter);
      if (first && finisher && player.mods.tissue) player.hp = Math.min(player.maxHp, player.hp + player.mods.tissue);
  };
  const sweepArea = first => [...state.enemies].forEach(en => { if (inArea(en.x, en.z, en.r)) strike(en, first); });
  // Alles, was auf den Schlag folgt; beim Wurfring erst am Wendepunkt
  const settle = () => {
  // Überzug: das Element schlägt auf alle über, die neben einem Getroffenen stehen
  if (coated && hitEnemies.length) {
    [...state.enemies].forEach(en => {
      if (hitEnemies.includes(en) || !hitEnemies.some(o => Math.hypot(o.x - en.x, o.z - en.z) < 3)) return;
      damageEnemy(en, 9 * stageDmgMult * player.mods.damageMult, elem === 'frost' ? 'frost' : elem, 0, 0, false);
      elementStatus(en, baseDmg * 0.5, true, false);
    });
  }
  // Kurzes Einrasten beim Treffer gibt dem Schlag Gewicht
  if (hitEnemies.length) {
    state.hitstopTimer = Math.max(state.hitstopTimer, heavy ? 0.09 : finisher ? 0.065 : 0.035);
    state.shakeIntensity = Math.max(state.shakeIntensity, heavy ? 0.55 : 0.18);
  }
  if (finisher && player.mods.finisherWave) {
    spawnBurst(player.x + dirX * 2, 0.5, player.z + dirZ * 2, currentEval.colorHex, 14, 7, 0.35, 1);
    [...state.enemies].forEach(en => {
      const dx = en.x - player.x, dz = en.z - player.z, d = Math.hypot(dx, dz) || 1;
      if (d < 4.5) damageEnemy(en, 8 * player.mods.damageMult, 'normal', dx / d * 8, dz / d * 8, true, 'DRUCKWELLE');
    });
  }

  if (arm) strikeEffects(arm, { hits: hitEnemies, finisher, dmg: baseDmg, dirX, dirZ, color: currentEval.colorHex });
  // Der Rang des Schlagarms entlädt sich mit dem dritten oder einem schweren Treffer
  if ((heavy || finisher) && hitEnemies.length) ranked('rightArm', routeApi(), hitEnemies);

  if (!arm && player.runMarks.arms === 'lichtenberg' && hitEnemies.length > 0) {
    const src = hitEnemies[0];
    state.enemies.forEach(other => {
      if (other !== src && Math.hypot(other.x - src.x, other.z - src.z) < 6.5) {
        spawnArcLine(src.x, 1.2, src.z, other.x, 1.2, other.z, currentEval.colorHex, 0.2);
        damageEnemy(other, baseDmg * 0.55, 'electric', 0, 0, false);
      }
    });
  }

  // Archetyp prägt die Form
  if (currentEval.form && !pure && hitEnemies.length && (heavy || finisher)) {
    if (currentEval.raw.archetype === 'mind') hitEnemies.forEach(en => { en.lagTimer = Math.max(en.lagTimer || 0, 0) + 0.35; });
    if (currentEval.raw.archetype === 'entropy') [...state.enemies].forEach(en => {
      if (!hitEnemies.includes(en) && hitEnemies.some(o => Math.hypot(o.x - en.x, o.z - en.z) < 2.4)) damageEnemy(en, baseDmg * 0.2, 'normal', 0, 0, true, 'SPLITTER');
    });
  }

  onSwing(wegeApi(), { hits: hitEnemies.filter(en => state.enemies.includes(en)), heavy, finisher, dmg: baseDmg });
  };

  relayHit(inArea, baseDmg, constructApi());

  // Verbrauchte Partikel fliegen bis zum Ende des Angriffs und bleiben dort liegen
  if (paid) {
    const at = (l, off = 0) => [ox + Math.sin(aim + off) * l, oz + Math.cos(aim + off) * l];
    const six = [0, 1, 2, 3, 4, 5];
    let targets, flight = {};
    if (beam) targets = [1, 0.95, 0.9, 1, 0.84, 0.93].map(f => at(Math.max(1.5, beamLen * f - (beamCover ? 0.5 : 0))));
    else if (move.shape === 'line') targets = [1, 0.9, 0.96, 0.8, 0.86, 1].map((f, i) => at(baseRange * f, (i % 2 ? 1 : -1) * 0.04));
    else if (move.shape === 'fork') targets = six.map(i => at(baseRange * (1 - (i >> 1) * 0.1), i % 2 ? move.spread : -move.spread));
    else if (move.shape === 'circle') {
      const r = move.radius * Math.sqrt(widen) * 0.75, [cx, cz] = at(baseRange);
      targets = six.map(i => [cx + Math.sin(aim + i * 1.05) * r, cz + Math.cos(aim + i * 1.05) * r]);
      flight = { dur: 0.3, lift: 1.1 };
    } else if (move.shape === 'thrown') {
      targets = [0, -1, 1, -2, 2, 0.5].map(i => at(baseRange, i * 0.07));
      flight = { dur: 0.36, lift: 0.1 };
    } else {
      const half = Math.min(1.25, Math.acos(Math.max(-0.5, Math.min(0.98, hitCos))));
      targets = [-1, 1, -0.33, 0.33, -0.66, 0.66].map(f => at(baseRange * 0.95, f * half));
    }
    flingMotes(paid, targets, flight);
  }

  if (mark === 'spiral' && !beam) weaponTrail('drill', player.x, player.z, player.angle, baseRange, hue, player.swingDir);

  if (move.shape === 'thrown' && !beam) {
    player.model.throwArm?.(0.74);
    let pass = new Set();
    const coverHit = new Set();
    throwRing(player.x, player.z, player.angle, baseRange, hue, (x, z, back) => {
      [...state.enemies].forEach(en => {
        const key = en, mark = back ? 'b' : 'a';
        if (Math.hypot(en.x - x, en.z - z) > move.width * widen + en.r || pass.has(key)) return;
        pass.add(key); strike(en, mark === 'a');
      });
      state.covers.forEach(c => {
        if (c.alive && c !== player.perch && !coverHit.has(c) && Math.hypot(c.x - x, c.z - z) < Math.max(c.w, c.d) * 0.55 + 0.4) {
          coverHit.add(c); damageCover(c, baseDmg, !pure && (frostPath || elem === 'frost'));
        }
      });
    }, () => { settle(); pass = new Set(); }, currentEval.weaponKind);
  } else {
    sweepArea(true);
    settle();
    if (!beam) (move.hits || []).forEach(t => state.followUps.push({ t, run: () => { sweepArea(false); } }));
  }

  if (move.shape !== 'thrown') state.covers.forEach(c => {
    if (c.alive && c !== player.perch && !beam && inArea(c.x, c.z, Math.max(c.w, c.d) * 0.55)) {
      damageCover(c, baseDmg * (1 + (move.hits?.length || 0)), !pure && (frostPath || elem === 'frost'));
    }
  });
  if (beamCover) damageCover(beamCover, baseDmg, !pure && (frostPath || elem === 'frost'));
  const probes = beam ? [2.1, beamLen * 0.6, beamLen] : [2.1];
  state.puddles.forEach(p => {
    if (probes.some(l => Math.hypot(player.x + dirX * l - p.x, player.z + dirZ * l - p.z) < p.r)) {
      if (elem === 'fire' && player.stance === 2) triggerPuddleInteraction(p, 'fire');
      if (elem === 'frost') triggerPuddleInteraction(p, 'frost');
      if (!pure && (elem === 'electric' || currentEval.raw.archetype === 'mind')) triggerPuddleInteraction(p, 'mind');
    }
  });
  const tips = [1.2, 2.4, ...(beam ? [beamLen * 0.6, beamLen] : [baseRange])];
  // Waben-Auge +3: ein schwerer Schlag zündet Fässer weit voraus
  if (heavy && signAt('head')?.sign === 'wabe' && rankOf('head') >= 3) for (let l = 4; l <= 12; l += 1.2) tips.push(l);
  strikeHazards(tips.map(l => [player.x + dirX * l, player.z + dirZ * l]), baseDmg, pure ? 'physical' : attackElem());
  state.transformers.forEach(tf => {
    if (probes.some(l => Math.hypot(tf.x - (player.x + dirX * l), tf.z - (player.z + dirZ * l)) < 2.3)) {
      triggerTransformer(tf, currentEval.raw.archetype === 'mind');
    }
  });
}

// Erzwungene Male wirken deutlich stärker, kosten dafür bei jedem Auslösen Partikel
function strikeEffects(arm, { hits, finisher, dmg, dirX, dirZ, color }) {
  const { player } = state, { mark } = arm;
  const fires = (mark === 'riss' || mark === 'ring') ? finisher
    : mark === 'impuls' ? finisher && hits.length > 0
      : (mark === 'lichtenberg' || mark === 'wabe' || mark === 'spiral') && hits.length > 0;
  if (!fires) return;
  const cost = { riss: 10, ring: 10, impuls: 8, lichtenberg: 5, wabe: 4, spiral: 3 }[mark];
  const strong = arm.forced && spend(cost);
  if (mark === 'riss') {
    const len = strong ? 10 : 7, wide = strong ? 1.4 : 0.9;
    sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.45);
    pfLine(player.x, player.z, player.x + dirX * len, player.z + dirZ * len, wide, color, 0.28, 1.1 + (player.h || 0), false);
    [...state.enemies].forEach(en => {
      const dx = en.x - player.x, dz = en.z - player.z, along = dx * dirX + dz * dirZ;
      if (along > 0 && along < len + en.r && Math.abs(dx * dirZ - dz * dirX) < wide + en.r) damageEnemy(en, dmg * (strong ? 1.2 : 0.7), 'normal', dirX * 11, dirZ * 11, true, 'DRUCKSTOSS');
    });
  } else if (mark === 'ring') {
    const r = strong ? 5.8 : 4.2;
    sfx.metal();
    pfRing(player.x, player.z, r, color, 0.34);
    [...state.enemies].forEach(en => {
      const dx = en.x - player.x, dz = en.z - player.z, d = Math.hypot(dx, dz) || 1;
      if (d < r + en.r) damageEnemy(en, dmg * (strong ? 0.9 : 0.55), 'normal', dx / d * 8, dz / d * 8, true, 'RUNDWELLE');
    });
  } else if (mark === 'lichtenberg') {
    const src = hits[0], r = strong ? 8 : 6;
    [...state.enemies].filter(en => en !== src && Math.hypot(en.x - src.x, en.z - src.z) < r).slice(0, strong ? 6 : 3).forEach(en => {
      spawnArcLine(src.x, 1.2, src.z, en.x, 1.2, en.z, color, 0.2);
      damageEnemy(en, dmg * (strong ? 0.75 : 0.45), 'electric', 0, 0, false);
    });
  } else if (mark === 'impuls') {
    hits.filter(en => state.enemies.includes(en) && en.ai).forEach(en => stun(en, strong ? 1.4 : 0.8));
  } else if (mark === 'wabe') {
    player.hiveT = strong ? 2.6 : 1.6; player.hiveStrong = strong;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.7, 6, 2, true), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.7 }));
    const place = () => shell.position.set(player.x, 1.0 + (player.h || 0), player.z);
    place(); addEffect(shell, player.hiveT, place, false);
  } else if (mark === 'spiral' && strong) {
    // Erzwungener Drall bohrt nach
    hits.filter(en => state.enemies.includes(en)).forEach(en => damageEnemy(en, dmg * 0.35, 'normal', 0, 0, true, 'DRALL'));
  }
}

function wegeApi() {
  return {
    ...routeApi(), breakDome, damage: damageEnemy,
    arc: (x1, z1, x2, z2, color) => spawnArcLine(x1, 1.2, z1, x2, 1.2, z2, color, 0.22),
    switchTech: (x, z) => state.transformers.forEach(tf => { if (Math.hypot(tf.x - x, tf.z - z) < 4) triggerTransformer(tf, true); })
  };
}

function drawBeam(len, color) {
  const { player } = state, g = new THREE.Group();
  g.position.set(player.x, 1.2 + (player.h || 0), player.z); g.rotation.y = player.angle;
  pfLine(player.x, player.z, player.x + Math.sin(player.angle) * len, player.z + Math.cos(player.angle) * len, 0.45, color, 0.3, 1.2 + (player.h || 0), false);
  [[0.3, color, 0.45], [0.1, 0xffffff, 0.95]].forEach(([w, col, o]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o }));
    m.position.z = len / 2; g.add(m);
  });
  addEffect(g, 0.25, k => g.scale.set(1 - k * 0.8, 1 - k * 0.8, 1), false);
  for (let l = 2; l < len; l += 2) spawnBurst(player.x + Math.sin(player.angle) * l, 1.2 + (player.h || 0) - groundY(player.x, player.z), player.z + Math.cos(player.angle) * l, color, 2, 2, 0.25, 0.5);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.55);
}

// Verteilt: schwerer Schlag hinterlässt einen Schleier, der Sicht nimmt und je nach Talent wirkt
function spawnVeil(x, z) {
  const { currentEval, player } = state, id = currentEval.t1.id;
  while (state.smokes.length >= 2) state.smokes.shift();
  smokeWall(x, z, 2.3, 2.6);
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const bits = [];
  for (let i = 0; i < 12; i++) {
    const m = makeParticle(currentEval, i, 1);
    m.position.set((Math.random() - 0.5) * 3.6, 0.3 + Math.random() * 1.7, (Math.random() - 0.5) * 3.6); g.add(m); bits.push(m);
  }
  let tick = 0.05;
  const touched = new Set();
  addEffect(g, 2.6, (k, step) => {
    bits.forEach((m, i) => { m.rotation.z += step * 3; m.position.y += Math.sin(k * 20 + i) * step * 0.4; });
    tick -= step;
    if (tick > 0) return;
    tick = 0.5;
    if (id === 'gewebe' && Math.hypot(player.x - x, player.z - z) < 2.4) player.hp = Math.min(player.maxHp, player.hp + 2);
    [...state.enemies].forEach(en => {
      if (Math.hypot(en.x - x, en.z - z) > 2.4 + en.r) return;
      if (id === 'feuer') en.burnT = Math.max(en.burnT || 0, 1);
      else if (id === 'kaelte' || id === 'wasser') en.chillT = Math.max(en.chillT || 0, 0.8);
      else if (id === 'blitz' || id === 'metall' || id === 'silikat') damageEnemy(en, 4 * player.mods.damageMult, id === 'blitz' ? 'electric' : 'normal');
      else if (!touched.has(en) && id === 'akustik' && en.ai) { touched.add(en); stun(en, 0.6); }
      else if (!touched.has(en) && id === 'signal') { touched.add(en); en.lagTimer = Math.max(en.lagTimer, 0.6); }
    });
  });
}

export function doRmbConstruct() {
  const { player, currentEval } = state;
  if (state.gameState !== 'playing' || player.rmbCd > 0) return;
  if (!constructsOn()) {
    sfx.ping();
    spawnFct('🔒 KONSTRUKT AB STUFE 3!', player.x, 2.6, player.z, '#fbbf24', 13);
    return;
  }
  sfx.init();
  const price = particleCost(20 * player.mods.constructCost);
  if (player.pool < price) { noParticles(); return; }
  const bound = spend(20 * player.mods.constructCost);
  player.rmbCd = 0.42; player.aimLock = 0.45; player.cast = player.castMax = 0.5; player.castPull = false; flashActionEl('actRmb'); note('construct');
  const before = new Set(state.constructs);
  const dirX = Math.sin(player.angle), dirZ = Math.cos(player.angle);

  if (isBuilt()) launch(bound);
  else if (currentEval.rmbKind === 'prism') {
    const myPrisms = state.constructs.filter(c => c.kind === 'prism' && !c.returning);
    if (myPrisms.length >= 3) { myPrisms[0].returning = true; myPrisms[0].stuck = false; }
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
    m.position.set(player.x + dirX * 1.1, 1.25 + (player.h || 0), player.z + dirZ * 1.1); dynamicGroup.add(m);
    state.constructs.push({ kind: 'prism', bound, mesh: m, x: m.position.x, z: m.position.z, vx: dirX * 18, vz: dirZ * 18, stuck: false, life: 12, returning: false, backDmg: 90 * player.mods.damageMult * player.mods.recallMult });
    sfx.electric();
  } else if (currentEval.rmbKind === 'anchor') {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: currentEval.accentHex, transparent: true, opacity: 0.85 }));
    m.rotation.x = Math.PI / 2; m.position.set(player.x + dirX * 1.1, 0.12 + (player.h || 0), player.z + dirZ * 1.1); dynamicGroup.add(m);
    state.constructs.push({ kind: 'anchor', bound, mesh: m, x: m.position.x, z: m.position.z, vx: dirX * 16, vz: dirZ * 16, stuck: false, life: 9, returning: false, tickDmg: 11 * player.mods.damageMult * player.mods.recallMult, backDmg: 60 * player.mods.damageMult * player.mods.recallMult });
    sfx.water();
  } else if (currentEval.rmbKind === 'cluster') {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: currentEval.colorHex, metalness: 0.95, roughness: 0.15 }));
    m.position.set(player.x + dirX * 1.0, 0.9 + (player.h || 0), player.z + dirZ * 1.0); dynamicGroup.add(m);
    state.constructs.push({ kind: 'cluster', bound, mesh: m, x: m.position.x, z: m.position.z, vx: dirX * 17, vz: dirZ * 17, stuck: false, life: 10, returning: false, outDmg: 60 * player.mods.damageMult * player.mods.recallMult, backDmg: 110 * player.mods.damageMult * player.mods.recallMult });
    sfx.hit();
  } else if (currentEval.rmbKind === 'fan') {
    sfx.ice();
    [-0.26, 0, 0.26].forEach(offset => {
      const ang = player.angle + offset;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 4), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
      m.rotation.x = Math.PI / 2; m.position.set(player.x + Math.sin(ang) * 1.0, 1.1 + (player.h || 0), player.z + Math.cos(ang) * 1.0); dynamicGroup.add(m);
      state.constructs.push({ kind: 'shard', bound: bound / 3, mesh: m, x: m.position.x, z: m.position.z, vx: Math.sin(ang) * 20, vz: Math.cos(ang) * 20, stuck: false, life: 0.7, returning: false, outDmg: 30 * player.mods.damageMult * player.mods.recallMult });
    });
  } else {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.0, 4), new THREE.MeshBasicMaterial({ color: currentEval.colorHex }));
    m.rotation.x = Math.PI / 2; m.rotation.z = player.angle;
    m.position.set(player.x + dirX * 1.0, 1.1 + (player.h || 0), player.z + dirZ * 1.0); dynamicGroup.add(m);
    state.constructs.push({ kind: 'dagger', bound, mesh: m, x: m.position.x, z: m.position.z, vx: dirX * 22, vz: dirZ * 22, stuck: false, life: 8, returning: false, outDmg: 80 * player.mods.damageMult * player.mods.recallMult });
    sfx.fire();
  }
  // Neue Konstrukte hängen kurz vor dem Körper, bis sie fertig geformt sind
  state.constructs.forEach(c => {
    if (before.has(c)) return;
    c.formT = FORM_TIME; c.ox = c.x - player.x; c.oz = c.z - player.z; c.oy = c.mesh.position.y - (player.h || 0);
  });
}

export function doRecycle() {
  const { player } = state;
  if (state.gameState !== 'playing') return;
  // Lose Partikel kannst du immer rufen, Konstrukte erst ab Stufe 3
  const active = !constructsOn() ? [] : state.constructs.filter(c => !c.returning);
  const loose = recallMotes();
  if (active.length === 0 && !loose) return;
  sfx.init(); sfx.snap(); flashActionEl('actRec'); player.cast = player.castMax = 0.55; player.castPull = true;
  if (active.length) { player.stats.recycles++; note('recycle'); }
  active.forEach(c => { c.returning = true; c.stuck = false; });
  spawnFct('RECYCLING!', player.x, 2.5, player.z, '#38bdf8', 13);
}

// Dreht zur Laufrichtung. Läufst du vom Gegner vor dir weg, gehst du rückwärts und behältst ihn im Blick
function faceMovement(player, mx, mz, dt) {
  const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  let goal = Math.atan2(mx, mz), near = null, best = 9;
  state.enemies.forEach(en => { const d = Math.hypot(en.x - player.x, en.z - player.z); if (d < best) { best = d; near = en; } });
  if (near) {
    const foe = Math.atan2(near.x - player.x, near.z - player.z);
    if (player.blocking || Math.abs(turnTo(goal, foe)) > 2.2) goal = foe; // Schild bleibt beim Gegner
  }
  player.angle += turnTo(goal, player.angle) * Math.min(1, dt * 14);
}

const onRing = c => state.enemies.filter(en => Math.hypot(en.x - c.x, en.z - c.z) < 1.25 + en.r);

export function symbiose() { doSymbiose(symApi()); }

function constructApi() {
  return {
    damage: (en, dmg, kind, kx, kz, bonus, label) => { if (state.enemies.includes(en)) damageEnemy(en, dmg, kind, kx, kz, bonus, label); },
    stun: (en, t) => { if (state.enemies.includes(en) && en.ai) stun(en, t); },
    burst: (...args) => spawnBurst(...args), arc: (...args) => spawnArcLine(...args), stream: (...args) => spawnReturn(...args),
    smoke: (x, z, r, t) => smokeWall(x, z, r, t),
    cover: (x, z, y) => pointInCover(x, z, 0.2, y),
    hitCover: (cv, dmg) => damageCover(cv, dmg, state.currentEval.t1.elem === 'frost'),
    hazards: (c, power) => {
      c.touched = c.touched || new Set();
      state.hazards.forEach(h => {
        if (!c.touched.has(h) && Math.hypot(h.x - c.x, h.z - c.z) < h.r + 0.4) { c.touched.add(h); touchHazard(h, attackElem(), power, hazardApi()); }
      });
      state.puddles.forEach(pd => { if (state.currentEval.t1.elem === 'frost' && Math.hypot(c.x - pd.x, c.z - pd.z) < pd.r) triggerPuddleInteraction(pd, 'frost'); });
    },
    transformer: tf => triggerTransformer(tf, true),
    returned: () => onConstructReturn(wegeApi())
  };
}

function symApi() {
  return {
    burst: (...args) => spawnBurst(...args),
    damage: (...args) => { ignoreWeak = true; damageEnemy(...args); ignoreWeak = false; },
    stun: (en, t) => { if (state.enemies.includes(en) && en.ai) stun(en, t); },
    spend, particleCost, noParticles,
    cover: (x, z, y) => pointInCover(x, z, 0.4, y),
    hitCover: (cv, dmg) => damageCover(cv, dmg, false),
    puddle: pd => triggerPuddleInteraction(pd, 'electric'),
    smoke: (x, z) => smokeWall(x, z, 2.6, 3)
  };
}

function routeApi() {
  return {
    burst: (...args) => spawnBurst(...args),
    damage: (en, dmg, kind, kx, kz, label) => { openUp(en); damageEnemy(en, dmg, kind, kx, kz, !!label, label); },
    stun: (en, t) => { if (state.enemies.includes(en) && en.ai) stun(en, t); },
    shockPuddle: pd => triggerPuddleInteraction(pd, 'electric'),
    element: (en, dmg) => elementStatus(en, dmg, true, false),
    hitCover: (cv, dmg) => damageCover(cv, dmg, false)
  };
}

// Umlenken zieht Partikel aus dem gemeinsamen Pool und lässt dich kurz ungeschützt
function payRoute(cost) {
  const { player } = state;
  if (!spend(cost[3] * player.mods.dashCost)) { noParticles(); return false; }
  player.blocking = false; player.noBlockT = 0.3;
  return true;
}

export function doDash() {
  const { player, currentEval, keys, joyMove } = state;
  if (state.gameState !== 'playing' || player.stunTimer > 0) return;
  // Manche Bewegungen haben einen zweiten Druck (zurück, zweiter Sprung)
  if (player.legAgain) { player.legAgain(); return; }
  if (player.dashCd > 0) return;
  sfx.init();
  const type = legsType(), leg = ROUTES[type].leg;
  if (!payRoute(leg)) return;
  player.stats.dashes++; note('dash'); flashActionEl('actDash');

  let mx = joyMove.active ? joyMove.dx : ((keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0));
  let mz = joyMove.active ? joyMove.dy : ((keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0));
  if (Math.hypot(mx, mz) < 0.1) { mx = Math.sin(player.angle); mz = Math.cos(player.angle); }
  else { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }

  player.dodgeFloor = 0; player.pulling = false;
  player.dashCd = leg[4] * (player.stage === 4 ? 0.75 : 1) * player.mods.dashCdMult;
  if (player.mods.vulnAfterDash) player.postDashVuln = 0.75;
  player.model.bootMat.opacity = 0.95;
  player.legT = 0.55;
  legRoute(type, mx, mz, ranked('legs', routeApi()));
  if (legsMark()) discover('legs', legsMark(), ROUTES[type].leg[0]);
  spawnBurst(player.x, 0.2, player.z, currentEval.colorHex, 9, 4, 0.3, 1.0);
}

export function doArm(side = 'rightArm') {
  const { player, currentEval } = state, cd = side === 'leftArm' ? 'armCd2' : 'armCd';
  if (state.gameState !== 'playing' || player[cd] > 0 || player.stunTimer > 0) return;
  const type = armType(side);
  if (!type) return; // linker Arm ohne Tätowierung
  if (player.stage < 2) { spawnFct('🔒 ARM-ROUTING AB STUFE 2!', player.x, 2.6, player.z, '#fbbf24', 13); return; }
  sfx.init();
  // Erzwungene Male wirken auch hier stärker und kosten mehr (ab gen 4)
  const strong = isForged() && armMark(side).forced;
  const cost = [...ROUTES[type].arm]; if (strong) cost[3] *= 1.5;
  if (!payRoute(cost)) return;
  player[cd] = 3.0;
  player.aimLock = 0.45;
  player.swingAnim = 'slash'; player.swingMax = player.swing = 0.42; player.swingDir = side === 'leftArm' ? -1 : 1; player.swingHeavy = false; player.swingId++;
  armRoute(type, ranked(side, routeApi()), strong);
  if (side === 'leftArm' && type.startsWith('h_')) discover('arm', type.split('_')[1], ROUTES[type].arm[0]);
}

export function setStance(s) {
  const { player } = state;
  if (player.stance !== s) {
    const baseDelay = player.stage === 1 ? 0.45 : player.stage === 2 ? 0.20 : player.stage === 3 ? 0.12 : 0.0;
    player.stanceLock = Math.max(0, baseDelay + player.mods.stanceDelayAdd);
  }
  player.stance = s;
  document.querySelectorAll('.mode-pill').forEach(p => p.classList.toggle('active', Number(p.dataset.stance) === s));
  [0, 1, 2].forEach(i => document.getElementById('mobStance' + i).classList.toggle('active', i === s));
  updateWeaponVisual();
  sfx.ui();
}

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const mouseVec2 = new THREE.Vector2();
const aimVec3 = new THREE.Vector3();

export function updateCombatStep(dt) {
  const { player, currentEval, keys, joyMove, joyAim } = state;
  if (state.daily) state.daily.time += dt;

  // Verbrauchte Partikel kommen nur zurück, wenn du sie auf dem Feld holst
  const cap = poolCap();
  if (player.poolDelay > 0) player.poolDelay -= dt;
  player.pool = Math.max(0, Math.min(cap, player.pool));
  if (player.attackCd > 0) player.attackCd -= dt;
  // Folgetreffer von Waffen, die mehrmals zustoßen
  for (let i = (state.followUps?.length || 0) - 1; i >= 0; i--) {
    const next = state.followUps[i];
    if ((next.t -= dt) <= 0) { state.followUps.splice(i, 1); next.run(); }
  }
  if (player.rmbCd > 0) player.rmbCd -= dt;
  if (player.dashCd > 0) player.dashCd -= dt;
  if (player.parryWindow > 0) player.parryWindow -= dt;
  if (player.stanceLock > 0) player.stanceLock -= dt;
  if (player.postDashVuln > 0) player.postDashVuln -= dt;

  // Stufe 4: der Symbiose-Ring dreht sich
  if (player.stage === 4) player.model.symbioseAura.rotation.z += dt * 2;
  if (player.legT > 0) player.legT -= dt;

  // Aim
  if (state.deviceMode === 'desktop') {
    mouseVec2.set(state.mouseNdc.x, state.mouseNdc.y);
    raycaster.setFromCamera(mouseVec2, camera);
    if (raycaster.ray.intersectPlane(groundPlane, aimVec3)) {
      state.aimWorld.x = aimVec3.x; state.aimWorld.z = aimVec3.z;
      player.angle = Math.atan2(aimVec3.x - player.x, aimVec3.z - player.z);
    }
  } else if (joyAim.active && Math.hypot(joyAim.dx, joyAim.dy) > 0.15) {
    player.angle = Math.atan2(joyAim.dx, joyAim.dy); // Zielen, Schlag beim Loslassen
  }

  // Movement
  let mx = 0, mz = 0;
  if (state.deviceMode === 'mobile' && joyMove.active) { mx = joyMove.dx; mz = joyMove.dy; }
  else {
    if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  }

  if (player.stunTimer > 0) { player.stunTimer -= dt; mx = 0; mz = 0; }
  if (player.aimLock > 0) player.aimLock -= dt;
  // Am Handy schaut die Figur dorthin, wohin du läufst. Nur beim Rückzug bleibt der Blick am Gegner
  const aiming = state.aimHold || (joyAim.active && Math.hypot(joyAim.dx, joyAim.dy) > 0.15);
  if (state.deviceMode === 'mobile' && !aiming && !(player.aimLock > 0) && Math.hypot(mx, mz) > 0.15) faceMovement(player, mx, mz, dt);
  if (player.comboTimer > 0) player.comboTimer -= dt;
  if (player.blocking) player.blockAge += dt;
  // Knöpfe ausgrauen, wenn die Partikel nicht reichen
  const legs = ROUTES[legsType()].leg, right = armType(), left = armType('leftArm');
  const short = (ids, amount) => ids.forEach(id => document.getElementById(id).classList.toggle('noparts', player.pool < amount));
  short(['mobDashBtn', 'actDash'], particleCost(legs[3] * player.mods.dashCost) * 0.75);
  if (right) short(['mobArmBtn'], particleCost(ROUTES[right].arm[3] * player.mods.dashCost) * 0.75);
  if (left) short(['mobArm2Btn'], particleCost(ROUTES[left].arm[3] * player.mods.dashCost) * 0.75);
  short(['mobRmbBtn', 'actRmb'], particleCost(20 * player.mods.constructCost));
  short(['mobSymBtn', 'actSym'], particleCost(SYM_COST));
  if (player.symCd > 0) player.symCd -= dt;
  const symTxt = player.symCd > 0 ? `${Math.ceil(player.symCd)}s` : 'FUSION';
  const symLbl = document.getElementById('mobSymLbl');
  if (symLbl.textContent !== symTxt) symLbl.textContent = symTxt;
  let charge = state.chargeStart ? Math.min(1, (performance.now() - state.chargeStart) / player.mods.chargeMs) : 0;
  aimArrow.scale.setScalar(1 + charge * 1.6);
  aimArrow.material.color.setHex(charge >= 1 ? 0xffffff : currentEval.colorHex);
  aimLine.visible = !!state.chargeStart || state.aimHold;
  // Kurz vor Ende der Abklingzeit losgelassene Schläge nicht verschlucken
  if (state.buffered) {
    state.buffered.t -= dt;
    if (player.attackCd <= 0 && player.stanceLock <= 0) { const b = state.buffered; state.buffered = null; player.angle = b.angle; doLmbAttack(b.heavy); }
    else if (state.buffered.t <= 0) state.buffered = null;
  }
  player.model.shieldMesh.material.opacity = 0; // der Schild besteht aus Partikeln, siehe guard.js

  // Auf einem Container bindet der Halt Partikel; ohne Vorrat rutschst du ab
  if (player.perch) {
    const cv = player.perch;
    player.pool = Math.max(0, player.pool - 12 * dt);
    if (!cv.alive || player.pool <= 1 || Math.abs(player.x - cv.x) > cv.w / 2 + 0.2 || Math.abs(player.z - cv.z) > cv.d / 2 + 0.2) player.perch = null;
  }

  if (player.glideT > 0) {
    if (player.glideKind === 'hover') {
      // Schwebeflug: senkrecht hoch; nur mit dem Stick treibst du langsam zur Seite
      const l = Math.hypot(mx, mz);
      const sp = l > 0.08 ? 6 * (state.puddles.some(pd => Math.hypot(player.x - pd.x, player.z - pd.z) < pd.r) ? 1.25 : 1) : 0;
      const follow = Math.min(1, dt * 8);
      player.vx += ((sp ? mx / l * sp : 0) - player.vx) * follow; player.vz += ((sp ? mz / l * sp : 0) - player.vz) * follow;
    } else {
      // Gleitflug: lenkbar, mit Schwung, über Deckungen hinweg
      const l = Math.hypot(mx, mz);
      if (l > 0.08) {
        const turn = Math.min(1, dt * 4.5);
        player.glideDx += (mx / l - player.glideDx) * turn; player.glideDz += (mz / l - player.glideDz) * turn;
        const n = Math.hypot(player.glideDx, player.glideDz) || 1; player.glideDx /= n; player.glideDz /= n;
      }
      const fast = state.puddles.some(pd => Math.hypot(player.x - pd.x, player.z - pd.z) < pd.r) ? 1.25 : 1;
      player.vx = player.glideDx * 10.5 * fast; player.vz = player.glideDz * 10.5 * fast;
    }
  } else if (player.dashTimer > 0) {
    const part = player.pulling ? Math.min(1, player.dashTimer / dt) : 1;
    player.dashTimer -= dt; player.vx = player.dashVx * part; player.vz = player.dashVz * part;
  } else if (Math.hypot(mx, mz) > 0.08) {
    const l = Math.hypot(mx, mz), sp = currentEval.speed * (player.hasteT > 0 ? 1.3 : 1) * (player.stance === 0 ? 0.92 : 1.0) * (player.blocking ? 0.4 : state.chargeStart || (state.fusion && state.fusion.phase === 'fuse') ? 0.6 : 1)
      * (legsType() === 'water' && state.covers.some(cv => !cv.alive && Math.abs(player.x - cv.x) < cv.w / 2 + 0.7 && Math.abs(player.z - cv.z) < cv.d / 2 + 0.7) ? 0.6 : 1)
      ;
    player.vx = (mx / l) * sp; player.vz = (mz / l) * sp;
  } else {
    // Nach dem Blitz-Sprint rutschst du weiter, nach dem Gleiten läuft der Film aus
    if (player.slide > 0) player.slide -= dt;
    const grip = player.slide > 0 ? 0.93 : 0.72;
    player.vx *= grip; player.vz *= grip;
  }

  // Zustand an die Animation der Figur weitergeben
  player.swing = Math.max(0, (player.swing || 0) - dt); player.cast = Math.max(0, (player.cast || 0) - dt); player.hasteT = Math.max(0, (player.hasteT || 0) - dt);
  const fusing = state.fusion && state.fusion.phase === 'fuse';
  const moveSpeed = Math.hypot(player.vx, player.vz);
  const turned = player.angle - (player.lastAngle ?? player.angle); player.lastAngle = player.angle;
  Object.assign(player.model.pose, {
    turn: dt > 0 ? Math.atan2(Math.sin(turned), Math.cos(turned)) / dt : 0,
    back: moveSpeed > 0.5 && (player.vx * Math.sin(player.angle) + player.vz * Math.cos(player.angle)) / moveSpeed < -0.35,
    speed: player.dashTimer > 0 || player.glideT > 0 ? 0 : Math.hypot(player.vx, player.vz),
    swing: player.swing > 0 ? 1 - player.swing / player.swingMax : -1, dir: player.swingDir || 1, heavy: !!player.swingHeavy, anim: player.swingAnim,
    cast: player.cast > 0 ? 1 - player.cast / player.castMax : -1, pull: !!player.castPull,
    charge: state.chargeStart ? charge : 0, block: player.blocking, dash: player.dashTimer > 0.02, stun: player.stunTimer > 0,
    glide: player.glideT > 0 ? Math.min(1, (player.glideMax - player.glideT) / 0.22, player.glideT / 0.3) : 0, hover: player.glideKind === 'hover'
  });
  player.model.bootMat.opacity += (0.28 - player.model.bootMat.opacity) * Math.min(1, dt * 6);
  player.x += player.vx * dt; player.z += player.vz * dt;
  if (player.pulling && player.dashTimer <= 0) { player.pulling = false; player.vx = player.vz = 0; }
  // Im Sprung geht es über Deckungen hinweg
  if (player.leapT > 0 || player.glideT > 0) {
    clampInside(player, 1);
  } else resolveEntityCollisions(player);
  applyHeight(player, dt, player.leapT > 0 || player.glideT > 0);

  playerGroup.position.set(player.x, player.h, player.z);
  updateRanks(dt);
  updateGuard(dt);
  updateRouting(dt, routeApi());
  updateMotes(dt);
  playerGroup.rotation.y = player.angle;
  aimGroup.position.set(player.x + Math.sin(player.angle) * 2.1, player.h, player.z + Math.cos(player.angle) * 2.1);
  aimGroup.rotation.y = player.angle;

  if (state.gateOpen && player.z < -15.5 && Math.abs(player.x) < 2.4) { enterNextArena(); return; }

  // Puddles
  state.puddles.forEach(p => {
    if (p.electricCd > 0) p.electricCd -= dt;
    if (p.electricTimer > 0) p.electricTimer -= dt;
    if (p.frozenTimer > 0) { p.frozenTimer -= dt; p.mat.color.setHex(0xbae6fd); p.mat.emissive.setHex(0x38bdf8); }
    else if (p.electricTimer > 0) { p.mat.color.setHex(0x6b21a8); p.mat.emissive.setHex(0xa855f7); }
    else { p.mat.color.setHex(0x0c4a6e); p.mat.emissive.setHex(0x082f49); }
  });

  updateWege(dt, wegeApi());
  updateSenses(dt, routeApi());
  updateInnate(dt);
  updateCombo(dt);

  // Constructs & Faden-Spannung
  state.tetherLines.forEach(l => { scene.remove(l); l.geometry.dispose(); });
  state.tetherLines = [];
  for (let i = state.constructs.length - 1; i >= 0; i--) {
    const c = state.constructs[i];
    if (!constructsOn()) c.returning = true;
    if (c.formT > 0 && !c.returning) {
      c.formT -= dt;
      c.x = player.x + c.ox; c.z = player.z + c.oz; c.mesh.position.set(c.x, (player.h || 0) + c.oy, c.z);
      continue;
    }
    c.formT = 0; c.life -= dt;
    if (c.v2) { updateConstruct(c, dt, constructApi()); continue; }
    if (c.kind === 'prism') c.mesh.rotation.y += dt * 3;
    if (c.kind === 'cluster') c.mesh.rotation.z += dt * 6;
    if (c.returning) {
      const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz) || 1;
      if (!c.retSpeed) {
        // Kreis: wer beim Zurückziehen noch darauf steht, wird mitgerissen
        if (c.kind === 'anchor') onRing(c).forEach(en => damageEnemy(en, c.backDmg, currentEval.t1.elem, 0, 0, true, 'SOG!'));
        c.hit = new Set(); c.retSpeed = 5; c.mesh.position.y = Math.max(0.6, c.mesh.position.y);
      }
      c.retSpeed = Math.min(20, c.retSpeed + 18 * dt);
      const step = Math.min(d, c.retSpeed * dt);
      c.x += (dx / d) * step; c.z += (dz / d) * step;
      c.mesh.position.set(c.x, c.mesh.position.y, c.z);
      // Prisma und Metall-Cluster schlagen auf dem Rückweg zu
      if (c.backDmg && c.kind !== 'anchor') [...state.enemies].forEach(en => {
        if (c.hit.has(en) || Math.hypot(en.x - c.x, en.z - c.z) > en.r + 0.85) return;
        c.hit.add(en);
        damageEnemy(en, c.backDmg, c.kind === 'cluster' ? 'electric' : 'mind', 0, 0, true, c.kind === 'cluster' ? 'KIPP-PUNKT!' : 'SCHNITT!');
        if (c.kind === 'cluster') state.hitstopTimer = 0.045;
      });
      if (d < 1.1) {
        dynamicGroup.remove(c.mesh); state.constructs.splice(i, 1);
        player.pool = Math.min(poolCap(), player.pool + (c.bound || 0));
        onConstructReturn(wegeApi());
        spawnBurst(player.x, 1.2, player.z, currentEval.colorHex, 5, 2.5, 0.25, 1);
        continue;
      }
      // Sichtbarer Strom hinter dem zurückfliegenden Konstrukt
      if (Math.random() < dt * 30) spawnReturn(c.x, c.mesh.position.y, c.z, currentEval.colorHex, 7);
    } else if (!c.stuck) {
      c.x += c.vx * dt; c.z += c.vz * dt; c.mesh.position.set(c.x, c.mesh.position.y, c.z);
      if (c.outDmg) {
        const foe = state.enemies.find(en => Math.hypot(en.x - c.x, en.z - c.z) < en.r + 0.4 && Math.abs(c.mesh.position.y - 1.1 - (en.h || 0)) < 1.3);
        const wall = pointInCover(c.x, c.z, 0.15, c.mesh.position.y);
        state.puddles.forEach(pd => { if (currentEval.t1.elem === 'frost' && Math.hypot(c.x - pd.x, c.z - pd.z) < pd.r) triggerPuddleInteraction(pd, 'frost'); });
        if (foe) {
          damageEnemy(foe, c.outDmg, currentEval.t1.elem, c.vx / 22, c.vz / 22);
        }
        if (wall) damageCover(wall, c.outDmg, currentEval.t1.elem === 'frost');
        c.touched = c.touched || new Set();
        state.hazards.forEach(h => {
          if (!c.touched.has(h) && Math.hypot(h.x - c.x, h.z - c.z) < h.r + 0.4) { c.touched.add(h); touchHazard(h, attackElem(), c.outDmg, hazardApi()); }
        });
        if (foe || wall || c.life <= 0) { c.outDmg = 0; c.stuck = true; c.vx = 0; c.vz = 0; }
      }
      if (pointInCover(c.x, c.z, 0.25, c.mesh.position.y) || outside(c.x, c.z, 0.8)) { c.stuck = true; c.vx = 0; c.vz = 0; }
      if (c.kind === 'prism' || c.kind === 'anchor' || c.kind === 'cluster') { c.vx *= 0.92; c.vz *= 0.92; if (Math.hypot(c.vx, c.vz) < 1.2) c.stuck = true; }
    }
    if (!c.returning && c.kind === 'prism') state.transformers.forEach(tf => { if (Math.hypot(tf.x - c.x, tf.z - c.z) < 2.6) triggerTransformer(tf, true); });
    if (!c.returning && c.kind === 'anchor' && c.stuck) state.enemies.forEach(en => {
      const dx = c.x - en.x, dz = c.z - en.z, d = Math.hypot(dx, dz);
      if (d > 0.6 && d < 4.2 && en.type !== 'dummy' && en.type !== 'armorDummy') { en.x += dx / d * 1.6 * dt; en.z += dz / d * 1.6 * dt; }
    });
    if (c.kind === 'prism') {
      const dist = Math.hypot(player.x - c.x, player.z - c.z), tense = dist > 11.5;
      if (tense) player.pool = Math.max(0, player.pool - (dist - 11.5) * 0.45 * dt);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(player.x, 1.25, player.z), new THREE.Vector3(c.x, 1.25, c.z)]),
        new THREE.LineBasicMaterial({ color: tense ? 0xef4444 : 0xfbbf24 })
      );
      scene.add(line); state.tetherLines.push(line);
    }
    // Liegende Konstrukte halten ihre Partikel, bis du sie zurückholst
    if (c.stuck && Math.random() < dt * 3) spawnBurst(c.x, c.mesh.position.y - groundY(c.x, c.z), c.z, currentEval.colorHex, 1, 0.5, 0.45, 1.6);
  }

  // Liegende Kreise schaden, solange jemand darauf steht (bis ihre Kraft nachlässt)
  state.enemies.forEach(en => { if (en.ringT > 0) en.ringT -= dt; });
  state.constructs.forEach(c => {
    if (!c.tickDmg || c.returning || !c.stuck) return;
    const live = c.life > 0;
    c.mesh.material.opacity = live ? 0.85 : 0.3;
    if (!live) return;
    c.mesh.rotation.z += dt * 2.5;
    onRing(c).forEach(en => {
      if (en.ringT > 0) return; // mehrere Kreise übereinander zählen nur einmal
      en.ringT = 0.5;
      damageEnemy(en, c.tickDmg, currentEval.t1.elem);
    });
  });

  updateHazards(dt, hazardApi());
  updateFormations(dt, currentEval);
  updateSymbiose(dt, symApi());
  if (state.gameMode === 'story') {
    if (state.story?.midAt) { saveMid(state.story.midAt); state.story.midAt = 0; }
    updateRaid(dt, createEnemy);
    updateStory(dt, { spawnPack, cleared: storyCleared, gate: gateStory, route: (acts, turns) => change(x => { x.acts = acts; x.turns = turns; }) });
    if (state.story) updateFragments(dt, { pickup: (f, n, bonus) => { sfx.pickup(); spawnFct(`✦ +${bonus}`, player.x, 2.9, player.z, '#fde68a', 18); showToast(`✦ Fragment ${n}/12 gesichert: „${f.title}“`); } });
    updateCamp(dt, { rest: openRest, pickup: v => { sfx.pickup(); spawnFct(`✦ ${v} zurück!`, player.x, 2.9, player.z, '#c4b5fd', 18); } });
    if (state.gameState !== 'playing') return; // Prägung oder Sieg unterbrechen den Schritt
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i]; p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = (p.y ?? 1.05) + (p.vy || 0) * dt; p.mesh.position.set(p.x, p.y, p.z);
    const hitCov = pointInCover(p.x, p.z, 0.15, p.y);
    if (hitCov) { damageCover(hitCov, p.dmg, p.kind === 'frost'); dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); continue; }
    if (p.fromPlayer) {
      state.puddles.forEach(pd => { if (p.kind === 'frost' && Math.hypot(p.x - pd.x, p.z - pd.z) < pd.r) triggerPuddleInteraction(pd, 'frost'); });
      let hitEn = false;
      for (const en of state.enemies) {
        if (Math.hypot(en.x - p.x, en.z - p.z) < en.r + 0.4 && Math.abs(p.y - 1.05 - (en.h || 0)) < 1.3) { damageEnemy(en, p.dmg, p.kind); hitEn = true; break; }
      }
      if (hitEn || p.life <= 0) { dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
    } else {
      if (Math.hypot(player.x - p.x, player.z - p.z) < player.r + 0.4 && Math.abs(p.y - 1.05 - (player.h || 0)) < 1.3) {
        const result = damagePlayer(p.dmg, false, { x: p.x - p.vx, z: p.z - p.vz, shot: p.kind }, false);
        if (result === 'parry') { p.fromPlayer = true; p.vx *= -1.4; p.vz *= -1.4; p.dmg *= 3; p.life = 1.2; p.kind = 'normal'; }
        else if (result !== 'dodge') { dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
      }
      else if (p.life <= 0) { dynamicGroup.remove(p.mesh); state.projectiles.splice(i, 1); }
    }
  }

  // Brennende Gegner
  [...state.enemies].forEach(en => {
    if (!(en.burnT > 0)) return;
    en.burnT -= dt; en.burnTick = (en.burnTick || 0) - dt;
    if (en.burnTick <= 0 && en.burnT > 0) { en.burnTick = 0.7; spawnBurst(en.x, 1.4, en.z, 0xf97316, 3, 2, 0.3, 2); en.hp = Math.max(1, en.hp - 4); spawnFct('-4', en.x, 2.2, en.z, '#fb923c', 12); }
  });

  // Enemies
  updateSquad(dt);
  state.enemies.forEach(en => {
    en.hpBar.scale.x = Math.max(0.01, en.hp / en.maxHp);
    en.hpBarBg.lookAt(camera.position);
    updateBadge(en, dt);
    // Rückstoß ausgleiten lassen, Gegner beim Treffer kurz stauchen
    en.x += en.kx * dt; en.z += en.kz * dt;
    const damp = Math.exp(-10 * dt); en.kx *= damp; en.kz *= damp;
    animateReaction(en, dt);
    const squash = Math.max(0, en.hurtFlash) * 1.4, b = en.baseScale;
    en.model.group.scale.set(b * (1 + squash), b * (1 - squash), b * (1 + squash));
    resolveEntityCollisions(en);
    if (en.hurtFlash > 0) { en.hurtFlash -= dt; en.model.torsoMat.emissive.setHex(0xffffff); en.model.torsoMat.emissiveIntensity = 0.7; }
    else { en.model.torsoMat.emissive.setHex(0x000000); en.model.torsoMat.emissiveIntensity = 0; }
    if (en.type === 'dummy' || en.type === 'armorDummy') return;
    if (en.lagTimer > 0) { en.lagTimer -= dt; en.tele.material.opacity = 0; if (en.ai === 'windup') { en.ai = 'position'; en.atkTimer = 1; } return; }

    let slowMult = 1.0;
    state.puddles.forEach(p => { if (p.frozenTimer > 0 && Math.hypot(en.x - p.x, en.z - p.z) < p.r) { slowMult = 0.45; en.chillT = Math.max(en.chillT || 0, 0.3); } });
    if (en.chillT > 0) { en.chillT -= dt; slowMult = Math.min(slowMult, 0.55); }
    updateEnemyAI(en, dt * enemyTime(en), slowMult, {
      burst: spawnBurst,
      hitCover: (cov, dmg) => damageCover(cov, dmg),
      hit: (dmg, src, unblockable) => damagePlayer(dmg * enemyPower(src), false, src, unblockable),
      shoot: (src, ang) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: src.type === 'ghost' ? 0xc084fc : src.type === 'fluid' ? 0xff4a2a : 0x22d3ee }));
        const y = 1.05 + (src.h || 0), flight = Math.max(0.15, Math.hypot(player.x - src.x, player.z - src.z) / 14);
        m.position.set(src.x, y, src.z); dynamicGroup.add(m);
        state.projectiles.push({ fromPlayer: false, kind: src.type, mesh: m, x: src.x, z: src.z, vx: Math.sin(ang) * 14, vz: Math.cos(ang) * 14, dmg: src.dmg * enemyPower(src) * (src.type === 'ghost' ? 0.7 : 1), life: 1.6, y, vy: ((player.h || 0) + 1.05 - y) / flight });
      }
    });
    updateIcons(en);
    resolveEntityCollisions(en);
    applyHeight(en, dt);
    en.model.group.position.y = en.h + (en.type === 'ghost' ? 0.15 + Math.sin(performance.now() * 0.004) * 0.12 : 0);
    en.model.group.position.x = en.x; en.model.group.position.z = en.z;
    en.model.group.rotation.y = en.angle;
    en.model.tick?.(en, dt);
  });

  // FX cleanup
  updateEffects(dt);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]; p.life -= dt;
    if (p.home) {
      const q = p.mesh.position, dx = player.x - q.x, dy = player.h + 1.2 - q.y, dz = player.z - q.z, d = Math.hypot(dx, dy, dz);
      p.speed += 30 * dt;
      if (d < 0.4 || p.life <= 0) { dynamicGroup.remove(p.mesh); state.particles.splice(i, 1); continue; }
      const step = Math.min(1, p.speed * dt / d);
      q.x += dx * step; q.y += dy * step; q.z += dz * step;
      continue;
    }
    p.vy -= p.grav * dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt); p.mesh.position.z += p.vz * dt;
    p.mesh.material.opacity = Math.max(0, p.life / p.maxLife) * (p.alpha || 1);
    if (p.grow) p.mesh.scale.multiplyScalar(Math.max(0.5, 1 + p.grow * dt));
    if (p.spin) p.mesh.rotation.z += p.spin * dt;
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

// Gegner-KI: Positionieren, Flankieren, abwechselnd angreifen, Ausweichen, Deckung nutzen
import { state } from '../state.js';
import { toon, flat } from '../world/comicStyle.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { groundY, DOCK } from '../world/terrain.js';
import { inSmoke, smokeBetween } from './routing.js';
import { updateWarden } from './bossWarden.js';
import { updateRule } from './deepRules.js';
import { updateNachhall } from './bossEcho.js';
import { squadGoal, squadDone } from './squad.js';
import { isWeakTarget, weakMult } from './weakness.js';

const THREE = window.THREE;
const RANGED = { fluid: true, ghost: true };
const WINDUP = { breaker: 0.75, boss: 0.7, fluid: 0.7, ghost: 0.55 };
const DODGE = { breaker: 0.15, boss: 0.3, fluid: 0.55, ghost: 0.7 };

export function initEnemyAI(en) {
  en.ai = 'position'; en.t = 0; en.orbit = Math.random() < 0.5 ? -1 : 1; en.dodgeCd = 1; en.seenSwing = 0;
  en.move = 'swing'; en.attacks = 0; en.guard = false; en.think = Math.random();
  const shield = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 10, 32, Math.PI * 0.8), flat(0x7df3ff, 0.9));
  shield.rotation.set(Math.PI / 2, 0, Math.PI * 0.1); shield.position.set(0, 1.35, 0.15);
  const stars = new THREE.Group(); stars.position.y = 3.05;
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flat(0xffe066));
    s.position.set(Math.cos(i * 2.09) * 0.45, 0, Math.sin(i * 2.09) * 0.45); stars.add(s);
  }
  shield.visible = stars.visible = false;
  en.model.group.add(shield, stars);
  // Konterfenster nach einem Angriff: gelber Bodenring (Sterne nur bei echter Betäubung)
  const open = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 32), flat(0xffd23f, 0.85));
  open.rotation.x = -Math.PI / 2; open.position.y = 0.09; open.visible = false;
  en.model.group.add(open);
  en.shieldIcon = shield; en.stunIcon = stars; en.openIcon = open;
}

export function stun(en, time) {
  en.ai = 'stunned'; en.t = time * (en.type === 'boss' ? 0.6 : 1); en.tele.material.opacity = 0;
}

// Wie wirkt ein Nahkampftreffer? Belohnt Timing, Position und schwere Schläge
export function resolveHit(en, heavy) {
  if (en.type === 'dummy' || en.type === 'armorDummy') return { mult: 1, label: '' };
  const p = state.player, dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1;
  const facing = (Math.sin(en.angle) * dx + Math.cos(en.angle) * dz) / d;
  if (en.ai === 'stunned' || en.ai === 'recover') return { mult: 1.7 + p.mods.counterBonus, label: 'KONTER!' };
  if (facing < -0.2) return { mult: 1.5 + p.mods.counterBonus, label: 'FLANKE!' };
  // Falsche Haltung: weder Deckung brechen noch unterbrechen (im ersten Akt noch verziehen)
  const wrong = (state.story?.area || 0) >= 5 && isWeakTarget(en) && weakMult(en, p.stance) < 1;
  if (en.guard) {
    if (!heavy || wrong) { sfx.ping(); return { mult: 0.15, label: 'GEBLOCKT', blocked: true }; }
    stun(en, 1.1);
    return { mult: 1, label: 'DECKUNG GEBROCHEN!' };
  }
  if (!wrong && en.ai === 'windup' && (heavy || RANGED[en.type]) && en.type !== 'boss') { stun(en, 0.6); return { mult: 1.2, label: 'UNTERBROCHEN!' }; }
  return { mult: 1, label: '' };
}

function blocked(x1, z1, x2, z2, m = 0.6) {
  for (const c of state.covers) {
    if (!c.alive || c === state.player.perch) continue;
    for (let i = 1; i < 10; i++) {
      const x = x1 + (x2 - x1) * i / 10, z = z1 + (z2 - z1) * i / 10;
      if (Math.abs(x - c.x) < c.w / 2 + m && Math.abs(z - c.z) < c.d / 2 + m) return c;
    }
  }
  return null;
}

// Zum Ziel laufen und dabei um Deckungen herumgehen
function walk(en, tx, tz, speed, dt) {
  // Liegt das Ziel oben, erst zum Fuß der nächsten Rampe laufen
  if (groundY(tx, tz) - (en.h || 0) > 0.45 && !(Math.abs(en.x) > DOCK.x && Math.abs(en.z) > DOCK.half)) {
    const sx = Math.sign(tx), sz = Math.sign(en.z) || 1, footX = sx * (DOCK.x + 1.6);
    const lined = Math.abs(en.x - footX) < 1.3 && Math.abs(en.z) >= DOCK.ramp - 0.3;
    tx = footX; tz = sz * (lined ? DOCK.half - 1 : DOCK.ramp + 0.8);
  }
  // Breite Gegner (Bosse) brauchen mehr Platz, sonst bleiben sie an Ecken hängen
  const room = Math.max(0.6, en.r + 0.05);
  const c = blocked(en.x, en.z, tx, tz, room);
  if (c) {
    let best = null, bd = 1e9;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const x = c.x + sx * (c.w / 2 + room + 0.5), z = c.z + sz * (c.d / 2 + room + 0.5);
      const d = Math.hypot(x - en.x, z - en.z), total = d + Math.hypot(tx - x, tz - z);
      if (d > 0.5 && !blocked(en.x, en.z, x, z, room) && total < bd) { bd = total; best = [x, z]; }
    });
    if (best) [tx, tz] = best;
  }
  const dx = tx - en.x, dz = tz - en.z, d = Math.hypot(dx, dz);
  if (d < 0.25) return;
  const step = Math.min(d, speed * dt);
  en.x += dx / d * step; en.z += dz / d * step;
  en.animTime += dt * speed * 2.6;
  en.model.legL.rotation.x = Math.sin(en.animTime) * 0.45;
  en.model.legR.rotation.x = -Math.sin(en.animTime) * 0.45;
}

function startAttack(en) {
  en.stuckT = 0;
  en.attacks++;
  if (en.type === 'boss') en.move = en.dome ? 'slam' : ['swing', 'lunge', 'slam'][en.attacks % 3];
  // Panzer mischen ab dem zweiten Akt einen Stampfer ein, den man nicht blocken kann
  else if (en.type === 'breaker') en.move = !en.small && state.gameMode === 'story' && state.wave > 5 && en.attacks % 3 === 0 ? 'slam' : 'swing';
  en.ai = 'windup'; en.windupMax = en.move === 'slam' ? 1.1 : WINDUP[en.type] * (0.85 + Math.random() * 0.4);
  // Gelernt, dass du viel ausweichst: manche Schläge kommen verzögert
  if (state.learned?.delay && Math.random() < 0.45) { en.windupMax *= 1.6; spawnFct('…', en.x, 3.0, en.z, '#c4b5fd', 16); }
  en.t = en.windupMax;
  // Violett = nicht blockbar, ausweichen!
  en.tele.material.color.setHex(en.move === 'slam' ? 0xa855f7 : 0xef4444);
}

export function updateEnemyAI(en, dt, slow, api) {
  if (en.extra) updateRule(en, dt, api);
  if (en.warden) return updateWarden(en, dt, slow, api, walk);
  if (en.nach) return updateNachhall(en, dt, slow, api, walk);
  if (en.ctl && en.ctl.update(en, dt, slow, api, walk)) return;
  // Ein Trugbild zieht die Angriffe auf sich
  const p = state.decoy || state.player;
  const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1;
  const toPlayer = Math.atan2(dx, dz);
  const ranged = RANGED[en.type];
  const enraged = en.type === 'boss' && en.hp < en.maxHp * 0.5;
  const speed = en.spd * slow * (enraged ? 1.2 : 1);
  const aimLocked = en.ai === 'windup' && en.t < 0.2;

  if (en.ai !== 'stunned' && en.ai !== 'recover' && !aimLocked) en.angle = toPlayer;
  en.t -= dt; en.atkTimer -= dt; en.dodgeCd -= dt;

  // Auf deine Schläge reagieren: zur Seite springen
  if (p.swingId !== en.seenSwing) {
    en.seenSwing = p.swingId;
    if (d < 5 && en.dodgeCd <= 0 && (en.ai === 'position' || en.ai === 'retreat') && Math.random() < DODGE[en.type]) {
      const side = Math.random() < 0.5 ? -1 : 1;
      en.kx = (Math.cos(toPlayer) * side - Math.sin(toPlayer) * 0.5) * 16;
      en.kz = (-Math.sin(toPlayer) * side - Math.cos(toPlayer) * 0.5) * 16;
      en.dodgeCd = 2.2;
      spawnFct('AUSGEWICHEN', en.x, 2.9, en.z, '#cbd5e1', 12);
    }
  }

  // Abstand untereinander halten
  state.enemies.forEach(o => {
    if (o === en) return;
    const gap = en.small || o.small ? 1.4 : 2.2;
    const ox = en.x - o.x, oz = en.z - o.z, od = Math.hypot(ox, oz);
    if (od > 0.01 && od < gap) { en.x += ox / od * (gap - od) * dt * 2; en.z += oz / od * (gap - od) * dt * 2; }
  });

  // Im Rauch verlieren sie dich und greifen nicht neu an
  if (inSmoke(p.x, p.z) || smokeBetween(en.x, en.z, p.x, p.z)) en.atkTimer = Math.max(en.atkTimer, 0.4);

  // Nur wenige greifen gleichzeitig an, die anderen suchen die Flanke
  // Bis Welle 2 greift genau einer an, danach höchstens ein Nah- und ein Fernkämpfer
  const story = state.gameMode === 'story';
  const attackers = state.enemies.filter(o => o !== en && (o.ai === 'engage' || o.ai === 'windup') && ((state.wave < 3 && !story) || !!RANGED[o.type] === !!ranged)).length;
  const goal = en.ai === 'position' ? squadGoal(en, p, d) : null; // Rolle in der Gruppe
  const maxAttackers = goal?.most ?? (story && !ranged ? 3 : 1);

  // Sicherheitsnetz: hängt ein Boss fern von dir an einer Deckung, bricht er sie
  if (en.type === 'boss') {
    en.stuckT = d > 8 && (en.ai === 'position' || en.ai === 'engage') ? (en.stuckT || 0) + dt : 0;
    if (en.stuckT > 3) {
      en.stuckT = 0;
      const wall = blocked(en.x, en.z, p.x, p.z, en.r + 0.6);
      if (wall) api.hitCover(wall, 999);
    }
  }

  if (en.ai === 'stunned') {
    if (en.t <= 0) { en.ai = 'retreat'; en.t = 0.8; }
  } else if (en.ai === 'recover') {
    if (en.t <= 0) { en.ai = 'retreat'; en.t = 0.9; }
  } else if (en.ai === 'retreat') {
    walk(en, en.x - dx / d * 3 + dz / d * en.orbit * 2, en.z - dz / d * 3 - dx / d * en.orbit * 2, speed * 0.9, dt);
    if (en.t <= 0) en.ai = 'position';
  } else if (en.ai === 'position') {
    en.think -= dt;
    if (en.think <= 0) { en.think = 1.5 + Math.random() * 2; if (Math.random() < 0.45) en.orbit *= -1; }
    if (ranged) {
      // Fernkämpfer: Abstand halten, seitlich laufen, hinter Deckung nachladen
      const cover = en.atkTimer > 0.8 && state.covers.filter(c => c.alive)
        .sort((a, b) => Math.hypot(a.x - en.x, a.z - en.z) - Math.hypot(b.x - en.x, b.z - en.z))[0];
      if (goal && d >= 5.5) walk(en, goal.x, goal.z, speed * goal.pace, dt);
      else if (d < 5.5) walk(en, en.x - dx / d * 4 + dz / d * en.orbit * 3, en.z - dz / d * 4 - dx / d * en.orbit * 3, speed, dt);
      else if (cover && Math.hypot(cover.x - p.x, cover.z - p.z) > 4) {
        const cx = cover.x - p.x, cz = cover.z - p.z, cd = Math.hypot(cx, cz) || 1;
        walk(en, cover.x + cx / cd * 2.2, cover.z + cz / cd * 2.2, speed * 0.85, dt);
      } else {
        const a = Math.atan2(en.x - p.x, en.z - p.z) + en.orbit * 0.5;
        walk(en, p.x + Math.sin(a) * 8.5, p.z + Math.cos(a) * 8.5, speed * 0.75, dt);
      }
      if (en.atkTimer <= 0 && d < 13 && !(goal && !goal.strike) && attackers < maxAttackers && !blocked(en.x, en.z, p.x, p.z)) startAttack(en);
    } else if (goal) {
      // Nahkämpfer: Platz in der Gruppe halten, auf Zeichen angreifen
      walk(en, goal.x, goal.z, speed * goal.pace, dt);
      if (en.atkTimer <= 0 && goal.strike && attackers < maxAttackers) { en.ai = 'engage'; en.t = 3; }
    } else {
      // Nahkämpfer: kreisen und von hinten kommen
      const now = Math.atan2(en.x - p.x, en.z - p.z), behind = p.angle + Math.PI;
      const diff = Math.atan2(Math.sin(behind - now), Math.cos(behind - now));
      const a = now + Math.max(-0.55, Math.min(0.55, diff)) + en.orbit * 0.22;
      walk(en, p.x + Math.sin(a) * 4.6, p.z + Math.cos(a) * 4.6, speed * 0.8, dt);
      if (en.atkTimer <= 0 && attackers < maxAttackers && d < 9) { en.ai = 'engage'; en.t = 2.5; }
    }
  } else if (en.ai === 'engage') {
    walk(en, p.x, p.z, speed * 1.15, dt);
    if (d < (en.type === 'boss' && en.attacks % 3 === 0 ? 6.5 : 2.9)) startAttack(en);
    else if (en.t <= 0) { en.ai = 'position'; en.atkTimer = 0.8; }
  } else if (en.ai === 'windup') {
    const k = 1 - Math.max(0, en.t) / en.windupMax;
    en.tele.material.opacity = 0.2 + k * 0.6;
    en.tele.position.set(en.x, 0.06 + (en.h || 0), en.z);
    if (ranged) {
      en.tele.rotation.z = en.angle;
      en.tele.position.x += Math.sin(en.angle) * 3.1; en.tele.position.z += Math.cos(en.angle) * 3.1;
    } else {
      en.tele.scale.setScalar(en.move === 'slam' ? 1.5 : 1);
      en.model.armR.rotation.x = -2.2 * k; en.model.armL.rotation.x = en.move === 'slam' ? -2.2 * k : 0;
    }
    // Finte: Angriff antäuschen und abbrechen, damit blindes Blocken sich nicht lohnt
    // Gelernt, dass du gern parierst: öfter antäuschen
    if (!ranged && state.wave >= 4 && en.move === 'swing' && en.attacks % (state.learned?.feint ? 2 : 3) === (state.learned?.feint ? 1 : 2) && k > 0.45) {
      en.ai = 'position'; en.atkTimer = 0.35; en.tele.material.opacity = 0;
      spawnFct('FINTE!', en.x, 2.9, en.z, '#fbbf24', 12);
    } else if (en.t <= 0) {
      en.tele.material.opacity = 0;
      if (ranged) {
        // Vorhalten: auf den Punkt zielen, an dem du gleich sein wirst
        const lead = d / 14 * 0.8;
        const ang = Math.atan2(p.x + p.vx * lead - en.x, p.z + p.vz * lead - en.z);
        (en.type === 'ghost' ? [-0.2, 0, 0.2] : [0]).forEach(o =>
          api.shoot(en, ang + o));
        en.orbit *= -1;
      } else {
        if (en.move === 'lunge') { en.kx = Math.sin(en.angle) * 34; en.kz = Math.cos(en.angle) * 34; }
        const reach = en.move === 'slam' ? 4.4 : en.move === 'lunge' ? 4.8 : 3.4;
        const front = (Math.sin(en.angle) * dx + Math.cos(en.angle) * dz) / d;
        // Stehst du auf einem Container, schlagen sie ihn kaputt
        if (p.perch && d < reach + 1) api.hitCover(p.perch, en.dmg * 2.5);
        api.burst(en.x, 0.4, en.z, en.move === 'slam' ? 0xa855f7 : 0xf43f5e, 10, 5.5, 0.3, 1.2);
        if (!state.decoy && d < reach && Math.abs((p.h || 0) - (en.h || 0)) < 1.2 && (en.move === 'slam' || front > 0.35)) api.hit(en.dmg * (en.move === 'slam' ? 1.3 : 1), en, en.move === 'slam');
      }
      squadDone(en);
      if (en.ai === 'windup') { en.ai = 'recover'; en.t = en.type === 'boss' ? 1.0 : 1.2; }
      en.atkTimer = en.cd * (enraged ? 0.55 : 1) * (0.8 + Math.random() * 0.5);
      en.model.armR.rotation.x = 0.5; en.model.armL.rotation.x = 0;
    }
  }

  if (en.ai !== 'windup') {
    en.model.armR.rotation.x *= 0.85; en.model.armL.rotation.x *= 0.85;
  }
  // Brecher und Boss halten die Deckung oben, solange sie nicht angreifen
  en.guard = en.shieldActive && !ranged && !(en.burnT > 0 || en.chillT > 0) && (en.ai === 'position' || en.ai === 'engage' || en.ai === 'retreat');
}

export function updateIcons(en) {
  en.shieldIcon.visible = en.guard && en.ai !== 'stunned';
  en.stunIcon.visible = en.ai === 'stunned';
  en.openIcon.visible = en.ai === 'recover' && !en.warden; // der Wächter bleibt dabei gepanzert
  en.stunIcon.rotation.y += 0.09;
}

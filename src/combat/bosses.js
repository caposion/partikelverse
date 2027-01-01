// Bosse ab Gebiet 15. Jeder hat eine eigene Regel:
// update = eigener Ablauf (false = normale Gegner-KI läuft weiter), filter = wie viel Schaden durchkommt
import { state } from '../state.js';
import { toon, flat } from '../world/comicStyle.js';
import { buildCharacterMesh } from '../world/characterMesh.js';
import { spawnFct, sfx, showToast } from '../ui/hud.js';
import { dynamicGroup } from '../world/arena3d.js';
import { kalHelp } from '../ui/storyUi.js';
import { beyond } from './bossWarden.js';

const THREE = () => window.THREE;
const airborne = p => p.dashTimer > 0 || p.glideT > 0 || p.leapT > 0 || (p.h || 0) > 0.6;
const gone = list => { list.forEach(m => dynamicGroup.remove(m)); list.length = 0; };
const add = mesh => { dynamicGroup.add(mesh); return mesh; };
const disc = (r, color, opacity, x, z, y = 0.08) => {
  const m = new (THREE().Mesh)(new (THREE().CircleGeometry)(r, 20), flat(color, opacity));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return add(m);
};

// ---------- Gebiet 15: Brücken-Riegel ----------
// Feste Sperre mit umlaufenden Balken. Erst die beiden Anker, dann der Kern.
function barrierModel(anchor) {
  const T = THREE(), group = new T.Group(), body = toon({ color: anchor ? 0x6b4a32 : 0x4a5568 }), dark = toon({ color: 0x1f252e });
  const part = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m; };
  if (anchor) {
    part(new T.CylinderGeometry(0.45, 0.65, 2.0, 8), body, 0, 1.0, 0);
    part(new T.OctahedronGeometry(0.42, 0), flat(0xffd23f), 0, 2.25, 0);
    part(new T.CylinderGeometry(0.75, 0.85, 0.3, 8), dark, 0, 0.15, 0);
  } else {
    part(new T.BoxGeometry(3.6, 2.2, 1.3), body, 0, 1.1, 0);
    [-1.95, 1.95].forEach(x => part(new T.BoxGeometry(0.6, 2.9, 1.6), dark, x, 1.45, 0));
    [0.55, 1.65].forEach(y => part(new T.BoxGeometry(3.7, 0.22, 1.42), toon({ color: 0xd9a017 }), 0, y, 0));
    part(new T.SphereGeometry(0.55, 16, 12), flat(0x67e8f9), 0, 1.15, 0.6);
    part(new T.SphereGeometry(0.55, 16, 12), flat(0x67e8f9), 0, 1.15, -0.6);
  }
  const limb = () => { const o = new T.Group(); group.add(o); return o; };
  return { group, torsoMat: body, armL: limb(), armR: limb(), legL: limb(), legR: limb() };
}

const fixed = en => { en.x = en.home[0]; en.z = en.home[1]; en.kx = en.kz = 0; en.react = null; en.angle = 0; en.guard = false; };

const anchorCtl = {
  update(en) { fixed(en); en.ai = en.ai === 'stunned' ? 'position' : en.ai; en.tele.material.opacity = 0; return true; },
  remove() {}
};

const riegel = {
  look: () => barrierModel(false),
  solo: true,
  make(en, area, ctx) {
    const [cx, cz] = [area.cx, area.cz];
    Object.assign(en, { x: cx, z: cz, home: [cx, cz], r: 2.1, spd: 0, foe: 'riegel' });
    state.covers.forEach(c => { if (c.alive && Math.hypot(c.x - cx, c.z - cz) < 7.5) ctx.breakCover(c); });
    const anchors = [-4.6, 4.6].map(dx => {
      const a = ctx.spawn('breaker', cx + dx, cz + 1.8, Math.round(en.maxHp * 0.22), () => barrierModel(true));
      Object.assign(a, { home: [cx + dx, cz + 1.8], r: 0.8, spd: 0, shieldActive: false, foe: 'riegel', ctl: anchorCtl });
      return a;
    });
    en.boss = { anchors, beams: [], a: 0, dir: 1, warm: 3, hitCd: 0, flip: 8, slam: 4, windup: 0 };
    showToast('Erst die beiden Anker, dann der Riegel!');
  },
  filter(en, dmg) {
    if (!en.boss.anchors.some(a => a.hp > 0)) return [dmg];
    if (!(en.hintT2 > performance.now())) { en.hintT2 = performance.now() + 3000; spawnFct('Erst die Anker!', en.x, 4.2, en.z, '#ffd23f', 16); }
    return [dmg * 0.05, 'GESPERRT'];
  },
  update(en, dt, slow, api) {
    const b = en.boss, p = state.player, T = THREE();
    fixed(en); if (en.ai === 'stunned') en.ai = 'position';
    const open = !b.anchors.some(a => a.hp > 0), low = en.hp < en.maxHp * 0.5;
    const count = open ? 3 : 2;
    while (b.beams.length < count) {
      const m = add(new T.Mesh(new T.BoxGeometry(0.5, 0.22, 9.5), flat(0x67e8f9, 0.2)));
      b.beams.push(m);
    }
    b.warm -= dt; b.hitCd -= dt; b.flip -= dt;
    // Ab halbem Leben dreht er zwischendurch um, kurz vorher blinken die Balken
    if (low && b.flip <= 0) { b.dir *= -1; b.flip = 6 + Math.random() * 3; sfx.metal(); }
    const blink = low && b.flip < 1;
    if (b.warm <= 0) b.a += b.dir * (open ? (low ? 0.95 : 0.8) : 0.65) * slow * dt;
    b.beams.forEach((m, i) => {
      const a = b.a + i * Math.PI * 2 / count;
      m.position.set(en.x + Math.sin(a) * 6.4, 0.45, en.z + Math.cos(a) * 6.4); m.rotation.y = a;
      m.material.color.setHex(blink ? 0xffffff : 0x67e8f9);
      m.material.opacity = b.warm > 0 ? 0.2 : blink && Math.sin(b.flip * 30) > 0 ? 0.35 : 0.85;
      if (b.warm > 0 || b.hitCd > 0 || airborne(p) || state.decoy) return;
      const dx = p.x - en.x, dz = p.z - en.z, along = dx * Math.sin(a) + dz * Math.cos(a);
      if (along > 1.6 && along < 11.4 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 0.65) { b.hitCd = 0.9; api.hit(en.dmg * 0.7, en, true); }
    });
    // Wer direkt davor stehen bleibt, bekommt einen Stoß
    const d = Math.hypot(p.x - en.x, p.z - en.z);
    if (b.windup > 0) {
      b.windup -= dt;
      en.tele.position.set(en.x, 0.07, en.z); en.tele.scale.setScalar(1.5); en.tele.material.color.setHex(0xa855f7);
      en.tele.material.opacity = 0.2 + 0.6 * (1 - Math.max(0, b.windup));
      if (b.windup <= 0) { en.tele.material.opacity = 0; api.burst(en.x, 0.4, en.z, 0xa855f7, 24, 8, 0.4, 1); if (d < 4.3 && !airborne(p) && !state.decoy) api.hit(en.dmg, en, true); b.slam = open ? 3.5 : 5; }
    } else {
      en.tele.material.opacity = 0; b.slam -= dt;
      if (b.slam <= 0 && d < 4.3) { b.windup = 1; en.attacks++; }
    }
    return true;
  },
  remove(en) { gone(en.boss.beams); }
};

// ---------- Gebiet 20: Brücken-Kommandant ----------
// Duelliert sich. Wer dreimal hintereinander gleich angreift (Haltung + leicht/schwer), wird gekontert.
const kommandant = {
  look: () => commanderModel(),
  make(en) {
    en.foe = 'kommandant'; en.cd *= 0.55; en.spd *= 1.15; en.shieldActive = false;
    en.boss = { sig: '', n: 0, swing: -1, blocked: false };
  },
  filter(en, dmg) {
    const b = en.boss, p = state.player;
    if (en.ai === 'stunned') return [dmg];
    if (p.swingId !== b.swing) {
      b.swing = p.swingId;
      const sig = `${p.stance}-${p.swingHeavy ? 'h' : 'l'}`;
      b.n = sig === b.sig ? b.n + 1 : 1; b.sig = sig;
      b.blocked = b.n >= 3;
      if (b.n === 2) spawnFct('Er liest dich …', en.x, 3.9, en.z, '#fbbf24', 14);
      if (b.blocked) {
        sfx.parry(); spawnFct('Wechsle den Angriff!', en.x, 4.2, en.z, '#ffd23f', 15);
        // Gegenstoß: kurz angekündigt, direkt aus der Deckung
        Object.assign(en, { ai: 'windup', move: 'lunge', t: 0.45, windupMax: 0.45 });
        en.tele.material.color.setHex(0xef4444);
      }
    }
    return b.blocked ? [dmg * 0.1, 'DURCHSCHAUT'] : [dmg];
  },
  // Kaum Rückzug: er bleibt an dir dran
  update(en) { if (en.ai === 'retreat') en.t = Math.min(en.t, 0.25); return false; },
  remove() {}
};

function commanderModel() {
  const T = THREE(), model = buildCharacterMesh({ colorHex: 0x6b7f3a, accentHex: 0xffd23f, armorColor: 0x252b1c }, true, 'boss');
  const cape = new T.Mesh(new T.PlaneGeometry(1.0, 1.5, 1, 1), new T.MeshToonMaterial({ color: 0x8f2d2d, side: T.DoubleSide }));
  cape.position.set(0, 1.25, -0.42); cape.rotation.x = 0.16; model.group.add(cape);
  return model;
}

// ---------- Gebiet 25: Der Ausgebrannte ----------
// Spürt nichts, solange drei Siegel an seinem Arm sitzen. Der Boden brennt weiter.
const ausgebrannte = {
  look: () => buildCharacterMesh({ colorHex: 0x3f3a36, accentHex: 0xff7a1f, armorColor: 0x1a1513 }, true, 'boss'),
  make(en) {
    const T = THREE();
    en.foe = 'ausgebrannte'; en.shieldActive = false;
    const seals = [0, 1, 2].map(i => {
      const m = new T.Mesh(new T.TorusGeometry(0.42, 0.085, 8, 24), flat(0xffe066));
      m.rotation.x = Math.PI / 2; m.position.set(0, -0.28 - i * 0.27, 0.05); en.model.armR.add(m); return m;
    });
    en.boss = { seals, poise: 0, gate: 0, swing: -1, fires: [], drop: 1, volley: 5, hitCd: 0 };
    showToast('Brich die drei Siegel an seinem Arm: mit schweren Schlägen.');
  },
  filter(en, dmg) {
    const b = en.boss, p = state.player;
    if (!b.seals.length) return [dmg];
    if (p.swingId !== b.swing) {
      b.swing = p.swingId;
      b.poise += p.swingHeavy ? 1 : 0.2;
      if (b.poise >= 1 && b.gate <= 0) {
        b.poise = 0; b.gate = 2.5;
        en.model.armR.remove(b.seals.pop());
        sfx.crack(); state.shakeIntensity = Math.max(state.shakeIntensity, 0.8);
        spawnFct(b.seals.length ? `SIEGEL GEBROCHEN! Noch ${b.seals.length}` : 'ALLE SIEGEL GEBROCHEN!', en.x, 4.1, en.z, '#ffd23f', 18);
        if (!b.seals.length) { en.cd *= 0.75; en.spd *= 1.15; }
      }
    }
    return b.seals.length ? [dmg * 0.12, 'SIEGEL'] : [dmg];
  },
  update(en, dt, slow, api) {
    const b = en.boss, p = state.player, free = !b.seals.length;
    b.gate -= dt; b.hitCd -= dt; b.drop -= dt; b.volley -= dt;
    en.react = null; // er zuckt nicht
    if (en.ai === 'stunned') en.ai = 'position';
    const fire = (x, z, warn, life) => {
      if (beyond(x, z, 0.5)) return;
      if (b.fires.length >= 18) dynamicGroup.remove(b.fires.shift().mesh);
      b.fires.push({ mesh: disc(1.15, 0xff5a1f, 0.15, x, z), x, z, warn, life });
    };
    if (b.drop <= 0) { b.drop = free ? 0.9 : 1.4; fire(en.x, en.z, 0.9, 7); }
    if (b.volley <= 0) {
      b.volley = free ? 4.5 : 6;
      fire(p.x, p.z, 1.1, 8);
      for (let k = 0; k < 2; k++) fire(p.x + (Math.random() - 0.5) * 7, p.z + (Math.random() - 0.5) * 7, 1.1, 8);
    }
    for (let i = b.fires.length - 1; i >= 0; i--) {
      const f = b.fires[i];
      if (f.warn > 0) { f.warn -= dt; f.mesh.material.opacity = 0.12 + 0.2 * Math.abs(Math.sin(f.warn * 9)); continue; }
      f.life -= dt;
      if (f.life <= 0) { dynamicGroup.remove(f.mesh); b.fires.splice(i, 1); continue; }
      f.mesh.material.opacity = Math.min(1, f.life) * (0.55 + 0.15 * Math.sin(f.life * 13 + i));
      if (Math.random() < dt * 2.5) api.burst(f.x + (Math.random() - 0.5), 0.2, f.z + (Math.random() - 0.5), 0xffb020, 1, 0.6, 0.5, 2.6);
      if (b.hitCd <= 0 && !airborne(p) && !state.decoy && Math.hypot(p.x - f.x, p.z - f.z) < 1.05) { b.hitCd = 0.7; api.hit(en.dmg * 0.25, { x: f.x, z: f.z }, true); }
    }
    return false;
  },
  remove(en) { gone(en.boss.fires.map(f => f.mesh)); en.boss.fires = []; }
};

// ---------- Gebiet 30: Das Siegel ----------
// Kämpft wie du in drei Haltungen und holt sich liegende Partikel. Hol sie vorher zurück.
const HUES = [0xdbe3ee, 0x22d3ee, 0xf97316], NAMES = ['KERN', 'BALANCE', 'ÜBERZUG'];

function sealModel() {
  const T = THREE(), model = buildCharacterMesh({ colorHex: 0xe8e2d0, accentHex: 0x60a5fa, armorColor: 0x2b3350 }, true, 'boss');
  const halo = new T.Group(); halo.position.set(0, 2.3, -0.35);
  const mat = flat(0xdbe3ee);
  halo.add(new T.Mesh(new T.TorusGeometry(0.75, 0.07, 8, 32), mat));
  for (let i = 0; i < 6; i++) {
    const s = new T.Mesh(new T.OctahedronGeometry(0.14, 0), mat);
    s.position.set(Math.cos(i * 1.047) * 0.75, Math.sin(i * 1.047) * 0.75, 0); halo.add(s);
  }
  model.group.add(halo); model.group.scale.setScalar(1.55);
  model.halo = halo; model.haloMat = mat;
  return model;
}

export const heldParticles = () => state.motes.reduce((n, m) => n + (m.held ? m.amount : 0), 0);

export function release(en, say) {
  let n = 0;
  state.motes.forEach((m, i) => {
    if (m.held !== en) return;
    n += m.amount; Object.assign(m, { held: null, recall: true, speed: 4, accel: 18, wait: (i % 6) * 0.05 });
  });
  if (n > 0.5 && say) spawnFct(say, en.x, 4.3, en.z, '#7df3ff', 17);
  return n;
}

const siegel = {
  look: sealModel,
  solo: true,
  make(en, area) {
    const deep = area.i >= 30;
    en.foe = 'siegel'; en.shieldActive = false; en.weakForce = 0;
    const line = add(new (THREE().Mesh)(new (THREE().BoxGeometry)(0.12, 0.08, 1), flat(0xc084fc, 0)));
    en.boss = { stance: 0, swap: 9, act: 2.5, move: null, t: 0, waves: [], steal: 4, target: null, reach: 0, line, helps: deep ? 2 : 0, swing: -1 };
    showToast('Das Siegel greift nach liegenden Partikeln. Ruf sie zurück, bevor es sie hat.');
  },
  filter(en, dmg) {
    const p = state.player;
    // Gehaltene Partikel schützen es; ein schwerer Schlag reißt sie heraus
    const ward = Math.min(0.5, heldParticles() / p.maxPool);
    if (p.swingHeavy && p.swingId !== en.boss.swing) { en.boss.swing = p.swingId; release(en, 'HERAUSGERISSEN!'); }
    return [dmg * (1 - ward), ward > 0.15 ? 'GESCHÜTZT' : undefined];
  },
  update(en, dt, slow, api, walk) {
    const b = en.boss, p = state.decoy || state.player, me = state.player;
    const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1, low = en.hp < en.maxHp * 0.5;
    en.react = null; en.guard = false; en.kx *= 0.5; en.kz *= 0.5;
    en.model.halo.rotation.z += dt * (low ? 2.4 : 1.2);

    // Wellen laufen immer weiter
    for (let i = b.waves.length - 1; i >= 0; i--) {
      const w = b.waves[i];
      w.r += 8.5 * dt; w.mesh.scale.set(w.r, w.r, 1); w.mesh.material.opacity = 0.95 - w.r / 20;
      if (!w.hit && !airborne(me) && !state.decoy && Math.abs(Math.hypot(me.x - w.x, me.z - w.z) - w.r) < 0.6) { w.hit = true; api.hit(en.dmg * 0.8, en, true); }
      if (w.r >= 15) { dynamicGroup.remove(w.mesh); b.waves.splice(i, 1); }
    }

    // Kals Stimme: zweimal hält er das Siegel für dich auf
    if (b.helps < 2 && en.hp <= en.maxHp * (b.helps ? 0.33 : 0.66)) {
      kalHelp(b.helps); b.helps++;
      en.ai = 'stunned'; en.t = 4.5; b.move = null; b.target = null; release(en, 'KAL GIBT SIE FREI!');
    }

    en.t -= dt;
    if (en.ai === 'stunned') {
      b.line.material.opacity = 0; en.tele.material.opacity = 0; b.target = null;
      release(en, 'ZURÜCKGEHOLT!');
      if (en.t <= 0) { en.ai = 'position'; b.act = 1; }
      return true;
    }

    // Partikel stehlen: erst greifen (sichtbarer Faden), dann gehören sie ihm
    const t = b.target;
    if (t) {
      if (t.recall || !state.motes.includes(t)) { b.target = null; b.line.material.opacity = 0; b.steal = 2; }
      else {
        b.reach -= dt;
        const lx = t.x - en.x, lz = t.z - en.z, len = Math.hypot(lx, lz);
        b.line.position.set(en.x + lx / 2, 0.5, en.z + lz / 2); b.line.rotation.y = Math.atan2(lx, lz); b.line.scale.z = len;
        b.line.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(b.reach * 14));
        if (b.reach <= 0) {
          t.held = en; b.target = null; b.line.material.opacity = 0; b.steal = low ? 1.6 : 2.6;
          en.hp = Math.min(en.maxHp, en.hp + t.amount * en.maxHp * 0.002);
          spawnFct('GESTOHLEN', en.x, 4.0, en.z, '#c084fc', 14);
        }
      }
    } else if ((b.steal -= dt) <= 0 && heldParticles() < me.maxPool * 0.5) {
      const free = state.motes.filter(m => !m.recall && !m.held && m.t > m.dur);
      if (free.length) { b.target = free.reduce((a, c) => (Math.hypot(a.x - en.x, a.z - en.z) < Math.hypot(c.x - en.x, c.z - en.z) ? a : c)); b.reach = 1.7; }
      else b.steal = 1;
    }

    // Haltung wechseln
    b.swap -= dt;
    if (b.swap <= 0 && !b.move) {
      b.stance = (b.stance + 1) % 3; b.swap = low ? 7 : 9; en.weakForce = b.stance;
      en.model.haloMat.color.setHex(HUES[b.stance]); sfx.metal();
      spawnFct(NAMES[b.stance], en.x, 4.4, en.z, `#${HUES[b.stance].toString(16).padStart(6, '0')}`, 19);
    }

    if (b.move) {
      const k = 1 - Math.max(0, b.t) / b.max;
      b.t -= dt;
      if (en.t > 0 && en.ai === 'recover') return true;
      en.ai = 'windup'; en.model.armR.rotation.x = -2.2 * k; en.model.armL.rotation.x = b.stance === 2 ? -2.2 * k : 0;
      en.tele.position.set(en.x, 0.06, en.z); en.tele.scale.setScalar(b.stance === 2 ? 1.5 : 1);
      en.tele.material.color.setHex(HUES[b.stance]); en.tele.material.opacity = 0.2 + k * 0.6;
      if (b.t > 0) return true;
      en.tele.material.opacity = 0;
      if (b.stance === 0) {
        // Kern: Sprungschlag dorthin, wo du stehst
        const tx = p.x - dx / d * 1.6, tz = p.z - dz / d * 1.6;
        api.burst(en.x, 1, en.z, HUES[0], 14, 6, 0.3, 2);
        if (!beyond(tx, tz, 0.9)) { en.x = tx; en.z = tz; }
        if (!state.decoy && Math.hypot(me.x - en.x, me.z - en.z) < 3 && !airborne(me)) api.hit(en.dmg * 1.2, en, false);
      } else if (b.stance === 1) {
        [-0.32, -0.16, 0, 0.16, 0.32].forEach((o, i) => { if (low || i % 2 === 0) api.shoot(en, en.angle + o); });
      } else {
        const m = add(new (THREE().Mesh)(new (THREE().RingGeometry)(0.9, 1, 64), flat(HUES[2], 0.9)));
        m.rotation.x = -Math.PI / 2; m.position.set(en.x, 0.12, en.z);
        b.waves.push({ mesh: m, x: en.x, z: en.z, r: 1, hit: false });
      }
      b.move = null; en.ai = 'recover'; en.t = 1.1; b.act = low ? 0.8 : 1.5;
      en.model.armR.rotation.x = 0; en.model.armL.rotation.x = 0;
      return true;
    }

    if (en.ai === 'recover' && en.t > 0) return true;
    en.ai = 'position'; en.angle = Math.atan2(dx, dz); en.tele.material.opacity = 0;
    const keep = b.stance === 1 ? 8 : 4;
    if (d > keep) walk(en, p.x, p.z, en.spd * slow * (b.stance === 0 ? 1.1 : 0.9), dt);
    b.act -= dt;
    if (b.act <= 0 && (b.stance !== 0 || d < 11)) { b.move = b.stance; b.t = b.max = [0.85, 0.7, 1.0][b.stance]; en.attacks++; }
    return true;
  },
  remove(en) {
    release(en);
    gone(en.boss.waves.map(w => w.mesh)); en.boss.waves = [];
    dynamicGroup.remove(en.boss.line);
  }
};

export const BOSS_CTL = { 15: riegel, 20: kommandant, 25: ausgebrannte, 30: siegel };

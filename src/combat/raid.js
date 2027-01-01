// Überfälle: ein früherer Charakter von dir taucht mitten in einem Gebiet auf, mit eigenem Aussehen, Waffe und Partikeln.
// Höchstens einmal je Akt, nie im Bosskampf. Ist er einmal erschienen, kommt er an dieser Stelle nie wieder, auch nach einem Tod.
import { state } from '../state.js';
import { save, change } from '../progress.js';
import { evaluateChar } from '../data/dnaEngine.js';
import { BUILTIN_CHARS, getAllChars } from '../data/universeData.js';
import { moveFor } from '../data/moves.js';
import { flat } from '../world/comicStyle.js';
import { dynamicGroup } from '../world/arena3d.js';
import { buildHeroMesh } from '../world/heroMesh.js';
import { buildSwarm } from '../world/swarm.js';
import { makeParticle } from '../world/particleForm.js';
import { areaAt, isBossArea, packFor, packXp, spawnSpots } from '../world/story.js';
import { raidStory } from '../ui/storyUi.js';
import { spawnFct, sfx, showToast } from '../ui/hud.js';
import { elementAttack, weaponTrail } from './effects.js';
import { pfGhost, pfLine, pfRing, pfSpike } from './particleFx.js';
import { beyond } from './bossWarden.js';

const WARN = 2.6, REACH = 3.3;
const actOfArea = n => Math.floor((n - 1) / 5);
const pick = list => list[Math.floor(Math.random() * list.length)];
export const raidXp = n => Math.round(packXp(n) * 1.5); // so viel wie anderthalb Gebiete

// Die Partikel-Effekte zeigen sonst immer deine eigenen Partikel. Für ihn gelten seine.
function inHisParticles(ev, draw) {
  const mine = state.currentEval;
  state.currentEval = ev;
  try { draw(); } finally { state.currentEval = mine; }
}

// Wer kommt? Zuerst eigene Charaktere, die noch nicht da waren. Wer erst einen hat, trifft auf einen der sechs Fremden.
export function chooseRaider(selected, met = [], roll = pick) {
  const own = getAllChars().filter(c => c.custom && c.id !== selected);
  const pool = own.length ? own : BUILTIN_CHARS;
  const fresh = pool.filter(c => !met.includes(c.id));
  const ch = roll(fresh.length ? fresh : pool);
  return { ch, own: own.length > 0 };
}

// Stelle im Akt einmal auswürfeln und merken. Gebiet 1, 2 und Bossgebiete bleiben frei, manche Akte ganz ohne.
export function planRaid(n) {
  const k = actOfArea(n), plan = save().raids?.acts?.[k];
  if (plan) return plan;
  const spots = k === 0 ? [3, 4] : [1, 2, 3, 4].map(i => k * 5 + i), ahead = spots.filter(i => i >= n);
  if (!ahead.length) return null;
  const made = { n: k === 0 || Math.random() < 0.8 ? pick(ahead) : 0, done: false };
  keep(r => { r.acts[k] = made; });
  return made;
}
const keep = fn => change(x => { const r = { acts: {}, met: [], ...x.raids }; fn(r); x.raids = r; });

// ---------- Ablauf ----------
// Beim Betreten eines Gebiets: steht hier einer an? Die Figur wird jetzt schon gebaut, damit später nichts ruckelt.
export function armRaid(n) {
  const s = state.story, plan = isBossArea(n) ? null : planRaid(n);
  s.raid = null;
  if (!plan || plan.done || plan.n !== n) return;
  const { ch, own } = chooseRaider(state.selectedCharId, save().raids?.met);
  // Mal mittendrin, mal erst, wenn alles ruhig scheint
  s.raid = { n, ch, own, ev: evaluateChar(ch), at: Math.floor(state.enemies.length * Math.random() * 0.35), phase: 'wait', t: 0, build: 0.8 };
}

// Muss vor updateStory laufen: solange der Überfall läuft, gilt das Gebiet nicht als geräumt (s.hold)
export function updateRaid(dt, createEnemy) {
  const s = state.story, r = s?.raid, p = state.player;
  if (!r || !s.active) return;
  if (r.phase === 'wait') {
    r.build -= dt;
    if (!r.model && r.build <= 0) r.model = buildRaider(r.ev);
    if (state.enemies.length > r.at) return;
    // Nie, wenn du schon am Boden bist: dann wartet er auf das nächste Gebiet
    if (p.hp < p.maxHp * 0.4) {
      if (state.enemies.length) return;
      const next = r.n + 1;
      keep(x => { x.acts[actOfArea(r.n)] = { n: isBossArea(next) ? 0 : next, done: false }; });
      s.raid = null; return;
    }
    r.model = r.model || buildRaider(r.ev);
    const area = areaAt(s, s.area), spots = spawnSpots(area, 12);
    // Nah genug, dass man ihn kommen sieht, aber nie direkt neben dir
    const gap = o => Math.abs(Math.hypot(o[0] - p.x, o[1] - p.z) - 8);
    [r.x, r.z] = spots.sort((a, b) => gap(a) - gap(b))[0] || [area.cx, area.cz];
    Object.assign(r, { phase: 'warn', t: WARN, beat: 0 }); s.hold = true;
    // Ab jetzt zählt er als erschienen: kein zweites Mal an dieser Stelle
    keep(x => { x.acts[actOfArea(r.n)] = { n: r.n, done: true }; x.met = [...x.met.filter(id => id !== r.ch.id), r.ch.id]; });
    sfx.metal(); raidStory(r.ch.name, r.own);
  } else if (r.phase === 'warn') {
    r.t -= dt; r.beat -= dt;
    if (r.beat <= 0) { r.beat = 0.5; inHisParticles(r.ev, () => pfRing(r.x, r.z, 2.6, r.ev.colorHex, 0.55, true)); }
    if (r.t > 0) return;
    const boss = packFor(actOfArea(r.n) * 5 + 5), en = createEnemy('boss', r.x, r.z, false, Math.round(boss.bossHp * 0.55), false, () => r.model);
    en.dmg *= 0.85 * packFor(r.n).dmgScale; en.raid = r; en.ctl = RAIDER; en.cd = 1.5; en.r = 0.7;
    RAIDER.make(en, r);
    inHisParticles(r.ev, () => pfRing(r.x, r.z, 3, r.ev.colorHex, 0.4));
    sfx.levelUp?.(); spawnFct(r.ch.name, r.x, 3.9, r.z, r.ev.css1, 22);
    r.phase = 'fight'; s.hold = false;
  }
}

function buildRaider(ev) {
  const model = buildHeroMesh(ev);
  model.weaponGroup.visible = true; model.formArm?.(true);
  const swarm = buildSwarm(ev, model, true);
  model.group.add(swarm.group);
  // Roter Fußring, damit du ihn nie mit deiner eigenen Figur verwechselst
  const ring = new (window.THREE).Mesh(new (window.THREE).RingGeometry(0.92, 1.06, 40), flat(0xff3b3b, 0.85));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; model.group.add(ring);
  model.tick = () => swarm.update(performance.now() * 0.001, 1);
  return model;
}

// ---------- Kampf ----------
// Kämpft mit deinen Mitteln: Waffenangriff in der Form seiner Waffe, Ausweichen, Blocken, Partikelwurf und eine Archetyp-Fähigkeit
const SPECIAL = { matter: 'spikes', entropy: 'burst', mind: 'blink' };
const lane = () => {
  const m = new (window.THREE).Mesh(new (window.THREE).PlaneGeometry(1, 1), flat(0xef4444, 0));
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; dynamicGroup.add(m); return m;
};

const RAIDER = {
  make(en, r) {
    const move = moveFor(r.ev.weaponKind), line = move.shape === 'line' || move.shape === 'fork' || move.shape === 'thrown';
    en.shieldActive = false; en.ai = 'position'; en.t = 0.7;
    en.boss = {
      move, line, reach: Math.max(2.9, Math.min(5.6, REACH * move.reach + (move.shape === 'circle' ? move.radius : 0.5))),
      lane: lane(), act: null, left: 0, dash: 0, guard: 0, dodgeCd: 2, seen: state.player.swingId, rest: 1.2, n: 0, swing: 0, dir: 1, px: en.x, pz: en.z, low: false
    };
  },
  filter(en, dmg) {
    // Ausgewichen heißt nicht getroffen
    return en.boss.dash > 0 ? [dmg * 0.1, 'AUSGEWICHEN'] : [dmg];
  },
  update(en, dt, slow, api, walk) {
    const b = en.boss, r = en.raid, p = state.decoy || state.player;
    const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz);
    const fast = b.low ? 1.18 : 1;
    en.t -= dt; b.dodgeCd -= dt; b.rest -= dt; b.guard -= dt; b.swing = Math.max(0, b.swing - dt);
    en.tele.material.opacity = 0; b.lane.material.opacity = 0;
    if (!b.low && en.hp < en.maxHp * 0.45) {
      b.low = true; spawnFct('FUSION!', en.x, 3.8, en.z, '#fde68a', 20); sfx.parry();
      en.model.symbioseAura.visible = true; en.model.symbioseAura.material.opacity = 0.65;
      inHisParticles(r.ev, () => pfRing(en.x, en.z, 3.4, r.ev.colorHex, 0.45));
    }
    if (en.ai === 'stunned') { b.act = null; b.dash = 0; if (en.t <= 0) { en.ai = 'position'; b.rest = 0.5; } }
    else if (en.ai === 'recover') { if (en.t <= 0) { en.ai = 'position'; b.rest = (0.5 + Math.random() * 0.7) / fast; } }
    else if (b.dash > 0) {
      b.dash -= dt;
      const nx = en.x + b.dx * 15 * dt, nz = en.z + b.dz * 15 * dt;
      if (!beyond(nx, nz, 0.8)) { en.x = nx; en.z = nz; }
      if (b.dash <= 0 && b.after) { const go = b.after; b.after = null; go(); }
    } else if (en.ai === 'windup') this.windup(en, api, d, dx, dz, to);
    else {
      en.angle = to;
      // Auf deinen Schlag reagieren: wegspringen oder Waffe hochnehmen
      if (p.swingId !== undefined && p.swingId !== b.seen) {
        b.seen = p.swingId;
        if (d < 5 && b.dodgeCd <= 0) {
          const luck = Math.random();
          if (luck < 0.3) this.dash(en, to + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1) + Math.PI * 0.15, 0.22);
          else if (luck < 0.55) { b.guard = 0.9; b.dodgeCd = 2.4; }
        }
      }
      if (b.dash <= 0) {
        const side = en.orbit, want = b.rest > 0 ? 5.2 : b.reach * 0.75;
        if (b.rest > 0) { const a = Math.atan2(-dx, -dz) + side * 0.45; walk(en, p.x + Math.sin(a) * want, p.z + Math.cos(a) * want, en.spd * 0.85 * slow, dt); }
        else if (d > want) walk(en, p.x, p.z, en.spd * 1.35 * fast * slow, dt);
        if (Math.random() < dt * 0.25) en.orbit *= -1;
        if (b.rest <= 0 && !b.guarding) this.choose(en, d);
      }
    }
    b.guarding = b.guard > 0 && en.ai === 'position' && b.dash <= 0;
    en.guard = b.guarding;
    this.pose(en, dt);
    return true;
  },
  dash(en, angle, time, after = null) {
    const b = en.boss;
    Object.assign(b, { dash: time, dx: Math.sin(angle), dz: Math.cos(angle), after, dodgeCd: 2.6 - (b.low ? 0.8 : 0) });
    inHisParticles(en.raid.ev, () => pfGhost(en.x, en.z, 0.35));
    sfx.swing(false);
  },
  // Nah: Schlagfolge. Mittel: Ansturm oder Partikelwurf. Jeder dritte Angriff ist die Archetyp-Fähigkeit (violett, nicht blockbar)
  choose(en, d) {
    const b = en.boss, far = d > b.reach + 1.2;
    const act = b.n % 3 === 2 && d < 9 ? SPECIAL[en.raid.ev.raw.archetype] || 'burst' : !far ? 'combo' : d > 4.5 && d < 11 ? pick(['throw', 'rush']) : null;
    if (!act) return;
    b.n++; en.attacks++;
    b.left = act === 'combo' ? (b.low ? 3 : 2) : 1;
    if (act === 'blink') {
      const p = state.player, a = p.angle + Math.PI, x = p.x + Math.sin(a) * 2.6, z = p.z + Math.cos(a) * 2.6;
      if (!beyond(x, z, 0.8)) {
        inHisParticles(en.raid.ev, () => { pfGhost(en.x, en.z, 0.5); pfRing(x, z, 1.6, en.raid.ev.colorHex, 0.35, true); });
        en.x = b.px = x; en.z = b.pz = z;
      }
    }
    this.start(en, act, { combo: 0.55, throw: 0.7, rush: 0.6, spikes: 1, burst: 1, blink: 0.75 }[act]);
  },
  start(en, act, time) {
    en.boss.act = act; en.ai = 'windup'; en.t = en.windupMax = time / (en.boss.low ? 1.12 : 1);
    en.angle = Math.atan2(state.player.x - en.x, state.player.z - en.z);
  },
  windup(en, api, d, dx, dz, to) {
    const b = en.boss, k = 1 - Math.max(0, en.t) / en.windupMax, hard = b.act === 'spikes' || b.act === 'burst', color = hard ? 0xa855f7 : 0xef4444;
    if (en.t > 0.2) en.angle = to;
    const line = b.act === 'throw' ? [8, 1.1] : b.act === 'rush' ? [6.5, 1.6] : b.act === 'spikes' ? [8, 1.8] : b.line && b.act !== 'burst' ? [b.reach, Math.max(1.2, (b.move.width || 0.6) * 2)] : null;
    if (line) {
      b.lane.position.set(en.x + Math.sin(en.angle) * line[0] / 2, 0.07, en.z + Math.cos(en.angle) * line[0] / 2);
      b.lane.rotation.y = en.angle; b.lane.scale.set(line[1], line[0], 1);
      b.lane.material.color.setHex(color); b.lane.material.opacity = 0.16 + k * 0.45;
    } else {
      en.tele.position.set(en.x, 0.06, en.z); en.tele.scale.setScalar((b.act === 'burst' ? 4.4 : b.reach) / 2.8);
      en.tele.material.color.setHex(color); en.tele.material.opacity = 0.2 + k * 0.55;
    }
    if (en.t <= 0) this.strike(en, api, line);
  },
  // Trifft nur, was die rote oder violette Fläche vorher gezeigt hat
  strike(en, api, line) {
    const b = en.boss, r = en.raid, ev = r.ev, p = state.player, act = b.act, hue = ev.colorHex;
    const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1, sx = Math.sin(en.angle), sz = Math.cos(en.angle);
    const along = dx * sx + dz * sz, off = Math.abs(dx * sz - dz * sx), level = Math.abs((p.h || 0) - (en.h || 0)) < 1.2;
    const inLine = line && along > -0.3 && along < line[0] + 0.3 && off < line[1] / 2 + 0.3;
    if (p.perch && d < b.reach + 1) api.hitCover(p.perch, en.dmg * 2.5);
    const swing = () => {
      b.dir *= -1; b.swing = b.swingMax = 0.42; sfx.swing(act !== 'combo');
      inHisParticles(ev, () => { weaponTrail(b.move.trail === 'none' ? 'thrust' : b.move.trail, en.x, en.z, en.angle, b.reach, hue, b.dir, b.move.radius); if (b.low) elementAttack(ev.t1.elem, en.x, en.z, en.angle, b.reach * 0.75, hue); });
    };
    const hurt = (ok, factor, hard = false) => { if (ok && !state.decoy && en.ai !== 'stunned') api.hit(en.dmg * factor, en, hard); };
    if (act === 'combo' || act === 'blink') {
      swing(); hurt(level && (line ? inLine : d < b.reach + 0.3 && along / d > 0.25), act === 'blink' ? 0.9 : 0.6);
      b.left--;
      if (b.left > 0 && en.ai === 'windup') { this.start(en, 'combo', 0.5); return; }
    } else if (act === 'throw') {
      b.swing = b.swingMax = 0.42; b.dir *= -1; sfx.swing(false);
      (b.low ? [-0.22, 0, 0.22] : [0]).forEach(o => {
        api.shoot(en, en.angle + o);
        // Statt der Kugel fliegen seine eigenen Partikel
        const q = state.projectiles[state.projectiles.length - 1];
        q.dmg = en.dmg * 0.55; q.mesh.material.color.setHex(hue); q.mesh.scale.setScalar(0.6);
        for (let i = 0; i < 5; i++) { const m = makeParticle(ev, i, 1.9); m.position.set(Math.cos(i * 1.3) * 0.34, Math.sin(i * 1.3) * 0.34, Math.sin(i * 2.1) * 0.3); q.mesh.add(m); }
      });
    } else if (act === 'rush') {
      swing(); hurt(level && inLine, 0.9);
      const keepTo = Math.max(0, Math.min(6.5, along > 0 && off < 1.6 ? along - 1.5 : 6.5));
      if (keepTo > 0.5) { this.dash(en, en.angle, keepTo / 15); b.dodgeCd = Math.max(b.dodgeCd, 1.5); }
    } else if (act === 'spikes') {
      inHisParticles(ev, () => { for (let i = 1; i <= 8; i++) pfSpike(en.x + sx * i, en.z + sz * i, 0.7 + (i % 3) * 0.2, hue, 0.7); pfLine(en.x, en.z, en.x + sx * 8, en.z + sz * 8, 1.4, hue, 0.35); });
      b.swing = b.swingMax = 0.5; sfx.hit(1); hurt(level && inLine, 1.1, true);
    } else if (act === 'burst') {
      inHisParticles(ev, () => { pfRing(en.x, en.z, 4.4, hue, 0.4); for (let i = 0; i < 4; i++) elementAttack(ev.t1.elem, en.x, en.z, en.angle + i * Math.PI / 2, 3.4, hue); });
      b.swing = b.swingMax = 0.5; sfx.hit(1); hurt(level && d < 4.5, 1.1, true);
    }
    if (en.ai !== 'windup') return; // pariert: er ist schon betäubt
    b.act = null; en.ai = 'recover'; en.t = act === 'throw' ? 0.6 : b.low ? 0.95 : 1.15;
  },
  // Dieselben Bewegungen wie deine eigene Figur
  pose(en, dt) {
    const b = en.boss, v = Math.hypot(en.x - b.px, en.z - b.pz) / Math.max(dt, 0.001), fwd = (en.x - b.px) * Math.sin(en.angle) + (en.z - b.pz) * Math.cos(en.angle);
    b.px = en.x; b.pz = en.z;
    Object.assign(en.model.pose, {
      speed: b.dash > 0 ? 0 : Math.min(7, v), back: v > 0.5 && fwd < 0, dash: b.dash > 0, block: !!b.guarding, stun: en.ai === 'stunned', glide: 0, turn: 0,
      swing: b.swing > 0 ? 1 - b.swing / b.swingMax : -1, dir: b.dir, anim: b.move.anim, heavy: false,
      charge: en.ai === 'windup' && !(b.swing > 0) ? Math.min(1, 1 - en.t / en.windupMax + 0.15) : 0
    });
  },
  // Sieg: viel Erfahrung, Resonanz und das nächste Tattoo umsonst
  remove(en) {
    const s = state.story, r = en.raid; dynamicGroup.remove(en.boss.lane);
    if (!s) return;
    const xp = raidXp(r.n), res = packXp(r.n);
    s.streak += xp; s.res += res; s.raid = null;
    change(x => { x.xp = s.streak; x.xpv = 2; x.freeInk = true; });
    inHisParticles(r.ev, () => { pfRing(en.x, en.z, 4, r.ev.colorHex, 0.6); pfRing(en.x, en.z, 2.4, r.ev.colorHex, 0.45); });
    spawnFct(`+${xp} ERFAHRUNG`, en.x, 4, en.z, '#fde68a', 24);
    setTimeout(() => showToast(`${r.ch.name} besiegt! +${xp} Erfahrung, ✦ ${res} Resonanz und das nächste Tattoo ist umsonst.`), 300);
  }
};

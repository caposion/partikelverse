// Was die Ränge +1 bis +3 im Kampf tun. Hängt sich an jeden Einsatz eines Körperteils.
import { state, poolCap } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { pfRing, pfLine, pfDisc } from './particleFx.js';
import { addEffect } from './effects.js';
import { marker } from './markers.js';
import { recallMotes } from './motes.js';
import { rankOf, signAt } from '../data/ranks.js';
import { spawnFct, sfx } from '../ui/hud.js';

const THREE = window.THREE;
const COOL = { rightArm: 2.5, leftArm: 1.5, legs: 1.5, torso: 0 };
const KIND = { fire: 'fire', electric: 'electric', water: 'water', frost: 'frost', bio: 'bio', mind: 'mind' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const alive = en => state.enemies.includes(en);
const near = (at, r) => state.enemies.filter(en => dist(en, at) < r + (en.r || 0.6));
const color = () => state.currentEval.colorHex;
const power = () => state.player.mods.damageMult || 1;

let cool = {}, guard = { back: 0 };
export const resetRanks = () => { cool = {}; guard = { back: 0 }; };

const wave = (at, r, tint, inward = false) => pfRing(at.x, at.z, r, tint, 0.38, inward, 0.28);
const bolt = (a, b, tint) => pfLine(a.x, a.z, b.x, b.z, 0.1, tint, 0.28, 1.25);
// Läuft über die Effekte mit: pausiert und endet mit dem Gebiet
function after(time, fn) { let t = time; addEffect(new THREE.Group(), time + 0.2, (k, step) => { if (t > -99) { t -= step; if (t <= 0) { t = -99; fn(); } } }, false); }
function during(time, fn) { addEffect(new THREE.Group(), time, (k, step) => fn(step), false); }

function hit(api, en, dmg, label, kx = 0, kz = 0) { if (alive(en)) api.damage(en, dmg * power(), 'normal', kx, kz, label); }
function push(en, at, force) {
  if (dummy(en)) return;
  const d = dist(en, at) || 1;
  en.kx = (en.x - at.x) / d * force; en.kz = (en.z - at.z) / d * force;
}

// Brust: antwortet ringsum, wenn du getroffen wirst
const CHEST = {
  riss(r, at, hits, api) {
    wave(at, 6, 0xf1f5f9);
    near(at, 6).filter(en => !hits.has(en)).forEach(en => { hit(api, en, 5, 'NACHDRUCK'); push(en, at, 14); });
    if (r >= 2) {
      state.covers.forEach(c => { if (c.alive && c !== state.player.perch && dist(c, at) < 5) api.hitCover?.(c, 40); });
      near(at, 5).filter(en => en.guard).forEach(en => { en.guard = false; api.stun(en, 0.7); spawnFct('AUFGEBROCHEN!', en.x, 2.9, en.z, '#fbbf24', 13); });
    }
    if (r >= 3) after(0.7, () => {
      sfx.crack(); wave(at, 6, color()); state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
      near(at, 6).forEach(en => { hit(api, en, 10, 'NACHBEBEN'); push(en, at, 12); });
    });
  },
  lichtenberg(r, at, hits, api) {
    const chain = (from, dmg, label, skip) => {
      const t = state.enemies.filter(en => !skip.has(en) && dist(en, from) < 7).sort((a, b) => dist(a, from) - dist(b, from))[0];
      if (!t) return null;
      skip.add(t); bolt(from, t, 0xfbbf24); const pos = { x: t.x, z: t.z }; hit(api, t, dmg, label);
      return { t, pos };
    };
    const done = new Set(hits);
    chain([...hits][0] || at, 6, 'FUNKE', done);
    if (r >= 2) hits.forEach(en => { if (alive(en)) api.stun(en, 0.5); });
    if (r >= 3) {
      let dead = [...done].filter(en => !alive(en)).map(en => ({ x: en.x, z: en.z }));
      for (let i = 0; i < 4 && dead.length; i++) {
        const next = chain(dead.shift(), 10, 'GEWITTER', done);
        if (next && !alive(next.t)) dead.push(next.pos);
      }
    }
  },
  spiral(r, at, hits, api) {
    wave(at, 9, 0x22d3ee, true);
    near(at, 9).forEach(en => {
      if (dummy(en)) return;
      const d = dist(en, at) || 1, pull = Math.max(0, d - 2.2) * 5;
      en.kx = (at.x - en.x) / d * pull; en.kz = (at.z - en.z) / d * pull;
      if (r >= 2) en.chillT = Math.max(en.chillT || 0, 2.5);
    });
    if (r >= 3) during(1.6, () => state.projectiles.forEach(q => {
      if (!q.fromPlayer && dist(q, at) < 5) { q.fromPlayer = true; q.vx *= -1.3; q.vz *= -1.3; q.life = 1.1; q.kind = 'normal'; sfx.ping(); }
    }));
  },
  ring(r, at, hits, api) {
    wave(at, 7, 0x93c5fd);
    near(at, 7).filter(en => !hits.has(en)).forEach(en => hit(api, en, 4, 'AUSLÄUFER'));
    if (r >= 2) {
      const kind = KIND[state.currentEval.t1.elem] || 'normal';
      const field = new THREE.Group();
      field.position.set(at.x, 0.14, at.z);
      pfDisc(at.x, at.z, 3.5, color(), 2.5, 0.5, 36);
      let tick = 0.4;
      addEffect(field, 2.5, (k, step) => {
        tick -= step;
        if (tick <= 0) { tick = 0.6; near(at, 3.5).forEach(en => api.damage(en, 3 * power(), kind, 0, 0, '')); }
      }, false);
    }
    if (r >= 3) after(0.8, () => {
      sfx.metal(); wave(at, 6, color(), true);
      near(at, 6).forEach(en => { hit(api, en, 8, 'ECHO'); push(en, at, -10); });
    });
  },
  wabe(r, at, hits, api) {
    const p = state.player, time = 1.1;
    p.hiveT = Math.max(p.hiveT || 0, time); p.hiveStrong = false;
    if (r >= 2) guard.back = time;
    during(time, () => marker('shield', 0x34d399, p.x, 1.1 + (p.h || 0), p.z).scale.set(0.8, 0.8, 0.8));
    if (r >= 3) after(time, () => {
      sfx.crack(); wave(p, 4, 0x34d399);
      near(p, 4).forEach(en => { hit(api, en, 10, 'BIENENSTOCK'); push(en, p, 15); });
    });
  },
  leit(r, at, hits, api) {
    const far = state.enemies.filter(en => !hits.has(en) && dist(en, at) < 11).sort((a, b) => dist(a, at) - dist(b, at));
    far.slice(0, r >= 2 ? 2 : 1).forEach(en => { bolt(at, en, 0xc084fc); hit(api, en, 6, 'LEITUNG'); });
    if (r >= 3) {
      const own = state.constructs.filter(c => !c.returning);
      const points = (own.length ? own : [...hits].filter(alive)).map(c => ({ x: c.x, z: c.z }));
      const done = new Set();
      points.forEach(c => {
        wave(c, 3, 0xc084fc);
        near(c, 3).forEach(en => { if (!done.has(en)) { done.add(en); hit(api, en, 8, 'KURZSCHLUSS'); } });
      });
    }
  },
  impuls(r, at, hits, api) {
    const p = state.player, list = [...hits].filter(alive);
    list.forEach(en => { api.stun(en, 1); if (r >= 3) p.pool = Math.min(poolCap(), p.pool + 6); });
    if (r >= 2) list.forEach(en => near(en, 3).filter(o => !hits.has(o)).forEach(o => { api.stun(o, 0.8); wave(o, 1.4, 0xfbbf24); }));
  }
};

// ---- Bausteine für Arme und Beine
const ahead = (at, a, d) => ({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d });
const angleTo = (at, en) => Math.abs(Math.atan2(Math.sin(Math.atan2(en.x - at.x, en.z - at.z) - at.a), Math.cos(Math.atan2(en.x - at.x, en.z - at.z) - at.a)));
// Gegner auf der Strecke a–b
const onLine = (a, b, w) => state.enemies.filter(en => {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((en.x - a.x) * dx + (en.z - a.z) * dz) / l));
  return Math.hypot(en.x - a.x - dx * k, en.z - a.z - dz * k) < w + (en.r || 0.6);
});
const crackOpen = (api, at, r, list) => {
  state.covers.forEach(c => { if (c.alive && c !== state.player.perch && dist(c, at) < r) api.hitCover?.(c, 40); });
  list.filter(en => en.guard).forEach(en => { en.guard = false; api.stun(en, 0.7); spawnFct('AUFGEBROCHEN!', en.x, 2.9, en.z, '#fbbf24', 13); });
};
const chill = (en, t) => { en.chillT = Math.max(en.chillT || 0, t); };
const pullTo = (en, at, stop, force) => { if (dummy(en)) return; const d = dist(en, at) || 1, v = Math.max(0, d - stop) * force; en.kx = (at.x - en.x) / d * v; en.kz = (at.z - en.z) / d * v; };
const gain = n => { const p = state.player; p.pool = Math.min(poolCap(), p.pool + n); };
const haste = t => { const p = state.player; p.hasteT = Math.max(p.hasteT || 0, t); spawnFct('TEMPO', p.x, 2.6, p.z, '#fde68a', 12); };
const shield = (t, back) => { const p = state.player; p.hiveT = Math.max(p.hiveT || 0, t); p.hiveStrong = false; if (back) guard.back = t; during(t, () => marker('shield', 0x34d399, p.x, 1.1 + (p.h || 0), p.z).scale.set(0.8, 0.8, 0.8)); };
function dropShot(i) { dynamicGroup.remove(state.projectiles[i].mesh); state.projectiles.splice(i, 1); }
function eatShots(at, r, back) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (q.fromPlayer || dist(q, at) > r) continue;
    if (back) { q.fromPlayer = true; q.vx *= -1.3; q.vz *= -1.3; q.life = 1.1; q.kind = 'normal'; sfx.ping(); } else dropShot(i);
  }
}
// Fläche am Boden, die regelmäßig wirkt
function field(at, r, tint, time, fn, done) {
  pfDisc(at.x, at.z, r, tint, time, 0.5, 30);
  let tick = 0.15;
  during(time, step => { if ((tick -= step) <= 0) { tick = 0.5; near(at, r).forEach(fn); } });
  if (done) after(time - 0.05, done);
}
const first = (hits, at) => [...hits].filter(alive).sort((a, b) => dist(a, at) - dist(b, at))[0];

// Waffenarm: Angriff nach vorn
const WEAPON = {
  riss(r, at, hits, api) {
    sfx.crack();
    (r >= 3 ? [-0.42, 0, 0.42] : [0]).forEach(off => {
      const end = ahead(at, at.a + off, 9), list = onLine(at, end, 0.7);
      pfLine(at.x, at.z, end.x, end.z, 0.3, 0xf1f5f9, 0.45, 0.2);
      list.filter(en => !hits.has(en)).forEach(en => { hits.add(en); hit(api, en, 8, 'RISS'); });
      if (r >= 2) { crackOpen(api, ahead(at, at.a + off, 5), 2.6, list); }
    });
  },
  lichtenberg(r, at, hits, api) {
    const en = first(hits, at); if (!en) return;
    for (let i = 0; i < (r >= 3 ? 3 : 1); i++) after(0.5 + i * 0.45, () => {
      if (!alive(en)) return;
      const pos = { x: en.x, z: en.z }; sfx.electric(); wave(pos, 1.6, 0xfbbf24);
      if (r >= 2) near(pos, 3.2).filter(o => o !== en).forEach(o => { bolt(pos, o, 0xfbbf24); hit(api, o, 5, 'ENTLADUNG'); });
      hit(api, en, 6, 'ENTLADUNG');
    });
  },
  spiral(r, at, hits, api) {
    const en = first(hits, at); if (!en) return;
    const pos = { x: en.x, z: en.z }, end = ahead(pos, at.a, 3.5);
    [0.12, 0.3].forEach((t, i) => after(t, () => {
      wave(pos, 1.5, 0x22d3ee, true); pfLine(pos.x, pos.z, end.x, end.z, 0.2, 0x22d3ee, 0.25, 1.1);
      const list = r >= 2 ? onLine(pos, end, 0.8) : alive(en) ? [en] : [];
      list.forEach(o => { hit(api, o, 5, 'BOHRER'); if (r >= 3 && i) push(o, at, 20); });
    }));
  },
  ring(r, at, hits, api) {
    const cone = (reach, dmg) => {
      sfx.metal(); wave(ahead(at, at.a, reach * 0.5), reach * 0.5, 0x93c5fd);
      near(at, reach).filter(en => angleTo(at, en) < 0.75).forEach(en => { hit(api, en, dmg, 'DRUCKWELLE'); if (r >= 2) push(en, at, 13); });
    };
    cone(6, 5);
    if (r >= 3) after(0.4, () => cone(8, 7));
  },
  wabe(r, at, hits, api) {
    const list = [...hits].filter(alive).sort((a, b) => dist(a, at) - dist(b, at)), spots = list.slice(0, r >= 3 ? 3 : 1).map(en => ({ x: en.x, z: en.z }));
    while (r >= 3 && spots.length && spots.length < 3) spots.push(ahead(spots[0], at.a + (spots.length === 1 ? 1.2 : -1.2), 2.4));
    spots.forEach(s => { wave(s, 1.8, 0x34d399); field(s, 1.8, 0x34d399, 1.8, en => { hit(api, en, 2.5, 'STACHEL'); if (r >= 2) chill(en, 0.9); }); });
  },
  leit(r, at, hits, api) {
    const a = first(hits, at); if (!a) return;
    const b = state.enemies.filter(en => en !== a && dist(en, a) < 9).sort((x, y) => dist(x, a) - dist(y, a))[0]; if (!b) return;
    const zap = dmg => { if (alive(a) && alive(b)) { bolt(a, b, 0xc084fc); } hit(api, a, dmg, 'LEITUNG'); hit(api, b, dmg, 'LEITUNG'); };
    if (r >= 2) { const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; pullTo(a, mid, 0.9, 5); pullTo(b, mid, 0.9, 5); }
    zap(5);
    if (r >= 3) after(0.6, () => { sfx.electric(); zap(6); });
  },
  impuls(r, at, hits, api) {
    const list = [...hits].filter(alive);
    list.forEach(en => api.stun(en, 1));
    if (r >= 2 && hits.size) state.player.attackCd = 0;
    if (r >= 3) gain(Math.min(24, hits.size * 6));
  }
};

// Helferarm: Kontrolle
const HELP = {
  riss(r, at, hits, api) {
    sfx.crack(); wave(at, 5.5, 0xf1f5f9);
    near(at, 5.5).forEach(en => { push(en, at, 16); if (r >= 2) api.stun(en, 0.45); });
    if (r >= 3) field(ahead(at, at.a, 4), 2.6, 0x94a3b8, 3, en => { chill(en, 0.9); hit(api, en, 1.5, 'KLUFT'); });
  },
  lichtenberg(r, at, hits, api) {
    const c = ahead(at, at.a, 4);
    field(c, 2.8, 0xfbbf24, 2.2, en => { bolt(c, en, 0xfbbf24); hit(api, en, 2.5, 'BLITZFELD'); if (r >= 2) chill(en, 0.8); },
      r >= 3 ? () => { sfx.electric(); wave(c, 2.8, 0xfbbf24); near(c, 2.8).forEach(en => api.stun(en, 1)); } : null);
  },
  spiral(r, at, hits, api) {
    state.enemies.filter(en => !dummy(en) && dist(en, at) < 13 && dist(en, at) > 3).sort((a, b) => dist(b, at) - dist(a, at)).slice(0, r >= 2 ? 2 : 1).forEach(en => {
      pfLine(en.x, en.z, at.x, at.z, 0.18, 0x22d3ee, 0.35, 1.1); pullTo(en, at, 2.6, 9); hit(api, en, 4, 'HERAN!');
      if (r >= 3) after(0.35, () => { if (alive(en)) api.stun(en, 0.8); });
    });
  },
  ring(r) {
    const p = state.player, time = r >= 2 ? 2.4 : 1.2; let t = 0;
    wave(p, 3, 0x93c5fd);
    during(time, step => { if ((t -= step) <= 0) { t = 0.4; wave(p, 2.8, 0x93c5fd); } eatShots(p, 2.9, r >= 3); });
  },
  wabe(r) { shield(1.1, r >= 2); if (r >= 3) after(1.1, () => { wave(state.player, 2, 0x34d399, true); gain(10); }); },
  leit(r, at, hits, api) {
    const own = state.constructs.filter(c => !c.returning);
    (own.length ? own : [at]).slice(0, 4).forEach(c => near(c, 7).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, r >= 2 ? 2 : 1).forEach(en => { bolt(c, en, 0xc084fc); hit(api, en, 4, 'LEITUNG'); }));
    if (r >= 3) recallMotes();
  },
  impuls(r, at, hits, api) {
    wave(at, 6, 0xfbbf24);
    near(at, 6).forEach(en => { if (dummy(en)) return; en.atkTimer = Math.max(en.atkTimer || 0, 1.6); if (r >= 2) chill(en, 2); if (r >= 3 && dist(en, at) < 3.5) api.stun(en, 0.8); });
  }
};

// Beine: from = Absprung, at = Landung
const LEGS = {
  riss(r, at, hits, api, from) {
    const burst = s => { wave(s, 3, 0xf1f5f9); near(s, 3).forEach(en => { hit(api, en, 6, 'AUFBRUCH'); push(en, s, 9); }); };
    sfx.crack(); burst(from);
    if (r >= 2) burst(at);
    if (r >= 3) { pfLine(from.x, from.z, at.x, at.z, 0.35, 0xf1f5f9, 0.6, 0.15); onLine(from, at, 0.9).forEach(en => hit(api, en, 7, 'SPALTE')); }
  },
  lichtenberg(r, at, hits, api, from) {
    bolt(from, at, 0xfbbf24); onLine(from, at, 1.3).forEach(en => hit(api, en, 7, 'BLITZSPUR'));
    if (r >= 2) haste(2);
    if (r >= 3) state.player.dashCd *= 0.5;
  },
  spiral(r, at, hits, api, from) {
    during(1.5, () => { near(from, 6).forEach(en => pullTo(en, from, 1.2, 2.2)); if (r >= 3) eatShots(from, 3.5); });
    [0, 0.5, 1].forEach(t => after(t + 0.02, () => { wave(from, 5, 0x22d3ee, true); near(from, 6).forEach(en => { hit(api, en, 2, 'SOG'); if (r >= 2) chill(en, 1.5); }); }));
  },
  ring(r, at, hits, api) {
    const size = r >= 2 ? 3.4 : 2.3, kind = KIND[state.currentEval.t1.elem] || 'normal', c = { x: at.x, z: at.z };
    field(c, size, color(), 2.2, en => api.damage(en, 2.5 * power(), kind, 0, 0, ''),
      r >= 3 ? () => { sfx.crack(); wave(c, size + 1, color()); near(c, size + 1).forEach(en => { hit(api, en, 9, 'PLATZT'); push(en, c, 12); }); } : null);
  },
  wabe(r, at, hits, api, from) {
    shield(1.1, r >= 2);
    if (r >= 3) after(0.35, () => { sfx.crack(); wave(from, 3.5, 0x34d399); near(from, 3.5).forEach(en => { hit(api, en, 10, 'KÖDER'); push(en, from, 14); }); });
  },
  leit(r, at, hits, api) {
    recallMotes();
    if (r >= 2) haste(2);
    if (r >= 3) near(at, 7).sort((a, b) => dist(a, at) - dist(b, at)).slice(0, 2).forEach(en => { bolt(at, en, 0xc084fc); hit(api, en, 8, 'ERDUNG'); });
  },
  impuls(r, at, hits, api) {
    const list = near(at, 3.2).filter(en => !dummy(en)); wave(at, 3.2, 0xfbbf24);
    list.forEach(en => api.stun(en, 0.6));
    if (r >= 2) haste(2);
    if (r >= 3) gain(Math.min(18, list.length * 6));
  }
};
const MOVES = { torso: CHEST, rightArm: WEAPON, leftArm: HELP, legs: LEGS };

// Vor dem Einsatz eines Körperteils aufrufen; gibt die API zurück, mit der er laufen soll
export function ranked(zone, api, known = []) {
  const rank = rankOf(zone), at = rank && signAt(zone);
  if (!at || !MOVES[zone]?.[at.sign] || cool[zone] > 0) return api;
  cool[zone] = COOL[zone];
  const p = state.player, start = { x: p.x, z: p.z, a: p.angle }, hits = new Set(known);
  const tagged = { ...api, damage: (en, ...rest) => { hits.add(en); api.damage(en, ...rest); } };
  after(zone === 'legs' ? 0.45 : 0.15, () => {
    // Beine: der Rang wirkt dort, wo du ankommst
    const origin = zone === 'legs' ? { x: p.x, z: p.z, a: p.angle } : start;
    if (zone === 'legs') near(origin, 2.5).forEach(en => hits.add(en));
    MOVES[zone][at.sign](rank, origin, hits, api, start);
  });
  return tagged;
}

export function updateRanks(dt) {
  for (const z in cool) if (cool[z] > 0) cool[z] -= dt;
  if (guard.back <= 0) return;
  guard.back -= dt;
  const p = state.player, fx = Math.sin(p.angle), fz = Math.cos(p.angle);
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const q = state.projectiles[i];
    if (!q.fromPlayer && dist(q, p) < 2.2 && (q.x - p.x) * fx + (q.z - p.z) * fz < 0) { dynamicGroup.remove(q.mesh); state.projectiles.splice(i, 1); }
  }
}

// Kopf-Mal: Parade
export const parriesBehind = () => signAt('head')?.sign === 'ring' && rankOf('head') >= 3;
export function headParry() {
  if (signAt('head')?.sign !== 'spiral' || rankOf('head') < 3) return;
  const p = state.player;
  state.projectiles.forEach(q => {
    if (q.fromPlayer || dist(q, p) > 7) return;
    const t = [...state.enemies].sort((a, b) => dist(a, q) - dist(b, q))[0];
    const v = Math.hypot(q.vx, q.vz) * 1.3, d = t ? dist(t, q) || 1 : 0;
    if (t) { q.vx = (t.x - q.x) / d * v; q.vz = (t.z - q.z) / d * v; } else { q.vx *= -1.3; q.vz *= -1.3; }
    q.fromPlayer = true; q.life = 1.2; q.kind = 'normal';
  });
}

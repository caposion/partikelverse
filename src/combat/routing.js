// Körper-Routing (GDD Abschnitt 4): Partikel in Beine oder Arme umlenken, je nach Art anders
import { outside } from '../world/bounds.js';
import { state } from '../state.js';
import { dynamicGroup, playerGroup } from '../world/arena3d.js';
import { flat, flame, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { coverTop, groundY } from '../world/terrain.js';
import { HELPER, isForged, armMark } from './strikeMarks.js';
import { runLicht } from './legLicht.js';
import { runRiss } from './legRiss.js';
import { isMoreLeg, runMore } from './legMore.js';
import { LEG_MOVES, legKey } from '../data/legMoves.js';
import { ARM_MOVES, armKey } from '../data/armMoves.js';
import { runArm } from './armMore.js';

const THREE = window.THREE;

// [Name, Text, -, Partikelkosten], cd = Abklingzeit der Beine
export const ROUTES = {
  fire:      { leg: ['SCHUB', 'Schub-Sprint mit Feuerspur', 16, 18, 0.9], arm: ['ABSTOSS', 'Brems-Abstoß: stößt Gegner weg und dich zurück', 14, 20] },
  electric:  { leg: ['BLITZ', 'Gerader Überladungs-Sprint durch Gegner, schwer zu lenken', 14, 20, 1.0], arm: ['SCHLAG', 'Boden-Entladung: betäubt kurz im Umkreis', 18, 24] },
  water:     { leg: ['GLEITEN', 'Flug knapp über dem Boden, lenkbar und über Deckungen hinweg', 10, 14, 1.4], arm: ['PEITSCHE', 'Strömungs-Peitsche: zieht Gegner heran', 12, 18] },
  gas:       { leg: ['SCHWEBE', 'Hoch in die Luft und kurz schweben, unten bleibt eine Sichtwand', 9, 14, 0.8], arm: ['NEBEL', 'Rückstoß nach hinten, hinterlässt eine Sichtwand', 12, 16] },
  structure: { leg: ['SPRUNG', 'Tritt-Plattform: Sprung mit Aufschlag, landet auch auf Containern', 12, 24, 1.2], arm: ['KLAUE', 'Kletter-Klauen am Container, sonst Schild-Stoß', 14, 24] },
  riss:      { leg: ['DÜSENSPRUNG', 'Kurzer, harter Satz, der beim Absprung alles wegstößt', 12, 18, 0.9], arm: ['DÜSENSTOSS', 'Strahl geradeaus durch alle Gegner in der Linie', 12, 18] },
  licht:     { leg: ['ZICKZACK', 'Sprint im Zickzack, trifft alles auf dem Weg', 14, 20, 1.1], arm: ['KETTE', 'Fäden springen von Gegner zu Gegner', 16, 22] },
  ringer:    { leg: ['RINGSPRUNG', 'Sprung, dessen Landung eine große Ringwelle wirft', 14, 24, 1.5], arm: ['WURFRING', 'Ring fliegt hinaus und kehrt zurück, trifft zweimal', 14, 20] },
  thread:    { leg: ['FADEN', 'Faden zur nächsten Wand oder Deckung und heranziehen, Prismen in Laufrichtung zuerst', 9, 14, 0.7], arm: ['ZUG', 'Faden-Zug: reißt den nächsten Gegner heran und lähmt ihn', 14, 20] }
};

// Zeichen auf den Beinen: je Element eine eigene Bewegung
Object.entries(LEG_MOVES).forEach(([key, leg]) => { ROUTES[key] = { leg }; });

// Ab gen 4 hilft der linke Arm: eigene Fähigkeiten (h_…), der rechte Arm ist die Waffe
const HELP_COST = { riss: 20, lichtenberg: 22, spiral: 20, ring: 18, wabe: 20, leit: 14, impuls: 20 };
Object.entries(HELPER).forEach(([mark, [name, text]]) => { ROUTES['h_' + mark] = { arm: [name, text, 0, HELP_COST[mark]] }; });

// Linker Arm: je Element eine eigene Fähigkeit, gleiche Kosten wie das Zeichen
Object.entries(ARM_MOVES).forEach(([mark, elems]) => Object.entries(elems).forEach(([elem, [name, text]]) => {
  ROUTES[`h_${mark}_${elem}`] = { arm: [name, text, 0, HELP_COST[mark]] };
}));

export function routeOf(ev) {
  const elem = ev.t1.elem, tier = ev.tier;
  if (elem === 'fire' || elem === 'electric' || elem === 'water') return { legs: elem, arms: elem };
  if (elem === 'mind') return { legs: 'thread', arms: 'thread' };
  if (elem === 'smoke' || elem === 'acoustic' || (elem === 'frost' && tier === 'low')) return { legs: 'gas', arms: 'gas' };
  // Flüssiges Metall gleitet, greift aber hart zu
  if (elem === 'metal' && tier !== 'high') return { legs: 'water', arms: 'structure' };
  return { legs: 'structure', arms: 'structure' };
}

export function resetRouting() {
  state.smokes = []; state.trails = [];
  Object.assign(state.player, { hiveT: 0, leaping: false });
  Object.assign(state.player, { legAgain: null, perch: null, glideT: 0, leapH: 0, leapT: 0, leapMax: 0, slam: 0, armCd: 0, noBlockT: 0 });
}

export function inSmoke(x, z) {
  return state.smokes.some(s => Math.hypot(x - s.x, z - s.z) < s.r)
    || state.clouds.some(c => Math.hypot(x - c.x, z - c.z) < c.r);
}

export function smokeBetween(x1, z1, x2, z2) {
  for (let i = 0; i <= 8; i++) if (inSmoke(x1 + (x2 - x1) * i / 8, z1 + (z2 - z1) * i / 8)) return true;
  return false;
}

export function smokeWall(x, z, r = 2.4, life = 2.8) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(ball(r * (0.35 + Math.random() * 0.2)), flat(0xcfc6d6, 0.45));
    puff.position.set((Math.random() - 0.5) * r, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * r);
    g.add(puff);
  }
  state.smokes.push({ x, z, r, life });
  addEffect(g, life, k => g.scale.setScalar(0.7 + Math.min(1, k * 5) * 0.3));
}

function ring(x, z, r, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40), flat(color, 0.8));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.15, z);
  addEffect(m, 0.3, k => { m.scale.setScalar(0.4 + k * 0.6); m.material.opacity = 0.8 * (1 - k); });
}

function around(x, z, r, fn) {
  [...state.enemies].forEach(en => {
    const d = Math.hypot(en.x - x, en.z - z);
    if (d < r + en.r) fn(en, (en.x - x) / (d || 1), (en.z - z) / (d || 1), d);
  });
}

function climbOnto(c) {
  const p = state.player;
  p.x = Math.max(c.x - c.w / 2 + 0.3, Math.min(c.x + c.w / 2 - 0.3, p.x));
  p.z = Math.max(c.z - c.d / 2 + 0.3, Math.min(c.z + c.d / 2 - 0.3, p.z));
  p.perch = c; p.h = coverTop(c); p.vx = p.vz = 0; p.dashTimer = 0;
  spawnFct('OBEN!', p.x, 2.8, p.z, '#d8dde6', 15);
}

// Dasselbe Zeichen, anderes Element: der Treffer trägt die Elementwirkung deines Partikels
const KIND = { fire: 'fire', electric: 'electric', water: 'water', frost: 'frost', bio: 'bio', mind: 'mind' };
function hitWith(api, en, dmg, kx, kz, label) {
  api.damage(en, dmg, KIND[state.currentEval.t1.elem] || 'normal', kx, kz, label);
  if (state.enemies.includes(en)) api.element?.(en, dmg);
}

// ---------- Tätowierungen: welche Fähigkeit ein Zeichen für diesen Charakter bedeutet ----------
// Zeichen mit zwei Fähigkeiten: das (erste) Element entscheidet.
export function inkType(mark, elem) {
  if (mark === 'spiral') return ['water', 'metal', 'bio', 'frost'].includes(elem) ? 'water' : 'gas';
  if (mark === 'impuls') return ['electric', 'mind', 'acoustic', 'metal', 'crystal'].includes(elem) ? 'electric' : 'fire';
  if (mark === 'riss') return 'riss';
  if (mark === 'lichtenberg') return 'licht';
  if (mark === 'ring') return 'ringer';
  if (mark === 'leit') return 'thread';
  if (mark === 'waben') return 'structure';
  return null;
}

// Ab gen 3 bestimmt auch ein angeborenes Mal, was Beine und Arme können
export const markType = (m, elem) => inkType(m === 'wabe' ? 'waben' : m, elem);
const innateType = (zone, ev) => {
  const m = ev.raw.gen >= 3 && state.player.zones?.[zone]?.m;
  return m && m !== 'none' ? markType(m, ev.t1.elem) : null;
};

// Welches Zeichen liegt gerade auf den Beinen?
export function legsMark() {
  const own = state.currentEval.raw.gen >= 3 && state.player.zones?.legs?.m;
  return state.player.ink?.legs || (own && own !== 'none' ? own : null);
}

export function legsType() {
  const ev = state.currentEval;
  return legKey(legsMark(), inkType(state.player.ink?.legs, ev.t1.elem) || innateType('legs', ev) || routeOf(ev).legs, ev.t1.elem);
}

// side: 'rightArm' oder 'leftArm'. Den linken Arm gibt es erst mit Tätowierung.
export function armType(side = 'rightArm') {
  const ev = state.currentEval;
  if (isForged()) {
    const { mark } = armMark(side);
    return side === 'leftArm' && HELPER[mark] ? armKey(mark, ev.t1.elem) : null;
  }
  const own = inkType(state.player.ink?.[side], ev.t1.elem);
  return own || innateType(side, ev) || (side === 'rightArm' ? routeOf(ev).arms : null);
}

export const legHelpers = { around, hit: hitWith, smokeWall, ring, pull: pullTo, anchor: threadAnchor };

// Beine. mx/mz: Laufrichtung (normiert)
export function legRoute(type, mx, mz, api) {
  const p = state.player;
  const dash = (speed, time) => { p.dashVx = mx * speed; p.dashVz = mz * speed; p.dashTimer = time; };

  if (type === 'fire') {
    sfx.fire();
    // Mitte des Gebiets, in dem man steht (einzelne Arena: 0/0)
    const home = state.story ? state.story.areas.find(a => Math.abs(p.x - a.cx) <= 17 && Math.abs(p.z - a.cz) <= 17) : { cx: 0, cz: 0 };
    const mid = { x: home ? home.cx : 0, z: home ? home.cz : 0 }, edge = 17 - 2.6;
    const wall = !home ? null : Math.abs(p.z - mid.z) > edge && Math.abs(mx) > 0.4 ? 'z' : Math.abs(p.x - mid.x) > edge && Math.abs(mz) > 0.4 ? 'x' : null;
    if (wall) {
      // Wandlauf: an der Wand entlang, hoch über den Nahkämpfern
      p[wall] = mid[wall] + Math.sign(p[wall] - mid[wall]) * 16.2;
      p.dashVx = wall === 'z' ? Math.sign(mx) * 19 : 0; p.dashVz = wall === 'x' ? Math.sign(mz) * 19 : 0;
      p.dashTimer = p.leapT = p.leapMax = 0.6;
      spawnFct('WANDLAUF!', p.x, 3.2, p.z, '#ffb347', 16);
    } else dash(22, 0.34); // am Boden bleiben, hoch geht es nur an der Wand
    state.trails.push({ t: p.dashTimer, next: 0 });
  } else if (type === 'electric') {
    sfx.electric(); dash(32, 0.22); p.slide = 0.3;
    const hit = new Set();
    state.trails.push({ t: 0.22, hit, kind: 'electric' });
  } else if (type === 'water') {
    sfx.hover();
    p.glideKind = 'glide'; p.glideT = p.glideMax = 1.05; p.glideDx = mx; p.glideDz = mz; p.dashTimer = 0; p.perch = null;
  } else if (type === 'gas') {
    // Senkrecht hoch und kurz in der Luft stehen; unten bleibt eine Nebelwand zurück
    sfx.smoke(); sfx.hover(); smokeWall(p.x, p.z); ring(p.x, p.z, 1.6, state.currentEval.colorHex);
    p.glideKind = 'hover'; p.glideT = p.glideMax = 1.5; p.dashTimer = 0; p.perch = null;
  } else if (type === 'riss') {
    sfx.crack(); ring(p.x, p.z, 2.6, state.currentEval.colorHex);
    around(p.x, p.z, 2.6, (en, nx, nz) => hitWith(api, en, 14 * p.mods.damageMult, nx * 12, nz * 12, 'DÜSE!'));
    dash(34, 0.16);
  } else if (type.startsWith('riss_')) {
    runRiss(type.slice(5), mx, mz, api, legHelpers);
  } else if (type.startsWith('lichtenberg_')) {
    runLicht(type.slice(12), mx, mz, api, legHelpers);
  } else if (isMoreLeg(type)) {
    runMore(type, mx, mz, api, legHelpers);
  } else if (type === 'licht') {
    sfx.electric(); dash(24, 0.36); state.trails.push({ t: 0.36, kind: 'zig', hit: new Set(), mx, mz, side: 1, next: 0 });
  } else if (type === 'ringer') {
    sfx.crack(); dash(11, 0.55); p.leapT = p.leapMax = 0.55; p.slam = 2;
  } else if (type === 'structure') {
    sfx.crack(); dash(14, 0.45); p.leapT = p.leapMax = 0.45; p.slam = 1;
  } else {
    sfx.ping();
    // Ein Prisma in Laufrichtung dient als Anker, sonst die nächste Wand oder Deckung
    const prism = state.constructs.filter(c => c.kind === 'prism' && !c.returning)
      .filter(c => ((c.x - p.x) * mx + (c.z - p.z) * mz) / (Math.hypot(c.x - p.x, c.z - p.z) || 1) > 0.7)
      .sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0];
    const d = prism ? Math.hypot(prism.x - p.x, prism.z - p.z) : 0;
    if (prism && d > 11.5) {
      // Netz überspannt: Faden reißt, ungebremster Sturz
      dynamicGroup.remove(prism.mesh); state.constructs.splice(state.constructs.indexOf(prism), 1);
      p.stunTimer = 0.7; spawnFct('NETZ GERISSEN!', p.x, 2.8, p.z, '#f87171', 16);
    } else if (prism && d > 2) {
      pullTo(prism.x, prism.z);
    } else {
      const a = threadAnchor(mx, mz);
      pullTo(a.x, a.z);
    }
  }
}

// Erster Halt in Schussrichtung: Deckung oder Arenawand
export function threadAnchor(mx, mz) {
  const p = state.player;
  let x = p.x, z = p.z;
  for (let l = 0; l < 48; l += 0.25) {
    const nx = p.x + mx * l, nz = p.z + mz * l;
    if (outside(nx, nz, p.r)) break;
    // Deckung, an der man gerade lehnt, sperrt nur, wenn man in sie hinein zielt
    if (state.covers.some(c => c.alive && c !== p.perch && Math.abs(nx - c.x) < c.w / 2 + p.r && Math.abs(nz - c.z) < c.d / 2 + p.r
      && Math.hypot(nx - c.x, nz - c.z) < Math.hypot(p.x - c.x, p.z - c.z) + (Math.abs(p.x - c.x) < c.w / 2 + p.r && Math.abs(p.z - c.z) < c.d / 2 + p.r ? 0 : 99))) break;
    x = nx; z = nz;
  }
  return { x, z };
}

export function pullTo(x, z) {
  const p = state.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.3) return 0;
  const t = Math.max(0.12, d / 36);
  p.dashVx = dx / t; p.dashVz = dz / t; p.dashTimer = t; p.pulling = true;
  p.dodgeFloor = Math.max(0, t - 0.25); // Ausweichen nur am Anfang, nicht den ganzen Zug
  // Auf eine Laderampe zieht dich der Faden hinauf
  if (groundY(x, z) - (p.h || 0) > 0.45) p.leapT = p.leapMax = t;
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1), flat(0xfbbf24, 0.95));
  line.rotation.y = Math.atan2(dx, dz);
  const place = () => {
    const rest = Math.hypot(x - p.x, z - p.z);
    line.scale.set(1, 1, Math.max(0.05, rest)); line.position.set((p.x + x) / 2, 1.3 + (p.h || 0), (p.z + z) / 2);
  };
  place();
  addEffect(line, t, place, false);
  return t;
}

// Arme. api: { damage(en, dmg, kind, kx, kz, label), stun(en, t), pushCover() }
export function armRoute(type, api, strong = false) {
  const p = state.player, fx_ = Math.sin(p.angle), fz = Math.cos(p.angle), power = p.mods.damageMult;
  const recoil = (speed) => { p.dashVx = -fx_ * speed; p.dashVz = -fz * speed; p.dashTimer = 0.16; };

  if (type.startsWith('h_')) {
    const [, mark, elem] = type.split('_');
    return elem ? runArm(mark, elem, api, legHelpers, strong) : helper(mark, api, strong);
  }

  if (type === 'fire') {
    sfx.fire(); ring(p.x, p.z, 4, 0xff7a22);
    around(p.x, p.z, 4, (en, nx, nz) => api.damage(en, 12 * power, 'fire', nx * 12, nz * 12, 'ABSTOSS'));
    recoil(18);
  } else if (type === 'electric') {
    sfx.electric(); ring(p.x, p.z, 4.2, 0xfbbf24);
    around(p.x, p.z, 4.2, en => { api.damage(en, 10 * power, 'electric', 0, 0, ''); api.stun(en, 0.9); });
  } else if (type === 'water' || type === 'thread') {
    // Ziel in Blickrichtung heranziehen
    const target = [...state.enemies].filter(en => ((en.x - p.x) * fx_ + (en.z - p.z) * fz) / (Math.hypot(en.x - p.x, en.z - p.z) || 1) > 0.6)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const color = type === 'water' ? 0x22d3ee : 0xfbbf24;
    const reach = target ? Math.min(10, Math.hypot(target.x - p.x, target.z - p.z)) : 7;
    const line = new THREE.Mesh(new THREE.BoxGeometry(type === 'water' ? 0.3 : 0.08, 0.08, reach), flat(color, 0.9));
    line.position.set(p.x + fx_ * reach / 2, 1.2, p.z + fz * reach / 2); line.rotation.y = p.angle;
    addEffect(line, 0.22);
    if (type === 'water') sfx.water(); else sfx.snap();
    if (target && Math.hypot(target.x - p.x, target.z - p.z) < 10) {
      const d = Math.hypot(target.x - p.x, target.z - p.z), pull = Math.max(0, d - 2.4) * 10;
      api.damage(target, 10 * power, type === 'water' ? 'water' : 'mind', 0, 0, 'HERAN!');
      if (target.type !== 'dummy' && target.type !== 'armorDummy') { target.kx = -(target.x - p.x) / d * pull; target.kz = -(target.z - p.z) / d * pull; }
      api.stun(target, type === 'thread' ? 1.1 : 0.6);
    }
  } else if (type === 'riss') {
    sfx.crack();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 8), flat(state.currentEval.colorHex, 0.85));
    beam.position.set(p.x + fx_ * 4, 1.2 + (p.h || 0), p.z + fz * 4); beam.rotation.y = p.angle; addEffect(beam, 0.2);
    [...state.enemies].forEach(en => {
      const dx = en.x - p.x, dz = en.z - p.z, along = dx * fx_ + dz * fz;
      if (along > 0 && along < 8 + en.r && Math.abs(dx * fz - dz * fx_) < en.r + 0.7) hitWith(api, en, 18 * power, fx_ * 9, fz * 9, 'DÜSE!');
    });
    recoil(8);
  } else if (type === 'licht') {
    sfx.electric();
    let from = p, left = 4;
    const done = [];
    while (left--) {
      const t = state.enemies.filter(en => !done.includes(en) && Math.hypot(en.x - from.x, en.z - from.z) < (done.length ? 6 : 8))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
      if (!t) break;
      done.push(t);
      const len = Math.hypot(t.x - from.x, t.z - from.z);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, Math.max(0.1, len)), flat(state.currentEval.colorHex, 0.95));
      line.position.set((from.x + t.x) / 2, 1.2, (from.z + t.z) / 2); line.rotation.y = Math.atan2(t.x - from.x, t.z - from.z); addEffect(line, 0.22);
      from = { x: t.x, z: t.z };
      hitWith(api, t, 11 * power, 0, 0, 'KETTE!');
    }
  } else if (type === 'ringer') {
    sfx.metal();
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 8, 22), flat(state.currentEval.colorHex, 0.95));
    mesh.rotation.x = Math.PI / 2; dynamicGroup.add(mesh);
    state.trails.push({ t: 0.9, kind: 'disc', mesh, hit: new Set(), back: false, x: p.x, z: p.z, fx: fx_, fz });
  } else if (type === 'gas') {
    sfx.smoke(); smokeWall(p.x + fx_ * 1.5, p.z + fz * 1.5, 2.8, 3.2); recoil(24);
  } else {
    const hold = state.covers.find(c => c.alive && c !== p.perch && Math.hypot(Math.max(0, Math.abs(p.x + fx_ * 1.2 - c.x) - c.w / 2), Math.max(0, Math.abs(p.z + fz * 1.2 - c.z) - c.d / 2)) < 0.7);
    if (hold) {
      sfx.metal(); climbOnto(hold);
      return;
    }
    sfx.metal(); ring(p.x + fx_ * 1.8, p.z + fz * 1.8, 2.6, 0xd8dde6);
    around(p.x + fx_ * 1.8, p.z + fz * 1.8, 2.4, (en, nx, nz) => {
      api.damage(en, 16 * power, 'normal', fx_ * 8, fz * 8, 'DECKUNG GEBROCHEN!'); api.stun(en, 1.2);
    });
  }
}

function shootDown(hit) {
  for (let j = state.projectiles.length - 1; j >= 0; j--) {
    const s = state.projectiles[j];
    if (!s.fromPlayer && hit(s)) { dynamicGroup.remove(s.mesh); state.projectiles.splice(j, 1); }
  }
}

// ---------- Helfer des linken Arms (ab gen 4). strong = erzwungenes Mal ----------
function helper(mark, api, strong) {
  const p = state.player, fx_ = Math.sin(p.angle), fz = Math.cos(p.angle), power = p.mods.damageMult * (strong ? 1.5 : 1);
  const color = state.currentEval.colorHex;
  const bolt = (a, b, width = 0.08, time = 0.3) => {
    const len = Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z));
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, width, len), flat(color, 0.95));
    m.position.set((a.x + b.x) / 2, 1.2 + (p.h || 0), (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    addEffect(m, time);
  };
  const movable = en => en.type !== 'dummy' && en.type !== 'armorDummy';

  if (mark === 'riss') {
    const r = strong ? 5.5 : 4.2;
    sfx.crack(); ring(p.x, p.z, r, 0xf1f5f9); state.shakeIntensity = Math.max(state.shakeIntensity, 0.45);
    around(p.x, p.z, r, (en, nx, nz) => hitWith(api, en, 8 * power, nx * (strong ? 26 : 19), nz * (strong ? 26 : 19), 'STOSS'));
  } else if (mark === 'lichtenberg') {
    sfx.electric();
    [...state.enemies].filter(en => Math.hypot(en.x - p.x, en.z - p.z) < 9)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, strong ? 5 : 3)
      .forEach(en => {
        const time = strong ? 2.4 : 1.6;
        bolt(p, en, 0.07, 0.5); ring(en.x, en.z, en.r + 0.5, color);
        api.damage(en, 6 * power, 'electric', 0, 0, 'GEFESSELT');
        api.stun(en, time);
      });
  } else if (mark === 'spiral') {
    const r = strong ? 6.5 : 5, c = { x: p.x + fx_ * 4.5, z: p.z + fz * 4.5 };
    sfx.smoke();
    const whirl = new THREE.Group(); whirl.position.set(c.x, 0.3 + (p.h || 0), c.z);
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r * (0.25 + i * 0.25), 0.08, 6, 30, Math.PI * 1.3), flat(color, 0.85));
      arc.rotation.x = Math.PI / 2; arc.rotation.z = i * 2.1; whirl.add(arc);
    }
    addEffect(whirl, 0.7, (k, step) => { whirl.rotation.y -= step * 12; whirl.scale.setScalar(1 - k * 0.6); }, false);
    around(c.x, c.z, r, (en, nx, nz, d) => {
      api.damage(en, 7 * power, 'normal', 0, 0, 'STRUDEL');
      if (movable(en)) { en.kx = -nx * Math.min(d, r) * 7; en.kz = -nz * Math.min(d, r) * 7; }
      api.stun(en, strong ? 1.1 : 0.6);
    });
  } else if (mark === 'ring') {
    const r = strong ? 8 : 6;
    sfx.metal(); ring(p.x, p.z, r, 0x93c5fd); ring(p.x, p.z, r * 0.6, color);
    shootDown(s => Math.hypot(s.x - p.x, s.z - p.z) < r);
    state.trails.push({ t: strong ? 1.4 : 0.7, kind: 'ward', r: strong ? 4 : 3 });
    around(p.x, p.z, r * 0.55, (en, nx, nz) => api.damage(en, 4 * power, 'normal', nx * 9, nz * 9, ''));
  } else if (mark === 'wabe') {
    const width = strong ? 5.4 : 3.8, life = strong ? 6.5 : 4.5, x = p.x + fx_ * 1.7, z = p.z + fz * 1.7;
    sfx.metal();
    const wall = new THREE.Group(); wall.position.set(x, p.h || 0, z); wall.rotation.y = p.angle;
    const cells = Math.round(width / 0.72);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < cells; i++) {
        const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 6), flat(color, 0.55));
        cell.rotation.x = Math.PI / 2;
        cell.position.set((i - (cells - 1) / 2) * 0.72 + (row % 2) * 0.36 - 0.18, 0.4 + row * 0.62, 0);
        const edge = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 5, 6), flat(0xf1f5f9, 0.9));
        edge.position.copy(cell.position); edge.rotation.z = Math.PI / 6;
        wall.add(cell, edge);
      }
    }
    addEffect(wall, life, k => wall.scale.set(1, Math.min(1, k * 12) * (k > 0.9 ? (1 - k) * 10 : 1), 1), false);
    state.trails.push({ t: life, kind: 'wall', x, z, fx: fx_, fz, w: width });
  } else if (mark === 'leit') {
    const range = strong ? 17 : 12;
    sfx.ping();
    // Deckung in Blickrichtung: hinziehen und hinaufsteigen, sonst zur nächsten Wand
    const goal = state.covers.filter(c => c.alive && c !== p.perch).map(c => ({ c, d: Math.hypot(c.x - p.x, c.z - p.z) }))
      .filter(o => o.d < range && ((o.c.x - p.x) * fx_ + (o.c.z - p.z) * fz) / (o.d || 1) > 0.75).sort((a, b) => a.d - b.d)[0];
    const target = goal ? goal.c : threadAnchor(fx_, fz);
    p.perch = null; p.h = goal ? p.h : 0;
    const time = pullTo(target.x, target.z);
    let wait = time;
    addEffect(new THREE.Group(), time + 0.05, (k, step) => {
      wait -= step;
      if (wait > 0 || wait === -99) return;
      wait = -99;
      if (goal?.c.alive) climbOnto(goal.c);
      if (strong) around(p.x, p.z, 3.2, (en, nx, nz) => hitWith(api, en, 14 * p.mods.damageMult, nx * 9, nz * 9, 'AUFSCHLAG'));
    }, false);
  } else {
    const r = strong ? 5.2 : 3.8;
    sfx.electric(); ring(p.x, p.z, r, 0xfbbf24);
    around(p.x, p.z, r, en => { api.damage(en, 6 * power, 'electric', 0, 0, ''); api.stun(en, strong ? 1.6 : 1.0); });
  }
}

export function updateRouting(dt, api) {
  const p = state.player;
  if (p.armCd > 0) p.armCd -= dt;
  if (p.armCd2 > 0) p.armCd2 -= dt;
  if (p.noBlockT > 0) p.noBlockT -= dt;
  if (p.hiveT > 0) p.hiveT -= dt;
  if (p.glideT > 0) {
    p.glideT -= dt;
    // Nicht in einem Container landen: so lange weitersegeln, bis der Boden frei ist
    const under = state.covers.find(c => c.alive && Math.abs(p.x - c.x) < c.w / 2 + p.r && Math.abs(p.z - c.z) < c.d / 2 + p.r);
    if (under && p.glideT < 0.25) {
      p.glideOver = (p.glideOver || 0) + dt;
      if (p.glideOver < 1) p.glideT = 0.25;
      else { p.glideT = 0; climbOnto(under); }
    }
    if (p.glideT <= 0) { p.glideT = 0; p.glideOver = 0; ring(p.x, p.z, 1.4, state.currentEval.colorHex); }
    if (p.glideKind === 'hover') {
      // Schnell hochsteigen, oben kurz schweben, weich landen
      const up = Math.min(1, (p.glideMax - p.glideT) / 0.35), down = Math.min(1, p.glideT / 0.4);
      const rise = Math.max(0, Math.min(1 - (1 - up) * (1 - up), down * down * (3 - 2 * down)));
      const height = under ? Math.max(3.4, coverTop(under) + 1.4) : 3.4;
      p.glideLift = (p.glideLift || 0) + (height * rise + Math.sin(p.glideT * 6) * 0.08 * rise - (p.glideLift || 0)) * Math.min(1, dt * 14);
      playerGroup.position.y = (p.h || 0) + p.glideLift;
      if (Math.random() < dt * 30 && api.burst) api.burst(p.x, p.glideLift - 0.1, p.z, state.currentEval.colorHex, 1, 1, 0.35, -1.5);
    } else {
      const rise = Math.max(0, Math.min(1, (p.glideMax - p.glideT) / 0.25, p.glideT / 0.3));
      // Über Containern höher steigen
      p.glideLift = (p.glideLift || 0) + (((under ? coverTop(under) + 0.5 : 1.5) * rise) - (p.glideLift || 0)) * Math.min(1, dt * 10);
      playerGroup.position.y = (p.h || 0) + p.glideLift;
      if (Math.random() < dt * 30 && api.burst) api.burst(p.x, p.glideLift + 0.6, p.z, state.currentEval.colorHex, 1, 1, 0.35, 0.3);
    }
  } else p.glideLift = 0;

  for (let i = state.smokes.length - 1; i >= 0; i--) {
    state.smokes[i].life -= dt;
    if (state.smokes[i].life <= 0) state.smokes.splice(i, 1);
  }

  for (let i = state.trails.length - 1; i >= 0; i--) {
    const t = state.trails[i]; t.t -= dt;
    if (t.kind === 'electric') {
      around(p.x, p.z, 1.3, en => { if (!t.hit.has(en)) { t.hit.add(en); api.damage(en, 18 * p.mods.damageMult, 'electric', 0, 0, 'DURCHSCHLAG'); } });
      state.puddles.forEach(pd => { if (Math.hypot(p.x - pd.x, p.z - pd.z) < pd.r) api.shockPuddle(pd); });
      if (t.t <= 0) state.trails.splice(i, 1);
    } else if (t.kind === 'zig') {
      t.next -= dt;
      if (t.next <= 0) {
        t.next = 0.09; t.side *= -1;
        p.dashVx = (t.mx - t.mz * t.side * 0.9) * 24; p.dashVz = (t.mz + t.mx * t.side * 0.9) * 24;
        api.burst?.(p.x, 0.6, p.z, state.currentEval.colorHex, 4, 4, 0.25, 0.5);
      }
      around(p.x, p.z, 1.3, en => { if (!t.hit.has(en)) { t.hit.add(en); hitWith(api, en, 14 * p.mods.damageMult, 0, 0, 'ZICKZACK'); } });
      if (t.t <= 0) state.trails.splice(i, 1);
    } else if (t.kind === 'licht' || t.kind === 'leg') {
      if (!t.step(dt)) state.trails.splice(i, 1);
    } else if (t.kind === 'ward') {
      // Abwehrwelle: Geschosse in Reichweite verpuffen
      shootDown(s => Math.hypot(s.x - p.x, s.z - p.z) < t.r);
      if (t.t <= 0) state.trails.splice(i, 1);
    } else if (t.kind === 'wall') {
      // Wabenwand: hält Geschosse auf und Gegner draußen
      const local = o => ({ side: (o.x - t.x) * t.fz - (o.z - t.z) * t.fx, along: (o.x - t.x) * t.fx + (o.z - t.z) * t.fz });
      shootDown(s => { const l = local(s); return Math.abs(l.side) < t.w / 2 && Math.abs(l.along) < 0.6; });
      state.enemies.forEach(en => {
        if (en.type === 'dummy' || en.type === 'armorDummy') return;
        const l = local(en), r = (en.r || 0.6) + 0.3;
        if (Math.abs(l.side) < t.w / 2 && Math.abs(l.along) < r) { const push = (l.along < 0 ? -r : r) - l.along; en.x += t.fx * push; en.z += t.fz * push; }
      });
      if (t.t <= 0) state.trails.splice(i, 1);
    } else if (t.kind === 'disc') {
      const k = 1 - Math.max(0, t.t) / 0.9, out = Math.sin(Math.PI * k) * 8;
      if (k > 0.5 && !t.back) { t.back = true; t.hit.clear(); }
      // Hinweg ab dem Wurfpunkt, Rückweg zu dir
      const bx = t.back ? p.x : t.x, bz = t.back ? p.z : t.z;
      const x = bx + t.fx * out, z = bz + t.fz * out;
      t.mesh.position.set(x, 1.1 + (p.h || 0), z); t.mesh.rotation.z += dt * 18;
      around(x, z, 0.9, en => { if (!t.hit.has(en)) { t.hit.add(en); hitWith(api, en, 10 * p.mods.damageMult, 0, 0, 'RING!'); } });
      if (t.t <= 0) { dynamicGroup.remove(t.mesh); state.trails.splice(i, 1); }
    } else {
      // Feuerspur: brennende Flecken, die 2 Sekunden Schaden machen
      t.next -= dt;
      if (t.t > 0 && t.next <= 0) {
        t.next = 0.06;
        const x = p.x, z = p.z, g = new THREE.Group(); g.position.set(x, 0.3, z);
        g.add(flame(0.7));
        let tick = 0.1;
        addEffect(g, 1.8, (k, step) => {
          tick -= step;
          if (tick <= 0) { tick = 0.5; around(x, z, 0.8, en => api.damage(en, 4 * p.mods.damageMult, 'fire', 0, 0, '')); }
        });
      }
      if (t.t <= 0) state.trails.splice(i, 1);
    }
  }

  // Sprungbogen
  if (p.leapT > 0) {
    p.leapT -= dt;
    // Nach einem Bein-Sprung nicht in einer Deckung stecken bleiben
    if (p.leapT <= 0 && (['structure', 'ringer'].includes(legsType()) || legsType().includes('_'))) {
      const under = state.covers.find(c => c.alive && Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.z - c.z) < c.d / 2);
      if (under) climbOnto(under);
    }
    playerGroup.position.y = (p.h || 0) + Math.sin(Math.PI * (1 - Math.max(0, p.leapT) / p.leapMax)) * (p.leapH || 2.6);
    if (p.leapT <= 0) p.leapH = 0;
    if (p.leapT <= 0 && p.slam) {
      const big = p.slam === 2, r = big ? 5 : 3;
      p.slam = 0; sfx.crack(); ring(p.x, p.z, r, big ? state.currentEval.colorHex : 0xd8dde6); state.shakeIntensity = Math.max(state.shakeIntensity, 0.6);
      around(p.x, p.z, r, (en, nx, nz) => hitWith(api, en, (big ? 16 : 20) * p.mods.damageMult, nx * 9, nz * 9, 'AUFSCHLAG'));
    }
  }
}

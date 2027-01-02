// Symbiose-Spezialangriff (ab Stufe 4): beide Partikelarten verschmelzen vor dem Körper zu einer Kugel
import { state } from '../state.js';
import { dynamicGroup, scene } from '../world/arena3d.js';
import { FUSIONS, FUSION_BUILD } from '../data/constructForms.js';
import { makeParticle } from '../world/particleForm.js';
import { outside } from '../world/bounds.js';
import { addEffect } from './effects.js';
import { sfx, spawnFct, flashActionEl } from '../ui/hud.js';

const THREE = window.THREE;
export const SYM_COST = 40;
const FUSE = 0.55, SPEED = 14, RANGE = 10, RADIUS = 4.2, COOLDOWN = 9;

const shortName = t => t.name.split(' /')[0];
const WAVE_SPEED = 11, WAVE_HALF = 3.2, NET_RANGE = 10, NET_TIME = 4;
// Ab gen 5 hat jeder Archetyp seine eigene Fusion
const own = () => (state.currentEval.raw.gen >= 5 ? state.currentEval.raw.archetype : null);
const build = () => FUSION_BUILD[state.currentEval.tier] || FUSION_BUILD.mid;
const fixed = en => en.type === 'dummy' || en.type === 'armorDummy';

export function doSymbiose(api) {
  const { player, currentEval: ev } = state;
  if (state.gameState !== 'playing' || state.fusion || player.symCd > 0 || player.stunTimer > 0) return;
  if (player.stage < 4) { spawnFct('🔒 SYMBIOSE AB STUFE 4!', player.x, 2.6, player.z, '#fbbf24', 13); return; }
  if (player.pool < api.particleCost(SYM_COST)) { api.noParticles(); return; }
  sfx.init(); sfx.levelUp(); flashActionEl('actSym');
  const bound = api.spend(SYM_COST);
  player.cast = player.castMax = FUSE + 0.4; player.castPull = false;
  player.symCd = COOLDOWN; player.aimLock = FUSE + 0.2; player.blocking = false;

  // Zweite Talentform in der Zweitfarbe, die erste behält ihre Farbe
  const first = { ...ev, accentHex: ev.colorHex }, second = { ...ev, t1: ev.t2, colorHex: ev.accentHex };
  const group = new THREE.Group(), bits = [];
  for (let i = 0; i < 28; i++) {
    const m = makeParticle(i % 2 ? second : first, i % 2 ? 0 : 1, 1.15);
    group.add(m); bits.push(m);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  const halos = [ev.colorHex, ev.accentHex].map(color => new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })));
  group.add(core, ...halos); dynamicGroup.add(group);

  const dx = Math.sin(player.angle), dz = Math.cos(player.angle);
  state.fusion = { phase: 'fuse', t: 0, k: 0, bound, group, bits, core, halos, dx, dz, x: player.x + dx * 1.6, z: player.z + dz * 1.6, y: 1.35 + (player.h || 0), flown: 0, hit: new Set() };
  const title = own() ? `${FUSIONS[own()].name}: ` : '';
  spawnFct(`${title}${shortName(ev.t1)} × ${shortName(ev.t2)}`.toUpperCase(), player.x, 3, player.z, ev.css2, 17);
}

export function updateSymbiose(dt, api) {
  updateNet(dt);
  const f = state.fusion;
  if (!f) return;
  const { player } = state;
  f.t += dt;
  if (f.phase === 'wave') return roll(f, dt, api);
  if (f.phase === 'after') return aftershocks(f, api);
  if (f.phase === 'fuse') {
    f.k = Math.min(1, f.t / FUSE);
    f.x = player.x + f.dx * 1.6; f.z = player.z + f.dz * 1.6; f.y = 1.35 + (player.h || 0);
  } else {
    const step = SPEED * dt;
    f.x += f.dx * step; f.z += f.dz * step; f.flown += step;
  }
  f.group.position.set(f.x, f.y, f.z);
  f.group.rotation.y = Math.atan2(f.dx, f.dz);

  // Zwei Stränge in den beiden Farben drehen sich ineinander
  const r = f.phase === 'fuse' ? 1.5 * (1 - f.k) + 0.6 : 0.6;
  f.bits.forEach((b, i) => {
    const side = i % 2 ? Math.PI : 0, u = i / f.bits.length;
    const a = side + u * 5 + f.t * 11;
    b.position.set(Math.cos(a) * r, Math.sin(a) * r, f.phase === 'fuse' ? (u - 0.5) * 0.7 * (1 - f.k) : -u * 1.8);
  });
  f.core.scale.setScalar(f.phase === 'fuse' ? 0.1 + 0.9 * f.k : 1 + Math.sin(f.t * 22) * 0.08);
  f.halos[0].rotation.set(f.t * 7, f.t * 3, 0); f.halos[1].rotation.set(f.t * -4, f.t * 8, 1.2);

  if (f.phase === 'fuse') {
    if (f.k >= 1) {
      if (own() === 'mind') return net(f, api);
      if (own() === 'matter') return startWave(f);
      f.phase = 'fly'; f.t = 0; sfx.electric();
      player.swingAnim = 'slash'; player.swingMax = player.swing = 0.45; player.swingDir = 1; player.swingHeavy = true; player.swingId++;
    }
    return;
  }

  [...state.enemies].forEach(en => {
    if (f.hit.has(en) || Math.hypot(en.x - f.x, en.z - f.z) > en.r + 0.9) return;
    f.hit.add(en);
    api.damage(en, (own() ? 60 * build().dmg : 60) * player.mods.damageMult, 'normal', f.dx, f.dz, true);
  });
  const wall = api.cover(f.x, f.z, f.y);
  if (wall) api.hitCover(wall, 200);
  if (wall || f.flown >= RANGE || outside(f.x, f.z, 0.8)) explode(f, api);
}

// Die Eigenschaft beider Talente wirkt auf alle im Einschlag
const ELEMENT = {
  fire: (en) => { en.burnT = Math.max(en.burnT || 0, 3); },
  electric: (en, api, m) => { api.damage(en, 35 * m, 'electric', 0, 0, true); api.stun(en, 0.4); },
  water: (en) => { en.chillT = Math.max(en.chillT || 0, 2.5); },
  frost: (en, api) => { en.chillT = Math.max(en.chillT || 0, 3); api.stun(en, 0.9); },
  metal: (en, api, m) => { if (en.shieldActive) api.damage(en, 45 * m, 'normal', 0, 0, true); },
  crystal: (en, api, m) => { api.damage(en, 30 * m, 'normal', 0, 0, true); },
  acoustic: (en, api) => { api.stun(en, 1.2); },
  mind: (en) => { en.lagTimer = Math.max(en.lagTimer || 0, 1.5); },
  bio: () => {},
  smoke: () => {}
};

// Ein Treffer der Fusion samt Wirkung beider Talente
function strike(en, dmg, dx, dz, label, api) {
  const { player, currentEval: ev } = state, mult = player.mods.damageMult;
  api.damage(en, dmg * mult, 'normal', dx, dz, true, label);
  [ev.t1.elem, ev.t2.elem].forEach(e => { if (en.hp > 0 && ELEMENT[e]) ELEMENT[e](en, api, mult); });
}

// Druckwelle aus Partikeln; eine dünne Linie zeigt die genaue Reichweite
function ringFlash(x, y, z, color, radius, time) {
  const ev = state.currentEval, alt = color === ev.accentHex;
  const look = alt ? { ...ev, t1: ev.t2, colorHex: ev.accentHex } : { ...ev, accentHex: ev.colorHex };
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z);
  addEffect(ring, time, k => { const s = 0.3 + k * radius; ring.scale.set(s, s, 1); ring.material.opacity = 0.6 * (1 - k); }, false);
  const count = Math.round(8 + radius * 3);
  for (let i = 0; i < count; i++) {
    const m = makeParticle(look, 0, 1.25), a = i / count * Math.PI * 2, alpha = m.userData.alpha, b = [m.scale.x, m.scale.y, m.scale.z];
    addEffect(m, time, k => {
      const s = 0.3 + k * radius, size = 1 - k * 0.45;
      m.position.set(x + Math.cos(a) * s, y + Math.sin(a * 5) * 0.15, z + Math.sin(a) * s);
      m.scale.set(b[0] * size, b[1] * size, b[2] * size); m.material.opacity = alpha * (1 - k * k);
    }, false);
  }
}

// Wirkungen auf dich und das Feld, dann die Partikel dort liegen lassen
function finish(f, x, z, api) {
  const { player, currentEval: ev } = state, elems = [ev.t1.elem, ev.t2.elem];
  if (elems.includes('bio')) player.hp = Math.min(player.maxHp, player.hp + 25);
  if (elems.includes('smoke')) api.smoke(x, z);
  if (elems.includes('electric') || elems.includes('water')) state.puddles.forEach(pd => { if (Math.hypot(pd.x - x, pd.z - z) < RADIUS) api.puddle(pd); });
  player.useX = x; player.useZ = z; player.dropHere = true;
  if (f.phase === 'wave') crumble(f);
  else dynamicGroup.remove(f.group);
  state.fusion = null;
}

// Die Flutwand verschwindet nicht auf einen Schlag: sie sinkt in sich zusammen, ihre Partikel rieseln herab
function crumble(f) {
  const parts = f.group.children.map(m => ({ m, y: m.position.y, h: m.scale.y, o: m.material?.opacity ?? 1, bit: f.bits.includes(m), d: Math.random() * 0.3 }));
  addEffect(f.group, 0.6, k => parts.forEach(({ m, y, h, o, bit, d }) => {
    const u = Math.max(0, Math.min(1, (k - d) / 0.7));
    if (bit) m.position.y = y + (-f.y + 0.15 - y) * u * u; // bis knapp über den Boden
    else { m.scale.y = Math.max(0.02, h * (1 - u)); m.position.y = y + (-f.y - y) * u; }
    if (m.material) m.material.opacity = o * (bit ? 1 - Math.max(0, u - 0.7) * 3 : 1 - u);
  }), false);
}

// Geist: Sternennetz. Alle Gegner in Reichweite werden verbunden.
function net(f, api) {
  const { player, currentEval: ev } = state, b = build();
  const targets = state.enemies.filter(en => Math.hypot(en.x - player.x, en.z - player.z) < NET_RANGE * b.area + en.r);
  targets.forEach(en => strike(en, 160 * b.dmg, 0, 0, 'STERNENNETZ!', api));
  targets.forEach(en => { if (state.enemies.includes(en)) { en.linkT = NET_TIME; ringFlash(en.x, 1.2, en.z, ev.accentHex, 1.6, 0.4); } });
  api.burst(f.x, f.y, f.z, ev.colorHex, 24, 9, 0.6, 3);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.7); sfx.down();
  finish(f, player.x + f.dx * 3, player.z + f.dz * 3, api);
}

// Die Fäden zwischen den verbundenen Gegnern; jeder Bildschritt neu gezogen
function updateNet(dt) {
  const linked = state.enemies.filter(en => en.linkT > 0);
  linked.forEach(en => { en.linkT -= dt; });
  if (linked.length < 2) return;
  const ev = state.currentEval;
  linked.forEach((en, i) => {
    const next = linked[(i + 1) % linked.length];
    const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(en.x, 1.4, en.z), new THREE.Vector3(next.x, 1.4, next.z)]),
      new THREE.LineBasicMaterial({ color: i % 2 ? ev.accentHex : ev.colorHex }));
    scene.add(thread); state.tetherLines.push(thread);
  });
}

// Materie: Flutwand, quer zur Blickrichtung
function startWave(f) {
  const ev = state.currentEval, half = WAVE_HALF * build().area;
  f.phase = 'wave'; f.t = 0; f.half = half; f.covers = new Set(); f.carry = new Set();
  [f.core, ...f.halos].forEach(m => f.group.remove(m));
  for (let i = -3; i <= 3; i++) {
    const h = 1.7 - Math.abs(i) * 0.18;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(half / 3.3, h, 0.35), new THREE.MeshBasicMaterial({ color: i % 2 ? ev.accentHex : ev.colorHex, transparent: true, opacity: 0.6, depthWrite: false }));
    slab.position.set(i * half / 3.5, h / 2 - 1.2, -Math.abs(i) * 0.12); slab.rotation.y = i * 0.07; f.group.add(slab);
  }
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.6); sfx.water();
}

function roll(f, dt, api) {
  const step = WAVE_SPEED * dt, b = build();
  f.x += f.dx * step; f.z += f.dz * step; f.flown += step;
  f.group.position.set(f.x, f.y, f.z);
  f.bits.forEach((m, i) => {
    const u = i / (f.bits.length - 1) * 2 - 1;
    m.position.set(u * f.half, Math.sin(i * 1.7 + f.t * 14) * 0.55 - 0.3, 0.25 + Math.cos(i + f.t * 11) * 0.2);
  });
  [...state.enemies].forEach(en => {
    const along = (en.x - f.x) * f.dx + (en.z - f.z) * f.dz, side = (en.x - f.x) * f.dz - (en.z - f.z) * f.dx;
    if (Math.abs(side) > f.half + en.r || Math.abs(along) > 0.9 + en.r) return;
    if (!f.hit.has(en)) { f.hit.add(en); strike(en, 200 * b.dmg, f.dx, f.dz, 'FLUTWAND!', api); f.carry.add(en); }
  });
  // Mitreißen: wer erfasst wurde, bleibt vor der Welle
  f.carry.forEach(en => {
    if (!state.enemies.includes(en) || fixed(en) || en.type === 'boss') return;
    en.x += f.dx * step; en.z += f.dz * step;
  });
  state.covers.forEach(c => {
    const along = (c.x - f.x) * f.dx + (c.z - f.z) * f.dz, side = (c.x - f.x) * f.dz - (c.z - f.z) * f.dx;
    if (c.alive && !f.covers.has(c) && Math.abs(side) < f.half && Math.abs(along) < 0.8) { f.covers.add(c); api.hitCover(c, 200); }
  });
  if (f.flown >= RANGE || outside(f.x, f.z, 0.8)) finish(f, f.x, f.z, api);
}

// Entropie: nach dem Einschlag drei Nachexplosionen rund um den Treffpunkt
function aftershocks(f, api) {
  const ev = state.currentEval, b = build();
  if (f.t < 0.3 * (f.n + 1)) return;
  const a = Math.atan2(f.dx, f.dz) + f.n * Math.PI * 2 / 3, off = 2.2 * b.area;
  const x = f.x + Math.sin(a) * off, z = f.z + Math.cos(a) * off, r = 3 * b.area;
  [...state.enemies].forEach(en => {
    const dx = en.x - x, dz = en.z - z, d = Math.hypot(dx, dz) || 1;
    if (d <= r + en.r) api.damage(en, 20 * b.dmg * state.player.mods.damageMult, 'normal', dx / d, dz / d, true, 'KERNBRUCH!');
  });
  ringFlash(x, f.y - 0.4, z, f.n % 2 ? ev.accentHex : ev.colorHex, r, 0.4);
  api.burst(x, 1, z, f.n % 2 ? ev.accentHex : ev.colorHex, 16, 9, 0.5, 3);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.55); sfx.crack();
  if (++f.n === 3) finish(f, f.x, f.z, api);
}

function explode(f, api) {
  const { player, currentEval: ev } = state;
  const elems = [ev.t1.elem, ev.t2.elem], broken = own() === 'entropy', b = build();
  const radius = broken ? RADIUS * b.area : RADIUS;
  [...state.enemies].forEach(en => {
    const dx = en.x - f.x, dz = en.z - f.z, d = Math.hypot(dx, dz) || 1;
    if (d > radius + en.r) return;
    strike(en, broken ? 80 * b.dmg : 140, dx / d, dz / d, 'SYMBIOSE!', api);
  });
  if (broken) {
    // Erst die Nachexplosionen, dann endet die Fusion
    [ev.colorHex, ev.accentHex].forEach((color, i) => { ringFlash(f.x, f.y - 0.5 + i * 0.6, f.z, color, radius, 0.45 + i * 0.12); api.burst(f.x, 1.2, f.z, color, 16, 8, 0.6, 3); });
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.8); state.hitstopTimer = 0.08; sfx.down();
    f.group.visible = false; f.phase = 'after'; f.t = 0; f.n = 0;
    return;
  }
  if (elems.includes('bio')) player.hp = Math.min(player.maxHp, player.hp + 25);
  if (elems.includes('smoke')) api.smoke(f.x, f.z);
  if (elems.includes('electric') || elems.includes('water')) state.puddles.forEach(pd => { if (Math.hypot(pd.x - f.x, pd.z - f.z) < RADIUS) api.puddle(pd); });

  [ev.colorHex, ev.accentHex].forEach((color, i) => {
    ringFlash(f.x, f.y - 0.5 + i * 0.6, f.z, color, RADIUS, 0.45 + i * 0.12);
    api.burst(f.x, 1.2, f.z, color, 16, 8, 0.6, 3);
  });
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.8); state.hitstopTimer = 0.08;
  sfx.down();
  // Die verbrauchten Partikel fallen am Einschlag aufs Feld
  player.useX = f.x; player.useZ = f.z; player.dropHere = true;
  dynamicGroup.remove(f.group);
  state.fusion = null;
}

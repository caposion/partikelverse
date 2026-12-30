// Symbiose-Spezialangriff (ab Stufe 4): beide Partikelarten verschmelzen vor dem Körper zu einer Kugel
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { makeParticle } from '../world/particleForm.js';
import { outside } from '../world/bounds.js';
import { addEffect } from './effects.js';
import { sfx, spawnFct, flashActionEl } from '../ui/hud.js';

const THREE = window.THREE;
export const SYM_COST = 40;
const FUSE = 0.55, SPEED = 14, RANGE = 10, RADIUS = 4.2, COOLDOWN = 9;

const shortName = t => t.name.split(' /')[0];

export function doSymbiose(api) {
  const { player, currentEval: ev } = state;
  if (state.gameState !== 'playing' || state.fusion || player.symCd > 0 || player.stunTimer > 0) return;
  if (player.stage < 4) { spawnFct('🔒 SYMBIOSE AB STUFE 4!', player.x, 2.6, player.z, '#fbbf24', 13); return; }
  if (player.pool < api.particleCost(SYM_COST)) { api.noParticles(); return; }
  sfx.init(); sfx.levelUp(); flashActionEl('actSym');
  const bound = api.spend(SYM_COST);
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
  spawnFct(`${shortName(ev.t1)} × ${shortName(ev.t2)}`.toUpperCase(), player.x, 3, player.z, ev.css2, 17);
}

export function updateSymbiose(dt, api) {
  const f = state.fusion;
  if (!f) return;
  const { player } = state;
  f.t += dt;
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
      f.phase = 'fly'; f.t = 0; sfx.electric();
      player.swingAnim = 'slash'; player.swingMax = player.swing = 0.45; player.swingDir = 1; player.swingHeavy = true; player.swingId++;
    }
    return;
  }

  [...state.enemies].forEach(en => {
    if (f.hit.has(en) || Math.hypot(en.x - f.x, en.z - f.z) > en.r + 0.9) return;
    f.hit.add(en);
    api.damage(en, 60 * player.mods.damageMult, 'normal', f.dx, f.dz, true);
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

function explode(f, api) {
  const { player, currentEval: ev } = state;
  const elems = [ev.t1.elem, ev.t2.elem], mult = player.mods.damageMult;
  [...state.enemies].forEach(en => {
    const dx = en.x - f.x, dz = en.z - f.z, d = Math.hypot(dx, dz) || 1;
    if (d > RADIUS + en.r) return;
    api.damage(en, 140 * mult, 'normal', dx / d, dz / d, true, 'SYMBIOSE!');
    elems.forEach(e => { if (en.hp > 0 && ELEMENT[e]) ELEMENT[e](en, api, mult); });
  });
  if (elems.includes('bio')) player.hp = Math.min(player.maxHp, player.hp + 25);
  if (elems.includes('smoke')) api.smoke(f.x, f.z);
  if (elems.includes('electric') || elems.includes('water')) state.puddles.forEach(pd => { if (Math.hypot(pd.x - f.x, pd.z - f.z) < RADIUS) api.puddle(pd); });

  [ev.colorHex, ev.accentHex].forEach((color, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(f.x, f.y - 0.5 + i * 0.6, f.z);
    addEffect(ring, 0.45 + i * 0.12, k => { const s = 0.3 + k * RADIUS; ring.scale.set(s, s, 1); ring.material.opacity = 0.95 * (1 - k); }, false);
    api.burst(f.x, 1.2, f.z, color, 16, 8, 0.6, 3);
  });
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.8); state.hitstopTimer = 0.08;
  sfx.down();
  // Die verbrauchten Partikel fallen am Einschlag aufs Feld
  player.useX = f.x; player.useZ = f.z;
  dynamicGroup.remove(f.group);
  state.fusion = null;
}

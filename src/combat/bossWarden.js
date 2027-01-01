// Schleusen-Wächter (Gebiet 5): schwer gepanzert. Die Panzerung öffnet sich,
// wenn sein Rammstoß gegen Mauer oder Deckung kracht. Von hinten trifft man immer.
import { state } from '../state.js';
import { flat } from '../world/comicStyle.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { outside } from '../world/bounds.js';
import { dynamicGroup } from '../world/arena3d.js';
import { areaAt } from '../world/story.js';

const DASH = 19, REACH = 16, WAVE_SPEED = 9, WAVE_MAX = 16;
export const ARMOR = 0.4;

export function makeWarden(en) {
  const THREE = window.THREE;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, REACH), flat(0xef4444, 0));
  lane.rotation.order = 'YXZ'; lane.rotation.x = -Math.PI / 2;
  dynamicGroup.add(lane);
  en.warden = { lane, waves: [], move: null, run: 0, next: 0 };
  en.shieldActive = false;
}

export function removeWarden(en) {
  const w = en.warden;
  dynamicGroup.remove(w.lane);
  w.waves.forEach(o => dynamicGroup.remove(o.mesh));
  w.waves = [];
}

// Trifft ein Schlag die Panzerung?
export function armored(en) {
  if (en.ai === 'stunned') return false;
  const p = state.player, dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1;
  return (Math.sin(en.angle) * dx + Math.cos(en.angle) * dz) / d > -0.2;
}

// Auch die offenen Durchgänge zählen als Wand: er bleibt in seiner Arena
export function beyond(x, z, r) {
  const s = state.story, area = s && areaAt(s, s.area);
  return outside(x, z, r) || (!!area && !area.layout.inside(x - area.cx, z - area.cz, r));
}
const solid = (x, z, r) => beyond(x, z, r) ? 'wall'
  : (state.covers || []).find(c => c.alive && Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r);

function spawnWave(en, delay) {
  const THREE = window.THREE;
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), flat(0x67e8f9, 0));
  mesh.rotation.x = -Math.PI / 2; dynamicGroup.add(mesh);
  en.warden.waves.push({ mesh, x: en.x, z: en.z, r: 1, delay, hit: false });
}

// Die Wellen laufen weiter, auch wenn er betäubt ist
function updateWaves(en, dt, api) {
  const p = state.player;
  for (let i = en.warden.waves.length - 1; i >= 0; i--) {
    const w = en.warden.waves[i];
    if (w.delay > 0) { w.delay -= dt; continue; }
    w.r += WAVE_SPEED * dt;
    w.mesh.position.set(w.x, 0.12, w.z); w.mesh.scale.set(w.r, w.r, 1);
    w.mesh.material.opacity = 0.85 * Math.max(0, 1 - w.r / WAVE_MAX) + 0.1;
    // Darüber hinweg: mit Schub, im Sprung oder auf einem Container
    const safe = p.dashTimer > 0 || p.glideT > 0 || p.leapT > 0 || (p.h || 0) > 0.6;
    if (!w.hit && !safe && !state.decoy && Math.abs(Math.hypot(p.x - w.x, p.z - w.z) - w.r) < 0.6) { w.hit = true; api.hit(en.dmg * 0.8, en, true); }
    if (w.r >= WAVE_MAX) { dynamicGroup.remove(w.mesh); en.warden.waves.splice(i, 1); }
  }
}

function crash(en, what, api) {
  const w = en.warden;
  w.run = 0; en.ai = 'stunned'; en.t = 3;
  if (what !== 'wall') api.hitCover(what, 999);
  api.burst(en.x, 1, en.z, 0x9fd8ff, 24, 7, 0.45, 2);
  spawnFct('PANZER OFFEN!', en.x, 3.4, en.z, '#ffd23f', 18);
  sfx.hit(1);
}

function start(en, move) {
  const w = en.warden;
  w.move = move; en.ai = 'windup';
  en.windupMax = en.t = move === 'charge' ? 1.1 : move === 'flood' ? 1.0 : 0.7;
  en.attacks++;
}

export function updateWarden(en, dt, slow, api, walk) {
  const w = en.warden, p = state.decoy || state.player;
  const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1;
  const low = en.hp < en.maxHp * 0.5;
  updateWaves(en, dt, api);
  en.t -= dt; en.atkTimer -= dt; en.kx *= 0.5; en.kz *= 0.5;
  // Kurz vor dem Stoß steht die Richtung fest
  const locked = en.ai === 'windup' && w.move === 'charge' && en.t < 0.4;
  if (en.ai !== 'stunned' && en.ai !== 'recover' && !locked && !w.run) en.angle = Math.atan2(dx, dz);
  en.tele.material.opacity = 0; w.lane.material.opacity = 0; en.guard = false;
  en.model.armR.rotation.x *= 0.85; en.model.armL.rotation.x *= 0.85;

  if (w.run > 0) {
    const step = Math.min(w.run, DASH * slow * dt), nx = en.x + Math.sin(en.angle) * step, nz = en.z + Math.cos(en.angle) * step;
    const what = solid(nx, nz, en.r);
    if (what) return crash(en, what, api);
    en.x = nx; en.z = nz; w.run -= step; en.animTime += dt * 24;
    en.model.legL.rotation.x = Math.sin(en.animTime) * 0.6; en.model.legR.rotation.x = -en.model.legL.rotation.x;
    if (!w.rammed && !state.decoy && d < 1.8 && Math.abs((p.h || 0) - (en.h || 0)) < 1.2) { w.rammed = true; api.hit(en.dmg * 1.3, en, false); }
    if (w.run <= 0.01) { w.run = 0; en.ai = 'recover'; en.t = 0.8; }
  } else if (en.ai === 'stunned' || en.ai === 'recover') {
    if (en.t <= 0) { en.ai = 'position'; en.atkTimer = low ? 0.6 : 1.2; }
  } else if (en.ai === 'windup') {
    const k = 1 - Math.max(0, en.t) / en.windupMax;
    en.model.armR.rotation.x = -2.2 * k; en.model.armL.rotation.x = w.move === 'flood' ? -2.2 * k : 0;
    if (w.move === 'charge') {
      w.lane.position.set(en.x + Math.sin(en.angle) * REACH / 2, 0.08, en.z + Math.cos(en.angle) * REACH / 2);
      w.lane.rotation.y = en.angle; w.lane.material.opacity = 0.15 + k * 0.45;
    } else {
      en.tele.position.set(en.x, 0.06, en.z); en.tele.scale.setScalar(w.move === 'flood' ? 1.5 : 1);
      en.tele.material.color.setHex(w.move === 'flood' ? 0x67e8f9 : 0xef4444); en.tele.material.opacity = 0.2 + k * 0.6;
    }
    if (en.t > 0) return;
    if (w.move === 'charge') { w.run = REACH; w.rammed = false; return; }
    if (w.move === 'flood') { spawnWave(en, 0); if (low) spawnWave(en, 0.75); }
    else {
      api.burst(en.x, 0.4, en.z, 0xf43f5e, 10, 5.5, 0.3, 1.2);
      if (!state.decoy && d < 3.4 && (Math.sin(en.angle) * dx + Math.cos(en.angle) * dz) / d > 0.35) api.hit(en.dmg, en, false);
    }
    en.ai = 'recover'; en.t = 0.9;
  } else {
    en.ai = 'position';
    if (d > 6) walk(en, p.x, p.z, en.spd * slow * (low ? 1.2 : 1), dt);
    if (en.atkTimer > 0) return;
    // Nah: Hieb. Sonst wechseln Rammstoß und Schleusenwelle
    if (d < 3 && w.next % 3 === 2) start(en, 'swing');
    else start(en, w.next % 2 ? 'flood' : 'charge');
    w.next++;
  }
}

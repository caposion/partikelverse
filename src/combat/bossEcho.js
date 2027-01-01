// Kals Nachhall (Gebiet 10): teilt sich in drei Gestalten. Nur die echte zieht eine Stromspur.
// Wer sie vor dem Stoß trifft, betäubt sie. Ein Trugbild entlädt sich beim Treffer.
import { state } from '../state.js';
import { flat } from '../world/comicStyle.js';
import { buildCharacterMesh } from '../world/characterMesh.js';
import { spawnFct, sfx } from '../ui/hud.js';
import { dynamicGroup } from '../world/arena3d.js';
import { beyond } from './bossWarden.js';

const RING = 6.2, SPLIT = ['split', 'circle', 'aim'];

// Durchscheinende Gestalt aus Strom, für das Original und die Trugbilder
export function nachhallModel() {
  const model = buildCharacterMesh({ colorHex: 0x22d3ee, accentHex: 0x67e8f9, armorColor: 0x14465c }, true, 'ghost');
  model.group.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity *= 0.78; } });
  model.group.scale.setScalar(1.38);
  return model;
}

export function makeNachhall(en) {
  en.nach = { phase: 'stalk', t: 2.5, clones: [], trail: [], drop: 0, hitCd: 0, seen: state.player.swingId, hp: en.hp, turn: 1 };
  en.shieldActive = false;
}

function clearClones(en) {
  en.nach.clones.forEach(c => { dynamicGroup.remove(c.model.group); dynamicGroup.remove(c.lane); });
  en.nach.clones = [];
  reveal(en, true);
}

export function removeNachhall(en) {
  clearClones(en);
  en.nach.trail.forEach(o => dynamicGroup.remove(o.mesh));
  en.nach.trail = [];
}

// Lebensbalken und Schwäche-Zeichen würden das Original verraten
function reveal(en, on) {
  en.hpBarBg.visible = on;
  (en.badges || []).forEach(m => { m.material.visible = on; });
}

const lane = () => {
  const THREE = window.THREE;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, RING), flat(0xef4444, 0));
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2;
  dynamicGroup.add(m);
  return m;
};

// Punkt auf dem Oval um den Spieler (schmal, damit alle drei auch im Hochformat sichtbar sind),
// notfalls näher, damit er in der Arena bleibt
function around(p, a) {
  for (let r = RING; r > 1.5; r -= 0.6) {
    const x = p.x + Math.sin(a) * r * 0.62, z = p.z + Math.cos(a) * r;
    if (!beyond(x, z, 0.8)) return [x, z];
  }
  return [p.x, p.z];
}

const blink = (api, x, z) => api.burst(x, 1.2, z, 0x67e8f9, 14, 6, 0.4, 2);

function split(en, p, api) {
  const n = en.nach, base = Math.random() * Math.PI * 2, mine = Math.floor(Math.random() * 3);
  blink(api, en.x, en.z); sfx.metal();
  reveal(en, false);
  n.turn = Math.random() < 0.5 ? -1 : 1;
  for (let k = 0; k < 3; k++) {
    const a = base + k * Math.PI * 2 / 3, [x, z] = around(p, a);
    blink(api, x, z);
    if (k === mine) { en.x = x; en.z = z; n.a = a; n.lane = lane(); continue; }
    const model = nachhallModel(); model.group.position.set(x, 0, z); dynamicGroup.add(model.group);
    n.clones.push({ model, x, z, a, lane: lane() });
  }
}

// Alle drei Gestalten einheitlich behandeln
const bodies = en => [{ o: en, lane: en.nach.lane, real: true }, ...en.nach.clones.map(c => ({ o: c, lane: c.lane }))];
function endSplit(en) {
  if (en.nach.lane) dynamicGroup.remove(en.nach.lane);
  en.nach.lane = null;
  clearClones(en);
}

function popClones(en, p, api) {
  const n = en.nach;
  if (p.swingId === n.seen) return;
  n.seen = p.swingId;
  for (let i = n.clones.length - 1; i >= 0; i--) {
    const c = n.clones[i], dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d > 4 || (Math.sin(p.angle) * dx + Math.cos(p.angle) * dz) / d < 0.4) continue;
    blink(api, c.x, c.z);
    spawnFct('TRUGBILD!', c.x, 3.2, c.z, '#67e8f9', 17);
    if (d < 3.2 && !state.decoy) api.hit(en.dmg * 0.5, en, true);
    dynamicGroup.remove(c.model.group); dynamicGroup.remove(c.lane);
    n.clones.splice(i, 1);
  }
}

function updateTrail(en, dt, api) {
  const n = en.nach, p = state.player;
  n.hitCd -= dt;
  // Darüber hinweg: mit Schub, im Sprung oder auf einem Container
  const safe = p.dashTimer > 0 || p.glideT > 0 || p.leapT > 0 || (p.h || 0) > 0.6;
  for (let i = n.trail.length - 1; i >= 0; i--) {
    const o = n.trail[i];
    o.life -= dt;
    if (o.life <= 0) { dynamicGroup.remove(o.mesh); n.trail.splice(i, 1); continue; }
    o.mesh.material.opacity = 0.25 + 0.5 * Math.min(1, o.life) * (0.7 + 0.3 * Math.sin(o.life * 24 + i));
    if (n.hitCd <= 0 && !safe && !state.decoy && Math.hypot(p.x - o.x, p.z - o.z) < 0.75) { n.hitCd = 0.8; api.hit(en.dmg * 0.4, en, true); }
  }
}

function dropTrail(en, life) {
  const THREE = window.THREE;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 7), flat(0x67e8f9, 0.7));
  mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.random() * 3; mesh.position.set(en.x, 0.08, en.z);
  dynamicGroup.add(mesh);
  en.nach.trail.push({ mesh, x: en.x, z: en.z, life });
}

export function updateNachhall(en, dt, slow, api, walk) {
  const n = en.nach, p = state.decoy || state.player;
  const low = en.hp < en.maxHp * 0.5;
  const dx = p.x - en.x, dz = p.z - en.z, d = Math.hypot(dx, dz) || 1;
  updateTrail(en, dt, api);
  en.kx *= 0.5; en.kz *= 0.5; en.guard = false; en.tele.material.opacity = 0;
  const lost = n.hp - en.hp;
  n.hp = en.hp;

  // Getroffen, solange er geteilt ist, oder betäubt: die Teilung bricht zusammen
  if (SPLIT.includes(n.phase) && (lost > 5 || en.ai === 'stunned')) {
    endSplit(en);
    if (en.ai !== 'stunned') { spawnFct('ERWISCHT!', en.x, 3.6, en.z, '#ffd23f', 20); en.ai = 'stunned'; en.t = 2.2; }
    n.phase = 'open';
  }
  n.t -= dt; en.t -= dt;

  if (n.phase === 'stalk') {
    en.ai = 'position'; en.angle = Math.atan2(dx, dz);
    if (d > 5) walk(en, p.x, p.z, en.spd * slow, dt);
    // Nie zweimal hintereinander nur zuschlagen, sonst käme die Teilung im Nahkampf nie
    if (d < 3 && !n.swung) { n.swung = true; n.phase = 'swing'; en.ai = 'windup'; en.t = en.windupMax = 0.75; en.attacks++; }
    else if (n.t <= 0) { n.swung = false; n.phase = 'split'; n.t = 0.45; split(en, p, api); }
  } else if (n.phase === 'swing') {
    const k = 1 - Math.max(0, en.t) / en.windupMax;
    en.tele.position.set(en.x, 0.06, en.z); en.tele.scale.setScalar(1);
    en.tele.material.color.setHex(0xef4444); en.tele.material.opacity = 0.2 + k * 0.6;
    en.model.armR.rotation.x = -2.2 * k;
    if (en.t > 0) return;
    blink(api, en.x, en.z);
    if (!state.decoy && d < 3.4 && (Math.sin(en.angle) * dx + Math.cos(en.angle) * dz) / d > 0.35) api.hit(en.dmg, en, false);
    en.model.armR.rotation.x = 0;
    n.phase = 'open'; en.ai = 'recover'; en.t = 0.9;
  } else if (SPLIT.includes(n.phase)) {
    en.ai = n.phase === 'aim' ? 'windup' : 'position';
    popClones(en, state.player, api);
    const speed = (low ? 1.45 : 1.05) * n.turn * slow;
    for (const b of bodies(en)) {
      const o = b.o;
      if (n.phase === 'circle') {
        if (b.real) n.a += speed * dt; else o.a += speed * dt;
        [o.x, o.z] = around(p, b.real ? n.a : o.a);
      }
      // Kurz vor dem Stoß steht die Richtung fest, dann reicht ein Schritt zur Seite
      const locked = n.phase === 'aim' && n.t < 0.3;
      const face = locked ? (b.real ? en.angle : o.face) : Math.atan2(p.x - o.x, p.z - o.z);
      if (b.real) en.angle = face;
      else {
        o.face = face;
        o.model.group.position.set(o.x, Math.sin(performance.now() * 0.006) * 0.08, o.z);
        o.model.group.rotation.y = face;
      }
      if (n.phase === 'aim') {
        const reach = Math.hypot(p.x - o.x, p.z - o.z);
        b.lane.position.set(o.x + Math.sin(face) * reach / 2, 0.07, o.z + Math.cos(face) * reach / 2);
        b.lane.rotation.y = face; b.lane.scale.y = reach / RING;
        b.lane.material.opacity = 0.2 + 0.45 * (1 - Math.max(0, n.t) / n.aim);
      }
    }
    if (n.phase === 'circle') { n.drop -= dt; if (n.drop <= 0) { n.drop = 0.1; dropTrail(en, low ? 4.2 : 2.8); } }
    if (n.t > 0) return;
    if (n.phase === 'split') { n.phase = 'circle'; n.t = 2.6; }
    else if (n.phase === 'circle') { n.phase = 'aim'; n.t = n.aim = low ? 0.6 : 0.8; }
    else {
      // Alle stoßen zu, nur das Original trifft
      for (const b of bodies(en)) blink(api, b.o.x, b.o.z);
      const tx = p.x - Math.sin(en.angle) * 1.6, tz = p.z - Math.cos(en.angle) * 1.6;
      const hit = !state.decoy && offLane(en, p) < 1.2;
      endSplit(en);
      if (!beyond(tx, tz, 0.8)) { en.x = tx; en.z = tz; }
      blink(api, en.x, en.z); sfx.hit(1);
      if (hit) api.hit(en.dmg * 1.2, en, false);
      n.phase = 'open'; en.ai = 'recover'; en.t = 1.6;
    }
  } else if (en.t <= 0 || (en.ai !== 'recover' && en.ai !== 'stunned')) {
    n.phase = 'stalk'; n.t = low ? 1.2 : 2.2; en.ai = 'position';
  }
}

// Seitlicher Abstand des Spielers von der Stoßbahn (die Richtung steht in der zweiten Hälfte fest)
function offLane(en, p) {
  return Math.abs((p.x - en.x) * Math.cos(en.angle) - (p.z - en.z) * Math.sin(en.angle));
}

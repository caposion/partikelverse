// Lebender Partikelschwarm um die Figur: ruhig wenige, im Kampf viele, beim Angriff am Arm, beim Sprung an den Beinen
import { state } from '../state.js';
import { dynamicGroup } from './arena3d.js';
import { makeParticle, formOf } from './particleForm.js';

const THREE = window.THREE;
const N = 24;
export const FORM_TIME = 0.28;
const clamp = v => Math.max(0, Math.min(1, v));
const frac = v => v - Math.floor(v);

// Wie viele Partikel sind draußen? fraction = Vorrat 0..1, threat = Nähe der Gegner 0..1
export function swarmCount(fraction, threat, mode, charge) {
  if (fraction < 0.005) return 0;
  const most = Math.max(1, Math.round(clamp(fraction) * N)), calm = Math.min(3, most);
  let k = clamp(threat);
  if (mode === 'arm') k = Math.max(k, 0.25 + 0.75 * clamp(charge));
  if (mode === 'legs' || mode === 'block') k = Math.max(k, 0.7);
  return calm + Math.round(k * (most - calm));
}

// Zielpunkt eines Partikels in Körperkoordinaten (+z vorne, +x Waffenarm). Nie in Bodennähe außer an den Beinen
export function swarmTarget(mode, id, i, t, charge, hand, st = null) {
  const u = frac(i * 0.618), a = i * 2.399;
  if (mode === 'arm') {
    const r = 0.46 - 0.24 * charge, ang = a + t * (5 + 7 * charge), h = (u - 0.5) * 2, ring = Math.sqrt(1 - h * h * 0.8);
    return [hand[0] + Math.cos(ang) * r * ring, hand[1] + h * r * 0.8, hand[2] + Math.sin(ang) * r * ring];
  }
  if (mode === 'swing') return [hand[0] + Math.sin(a + t * 9) * 0.14, hand[1] + Math.cos(a + t * 9) * 0.14, hand[2] + 0.1 + u * 0.9];
  if (mode === 'legs') {
    const side = i % 2 ? 0.2 : -0.2, ang = a + t * 9;
    return [side + Math.cos(ang) * 0.24, 0.3 + u * 0.75, Math.sin(ang) * 0.24];
  }
  if (mode === 'block') return [(u - 0.5) * 1.5, 0.95 + frac(i * 0.37) * 1.1, 0.78 - Math.abs(u - 0.5) * 0.45];
  // Suprafluid kriecht als Band von den Füßen hoch, Kondensat kreist im Gleichtakt
  if (st === 'supra') { const up = frac(i / N + t * 0.09), ang = up * 11 + t * 0.5; return [Math.cos(ang) * (0.5 - up * 0.1), 0.35 + up * 1.95, Math.sin(ang) * (0.5 - up * 0.1)]; }
  if (st === 'kondensat') { const ang = i / N * Math.PI * 2 + t * 0.9; return [Math.cos(ang) * 0.72, 1.45 + Math.sin(t * 3) * 0.28 + (i % 2) * 0.4, Math.sin(ang) * 0.72]; }
  let ang = a + t * 0.8, r = 0.62 + 0.1 * Math.sin(t * 1.7 + i), y = 1.15 + u * 0.95 + 0.08 * Math.sin(t * 2 + i);
  if (id === 'feuer' || id === 'rauch') { const up = frac(t * (id === 'feuer' ? 0.55 : 0.22) + u); y = 1.1 + up * 1.2; r = 0.68 - up * 0.28; }
  else if (id === 'wasser') { ang = a + t * 1.4; y = 1.55 + Math.sin(a * 2 + t * 2.4) * 0.45; }
  else if (id === 'blitz') { ang = a + Math.floor(t * 9 + i) * 1.7; r = 0.55 + ((i * 7 + Math.floor(t * 9)) % 5) * 0.08; }
  else if (id === 'kaelte') { y = 2.25 - frac(t * 0.2 + u) * 1.15; r = 0.72; }
  else if (id === 'akustik') { r = 0.42 + frac(t * 0.8 + (i % 4) / 4) * 0.55; }
  return [Math.cos(ang) * r, y, Math.sin(ang) * r];
}

// foe = Gegner mit eigener Figur: er ist immer im Kampf, deine Sprünge und dein Ausholen gehen ihn nichts an
export function buildSwarm(ev, model, foe = false) {
  const group = new THREE.Group(), id = ev.t1.id, parts = [], tmp = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const mesh = makeParticle(ev, i, 0.72);
    mesh.visible = false; group.add(mesh);
    parts.push({ mesh, base: [mesh.scale.x, mesh.scale.y, mesh.scale.z], pos: [0, 1.4, 0], s: 0 });
  }
  const still = i => ev.state === 'kondensat' || formOf(ev, i).upright;
  let last = 0, fight = 0;

  // Position der Waffenhand in Körperkoordinaten
  function handPos() {
    if (model.hand && model.hand.getWorldPosition) {
      model.hand.getWorldPosition(tmp); model.group.worldToLocal(tmp);
      if (Number.isFinite(tmp.x + tmp.y + tmp.z) && tmp.y > 0.3) return [tmp.x, tmp.y, tmp.z];
    }
    return [0.55, 1.25, 0.45];
  }

  function update(t, fraction) {
    const dt = Math.min(0.05, last ? Math.max(0, t - last) : 0.016); last = t;
    const playing = state.gameState === 'playing', p = state.player, pose = model.pose || {};
    let threat = 0, mode = 'orbit', charge = 0;
    if (playing && foe) {
      threat = 0.8;
      if (pose.dash) mode = 'legs';
      else if (pose.charge > 0.05) { mode = 'arm'; charge = pose.charge; }
      else if (pose.swing >= 0) mode = 'swing';
      else if (pose.block) mode = 'block';
    } else if (playing) {
      let near = 99;
      state.enemies.forEach(en => { near = Math.min(near, Math.hypot(en.x - p.x, en.z - p.z)); });
      if (pose.swing >= 0 || pose.charge > 0.05) fight = 2.5; else fight -= dt;
      threat = Math.max(clamp((15 - near) / 9), fight > 0 ? 0.45 : 0);
      if (pose.glide > 0 || pose.dash || p.leapT > 0 || p.legT > 0) mode = 'legs';
      else if (pose.charge > 0.05 || state.chargeStart) { mode = 'arm'; charge = pose.charge || 0; }
      else if (pose.swing >= 0) mode = 'swing';
      else if (pose.block) mode = 'block';
    } else threat = 0.3;
    // Seltene Zustände sieht man auch in Ruhe
    const count = swarmCount(fraction, ev.state ? Math.max(threat, 0.45) : threat, mode === 'swing' ? 'orbit' : mode, charge);
    const hand = mode === 'arm' || mode === 'swing' ? handPos() : null;
    const follow = 1 - Math.exp(-dt * (mode === 'orbit' ? 6 : 16));
    parts.forEach((q, i) => {
      const on = i < count;
      // Neue Partikel kommen aus der Brust, überzählige ziehen sich dorthin zurück
      if (on && q.s <= 0.01) q.pos = [0, 1.45, 0];
      q.s += ((on ? 1 : 0) - q.s) * (1 - Math.exp(-dt * (on ? 7 : 11)));
      q.mesh.visible = q.s > 0.04;
      if (!q.mesh.visible) return;
      const goal = on ? swarmTarget(mode, id, i, t, charge, hand, ev.state) : [0, 1.45, 0];
      for (let k = 0; k < 3; k++) q.pos[k] += (goal[k] - q.pos[k]) * follow;
      q.mesh.position.set(q.pos[0], q.pos[1], q.pos[2]);
      const size = q.s * (mode === 'arm' && on ? 1 + 0.45 * charge : 1);
      q.mesh.scale.set(q.base[0] * size, q.base[1] * size, q.base[2] * size);
      if (!still(i)) q.mesh.rotation.z = t * 1.5 + i;
    });
    return count;
  }
  return { group, update };
}

// --- Konstrukte entstehen aus Partikeln -------------------------------
const forming = new Map();
const ease = k => k * k * (3 - 2 * k);

// Jedes neue Konstrukt wird aus dem Körper heraus zusammengesetzt und behält ein paar Partikel als Hülle
export function updateFormations(dt, ev) {
  const p = state.player;
  forming.forEach((f, c) => {
    if (state.constructs.includes(c)) return;
    f.bits.forEach(b => dynamicGroup.remove(b)); c.mesh.scale.set(f.base[0], f.base[1], f.base[2]); forming.delete(c);
  });
  state.constructs.forEach(c => {
    let f = forming.get(c);
    if (!f) {
      const shard = c.kind === 'shard', n = shard ? 3 : 9, bits = [];
      for (let i = 0; i < n; i++) { const b = makeParticle(ev, i, 0.7); dynamicGroup.add(b); bits.push(b); }
      f = {
        bits, t: 0, dur: FORM_TIME, base: [c.mesh.scale.x, c.mesh.scale.y, c.mesh.scale.z],
        from: [p.x + Math.sin(p.angle) * 0.25, (p.h || 0) + 1.35, p.z + Math.cos(p.angle) * 0.25]
      };
      forming.set(c, f);
    }
    f.t += dt;
    const k = clamp(f.t / f.dur), grow = 0.08 + 0.92 * ease(k);
    c.mesh.scale.set(f.base[0] * grow, f.base[1] * grow, f.base[2] * grow);
    const q = c.mesh.position, keep = c.kind === 'shard' ? 1 : 4;
    f.bits.forEach((b, i) => {
      b.visible = k < 1 || i < keep;
      if (!b.visible) return;
      // Gestaffelt anfliegen und spiralförmig um die Form legen
      const own = ease(clamp(k * 1.5 - (i / f.bits.length) * 0.5)), a = i * 2.399 + f.t * (k < 1 ? 14 : 3);
      const r = k < 1 ? 0.55 * (1 - own) + 0.3 : 0.48;
      const tx = q.x + Math.cos(a) * r, ty = q.y + Math.sin(a * 1.3) * 0.25, tz = q.z + Math.sin(a) * r;
      const ox = Math.cos(i * 2.1) * 0.45, oy = Math.sin(i * 1.7) * 0.45;
      b.position.set(f.from[0] + ox * (1 - own) + (tx - f.from[0]) * own, f.from[1] + oy * (1 - own) + (ty - f.from[1]) * own, f.from[2] + (tz - f.from[2]) * own);
    });
  });
}

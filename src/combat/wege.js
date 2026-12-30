// Kampfwirkung der sechs Wege (nur Charaktere ab gen 2)
import { state } from '../state.js';
import { dynamicGroup } from '../world/arena3d.js';
import { flat } from '../world/comicStyle.js';
import { recallMotes } from './motes.js';
import { addEffect } from './effects.js';
import { spawnFct, sfx } from '../ui/hud.js';

const THREE = window.THREE;
const isDummy = en => en.type === 'dummy' || en.type === 'armorDummy';
const alive = en => en.hp > 0 && state.enemies.includes(en);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (from, r, skip = []) => state.enemies.filter(e => !skip.includes(e) && dist(e, from) < r).sort((a, b) => dist(a, from) - dist(b, from))[0];

const fresh = () => ({ charge: 0, echoes: [], pillars: [] });
let w = fresh();

const weg = () => (state.currentEval?.raw.gen >= 2 ? state.currentEval.raw.path : 0);
const has = id => state.currentEval?.eigen === id;
export const wegeState = () => w;

export function resetWege() {
  w.pillars.forEach(p => dynamicGroup.remove(p.mesh));
  w = fresh();
}

export const wegeRange = () => (weg() === 3 && has('ventil') ? 1.12 : 1);

function ring(x, z, r, color, time = 0.35) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 28), flat(color, 0.7));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25, z);
  addEffect(m, time, k => m.scale.setScalar(0.4 + k * 0.8), false);
}

export function onParry() {
  if (weg() !== 2) return;
  w.charge = Math.min(has('speicher') ? 2 : 1, w.charge + 1);
  spawnFct(w.charge > 1 ? 'GELADEN ×2' : 'GELADEN!', state.player.x, 3.3, state.player.z, '#fde047', 16);
}

// Nach einem Schlag: hits = getroffene Gegner (ohne abgeprallte)
export function onSwing(api, { hits, heavy, finisher, dmg }) {
  const path = weg(), { player, currentEval } = state, color = currentEval.colorHex;
  if (!path || !hits.length) return;
  const strong = heavy || finisher, main = hits[0];

  if (path === 1) hits.forEach(en => {
    if (!alive(en) || en.brittleT > 0) return;
    en.cracks = (en.cracks || 0) + 1;
    if (en.cracks < (has('sollbruch') ? 2 : 3)) return;
    en.cracks = 0; en.brittleT = 6;
    if (en.dome) api.breakDome(en);
    if (en.shieldActive) { en.shieldActive = false; en.shieldBack = true; en.guard = false; }
    spawnFct('BRUCH!', en.x, 3.2, en.z, '#fbbf24', 16); ring(en.x, en.z, 1.4, 0xfbbf24);
    api.damage(en, dmg * 0.6, 'normal', 0, 0, true, 'SPRÖDE!');
    if (has('nachbeben')) state.enemies.filter(o => o !== en && dist(o, en) < 3.5).forEach(o => api.damage(o, dmg * 0.4, 'normal', 0, 0, true, 'NACHBEBEN!'));
  });

  if (path === 2 && w.charge > 0) {
    w.charge--;
    ring(main.x, main.z, 3.2, 0xfde047); api.burst(main.x, 1.2, main.z, color, 20, 9, 0.4, 3); sfx.electric();
    state.enemies.filter(o => dist(o, main) < 3.2).forEach(o => {
      api.damage(o, 30, 'normal', 0, 0, true, 'ENTLADUNG!'); api.stun(o, 0.6);
    });
    if (has('drift')) player.dashCd = 0;
  }

  if (path === 3) {
    const matter = state.currentEval.form && state.currentEval.raw.archetype === 'matter' ? 1.35 : 1;
    const push = (has('ventil') ? 20 : 14) * matter;
    hits.forEach(en => {
      if (!alive(en) || isDummy(en)) return;
      const d = dist(en, player) || 1;
      en.kx = (en.x - player.x) / d * push; en.kz = (en.z - player.z) / d * push;
    });
    if (strong) recallMotes();
    if (strong && has('strudel')) state.enemies.filter(o => !hits.includes(o) && !isDummy(o) && dist(o, main) < 5).forEach(o => {
      const d = dist(o, main) || 1;
      o.kx = (main.x - o.x) / d * 16; o.kz = (main.z - o.z) / d * 16;
    });
  }

  if (path === 4 && strong) {
    const max = has('verdichtung') ? 3 : 2, life = has('verdichtung') ? 6.5 : 4;
    while (w.pillars.length >= max) dynamicGroup.remove(w.pillars.shift().mesh);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.75, 1.8, 6), flat(color, 0.9));
    const dx = main.x - player.x, dz = main.z - player.z, d = Math.hypot(dx, dz) || 1;
    const x = main.x + dx / d * 1.1, z = main.z + dz / d * 1.1;
    mesh.position.set(x, 0.9, z); dynamicGroup.add(mesh);
    w.pillars.push({ x, z, r: 0.8, t: life, mesh, dmg });
    spawnFct('ERSTARRT!', x, 2.6, z, '#e2e8f0', 13);
  }

  if (path === 5) w.echoes.push({ t: 0.5, hits: [...hits], dmg: dmg * 0.35, x: player.x, z: player.z });

  if (path === 6) {
    const relays = (player.stage >= 3 ? state.constructs.filter(c => !c.returning) : []).slice(0, 2);
    const done = [...hits];
    relays.forEach(c => {
      for (let i = 0; i < (has('relais') ? 2 : 1); i++) {
        const t = nearest(c, 6, done);
        if (!t) break;
        done.push(t); api.arc(c.x, c.z, t.x, t.z, color);
        api.damage(t, dmg * 0.4, 'electric', 0, 0, true, 'RELAIS!');
      }
      api.switchTech(c.x, c.z);
    });
  }
}

// Rückfluss-Echo: ein Konstrukt ist wieder bei dir angekommen
export function onConstructReturn(api) {
  if (weg() !== 6 || !has('rueckfluss')) return;
  const { player, currentEval } = state;
  ring(player.x, player.z, 3, currentEval.colorHex);
  state.enemies.filter(o => dist(o, player) < 3).forEach(o => api.damage(o, 18, 'electric', 0, 0, true, 'ECHO!'));
}

export function updateWege(dt, api) {
  if (!weg()) return;
  state.enemies.forEach(en => {
    if (!(en.brittleT > 0)) return;
    en.brittleT -= dt;
    if (en.brittleT <= 0 && en.shieldBack) { en.shieldActive = true; en.shieldBack = false; }
  });

  for (let i = w.echoes.length - 1; i >= 0; i--) {
    const e = w.echoes[i];
    e.t -= dt;
    if (e.t > 0) continue;
    w.echoes.splice(i, 1);
    ring(e.x, e.z, 2.2, 0xc084fc);
    const targets = e.hits.filter(alive);
    if (has('doppel') && targets[0]) { const extra = nearest(targets[0], 4, targets); if (extra) targets.push(extra); }
    targets.forEach(en => {
      api.damage(en, e.dmg, 'mind', 0, 0, true, 'TRUGBILD!');
      if (has('synapsen')) en.lagTimer = 0.6;
    });
  }

  for (let i = w.pillars.length - 1; i >= 0; i--) {
    const p = w.pillars[i];
    p.t -= dt;
    state.enemies.forEach(en => {
      const d = dist(en, p), min = p.r + (en.r || 0.6);
      if (d < min && !isDummy(en)) { const k = (min - d) / (d || 1); en.x += (en.x - p.x) * k; en.z += (en.z - p.z) * k; }
    });
    for (let j = state.projectiles.length - 1; j >= 0; j--) {
      const s = state.projectiles[j];
      if (!s.fromPlayer && dist(s, p) < p.r + 0.2) { dynamicGroup.remove(s.mesh); state.projectiles.splice(j, 1); }
    }
    if (p.t > 0) continue;
    if (has('kipp')) {
      ring(p.x, p.z, 3, 0xfbbf24);
      state.enemies.filter(o => dist(o, p) < 3).forEach(o => api.damage(o, p.dmg * 0.8, 'normal', 0, 0, true, 'KIPP-PUNKT!'));
    }
    dynamicGroup.remove(p.mesh); w.pillars.splice(i, 1);
  }
}

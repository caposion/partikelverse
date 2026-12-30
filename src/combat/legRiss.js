// Riss auf den Beinen: aufbrechen und abstoßen, jedes Element auf seine Art.
// Feuer bleibt der Düsensprung aus routing.js.
import { outside } from '../world/bounds.js';
import { state } from '../state.js';
import { flat, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { sfx } from '../ui/hud.js';
import { groundY } from '../world/terrain.js';

const THREE = window.THREE;


// h: { around, hit, smokeWall, ring } aus routing.js
export function runRiss(elem, mx, mz, api, h) {
  const p = state.player, color = state.currentEval.colorHex, power = p.mods.damageMult;
  const x = p.x, z = p.z;
  const dash = (speed, time) => { p.dashVx = mx * speed; p.dashVz = mz * speed; p.dashTimer = time; };
  const leap = (speed, time, height) => { dash(speed, time); p.leapT = p.leapMax = time; p.leapH = height; };
  const burst = (r, fn) => h.around(x, z, r, fn);
  const later = (life, step) => state.trails.push({ t: life, kind: 'leg', step });

  // Splitter fliegen nach hinten aus und treffen jeden Gegner einmal
  const shards = (count, spread, speed, size, tint, dmg, label) => {
    const done = new Set(), list = [];
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1) - 0.5) * spread;
      const dx = -(mx * Math.cos(a) + mz * Math.sin(a)), dz = -(mz * Math.cos(a) - mx * Math.sin(a));
      const m = new THREE.Mesh(new THREE.ConeGeometry(size, size * 4.5, 5), flat(tint, 0.95));
      m.position.set(x, 0.9, z); m.rotation.set(Math.PI / 2, 0, -Math.atan2(dx, dz));
      addEffect(m, 0.42, k => { m.position.x = x + dx * speed * 0.42 * k; m.position.z = z + dz * speed * 0.42 * k; });
      list.push({ x, z, dx, dz });
    }
    let left = 0.42;
    later(0.42, dt => {
      left -= dt;
      list.forEach(s => {
        s.x += s.dx * speed * dt; s.z += s.dz * speed * dt;
        h.around(s.x, s.z, 0.6, en => { if (!done.has(en)) { done.add(en); h.hit(api, en, dmg * power, s.dx * 5, s.dz * 5, label); } });
      });
      return left > 0;
    });
  };

  if (elem === 'electric') {
    sfx.electric(); h.ring(x, z, 3, 0xfbbf24); h.ring(x, z, 1.8, 0xffffff);
    burst(3, en => { api.stun(en, 0.9); h.hit(api, en, 10 * power, 0, 0, 'ENTLADUNG'); });
    leap(26, 0.26, 1.8);
  } else if (elem === 'water') {
    sfx.water();
    h.ring(x, z, 3.4, color); h.ring(x, z, 2.2, color);
    burst(3.4, (en, nx, nz) => h.hit(api, en, 9 * power, nx * 20, nz * 20, 'WELLE'));
    dash(28, 0.26); p.slide = 0.3;
  } else if (elem === 'smoke') {
    sfx.smoke(); sfx.crack(); h.smokeWall(x, z, 1.8, 1.8); h.ring(x, z, 3, 0xcfc6d6);
    burst(3, (en, nx, nz) => h.hit(api, en, 11 * power, nx * 10, nz * 10, 'ÜBERDRUCK'));
    leap(20, 0.6, 4.2);
  } else if (elem === 'acoustic') {
    sfx.crack(); sfx.ping();
    [1.6, 2.6, 3.4].forEach(r => h.ring(x, z, r, color));
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
    burst(3.2, (en, nx, nz) => { api.stun(en, 1.1); h.hit(api, en, 9 * power, nx * 9, nz * 9, 'UMGEWORFEN'); });
    leap(20, 0.3, 2);
  } else if (elem === 'frost') {
    sfx.crack();
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, m = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), flat(0xcffafe, 0.9));
      m.position.set(x, 0.3, z);
      addEffect(m, 0.8, k => {
        const r = 0.4 + 2.4 * Math.min(1, k * 2.5);
        m.position.x = x + Math.sin(a) * r; m.position.z = z + Math.cos(a) * r; m.rotation.x = k * 4; m.material.opacity = 0.9 * (1 - k);
      });
    }
    h.ring(x, z, 2.8, 0xcffafe);
    burst(3, (en, nx, nz) => { en.chillT = Math.max(en.chillT || 0, 3); h.hit(api, en, 12 * power, nx * 7, nz * 7, 'EISBRUCH'); });
    leap(22, 0.28, 1.8);
  } else if (elem === 'bio') {
    sfx.smoke(); sfx.snap();
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 2.3;
      const m = new THREE.Mesh(ball(0.14 + Math.random() * 0.2), flat(i % 2 ? 0x84cc16 : 0x4d7c0f, 0.65));
      m.position.set(x + Math.sin(a) * r, 0.4 + Math.random() * 1.2, z + Math.cos(a) * r);
      addEffect(m, 2.2, k => { m.scale.setScalar(0.6 + k); m.material.opacity = 0.65 * (1 - k); });
    }
    burst(2.6, en => h.hit(api, en, 8 * power, 0, 0, 'SPOREN'));
    // Die Wolke bleibt liegen und vergiftet
    let left = 2.2, tick = 0;
    later(2.2, dt => {
      left -= dt; tick -= dt;
      if (tick <= 0) { tick = 0.5; h.around(x, z, 2.5, en => api.damage(en, 4 * power, 'bio', 0, 0, '')); }
      return left > 0;
    });
    leap(22, 0.28, 1.8);
  } else if (elem === 'mind') {
    sfx.ping(); h.ring(x, z, 2.2, color);
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.3, 12), flat(color, 0.45));
    const head = new THREE.Mesh(ball(0.34), flat(color, 0.45));
    bodyMesh.position.y = 0.75; head.position.y = 1.75; g.add(bodyMesh, head);
    addEffect(g, 0.9, k => { g.scale.set(1 - k * 0.5, 1 + k * 0.6, 1 - k * 0.5); bodyMesh.material.opacity = head.material.opacity = 0.45 * (1 - k); });
    // Die Gegner halten dich kurz noch für dort, wo du gestanden hast
    const decoy = { x, z, h: p.h || 0, vx: 0, vz: 0, angle: p.angle, swingId: p.swingId, perch: null };
    if (!state.decoy) state.decoy = decoy;
    let lure = 0.9;
    later(0.9, dt => { lure -= dt; if (lure <= 0 && state.decoy === decoy) state.decoy = null; return lure > 0; });
    burst(2.6, (en, nx, nz) => h.hit(api, en, 11 * power, nx * 6, nz * 6, 'BRUCH'));
    // Sofort versetzt: so weit die Wand es zulässt, nie in eine Deckung oder auf eine Rampe
    let tx = x, tz = z;
    for (let l = 0.25; l <= 5; l += 0.25) {
      const nx = x + mx * l, nz = z + mz * l;
      if (outside(nx, nz, p.r) || groundY(nx, nz) - (p.h || 0) > 0.45) break;
      if (!state.covers.some(c => c.alive && Math.abs(nx - c.x) < c.w / 2 + p.r && Math.abs(nz - c.z) < c.d / 2 + p.r)) { tx = nx; tz = nz; }
    }
    p.x = tx; p.z = tz; p.perch = null; p.vx = p.vz = 0;
    p.dashVx = p.dashVz = 0; p.dashTimer = 0.18;
    h.ring(tx, tz, 1.4, color);
  } else if (elem === 'metal') {
    sfx.metal(); sfx.crack();
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
    h.ring(x, z, 2, 0xd8dde6);
    burst(2, (en, nx, nz) => h.hit(api, en, 10 * power, nx * 9, nz * 9, 'SPRENGUNG'));
    shards(5, 1.5, 17, 0.14, 0xd8dde6, 13, 'SPLITTER');
    dash(13, 0.22);
  } else {
    sfx.crack(); sfx.ping(); h.ring(x, z, 1.8, color);
    burst(1.8, (en, nx, nz) => h.hit(api, en, 9 * power, nx * 6, nz * 6, 'BRUCH'));
    shards(7, 2.2, 21, 0.11, color, 11, 'FACETTE');
    leap(24, 0.28, 2.2);
  }
}

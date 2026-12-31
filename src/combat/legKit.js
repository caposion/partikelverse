// Bausteine für die Bein-Bewegungen
import { outside } from '../world/bounds.js';
import { state } from '../state.js';
import { flat, flame, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { groundY } from '../world/terrain.js';

const THREE = window.THREE;

// h kommt aus routing.js: { around, hit, smokeWall, ring, pull, anchor }
export function legKit(mx, mz, api, h) {
  const p = state.player, color = state.currentEval.colorHex, power = p.mods.damageMult;
  const k = {
    p, color, power, mx, mz, x: p.x, z: p.z, api, h, ring: h.ring,
    // Richtung um a drehen
    turn: (dx, dz, a) => [dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)],
    // Aktuelle Eingabe, sonst die bisherige Richtung
    input(dx = mx, dz = mz) {
      const j = state.joyMove, key = state.keys;
      let ix = j.active ? j.dx : (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0);
      let iz = j.active ? j.dy : (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0);
      const l = Math.hypot(ix, iz);
      return l < 0.1 ? [dx, dz] : [ix / l, iz / l];
    },
    dash(speed, time, dx = mx, dz = mz) { p.dashVx = dx * speed; p.dashVz = dz * speed; p.dashTimer = time; p.perch = null; },
    leap(speed, time, height = 2.6, dx = mx, dz = mz) { k.dash(speed, time, dx, dz); p.leapT = p.leapMax = time; p.leapH = height; },
    glide(time, kind = 'glide') { p.glideKind = kind; p.glideT = p.glideMax = time; p.glideDx = mx; p.glideDz = mz; p.dashTimer = 0; p.perch = null; },
    // Läuft, bis die Funktion false liefert
    later(step) { state.trails.push({ t: 1, kind: 'leg', step }); },
    after(time, fn) { let t = time; k.later(dt => { t -= dt; if (t > 0) return true; fn(); return false; }); },
    every(time, step, fn) { let t = time, next = 0; k.later(dt => { t -= dt; next -= dt; if (next <= 0 && t > 0) { next = step; fn?.(); } return t > 0; }); },
    frames(time, fn) { let t = 0; k.later(dt => { t += dt; fn(Math.min(1, t / time), dt); return t < time; }); },
    // Eine vorgegebene Bahn abfahren (Bogen, Kreis)
    path(time, at) {
      p.dashTimer = 0.1; p.dashVx = p.dashVz = 0; p.perch = null;
      k.frames(time, (f, dt) => {
        if (f >= 1) { p.dashTimer = 0; p.vx = p.vz = 0; return; }
        const [tx, tz] = at(Math.min(1, f + dt / time));
        let vx = (tx - p.x) / dt, vz = (tz - p.z) / dt; const v = Math.hypot(vx, vz);
        if (v > 34) { vx *= 34 / v; vz *= 34 / v; }
        p.dashVx = vx; p.dashVz = vz; p.dashTimer = dt * 1.5;
      });
    },
    // Trifft alles im Umkreis, jeden Gegner nur einmal je "Sammlung"
    group(label, dmg, opt = {}) {
      const done = new Set();
      return (x, z, r) => h.around(x, z, r, (en, nx, nz) => {
        if (done.has(en)) return;
        done.add(en);
        if (opt.stun) api.stun(en, opt.stun);
        if (opt.chill) en.chillT = Math.max(en.chillT || 0, opt.chill);
        const push = opt.push || 0;
        h.hit(api, en, dmg * k.power, nx * push, nz * push, label);
      });
    },
    // Fläche, die eine Weile liegen bleibt
    field(x, z, r, life, hit) { let t = life; k.later(dt => { t -= dt; hit(x, z, r); return t > 0; }); },
    // Treffer auf der eigenen Bahn, solange die Bewegung läuft
    body(time, hit, r = 1.3) { k.frames(time, () => hit(p.x, p.z, r)); },
    // ---------- Aussehen ----------
    disc(x, z, r, tint, life, opacity = 0.55, sides = 18) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, sides), flat(tint, opacity));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z);
      addEffect(m, life, f => { m.material.opacity = opacity * Math.min(1, (1 - f) * 2.5); });
    },
    plate: (x, z, r, tint, life) => k.disc(x, z, r, tint, life, 0.7, 6),
    puff(x, y, z, r, tint, life, opacity = 0.55) {
      const m = new THREE.Mesh(ball(r), flat(tint, opacity));
      m.position.set(x, y, z);
      addEffect(m, life, f => { m.scale.setScalar(0.7 + f); m.material.opacity = opacity * (1 - f); });
    },
    fire(x, z, life, size = 0.65) {
      const g = new THREE.Group(); g.position.set(x, 0.3, z); g.add(flame(size));
      addEffect(g, life, f => g.scale.setScalar(1 - f * 0.5));
    },
    spike(x, z, size, tint, life) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(size * 0.22, size, 5), flat(tint, 0.9));
      m.position.set(x, size / 2, z);
      addEffect(m, life, f => m.scale.setScalar(Math.min(1, f * 14) * (f > 0.85 ? (1 - f) / 0.15 : 1)));
    },
    line(x1, z1, x2, z2, width, tint, life, y = 0.12) {
      const dx = x2 - x1, dz = z2 - z1;
      const m = new THREE.Mesh(new THREE.BoxGeometry(width, width * 0.6, Math.max(0.05, Math.hypot(dx, dz))), flat(tint, 0.9));
      m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.rotation.y = Math.atan2(dx, dz);
      addEffect(m, life, f => { m.material.opacity = 0.9 * Math.min(1, (1 - f) * 3); });
    },
    ghost(x, z, life, tint = color) {
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.3, 12), flat(tint, 0.45));
      const head = new THREE.Mesh(ball(0.34), flat(tint, 0.45));
      bodyMesh.position.y = 0.75; head.position.y = 1.75; g.add(bodyMesh, head);
      addEffect(g, life, f => { bodyMesh.material.opacity = head.material.opacity = 0.45 * (1 - f); });
    },
    // Schild/Deckung quer zur Richtung: hält Geschosse auf und Gegner draußen
    wall(x, z, dx, dz, width, life, tint) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(dx, dz);
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.3 + (i % 2) * 0.5, 6), flat(tint, 0.75));
        c.position.set((i - 1.5) * width / 4, 0.65, 0); g.add(c);
      }
      addEffect(g, life, f => g.scale.set(1, Math.min(1, f * 12) * (f > 0.9 ? (1 - f) * 10 : 1), 1));
      state.trails.push({ t: life, kind: 'wall', x, z, fx: dx, fz: dz, w: width });
    },
    // Gegner halten dich kurz noch für dort
    lure(x, z, time = 0.9) {
      if (state.decoy) return;
      const decoy = { x, z, h: p.h || 0, vx: 0, vz: 0, angle: p.angle, swingId: p.swingId, perch: null };
      state.decoy = decoy;
      k.after(time, () => { if (state.decoy === decoy) state.decoy = null; });
    },
    // Zweiter Druck auf die Bein-Taste
    again(time, fn) {
      const entry = () => { p.legAgain = null; fn(); };
      p.legAgain = entry;
      k.after(time, () => { if (p.legAgain === entry) p.legAgain = null; });
    },
    // Weitester freier Punkt in Richtung: nicht durch Wände, nicht in Deckungen
    free(dx, dz, len, x = p.x, z = p.z) {
      let tx = x, tz = z;
      for (let l = 0.25; l <= len; l += 0.25) {
        const nx = x + dx * l, nz = z + dz * l;
        if (outside(nx, nz, p.r) || groundY(nx, nz) - (p.h || 0) > 0.45) break;
        if (!state.covers.some(c => c.alive && Math.abs(nx - c.x) < c.w / 2 + p.r && Math.abs(nz - c.z) < c.d / 2 + p.r)) { tx = nx; tz = nz; }
      }
      return [tx, tz];
    },
    nearest(range, test = () => true) {
      return state.enemies.filter(en => Math.hypot(en.x - p.x, en.z - p.z) < range && test(en))
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    },
    // Geschosse in der Nähe ablenken (reflect: zurück auf die Gegner)
    deflect(r, reflect) {
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const s = state.projectiles[i];
        if (s.fromPlayer || Math.hypot(s.x - p.x, s.z - p.z) > r) continue;
        if (reflect) { s.fromPlayer = true; s.vx *= -1.4; s.vz *= -1.4; s.vy = 0; s.dmg *= 2; s.life = 1.2; s.kind = 'normal'; }
        else { s.mesh.parent?.remove(s.mesh); state.projectiles.splice(i, 1); }
      }
    }
  };
  return k;
}

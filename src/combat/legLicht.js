// Lichtenberg auf den Beinen: die Bewegung verzweigt sich, jedes Element auf seine Art.
// Elektrisch bleibt der Zickzack aus routing.js.
import { outside } from '../world/bounds.js';
import { state } from '../state.js';
import { flat, flame, ball } from '../world/comicStyle.js';
import { addEffect } from './effects.js';
import { sfx } from '../ui/hud.js';
import { groundY } from '../world/terrain.js';

const THREE = window.THREE;

// Gleiche Kosten und Abklingzeit wie der Zickzack
const leg = (name, text) => [name, text, 14, 20, 1.1];
export const LICHT_LEGS = {
  fire: leg('FUNKENSPRUNG', 'Drei kurze Sätze, von jedem Absprung zweigen Feuerspuren ab'),
  water: leg('DELTA', 'Gleiten, die Spur teilt sich wie ein Flusslauf und bremst'),
  smoke: leg('VERÄSTELN', 'Du löst dich auf und tauchst weiter vorn wieder auf'),
  acoustic: leg('NACHHALL', 'Sprint, von deiner Bahn zweigen Schallstöße ab'),
  frost: leg('EISBLUME', 'Du schlitterst, Eisäste wachsen zur Seite und bremsen'),
  bio: leg('WURZELLAUF', 'Sprint, Ranken zweigen ab und halten Gegner fest'),
  mind: leg('SPALTBILD', 'Zwei Trugbilder zweigen ab und lenken Gegner'),
  metal: leg('BRUCHLINIE', 'Stampfschritt, Risse laufen nach vorn'),
  crystal: leg('SPLITTERBAHN', 'Sprint in scharfen Winkeln, Kristalle bleiben stehen')
};

export const legKey = (type, elem) => (type === 'licht' && LICHT_LEGS[elem] ? `licht_${elem}` : type);

// Richtung (mx, mz) um a drehen
const turn = (mx, mz, a) => [mx * Math.cos(a) + mz * Math.sin(a), mz * Math.cos(a) - mx * Math.sin(a)];

function stroke(x, z, dx, dz, len, width, color, life) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, len), flat(color, 0.9));
  m.position.set(x + dx * len / 2, 0.12, z + dz * len / 2); m.rotation.y = Math.atan2(dx, dz);
  addEffect(m, life, k => { m.material.opacity = 0.9 * Math.min(1, (1 - k) * 3); m.scale.x = 1 - k * 0.4; });
}

// h: { around, hit, smokeWall, ring } aus routing.js
export function runLicht(elem, mx, mz, api, h) {
  const p = state.player, color = state.currentEval.colorHex, power = p.mods.damageMult;
  const dash = (speed, time) => { p.dashVx = mx * speed; p.dashVz = mz * speed; p.dashTimer = time; };

  // Zweige, die liegen bleiben: jeder Gegner wird pro Sprint nur einmal erwischt
  const zones = [], done = new Set();
  const trail = (time, linger, every, emit, apply) => {
    let next = 0, left = time, rest = linger;
    state.trails.push({ t: time + linger, kind: 'licht', step: dt => {
      if (left > 0) { left -= dt; next -= dt; if (next <= 0) { next = every; emit?.(); } } else rest -= dt;
      zones.forEach(s => { s.life -= dt; if (s.life > 0) h.around(s.x, s.z, s.r, (en, nx, nz) => { if (!done.has(en)) { done.add(en); apply(en, nx, nz); } }); });
      return left > 0 || rest > 0;
    } });
  };
  const zone = (x, z, r, life) => zones.push({ x, z, r, life });
  // Zwei Äste links und rechts der Laufrichtung
  const branches = (angle, len, fn) => [-1, 1].forEach(side => { const [dx, dz] = turn(mx, mz, side * angle); fn(dx, dz, len, side); });
  // Gegner direkt auf der eigenen Bahn
  const body = () => zone(p.x, p.z, 1.3, 0.12);

  if (elem === 'fire') {
    sfx.fire();
    let hop = 0;
    trail(0.5, 1.1, 0.17, () => {
      if (hop++ > 2) return;
      dash(24, 0.1); h.ring(p.x, p.z, 1.3, color); body();
      const x = p.x, z = p.z;
      branches(1.0, 3, (dx, dz) => [0.8, 1.7, 2.6].forEach(l => {
        const g = new THREE.Group(); g.position.set(x + dx * l, 0.3, z + dz * l); g.add(flame(0.65));
        addEffect(g, 1.4, k => g.scale.setScalar(1 - k * 0.5)); zone(x + dx * l, z + dz * l, 0.6, 1.4);
      }));
    }, en => h.hit(api, en, 13 * power, 0, 0, 'FUNKEN'));
  } else if (elem === 'water') {
    sfx.water(); sfx.hover();
    p.glideKind = 'glide'; p.glideT = p.glideMax = 1.05; p.glideDx = mx; p.glideDz = mz; p.dashTimer = 0; p.perch = null;
    let n = 0;
    trail(1.0, 1.2, 0.1, () => {
      const spread = 0.35 + (n++) * 0.3;
      body();
      [-1, 1].forEach(side => {
        const x = p.x + mz * side * spread, z = p.z - mx * side * spread;
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), flat(color, 0.6));
        m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z);
        addEffect(m, 1.5, k => { m.material.opacity = 0.6 * (1 - k); });
        zone(x, z, 0.65, 1.3);
      });
    }, en => { en.chillT = Math.max(en.chillT || 0, 2); h.hit(api, en, 10 * power, 0, 0, 'DELTA'); });
  } else if (elem === 'smoke') {
    sfx.smoke();
    const sx = p.x, sz = p.z;
    // So weit wie möglich nach vorn: über Deckungen hinweg, aber nicht durch Wände oder auf Container
    let tx = sx, tz = sz;
    for (let l = 0.25; l <= 6.5; l += 0.25) {
      const x = sx + mx * l, z = sz + mz * l;
      if (outside(x, z, p.r) || groundY(x, z) - (p.h || 0) > 0.45) break;
      if (!state.covers.some(c => c.alive && Math.abs(x - c.x) < c.w / 2 + p.r && Math.abs(z - c.z) < c.d / 2 + p.r)) { tx = x; tz = z; }
    }
    h.smokeWall(sx, sz, 1.6, 2);
    p.x = tx; p.z = tz; p.perch = null; p.vx = p.vz = 0;
    p.dashVx = p.dashVz = 0; p.dashTimer = 0.18; // kurz nicht zu treffen
    const len = Math.hypot(tx - sx, tz - sz);
    for (let i = 1; i <= 5; i++) {
      const bx = sx + mx * len * i / 6, bz = sz + mz * len * i / 6, side = i % 2 ? 1 : -1;
      [0.5, 1.1, 1.7].forEach(o => {
        const m = new THREE.Mesh(ball(0.42 - o * 0.12), flat(0xcfc6d6, 0.55));
        const x = bx + mz * side * o, z = bz - mx * side * o;
        m.position.set(x, 0.8, z);
        addEffect(m, 1.1, k => { m.scale.setScalar(1 + k); m.material.opacity = 0.55 * (1 - k); });
        zone(x, z, 0.6, 0.6);
      });
      zone(bx, bz, 1.0, 0.3);
    }
    h.ring(tx, tz, 1.5, color);
    trail(0, 0.6, 1, null, en => h.hit(api, en, 13 * power, 0, 0, 'SCHWADE'));
  } else if (elem === 'acoustic') {
    sfx.ping(); dash(24, 0.32);
    trail(0.32, 0.25, 0.1, () => {
      body();
      [-1, 1].forEach(side => {
        const x = p.x + mz * side * 1.8, z = p.z - mx * side * 1.8;
        h.ring(x, z, 1.5, color); zone(x, z, 1.4, 0.2);
      });
    }, (en, nx, nz) => h.hit(api, en, 11 * power, nx * 11, nz * 11, 'NACHHALL'));
  } else if (elem === 'frost') {
    sfx.crack(); dash(19, 0.5); p.slide = 0.3;
    trail(0.5, 1.2, 0.09, () => {
      body();
      const x = p.x, z = p.z;
      branches(1.15, 2.4, (dx, dz, len) => {
        stroke(x, z, dx, dz, len, 0.22, 0xcffafe, 1.6);
        [1, 2].forEach(l => zone(x + dx * l, z + dz * l, 0.6, 1.3));
      });
    }, en => { en.chillT = Math.max(en.chillT || 0, 3); h.hit(api, en, 10 * power, 0, 0, 'EISAST'); });
  } else if (elem === 'bio') {
    sfx.snap(); dash(22, 0.36);
    trail(0.36, 0.5, 0.12, () => {
      body();
      const x = p.x, z = p.z;
      branches(1.35, 1.4, (dx, dz, len) => {
        stroke(x, z, dx, dz, len, 0.16, 0x65a30d, 1.2);
        const [ex, ez] = turn(dx, dz, 0.6);
        stroke(x + dx * len, z + dz * len, ex, ez, 1.3, 0.11, 0x84cc16, 1.2);
        [1.2, 2.4].forEach(l => zone(x + dx * l, z + dz * l, 0.8, 0.5));
      });
    }, en => { api.stun(en, 1.0); h.hit(api, en, 9 * power, 0, 0, 'GEFESSELT'); });
  } else if (elem === 'mind') {
    sfx.ping(); dash(24, 0.3);
    const x = p.x, z = p.z;
    const ghosts = [-1, 1].map(side => {
      const [dx, dz] = turn(mx, mz, side * 1.05);
      const g = new THREE.Group(); g.position.set(x, groundY(x, z), z);
      const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.3, 12), flat(color, 0.5));
      const head = new THREE.Mesh(ball(0.34), flat(color, 0.5));
      bodyMesh.position.y = 0.75; head.position.y = 1.75; g.add(bodyMesh, head);
      addEffect(g, 1.0, k => {
        const l = 4 * Math.min(1, k * 2.5);
        g.position.x = x + dx * l; g.position.z = z + dz * l;
        bodyMesh.material.opacity = head.material.opacity = 0.5 * Math.min(1, (1 - k) * 4);
      }, false);
      return { x: x + dx * 4, z: z + dz * 4, h: 0, vx: 0, vz: 0, angle: p.angle, swingId: p.swingId, perch: null };
    });
    // Ein Trugbild zieht die Gegner kurz auf sich (nicht, wenn schon eins steht)
    const decoy = ghosts.find(g => !outside(g.x, g.z, 0.5)) || null;
    let lure = 0.9;
    if (decoy && !state.decoy) state.decoy = decoy;
    trail(0.3, 0.6, 0.1, body, en => h.hit(api, en, 12 * power, 0, 0, 'SPALTBILD'));
    const inner = state.trails[state.trails.length - 1].step;
    state.trails[state.trails.length - 1].step = dt => {
      lure -= dt;
      if (lure <= 0 && state.decoy === decoy) state.decoy = null;
      return inner(dt) || lure > 0;
    };
  } else if (elem === 'metal') {
    sfx.metal(); sfx.crack(); dash(9, 0.22);
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.5);
    const x = p.x, z = p.z;
    h.ring(x, z, 1.8, 0xd8dde6); zone(x, z, 1.8, 0.1);
    [-0.45, 0, 0.45].forEach(a => {
      let cx = x, cz = z;
      [0.25, -0.3, 0.2].forEach(bend => {
        const [dx, dz] = turn(mx, mz, a + bend);
        stroke(cx, cz, dx, dz, 2.4, 0.2, 0x1f1b24, 1.3); stroke(cx, cz, dx, dz, 2.4, 0.07, color, 0.9);
        [0.8, 1.6, 2.4].forEach(l => zone(cx + dx * l, cz + dz * l, 0.6, 0.15));
        cx += dx * 2.4; cz += dz * 2.4;
      });
    });
    trail(0, 0.2, 1, null, en => { api.stun(en, 0.6); h.hit(api, en, 15 * power, mx * 7, mz * 7, 'BRUCH'); });
  } else {
    sfx.ping(); sfx.crack(); dash(24, 0.36);
    let side = 1;
    trail(0.36, 2.2, 0.12, () => {
      body();
      side *= -1;
      const [dx, dz] = turn(mx, mz, side * 1.05);
      p.dashVx = dx * 24; p.dashVz = dz * 24;
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
      [[0, 0, 0.9], [0.28, 0.1, 0.55], [-0.22, -0.15, 0.6]].forEach(([ox, oz, size]) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, size, 5), flat(color, 0.9));
        c.position.set(ox, size / 2, oz); c.rotation.z = -ox; g.add(c);
      });
      addEffect(g, 2.4, k => g.scale.setScalar(Math.min(1, k * 14) * (k > 0.85 ? (1 - k) / 0.15 : 1)));
      zone(p.x, p.z, 0.8, 2.2);
    }, en => h.hit(api, en, 13 * power, 0, 0, 'SPLITTER'));
  }
}

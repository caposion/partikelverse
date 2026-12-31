// Linker Arm: je Zeichen und Element eine eigene Fähigkeit. strong = erzwungenes Mal
import { state } from '../state.js';
import { sfx, spawnFct } from '../ui/hud.js';
import { legKit } from './legKit.js';

const shake = v => { state.shakeIntensity = Math.max(state.shakeIntensity, v); };
const movable = en => en.type !== 'dummy' && en.type !== 'armorDummy';

// Werkzeuge zusätzlich zum Baukasten der Beine
export function armKit(api, h, strong) {
  const p = state.player, fx = Math.sin(p.angle), fz = Math.cos(p.angle);
  const k = legKit(fx, fz, api, h);
  if (strong) k.power *= 1.5;
  k.R = strong ? 1.25 : 1;
  const dist = en => Math.hypot(en.x - p.x, en.z - p.z);
  k.ahead = (d, side = 0) => [p.x + fx * d + fz * side, p.z + fz * d - fx * side];
  k.near = (r, x = p.x, z = p.z) => state.enemies.filter(en => Math.hypot(en.x - x, en.z - z) < r + (en.r || 0.6));
  k.list = (range, count) => state.enemies.filter(en => dist(en) < range).sort((a, b) => dist(a) - dist(b)).slice(0, count + (strong ? 2 : 0));
  // Gegner vor dir (cos = halbe Öffnung)
  k.cone = (range, cos = 0.55) => state.enemies.filter(en => dist(en) < range + (en.r || 0.6) && ((en.x - p.x) * fx + (en.z - p.z) * fz) / (dist(en) || 1) > cos);
  k.first = (range, cos = 0.6) => k.cone(range, cos).sort((a, b) => dist(a) - dist(b))[0];
  k.hit = (en, dmg, label, kx = 0, kz = 0) => { if (state.enemies.includes(en)) h.hit(api, en, dmg * k.power, kx, kz, label); };
  k.stun = (en, t) => api.stun(en, t);
  k.chill = (en, t) => { en.chillT = Math.max(en.chillT || 0, t); };
  k.shove = (en, x, z, force) => {
    if (!movable(en)) return;
    const dx = en.x - x, dz = en.z - z, d = Math.hypot(dx, dz) || 1;
    en.kx = dx / d * force; en.kz = dz / d * force;
  };
  k.drag = (en, x, z, keep = 1.6, factor = 9) => {
    if (!movable(en)) return;
    const dx = x - en.x, dz = z - en.z, d = Math.hypot(dx, dz) || 1, pull = Math.max(0, d - keep) * factor;
    en.kx = dx / d * pull; en.kz = dz / d * pull;
  };
  // Angriff vergessen lassen
  k.daze = (en, t) => {
    if (!en.ai) return;
    en.atkTimer = Math.max(en.atkTimer || 0, t);
    if (en.ai === 'windup' || en.ai === 'engage') { en.ai = 'retreat'; en.t = 0.8; if (en.tele) en.tele.material.opacity = 0; }
  };
  // Geschosse abfangen oder zurückwerfen, eine Weile lang
  k.guard = (time, r, reflect, draw) => k.frames(time, () => { k.deflect(r, reflect); draw?.(); });
  k.orbit = (time, r, count, tint, size = 0.14) => {
    let a = 0;
    k.every(time, 0.06, () => {
      a += 0.5;
      for (let i = 0; i < count; i++) { const w = a + i * Math.PI * 2 / count; k.puff(p.x + Math.sin(w) * r, 1.1 + (p.h || 0), p.z + Math.cos(w) * r, size, tint, 0.18, 0.95); }
    });
  };
  // Wand vor dir; touch(en) trifft, wer sie berührt (alle "again" Sekunden erneut)
  k.barrier = (width, life, tint, touch, again = 1) => {
    const [x, z] = k.ahead(1.9);
    k.wall(x, z, fx, fz, width, life, tint);
    const last = new Map();
    let t = life;
    k.later(dt => {
      t -= dt;
      state.enemies.forEach(en => {
        const side = (en.x - x) * fz - (en.z - z) * fx, along = (en.x - x) * fx + (en.z - z) * fz;
        if (Math.abs(side) < width / 2 && Math.abs(along) < (en.r || 0.6) + 0.55 && (last.get(en) ?? 1e9) - t > again) { last.set(en, t); touch(en); }
      });
      return t > 0;
    });
    return { x, z };
  };
  k.fx = fx; k.fz = fz;
  return k;
}

// Ziel zu dir holen: gemeinsamer Teil der Leinen
function leash(k, range, tint, width = 0.1) {
  const en = k.first(range);
  const [x, z] = en ? [en.x, en.z] : k.ahead(range * 0.7);
  k.line(k.p.x, k.p.z, x, z, width, tint, 0.3, 1.2);
  return en;
}
// Dich zu einem Punkt ziehen
function zip(k, x, z, tint, width = 0.09) {
  const time = k.h.pull(x, z) || 0.12;
  k.line(k.p.x, k.p.z, x, z, width, tint, time + 0.15, 1.2);
  return time;
}
const beat = (k, gap, fn, count = 3) => { fn(0); for (let i = 1; i < count; i++) k.after(gap * i, () => fn(i)); };

const RISS = {
  electric(k) {
    const { p } = k, r = 4.2 * k.R;
    sfx.electric(); k.ring(p.x, p.z, r, 0xfbbf24); k.ring(p.x, p.z, r * 0.6, 0xffffff); shake(0.5);
    k.near(r).forEach(en => { k.stun(en, 1.3); k.hit(en, 9, 'DONNER'); });
  },
  water(k) {
    sfx.water();
    const hit = k.group('FLUT', 10, { push: 20 }), { p, fx, fz } = k, x = p.x, z = p.z;
    k.frames(0.35, f => {
      const d = 1 + f * 6 * k.R;
      for (let s = -2; s <= 2; s++) { const px = x + fx * d + fz * s * 1.1, pz = z + fz * d - fx * s * 1.1; k.disc(px, pz, 0.7, k.color, 0.35); hit(px, pz, 0.8); }
    });
  },
  smoke(k) {
    const { p } = k, r = 4 * k.R;
    sfx.smoke(); k.ring(p.x, p.z, r, 0xcfc6d6); k.h.smokeWall(p.x, p.z, 2.2, 3);
    k.near(r).forEach(en => { k.shove(en, p.x, p.z, 18); k.hit(en, 8, 'QUALM'); });
  },
  acoustic(k) {
    sfx.crack(); sfx.ping(); shake(0.45);
    [2, 4, 6].forEach((d, i) => k.after(i * 0.05, () => { const [x, z] = k.ahead(d); k.ring(x, z, 0.8 + i * 0.7, k.color); }));
    k.cone(7 * k.R, 0.65).forEach(en => { k.stun(en, 1.3); k.hit(en, 9, 'SCHREI', k.fx * 9, k.fz * 9); });
  },
  frost(k) {
    sfx.crack(); shake(0.35);
    [1.2, 2.3, 3.4].forEach(d => { const [x, z] = k.ahead(d); k.spike(x, z, 1.3, 0xcffafe, 0.7); });
    k.cone(4.5 * k.R).forEach(en => { k.chill(en, 3.5); k.hit(en, 11, 'EISRAMME', k.fx * 18, k.fz * 18); });
  },
  bio(k) {
    sfx.snap();
    const { p } = k, x0 = p.x, z0 = p.z, [x, z] = k.ahead(6);
    k.frames(0.4, f => k.puff(x0 + (x - x0) * f, 1 + Math.sin(Math.PI * f) * 2, z0 + (z - z0) * f, 0.22, 0x65a30d, 0.2, 0.95));
    k.after(0.42, () => {
      const r = 2.8 * k.R;
      sfx.smoke(); k.ring(x, z, r, 0x84cc16); k.disc(x, z, r, 0x4d7c0f, 3, 0.4);
      k.near(r, x, z).forEach(en => k.hit(en, 8, 'PLATZT'));
      let tick = 0;
      k.field(x, z, r, 3, () => { if (--tick <= 0) { tick = 30; k.near(r, x, z).forEach(en => k.api.damage(en, 3 * k.power, 'bio', 0, 0, '')); } });
    });
  },
  mind(k) {
    const { p } = k, r = 4.5 * k.R;
    sfx.ping(); k.ring(p.x, p.z, r, 0xc084fc);
    k.near(r).forEach(en => { k.shove(en, p.x, p.z, 16); k.daze(en, 2.5); k.hit(en, 8, 'VERSTOSSEN'); });
  },
  metal(k) {
    sfx.metal(); sfx.crack(); shake(0.6);
    const en = k.first(4.5 * k.R);
    const [x, z] = en ? [en.x, en.z] : k.ahead(3);
    k.line(k.p.x, k.p.z, x, z, 0.5, 0xd8dde6, 0.22, 1.1); k.ring(x, z, 1.5, 0xf1f5f9);
    if (en) { k.stun(en, 0.8); k.hit(en, 26, 'RAMMBOCK', k.fx * 22, k.fz * 22); }
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    const { p } = k;
    for (let i = -3; i <= 3; i++) {
      const [dx, dz] = k.turn(k.fx, k.fz, i * 0.17);
      k.line(p.x + dx, p.z + dz, p.x + dx * 6.5 * k.R, p.z + dz * 6.5 * k.R, 0.1, k.color, 0.22, 1.1);
    }
    k.cone(6.5 * k.R, 0.82).forEach(en => k.hit(en, Math.hypot(en.x - p.x, en.z - p.z) < 3.5 ? 18 : 11, 'SCHROT', k.fx * 6, k.fz * 6));
  }
};

// Drei Äste vor dir; fn(x, z, i) je Stützpunkt
function veins(k, fn) {
  const { p } = k;
  [-0.55, 0, 0.55].forEach(a => {
    let x = p.x, z = p.z;
    [0.25, -0.3, 0.2].forEach((bend, i) => {
      const [dx, dz] = k.turn(k.fx, k.fz, a + bend), nx = x + dx * 2.4 * k.R, nz = z + dz * 2.4 * k.R;
      fn(x, z, nx, nz, i); x = nx; z = nz;
    });
  });
}
const LICHT = {
  fire(k) {
    sfx.fire();
    const hit = k.group('ADER', 13);
    veins(k, (x, z, nx, nz) => {
      k.line(x, z, nx, nz, 0.18, 0xff7a22, 2.2);
      [0.5, 1].forEach(t => { const px = x + (nx - x) * t, pz = z + (nz - z) * t; k.fire(px, pz, 2.2, 0.45); k.field(px, pz, 0.8, 2.2, hit); });
    });
  },
  water(k) {
    sfx.water();
    k.list(9, 4).forEach(en => {
      k.line(k.p.x, k.p.z, en.x, en.z, 0.22, k.color, 0.5, 0.3); k.disc(en.x, en.z, 1.2, k.color, 2.5);
      k.chill(en, 3.5); k.hit(en, 8, 'RINNSAL');
    });
  },
  smoke(k) {
    sfx.smoke();
    k.list(9, 4).forEach(en => {
      k.line(k.p.x, k.p.z, en.x, en.z, 0.12, 0xcfc6d6, 0.5, 1);
      k.puff(en.x, 1.8, en.z, 0.7, 0xcfc6d6, 2.5, 0.75);
      k.daze(en, 3); k.hit(en, 6, 'BLIND');
    });
  },
  acoustic(k) {
    sfx.ping();
    let from = k.p;
    const done = [];
    for (let i = 0; i < (k.R > 1 ? 6 : 4); i++) {
      const en = state.enemies.filter(e => !done.includes(e) && Math.hypot(e.x - from.x, e.z - from.z) < 8)
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
      if (!en) break;
      done.push(en);
      k.line(from.x, from.z, en.x, en.z, 0.08, k.color, 0.3, 1.2); k.ring(en.x, en.z, 1.6, k.color);
      const ox = from.x, oz = from.z;
      from = { x: en.x, z: en.z };
      k.shove(en, ox, oz, 13); k.hit(en, 10, 'HALL');
    }
  },
  frost(k) {
    sfx.crack();
    k.list(9, 3).forEach(en => {
      k.line(k.p.x, k.p.z, en.x, en.z, 0.09, 0xcffafe, 0.45, 1.2); k.spike(en.x, en.z, 1.4, 0xcffafe, 1.6);
      k.stun(en, 1.4); k.chill(en, 3); k.hit(en, 7, 'REIF');
    });
  },
  bio(k) {
    sfx.snap();
    k.list(9, 3).forEach(en => {
      k.line(k.p.x, k.p.z, en.x, en.z, 0.2, 0x4d7c0f, 0.6, 0.2);
      for (let i = 0; i < 3; i++) k.spike(en.x + Math.sin(i * 2.1) * 0.7, en.z + Math.cos(i * 2.1) * 0.7, 1.2, 0x65a30d, 2.4);
      k.stun(en, 2.4); k.hit(en, 7, 'WURZELN');
    });
  },
  mind(k) {
    sfx.ping();
    const [a, b] = k.list(10, 2);
    if (!a) return;
    if (!b) { k.hit(a, 18, 'GEDANKE'); return; }
    k.hit(a, 8, 'BAND'); k.hit(b, 8, 'BAND');
    let lastA = a.hp, lastB = b.hp, t = k.R > 1 ? 6 : 4;
    k.later(dt => {
      t -= dt;
      if (!state.enemies.includes(a) || !state.enemies.includes(b)) return false;
      const da = lastA - a.hp, db = lastB - b.hp;
      // Die Hälfte jedes Treffers kommt beim anderen an
      if (da > 0.5) k.api.damage(b, da * 0.5, 'mind', 0, 0, '');
      if (db > 0.5) k.api.damage(a, db * 0.5, 'mind', 0, 0, '');
      lastA = a.hp; lastB = b.hp;
      k.line(a.x, a.z, b.x, b.z, 0.07, 0xc084fc, 0.04, 1.6);
      return t > 0;
    });
  },
  metal(k) {
    sfx.metal();
    const all = k.list(9, 4);
    if (!all.length) return;
    const x = all.reduce((s, e) => s + e.x, 0) / all.length, z = all.reduce((s, e) => s + e.z, 0) / all.length;
    k.ring(x, z, 1.8, 0xd8dde6);
    all.forEach(en => { k.line(k.p.x, k.p.z, en.x, en.z, 0.05, 0xd8dde6, 0.4, 1.1); k.line(en.x, en.z, x, z, 0.05, 0xd8dde6, 0.4, 1.1); k.drag(en, x, z, 0.6, 8); k.stun(en, 0.8); k.hit(en, 9, 'SCHLINGE'); });
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    const hit = k.group('SPITZE', 15);
    veins(k, (x, z, nx, nz, i) => k.after(i * 0.08, () => {
      [0.5, 1].forEach(t => { const px = x + (nx - x) * t, pz = z + (nz - z) * t; k.spike(px, pz, 1.1, k.color, 1.4); hit(px, pz, 0.8); });
    }));
  }
};

// Wirbel vor dir: zieht zur Mitte, fn(en) je Gegner
function vortex(k, r, tint, fn, x0, z0) {
  const [x, z] = x0 === undefined ? k.ahead(4.5) : [x0, z0];
  [1, 0.66, 0.33].forEach(s => k.ring(x, z, r * s, tint));
  k.near(r, x, z).forEach(en => { k.drag(en, x, z, 0, 6); fn(en); });
  return [x, z];
}
const SPIRAL = {
  electric(k) {
    sfx.electric();
    const [x, z] = vortex(k, 5.2 * k.R, 0xfbbf24, en => { k.stun(en, 0.9); k.hit(en, 9, 'MAGNET'); });
    k.after(0.45, () => { sfx.electric(); k.ring(x, z, 2.5, 0xffffff); k.near(2.5, x, z).forEach(en => k.hit(en, 6, 'SCHOCK')); });
  },
  fire(k) {
    sfx.fire();
    const [x, z] = vortex(k, 5 * k.R, 0xff7a22, en => k.stun(en, 0.6));
    let tick = 0;
    k.every(2.2, 0.08, () => { k.fire(x + Math.random() - 0.5, z + Math.random() - 0.5, 0.45, 0.9); k.puff(x, 0.5 + Math.random() * 2.5, z, 0.4, 0xff7a22, 0.3, 0.7); });
    // Die Säule zieht weiter, sonst laufen Gegner sofort wieder heraus
    k.field(x, z, 2.2, 2.2, () => { k.near(3.4, x, z).forEach(en => k.drag(en, x, z, 0.4, 3)); if (--tick <= 0) { tick = 30; k.near(2.2, x, z).forEach(en => k.api.damage(en, 5 * k.power, 'fire', 0, 0, '')); } });
  },
  smoke(k) {
    sfx.smoke();
    const { fx, fz } = k, [x0, z0] = k.ahead(2), hit = k.group('WINDHOSE', 12);
    let next = 0;
    k.frames(1.6, (f, dt) => {
      const x = x0 + fx * f * 9, z = z0 + fz * f * 9;
      next -= dt;
      if (next <= 0) { next = 0.07; [0.5, 1.3, 2.1].forEach((y, i) => k.puff(x + Math.sin(f * 30 + i * 2) * 0.7, y, z + Math.cos(f * 30 + i * 2) * 0.7, 0.45 + i * 0.12, 0xcfc6d6, 0.35, 0.7)); if (state.smokes.length < 6) state.smokes.push({ x, z, r: 1.8, life: 0.3 }); }
      k.near(2.8 * k.R, x, z).forEach(en => k.drag(en, x, z, 0, 5));
      hit(x, z, 1.8);
    });
  },
  acoustic(k) {
    sfx.ping(); sfx.ping();
    vortex(k, 5 * k.R, k.color, en => { k.stun(en, 1.6); k.hit(en, 8, 'BRUMMEN'); });
  },
  frost(k) {
    sfx.crack();
    const r = 5 * k.R, [x, z] = vortex(k, r, 0xcffafe, en => { k.chill(en, 4); k.hit(en, 9, 'SCHNEE'); });
    k.every(2.5, 0.06, () => { const a = Math.random() * 6.28, d = Math.random() * r; k.puff(x + Math.sin(a) * d, 0.3 + Math.random() * 1.6, z + Math.cos(a) * d, 0.1, 0xe0f2fe, 0.6, 0.95); });
    k.field(x, z, r, 2.5, () => k.near(r, x, z).forEach(en => k.chill(en, 0.5)));
  },
  bio(k) {
    sfx.snap();
    const en = leash(k, 12 * k.R, 0x4d7c0f, 0.22);
    if (!en) return;
    k.drag(en, k.p.x, k.p.z, 2, 11); k.stun(en, 1.3); k.hit(en, 13, 'RANKE');
  },
  mind(k) {
    sfx.ping();
    vortex(k, 5.5 * k.R, 0xc084fc, en => {
      k.daze(en, 3.5); k.hit(en, 6, 'TAUMEL');
      spawnFct('?', en.x, 3.2, en.z, '#e9d5ff', 20);
    });
  },
  metal(k) {
    sfx.metal(); sfx.crack();
    const r = 5 * k.R, [x, z] = vortex(k, r, 0xd8dde6, en => k.hit(en, 7, 'SPÄNE'));
    let tick = 0, a = 0;
    k.every(1.2, 0.05, () => { a += 0.8; [1, 2.4].forEach(d => k.puff(x + Math.sin(a + d) * d, 0.9, z + Math.cos(a + d) * d, 0.1, 0xd8dde6, 0.15, 1)); });
    k.field(x, z, 3, 1.2, () => { if (--tick <= 0) { tick = 18; k.near(3, x, z).forEach(en => k.api.damage(en, 4 * k.power, 'normal', 0, 0, '')); } });
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    vortex(k, 4.5 * k.R, k.color, en => k.hit(en, 10, 'PRISMA'));
    k.orbit(1.4, 2, 3, k.color);
    k.guard(1.4, 2.8, true);
  }
};

const RING = {
  electric(k) {
    const { p } = k, r = 6 * k.R;
    sfx.electric(); k.ring(p.x, p.z, r, 0xfbbf24); k.deflect(r);
    k.orbit(1.3, 3, 4, 0xfbbf24); k.guard(1.3, 3.2);
    k.near(3).forEach(en => { k.stun(en, 0.6); k.hit(en, 6, 'FUNKEN'); });
  },
  fire(k) {
    const { p } = k, r = 5 * k.R;
    sfx.fire(); k.ring(p.x, p.z, r, 0xff7a22); k.deflect(r);
    k.every(1.2, 0.2, () => { for (let i = 0; i < 9; i++) k.fire(p.x + Math.sin(i * 0.7) * 2.6, p.z + Math.cos(i * 0.7) * 2.6, 0.3, 0.45); });
    k.guard(1.2, 2.8);
    k.near(3.2).forEach(en => k.hit(en, 11, 'HITZE', 0, 0));
  },
  water(k) {
    const { p } = k;
    sfx.water();
    k.every(2.6 * k.R, 0.1, () => { for (let i = 0; i < 10; i++) { const a = i * 0.628 + Math.random(); k.puff(p.x + Math.sin(a) * 2.4, 0.4 + Math.random() * 2, p.z + Math.cos(a) * 2.4, 0.18, k.color, 0.22, 0.6); } k.ring(p.x, p.z, 2.5, k.color); });
    k.guard(2.6 * k.R, 2.8);
    k.near(3).forEach(en => k.shove(en, p.x, p.z, 10));
  },
  smoke(k) {
    const { p } = k;
    sfx.smoke(); k.h.smokeWall(p.x, p.z, 3.4 * k.R, 4); k.ring(p.x, p.z, 4, 0xcfc6d6); k.deflect(4);
    k.lure(p.x + k.fx * 5, p.z + k.fz * 5, 1);
  },
  frost(k) {
    const { p } = k, r = 5 * k.R;
    sfx.crack(); k.ring(p.x, p.z, r, 0xcffafe); k.disc(p.x, p.z, 3.2, 0xcffafe, 1.4, 0.3, 32); k.deflect(r);
    k.orbit(1.4, 2.8, 6, 0xe0f2fe, 0.16); k.guard(1.4, 3);
    k.near(3.4).forEach(en => { k.chill(en, 4); k.hit(en, 6, 'REIF'); });
  },
  bio(k) {
    const { p } = k;
    sfx.smoke();
    k.every(2.5 * k.R, 0.12, () => { for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, d = 1 + Math.random() * 2; k.puff(p.x + Math.sin(a) * d, 0.3 + Math.random() * 1.8, p.z + Math.cos(a) * d, 0.2, i % 2 ? 0x84cc16 : 0x4d7c0f, 0.5, 0.75); } });
    k.guard(2.5 * k.R, 3.2);
    k.near(3).forEach(en => k.hit(en, 6, 'SPOREN'));
  },
  mind(k) {
    const { p } = k;
    sfx.ping(); k.ring(p.x, p.z, 5, 0xc084fc);
    k.orbit(1.8, 2.2, 3, 0xc084fc);
    k.guard(1.8, 4 * k.R, true);
  },
  metal(k) {
    const { p } = k;
    sfx.metal();
    const hit = k.group('PLATTE', 8, { push: 9 });
    k.orbit(3, 2, 4, 0xd8dde6, 0.32);
    k.guard(3 * k.R, 2.7, false, () => hit(p.x, p.z, 1.9));
  },
  crystal(k) {
    const { p } = k, r = 5 * k.R;
    sfx.ping(); k.ring(p.x, p.z, r, k.color);
    for (let i = 0; i < 10; i++) k.spike(p.x + Math.sin(i * 0.628) * 3, p.z + Math.cos(i * 0.628) * 3, 1, k.color, 0.7);
    k.deflect(r, true); k.guard(0.8, 3.2, true);
    k.near(3).forEach(en => k.hit(en, 6, 'ZACKEN'));
  }
};

const WABE = {
  electric(k) {
    sfx.electric();
    k.barrier(3.8 * k.R, 4.5, 0xfbbf24, en => { sfx.electric(); k.stun(en, 0.8); k.hit(en, 8, 'STROM'); });
  },
  fire(k) {
    sfx.fire();
    const width = 4.6 * k.R, [x, z] = k.ahead(2.2), { fx, fz } = k;
    const spots = [-2, -1, 0, 1, 2].map(i => [x + fz * i * width / 5, z - fx * i * width / 5]);
    k.every(4.5, 0.25, () => spots.forEach(([px, pz]) => k.fire(px, pz, 0.35, 0.8)));
    let tick = 0;
    k.field(x, z, 1, 4.5, () => { if (--tick <= 0) { tick = 20; state.enemies.filter(en => spots.some(([px, pz]) => Math.hypot(en.x - px, en.z - pz) < 0.9)).forEach(en => k.hit(en, 6, 'BRAND')); } });
  },
  water(k) {
    sfx.water();
    k.barrier(4.2 * k.R, 5, k.color, en => { k.chill(en, 3); k.hit(en, 4, 'NASS'); });
  },
  smoke(k) {
    sfx.smoke();
    const [x, z] = k.ahead(2.6), { fx, fz } = k;
    for (let i = -2; i <= 2; i++) {
      const px = x + fz * i * 1.6, pz = z - fx * i * 1.6;
      k.h.smokeWall(px, pz, 1.4, 5 * k.R);
    }
  },
  acoustic(k) {
    sfx.ping();
    const w = k.barrier(3.8 * k.R, 4.5, k.color, en => { sfx.ping(); k.shove(en, k.p.x, k.p.z, 16); k.hit(en, 6, 'BRUMMEN'); }, 0.6);
    k.every(4.5, 0.5, () => k.ring(w.x, w.z, 1.6, k.color));
  },
  frost(k) {
    sfx.crack();
    k.barrier(4 * k.R, 6, 0xcffafe, en => { k.stun(en, 0.7); k.chill(en, 3); k.hit(en, 6, 'EIS'); }, 1.5);
  },
  bio(k) {
    sfx.snap();
    k.barrier(3.8 * k.R, 5, 0x4d7c0f, en => { k.stun(en, 0.9); k.hit(en, 7, 'DORNEN'); }, 1.3);
  },
  mind(k) {
    sfx.ping();
    const w = k.barrier(3.2 * k.R, 4, 0xc084fc, en => k.daze(en, 2));
    k.ghost(w.x + k.fx * 1.2, w.z + k.fz * 1.2, 3.5, 0xc084fc);
    k.lure(w.x + k.fx * 0.4, w.z + k.fz * 0.4, 2);
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    const [x, z] = k.ahead(1.9), { fx, fz } = k, width = 3.8 * k.R;
    let t = 4.5;
    // Zuerst zurückwerfen, sonst würde die Wand das Geschoss schlucken
    k.later(dt => {
      t -= dt;
      state.projectiles.forEach(s => {
        const side = (s.x - x) * fz - (s.z - z) * fx, along = (s.x - x) * fx + (s.z - z) * fz;
        if (!s.fromPlayer && Math.abs(side) < width / 2 && Math.abs(along) < 0.9) { s.fromPlayer = true; s.vx *= -1.4; s.vz *= -1.4; s.vy = 0; s.dmg *= 2; s.life = 1.2; s.kind = 'normal'; }
      });
      return t > 0;
    });
    k.barrier(width, 4.5, k.color, en => k.hit(en, 5, 'SCHARF'));
  }
};

const LEIT = {
  electric(k) {
    const en = k.first(12 * k.R);
    sfx.electric();
    const [x, z] = en ? [en.x - k.fx * 1.4, en.z - k.fz * 1.4] : k.ahead(8);
    const time = zip(k, x, z, 0xfbbf24, 0.18);
    k.after(time + 0.03, () => { sfx.electric(); k.ring(k.p.x, k.p.z, 2.6, 0xfbbf24); k.near(2.6).forEach(e => { k.stun(e, 1); k.hit(e, 13, 'BLITZ'); }); });
  },
  fire(k) {
    sfx.fire();
    const en = leash(k, 11 * k.R, 0xff7a22, 0.2);
    if (!en) return;
    k.drag(en, k.p.x, k.p.z, 2.6); k.stun(en, 0.7); k.hit(en, 12, 'GLUT');
    k.every(2, 0.25, () => { if (state.enemies.includes(en)) { k.fire(en.x, en.z, 0.3, 0.5); k.api.damage(en, 2 * k.power, 'fire', 0, 0, ''); } });
  },
  water(k) {
    sfx.water();
    const all = k.cone(11 * k.R, 0.6).slice(0, 3);
    if (!all.length) leash(k, 11, k.color, 0.25);
    all.forEach(en => { k.line(k.p.x, k.p.z, en.x, en.z, 0.22, k.color, 0.35, 1.2); k.drag(en, k.p.x, k.p.z, 2.4); k.stun(en, 0.6); k.chill(en, 2); k.hit(en, 8, 'HERAN'); });
  },
  smoke(k) {
    sfx.smoke();
    const en = k.first(12 * k.R), { p } = k;
    const [x, z] = en ? [en.x + k.fx * 1.5, en.z + k.fz * 1.5] : k.ahead(8);
    k.lure(p.x, p.z, 1.6); k.h.smokeWall(p.x, p.z, 2, 2);
    const time = zip(k, ...k.free(k.fx, k.fz, Math.hypot(x - p.x, z - p.z)), 0xcfc6d6);
    k.after(time + 0.03, () => { k.h.smokeWall(p.x, p.z, 2, 2); k.near(2.4).forEach(e => k.hit(e, 11, 'HINTERHALT')); });
  },
  acoustic(k) {
    sfx.ping();
    const [x, z] = k.ahead(4), { fx, fz } = k, width = 7 * k.R, done = new Set();
    let t = 5;
    k.later(dt => {
      t -= dt;
      k.line(x - fz * width / 2, z + fx * width / 2, x + fz * width / 2, z - fx * width / 2, 0.06, k.color, 0.04, 0.5);
      state.enemies.forEach(en => {
        const side = (en.x - x) * fz - (en.z - z) * fx, along = (en.x - x) * fx + (en.z - z) * fz;
        if (!done.has(en) && Math.abs(side) < width / 2 && Math.abs(along) < (en.r || 0.6) + 0.2) { done.add(en); sfx.ping(); k.stun(en, 1.6); k.hit(en, 10, 'STOLPERT'); }
      });
      return t > 0;
    });
  },
  frost(k) {
    sfx.crack();
    const en = k.first(12 * k.R);
    if (!en) { const [x, z] = k.ahead(8); zip(k, ...k.free(k.fx, k.fz, 8), 0xcffafe); k.spike(x, z, 1.2, 0xcffafe, 1); return; }
    k.stun(en, 2); k.chill(en, 4); k.spike(en.x, en.z, 1.6, 0xcffafe, 2);
    const time = zip(k, en.x - k.fx * 1.5, en.z - k.fz * 1.5, 0xcffafe, 0.14);
    k.p.slide = 0.35;
    k.after(time + 0.03, () => k.hit(en, 13, 'ANKER'));
  },
  bio(k) {
    sfx.snap();
    const { p } = k, en = k.first(9 * k.R);
    if (en && en.type !== 'boss') {
      k.line(p.x, p.z, en.x, en.z, 0.18, 0x4d7c0f, 0.35, 1.2);
      k.drag(en, p.x, p.z, 1.8, 11); k.stun(en, 1.4); k.hit(en, 11, 'FANG');
    } else {
      const a = k.h.anchor(k.fx, k.fz);
      zip(k, a.x, a.z, 0x4d7c0f, 0.18);
    }
  },
  mind(k) {
    sfx.ping();
    const en = k.first(12 * k.R, 0.5);
    if (!en) { k.ring(...k.ahead(5), 2, 0xc084fc); return; }
    const victim = state.enemies.filter(e => e !== en).sort((a, b) => Math.hypot(a.x - en.x, a.z - en.z) - Math.hypot(b.x - en.x, b.z - en.z))[0];
    k.line(k.p.x, k.p.z, en.x, en.z, 0.06, 0xc084fc, 0.6, 2.2);
    if (!victim || Math.hypot(victim.x - en.x, victim.z - en.z) > 9) { k.stun(en, 1.6); k.hit(en, 16, 'FADEN'); return; }
    k.drag(en, victim.x, victim.z, 1.4, 8);
    spawnFct('MARIONETTE!', en.x, 3.2, en.z, '#e9d5ff', 14);
    k.after(0.45, () => {
      if (!state.enemies.includes(en)) return;
      k.line(en.x, en.z, victim.x, victim.z, 0.3, 0xc084fc, 0.2, 1.1);
      k.hit(victim, 20, 'VERRAT'); k.stun(victim, 0.8); k.stun(en, 1.4); k.hit(en, 6, '');
    });
  },
  crystal(k) {
    sfx.ping(); sfx.electric();
    const { p } = k, x = p.x, z = p.z, a = k.h.anchor(k.fx, k.fz);
    zip(k, a.x, a.z, k.color, 0.3);
    k.line(x, z, a.x, a.z, 0.1, 0xffffff, 0.6, 1.4);
    const hit = k.group('SCHNITT', 14);
    for (let i = 0; i <= 12; i++) hit(x + (a.x - x) * i / 12, z + (a.z - z) * i / 12, 0.9);
  }
};

const IMPULS = {
  fire(k) {
    const { p } = k;
    beat(k, 0.25, i => {
      const r = (2.6 + i * 0.9) * k.R;
      sfx.fire(); k.ring(p.x, p.z, r, 0xff7a22);
      for (let j = 0; j < 6; j++) k.fire(p.x + Math.sin(j * 1.05 + i) * r * 0.8, p.z + Math.cos(j * 1.05 + i) * r * 0.8, 0.35, 0.5);
      k.near(r).forEach(en => k.hit(en, 6, 'ZÜNDUNG'));
    });
  },
  water(k) {
    const { p } = k, r = 5 * k.R;
    sfx.water(); k.ring(p.x, p.z, r, k.color);
    k.near(r).forEach(en => { k.shove(en, p.x, p.z, 17); k.hit(en, 7, 'WELLE'); });
    k.after(0.55, () => { sfx.water(); k.ring(p.x, p.z, r * 0.7, k.color); k.near(r + 2).forEach(en => { k.drag(en, p.x, p.z, 2.2, 7); k.stun(en, 0.5); k.hit(en, 7, 'SOG'); }); });
  },
  smoke(k) {
    const { p } = k, r = 5.5 * k.R;
    sfx.smoke(); k.ring(p.x, p.z, r, 0xcfc6d6);
    k.near(r).forEach(en => k.drag(en, p.x, p.z, 2, 8));
    k.after(0.45, () => {
      sfx.smoke(); k.ring(p.x, p.z, r * 0.7, 0xcfc6d6); k.h.smokeWall(p.x, p.z, 2.4, 2.5);
      k.near(3.5).forEach(en => { k.shove(en, p.x, p.z, 20); k.hit(en, 13, 'AUSATMEN'); });
    });
  },
  acoustic(k) {
    const { p } = k;
    beat(k, 0.28, i => {
      const last = i === 2, r = (last ? 5 : 3) * k.R;
      sfx.ping(); if (last) { sfx.crack(); shake(0.6); }
      k.ring(p.x, p.z, r, k.color);
      k.near(r).forEach(en => { if (last) k.stun(en, 1.5); k.hit(en, last ? 9 : 5, 'BASS'); });
    });
  },
  frost(k) {
    const { p } = k, r = 5.5 * k.R;
    sfx.crack(); k.ring(p.x, p.z, r, 0xcffafe); k.disc(p.x, p.z, r, 0xcffafe, 1.2, 0.3, 32);
    k.near(r).forEach(en => { k.chill(en, 5); k.hit(en, 8, 'KÄLTE'); });
  },
  bio(k) {
    const { p } = k, r = 4 * k.R;
    let healed = 0;
    beat(k, 0.35, () => {
      sfx.snap(); k.ring(p.x, p.z, r, 0x84cc16);
      k.near(r).forEach(en => {
        k.hit(en, 4, 'POCHEN');
        if (healed < 15 && p.hp < p.maxHp) { healed += 3; p.hp = Math.min(p.maxHp, p.hp + 3); spawnFct('+3', p.x, 2.8, p.z, '#86efac', 14); }
      });
    });
  },
  mind(k) {
    const { p } = k, r = 7 * k.R;
    sfx.ping(); k.ring(p.x, p.z, r, 0xc084fc); k.ring(p.x, p.z, r * 0.5, 0xe9d5ff);
    k.near(r).forEach(en => { k.daze(en, 3); k.hit(en, 6, 'STILL'); });
    k.deflect(r);
  },
  metal(k) {
    const { p } = k;
    const [x, z] = k.ahead(2.2), r = 3.2 * k.R;
    sfx.metal(); sfx.crack(); shake(0.8); k.ring(x, z, r, 0xd8dde6); k.ring(x, z, r * 0.5, 0xffffff);
    k.line(p.x, p.z, x, z, 0.6, 0xd8dde6, 0.25, 0.6);
    k.near(r, x, z).forEach(en => { k.stun(en, 1.1); k.hit(en, 17, 'AMBOSS'); });
  },
  crystal(k) {
    const { p } = k;
    beat(k, 0.22, i => {
      sfx.ping();
      for (let j = 0; j < 8; j++) {
        const a = j * 0.785 + i * 0.26, r = (2.2 + i * 1.3) * k.R;
        k.spike(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 0.8, k.color, 0.5);
      }
      const r = (2.4 + i * 1.3) * k.R;
      k.near(r).forEach(en => k.hit(en, 5, 'SPLITTER'));
    });
  }
};

const BY_MARK = { riss: RISS, lichtenberg: LICHT, spiral: SPIRAL, ring: RING, wabe: WABE, leit: LEIT, impuls: IMPULS };

export function runArm(mark, elem, api, h, strong) {
  BY_MARK[mark][elem](armKit(api, h, strong));
}

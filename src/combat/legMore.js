// Spirale, Ring, Waben, Leit und Impuls auf den Beinen: je Element eine eigene Bewegung
import { state } from '../state.js';
import { sfx } from '../ui/hud.js';
import { legKit } from './legKit.js';

const shake = v => { state.shakeIntensity = Math.max(state.shakeIntensity, v); };

// ---------- Spirale: drehen ----------
// Drehender Lauf mit Spur; pro Bild wird fn(winkel) aufgerufen
function spin(k, speed, time, fn) {
  k.dash(speed, time);
  let a = 0;
  k.frames(time, (f, dt) => { a += dt * 22; fn?.(a, f); });
}
const SPIRAL = {
  electric(k) {
    sfx.electric();
    const hit = k.group('SPULE', 11), pulled = new Set();
    spin(k, 20, 0.4, a => {
      const { p } = k;
      [a, a + Math.PI].forEach(w => k.puff(p.x + Math.sin(w) * 1.1, 0.9, p.z + Math.cos(w) * 1.1, 0.14, 0xfbbf24, 0.3, 0.9));
      hit(p.x, p.z, 1.4);
      // Gegner hinter dir werden auf die Bahn gezogen
      k.h.around(p.x - k.mx * 1.5, p.z - k.mz * 1.5, 3, en => {
        if (pulled.has(en) || en.type === 'boss') return;
        pulled.add(en);
        en.kx = (p.x - k.mx * 2 - en.x) * 8; en.kz = (p.z - k.mz * 2 - en.z) * 8;
      });
    });
  },
  fire(k) {
    sfx.fire();
    const hit = k.group('WIRBEL', 13);
    let next = 0;
    spin(k, 15, 0.5, a => {
      const { p } = k;
      [a, a + Math.PI].forEach(w => k.fire(p.x + Math.sin(w) * 1.8, p.z + Math.cos(w) * 1.8, 0.35, 0.55));
      if (--next <= 0) { next = 4; k.fire(p.x, p.z, 1, 0.5); }
      hit(p.x, p.z, 2.2);
    });
  },
  metal(k) {
    sfx.metal(); sfx.crack(); shake(0.4);
    const hit = k.group('BOHRUNG', 16, { push: 9 }), broken = new Set();
    spin(k, 24, 0.34, a => {
      const { p } = k;
      k.puff(p.x + Math.sin(a) * 0.7, 1, p.z + Math.cos(a) * 0.7, 0.16, 0xd8dde6, 0.3, 0.9);
      hit(p.x, p.z, 1.3);
      state.covers.forEach(c => {
        if (!c.alive || broken.has(c)) return;
        if (Math.abs(p.x + k.mx * 1.2 - c.x) < c.w / 2 + 0.6 && Math.abs(p.z + k.mz * 1.2 - c.z) < c.d / 2 + 0.6) { broken.add(c); k.api.hitCover?.(c, 9999); shake(0.7); }
      });
    });
  },
  mind(k) {
    sfx.ping();
    const en = k.nearest(8);
    const { p } = k;
    if (!en) {
      // Ohne Gegner: eine Schleife zur Seite
      const [sx, sz] = k.turn(k.mx, k.mz, Math.PI / 2);
      return k.path(0.45, f => [k.x + k.mx * 7 * f + sx * Math.sin(Math.PI * f) * 2.5, k.z + k.mz * 7 * f + sz * Math.sin(Math.PI * f) * 2.5]);
    }
    const start = Math.atan2(p.x - en.x, p.z - en.z), r0 = Math.hypot(p.x - en.x, p.z - en.z);
    const back = en.angle + Math.PI;
    let turn = Math.atan2(Math.sin(back - start), Math.cos(back - start));
    if (Math.abs(turn) < 1.6) turn += turn < 0 ? -Math.PI * 2 : Math.PI * 2;
    const hit = k.group('STRUDEL', 13, { stun: 0.6 });
    k.path(0.45, f => {
      const a = start + turn * f, r = r0 + (2 - r0) * f;
      k.puff(p.x, 0.8, p.z, 0.2, k.color, 0.4, 0.5);
      return [en.x + Math.sin(a) * r, en.z + Math.cos(a) * r];
    });
    k.after(0.47, () => hit(en.x, en.z, 0.5));
  },
  acoustic(k) {
    sfx.ping();
    const hit = k.group('WIRBELTON', 11, { push: 8 });
    let next = 0;
    spin(k, 17, 0.5, () => {
      const { p } = k;
      if (--next <= 0) { next = 4; k.ring(p.x, p.z, 2.2, k.color); }
      k.deflect(2.6); hit(p.x, p.z, 1.8);
    });
  },
  frost(k) {
    sfx.crack(); k.p.slide = 0.35;
    const hit = k.group('PIROUETTE', 11, { chill: 3 });
    spin(k, 18, 0.45, a => {
      const { p } = k;
      [a, a + Math.PI].forEach(w => k.spike(p.x + Math.sin(w) * 1.4, p.z + Math.cos(w) * 1.4, 0.6, 0xcffafe, 0.45));
      hit(p.x, p.z, 1.9);
    });
  },
  bio(k) {
    sfx.snap();
    const { p } = k, hit = k.group('RANKE', 14, { stun: 0.5 });
    let a = 0;
    k.leap(11, 0.7, 3.8);
    k.frames(0.45, (f, dt) => {
      a += dt * 18;
      const y = f * 3.4;
      k.puff(k.x + Math.sin(a) * 0.7, 0.2 + y, k.z + Math.cos(a) * 0.7, 0.14, 0x65a30d, 0.6, 0.9);
    });
    k.after(0.72, () => { k.ring(p.x, p.z, 2.6, 0x84cc16); hit(p.x, p.z, 2.6); });
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    const hit = k.group('PRISMA', 11);
    spin(k, 17, 0.5, a => {
      const { p } = k;
      [a, a + Math.PI * 2 / 3, a - Math.PI * 2 / 3].forEach(w => k.puff(p.x + Math.sin(w) * 1.2, 1.1, p.z + Math.cos(w) * 1.2, 0.12, k.color, 0.2, 0.95));
      k.deflect(2.4, true); hit(p.x, p.z, 1.6);
    });
  }
};

// ---------- Ring: Kreis und Welle ----------
// Sprung mit Aktion bei der Landung
function jump(k, speed, time, height, land) {
  k.leap(speed, time, height);
  k.after(time + 0.02, () => { shake(0.45); land(k.p.x, k.p.z); });
}
const RING = {
  electric(k) {
    sfx.electric();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      sfx.electric(); [2, 3.4, 4.6].forEach(r => k.ring(x, z, r, 0xfbbf24));
      k.group('SPANNUNG', 11, { stun: 1.2 })(x, z, 4.6);
    });
  },
  fire(k) {
    sfx.fire();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      sfx.fire(); k.ring(x, z, 3.4, 0xff7a22); k.group('BRANDRING', 10)(x, z, 3.4);
      for (let i = 0; i < 14; i++) k.fire(x + Math.sin(i * 0.449) * 3, z + Math.cos(i * 0.449) * 3, 2.2);
      let tick = 0;
      k.later((() => { let t = 2.2; return dt => {
        t -= dt; tick -= dt;
        if (tick <= 0) { tick = 0.5; k.h.around(x, z, 3.5, en => { if (Math.hypot(en.x - x, en.z - z) > 2.2) k.api.damage(en, 4 * k.power, 'fire', 0, 0, ''); }); }
        return t > 0;
      }; })());
    });
  },
  water(k) {
    sfx.water();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      sfx.water(); k.disc(x, z, 1.6, k.color, 0.5);
      const hit = k.group('WELLE', 14, { push: 18 });
      k.frames(0.35, f => { const r = 1 + f * 4.5; k.ring(x, z, r, k.color); hit(x, z, r); });
    });
  },
  smoke(k) {
    sfx.smoke();
    const { x, z, mx, mz } = k;
    const cx = x + mx * 3.5, cz = z + mz * 3.5;
    for (let i = 0; i < 12; i++) k.puff(cx + Math.sin(i * 0.524) * 2.3, 1, cz + Math.cos(i * 0.524) * 2.3, 0.7, 0xcfc6d6, 3, 0.55);
    k.h.smokeWall(cx, cz, 2.4, 3);
    k.glide(0.9);
    k.body(0.9, k.group('RAUCHRING', 12), 1.5);
  },
  mind(k) {
    sfx.ping();
    const { p, x, z } = k;
    k.ghost(x, z, 2.2); k.ring(x, z, 1.4, k.color);
    jump(k, 16, 0.45, 2.4, (lx, lz) => { k.ring(lx, lz, 2.8, k.color); k.group('KREIS', 12)(lx, lz, 2.8); });
    k.again(2.2, () => {
      sfx.ping(); k.ghost(p.x, p.z, 0.6);
      k.ring(p.x, p.z, 2, k.color);
      p.x = x; p.z = z; p.perch = null; p.vx = p.vz = 0; p.dashVx = p.dashVz = 0; p.dashTimer = 0.18; p.leapT = 0;
      k.ring(x, z, 2.8, k.color); k.group('RÜCKKEHR', 12)(x, z, 2.8);
    });
  },
  acoustic(k) {
    sfx.ping();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      [0, 1, 2].forEach(i => k.after(i * 0.22, () => {
        sfx.ping(); const r = 2.6 + i * 1.3; k.ring(x, z, r, k.color);
        k.group('SCHALL', 6, { push: 7 })(x, z, r);
      }));
    });
  },
  frost(k) {
    sfx.crack();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      sfx.crack(); k.disc(x, z, 4, 0xcffafe, 3, 0.45, 32); k.ring(x, z, 4, 0xe0f2fe);
      k.group('FROST', 12, { chill: 2 })(x, z, 4);
      k.field(x, z, 4, 3, () => k.h.around(x, z, 4, en => { en.chillT = Math.max(en.chillT || 0, 0.4); }));
    });
  },
  bio(k) {
    sfx.snap();
    jump(k, 10, 0.75, 5, (x, z) => {
      sfx.smoke(); k.ring(x, z, 3.2, 0x84cc16); k.group('PILZ', 12)(x, z, 3.2);
      for (let i = 0; i < 16; i++) k.puff(x + Math.sin(i * 0.39) * 2.8, 0.5 + (i % 3) * 0.3, z + Math.cos(i * 0.39) * 2.8, 0.25, i % 2 ? 0x84cc16 : 0x4d7c0f, 2, 0.7);
      let tick = 0, t = 2;
      k.later(dt => { t -= dt; tick -= dt; if (tick <= 0) { tick = 0.5; k.h.around(x, z, 3.2, en => k.api.damage(en, 3 * k.power, 'bio', 0, 0, '')); } return t > 0; });
    });
  },
  crystal(k) {
    sfx.ping();
    jump(k, 12, 0.5, 2.6, (x, z) => {
      sfx.crack(); k.ring(x, z, 3, k.color);
      for (let i = 0; i < 12; i++) k.spike(x + Math.sin(i * 0.524) * 3, z + Math.cos(i * 0.524) * 3, 1.2, k.color, 2.5);
      const hit = k.group('KRANZ', 14, { push: 6 });
      k.field(x, z, 3.3, 2.5, () => hit(x, z, 3.3));
    });
  }
};

// ---------- Waben: Platten und Sechsecke ----------
const WABE = {
  electric(k) {
    sfx.electric(); k.dash(20, 0.4);
    const { p } = k, hit = k.group('GITTER', 9, { stun: 0.8 });
    k.every(0.4, 0.09, () => {
      const x = p.x, z = p.z;
      k.plate(x, z, 1.1, 0xfbbf24, 2.2);
      k.field(x, z, 1.1, 2.2, hit);
    });
    k.body(0.4, hit);
  },
  fire(k) {
    sfx.fire();
    const hit = k.group('GLUT', 12);
    [0, 1, 2].forEach(i => k.after(i * 0.22, () => {
      const { p } = k;
      k.plate(p.x, p.z, 1.2, 0xff7a22, 1.8); k.fire(p.x, p.z, 0.8, 0.5);
      k.field(p.x, p.z, 1.3, 1.6, hit);
      const [dx, dz] = k.input();
      k.leap(15, 0.2, 1.4, dx, dz);
    }));
  },
  water(k) {
    sfx.water(); sfx.hover();
    const { p } = k;
    k.glide(1.2);
    const hit = k.group('SCHOLLE', 12, { push: 12 });
    let next = 0;
    k.frames(1.2, (f, dt) => {
      next -= dt;
      if (next <= 0) { next = 0.07; k.plate(p.x, p.z, 0.8, k.color, 0.35); }
      hit(p.x, p.z, 1.5);
    });
  },
  smoke(k) {
    sfx.smoke();
    const { p } = k;
    k.puff(k.x, 0.3, k.z, 0.8, 0xcfc6d6, 0.8);
    k.leap(13, 0.55, 2.6);
    k.group('WOLKE', 10, { push: 8 })(k.x, k.z, 2);
    k.again(0.5, () => {
      sfx.smoke();
      const [dx, dz] = k.input();
      k.puff(p.x, 2, p.z, 0.8, 0xcfc6d6, 0.8);
      k.leap(16, 0.6, 4.4, dx, dz);
      k.after(0.62, () => { k.ring(p.x, p.z, 2.4, 0xcfc6d6); k.group('WOLKE', 12, { push: 8 })(p.x, p.z, 2.4); });
    });
  },
  mind(k) {
    sfx.ping();
    k.wall(k.x, k.z, k.mx, k.mz, 3.2, 2.2, k.color);
    k.plate(k.x, k.z, 1.3, k.color, 1.2);
    k.dash(24, 0.26);
    k.body(0.26, k.group('SPIEGEL', 12));
  },
  acoustic(k) {
    sfx.ping();
    const { p } = k;
    const step = () => {
      k.plate(p.x, p.z, 1.1, k.color, 0.6);
      const [dx, dz] = k.input();
      k.leap(14, 0.3, 2, dx, dz);
      k.after(0.31, () => { sfx.ping(); k.ring(p.x, p.z, 2.8, k.color); k.group('KLANG', 8, { push: 7 })(p.x, p.z, 2.8); shake(0.3); });
    };
    step(); k.after(0.33, step);
  },
  frost(k) {
    sfx.crack();
    k.leap(14, 0.45, 2.4);
    k.after(0.47, () => {
      const { p } = k, x = p.x, z = p.z;
      sfx.crack(); shake(0.4); k.ring(x, z, 3, 0xcffafe);
      const hit = k.group('KRISTALL', 12, { chill: 3 });
      for (let i = 0; i < 6; i++) {
        const px = x + Math.sin(i * 1.047) * 2.1, pz = z + Math.cos(i * 1.047) * 2.1;
        k.plate(px, pz, 1.1, 0xcffafe, 2.5);
        k.field(px, pz, 1.1, 2.5, hit);
      }
    });
  },
  bio(k) {
    sfx.snap();
    const { p } = k;
    k.leap(13, 0.5, 2.4);
    p.hiveT = 2; p.hiveStrong = false;
    k.frames(2, () => { if (Math.random() < 0.12) k.puff(p.x + Math.random() - 0.5, 0.5 + Math.random() * 1.2, p.z + Math.random() - 0.5, 0.16, 0x4d7c0f, 0.4, 0.9); });
    k.after(0.52, () => { shake(0.45); k.ring(p.x, p.z, 2.6, 0x84cc16); k.group('PANZER', 14, { push: 9 })(p.x, p.z, 2.6); });
  },
  crystal(k) {
    sfx.ping();
    const { p } = k;
    k.leap(13, 0.5, 2.6);
    k.after(0.52, () => {
      sfx.crack(); shake(0.5); k.ring(p.x, p.z, 2.8, k.color);
      k.group('DRUSE', 15, { push: 9 })(p.x, p.z, 2.8);
      k.wall(p.x + k.mx * 1.6, p.z + k.mz * 1.6, k.mx, k.mz, 2.6, 3, k.color);
    });
  }
};

// ---------- Leit: Faden ----------
// Zum nächsten Halt in Laufrichtung ziehen; liefert Ziel und Dauer
function reel(k, tint, width = 0.08, linger = 0) {
  const a = k.h.anchor(k.mx, k.mz);
  const time = k.h.pull(a.x, a.z) || 0.12;
  if (linger) k.line(k.x, k.z, a.x, a.z, width, tint, time + linger, 0.3);
  return { a, time };
}
const LEIT = {
  electric(k) {
    sfx.electric();
    const { a, time } = reel(k, 0xfbbf24, 0.16, 1);
    const hit = k.group('LEITER', 12, { stun: 0.7 });
    k.frames(time + 1, () => {
      for (let i = 0; i <= 10; i++) hit(k.x + (a.x - k.x) * i / 10, k.z + (a.z - k.z) * i / 10, 0.7);
    });
  },
  fire(k) {
    sfx.fire();
    const { a, time } = reel(k, 0x1f1b24, 0.1, 0.4);
    const hit = k.group('ZÜNDUNG', 13);
    k.after(time + 0.15, () => {
      sfx.fire();
      for (let i = 0; i <= 8; i++) {
        const x = k.x + (a.x - k.x) * i / 8, z = k.z + (a.z - k.z) * i / 8;
        k.after(i * 0.05, () => { k.fire(x, z, 1.2); k.field(x, z, 0.9, 0.5, hit); });
      }
    });
  },
  water(k) {
    sfx.water();
    const { p } = k;
    const a = k.h.anchor(k.mx, k.mz);
    const len = Math.max(2.5, Math.min(6, Math.hypot(a.x - p.x, a.z - p.z)));
    const cx = p.x + k.mx * len, cz = p.z + k.mz * len;
    const start = Math.atan2(p.x - cx, p.z - cz);
    const hit = k.group('SCHWUNG', 13, { push: 12 });
    k.path(0.6, f => {
      const w = start + f * Math.PI * 0.85;
      return [cx + Math.sin(w) * len, cz + Math.cos(w) * len];
    });
    k.frames(0.6, () => { k.line(p.x, p.z, cx, cz, 0.07, k.color, 0.05, 1.2); hit(p.x, p.z, 1.6); });
  },
  smoke(k) {
    sfx.smoke();
    const { p } = k, a = k.h.anchor(k.mx, k.mz);
    k.line(p.x, p.z, a.x, a.z, 0.06, 0xcfc6d6, 1, 1.2);
    k.dash(9, Math.min(1, Math.hypot(a.x - p.x, a.z - p.z) / 9));
    const hit = k.group('DUNST', 11);
    k.every(1, 0.16, () => { k.puff(p.x, 0.9, p.z, 0.8, 0xcfc6d6, 1.1, 0.5); if (state.smokes.length < 6) state.smokes.push({ x: p.x, z: p.z, r: 1.4, life: 0.8 }); });
    k.body(1, hit);
  },
  mind(k) {
    const { p } = k;
    const en = k.nearest(11, e => e.type !== 'boss' && e.type !== 'dummy' && e.type !== 'armorDummy'
      && ((e.x - p.x) * k.mx + (e.z - p.z) * k.mz) / (Math.hypot(e.x - p.x, e.z - p.z) || 1) > 0.5);
    if (!en) { sfx.ping(); reel(k, 0xc084fc); return; }
    sfx.ping(); sfx.snap();
    const x = en.x, z = en.z;
    k.line(p.x, p.z, x, z, 0.09, k.color, 0.35, 1.2);
    en.x = p.x; en.z = p.z; p.x = x; p.z = z; p.perch = null; p.vx = p.vz = 0; p.dashVx = p.dashVz = 0; p.dashTimer = 0.18;
    k.ring(x, z, 1.6, k.color); k.ring(en.x, en.z, 1.6, k.color);
    k.group('TAUSCH', 13, { stun: 1 })(en.x, en.z, 0.3);
  },
  acoustic(k) {
    sfx.ping();
    const { time } = reel(k, k.color, 0.05, 0.3);
    const { p } = k;
    k.after(time + 0.03, () => {
      sfx.crack(); sfx.ping(); shake(0.5); [1.8, 3, 4].forEach(r => k.ring(p.x, p.z, r, k.color));
      k.group('SAITE', 14, { push: 12, stun: 0.5 })(p.x, p.z, 3.8);
    });
  },
  frost(k) {
    sfx.crack();
    const { p } = k, a = k.h.anchor(k.mx, k.mz);
    k.line(p.x, p.z, a.x, a.z, 1.1, 0xcffafe, 3, 0.08);
    k.dash(21, Math.max(0.15, Math.hypot(a.x - p.x, a.z - p.z) / 21)); p.slide = 0.3;
    const hit = k.group('SCHIENE', 11, { chill: 3 });
    k.frames(3, () => {
      for (let i = 0; i <= 10; i++) hit(k.x + (a.x - k.x) * i / 10, k.z + (a.z - k.z) * i / 10, 0.8);
    });
  },
  bio(k) {
    sfx.snap();
    const { p } = k, a = k.h.anchor(k.mx, k.mz);
    const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz), time = Math.max(0.3, d / 18);
    k.dash(d / time, time); p.leapT = p.leapMax = time; p.leapH = 3.2;
    k.frames(time, () => k.line(p.x, p.z, a.x, a.z, 0.12, 0x4d7c0f, 0.05, 1.8));
    k.after(time + 0.02, () => { k.ring(p.x, p.z, 2.2, 0x84cc16); k.group('LIANE', 13, { stun: 0.6 })(p.x, p.z, 2.4); });
  },
  crystal(k) {
    sfx.ping(); sfx.electric();
    const { p } = k, a = k.h.anchor(k.mx, k.mz);
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    k.line(p.x, p.z, a.x, a.z, 0.5, k.color, 0.8, 0.5);
    k.line(p.x, p.z, a.x, a.z, 0.16, 0xffffff, 0.8, 0.7);
    k.dash(30, Math.max(0.1, d / 30)); p.leapT = p.leapMax = Math.max(0.1, d / 30); p.leapH = 1.2;
    const hit = k.group('STRAHL', 13);
    for (let i = 0; i <= 10; i++) hit(p.x + (a.x - p.x) * i / 10, p.z + (a.z - p.z) * i / 10, 0.8);
  }
};

// ---------- Impuls: Takt ----------
// Drei Schläge im Abstand gap; fn(i) führt den Schritt aus
function beat(k, gap, fn, count = 3) {
  fn(0);
  for (let i = 1; i < count; i++) k.after(gap * i, () => fn(i));
}
const IMPULS = {
  electric(k) {
    const { p } = k, hit = k.group('DREITAKT', 12);
    let dir = [k.mx, k.mz];
    beat(k, 0.22, i => {
      sfx.electric();
      if (i) dir = k.input(...dir);
      k.ring(p.x, p.z, 1.3, 0xfbbf24);
      k.dash(30, 0.11, ...dir);
      k.body(0.13, hit);
    });
  },
  fire(k) {
    const { p } = k, hit = k.group('ZÜNDFOLGE', 13);
    beat(k, 0.2, i => {
      sfx.fire();
      for (let j = 0; j <= i + 1; j++) k.fire(p.x - k.mx * j * 0.6, p.z - k.mz * j * 0.6, 0.5 + i * 0.15, 0.45 + i * 0.12);
      k.dash(15 + i * 9, 0.13);
      k.body(0.15, hit, 1.3 + i * 0.25);
    });
  },
  water(k) {
    sfx.water();
    const { p, x, z } = k, hit = k.group('FLUT', 11, { push: 10 });
    k.dash(22, 0.3); k.body(0.32, hit); k.disc(x, z, 1.2, k.color, 2);
    k.again(2, () => {
      sfx.water();
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.5) return;
      const time = Math.min(0.55, d / 26);
      p.dashVx = dx / time; p.dashVz = dz / time; p.dashTimer = time; p.perch = null;
      k.body(time, k.group('EBBE', 11, { push: 10 }), 1.5);
      k.frames(time, () => k.disc(p.x, p.z, 0.6, k.color, 0.4));
    });
  },
  smoke(k) {
    const { p } = k;
    beat(k, 0.3, () => {
      sfx.smoke();
      const [dx, dz] = k.input();
      k.puff(p.x, 0.5, p.z, 0.7, 0xcfc6d6, 0.9);
      k.leap(12, 0.3, 2.2, dx, dz);
      k.group('PULS', 5)(p.x, p.z, 1.8);
    });
  },
  metal(k) {
    const { p } = k;
    beat(k, 0.22, () => {
      sfx.metal();
      k.dash(17, 0.12);
      k.after(0.13, () => { sfx.crack(); shake(0.35); k.ring(p.x, p.z, 2.2, 0xd8dde6); k.group('STAMPF', 7, { push: 8 })(p.x, p.z, 2.2); });
    });
  },
  mind(k) {
    sfx.ping();
    const { p, x, z } = k, hit = k.group('ECHO', 12);
    k.ghost(x, z, 2); k.dash(23, 0.3); k.body(0.32, hit);
    k.again(2, () => {
      sfx.ping(); k.ghost(p.x, p.z, 0.7);
      const back = k.group('ECHO', 12);
      for (let i = 0; i <= 8; i++) back(p.x + (x - p.x) * i / 8, p.z + (z - p.z) * i / 8, 1);
      k.line(p.x, p.z, x, z, 0.1, k.color, 0.4, 1);
      p.x = x; p.z = z; p.perch = null; p.vx = p.vz = 0; p.dashVx = p.dashVz = 0; p.dashTimer = 0.18;
    });
  },
  acoustic(k) {
    const { p } = k;
    beat(k, 0.24, i => {
      sfx.ping();
      k.dash(20, 0.12);
      const last = i === 2;
      if (last) { sfx.crack(); shake(0.4); }
      k.ring(p.x, p.z, last ? 3.6 : 2, k.color);
      k.group('TAKT', last ? 8 : 5, last ? { stun: 1.1, push: 8 } : { push: 6 })(p.x, p.z, last ? 3.6 : 2);
    });
  },
  frost(k) {
    const { p } = k, hit = k.group('KUFE', 12, { chill: 2.5 });
    let dir = [k.mx, k.mz];
    beat(k, 0.26, i => {
      sfx.crack();
      if (i) dir = k.input(...dir);
      k.dash(13 + i * 5, 0.22, ...dir); p.slide = 0.25;
      k.body(0.24, hit);
      k.every(0.22, 0.05, () => k.disc(p.x, p.z, 0.45, 0xcffafe, 1));
    });
  },
  bio(k) {
    const { p } = k;
    beat(k, 0.3, () => {
      sfx.snap();
      const [dx, dz] = k.input();
      k.puff(p.x, 0.3, p.z, 0.35, 0x84cc16, 0.5, 0.8);
      k.leap(17, 0.26, 2.6, dx, dz);
      k.after(0.27, () => { k.ring(p.x, p.z, 1.9, 0x84cc16); k.group('SPRUNG', 6)(p.x, p.z, 1.9); });
    });
  },
  crystal(k) {
    const { p } = k, hit = k.group('BRECHUNG', 12);
    beat(k, 0.22, i => {
      sfx.ping();
      const [dx, dz] = k.turn(k.mx, k.mz, i % 2 ? -0.8 : 0.8);
      k.spike(p.x, p.z, 0.9, k.color, 1);
      k.leap(21, 0.18, 1.6, dx, dz);
      k.body(0.2, hit);
    });
  }
};

const BY_MARK = { spiral: SPIRAL, ring: RING, wabe: WABE, leit: LEIT, impuls: IMPULS };

export const isMoreLeg = type => !!BY_MARK[type.split('_')[0]]?.[type.split('_')[1]];

export function runMore(type, mx, mz, api, h) {
  const [mark, elem] = type.split('_');
  BY_MARK[mark][elem](legKit(mx, mz, api, h));
}

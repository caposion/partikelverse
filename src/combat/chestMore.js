// Brust: je Zeichen und Element eine eigene Antwort auf Treffer
import { state } from '../state.js';
import { sfx, spawnFct } from '../ui/hud.js';
import { armKit } from './armMore.js';

const shake = v => { state.shakeIntensity = Math.max(state.shakeIntensity, v); };
const toxic = (k, x, z, r, time, dmg) => {
  k.disc(x, z, r, 0x4d7c0f, time, 0.4);
  let tick = 0;
  k.field(x, z, r, time, () => { if (--tick <= 0) { tick = 30; k.near(r, x, z).forEach(en => k.api.damage(en, dmg * k.power, 'bio', 0, 0, '')); } });
};
// Weniger Schaden für kurze Zeit
const harden = (p, time) => { p.hiveT = Math.max(p.hiveT || 0, time); p.hiveStrong = false; };
// Schützt eine Weile: draw je Bild, touch(en) höchstens einmal je Gegner
function aura(k, time, r, touch, draw) {
  const done = new Set();
  k.frames(time, () => {
    draw?.();
    k.near(r).forEach(en => { if (!done.has(en)) { done.add(en); touch(en); } });
  });
}

const RISS = {
  electric(k) {
    sfx.electric(); k.ring(k.p.x, k.p.z, 3.8, 0xfbbf24);
    k.near(3.8).forEach(en => { k.stun(en, 0.8); k.hit(en, 8, 'KURZSCHLUSS'); });
  },
  water(k) {
    sfx.water();
    [2, 3.5, 5].forEach(d => k.disc(...k.ahead(d), 1.1, k.color, 0.45));
    k.cone(6, 0.6).forEach(en => { k.chill(en, 2); k.hit(en, 9, 'SCHWALL', k.fx * 16, k.fz * 16); });
  },
  smoke(k) {
    const { p } = k;
    sfx.smoke(); k.h.smokeWall(p.x, p.z, 2.8, 2.5); k.lure(p.x, p.z, 1.6);
    k.near(3).forEach(en => k.hit(en, 6, 'VERPUFFT'));
  },
  acoustic(k) {
    sfx.crack(); sfx.ping(); shake(0.35);
    [1.8, 3.6].forEach((d, i) => k.ring(...k.ahead(d), 1 + i * 0.6, k.color));
    k.cone(5, 0.6).forEach(en => { k.stun(en, 1); k.hit(en, 9, 'KNALL', k.fx * 8, k.fz * 8); });
  },
  frost(k) {
    sfx.crack();
    [1.2, 2.4, 3.6, 4.8].forEach(d => k.spike(...k.ahead(d), 1.2, 0xcffafe, 0.6));
    k.cone(5.5, 0.82).forEach(en => { k.chill(en, 3); k.hit(en, 10, 'FROST'); });
  },
  bio(k) {
    const [x, z] = k.ahead(2.5);
    sfx.smoke(); k.ring(x, z, 2.6, 0x84cc16);
    k.near(2.6, x, z).forEach(en => k.hit(en, 8, 'PLATZT'));
    toxic(k, x, z, 2.4, 2.5, 3);
  },
  mind(k) {
    sfx.ping(); k.ring(k.p.x, k.p.z, 4.5, 0xc084fc);
    k.near(4.5).forEach(en => { k.daze(en, 2.5); k.hit(en, 6, 'SCHRECK'); spawnFct('?', en.x, 3.2, en.z, '#e9d5ff', 18); });
  },
  metal(k) {
    const en = k.list(5, 1)[0];
    sfx.metal(); sfx.crack(); shake(0.45);
    if (!en) { k.ring(k.p.x, k.p.z, 2, 0xd8dde6); return; }
    k.line(k.p.x, k.p.z, en.x, en.z, 0.4, 0xd8dde6, 0.22, 1.1);
    k.stun(en, 0.6); k.hit(en, 18, 'GEGENSCHLAG', (en.x - k.p.x) * 4, (en.z - k.p.z) * 4);
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    for (let i = -2; i <= 2; i++) {
      const [dx, dz] = k.turn(k.fx, k.fz, i * 0.22);
      k.line(k.p.x, k.p.z, k.p.x + dx * 5.5, k.p.z + dz * 5.5, 0.1, k.color, 0.22, 1.1);
    }
    k.cone(5.5, 0.82).forEach(en => k.hit(en, 11, 'SPLITTER'));
  }
};

// Sprung von Gegner zu Gegner; fn(en, i) je Treffer
function chain(k, count, tint, width, fn) {
  let from = k.p;
  const done = [];
  for (let i = 0; i < count; i++) {
    const en = state.enemies.filter(e => !done.includes(e) && Math.hypot(e.x - from.x, e.z - from.z) < 7)
      .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
    if (!en) break;
    done.push(en);
    k.line(from.x, from.z, en.x, en.z, width, tint, 0.3, 1.2);
    from = { x: en.x, z: en.z };
    fn(en, i);
  }
  return done;
}
const LICHT = {
  fire(k) {
    sfx.fire();
    chain(k, 3, 0xff7a22, 0.12, en => { k.fire(en.x, en.z, 1.5, 0.5); k.hit(en, 9, 'LAUFFEUER'); });
  },
  water(k) {
    sfx.water();
    chain(k, 3, k.color, 0.22, en => { k.disc(en.x, en.z, 1.2, k.color, 1.5); k.chill(en, 3); k.hit(en, 7, 'ÜBERLAUF'); });
  },
  smoke(k) {
    sfx.smoke();
    chain(k, 4, 0xcfc6d6, 0.1, en => { k.puff(en.x, 1.8, en.z, 0.6, 0xcfc6d6, 2, 0.75); k.daze(en, 2); k.hit(en, 5, 'BLIND'); });
  },
  acoustic(k) {
    sfx.ping();
    chain(k, 4, k.color, 0.08, en => { k.ring(en.x, en.z, 1.5, k.color); k.shove(en, k.p.x, k.p.z, 14); k.hit(en, 7, 'HALL'); });
  },
  frost(k) {
    sfx.crack();
    chain(k, 3, 0xcffafe, 0.09, en => { k.spike(en.x, en.z, 1.2, 0xcffafe, 1.2); k.stun(en, 0.9); k.hit(en, 6, 'REIF'); });
  },
  bio(k) {
    sfx.snap();
    chain(k, 3, 0x65a30d, 0.14, en => {
      k.hit(en, 5, 'GIFT');
      let n = 0;
      k.every(2.4, 0.6, () => { if (n++ && state.enemies.includes(en)) { k.puff(en.x, 1.6, en.z, 0.3, 0x84cc16, 0.5, 0.8); k.api.damage(en, 2.5 * k.power, 'bio', 0, 0, ''); } });
    });
  },
  mind(k) {
    sfx.ping();
    const done = chain(k, 3, 0xc084fc, 0.06, en => k.hit(en, 8, 'MITLEID'));
    done.forEach(en => k.daze(en, 1.2));
  },
  metal(k) {
    sfx.metal();
    chain(k, 3, 0xd8dde6, 0.05, en => { k.spike(en.x, en.z, 1.4, 0xd8dde6, 1.2); k.stun(en, 1.1); k.hit(en, 7, 'ERDUNG'); });
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    chain(k, 3, k.color, 0.11, (en, i) => { k.spike(en.x, en.z, 0.8 + i * 0.4, k.color, 0.5); k.hit(en, 6 + i * 3, 'SPLITTER'); });
  }
};

// Alle im Umkreis heranziehen
function suck(k, r, tint, fn) {
  [1, 0.66, 0.33].forEach(s => k.ring(k.p.x, k.p.z, r * s, tint));
  k.near(r).forEach(en => { k.drag(en, k.p.x, k.p.z, 1.8, 6); fn(en); });
}
const SPIRAL = {
  electric(k) {
    sfx.electric();
    suck(k, 6, 0xfbbf24, en => { k.stun(en, 0.7); k.hit(en, 7, 'MAGNET'); });
  },
  fire(k) {
    sfx.fire();
    suck(k, 6, 0xff7a22, en => k.hit(en, 8, 'GLUT'));
    for (let i = 0; i < 8; i++) k.fire(k.p.x + Math.sin(i * 0.785) * 2, k.p.z + Math.cos(i * 0.785) * 2, 0.8, 0.45);
  },
  smoke(k) {
    const { p } = k;
    sfx.smoke(); k.h.smokeWall(p.x, p.z, 2.6, 2.5); k.ring(p.x, p.z, 4.5, 0xcfc6d6);
    k.near(4.5).forEach(en => { k.shove(en, p.x, p.z, 17); k.hit(en, 6, 'WIRBEL'); });
  },
  acoustic(k) {
    sfx.ping(); sfx.ping(); k.ring(k.p.x, k.p.z, 5, k.color);
    k.near(5).forEach(en => { k.stun(en, 1.4); k.hit(en, 5, 'SCHWINDEL'); spawnFct('~', en.x, 3.2, en.z, '#e2e8f0', 20); });
  },
  frost(k) {
    sfx.crack(); k.ring(k.p.x, k.p.z, 5.5, 0xcffafe);
    for (let i = 0; i < 24; i++) k.puff(k.p.x + Math.sin(i * 1.3) * (1 + i * 0.18), 0.4 + (i % 4) * 0.4, k.p.z + Math.cos(i * 1.3) * (1 + i * 0.18), 0.12, 0xe0f2fe, 0.7, 0.95);
    k.near(5.5).forEach(en => { k.chill(en, 4); k.hit(en, 6, 'SCHNEE'); });
  },
  bio(k) {
    sfx.snap();
    k.near(6).forEach(en => k.line(k.p.x, k.p.z, en.x, en.z, 0.16, 0x4d7c0f, 0.4, 0.4));
    suck(k, 6, 0x65a30d, en => { k.stun(en, 1.2); k.hit(en, 5, 'RANKE'); });
  },
  mind(k) {
    sfx.ping(); k.ring(k.p.x, k.p.z, 5.5, 0xc084fc);
    k.near(5.5).forEach(en => { k.daze(en, 2.5); k.shove(en, k.p.x, k.p.z, 9); k.hit(en, 6, 'VERDREHT'); });
  },
  metal(k) {
    sfx.metal();
    const hit = k.group('SCHLIFF', 9);
    k.orbit(1.2, 2.3, 4, 0xd8dde6, 0.16);
    k.frames(1.2, () => hit(k.p.x, k.p.z, 2.5));
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    k.orbit(1.3, 2.4, 5, k.color, 0.16);
    k.guard(1.3, 2.8, true);
    k.near(3).forEach(en => k.hit(en, 7, 'SCHERBEN'));
  }
};

const RING = {
  electric(k) {
    const { p } = k, x = p.x, z = p.z;
    sfx.electric(); k.ring(x, z, 4, 0xfbbf24);
    k.disc(x, z, 3.6, 0xfbbf24, 1.8, 0.25, 32);
    let tick = 0;
    k.field(x, z, 3.6, 1.8, () => { if (--tick <= 0) { tick = 36; k.near(3.6, x, z).forEach(en => { k.stun(en, 0.3); k.hit(en, 4, 'FELD'); }); } });
  },
  fire(k) {
    const { p } = k;
    sfx.fire(); k.ring(p.x, p.z, 4.5, 0xff7a22);
    for (let i = 0; i < 12; i++) k.fire(p.x + Math.sin(i * 0.524) * 3, p.z + Math.cos(i * 0.524) * 3, 0.6, 0.45);
    k.near(4.2).forEach(en => k.hit(en, 11, 'GLUT'));
  },
  water(k) {
    const { p } = k;
    sfx.water(); k.ring(p.x, p.z, 5, k.color); k.disc(p.x, p.z, 4, k.color, 0.6, 0.3, 32);
    k.near(5).forEach(en => { k.shove(en, p.x, p.z, 17); k.chill(en, 2); k.hit(en, 7, 'FLUT'); });
  },
  smoke(k) {
    const { p } = k;
    sfx.smoke(); k.ring(p.x, p.z, 4.5, 0xcfc6d6);
    for (let i = 0; i < 6; i++) k.h.smokeWall(p.x + Math.sin(i * 1.047) * 3, p.z + Math.cos(i * 1.047) * 3, 1.1, 2);
    k.near(4.5).forEach(en => { k.daze(en, 2); k.hit(en, 6, 'NEBEL'); });
  },
  frost(k) {
    const { p } = k;
    sfx.crack(); k.ring(p.x, p.z, 4.2, 0xcffafe); k.disc(p.x, p.z, 4, 0xcffafe, 1.2, 0.3, 32);
    k.near(4.2).forEach(en => { k.stun(en, 0.9); k.chill(en, 3); k.hit(en, 6, 'FROST'); });
  },
  bio(k) {
    const { p } = k;
    sfx.smoke(); k.ring(p.x, p.z, 3.8, 0x84cc16);
    for (let i = 0; i < 10; i++) k.puff(p.x + Math.sin(i * 0.628) * 3, 0.5, p.z + Math.cos(i * 0.628) * 3, 0.3, 0x65a30d, 2.5, 0.85);
    k.near(3.8).forEach(en => k.hit(en, 7, 'HEXENRING'));
    toxic(k, p.x, p.z, 3.6, 2.5, 3);
  },
  mind(k) {
    const { p } = k;
    sfx.ping(); k.ring(p.x, p.z, 4.5, 0xc084fc); k.ring(p.x, p.z, 2.5, 0xe9d5ff);
    k.near(4.5).forEach(en => { k.shove(en, p.x, p.z, 12); k.daze(en, 1.8); k.hit(en, 6, 'BANN'); });
  },
  metal(k) {
    const { p } = k;
    sfx.metal(); sfx.crack(); shake(0.45); k.ring(p.x, p.z, 4, 0xd8dde6); k.ring(p.x, p.z, 4.8, 0xf1f5f9);
    k.near(4.2).forEach(en => { k.stun(en, 1.1); k.hit(en, 8, 'GONG'); });
  },
  crystal(k) {
    const { p } = k;
    sfx.ping(); k.ring(p.x, p.z, 4, k.color);
    for (let i = 0; i < 12; i++) k.spike(p.x + Math.sin(i * 0.524) * 2.8, p.z + Math.cos(i * 0.524) * 2.8, 1.1, k.color, 0.9);
    k.near(3.6).forEach(en => k.hit(en, 11, 'ZACKEN'));
  }
};

const WABE = {
  electric(k) {
    sfx.electric();
    k.orbit(2.5, 1.6, 4, 0xfbbf24);
    aura(k, 2.5, 2.2, en => { sfx.electric(); k.stun(en, 0.9); k.hit(en, 8, 'GITTER'); });
  },
  fire(k) {
    sfx.fire();
    k.every(2.5, 0.3, () => k.fire(k.p.x, k.p.z, 0.3, 0.6));
    let tick = 0;
    k.frames(2.5, () => { if (--tick <= 0) { tick = 30; k.near(2.4).forEach(en => k.hit(en, 4, 'GLUT')); } });
  },
  water(k) {
    const { p } = k;
    sfx.water(); harden(p, 1.5);
    k.every(2.5, 0.1, () => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.random(); k.puff(p.x + Math.sin(a) * 1.6, 0.5 + Math.random() * 1.8, p.z + Math.cos(a) * 1.6, 0.16, k.color, 0.2, 0.6); } });
    k.guard(2.5, 2.2);
  },
  smoke(k) {
    const { p } = k;
    sfx.smoke(); k.h.smokeWall(p.x, p.z, 3.2, 3); k.deflect(5);
    k.lure(p.x + k.fx * 3, p.z + k.fz * 3, 2);
  },
  acoustic(k) {
    sfx.ping();
    k.every(2.5, 0.5, () => k.ring(k.p.x, k.p.z, 2.2, k.color));
    k.guard(2.5, 2.2);
    aura(k, 2.5, 2.2, en => { k.shove(en, k.p.x, k.p.z, 16); k.hit(en, 6, 'SCHWINGT'); });
  },
  frost(k) {
    const { p } = k;
    sfx.crack(); harden(p, 3);
    k.orbit(3, 1.3, 5, 0xe0f2fe, 0.2);
    aura(k, 3, 2.4, en => { k.chill(en, 3); k.hit(en, 4, 'EIS'); });
  },
  bio(k) {
    const { p } = k;
    sfx.snap(); harden(p, 3);
    k.orbit(3, 1.1, 5, 0x78512f, 0.22);
    let n = 0;
    k.every(3, 0.6, () => { if (n++ && p.hp > 0 && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 2); spawnFct('+2', p.x, 2.8, p.z, '#86efac', 13); } });
  },
  mind(k) {
    const { p, fx, fz } = k, [x, z] = k.free(fz, -fx, 2.5);
    sfx.ping(); k.ghost(x, z, 2.5, 0xc084fc); k.lure(x, z, 2.5);
    k.near(4).forEach(en => k.hit(en, 4, 'TRUGBILD'));
  },
  crystal(k) {
    sfx.ping();
    k.orbit(2, 1.7, 6, k.color, 0.15);
    k.guard(2, 2.3, true);
  }
};

// Leit: die Antwort kommt aus jedem Konstrukt (ohne Konstrukte aus dir selbst)
function sources(k, tint, fn) {
  const own = k.p.stage >= 3 ? state.constructs.filter(c => !c.returning) : [];
  (own.length ? own : [k.p]).forEach(c => {
    k.ring(c.x, c.z, 2.8, tint);
    if (c !== k.p) k.line(k.p.x, k.p.z, c.x, c.z, 0.07, tint, 0.22, 1.2);
    fn(c.x, c.z, k.near(2.8, c.x, c.z), c);
  });
}
const LEIT = {
  electric(k) {
    sfx.electric();
    sources(k, 0xfbbf24, (x, z, list) => list.forEach(en => { k.stun(en, 0.9); k.hit(en, 9, 'ÜBERSPANNT'); }));
  },
  fire(k) {
    sfx.fire(); shake(0.3);
    sources(k, 0xff7a22, (x, z, list) => { k.fire(x, z, 0.7, 0.9); list.forEach(en => k.hit(en, 12, 'ZÜNDUNG', (en.x - x) * 4, (en.z - z) * 4)); });
  },
  water(k) {
    sfx.water();
    sources(k, k.color, (x, z, list) => { k.disc(x, z, 2.8, k.color, 0.8, 0.35, 32); list.forEach(en => { k.shove(en, x, z, 16); k.hit(en, 8, 'STURZ'); }); });
  },
  smoke(k) {
    sfx.smoke();
    sources(k, 0xcfc6d6, (x, z, list) => { k.h.smokeWall(x, z, 2.4, 2.5); list.forEach(en => { k.daze(en, 1.8); k.hit(en, 7, 'QUALM'); }); });
  },
  acoustic(k) {
    sfx.crack(); sfx.ping(); shake(0.35);
    sources(k, k.color, (x, z, list) => list.forEach(en => { k.stun(en, 1.2); k.hit(en, 8, 'DRÖHNT'); }));
  },
  frost(k) {
    sfx.crack();
    sources(k, 0xcffafe, (x, z, list) => { k.spike(x, z, 1.4, 0xcffafe, 0.8); list.forEach(en => { k.chill(en, 4); k.hit(en, 8, 'KÄLTE'); }); });
  },
  bio(k) {
    sfx.smoke();
    sources(k, 0x84cc16, (x, z, list) => { list.forEach(en => k.hit(en, 4, 'SAAT')); toxic(k, x, z, 2.4, 3, 3); });
  },
  metal(k) {
    sfx.metal(); sfx.crack();
    sources(k, 0xd8dde6, (x, z, list) => {
      for (let i = 0; i < 8; i++) k.line(x, z, x + Math.sin(i * 0.785) * 3.4, z + Math.cos(i * 0.785) * 3.4, 0.08, 0xd8dde6, 0.2, 1);
      k.near(3.6, x, z).forEach(en => k.hit(en, 11, 'BOLZEN'));
    });
  },
  crystal(k) {
    sfx.ping(); sfx.crack();
    sources(k, k.color, (x, z, list) => {
      for (let i = 0; i < 6; i++) k.spike(x + Math.sin(i * 1.047) * 1.8, z + Math.cos(i * 1.047) * 1.8, 0.9, k.color, 0.6);
      list.forEach(en => k.hit(en, 11, 'BRUCH'));
    });
  }
};

const BY_MARK = { riss: RISS, lichtenberg: LICHT, spiral: SPIRAL, ring: RING, wabe: WABE, leit: LEIT };

export function runChest(mark, elem, api, h) {
  BY_MARK[mark][elem](armKit(api, h, false));
}

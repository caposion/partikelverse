// Die Welt unterhalb der Arenen: überflutetes Hafenbecken, Ruinenstraßen und Rohrschacht.
// Gebaut wird in Kacheln rund um die Figur. Jede Kachel besteht aus nur drei Zeichenaufrufen
// (Körper, Leuchten, Tuschelinien), damit es auf dem Handy flüssig bleibt.
import { mulberry32 } from '../data/dnaEngine.js';
import { toon } from './comicStyle.js';

export const BIOMES = ['water', 'city', 'pipes'];
export const TILE = 16;
export const GROUND = { water: -3.6, city: -4.4, pipes: -5.4 };

// ---------- Geometrie als reine Zahlenlisten ----------
const rgb = hex => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];

export function painter() {
  const out = { pos: [], nor: [], col: [], glowPos: [], glowCol: [], linePos: [], lineCol: [] };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const tri = (a, b, c, color, glow) => {
    if (glow) { out.glowPos.push(...a, ...b, ...c); const k = rgb(color); out.glowCol.push(...k, ...k, ...k); return; }
    const u = sub(b, a), v = sub(c, a);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1, k = rgb(color);
    out.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) { out.nor.push(n[0] / len, n[1] / len, n[2] / len); out.col.push(...k); }
  };
  const quad = (a, b, c, d, color, glow) => { tri(a, b, c, color, glow); tri(a, c, d, color, glow); };
  const line = (a, b, color = 0x0e0d0f) => { const k = rgb(color); out.linePos.push(...a, ...b); out.lineCol.push(...k, ...k); };

  // Acht Ecken: 0-3 unten, 4-7 oben, jeweils gegen den Uhrzeigersinn von oben gesehen
  const solid = (p, color, ink) => {
    quad(p[4], p[5], p[6], p[7], color);
    quad(p[0], p[3], p[2], p[1], color);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(p[i], p[j], p[j + 4], p[i + 4], color); }
    if (ink) for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      line(p[i + 4], p[j + 4]); line(p[i], p[i + 4]);
    }
  };

  // Quader mit Mitte, Maßen, Drehung und Neigung; jitter verbeult ihn zu Schutt
  const box = (x, y, z, w, h, d, color, o = {}) => {
    const { turn = 0, tilt = 0, roll = 0, jitter = 0, rng, ink = true } = o;
    const corners = [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]].map(([sx, sy, sz]) => {
      let px = sx * w / 2, py = sy * h / 2, pz = sz * d / 2;
      if (jitter) { px *= 1 + (rng() - 0.5) * jitter; py *= 1 + (rng() - 0.5) * jitter; pz *= 1 + (rng() - 0.5) * jitter; }
      [px, py] = [px * Math.cos(tilt) - py * Math.sin(tilt), px * Math.sin(tilt) + py * Math.cos(tilt)];
      [py, pz] = [py * Math.cos(roll) - pz * Math.sin(roll), py * Math.sin(roll) + pz * Math.cos(roll)];
      return [x + px * Math.cos(turn) + pz * Math.sin(turn), y + py, z - px * Math.sin(turn) + pz * Math.cos(turn)];
    });
    solid(corners, color, ink);
  };

  // Rohr oder Pfosten zwischen zwei Punkten
  const tube = (a, b, r, color, seg = 8, ink = true) => {
    const ax = sub(b, a), len = Math.hypot(...ax) || 1, t = ax.map(v => v / len);
    const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
    const ul = Math.hypot(...u); u = u.map(v => v / ul);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const ring = p => Array.from({ length: seg }, (_, i) => {
      const s = i / seg * Math.PI * 2, c = Math.cos(s) * r, n = Math.sin(s) * r;
      return [p[0] + u[0] * c + v[0] * n, p[1] + u[1] * c + v[1] * n, p[2] + u[2] * c + v[2] * n];
    });
    const A = ring(a), B = ring(b);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      quad(A[i], A[j], B[j], B[i], color);
      tri(b, B[i], B[j], color); tri(a, A[j], A[i], color);
      if (ink) { line(A[i], A[j]); line(B[i], B[j]); if (i % (seg / 2) === 0) line(A[i], B[i]); }
    }
  };

  // Flaches Rechteck am Boden
  const flat = (x, z, y, w, d, color, turn = 0, glow = false) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    const p = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([px, pz]) => [x + px * c + pz * s, y, z - px * s + pz * c]);
    quad(p[0], p[1], p[2], p[3], color, glow);
  };

  // Gezackter Leuchtfaden (Riss oder Kabel)
  const vein = (x, z, y, color, rng, steps = 7, dir = rng() * 6.28) => {
    for (let i = 0; i < steps; i++) {
      dir += (rng() - 0.5) * 1.5;
      const l = 0.6 + rng() * 0.8, nx = x + Math.cos(dir) * l, nz = z + Math.sin(dir) * l;
      flat((x + nx) / 2, (z + nz) / 2, y, l + 0.05, 0.13 * (1 - i / (steps + 2)), color, -dir, true);
      x = nx; z = nz;
    }
  };

  return { out, tri, quad, line, box, tube, flat, vein };
}

// ---------- Kachelinhalte ----------
function water(p, x0, z0, rng) {
  const y = GROUND.water, at = () => [x0 + 2 + rng() * 12, z0 + 2 + rng() * 12];
  p.flat(x0 + 8, z0 + 8, y, TILE, TILE, rng() < 0.5 ? 0x1d383c : 0x1b343a);
  // Wellen
  for (let i = 0; i < 46; i++) {
    const x = x0 + rng() * 15, z = z0 + rng() * 16, l = 0.3 + rng() * 1.1, c = rng() < 0.25 ? 0x6a9a9c : 0x35595e;
    p.line([x, y + 0.03, z], [x + l / 2, y + 0.03, z + 0.09], c); p.line([x + l / 2, y + 0.03, z + 0.09], [x + l, y + 0.03, z], c);
  }
  const foam = (x, z, r) => { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, b = a + 0.45; p.line([x + Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + 0.04, z + Math.sin(b) * r], 0x78a5a6); } };
  // Geborstene Betonpfeiler mit Armierung
  for (let n = 2 + (rng() * 3 | 0); n > 0; n--) {
    const [x, z] = at(), s = 1 + rng() * 1.4, h = 0.8 + rng() * 1.8;
    p.box(x, y + h / 2 - 0.2, z, s, h, s * (0.7 + rng() * 0.6), 0x747772, { turn: rng() * 3, tilt: (rng() - 0.5) * 0.7, roll: (rng() - 0.5) * 0.5, jitter: 0.35, rng });
    for (let k = 0; k < 2; k++) {
      const bx = x + (rng() - 0.5) * s * 0.7, bz = z + (rng() - 0.5) * s * 0.7;
      p.tube([bx, y + h - 0.4, bz], [bx + (rng() - 0.5) * 0.7, y + h + 0.3 + rng() * 0.4, bz + (rng() - 0.5) * 0.7], 0.045, 0x6b4033, 4, false);
    }
    foam(x, z, s * 0.85);
  }
  // Rostige Träger, schräg aus dem Wasser
  for (let n = 1 + (rng() * 3 | 0); n > 0; n--) {
    const [x, z] = at(), len = 3.5 + rng() * 3, turn = rng() * 6.28, tilt = 0.15 + rng() * 0.35;
    const o = { turn, tilt };
    p.box(x, y + 0.5, z, len, 0.1, 0.5, 0x6e3f2b, o); p.box(x, y + 0.25, z, len, 0.45, 0.1, 0x5a3324, o); p.box(x, y + 0.02, z, len, 0.1, 0.5, 0x6e3f2b, o);
  }
  // Versunkener Container
  if (rng() < 0.45) {
    const [x, z] = at(), turn = rng() * 3, tilt = (rng() - 0.5) * 0.3, o = { turn, tilt, roll: (rng() - 0.5) * 0.25 };
    p.box(x, y + 0.25, z, 4.6, 1.7, 2.1, 0x7a4a34, o);
    for (let i = -6; i <= 6; i++) p.box(x + Math.cos(turn) * i * 0.34, y + 0.25 + Math.sin(tilt) * i * 0.34, z - Math.sin(turn) * i * 0.34, 0.14, 1.55, 2.2, 0x5f3a2b, { ...o, ink: false });
    foam(x, z, 2.7);
  }
  // Holzpfähle
  if (rng() < 0.6) {
    const [x, z] = at();
    for (let i = 0; i < 4; i++) {
      const px = x + i * 0.9 + rng() * 0.3, pz = z + rng() * 0.6, h = 0.5 + rng() * 1.3;
      p.tube([px, y - 0.3, pz], [px + (rng() - 0.5) * 0.2, y + h, pz], 0.24, 0x6d5138, 8); foam(px, pz, 0.42);
    }
  }
  for (let i = 0; i < 9; i++) p.box(x0 + rng() * 16, y + 0.05, z0 + rng() * 16, 0.2 + rng() * 0.5, 0.1, 0.1 + rng() * 0.25, rng() < 0.5 ? 0x4d3b2b : 0x55585a, { turn: rng() * 3, ink: false });
}

// Schuttkegel aus verbeulten Brocken
function heap(p, x, y, z, r, rng) {
  for (let i = 0; i < r * 14; i++) {
    const a = rng() * 6.28, d = Math.sqrt(rng()) * r, s = 0.22 + rng() * 0.55;
    p.box(x + Math.cos(a) * d, y + (1 - d / r) * r * 0.55 + s * 0.15, z + Math.sin(a) * d, s, s * 0.6, s * 0.85,
      [0x6f6c66, 0x5b5853, 0x807b72, 0x66503f][rng() * 4 | 0], { turn: rng() * 3, tilt: rng() - 0.5, roll: rng() - 0.5, jitter: 0.6, rng, ink: i % 3 === 0 });
  }
}

function car(p, x, y, z, turn, rng) {
  const c = [0x5a3a2c, 0x3f4650, 0x4a3b33, 0x555048][rng() * 4 | 0], cos = Math.cos(turn), sin = Math.sin(turn);
  const at = (l, s) => [x + cos * l + sin * s, z - sin * l + cos * s];
  p.box(x, y + 0.55, z, 2.9, 0.5, 1.35, c, { turn, jitter: 0.08, rng });
  const [cx, cz] = at(-0.25, 0); p.box(cx, y + 1.02, cz, 1.45, 0.48, 1.22, c, { turn, jitter: 0.2, rng });
  p.box(cx, y + 1.05, cz, 1.18, 0.3, 1.3, 0x15171b, { turn, ink: false });
  [[0.95, 0.7], [-0.95, 0.7], [0.95, -0.7], [-0.95, -0.7]].forEach(([l, s]) => {
    const [ax, az] = at(l, s - 0.14), [bx, bz] = at(l, s + 0.14);
    p.tube([ax, y + 0.33, az], [bx, y + 0.33, bz], 0.33, 0x17171a, 8);
  });
}

function city(p, x0, z0, rng, tx) {
  const y = GROUND.city, road = ((tx % 3) + 3) % 3 === 0;
  p.flat(x0 + 8, z0 + 8, y, TILE, TILE, 0x3a3937);
  if (road) {
    p.flat(x0 + 8, z0 + 8, y + 0.02, 7, TILE, 0x2b2c2f);
    for (let i = 0; i < 5; i++) if (rng() < 0.85) p.flat(x0 + 8, z0 + 1.6 + i * 3.2, y + 0.04, 0.2, 1.6, 0xa9a596);
    [-3.9, 3.9].forEach(dx => { for (let i = 0; i < 4; i++) p.box(x0 + 8 + dx, y + 0.12, z0 + 2 + i * 4, 0.7, 0.24, 3.8, 0x6b6963, { turn: (rng() - 0.5) * 0.08 }); });
    for (let n = rng() * 2.4 | 0; n > 0; n--) car(p, x0 + 6 + rng() * 4, y, z0 + 2 + rng() * 12, rng() * 6.28, rng);
  }
  // Ausgebrannte Häuserzeilen beiderseits der Straße
  const lots = road ? [[0.4, 3.6], [12.4, 3.2]] : [[1, 6.5], [9, 6]];
  lots.forEach(([lx, w]) => {
    for (let j = 0; j < 2; j++) {
      if (rng() < 0.2) continue;
      const bx = x0 + lx, bz = z0 + 0.8 + j * 8, d = 5 + rng() * 1.8, h = 1.4 + rng() * 1.9;
      const c = [0x67615a, 0x6d5548, 0x595d62][rng() * 3 | 0];
      p.flat(bx + w / 2, bz + d / 2, y + 0.03, w, d, 0x24211f);
      // Nord- und Westwand mit Fensterlöchern
      const wall = (ax, az, len, alongX) => {
        const n = Math.max(2, Math.round(len / 1.3)), step = len / n;
        for (let i = 0; i <= n; i++) {
          const top = h * (0.45 + rng() * 0.75);
          p.box(alongX ? ax + i * step : ax, y + top / 2, alongX ? az : az + i * step, 0.45, top, 0.45, c, { jitter: 0.12, rng });
        }
        for (let i = 0; i < n; i++) {
          const mx = alongX ? ax + (i + 0.5) * step : ax, mz = alongX ? az : az + (i + 0.5) * step;
          p.box(mx, y + 0.4, mz, alongX ? step : 0.34, 0.8, alongX ? 0.34 : step, c, { ink: false });
          if (rng() < 0.55) p.box(mx, y + Math.min(h, 1.9), mz, alongX ? step : 0.34, 0.32, alongX ? 0.34 : step, c, { tilt: alongX ? (rng() - 0.5) * 0.2 : 0 });
        }
      };
      wall(bx, bz, w, true); wall(bx, bz, d, false);
      if (rng() < 0.6) wall(bx + w, bz + d * 0.4, d * 0.6, false);
      // Eingestürzte Decke und Schutt
      p.box(bx + w * 0.55, y + 0.55, bz + d * 0.5, w * 0.55, 0.2, d * 0.45, 0x77736b, { turn: rng() * 0.5, tilt: (rng() - 0.5) * 0.55, roll: (rng() - 0.5) * 0.5, jitter: 0.25, rng });
      heap(p, bx + rng() * w, y, bz + d * (0.6 + rng() * 0.4), 0.9 + rng(), rng);
    }
  });
  if (rng() < 0.7) heap(p, x0 + 4 + rng() * 8, y, z0 + 4 + rng() * 8, 0.9 + rng() * 0.8, rng);
  for (let i = 0; i < 50; i++) p.box(x0 + rng() * 16, y + 0.08, z0 + rng() * 16, 0.12 + rng() * 0.3, 0.14, 0.12 + rng() * 0.3, 0x6a675f, { turn: rng() * 3, ink: false });
  for (let i = 0; i < 4; i++) p.vein(x0 + 2 + rng() * 12, z0 + 2 + rng() * 12, y + 0.07, i % 2 ? 0x4fd0f0 : 0xff8c32, rng);
}

function pipes(p, x0, z0, rng, tx, tz) {
  const y = GROUND.pipes;
  p.flat(x0 + 8, z0 + 8, y, TILE, TILE, 0x1b1d21);
  for (let i = 0; i < 8; i++) p.box(x0 + rng() * 16, y + 0.4, z0 + rng() * 16, 1 + rng() * 3, 0.8 + rng() * 0.8, 1 + rng() * 3, rng() < 0.5 ? 0x34373e : 0x2c2f35, { turn: (rng() - 0.5) * 0.2 });
  // Leitungen laufen auf festen Bahnen und setzen sich in der Nachbarkachel fort
  const rust = [0x6b4a3c, 0x565b63, 0x74503a, 0x4a5058];
  [[2.4, 1.5, 0.52], [3.7, 1.9, 0.3], [12.6, 1.2, 0.42]].forEach(([at, h, r], i) => {
    const c = rust[(((tx + i) % 4) + 4) % 4], x = x0 + at;
    p.tube([x, y + h, z0], [x, y + h, z0 + TILE], r, c);
    for (let k = 2; k < TILE; k += 5) {
      p.tube([x, y + h, z0 + k], [x, y + h, z0 + k + 0.28], r * 1.3, 0x3a3533);
      p.box(x, y + h / 2 - r / 2, z0 + k + 0.14, 0.18, h - r, 0.18, 0x3c3b3d);
    }
  });
  [[5.5, 2.4, 0.38], [11, 0.9, 0.6]].forEach(([at, h, r], i) => {
    const c = rust[(((tz + i + 1) % 4) + 4) % 4], z = z0 + at;
    p.tube([x0, y + h, z], [x0 + TILE, y + h, z], r, c);
    for (let k = 3; k < TILE; k += 6) p.tube([x0 + k, y + h, z], [x0 + k + 0.28, y + h, z], r * 1.3, 0x3a3533);
  });
  // Laufsteg aus Gitterrost mit Geländer
  if (rng() < 0.75) {
    const z = z0 + 8 + rng() * 4, gy = y + 3, x = x0 + 1 + rng() * 3, len = 8 + rng() * 4;
    for (let k = 0; k < len; k += 0.34) p.box(x + k, gy, z, 0.09, 0.08, 2, 0x6c6459, { ink: false });
    for (let k = -1; k <= 1; k += 0.5) p.box(x + len / 2, gy - 0.05, z + k, len, 0.08, 0.06, 0x5a544c, { ink: false });
    [-1.05, 1.05].forEach(s => {
      p.box(x + len / 2, gy, z + s, len, 0.2, 0.14, 0x84603f);
      p.box(x + len / 2, gy + 0.8, z + s, len, 0.08, 0.08, 0x84603f);
      for (let k = 0; k <= len; k += 1.6) p.box(x + k, gy + 0.4, z + s, 0.08, 0.8, 0.08, 0x84603f, { ink: false });
    });
    for (let k = 1; k < len; k += 3.5) p.box(x + k, (y + gy) / 2, z, 0.22, gy - y, 0.22, 0x3d3b3a);
  }
  // Fachwerkträger
  if (rng() < 0.7) {
    const x = x0 + 7 + rng() * 2.5, gy = y + 3.4;
    [-0.7, 0.7].forEach(s => p.box(x + s, gy, z0 + 8, 0.22, 0.28, TILE, 0x6d4634));
    for (let k = 0; k < TILE; k += 1.6) p.box(x, gy, z0 + k + 0.8, 1.8, 0.14, 0.14, 0x5b3b2d, { turn: (Math.floor(k / 1.6) % 2 ? 1 : -1) * 0.72, ink: false });
  }
  if (rng() < 0.5) {
    const x = x0 + 3 + rng() * 10, z = z0 + 3 + rng() * 10;
    p.tube([x, y, z], [x, y + 2.6, z], 1.2, 0x5a524b, 12);
    p.tube([x, y + 2.6, z], [x, y + 2.85, z], 1.35, 0x6e4d39, 12);
  }
  for (let i = 0; i < 3; i++) p.vein(x0 + 1 + rng() * 14, z0 + 1 + rng() * 14, y + 0.86 + rng() * 0.4, 0x45d6ee, rng, 8);
  if (rng() < 0.5) p.vein(x0 + 4 + rng() * 8, z0 + 4 + rng() * 8, y + 0.1, 0xff8c32, rng, 5);
}

const BUILD = { water, city, pipes };
const hash = (tx, tz) => (((tx * 73856093) ^ (tz * 19349663)) >>> 0) + 7;

export function tileData(biome, tx, tz) {
  const p = painter();
  BUILD[biome](p, tx * TILE, tz * TILE, mulberry32(hash(tx, tz)), tx, tz);
  return p.out;
}

// ---------- Kacheln um die Figur ----------
let root = null, mats = null, biomeAt = () => 'water';
const tiles = new Map();

export function createOutskirts(parent) {
  const THREE = window.THREE;
  root = new THREE.Group(); parent.add(root);
  mats = {
    body: toon({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    line: new THREE.LineBasicMaterial({ vertexColors: true })
  };
}

function makeTile(biome, tx, tz) {
  const THREE = window.THREE, d = tileData(biome, tx, tz), group = new THREE.Group();
  const geo = attrs => {
    const g = new THREE.BufferGeometry();
    Object.entries(attrs).forEach(([name, list]) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3)));
    return g;
  };
  group.add(new THREE.Mesh(geo({ position: d.pos, normal: d.nor, color: d.col }), mats.body));
  if (d.glowPos.length) group.add(new THREE.Mesh(geo({ position: d.glowPos, color: d.glowCol }), mats.glow));
  if (d.linePos.length) group.add(new THREE.LineSegments(geo({ position: d.linePos, color: d.lineCol }), mats.line));
  return group;
}

function drop(key) {
  const t = tiles.get(key);
  root.remove(t.group);
  (t.group.children || []).forEach(o => o.geometry && o.geometry.dispose());
  tiles.delete(key);
}

// pick(x, z) liefert die Landschaft an einer Stelle
export function setBiomeSource(pick) { biomeAt = pick; }

export function updateOutskirts(x, z) {
  if (!root) return;
  const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE), want = new Map();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 1; j++) {
    const tx = cx + i, tz = cz + j;
    want.set(tx + ',' + tz, [tx, tz, biomeAt((tx + 0.5) * TILE, (tz + 0.5) * TILE)]);
  }
  [...tiles.keys()].forEach(key => { if (!want.has(key) || want.get(key)[2] !== tiles.get(key).biome) drop(key); });
  // Nach einem Neustart alles auf einmal, unterwegs höchstens zwei Kacheln je Bild
  let budget = tiles.size ? 2 : 99;
  want.forEach(([tx, tz, biome], key) => {
    if (tiles.has(key) || budget-- <= 0) return;
    const group = makeTile(biome, tx, tz);
    root.add(group); tiles.set(key, { group, biome });
  });
}

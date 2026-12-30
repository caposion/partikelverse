/* Haare, Brauen und Bart als erzeugte Geometrie. Alles wird am echten Kopf vermessen,
   darum passt jede Frisur auch auf einen anderen Grundkörper. Ergebnis: { pos, idx } */
const CENTER = [0, 1.635, -0.012];
const AZ = 72, EL = 48;

export const HAIR_STYLES = [['glatze', 'Glatze'], ['stoppeln', 'Stoppeln'], ['kurz', 'Kurz'], ['stachel', 'Stacheln'], ['irokese', 'Irokese'],
  ['bob', 'Bob'], ['lang', 'Lang'], ['zopf', 'Pferdeschwanz'], ['dutt', 'Dutt'], ['locken', 'Locken']];
export const BEARD_STYLES = [['ohne', 'Ohne'], ['stoppeln', 'Stoppeln'], ['voll', 'Vollbart'], ['kinn', 'Kinnbart']];

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => mul(a, 1 / (len(a) || 1));
const dirOf = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
const anglesOf = v => [Math.atan2(v[0], v[2]), Math.asin(Math.max(-1, Math.min(1, v[1] / (len(v) || 1))))];

function rayTri(o, d, a, b, c) {
  const e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return -1;
  const t = sub(o, a), u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det;
  if (u < -1e-4 || u > 1.0001) return -1;
  const q = cross(t, e1), v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
  if (v < -1e-4 || u + v > 1.0001) return -1;
  return (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
}

// Abstand der Kopfoberfläche von der Kopfmitte in jeder Richtung: skull = Schädel, outer = inkl. Ohren
export function measureHead(pos, idx) {
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    const p = [0, 1, 2].map(k => [pos[idx[i + k] * 3], pos[idx[i + k] * 3 + 1], pos[idx[i + k] * 3 + 2]]);
    if (p.some(v => v[1] > 1.47 && Math.abs(v[0]) < 0.14)) tris.push(p);
  }
  const skull = [], outer = [];
  for (let j = 0; j <= EL; j++) for (let i = 0; i < AZ; i++) {
    const d = dirOf(i / AZ * Math.PI * 2 - Math.PI, j / EL * Math.PI - Math.PI / 2);
    let near = 9, far = 0;
    for (const [a, b, c] of tris) {
      const t = rayTri(CENTER, d, a, b, c);
      if (t > 0.02 && t < 0.2) { near = Math.min(near, t); if (t < 0.14) far = Math.max(far, t); }
    }
    skull.push(near < 9 ? near : 0.09); outer.push(far || 0.09);
  }
  const look = table => (az, el) => {
    const fi = ((az + Math.PI) / (Math.PI * 2) * AZ % AZ + AZ) % AZ, fj = Math.max(0, Math.min(EL - 0.001, (el + Math.PI / 2) / Math.PI * EL));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, g = (a, b) => table[b * AZ + a % AZ];
    return g(i, j) * (1 - u) * (1 - v) + g(i + 1, j) * u * (1 - v) + g(i, j + 1) * (1 - u) * v + g(i + 1, j + 1) * u * v;
  };
  return { skull: look(skull), outer: look(outer) };
}

const builder = () => ({ pos: [], idx: [] });
function quadGrid(m, rows, closed) {
  const w = rows[0].length, base = m.pos.length / 3;
  rows.forEach(r => r.forEach(p => m.pos.push(...p)));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < (closed ? w : w - 1); i++) {
    const a = base + j * w + i, b = base + j * w + (i + 1) % w, c = a + w, d = b + w;
    m.idx.push(a, c, b, b, c, d);
  }
}

const point = (head, az, el, lift, table = 'skull') => add(CENTER, mul(dirOf(az, el), head[table](az, el) + lift));

// Höhe des Haaransatzes rundum (az 0 = Stirn, ±PI = Nacken)
function hairline(az) {
  const pts = [[0, 1.702], [0.55, 1.697], [0.9, 1.672], [1.15, 1.640], [1.35, 1.662], [1.8, 1.662], [2.15, 1.605], [2.6, 1.578], [Math.PI, 1.570]];
  const a = Math.abs(az);
  for (let i = 1; i < pts.length; i++) if (a <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (a - x0) / (x1 - x0);
  }
  return 1.570;
}
function elevationAt(head, az, y) {
  let lo = -1.3, hi = 1.55;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (point(head, az, mid, 0)[1] < y) lo = mid; else hi = mid; }
  return lo;
}

// Anliegende Haarkappe
function cap(m, head, thick, keep = () => 1, wave = 0) {
  const rows = [], N = 64, R = 18;
  for (let j = 0; j <= R; j++) {
    const row = [];
    for (let i = 0; i < N; i++) {
      const az = i / N * Math.PI * 2 - Math.PI, low = elevationAt(head, az, hairline(az)), t = j / R;
      const el = Math.PI / 2 - (Math.PI / 2 - low) * t;
      const edge = Math.min(1, (1 - t) * 5);
      const th = (0.0015 + (thick + wave * Math.sin(az * 14) * Math.sin(t * 9)) * edge) * keep(az, t) - (keep(az, t) < 0.05 ? 0.004 : 0);
      row.push(point(head, az, el, th));
    }
    rows.push(row);
  }
  quadGrid(m, rows, true);
}

// Eine Strähne: folgt einer Richtung, fällt mit der Schwerkraft, bleibt außerhalb von Kopf und Rücken
function lock(m, head, o) {
  const N = o.seg || 8, path = [o.from];
  let dir = norm(o.dir), p = o.from;
  for (let i = 1; i <= N; i++) {
    dir = norm(add(dir, [0, -(o.gravity || 0), 0]));
    p = add(p, mul(dir, o.length / N));
    const v = sub(p, CENTER), [az, el] = anglesOf(v), min = head.outer(az, el) + (o.lift ?? 0.008);
    if (p[1] > 1.54 && len(v) < min) p = add(CENTER, mul(norm(v), min));
    if (p[1] <= 1.52) {
      const back = p[1] > 1.50 ? -0.112 : -0.135;
      if (p[2] < -0.03) p = [p[0], p[1], Math.min(p[2], back)];
      else if (Math.abs(p[0]) < 0.085) p = [p[0] + Math.sign(p[0]) * Math.min(0.012, 0.085 - Math.abs(p[0])), p[1], p[2]];
    }
    path.push(p);
  }
  const rows = path.map((q, i) => {
    const t = i / N, fwd = norm(sub(path[Math.min(N, i + 1)], path[Math.max(0, i - 1)]));
    let out = norm(sub(q, CENTER));
    let side = norm(cross(fwd, out)); if (!len(side)) side = [1, 0, 0];
    out = norm(cross(side, fwd));
    const w = o.width * Math.max(0.03, (1 - Math.pow(t, o.taper || 2.2))) * (0.75 + 0.25 * Math.min(1, t * 4));
    const h = w * (o.flat || 0.4);
    return [add(q, mul(side, w)), add(q, mul(out, h)), add(q, mul(side, -w)), add(q, mul(out, -h * 0.5))];
  });
  quadGrid(m, rows, true);
}

function ball(m, center, r, sq = 1, N = 12) {
  const rows = [];
  for (let j = 0; j <= N / 2 + 2; j++) {
    const el = Math.PI / 2 - j / (N / 2 + 2) * Math.PI, row = [];
    for (let i = 0; i < N; i++) row.push(add(center, mul(dirOf(-i / N * Math.PI * 2, el), r * (1 + 0.08 * Math.sin(i * 2.3 + j * 1.7)))).map((v, k) => k === 1 ? center[1] + (v - center[1]) * sq : v));
    rows.push(row);
  }
  quadGrid(m, rows, true);
}

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Gleichmäßig verteilte Wurzeln innerhalb des Haaransatzes
function roots(head, count, r, keep = () => true) {
  const out = [];
  for (let i = 0; out.length < count && i < count * 6; i++) {
    const az = ((i * 0.7548776662 + 0.5) % 1) * Math.PI * 2 - Math.PI, t = Math.sqrt((i * 0.5698402909 + 0.5) % 1);
    const low = elevationAt(head, az, hairline(az) + 0.006), el = Math.PI / 2 - (Math.PI / 2 - low) * t;
    if (keep(az, t)) out.push({ az, el, t, p: point(head, az, el, 0.004), n: dirOf(az, el), r: r() });
  }
  return out;
}

export function buildHair(head, style, { length = 1, volume = 1, seed = 7 } = {}) {
  const m = builder(), r = rnd(seed + 11), j = s => (r() - 0.5) * s;
  if (style === 'glatze') return m;
  if (style === 'stoppeln') cap(m, head, 0.0025);
  else if (style === 'kurz') {
    cap(m, head, 0.009 * volume);
    // Nach hinten gekämmt, vorne etwas höher
    for (const q of roots(head, 90, r, (az, t) => t < 0.93)) {
      const front = Math.max(0, Math.cos(q.az)) * (q.t > 0.45 ? 1 : 0.3);
      lock(m, head, { from: q.p, dir: [j(0.25) + q.n[0] * 0.15, 0.25 * front + 0.05, -1], gravity: 0.11, length: (0.055 + front * 0.015) * length,
        width: 0.015 * volume, lift: 0.009 * volume + front * 0.006, seg: 6 });
    }
  } else if (style === 'stachel') {
    cap(m, head, 0.006);
    for (const q of roots(head, 75, r, (az, t) => t < 0.9)) {
      lock(m, head, { from: q.p, dir: add(q.n, [j(0.4), 0.55, -0.15]), length: (0.038 + r() * 0.028) * length, width: 0.015 * volume, flat: 0.8, taper: 1, lift: 0.004, seg: 3 });
    }
  } else if (style === 'irokese') {
    cap(m, head, 0.0025);
    for (let i = 0; i < 17; i++) {
      const u = i / 16, front = u < 0.5;
      const az = front ? 0 : Math.PI, low = elevationAt(head, az, hairline(az) + 0.008);
      const el = front ? low + (Math.PI / 2 - low) * (u * 2) : Math.PI / 2 - (Math.PI / 2 - low) * (u - 0.5) * 2;
      for (const x of [-0.011, 0, 0.011]) {
        const from = add(point(head, az, Math.min(el, 1.55), 0), [x, 0, 0]);
        lock(m, head, { from, dir: add(dirOf(az, el), [x * 3 + j(0.1), front ? 0.25 : 0.9, -0.25]), length: (0.085 - Math.abs(x) * 2.2) * length * (front ? 1 - 0.35 * Math.abs(u - 0.4) : 1.15 - u * 0.75),
          width: 0.014 * volume, flat: 0.9, taper: 1.3, lift: 0.002, seg: 4 });
      }
    }
  } else if (style === 'bob' || style === 'lang') {
    cap(m, head, 0.010 * volume);
    const long = style === 'lang';
    // Zwei Lagen Strähnen vom Scheitel rundum, das Gesicht bleibt frei
    for (const [el, off, lift] of [[1.25, 0, 0.02], [0.85, 0.5, 0.013]]) for (let i = 0; i < 26; i++) {
      const az = (i + off) / 26 * Math.PI * 2 - Math.PI, a = Math.abs(az);
      if (a < 0.62) continue;
      const side = a < 1.5;
      const from = point(head, az, el + j(0.1), 0.006);
      lock(m, head, { from, dir: [Math.sin(az) * 0.9, -0.1, Math.cos(az) * 0.9 - (side ? 0.5 : 0)], gravity: 0.5,
        length: (long ? (side ? 0.21 : 0.29) : 0.155 + (side ? 0 : 0.01)) * length + j(0.02), width: 0.024 * volume, flat: 0.34, taper: 4, lift: lift * volume, seg: 11 });
    }
    // Schräger Pony
    for (let i = 0; i < 9; i++) {
      const az = -0.55 + i * 0.13;
      lock(m, head, { from: point(head, az * 0.7 - 0.15, 1.15, 0.008), dir: [0.55 + j(0.2), 0.05, 0.85], gravity: 0.4, length: 0.085 * length, width: 0.019 * volume, lift: 0.011, seg: 8 });
    }
  } else if (style === 'zopf' || style === 'dutt') {
    cap(m, head, 0.008 * volume);
    const knot = style === 'zopf' ? point(head, Math.PI, 0.35, 0.022) : point(head, Math.PI, 0.85, 0.02);
    for (const q of roots(head, 70, r, (az, t) => t > 0.35)) {
      const d = sub(knot, q.p);
      lock(m, head, { from: q.p, dir: add(norm(d), mul(q.n, 0.35)), length: Math.min(0.15, len(d)), width: 0.014 * volume, lift: 0.01, seg: 7, taper: 5 });
    }
    if (style === 'dutt') ball(m, add(knot, [0, 0.012, -0.012]), 0.044 * volume, 0.85);
    else {
      ball(m, knot, 0.024 * volume);
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        lock(m, head, { from: add(knot, [Math.cos(a) * 0.014, Math.sin(a) * 0.012, -0.008]), dir: [Math.cos(a) * 0.22, Math.sin(a) * 0.18, -0.9], gravity: 0.38,
          length: (0.23 + j(0.05)) * length, width: 0.019 * volume, flat: 0.55, seg: 11, taper: 3 });
      }
    }
  } else if (style === 'locken') {
    cap(m, head, 0.012 * volume, () => 1, 0.003);
    for (const q of roots(head, 110, r, (az, t) => t < 0.95)) ball(m, add(q.p, mul(q.n, 0.014 * volume * length)), (0.017 + q.r * 0.007) * volume, 1, 8);
  }
  return m;
}

// Offene Augen: Augapfelfläche, Iris, Pupille und Lidstrich, flach auf das Gesicht gesetzt
export function buildEyes(head) {
  const white = builder(), iris = builder(), dark = builder();
  for (const s of [-1, 1]) {
    const az = s * 0.325, el = elevationAt(head, az, 1.6235);
    const mid = point(head, az, el, 0.0042), out = dirOf(s * 0.16, 0.04);
    const right = norm(cross([0, 1, 0], out)), up = norm(cross(out, right));
    const at = (x, y, z) => add(mid, add(mul(right, x), add(mul(up, y), mul(out, z))));
    const disc = (m, cx, rx, ry, depth, bulge) => {
      const N = 16, rows = [[], []];
      for (let i = 0; i < N; i++) {
        const a = i / N * Math.PI * 2;
        rows[0].push(at(cx, 0, depth + bulge));
        rows[1].push(at(cx + Math.cos(a) * rx, Math.sin(a) * ry, depth));
      }
      quadGrid(m, rows, true);
    };
    disc(white, 0, 0.0128, 0.0066, 0, 0.0016);
    disc(iris, 0, 0.0052, 0.0058, 0.0019, 0.0004);
    disc(dark, 0, 0.0025, 0.0028, 0.0026, 0.0003);
    disc(white, -0.0018, 0.0012, 0.0012, 0.0032, 0.0001);
    const lid = [[-1, -0.1], [-0.55, 0.85], [0, 1.08], [0.55, 0.85], [1, -0.05]].map(([x, y]) => [x * 0.014, y * 0.0068]);
    quadGrid(dark, [lid.map(([x, y]) => at(x, y + 0.0022, 0.0018)), lid.map(([x, y]) => at(x, y - 0.0002, 0.0022))], false);
  }
  return { white, iris, dark };
}

export function buildBrows(head, thick = 1) {
  const m = builder();
  for (const s of [-1, 1]) {
    const pts = [[0.09, 1.641, 0.0042], [0.22, 1.646, 0.0048], [0.36, 1.647, 0.004], [0.5, 1.642, 0.0015]];
    const rows = pts.map(([az, y, w]) => {
      const el = elevationAt(head, s * az, y), c = point(head, s * az, el, 0.003);
      return [[c[0], c[1] + w * thick, c[2] - 0.001], add(c, mul(dirOf(s * az, el), 0.003)), [c[0], c[1] - w * thick, c[2] - 0.001], add(c, mul(dirOf(s * az, el), -0.003))];
    });
    quadGrid(m, s > 0 ? rows : rows.slice().reverse(), true);
  }
  return m;
}

// Striche auf der Haut: jede Linie ist eine Liste aus [Winkel, Höhe, halbe Breite]
export function buildStripes(head, lines, lift = 0.0046) {
  const m = builder();
  for (const line of lines) {
    const pts = [];
    for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < 8; k++) pts.push(line[i].map((v, n) => v + (line[i + 1][n] - v) * k / 8));
    pts.push(line[line.length - 1]);
    const rows = [1, -1].map(side => pts.map(([az, y, w]) => point(head, az, elevationAt(head, az, y + side * w), lift)));
    // beide Blickrichtungen, die Fläche ist doppelseitig
    quadGrid(m, rows, false);
  }
  return m;
}

export function buildBeard(head, style) {
  const m = builder();
  if (style === 'ohne') return m;
  const full = style === 'voll', stub = style === 'stoppeln', chin = style === 'kinn';
  const width = chin ? 0.42 : 1.35, N = 40, R = 10, rows = [];
  for (let j = 0; j <= R; j++) {
    const row = [];
    for (let i = 0; i <= N; i++) {
      const t = j / R, az = (i / N * 2 - 1) * width * (chin ? 1 - 0.3 * t * t : 1), a = Math.abs(az);
      // obere Kante: unter der Unterlippe, zu den Koteletten hin ansteigend
      const top = a < 0.3 ? 1.553 : a < 0.8 ? 1.553 + (a - 0.3) * 0.068 : 1.587 + (a - 0.8) * 0.085;
      const bottom = 1.522 + Math.max(0, a - 0.5) * 0.045;
      const y = top + (bottom - top) * t;
      const edge = Math.min(1, t * 4, (1 - t) * 4 + 0.25, (1 - Math.abs(i / N * 2 - 1)) * 5);
      const th = 0.0016 + (stub ? 0.0009 : (chin ? 0.012 : 0.01)) * edge * (0.7 + 0.5 * t);
      row.push(point(head, az, elevationAt(head, az, y), th));
    }
    rows.push(row);
  }
  quadGrid(m, rows.map(r => r.slice().reverse()), false);
  if (!stub) { // Schnurrbart
    for (const s of [-1, 1]) lock(m, head, { from: point(head, 0, elevationAt(head, 0, 1.581), 0.004), dir: [s, -0.2, -0.3], gravity: 0.14, length: 0.034, width: 0.0065, lift: 0.004, seg: 5 });
  }
  return m;
}

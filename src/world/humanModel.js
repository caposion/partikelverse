// Grundkörper dekodieren, Statur verformen, Kleidungszonen bestimmen. Reine Geometrie ohne Three.js.
import { BASE_BODY } from '../data/baseBody.js';
import { BASE_BODY_F } from '../data/baseBodyF.js';

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

export function decodeBody(kind) {
  const d = kind === 'f' ? BASE_BODY_F : BASE_BODY;
  return {
    bones: d.bones,
    pos: new Float32Array(bytes(d.pos)),
    nrm: Float32Array.from(new Int8Array(bytes(d.nrm)), v => v / 127),
    idx: new Uint16Array(bytes(d.idx)),
    joints: new Uint8Array(bytes(d.joints)),
    weights: Float32Array.from(new Uint8Array(bytes(d.weights)), v => v / 255)
  };
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const isArm = n => /Arm|Hand/.test(n), isLeg = n => /Leg|Foot|Toe/.test(n);

// Anteil jedes Vertex an Arm, Bein, Kopf sowie Lage entlang des Arms (0 = Schulter, 1 = Handgelenk)
export function zones(body) {
  const { bones, joints, weights, pos } = body, n = pos.length / 3;
  const find = name => bones.find(b => b.n === name).pos;
  const out = { arm: new Float32Array(n), leg: new Float32Array(n), armT: new Float32Array(n), side: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    const side = pos[i * 3] >= 0 ? 'Left' : 'Right';
    for (let k = 0; k < 4; k++) {
      const name = bones[joints[i * 4 + k]].n, w = weights[i * 4 + k];
      if (isArm(name)) out.arm[i] += w;
      if (isLeg(name)) out.leg[i] += w;
    }
    const a = find(side + 'Arm'), h = find(side + 'Hand');
    const d = [h[0] - a[0], h[1] - a[1], h[2] - a[2]], len = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    out.armT[i] = ((pos[i * 3] - a[0]) * d[0] + (pos[i * 3 + 1] - a[1]) * d[1] + (pos[i * 3 + 2] - a[2]) * d[2]) / len;
    out.side[i] = side === 'Left' ? 1 : -1;
  }
  return out;
}

/* Statur: alle Werte 1 = Original.
   shoulders, chest, waist, hips = Breite des Rumpfs, arms und legs = Umfang der Gliedmaßen. */
export function shapeBody(body, z, s) {
  const { pos, bones } = body, out = new Float32Array(pos);
  const find = name => bones.find(b => b.n === name).pos;
  const shoulderShift = (s.shoulders - 1) * 0.17;
  for (let i = 0; i < pos.length / 3; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], d = pos[i * 3 + 2];
    const side = z.side[i], name = side > 0 ? 'Left' : 'Right';
    const arm = z.arm[i], leg = z.leg[i], torso = Math.max(0, 1 - arm - leg) * (1 - smooth(1.47, 1.55, y));

    // Rumpf: weiche Übergänge zwischen Hüfte, Taille, Brust und Schultern
    const f = y < 1.1 ? s.hips + (s.waist - s.hips) * smooth(0.98, 1.1, y)
      : y < 1.28 ? s.waist + (s.chest - s.waist) * smooth(1.12, 1.28, y)
      : s.chest + (s.shoulders - s.chest) * smooth(1.33, 1.45, y);
    x += x * (f - 1) * torso;
    d += (d + 0.02) * (f - 1) * 0.6 * torso;

    if (arm > 0) {
      const a = find(name + 'Arm'), h = find(name + 'Hand'), t = Math.max(0, Math.min(1, z.armT[i]));
      const c = [a[0] + (h[0] - a[0]) * t, a[1] + (h[1] - a[1]) * t, a[2] + (h[2] - a[2]) * t];
      const g = (s.arms - 1) * arm * (1 - smooth(0.8, 1.02, z.armT[i])) * smooth(-0.05, 0.2, z.armT[i]);
      x += (pos[i * 3] - c[0]) * g; y += (pos[i * 3 + 1] - c[1]) * g; d += (pos[i * 3 + 2] - c[2]) * g;
      x += side * shoulderShift * arm;
    }
    if (leg > 0) {
      const hip = find(name + 'UpLeg'), foot = find(name + 'Foot');
      const t = Math.max(0, Math.min(1, (hip[1] - y) / (hip[1] - foot[1])));
      const cx = hip[0] + (foot[0] - hip[0]) * t, cz = hip[2] + (foot[2] - hip[2]) * t;
      const g = (s.legs - 1) * leg * smooth(0.08, 0.2, y);
      x += (pos[i * 3] - cx) * g; d += (pos[i * 3 + 2] - cz) * g;
      x += side * (s.hips - 1) * 0.09 * leg;
    }
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = d;
  }
  return out;
}

// Kleidung als Farbzonen. top: 'weste' | 'shirt' | 'langarm' ; pants: 'lang' | 'kurz' ; 'haut' = nichts
export function zoneOf(x, y, arm, leg, armT, o) {
  if (arm > 0.5 && armT > 0.93) return o.gloves ? 'gloves' : 'skin';
  if (y < o.bootH && leg > 0.3) return 'boots';
  const sleeve = o.top === 'langarm' ? 0.93 : o.top === 'shirt' ? 0.34 : -1;
  if (arm > 0.5) return armT < sleeve ? 'top' : 'skin';
  const neck = 1.505 - (Math.abs(x) < 0.05 ? 0.02 : 0);
  if (y > neck) return 'skin';
  if (y > 1.02) return o.top === 'haut' ? 'skin' : 'top';
  if (y > 0.975) return 'belt';
  if (o.pants === 'kurz' && y < 0.6) return 'skin';
  return 'pants';
}

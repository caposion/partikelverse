// Bewegungsabläufe der Spielfigur als reine Zahlen: Zustand rein, Gelenkwinkel raus (ohne Three.js)
const clamp = v => Math.max(0, Math.min(1, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

// Stützpunkte [Zeit 0..1, Werte]; dazwischen weich
function track(keys, p) {
  for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) {
    const [t0, a] = keys[i - 1], [t1, b] = keys[i], u = ease((p - t0) / (t1 - t0));
    return a.map((v, k) => v + (b[k] - v) * u);
  }
  return keys[keys.length - 1][1];
}

/* Kanäle: [x, y, z] je Gelenk. armR/legR = +x-Seite (Waffenarm). hips[3] = Höhenversatz */
export const restPose = () => ({
  hips: [0, 0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0],
  armR: [0, 0, -0.3], armL: [0, 0, 0.27], foreR: [-0.75, 0, 0], foreL: [-0.45, 0, 0],
  legR: [0, 0, 0.02], legL: [0, 0, -0.02], kneeR: [0.04, 0, 0], kneeL: [0.04, 0, 0]
});

// Schlagfolge: [armR.x, armR.y, armR.z, foreR.x, chest.y, spine.x, armL.x]
// Der freie Arm (letzter Wert) bleibt unten am Körper und gleicht nur leicht aus
const REST = [0, 0, -0.3, -0.75, 0, 0, 0];
const light = d => [[0, REST], [0.16, [-0.55, d * 0.8, -0.55, -1.15, d * 0.4, 0, -0.25]],
  [0.4, [-1.25, -d * 0.55, -0.3, -0.25, -d * 0.45, 0.16, 0.2]], [0.62, [-0.9, -d * 0.8, -0.25, -0.4, -d * 0.32, 0.12, 0.15]], [1, REST]];
const HEAVY = [[0, REST], [0.22, [-2.05, 0, -0.3, -1.1, 0.2, -0.18, -0.45]], [0.42, [-0.65, -0.15, -0.2, -0.15, -0.2, 0.42, 0.3]],
  [0.68, [-0.45, -0.2, -0.22, -0.25, -0.22, 0.36, 0.2]], [1, REST]];
// Beim Zielen: Waffe auf Hüfthöhe zurückgenommen, freie Hand unten vorn
const AIM = [0.35, 0.3, -0.42, -1.2, 0.28, 0.04, -0.3];

/* s: { speed, swing (0..1, sonst -1), dir, heavy, charge 0..1, block, glide 0..1, hover, back, dash, stun, time } */
export function targetPose(s, mem, dt) {
  const q = restPose(), t = s.time;
  const w = clamp(s.speed / 4);
  mem.phase = (mem.phase || 0) + dt * s.speed * (s.back ? -1.75 : 1.75);
  const ph = mem.phase, sn = Math.sin(ph), cs = Math.cos(ph), breathe = Math.sin(t * 2.1);

  // Stand: atmen und Gewicht verlagern
  q.chest[0] = breathe * 0.022; q.hips[3] = breathe * 0.006 * (1 - w);
  q.hips[2] = Math.sin(t * 0.9) * 0.022 * (1 - w); q.spine[2] = -q.hips[2];
  q.head[1] = Math.sin(t * 0.55) * 0.12 * (1 - w);
  q.armR[0] = breathe * 0.03; q.armL[0] = -breathe * 0.03;
  q.kneeR[0] = q.kneeL[0] = 0.04 + 0.05 * (1 - w);

  // Laufen: Schritt, Gegenschwung der Arme, Vorlage, Auf und Ab
  q.legR[0] += -sn * 0.72 * w - 0.06 * w; q.legL[0] += sn * 0.72 * w - 0.06 * w;
  q.kneeR[0] += (Math.max(0, cs) * 1.35 + 0.12) * w; q.kneeL[0] += (Math.max(0, -cs) * 1.35 + 0.12) * w;
  q.armR[0] += sn * 0.22 * w; q.armL[0] += -sn * 0.42 * w;
  q.foreR[0] -= 0.15 * w; q.foreL[0] -= (0.35 + Math.max(0, sn) * 0.2) * w;
  q.hips[3] += (Math.abs(cs) * 0.05 - 0.035) * w;
  q.hips[1] = sn * 0.12 * w; q.chest[1] = -sn * 0.22 * w;
  q.spine[0] = (s.back ? -0.07 : 0.17) * w; q.head[0] = (s.back ? 0.02 : -0.1) * w;

  const arms = v => { [q.armR[0], q.armR[1], q.armR[2], q.foreR[0]] = v; q.chest[1] += v[4]; q.spine[0] += v[5]; q.armL[0] = v[6]; q.foreL[0] = -0.95; };

  if (s.block) {
    arms([-0.85, -0.5, -0.18, -1.35, 0, 0.12, -0.8]); q.armL[1] = 0.45; q.foreL[0] = -1.45;
    q.hips[3] -= 0.07; q.legR[0] -= 0.25; q.legL[0] += 0.2; q.kneeR[0] += 0.35; q.kneeL[0] += 0.35;
  }
  if (s.charge > 0.05) {
    // Ausholen, solange der Angriff gehalten wird
    const c = ease(s.charge);
    arms(REST.map((v, i) => v + (AIM[i] - v) * c));
    q.hips[3] -= 0.08 * c; q.legR[0] -= 0.28 * c; q.legL[0] += 0.28 * c; q.kneeR[0] += 0.4 * c; q.kneeL[0] += 0.25 * c;
  }
  if (s.swing >= 0) {
    arms(track(s.heavy ? HEAVY : light(s.dir), s.swing));
    // Ausfallschritt im Moment des Treffers
    const lunge = Math.sin(clamp(s.swing) * Math.PI);
    q.legR[0] -= 0.45 * lunge * (1 - w); q.legL[0] += 0.35 * lunge * (1 - w);
    q.kneeR[0] += 0.55 * lunge; q.hips[3] -= (s.heavy ? 0.14 : 0.07) * lunge;
  }
  if (s.dash) { q.spine[0] = 0.5; q.head[0] = -0.35; q.armL[0] = 0.45; q.legR[0] = -0.85; q.legL[0] = 0.7; q.kneeR[0] = 0.6; q.kneeL[0] = 1.0; }
  if (s.stun) { q.spine[0] = -0.22; q.head[0] = 0.3; q.head[2] = Math.sin(t * 9) * 0.18; q.armR = [0.1, 0, -0.55]; q.armL = [0.1, 0, 0.55]; q.kneeR[0] = q.kneeL[0] = 0.45; }

  // Schwebeflug: aufrecht in der Luft, Beine locker hängend, Arme ruhig leicht abgespreizt
  if (s.glide > 0 && s.hover) {
    const g = ease(s.glide), air = restPose(), bob = Math.sin(t * 3.2);
    air.hips = [0.06, 0, bob * 0.025, bob * 0.03];
    air.spine = [-0.05, 0, 0]; air.chest = [-0.06, 0, 0]; air.head = [0.14, 0, 0];
    air.armR = [0.12, 0, -0.62 - bob * 0.04]; air.armL = [0.05, 0, 0.62 + bob * 0.04]; air.foreR = [-0.55, 0, 0]; air.foreL = [-0.45, 0, 0];
    air.legR = [-0.42 + bob * 0.04, 0, 0.03]; air.legL = [0.1 - bob * 0.04, 0, -0.03]; air.kneeR = [0.95, 0, 0]; air.kneeL = [0.4, 0, 0];
    // Ein Schlag aus der Luft behält seine Armbewegung
    for (const k in q) if (!(s.swing >= 0 && /^(armR|foreR|chest)$/.test(k))) q[k] = q[k].map((v, i) => v + (air[k][i] - v) * g);
  }
  // Gleitflug: Körper liegt in der Luft, Arme angelegt und gespreizt, Beine ziehen nach
  if (s.glide > 0 && !s.hover) {
    const g = ease(s.glide), air = restPose(), flutter = Math.sin(t * 11);
    air.hips = [1.22, 0, Math.sin(t * 3) * 0.08, 0.05 * Math.sin(t * 5)];
    air.spine = [-0.08, 0, 0]; air.chest = [-0.12, 0, 0]; air.head = [-0.85, 0, 0];
    air.armR = [0.55, 0, -0.95 + flutter * 0.05]; air.armL = [0.55, 0, 0.95 - flutter * 0.05]; air.foreR = [-0.2, 0, 0]; air.foreL = [-0.2, 0, 0];
    air.legR = [0.1 + flutter * 0.12, 0, 0.08]; air.legL = [0.1 - flutter * 0.12, 0, -0.08]; air.kneeR = [0.25, 0, 0]; air.kneeL = [0.45, 0, 0];
    for (const k in q) q[k] = q[k].map((v, i) => v + (air[k][i] - v) * g);
  }
  return q;
}

// Gelenke weich nachführen; beim Schlag schneller, damit er nicht schwammig wirkt
export function stepPose(cur, goal, dt, fast) {
  const k = 1 - Math.exp(-dt * (fast ? 38 : 13));
  for (const key in cur) for (let i = 0; i < cur[key].length; i++) cur[key][i] += (goal[key][i] - cur[key][i]) * k;
  return cur;
}

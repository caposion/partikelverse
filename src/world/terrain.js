// Höhenprofil: zwei Laderampen (West/Ost) mit je zwei Schrägen
export const DOCK = { x: 13.6, half: 5, ramp: 9, h: 1.8, on: true };

export function groundY(x, z) {
  if (!DOCK.on || Math.abs(x) <= DOCK.x) return 0;
  const az = Math.abs(z);
  if (az <= DOCK.half) return DOCK.h;
  if (az >= DOCK.ramp) return 0;
  return DOCK.h * (DOCK.ramp - az) / (DOCK.ramp - DOCK.half);
}

export const coverTop = c => c.h * (c.mesh.scale.y || 1);

// Kanten sind für Bodenfiguren Wände; herunterspringen geht immer
export function applyHeight(ent, dt, airborne = false) {
  if (ent.h === undefined) ent.h = 0;
  if (ent.perch) { ent.h = coverTop(ent.perch); ent.px = ent.x; ent.pz = ent.z; return; }
  if (!airborne && groundY(ent.x, ent.z) - ent.h > 0.45) {
    if (groundY(ent.px, ent.z) - ent.h <= 0.45) ent.x = ent.px;
    else if (groundY(ent.x, ent.pz) - ent.h <= 0.45) ent.z = ent.pz;
    else { ent.x = ent.px; ent.z = ent.pz; }
  }
  const g = groundY(ent.x, ent.z);
  ent.h = airborne ? Math.max(ent.h, g) : g > ent.h ? g : Math.max(g, ent.h - 9 * dt);
  ent.px = ent.x; ent.pz = ent.z;
}

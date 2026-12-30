// Angeborene Male und was eine Tätowierung darüber bewirkt: das Mal darunter schweigt
import { state } from '../state.js';
import { zonesToRunMarks } from '../data/dnaEngine.js';
import { weaponKindOf, WEAPON_NAMES } from '../data/weaponKinds.js';

// Werte eines Mals an- (dir 1) oder abschalten (dir -1)
function stats(mods, m, dir) {
  const times = f => (dir > 0 ? f : 1 / f);
  if (m === 'riss') { mods.damageMult += 0.15 * dir; mods.ventMult += 0.15 * dir; mods.kbMult += 0.3 * dir; }
  if (m === 'spiral') { mods.rangeMult += 0.2 * dir; mods.blockMult -= 0.25 * dir; mods.pierce = dir > 0; }
  if (m === 'wabe') { mods.costMult *= times(0.8); mods.constructCost *= times(0.8); mods.blockCost *= times(0.85); mods.stanceDelayAdd += 0.1 * dir; }
  if (m === 'leit') { mods.dashCdMult *= times(0.78); mods.stanceDelayAdd -= 0.2 * dir; mods.hitTaken = dir > 0 ? 1.1 : 1; }
}

// Zonen, wie sie gerade wirken: tätowierte Stellen sind überdeckt
export function liveZones(player) {
  const out = {};
  Object.entries(player.zones || {}).forEach(([z, v]) => {
    const inked = player.ink?.[z === 'torso' ? 'chest' : z];
    out[z] = inked ? { m: 'none', f: false } : v;
  });
  return out;
}

// Gibt true zurück, wenn sich dadurch die Waffenform ändert
export function syncMarks() {
  const p = state.player, ev = state.currentEval;
  if (!p.zones) return false;
  const zones = liveZones(p), next = zonesToRunMarks(zones, ev.raw.gen);
  ['arms', 'chest', 'legs'].forEach(slot => {
    if (next[slot] === p.runMarks[slot]) return;
    stats(p.mods, p.runMarks[slot], -1); stats(p.mods, next[slot], 1);
    p.runMarks[slot] = next[slot];
  });
  // Die Waffenform alter Figuren richtet sich nach allen Malen, auch den schlafenden
  const kind = weaponKindOf(ev.raw, p.allZones ? liveZones({ zones: p.allZones, ink: p.ink }) : zones);
  if (kind === ev.weaponKind) return false;
  ev.weaponKind = kind;
  if (!ev.raw.lmbName) ev.lmbName = WEAPON_NAMES[kind];
  return true;
}

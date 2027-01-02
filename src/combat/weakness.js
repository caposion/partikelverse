// Story: jede Gegnerart hat eine Haltung, mit der man sie am besten besiegt
import { state } from '../state.js';
import { spawnFct } from '../ui/hud.js';

const THREE = window.THREE;
export const STANCE_NAMES = ['KERN', 'BALANCE', 'ÜBERZUG'];
export const STANCE_HEX = [0x38bdf8, 0x34d399, 0xfb923c];
export const STANCE_CSS = ['#38bdf8', '#34d399', '#fb923c'];
// Was die falsche Haltung noch ausrichtet: am Anfang ein Drittel, in jedem Akt weniger. Rohe Gewalt reicht so nicht mehr
const WEAK_BY_ACT = [0.35, 0.28, 0.22, 0.17, 0.14, 0.12], WEAK_DEEP = 0.1, WEAK_BOSS = 0.22;
export function weakDamage(en) {
  const act = Math.floor((state.story?.area || 0) / 5), m = WEAK_BY_ACT[act] ?? WEAK_DEEP;
  return en.type === 'boss' ? Math.max(WEAK_BOSS, m) : m;
}

export function weaknessOf(en) {
  if (en.weakForce !== undefined) return en.weakForce;
  if (en.type === 'boss') return Math.max(0, Math.min(2, Math.floor((1 - en.hp / en.maxHp) * 3))); // Kern, Balance, Überzug
  const turned = en.shift && en.hp < en.maxHp * 0.5 ? 1 : 0; // spätere Gegner stellen sich bei halbem Leben um
  if (en.type === 'fluid') return 1 + turned;        // Schütze
  if (en.type === 'ghost') return 2;                 // Geist
  return en.small ? 2 : turned;                           // Schwarm / Panzer
}

export const isWeakTarget = en => state.gameMode === 'story' && en.type !== 'dummy' && en.type !== 'armorDummy';

// Schadensfaktor in der aktuellen Haltung
export function weakMult(en, stance) {
  if (en.openT > 0) return 1; // parierte Gegner stehen offen
  if (en.type === 'ghost') {
    if (stance === 2) { en.coatT = 4; return 1; }
    return en.coatT > 0 ? 1 : weakDamage(en);
  }
  return stance === weaknessOf(en) ? 1 : weakDamage(en);
}

// Zeichen über dem Kopf: Raute = Kern, Kugel = Balance, Ring = Überzug
export function addBadge(en, y) {
  const shapes = [() => new THREE.OctahedronGeometry(0.3, 0), () => new THREE.SphereGeometry(0.22, 14, 10), () => new THREE.TorusGeometry(0.22, 0.09, 8, 18)];
  en.badges = shapes.map((shape, i) => {
    const m = new THREE.Mesh(shape(), new THREE.MeshBasicMaterial({ color: STANCE_HEX[i] }));
    m.position.set(0, y, 0); m.visible = false; en.model.group.add(m);
    return m;
  });
  en.weakShown = -1;
}

export function updateBadge(en, dt) {
  if (en.openT > 0) en.openT -= dt;
  if (en.coatT > 0) en.coatT -= dt;
  if (en.hintT > 0) en.hintT -= dt;
  if (!en.badges) return;
  const w = weaknessOf(en), open = en.openT > 0 || en.coatT > 0;
  if (w !== en.weakShown) {
    if (en.weakShown >= 0 && en.shift) spawnFct(`JETZT ${STANCE_NAMES[w]}!`, en.x, 3.9, en.z, STANCE_CSS[w], 16);
    en.weakShown = w;
    en.badges.forEach((m, i) => { m.visible = i === w; });
  }
  en.badges[w].rotation.y += dt * 2.5;
  en.badges[w].scale.setScalar(open ? 1.35 : 1);
  en.hpBar.material.color.setHex(open ? 0xffffff : STANCE_HEX[w]);
}

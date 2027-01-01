// Story: jede Gegnerart hat eine Haltung, mit der man sie am besten besiegt
import { state } from '../state.js';

const THREE = window.THREE;
export const STANCE_NAMES = ['KERN', 'BALANCE', 'ÜBERZUG'];
export const STANCE_HEX = [0x38bdf8, 0x34d399, 0xfb923c];
export const STANCE_CSS = ['#38bdf8', '#34d399', '#fb923c'];
export const WEAK_DAMAGE = 0.35; // falsche Haltung trifft nur zu einem Drittel

export function weaknessOf(en) {
  if (en.weakForce !== undefined) return en.weakForce;
  if (en.type === 'boss') return Math.max(0, Math.min(2, Math.floor((1 - en.hp / en.maxHp) * 3))); // Kern, Balance, Überzug
  if (en.type === 'fluid') return 1;                 // Schütze
  if (en.type === 'ghost') return 2;                 // Geist
  return en.small ? 2 : 0;                           // Schwarm / Panzer
}

export const isWeakTarget = en => state.gameMode === 'story' && en.type !== 'dummy' && en.type !== 'armorDummy';

// Schadensfaktor in der aktuellen Haltung
export function weakMult(en, stance) {
  if (en.openT > 0) return 1; // parierte Gegner stehen offen
  if (en.type === 'ghost') {
    if (stance === 2) { en.coatT = 4; return 1; }
    return en.coatT > 0 ? 1 : WEAK_DAMAGE;
  }
  return stance === weaknessOf(en) ? 1 : WEAK_DAMAGE;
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
    en.weakShown = w;
    en.badges.forEach((m, i) => { m.visible = i === w; });
  }
  en.badges[w].rotation.y += dt * 2.5;
  en.badges[w].scale.setScalar(open ? 1.35 : 1);
  en.hpBar.material.color.setHex(open ? 0xffffff : STANCE_HEX[w]);
}

// Tiefe Zonen: Bekannte Bosse kehren mit einer Zusatzregel zurück
import { state } from '../state.js';
import { flat } from '../world/comicStyle.js';
import { spawnFct, showToast } from '../ui/hud.js';
import { dynamicGroup } from '../world/arena3d.js';
import { beyond } from './bossWarden.js';
import { release, heldParticles } from './bosses.js';

const airborne = p => p.dashTimer > 0 || p.glideT > 0 || p.leapT > 0 || (p.h || 0) > 0.6;
const add = mesh => { dynamicGroup.add(mesh); return mesh; };

const RULES = {
  feuer: {
    say: 'Der Boden brennt: bleib nicht stehen.',
    update(en, x, dt, api) {
      const p = state.player;
      if ((x.next -= dt) <= 0) {
        x.next = 4;
        const spots = [[p.x, p.z], [p.x + (Math.random() - 0.5) * 8, p.z + (Math.random() - 0.5) * 8]];
        spots.filter(([a, b]) => !beyond(a, b, 0.5)).forEach(([a, b]) => {
          const m = new window.THREE.Mesh(new window.THREE.CircleGeometry(1.1, 20), flat(0xff5a1f, 0.15));
          m.rotation.x = -Math.PI / 2; m.position.set(a, 0.09, b); add(m);
          x.items.push({ mesh: m, x: a, z: b, warn: 1.1, life: 6 });
        });
      }
      for (let i = x.items.length - 1; i >= 0; i--) {
        const f = x.items[i];
        if (f.warn > 0) { f.warn -= dt; f.mesh.material.opacity = 0.12 + 0.2 * Math.abs(Math.sin(f.warn * 9)); continue; }
        if ((f.life -= dt) <= 0) { dynamicGroup.remove(f.mesh); x.items.splice(i, 1); continue; }
        f.mesh.material.opacity = Math.min(1, f.life) * 0.6;
        if (x.hitCd <= 0 && !airborne(p) && !state.decoy && Math.hypot(p.x - f.x, p.z - f.z) < 1) { x.hitCd = 0.8; api.hit(en.dmg * 0.25, { x: f.x, z: f.z }, true); }
      }
    }
  },
  wellen: {
    say: 'Schleusenwellen: mit Schub darüber.',
    update(en, x, dt, api) {
      const p = state.player;
      if ((x.next -= dt) <= 0) {
        x.next = 6;
        const m = new window.THREE.Mesh(new window.THREE.RingGeometry(0.9, 1, 64), flat(0x67e8f9, 0.9));
        m.rotation.x = -Math.PI / 2; m.position.set(en.x, 0.13, en.z); add(m);
        x.items.push({ mesh: m, x: en.x, z: en.z, r: 1, hit: false });
      }
      for (let i = x.items.length - 1; i >= 0; i--) {
        const w = x.items[i];
        w.r += 8 * dt; w.mesh.scale.set(w.r, w.r, 1); w.mesh.material.opacity = 0.95 - w.r / 20;
        if (!w.hit && !airborne(p) && !state.decoy && Math.abs(Math.hypot(p.x - w.x, p.z - w.z) - w.r) < 0.6) { w.hit = true; api.hit(en.dmg * 0.6, en, true); }
        if (w.r >= 15) { dynamicGroup.remove(w.mesh); x.items.splice(i, 1); }
      }
    }
  },
  diebe: {
    say: 'Partikeldiebe: ein schwerer Schlag holt sie zurück.',
    update(en, x, dt) {
      const p = state.player;
      // Ein schwerer Treffer oder eine Betäubung reißt alles heraus
      if (en.ai === 'stunned' || (en.hp < x.hp - 1 && p.swingHeavy)) release(en, 'ZURÜCKGEHOLT!');
      x.hp = en.hp;
      if ((x.next -= dt) > 0 || en.ai === 'stunned') return;
      x.next = 3.5;
      if (heldParticles() >= p.maxPool * 0.35) return;
      const free = state.motes.filter(m => !m.recall && !m.held && m.t > m.dur && Math.hypot(m.x - en.x, m.z - en.z) < 11);
      if (free.length) { free[0].held = en; spawnFct('GESTOHLEN', en.x, 4.0, en.z, '#c084fc', 14); }
    }
  }
};

export function addRule(en, id) {
  en.extra = { rule: RULES[id], id, next: 3, items: [], hitCd: 0, hp: en.hp };
  showToast(RULES[id].say);
}
export function updateRule(en, dt, api) {
  en.extra.hitCd -= dt;
  en.extra.rule.update(en, en.extra, dt, api);
}
export function removeRule(en) {
  en.extra.items.forEach(o => dynamicGroup.remove(o.mesh));
  en.extra.items = [];
  release(en);
}

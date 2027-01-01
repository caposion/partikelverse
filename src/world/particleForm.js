// Partikel aus der Partikel-Evolution: Talent und Dichte bestimmen die Gestalt, der Zustand das Verhalten.
// Ein Partikel ist nur ein leichter Platzhalter. Gezeichnet werden alle gleichen Gestalten gemeinsam,
// so kosten auch hundert Partikel nur wenige Zeichenbefehle.
import { shapeOf, shapeGeometry } from './particleShapes.js';

const THREE = window.THREE;
const TIER = { low: { size: 1.1, alpha: 0.9 }, mid: { size: 1, alpha: 0.95 }, high: { size: 1.25, alpha: 1 } };

// Jeder dritte Partikel trägt Gestalt und Farbe des zweiten Talents
const talentOf = (ev, i) => (i % 3 === 2 && ev.t2 ? ev.t2 : ev.t1);
export const formOf = (ev, i = 0) => shapeOf(talentOf(ev, i).id, ev.tier);

// Größe und Streckung einer Gestalt für diesen Charakter (gilt auch im Partikel-Fenster)
export function particleScale(ev, i, size = 1) {
  const tier = TIER[ev.tier] || TIER.mid, shape = ev.form, arch = shape ? ev.raw.archetype : null;
  const k = size * tier.size * (shape ? 0.55 + shape.size * 0.45 : 1) * (arch === 'matter' ? 1.15 : arch === 'mind' ? 0.9 : 1);
  const st = [1, shape ? 0.5 + shape.stretch * 0.5 : 1, 1];
  if (arch === 'entropy') st[i % 2] *= 1.3; // unruhig, ausgefranst
  if (arch === 'mind') { st[0] *= 0.8; st[2] *= 0.8; } // fein
  return st.map(s => s * k);
}
export function particleAlpha(ev, i) {
  const tier = TIER[ev.tier] || TIER.mid;
  return tier.alpha * (formOf(ev, i).alpha || 1) * (ev.form && ev.raw.archetype === 'mind' && i % 2 ? 0.7 : 1);
}

// ---------- Gemeinsames Zeichnen ----------
const MAX = 800, LINKS = 90;
let scene = null, queue = [], frame = 0, links = null;
const pools = new Map();

const VERT = `attribute float aTone; attribute vec4 aTint; varying vec4 vTint; varying float vTone;
#include <fog_pars_vertex>
void main() { vTint = aTint; vTone = aTone; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const FRAG = `varying vec4 vTint; varying float vTone;
#include <fog_pars_fragment>
void main() { vec3 c = vTone > 0.0 ? mix(vTint.rgb, vec3(1.0), min(vTone, 1.0)) : vTint.rgb * (1.0 + vTone); gl_FragColor = vec4(c, vTint.a);
#include <fog_fragment>
}`;

function makePool(geometry, soft, max) {
  const geo = geometry.clone(); geo.userData.shared = true;
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  tint.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aTint', tint);
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: !soft, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog) });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.renderOrder = soft ? 2 : 1;
  scene.add(mesh);
  return { mesh, tint, max, n: 0 };
}

function put(pool, e, r, g, b, a) {
  if (pool.n >= pool.max) return;
  pool.mesh.instanceMatrix.array.set(e, pool.n * 16);
  const t = pool.tint.array, o = pool.n * 4;
  t[o] = r; t[o + 1] = g; t[o + 2] = b; t[o + 3] = a;
  pool.n++;
}

function poolFor(form, soft) {
  const key = form + (soft ? '~' : '');
  let pool = pools.get(key);
  if (!pool) pools.set(key, pool = makePool(shapeGeometry(form), soft, MAX));
  return pool;
}

// Dünner Stab zwischen zwei Partikeln: Faden (Geist), Band (Suprafluid) oder Lichtbogen (Plasma)
const tmp = { m: null, e: null };
function link(ax, ay, az, bx, by, bz, w, c, a) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
  if (len < 0.02) return;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let sx = -uz, sz = ux, l = Math.hypot(sx, sz);
  if (l < 0.01) { sx = 1; sz = 0; l = 1; }
  sx /= l; sz /= l;
  const e = tmp.e;
  e[0] = sx * w; e[1] = 0; e[2] = sz * w; e[3] = 0;
  e[4] = dx; e[5] = dy; e[6] = dz; e[7] = 0;
  e[8] = uy * sz * w; e[9] = (uz * sx - ux * sz) * w; e[10] = -uy * sx * w; e[11] = 0;
  e[12] = (ax + bx) / 2; e[13] = (ay + by) / 2; e[14] = (az + bz) / 2; e[15] = 1;
  put(links, e, c.r, c.g, c.b, a);
}

function seen(p) {
  let o = p;
  for (;;) { if (!o.visible) return false; if (!o.parent) return o === scene; o = o.parent; }
}

// Läuft einmal je Bild, kurz bevor die Szene gezeichnet wird
function flush() {
  frame++;
  const t = performance.now() * 0.001, white = { r: 1, g: 1, b: 1 };
  pools.forEach(p => { p.n = 0; }); links.n = 0;
  const beat = Math.sin(t * 6), chain = [];
  queue.forEach(p => {
    if (!seen(p)) return;
    const u = p.userData, c = p.material.color, e = tmp.e, state = u.state;
    let a = p.material.opacity;
    if (a < 0.01) return;
    e.set(p.matrixWorld.elements);
    const soft = u.soft || state === 'plasma', pool = poolFor(u.form, soft);
    if (state === 'kondensat') {
      // Alles schwingt im selben Takt, daneben steht ein blasses Doppelbild
      const k = 1 + beat * 0.16;
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) e[i] *= k;
      put(pool, e, c.r, c.g, c.b, a);
      const side = 0.1 + beat * 0.06;
      e[12] += side; e[13] += 0.05;
      put(poolFor(u.form, true), e, c.r, c.g, c.b, a * 0.28);
      e[12] -= side; e[13] -= 0.05;
    } else if (state === 'plasma') {
      // Glühende Hülle mit weißem Kern, flackert unregelmäßig
      const f = 0.85 + 0.15 * Math.sin(t * 23 + u.nr * 2.4);
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) e[i] *= 1.3 * f;
      put(pool, e, c.r, c.g, c.b, a * 0.5);
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) e[i] *= 0.52;
      put(pool, e, 0.5 + c.r * 0.5, 0.5 + c.g * 0.5, 0.5 + c.b * 0.5, a);
      put(pool, e, 1, 1, 1, a * 0.7);
    } else put(pool, e, c.r, c.g, c.b, a);
    if (u.link && a > 0.15) chain.push(e[12], e[13], e[14], p);
  });
  // Nachbarn verbinden
  for (let i = 0; i + 4 < chain.length && links.n < links.max; i += 4) {
    const p = chain[i + 3], kind = p.userData.link, c = p.material.color, a = Math.min(p.material.opacity, chain[i + 7].material.opacity);
    const ax = chain[i], ay = chain[i + 1], az = chain[i + 2], bx = chain[i + 4], by = chain[i + 5], bz = chain[i + 6];
    const d = Math.hypot(ax - bx, ay - by, az - bz);
    if (kind === 'arc') {
      // Kurze Lichtbögen springen über und sind gleich wieder weg
      if (d > 1.5 || Math.sin(Math.floor(t * 14) * 12.9 + i * 3.7) < 0.35) continue;
      const mx = (ax + bx) / 2 + Math.sin(t * 50 + i) * 0.12, my = (ay + by) / 2 + Math.cos(t * 43 + i) * 0.14, mz = (az + bz) / 2 + Math.sin(t * 37 + i) * 0.12;
      link(ax, ay, az, mx, my, mz, 0.022, white, 0.9); link(mx, my, mz, bx, by, bz, 0.022, c, 0.9);
    } else if (kind === 'band') { if (d < 1.1) link(ax, ay, az, bx, by, bz, 0.075, c, a * 0.75); }
    else if (d < 1.3) link(ax, ay, az, bx, by, bz, 0.016, c, a * 0.6);
  }
  [...pools.values(), links].forEach(p => {
    p.mesh.count = p.n; p.mesh.visible = p.n > 0;
    if (!p.n) return;
    p.mesh.instanceMatrix.updateRange.count = p.n * 16; p.mesh.instanceMatrix.needsUpdate = true;
    p.tint.updateRange.count = p.n * 4; p.tint.needsUpdate = true;
  });
  queue = [];
}

// Einmal beim Aufbau der Szene aufrufen
export function initParticles(target) {
  scene = target; tmp.e = new Float32Array(16);
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), count = g.attributes.position.count;
  const tone = new THREE.BufferAttribute(new Float32Array(Number.isInteger(count) ? count : 36).fill(0.25), 1);
  g.setAttribute('aTone', tone);
  links = makePool(g, true, LINKS * 2);
  scene.onBeforeRender = flush;
}

// Meldet sich selbst, wenn three.js die Szene durchgeht: nur was gerade in der Szene hängt, wird gezeichnet
class Particle extends THREE.Object3D {
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
    if (this.stamp !== frame) { this.stamp = frame; queue.push(this); }
  }
}

const LINK = { Fasrig: 'faden', Suprafluid: 'band', Plasma: 'arc' };

export function makeParticle(ev, i = 0, size = 1) {
  const form = formOf(ev, i), m = new Particle(), [x, y, z] = particleScale(ev, i, size), alpha = particleAlpha(ev, i);
  m.scale.set(x, y, z);
  // Im Kondensat steht alles gleich ausgerichtet
  if (!form.upright && ev.state !== 'kondensat') m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  m.material = { color: new THREE.Color(i % 3 === 2 ? ev.accentHex : ev.colorHex), opacity: alpha, transparent: true };
  Object.assign(m.userData, { alpha, form: form.form, soft: !!form.soft, state: ev.state || null, nr: i, link: LINK[ev.bindType] || (form.link ? 'faden' : null) });
  return m;
}

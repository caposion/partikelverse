// Partikel-Fenster (Evolution und Info-Reiter): dieselben Gestalten wie im Kampf, als kleine Bilder vorgezeichnet
import { formOf, particleScale, particleAlpha } from '../world/particleForm.js';
import { shapeGeometry } from '../world/particleShapes.js';

const TAU = Math.PI * 2, COUNT = 42, SPRITE = 96, REACH = 0.36; // REACH: halbe Kantenlänge des Bildes in Spielmetern
const sprites = new Map();

const rgb = css => { const n = parseInt(css.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

// Gestalt einmal leicht von der Seite zeichnen und als Bild merken
function sprite(form, css) {
  const key = form + css;
  if (sprites.has(key)) return sprites.get(key);
  if (sprites.size > 60) sprites.clear();
  const cv = document.createElement('canvas'); cv.width = cv.height = SPRITE;
  const ctx = cv.getContext('2d'), g = shapeGeometry(form), p = g.attributes.position.array, tone = g.attributes.aTone.array, base = rgb(css);
  const cy = Math.cos(0.45), sy = Math.sin(0.45), cx = Math.cos(0.3), sx = Math.sin(0.3), k = SPRITE / 2 / REACH, tris = [];
  for (let i = 0; i < p.length; i += 9) {
    const pts = []; let depth = 0;
    for (let v = 0; v < 9; v += 3) {
      const x = p[i + v] * cy + p[i + v + 2] * sy, z0 = p[i + v + 2] * cy - p[i + v] * sy, y = p[i + v + 1] * cx - z0 * sx;
      depth += p[i + v + 1] * sx + z0 * cx;
      pts.push(SPRITE / 2 + x * k, SPRITE / 2 - y * k);
    }
    tris.push([depth, pts, tone[i / 3]]);
  }
  tris.sort((a, b) => a[0] - b[0]).forEach(([, q, t]) => {
    const c = base.map(v => Math.round(t > 0 ? v + (255 - v) * Math.min(1, t) : v * (1 + t)));
    ctx.fillStyle = ctx.strokeStyle = `rgb(${c})`; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); ctx.lineTo(q[4], q[5]); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  sprites.set(key, cv);
  return cv;
}

function spawn(ev, i, w, h) {
  const a = Math.random() * TAU, f = formOf(ev, i), speed = 0.35 + Math.random() * 0.8, still = f.upright || ev.state === 'kondensat';
  return {
    i, f, second: i % 3 === 2, x: w / 2 + Math.cos(a) * Math.random() * w * 0.26, y: h / 2 + Math.sin(a) * Math.random() * h * 0.26,
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7, pull: Math.max(-4, Math.min(8, f.grav)) * 0.0018,
    rot: still ? 0 : Math.random() * TAU, spin: still ? 0 : f.spin * 0.006 * (Math.random() < 0.5 ? -1 : 1),
    grow: f.grow > 0 ? f.grow * 0.35 : 0, size: 0.8 + Math.random() * 0.45, life: 0, max: 60 + Math.random() * 70
  };
}

export function createParticleView() {
  let pts = [], next = 0, time = 0;
  const line = (ctx, p, q, width, alpha, color) => { ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); };
  return {
    reset() { pts = []; next = 0; },
    // main: Farbe des ersten Talents, falls sie (vor dem Aha-Moment) noch nicht verraten wird; state ebenso
    draw(cv, ev, main = ev.css1, state = ev.state) {
      const rect = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (rect.width < 20) return;
      const w = rect.width, h = rect.height, W = Math.floor(w * dpr), H = Math.floor(h * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const ctx = cv.getContext('2d'), unit = Math.min(95, h * 0.34);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h); ctx.lineCap = 'round';
      time += 1 / 60;
      while (pts.length < COUNT) pts.push(spawn(ev, next++, w, h));
      const beat = Math.sin(time * 6);

      pts.forEach((p, n) => {
        p.life++;
        if (state === 'supra') {
          // Ein Band, das sich in Schlaufen durch das Fenster zieht
          const u = n / COUNT * TAU + time * 0.5;
          p.x = w / 2 + Math.sin(u * 2) * w * 0.27; p.y = h / 2 + Math.sin(u * 3 + 0.6) * h * 0.33; p.life = p.max / 2;
        } else if (state === 'kondensat') {
          const u = n / COUNT * TAU * 2 + time * 0.5, r = n % 2 ? 1 : 0.58;
          p.x = w / 2 + Math.cos(u) * w * 0.22 * r; p.y = h / 2 + Math.sin(u) * h * 0.34 * r + beat * 9; p.life = p.max / 2;
        } else { p.vy += p.pull; p.x += p.vx; p.y += p.vy; }
        p.rot += p.spin; p.show = Math.max(0, Math.sin(Math.min(1, p.life / p.max) * Math.PI));
      });

      if (state === 'supra') pts.forEach((p, n) => line(ctx, p, pts[(n + 1) % pts.length], unit * 0.13, 0.55, p.second ? ev.css2 : main));
      else if (ev.bindType === 'Fasrig') pts.forEach((p, n) => pts.slice(n + 1, n + 3).forEach(q => { if (Math.hypot(p.x - q.x, p.y - q.y) < 80) line(ctx, p, q, 1, 0.4 * Math.min(p.show, q.show), main); }));
      else if (state === 'plasma') pts.forEach((p, n) => {
        const q = pts[(n + 1) % pts.length], d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d > 110 || Math.sin(Math.floor(time * 14) * 12.9 + n * 3.7) < 0.35) return;
        const mid = { x: (p.x + q.x) / 2 + (Math.random() - 0.5) * 22, y: (p.y + q.y) / 2 + (Math.random() - 0.5) * 22 };
        line(ctx, p, mid, 1.5, 0.9, '#ffffff'); line(ctx, mid, q, 1.5, 0.9, main);
      });

      pts.forEach(p => {
        const [sx, sy] = particleScale(ev, p.i, p.size), k = unit * (1 + p.grow * p.life / p.max) * (state === 'kondensat' ? 1 + beat * 0.16 : 1);
        const half = REACH * k, alpha = p.show * particleAlpha(ev, p.i);
        const stamp = (css, size, a, dx = 0, dy = 0) => {
          ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x + dx, p.y + dy); ctx.rotate(p.rot); ctx.scale(sx * size, sy * size);
          ctx.drawImage(sprite(p.f.form, css), -half, -half, half * 2, half * 2); ctx.restore();
        };
        const css = p.second ? ev.css2 : main;
        if (state === 'plasma') { stamp(css, 1.3, alpha * 0.55); stamp('#ffffff', 0.7, alpha); return; }
        if (state === 'kondensat') stamp(css, 1, alpha * 0.28, 9 + beat * 5, -4);
        stamp(css, 1, alpha);
      });
      pts = pts.filter(p => p.life < p.max);
      ctx.globalAlpha = 1;
    }
  };
}

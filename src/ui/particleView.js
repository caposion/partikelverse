// Partikel-Fenster (Evolution und Info-Reiter): zeigt dieselben Formen wie im Kampf, nur flach gezeichnet
import { FORMS } from '../world/particleForm.js';

const TAU = Math.PI * 2, COUNT = 42;
const TIER = { low: [0.8, 0.7], mid: [1, 0.95], high: [1.35, 1] }; // Größe, Deckkraft wie im Spiel

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fill(); }
function disc(ctx, r) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); }
function ring(ctx, r, width, arc) { ctx.lineWidth = width; ctx.beginPath(); ctx.arc(0, 0, r, 0, arc); ctx.stroke(); }

// Maße aus world/particleForm.js
const DRAW = {
  feuer: ctx => { poly(ctx, [[0, -0.17], [0.1, 0.15], [-0.1, 0.15]]); ctx.beginPath(); ctx.ellipse(0, 0.15, 0.1, 0.03, 0, 0, TAU); ctx.fill(); },
  blitz: ctx => poly(ctx, [[0.02, -0.2], [-0.09, 0.02], [-0.01, 0.01], [-0.05, 0.2], [0.09, -0.04], [0.01, -0.03], [0.07, -0.2]]),
  wasser: ctx => disc(ctx, 0.1),
  metall: ctx => { disc(ctx, 0.13); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-0.05, -0.05, 0.035, 0, TAU); ctx.fill(); },
  silikat: ctx => poly(ctx, [[0, -0.11], [0.11, 0], [0, 0.11], [-0.11, 0]]),
  gewebe: ctx => ring(ctx, 0.12, 0.07, Math.PI * 1.2),
  akustik: ctx => ring(ctx, 0.12, 0.044, TAU),
  kaelte: ctx => poly(ctx, Array.from({ length: 12 }, (_, i) => { const r = i % 2 ? 0.05 : 0.16, a = i / 12 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; })),
  rauch: ctx => disc(ctx, 0.18),
  signal: ctx => ctx.fillRect(-0.018, -0.23, 0.036, 0.46)
};

function spawn(ev, i, w, h) {
  const second = i % 3 === 2, id = (second ? ev.t2 : ev.t1).id, a = Math.random() * TAU, f = FORMS[id] || FORMS.silikat;
  const speed = 0.35 + Math.random() * 0.8;
  return {
    id, second, x: w / 2 + Math.cos(a) * Math.random() * w * 0.26, y: h / 2 + Math.sin(a) * Math.random() * h * 0.26,
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7, pull: Math.max(-4, Math.min(8, f.grav)) * 0.0018,
    rot: f.upright || id === 'wasser' || id === 'metall' ? 0 : Math.random() * TAU, spin: f.spin * 0.006 * (Math.random() < 0.5 ? -1 : 1),
    grow: f.grow > 0 ? f.grow * 0.35 : 0, size: 0.8 + Math.random() * 0.45, i, life: 0, max: 60 + Math.random() * 70
  };
}

export function createParticleView() {
  let pts = [], next = 0;
  return {
    reset() { pts = []; next = 0; },
    // main: Farbe des ersten Talents, falls sie (vor dem Aha-Moment) noch nicht verraten wird
    draw(cv, ev, main = ev.css1) {
      const rect = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (rect.width < 20) return;
      const w = rect.width, h = rect.height, W = Math.floor(w * dpr), H = Math.floor(h * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const ctx = cv.getContext('2d'), [tierSize, tierAlpha] = TIER[ev.tier] || TIER.mid;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h);
      while (pts.length < COUNT) pts.push(spawn(ev, next++, w, h));

      if (ev.bindType === 'Fasrig') {
        ctx.strokeStyle = main; ctx.globalAlpha = 0.3; ctx.lineWidth = 1;
        pts.forEach((p, i) => pts.slice(i + 1, i + 4).forEach(q => {
          if (Math.hypot(p.x - q.x, p.y - q.y) < 78) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }));
      }

      const arch = ev.form ? ev.raw.archetype : null, unit = Math.min(80, h * 0.28);
      const base = unit * tierSize * (ev.form ? ev.form.size : 1) * (arch === 'matter' ? 1.15 : arch === 'mind' ? 0.85 : 1);
      pts.forEach(p => {
        p.life++; p.vy += p.pull; p.x += p.vx; p.y += p.vy; p.rot += p.spin;
        const f = FORMS[p.id] || FORMS.silikat, k = p.life / p.max, s = base * p.size * (1 + p.grow * k);
        let sx = f.stretch ? f.stretch[0] : 1, sy = f.stretch ? f.stretch[1] : 1;
        if (ev.form) sy *= ev.form.stretch;
        if (arch === 'entropy') { if (p.i % 2) sx *= 1.45; else sy *= 1.45; }
        if (arch === 'mind') sx *= 0.7;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(s * sx, s * sy);
        ctx.globalAlpha = Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * tierAlpha * (f.alpha || 1) * (arch === 'mind' && p.i % 2 ? 0.55 : 1);
        ctx.fillStyle = ctx.strokeStyle = p.second ? ev.css2 : main;
        DRAW[p.id](ctx);
        ctx.restore();
      });
      pts = pts.filter(p => p.life < p.max);
      ctx.globalAlpha = 1;
    }
  };
}

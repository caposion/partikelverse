// Tätowierer: erst Körperteil wählen, dann das Zeichen. Jede Karte zeigt, welche Fähigkeit dabei herauskommt.
import { state } from '../state.js';
import { INKS, INK_ZONES } from '../progress.js';
import { ROUTES, inkType, legsType, armType } from '../combat/routing.js';

export function setInk(p, zone, mark) {
  p.ink = { ...p.ink, [zone]: mark };
}

// Was ein Körperteil gerade kann (ink = null: was er ohne Tätowierung könnte)
function ability(zone, mark) {
  if (zone === 'chest') return mark ? { name: 'RUNDUM', text: 'Deine Schläge treffen ringsum, auch hinter dir.' } : null;
  const elem = state.currentEval.t1.elem;
  const type = mark ? inkType(mark, elem) : zone === 'legs' ? legsType() : armType(zone);
  if (!type) return null;
  const r = ROUTES[type][zone === 'legs' ? 'leg' : 'arm'];
  return { name: r[0], text: r[1] };
}

function current(zone) {
  const own = state.player.ink?.[zone];
  const a = ability(zone, own);
  return a ? a.name : zone === 'chest' ? 'frei' : 'keine';
}

let openZone = 'legs';

export function renderInkPicker(box, level, onPick) {
  const own = state.player.ink || {};
  const zones = Object.entries(INK_ZONES).map(([z, label]) => `
    <button data-zone="${z}" class="rounded-lg px-2 py-1.5 text-left border ${z === openZone ? 'bg-amber-500/25 border-amber-300' : 'bg-slate-900/80 border-slate-700'}">
      <div class="text-[11px] font-black text-white">${label}</div>
      <div class="text-[10px] text-amber-300">${current(z)}${own[z] ? ' · ' + INKS[own[z]].title : ''}</div>
    </button>`).join('');

  const marks = Object.entries(INKS).filter(([, ink]) => ink.zones.includes(openZone)).map(([id, ink]) => {
    const a = ability(openZone, id), locked = ink.level > level, has = own[openZone] === id;
    // Nichts verschwenden: was das Körperteil gerade schon kann, lässt sich nicht stechen
    const same = !has && ability(openZone, own[openZone])?.name === a.name;
    return `
    <button data-ink="${id}" ${locked || has || same ? 'disabled' : ''} style="opacity:${locked || has || same ? 0.5 : 1}" class="text-left rounded-xl p-2.5 bg-slate-900/90 border border-amber-500/40 hover:border-amber-300 transition">
      <div class="text-xs font-black text-white">${ink.title} → ${a.name}${has ? ' (gestochen)' : ''}${same ? ' (kannst du schon)' : ''}${locked ? ` · ab Level ${ink.level}` : ''}</div>
      <div class="text-[10.5px] text-slate-300 mt-0.5">${a.text}</div>
    </button>`;
  }).join('');

  box.innerHTML = `<div class="grid grid-cols-2 gap-1">${zones}</div>${marks}`;
  box.querySelectorAll('[data-zone]').forEach(b => {
    b.onclick = () => { openZone = b.dataset.zone; renderInkPicker(box, level, onPick); };
  });
  box.querySelectorAll('[data-ink]').forEach(b => {
    b.onclick = () => {
      const ink = INKS[b.dataset.ink];
      if (b.disabled || ink.level > level || state.player.ink?.[openZone] === b.dataset.ink) return;
      onPick(openZone, b.dataset.ink);
    };
  });
}

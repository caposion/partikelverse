// Tätowierer: erst Körperteil wählen, dann das Zeichen. Jede Karte zeigt, welche Fähigkeit dabei herauskommt.
import { state } from '../state.js';
import { INKS, INK_ZONES } from '../progress.js';
import { MARK_NAMES } from '../data/universeData.js';
import { EYE, HEART } from '../data/organs.js';
import { ROUTES, inkType, legsType, armType } from '../combat/routing.js';
import { legKey } from '../data/legMoves.js';
import { helperInfo } from '../data/armMoves.js';
import { STRIKE, markKey, armMark, isForged } from '../combat/strikeMarks.js';

export function setInk(p, zone, mark) {
  p.ink = { ...p.ink, [zone]: mark };
}

// Was ein Körperteil gerade kann (ink = null: was er ohne Tätowierung könnte)
function ability(zone, mark) {
  const elem = state.currentEval.t1.elem;
  if (zone === 'head') return mark ? { name: EYE[elem][0], text: EYE[elem][1] } : null;
  if (zone === 'chest') {
    if (mark === 'herz') return { name: HEART[elem][0], text: HEART[elem][1] };
    return mark ? { name: 'RUNDUM', text: 'Deine Schläge treffen ringsum, auch hinter dir.' } : null;
  }
  if (isForged() && zone !== 'legs') {
    // Ab gen 4: rechts verändert das Mal die Attacke, links gibt es den Helfer
    const key = mark ? markKey(mark) : armMark(zone).mark;
    const entry = zone === 'rightArm' ? STRIKE[key] : helperInfo(key, elem);
    return entry ? { name: entry[0], text: entry[1] } : null;
  }
  let type = mark ? inkType(mark, elem) : zone === 'legs' ? legsType() : armType(zone);
  if (zone === 'legs' && type && mark) type = legKey(mark, type, elem);
  if (!type) return null;
  const r = ROUTES[type][zone === 'legs' ? 'leg' : 'arm'];
  return { name: r[0], text: r[1] };
}

function current(zone) {
  const own = state.player.ink?.[zone];
  const a = ability(zone, own);
  return a ? a.name : zone === 'head' || zone === 'chest' ? 'frei' : 'keine';
}

// Ein angeborenes Mal an der Stelle wird vom Tattoo überdeckt
function covers(zone) {
  const m = state.player.zones?.[zone === 'chest' ? 'torso' : zone]?.m;
  return m && m !== 'none' && !state.player.ink?.[zone] ? MARK_NAMES[m] : '';
}

let openZone = 'legs';
export const inkZone = () => openZone;
export const chooseInkZone = z => { openZone = z; };

// price = { cost, res } in der Story, sonst kostenlos
// bare: die Körperteile wählt man an der Figur darüber; closed: warum gerade nichts gestochen werden kann
export function renderInkPicker(box, level, onPick, price = null, block = () => '', { bare = false, closed = '' } = {}) {
  const open = Object.keys(INK_ZONES).filter(z => !block(z));
  if (!bare && block(openZone) && open.length) openZone = open[0];
  const own = state.player.ink || {};
  const poor = price && price.res < price.cost;
  const zones = Object.entries(INK_ZONES).map(([z, label]) => `
    <button data-zone="${z}" style="opacity:${block(z) ? 0.5 : 1}" class="rounded-lg px-2 py-1.5 text-left border ${z === openZone ? 'bg-amber-500/25 border-amber-300' : 'bg-slate-900/80 border-slate-700'}">
      <div class="text-[11px] font-black text-white">${label}</div>
      <div class="text-[10px] text-amber-300">${current(z)}${own[z] ? ' · ' + INKS[own[z]].title : ''}${block(z) ? ' · ' + block(z) : ''}</div>
    </button>`).join('');

  const hidden = covers(openZone);
  const why = { 'kein Mal': 'Hier ist noch kein Mal. Der Tätowierer ändert nur, was schon da ist.', 'erst ausprobieren': 'Dieses Mal ist neu: erst ausprobieren, am nächsten Ruheort kannst du es überstechen.', 'Mal schläft noch': 'Das Mal hier schläft noch.' };
  const note = closed || [why[block(openZone)] || '', price && !price.cost ? 'Das erste Tattoo nach deinem Tod ist kostenlos.' : price ? `Kostet ✦ ${price.cost}${poor ? ` (du hast ✦ ${price.res})` : ''}. Jedes weitere Tattoo in diesem Leben wird teurer.` : '',
    hidden ? `Überdeckt: ${hidden}. Es wirkt dann nicht mehr, bis du stirbst.` : ''].filter(Boolean).join(' ');

  const marks = Object.entries(INKS).filter(([, ink]) => ink.zones.includes(openZone)).map(([id, ink]) => {
    const a = ability(openZone, id), locked = ink.level > level, has = own[openZone] === id;
    // Nichts verschwenden: was das Körperteil gerade schon kann, lässt sich nicht stechen
    const same = !has && ability(openZone, own[openZone])?.name === a.name;
    const off = locked || has || same || poor || !!block(openZone) || !!closed;
    return `
    <button data-ink="${id}" ${off ? 'disabled' : ''} style="opacity:${off ? 0.5 : 1}" class="text-left rounded-xl p-2.5 bg-slate-900/90 border border-amber-500/40 hover:border-amber-300 transition">
      <div class="text-xs font-black text-white">${ink.title} → ${a.name}${has ? ' (gestochen)' : ''}${same ? ' (kannst du schon)' : ''}${locked ? ` · ab Level ${ink.level}` : ''}</div>
      <div class="text-[10.5px] text-slate-300 mt-0.5">${a.text}</div>
    </button>`;
  }).join('');

  box.innerHTML = `${bare ? `<div class="text-[11px] font-black text-amber-300">${INK_ZONES[openZone]}: ändern zu</div>` : `<div class="grid grid-cols-2 gap-1">${zones}</div>`}${note ? `<div class="text-[10.5px] text-amber-200">${note}</div>` : ''}${marks}`;
  box.querySelectorAll('[data-zone]').forEach(b => {
    b.onclick = () => { openZone = b.dataset.zone; renderInkPicker(box, level, onPick, price, block, { bare, closed }); };
  });
  box.querySelectorAll('[data-ink]').forEach(b => {
    b.onclick = () => {
      const ink = INKS[b.dataset.ink];
      if (b.disabled || closed || block(openZone) || ink.level > level || state.player.ink?.[openZone] === b.dataset.ink) return;
      onPick(openZone, b.dataset.ink);
    };
  });
}

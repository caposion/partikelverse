// Ansicht des Entdeckungsbuchs: eine Seite je Element
import { ELEMENTS, BOOK_MARKS, PAGE_SIZE, NEED_PATTERN, COMBO_PATTERN, COMBO_GLOW, readBook, pageCount, isFound, feats } from '../data/book.js';
import { helperInfo } from '../data/armMoves.js';
import { chestInfo } from '../data/chestMoves.js';
import { legTitle } from '../data/legMoves.js';
import { ROUTES, markType } from '../combat/routing.js';
import { state } from '../state.js';

const PARTS = [['arm', 'Linker Arm'], ['chest', 'Brust'], ['legs', 'Beine']];
const MARKS = { riss: 'Riss', lichtenberg: 'Lichtenberg', spiral: 'Spirale', ring: 'Ring', wabe: 'Wabe', leit: 'Leitbahn', impuls: 'Impuls' };
let open = null;

function nameOf(part, mark, elem) {
  if (part === 'arm') return helperInfo(mark, elem)?.[0];
  if (part === 'chest') return chestInfo(mark, elem)?.[0];
  const own = legTitle(mark, elem);
  return own ? own.toUpperCase() : ROUTES[markType(mark, elem)]?.leg?.[0];
}

function body() {
  const { combos } = readBook();
  const goal = combos < COMBO_PATTERN ? `Muster „Doppelschlag“ bei ${COMBO_PATTERN}` : combos < COMBO_GLOW ? `leuchtend bei ${COMBO_GLOW}` : 'alles freigeschaltet';
  const won = feats().map(n => String(n).replace(/</g, '&lt;'));
  return `<p class="book-combos"><b>Kombos: ${combos}</b> · ${goal}</p>` + (won.length ? `<p class="book-combos"><b>🏆 Boss mit Stufe 2 bezwungen:</b> ${won.join(', ')}</p>` : '') + Object.entries(ELEMENTS).map(([elem, [label, pattern]]) => {
    const n = pageCount(elem), on = open === elem;
    const next = n < NEED_PATTERN ? `Muster „${pattern}“ ab ${NEED_PATTERN}` : n < PAGE_SIZE ? `„${pattern}“ frei · leuchtend bei voller Seite` : `„${pattern}“ leuchtend frei`;
    const rows = !on ? '' : PARTS.map(([part, title]) => `<div class="book-part">${title}</div><div class="book-grid">${BOOK_MARKS[part].map(mark => {
      const got = isFound(elem, part, mark);
      return `<span class="${got ? 'got' : ''}"><b>${got ? nameOf(part, mark, elem) : '???'}</b><small>${MARKS[mark]}</small></span>`;
    }).join('')}</div>`).join('');
    return `<section><button data-page="${elem}"><b>${on ? '▾' : '▸'} ${label}</b><span>${n}/${PAGE_SIZE}</span><small>${next}</small></button>${rows}</section>`;
  }).join('');
}

export function openBook() {
  let box = document.getElementById('bookSheet');
  if (!box) { box = document.createElement('div'); box.id = 'bookSheet'; document.body.appendChild(box); }
  open = state.currentEval?.t1.elem || null;
  const render = () => {
    box.innerHTML = `<div class="body-card"><header><b>📖 Entdeckungsbuch</b><button id="btnBookClose">← Zurück</button></header><div class="body-list">${body()}</div></div>`;
    document.getElementById('btnBookClose').onclick = () => box.classList.add('hidden');
    box.querySelectorAll('[data-page]').forEach(b => {
      b.onclick = () => { open = open === b.dataset.page ? null : b.dataset.page; render(); };
    });
  };
  render();
  box.classList.remove('hidden');
}

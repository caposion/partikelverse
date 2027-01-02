// Spielstände doppelt sichern: eine zweite Kopie im Gerät, dazu Sichern und Laden als Datei. Außerdem die Offline-Anzeige
import { sfx, showToast } from './ui/hud.js';

const PREFIX = 'partikel', DB = 'partikelverse', STORE = 'kopie', APP = 'Partikelverse-Sicherung';
// Fehlt einer davon ganz, obwohl die Kopie ihn hat, wurde der Speicher vom Gerät geleert (Löschen im Spiel lässt ihn leer, aber vorhanden)
const CORE = ['partikelverse_save', 'partikel_arena_modular_chars_v1'];
let offline = false, safe = false, last = '';

// ---------- Alle Spieldaten lesen und schreiben ----------
export function collect(store = localStorage) {
  const out = {};
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k.startsWith(PREFIX)) out[k] = store.getItem(k); }
  return out;
}
function replaceAll(data) {
  Object.keys(collect()).forEach(k => localStorage.removeItem(k));
  Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v));
}
export const lost = (now, copy) => !!copy && CORE.some(k => copy[k] && now[k] === undefined);

// Nur echte Sicherungen annehmen: bekannte Schlüssel, lesbare Werte
export function parseBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch (e) { return null; }
  if (file?.app !== APP || !file.data || typeof file.data !== 'object') return null;
  const data = {};
  for (const [k, v] of Object.entries(file.data)) {
    if (!k.startsWith(PREFIX) || typeof v !== 'string') return null;
    data[k] = v;
  }
  try { CORE.forEach(k => data[k] && JSON.parse(data[k])); } catch (e) { return null; }
  return CORE.some(k => data[k]) ? { at: file.at, data } : null;
}
export const makeBackup = (data, at = new Date()) => JSON.stringify({ app: APP, version: 1, at: at.toISOString(), data });

// ---------- Zweite Kopie (IndexedDB) ----------
function db() {
  return new Promise((done, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
  });
}
async function copyPut(key, value) {
  const d = await db();
  await new Promise((done, fail) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(value, key); t.oncomplete = done; t.onerror = () => fail(t.error); });
  d.close();
}
async function copyGet(key) {
  const d = await db();
  const v = await new Promise((done, fail) => { const r = d.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  d.close();
  return v;
}
// Nur schreiben, wenn sich etwas geändert hat
async function mirror() {
  try {
    const data = collect(), text = JSON.stringify(data);
    if (text === last || !CORE.some(k => data[k])) return;
    await copyPut('stand', data); last = text;
  } catch (e) { /* dann bleibt es bei einer Kopie */ }
}

export async function initVault() {
  if (typeof indexedDB === 'undefined') { watchOffline(); return; }
  try {
    const copy = await copyGet('stand');
    if (lost(collect(), copy)) {
      // Nur Fehlendes ergänzen, dann einmal neu laden, damit alle Teile den Stand sehen
      const now = collect();
      Object.entries(copy).forEach(([k, v]) => { if (now[k] === undefined || CORE.includes(k) && !now[k]) localStorage.setItem(k, v); });
      if (!lost(collect(), copy)) { sessionStorage.setItem('pv_back', '1'); location.reload(); return; }
    }
    if (sessionStorage.getItem('pv_back')) { sessionStorage.removeItem('pv_back'); showToast('Dein Spielstand war weg und wurde aus der Kopie zurückgeholt.'); }
  } catch (e) { /* ohne Kopie weiter */ }
  mirror(); setInterval(mirror, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) mirror(); });
  // Bittet das Gerät, den Speicher nicht von selbst zu leeren
  const ask = async () => { try { safe = await navigator.storage.persisted() || await navigator.storage.persist(); } catch (e) { safe = false; } };
  window.addEventListener('pointerdown', ask, { once: true });
  watchOffline();
}

// ---------- Offline ----------
// Meldet dem Service Worker alle Dateien, die das Spiel wirklich geladen hat. So gibt es keine Liste zum Pflegen
function watchOffline() {
  const sw = typeof navigator !== 'undefined' && navigator.serviceWorker;
  if (!sw) return;
  sw.addEventListener('message', e => { if (e.data?.type === 'behalten') { offline = e.data.ok; refresh(); } });
  sw.ready.then(reg => setTimeout(() => {
    const here = new URL('./', location.href).href;
    const urls = performance.getEntriesByType('resource').map(r => r.name.split('?')[0]).filter(u => u.startsWith(here));
    const at = list => list.map(u => new URL(u, here).href);
    const more = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', ...['lana', 'rade', 'akarin', 'kal'].map(w => `./assets/portraits/${w}.jpg`)];
    reg.active?.postMessage({ type: 'behalten', urls: [...new Set([...at(['./', './index.html']), ...urls])], dazu: at(more) });
  }, 2500));
}

// ---------- Fenster ----------
let box = null, status = null;
const button = (text, main, run) => {
  const b = document.createElement('button');
  b.textContent = text; b.onclick = () => { sfx.init(); sfx.ui(); run(b); };
  b.style.cssText = `display:block;width:100%;margin-top:8px;padding:12px;border-radius:10px;font-weight:800;font-size:14px;border:2px solid #0d0a0c;${main ? 'background:#ffb03a;color:#16110f' : 'background:#35303d;color:#f4efe6'}`;
  return b;
};
function refresh() {
  if (!status) return;
  const row = (ok, yes, no) => `<div style="color:${ok ? '#6ee7b7' : '#cbd5e1'}">${ok ? '✓ ' + yes : '· ' + no}</div>`;
  status.innerHTML = row(offline, 'Ohne Internet spielbar', 'Noch nicht ohne Internet spielbar: einmal mit Internet öffnen und kurz warten')
    + row(!!last, 'Zweite Kopie im Gerät', 'Noch keine zweite Kopie')
    + row(safe, 'Vor automatischem Löschen geschützt', 'Das Gerät darf den Speicher bei Platzmangel leeren, sichere ab und zu als Datei');
}

async function saveFile() {
  const now = new Date(), name = `partikelverse-${now.toLocaleDateString('sv-SE')}.json`, text = makeBackup(collect(), now);
  const file = typeof File === 'function' ? new File([text], name, { type: 'application/json' }) : null;
  // Als installierte App auf dem Handy öffnet sich „Teilen“, sonst wird heruntergeladen
  if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Partikelverse-Spielstand' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  showToast('Sicherung gespeichert.');
}

function loadFile(holder) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.onchange = async () => {
    const found = input.files[0] && parseBackup(await input.files[0].text());
    holder.textContent = '';
    if (!found) { holder.textContent = 'Das ist keine Partikelverse-Sicherung.'; return; }
    const when = new Date(found.at), chars = (() => { try { return JSON.parse(found.data[CORE[1]] || '[]').length; } catch (e) { return 0; } })();
    const info = document.createElement('div');
    info.textContent = `Sicherung vom ${Number.isNaN(+when) ? '?' : when.toLocaleDateString('de-DE')} mit ${chars} ${chars === 1 ? 'Charakter' : 'Charakteren'}. Sie ersetzt alles, was jetzt im Spiel ist.`;
    holder.append(info, button('Ja, ersetzen', true, async () => {
      // Den jetzigen Stand aufheben, falls es ein Versehen war
      try { await copyPut('vorher', collect()); } catch (e) { /* dann ohne Rückweg */ }
      replaceAll(found.data); last = '';
      try { await copyPut('stand', found.data); } catch (e) { /* folgt beim nächsten Sichern */ }
      location.reload();
    }));
  };
  input.click();
}

export async function openVault() {
  box?.remove();
  box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(5,7,12,.8);display:flex;align-items:center;justify-content:center;padding:12px;pointer-events:auto';
  const card = document.createElement('div');
  card.style.cssText = 'width:100%;max-width:400px;max-height:94vh;overflow-y:auto;background:#1d1a24;border:3px solid #0d0a0c;border-radius:14px;padding:16px;color:#f4efe6;font-size:13px;line-height:1.5';
  const title = document.createElement('div');
  title.textContent = 'Spielstände sichern'; title.style.cssText = 'font-size:18px;font-weight:900;margin-bottom:8px';
  status = document.createElement('div');
  const holder = document.createElement('div'); holder.style.cssText = 'margin-top:8px;color:#fde68a';
  card.append(title, status, button('Als Datei sichern', true, saveFile), button('Aus Datei laden', false, () => loadFile(holder)), holder);
  box.append(card); document.body.appendChild(box);
  let before = null;
  try { before = await copyGet('vorher'); } catch (e) { /* keiner */ }
  if (before) card.append(button('Stand vor dem letzten Laden zurückholen', false, async b => {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich zurückholen?'; return; }
    const now = collect(); replaceAll(before);
    try { await copyPut('stand', before); await copyPut('vorher', now); } catch (e) { /* folgt später */ }
    location.reload();
  }));
  card.append(button('Schließen', false, () => { box.remove(); box = status = null; }));
  refresh();
}

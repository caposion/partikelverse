// Todesbericht: merkt sich, woran du in diesem Anlauf Schaden genommen hast
import { state } from '../state.js';

const WINDOW = 20000; // nur die letzten Sekunden zählen
const STANCE = ['KERN', 'BALANCE', 'ÜBERZUG'];
let hits = [], stances = new Set(), attacks = 0, abilities = 0, combos = 0;

export function resetReport() { hits = []; stances = new Set(); attacks = abilities = combos = 0; }
export const noteAttack = stance => { attacks++; stances.add(stance); };
export const noteAbility = () => { abilities++; };
export const noteCombo = () => { combos++; };

function sourceKey(source) {
  if (source?.foe) return source.foe;
  if (source?.ai) return source.warden ? 'warden' : source.nach ? 'nachhall' : source.type === 'breaker' && source.small ? 'small' : source.type;
  if (source?.shot) return `shot_${source.shot}`;
  return 'floor';
}
export function noteHurt(dmg, source) {
  const now = performance.now();
  hits = hits.filter(h => now - h.t < WINDOW);
  hits.push({ t: now, key: sourceKey(source), dmg });
}

// Name des Verursachers und was gegen ihn hilft
const FOES = {
  small: ['der Schwarm', 'ÜBERZUG trifft ihn voll und schlägt weit um sich.'],
  breaker: ['ein Panzer', 'KERN trifft ihn voll, später wechselt er bei halbem Leben auf BALANCE. Ein schwerer Schlag bricht seine Deckung, von hinten geht es auch.'],
  fluid: ['ein Schütze', 'BALANCE trifft ihn voll, später wechselt er bei halbem Leben auf ÜBERZUG. Geh hinter Deckungen oder unterbrich ihn beim Zielen.'],
  ghost: ['ein Geist', 'ÜBERZUG trifft ihn voll. Weiche quer zu seinen drei Geschossen aus.'],
  boss: ['der Boss', 'Warte seinen Angriff ab und schlag zu, während er sich erholt.'],
  nachhall: ['Kals Nachhall', 'Nur der Echte zieht eine Stromspur. Triff ihn, bevor er zustößt.'],
  warden: ['der Schleusen-Wächter', 'Lock ihn gegen eine Wand, dann ist sein Panzer offen.'],
  riegel: ['der Brücken-Riegel', 'Mit Schub durch die Balken. Erst die beiden Anker, dann der Kern.'],
  kommandant: ['der Brücken-Kommandant', 'Wechsle Haltung oder leicht und schwer, sonst kontert er.'],
  ausgebrannte: ['der Ausgebrannte', 'Schwere Schläge brechen seine Siegel. Steh nicht im Feuer.'],
  siegel: ['das Siegel', 'Ruf deine Partikel zurück, bevor es sie holt. Ein schwerer Schlag reißt sie heraus.'],
  shot_fluid: ['das Geschoss eines Schützen', 'BALANCE trifft Schützen voll. Deckungen halten die Geschosse auf.'],
  shot_ghost: ['das Geschoss eines Geists', 'ÜBERZUG trifft Geister voll. Weiche quer zur Flugbahn aus.'],
  shot_boss: ['ein Geschoss des Bosses', 'Bleib in Bewegung oder nutze Deckungen.'],
  floor: ['der Boden', 'Achte auf Feuer und Strom unter dir. Die Umgebung trifft auch Gegner.']
};
const info = key => FOES[key] || FOES[key.startsWith('shot_') ? 'shot_boss' : 'boss'];

export function deathReport(stage) {
  if (!hits.length) return null;
  const last = hits[hits.length - 1].key, total = {};
  hits.forEach(h => { total[h.key] = (total[h.key] || 0) + h.dmg; });
  const worst = Object.keys(total).sort((a, b) => total[b] - total[a])[0];
  const lines = [`Den letzten Treffer gab ${info(last)[0]}.`];
  if (worst !== last) lines.push(`Am meisten Schaden kam durch ${info(worst)[0].replace(/^der /, 'den ').replace(/^ein (Panzer|Schütze|Geist)/, 'einen $1').replace('einen Schütze', 'einen Schützen')}.`);
  let habit = '';
  if (attacks >= 8 && stances.size === 1) habit = `Du hast nur in ${STANCE[[...stances][0]]} gekämpft. Das Zeichen über einem Gegner zeigt, welche Haltung ihn trifft.`;
  else if (attacks >= 8 && !combos) habit = `Keine Kombo in diesem Anlauf: erst mit ${stage >= 2 ? 'Arm oder Bein' : 'Bein oder Parade'} treffen, dann schwer zuschlagen.`;
  return { what: lines.join(' '), tip: info(worst)[1], habit };
}

export function showReport(victory) {
  const desc = document.getElementById('endDesc');
  if (!desc?.after) return;
  let box = document.getElementById('endReport');
  if (!box) { box = document.createElement('div'); box.id = 'endReport'; box.className = 'death-report'; desc.after(box); }
  const r = victory ? null : deathReport(state.player.stage);
  box.style.display = r ? '' : 'none';
  box.innerHTML = r ? `<p>${r.what}</p><p><b>Tipp:</b> ${r.tip}</p>${r.habit ? `<p>${r.habit}</p>` : ''}` : '';
}

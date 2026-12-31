// Kombo: Wer von Arm, Bein oder Brust getroffen oder betäubt ist, ist "offen" für den schweren Schlag
import { state } from '../state.js';
import { countCombo } from '../data/book.js';
import { marker } from './markers.js';
import { spawnFct } from '../ui/hud.js';
import { noteAbility, noteCombo } from './report.js';

export const OPEN_TIME = 3, COMBO_MULT = 1.6;
const PAUSE = 2; // je Gegner, damit eine lange Betäubung nicht mehrfach zählt
let hints = 0;

const ready = en => !(en.comboCd > 0) && (en.openFor > 0 || en.ai === 'stunned');

export function openUp(en) {
  if (!state.enemies.includes(en)) return;
  noteAbility();
  if (en.type === 'dummy' || en.type === 'armorDummy') return;
  en.openFor = OPEN_TIME;
  // Die ersten Male erklären, was das Zeichen bedeutet
  if (hints < 3 && !(en.comboCd > 0)) { hints++; spawnFct('OFFEN! Jetzt schwer zuschlagen', en.x, 3.7, en.z, '#fde047', 14); }
}

// Faktor für diesen schweren Schlag; verbraucht die Öffnung
export function takeCombo(en) {
  if (!ready(en)) return 1;
  en.openFor = 0; en.comboCd = PAUSE;
  noteCombo();
  countCombo();
  if (state.intro) state.intro.combos++;
  return COMBO_MULT;
}

export function updateCombo(dt) {
  state.enemies.forEach(en => {
    if (en.openFor > 0) en.openFor -= dt;
    if (en.comboCd > 0) en.comboCd -= dt;
    if (ready(en)) {
      const m = marker('shard', 0xfde047, en.x, 3.35 + (en.h || 0), en.z);
      m.rotation.set(0, performance.now() * 0.004, 0); m.scale.set(0.8, 1.2, 0.8);
    }
  });
}

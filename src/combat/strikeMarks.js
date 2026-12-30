// Ab gen 4: Das Mal am Schlagarm (rechts) verändert die Attacke, nie die Waffe
import { state } from '../state.js';

export const STRIKE = {
  none:        ['REIN', 'Reiner Waffenangriff, jeder Schlag kostet 15 % weniger Partikel.'],
  riss:        ['DRUCKSTOSS', 'Jeder dritte Schlag entlädt einen Druckstoß nach vorn.'],
  lichtenberg: ['SPRUNGFUNKEN', 'Treffer springen auf Gegner in der Nähe über.'],
  spiral:      ['DRALL', 'Drall-Aufsatz: etwas mehr Reichweite, durchbohrt Schilde, dafür schwächerer Block.'],
  ring:        ['RUNDWELLE', 'Jeder dritte Schlag löst eine Welle rundum aus.'],
  wabe:        ['WABENSCHUTZ', 'Treffer bauen kurz einen Schutz auf.'],
  leit:        ['SATZ', 'Der schwere Schlag zieht dich mit einem Satz zum Gegner.'],
  impuls:      ['IMPULS', 'Jeder dritte Schlag betäubt Getroffene kurz.']
};
export const HELPER = {
  riss:        ['STOSS', 'Druckstoß: schleudert Gegner rundum weg'],
  lichtenberg: ['FESSEL', 'Fäden fesseln mehrere Gegner kurz'],
  spiral:      ['STRUDEL', 'Strudel: zieht Gegner vor dir zusammen'],
  ring:        ['ABWEHR', 'Welle, die Geschosse abwehrt'],
  wabe:        ['WALL', 'Wabenwand als Deckung vor dir'],
  leit:        ['FANG', 'Fangfaden: zieht dich zu Deckungen und auf Dächer'],
  impuls:      ['PULS', 'Impulsstoß: betäubt Gegner im Umkreis']
};

export const markKey = m => (m === 'waben' ? 'wabe' : m);
export const isForged = () => state.currentEval?.raw.gen >= 4;

// Mal eines Arms, wie es gerade wirkt: Tätowierung geht vor, sonst das angeborene. forced nur beim angeborenen
export function armMark(side) {
  const ink = state.player.ink?.[side];
  if (ink) return { mark: markKey(ink), forced: false, inked: true };
  const z = state.player.zones?.[side];
  return { mark: z?.m || 'none', forced: !!(z && z.m !== 'none' && z.f), inked: false };
}

export const strike = () => (isForged() ? armMark('rightArm') : null);

// Blockkosten: unversehrter linker Arm blockt günstiger, Drall-Tattoo schwächt den Block
export function blockFactor() {
  if (!isForged()) return 1;
  const left = armMark('leftArm').mark, right = armMark('rightArm');
  return (left === 'none' ? 0.8 : 1) * (right.mark === 'spiral' && right.inked ? 1.25 : 1);
}

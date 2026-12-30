import { formOf } from './armForms.js';
// Welche Waffenform ein Charakter trägt: Stammfiguren fest, eigene nach Meisterschaft
const SIGNATURE = { 'vex|feuer': 'blade', 'sog|wasser': 'trident', 'raster|signal': 'prism', 'spindel|metall': 'drill', 'bob|kaelte': 'claws' };

const BY_MASTERY = {
  'Klingen-Präzision': 'katana', 'Schwerwaffen-Wucht': 'hammer', 'Fein-Skalpell': 'daggers', 'Schild-Geometrie': 'shield',
  'Nadel-Fokus': 'needle', 'Peitschen-Führung': 'whip', 'Schnell-Rückfluss': 'chakram', 'Impuls-Parade': 'blade',
  'Signal-Bruch': 'fork', 'Druckzonen-Aufbau': 'gauntlet'
};

export const WEAPON_NAMES = {
  blade: 'Partikel-Klinge', katana: 'Bogenklinge', hammer: 'Wuchthammer', daggers: 'Zwillings-Skalpell', shield: 'Prismenschild',
  needle: 'Nadeldegen', whip: 'Strömungspeitsche', chakram: 'Rückflussring', fork: 'Bruchgabel', gauntlet: 'Druckfaust',
  trident: 'Wasserlanze', prism: 'Synapsen-Klaue', drill: 'Bohrspindel', claws: 'Raureif-Klauen'
};

export function weaponKindOf(ch, zones) {
  // Ab gen 4 formen Meisterschaft und Archetyp die Waffe, Male ändern nur die Attacke
  if (ch.gen >= 4) return formOf(ch).id;
  const sig = SIGNATURE[`${String(ch.nick || '').toLowerCase()}|${ch.t1}`];
  if (sig) return sig;
  if (Object.values(zones).some(z => z.m === 'spiral')) return 'drill';
  return BY_MASTERY[ch.mastery] || 'blade';
}

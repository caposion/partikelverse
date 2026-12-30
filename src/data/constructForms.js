// Konstrukte ab gen 5: der Weg (passt immer zum Archetyp) und die Meisterschaft bestimmen die Art.
// Primär-Talent = Material und Trefferwirkung, Sekundär-Talent = Nachwirkung, Dichte = Bauart.
export const ATTACK_MASTERIES = ['Klingen-Präzision', 'Schwerwaffen-Wucht', 'Fein-Skalpell', 'Nadel-Fokus', 'Signal-Bruch'];

const def = (id, name, desc) => ({ id, name, desc });

export const CONSTRUCTS = {
  1: { angriff: def('dolch', 'Splitter-Dolch', 'bleibt stecken und reißt beim Zurückholen die Panzerung auf'),
    stellung: def('scherben', 'Scherbenfeld', 'Zone, die Gegner verletzt und spröde macht') },
  2: { angriff: def('zuendkern', 'Zündkern', 'haftet und explodiert beim Zurückholen'),
    stellung: def('scheibe', 'Impuls-Scheibe', 'kreist um dich und fängt Geschosse') },
  3: { angriff: def('welle', 'Wellenwalze', 'rollt nach vorn und schiebt Gegner weg'),
    stellung: def('anker', 'Gezeiten-Anker', 'zieht Gegner heran und schadet im Kreis') },
  4: { angriff: def('cluster', 'Kipp-Cluster', 'schlägt beim Aufprall und noch härter auf dem Rückweg zu'),
    stellung: def('bollwerk', 'Bollwerk', 'kleine Wand: hält Gegner und Geschosse auf') },
  5: { angriff: def('speer', 'Fadenspeer', 'fädelt Gegner auf und zieht sie beim Zurückholen mit'),
    stellung: def('trugbild', 'Trugbild', 'lockt die Gegner auf sich') },
  6: { angriff: def('prisma', 'Prismen-Relais', 'Fäden zu dir, schneidet auf dem Rückweg'),
    stellung: def('pfosten', 'Leitpfosten', 'triffst du ihn, springt der Schlag auf Gegner daneben') }
};

// Gesamtschaden bleibt gleich: filigran drei kleine (je ein Drittel), sonst eines
export const BUILD = {
  low: { name: 'filigran', count: 3, size: 0.65, speed: 1.1 },
  mid: { name: 'ausgewogen', count: 1, size: 1, speed: 1 },
  high: { name: 'massiv', count: 1, size: 1.4, speed: 0.8 }
};

export function constructOf(ch) {
  const set = CONSTRUCTS[ch.path] || CONSTRUCTS[1];
  return set[ATTACK_MASTERIES.includes(ch.mastery) ? 'angriff' : 'stellung'];
}

export function constructName(ch, tier) {
  const c = constructOf(ch);
  if (tier !== 'low') return tier === 'high' ? `${c.name} (massiv)` : c.name;
  return c.id === 'dolch' ? 'Splitterfächer' : `${c.name} ×3`;
}

// Fusion ab gen 5: der Archetyp gibt die Form vor, die Dichte Breite gegen Härte
export const FUSIONS = {
  entropy: { name: 'Kernbruch', desc: 'Die Kugel schlägt ein und zerplatzt in drei Nachexplosionen' },
  matter: { name: 'Flutwand', desc: 'Eine breite Welle aus beiden Partikelarten reißt alle mit' },
  mind: { name: 'Sternennetz', desc: 'Fäden verbinden alle Gegner, sie nehmen deinen Schaden gemeinsam' }
};
export const FUSION_BUILD = { low: { dmg: 0.85, area: 1.3 }, mid: { dmg: 1, area: 1 }, high: { dmg: 1.2, area: 0.75 } };

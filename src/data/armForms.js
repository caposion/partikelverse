// 30 Waffen, die aus dem rechten Arm wachsen (ab gen 4).
// Meisterschaft gibt die Kampfart, der Archetyp eine von drei Formen. Niemand wählt die Waffe direkt.
// move: wie in moves.js (Trefferform, Takt, Bewegung)
const M = (text, shape, anim, trail, reach, rest) => ({ text, shape, anim, trail, reach, dmg: 1, cd: 1, cost: 1, kb: 1, ...rest });
const F = (id, name, move) => ({ id: 'f_' + id, name, move });

// Reihenfolge je Meisterschaft: Entropie, Materie, Geist
export const FORMS = {
  'Klingen-Präzision': [
    F('bogenklinge', 'Bogenklinge', M('Weiter Bogenschnitt: trifft bis an die Seiten', 'cone', 'sweep', 'sweep', 1.1, { arc: -0.45, dmg: 0.95, cd: 1.05, kb: 0.8 })),
    F('breitschwert', 'Breitschwert', M('Wuchtiger Hieb: langsamer, harter Schwung', 'cone', 'sweep', 'sweep', 1.0, { arc: -0.25, dmg: 1.22, cd: 1.25, cost: 1.1, kb: 1.2 })),
    F('phantomklinge', 'Phantomklinge', M('Phantomschnitt: die Klinge trifft, ihr Nachbild trifft noch einmal', 'cone', 'slash', 'cross', 1.2, { arc: 0.05, dmg: 0.56, cd: 0.9, kb: 0.4, hits: [0.16] }))
  ],
  'Schwerwaffen-Wucht': [
    F('spaltaxt', 'Spaltaxt', M('Spalthieb: schwer und vorn am stärksten', 'cone', 'slam', 'sweep', 0.95, { arc: -0.15, dmg: 1.45, cd: 1.4, cost: 1.2, kb: 1.2 })),
    F('wuchthammer', 'Wuchthammer', M('Schmettern: langsamer Einschlag, trifft alles rundum die Aufschlagstelle', 'circle', 'slam', 'slam', 0.7, { radius: 2.3, dmg: 1.45, cd: 1.55, cost: 1.3, kb: 1.6 })),
    F('pendelkeule', 'Pendelkeule', M('Pendelschwung: sehr breit, schleudert zur Seite', 'cone', 'sweep', 'sweep', 1.05, { arc: -0.6, dmg: 1.15, cd: 1.4, cost: 1.15, kb: 2.0 }))
  ],
  'Fein-Skalpell': [
    F('skalpell', 'Zwillings-Skalpell', M('Doppelstich: zwei schnelle Treffer auf kurze Distanz', 'cone', 'double', 'cross', 0.72, { arc: -0.05, dmg: 0.5, cd: 0.8, cost: 0.85, kb: 0.4, hits: [0.1] })),
    F('sicheln', 'Sicheln', M('Sichelzug: zwei Schnitte, die Getroffene heranziehen', 'cone', 'double', 'cross', 0.82, { arc: -0.45, dmg: 0.52, cd: 0.95, kb: -0.6, hits: [0.12] })),
    F('faechermesser', 'Fächermesser', M('Fächerschnitt: drei flinke Treffer in einem weiten Bogen', 'cone', 'claw', 'claw', 0.88, { arc: -0.6, dmg: 0.34, cd: 1.0, kb: 0.3, hits: [0.07, 0.14] }))
  ],
  'Schild-Geometrie': [
    F('dornenschild', 'Dornenschild', M('Dornenstoß: hart und kurz, wehrt dabei ab', 'cone', 'bash', 'bash', 0.74, { arc: -0.25, dmg: 1.05, cd: 1.05, kb: 1.8, guard: 0.18 })),
    F('turmschild', 'Turmschild', M('Turmstoß: sehr breit, stößt weit weg und deckt lange', 'cone', 'bash', 'bash', 0.66, { arc: -0.5, dmg: 0.75, cd: 1.2, kb: 3.0, guard: 0.34 })),
    F('prismenschild', 'Prismenschild', M('Prismenstoß: etwas weiter, stößt und wehrt ab', 'cone', 'bash', 'bash', 0.86, { arc: -0.3, dmg: 0.82, cd: 0.95, kb: 1.6, guard: 0.26 }))
  ],
  'Nadel-Fokus': [
    F('stossdolch', 'Stoßdolch', M('Schneller Stich: kurz, dafür sehr rasch', 'line', 'thrust', 'thrust', 0.82, { width: 0.5, dmg: 1.0, cd: 0.7, cost: 0.82, kb: 0.4 })),
    F('lanze', 'Lanze', M('Lanzenstoß: lang und kräftig, durchbohrt die Reihe', 'line', 'thrust', 'thrust', 1.42, { width: 0.8, dmg: 1.2, cd: 1.18, cost: 1.08, kb: 1.3 })),
    F('nadeldegen', 'Nadeldegen', M('Stich: sehr lang und schmal, durchbohrt alle in der Reihe', 'line', 'thrust', 'thrust', 1.5, { width: 0.45, dmg: 1.1, cd: 0.92, kb: 0.5 }))
  ],
  'Peitschen-Führung': [
    F('funkenpeitsche', 'Funkenpeitsche', M('Peitschenhieb: große Weite, zieht leicht heran', 'line', 'lash', 'lash', 1.65, { width: 0.75, dmg: 0.86, cd: 1.08, kb: -0.6 })),
    F('kettenflegel', 'Kettenflegel', M('Flegelschlag: schlägt in der Ferne ein', 'circle', 'lash', 'slam', 1.25, { radius: 1.7, dmg: 1.2, cd: 1.35, cost: 1.15, kb: 1.4 })),
    F('fadenschlinge', 'Fadenschlinge', M('Schlinge: wenig Schaden, reißt Getroffene zu dir', 'line', 'lash', 'lash', 1.55, { width: 0.75, dmg: 0.62, cd: 1.05, kb: -2.0 }))
  ],
  'Schnell-Rückfluss': [
    F('wurfklingen', 'Wurfklingen', M('Klingenwurf: schnell hin und zurück', 'thrown', 'throw', 'none', 1.7, { width: 0.55, dmg: 0.5, cd: 1.05, cost: 0.95, kb: 0.3 })),
    F('bumerang', 'Bumerang', M('Bumerang: breite Bahn, langsam und schwer', 'thrown', 'throw', 'none', 1.8, { width: 1.1, dmg: 0.68, cd: 1.5, cost: 1.15, kb: 1.1 })),
    F('rueckflussring', 'Rückflussring', M('Wurfring: fliegt hin und zurück, trifft auf jedem Weg', 'thrown', 'throw', 'none', 2.1, { width: 0.7, dmg: 0.62, cd: 1.4, cost: 1.1, kb: 0.5 }))
  ],
  'Impuls-Parade': [
    F('partikelklinge', 'Partikel-Klinge', M('Klingenbogen: ausgewogen, mit kurzer Abwehr', 'cone', 'slash', 'slash', 1.0, { arc: 0, kb: 1, guard: 0.12 })),
    F('kampfstab', 'Kampfstab', M('Stabwirbel: zwei Treffer in weitem Bogen, wehrt dabei ab', 'cone', 'sweep', 'sweep', 1.15, { arc: -0.5, dmg: 0.6, cd: 1.08, kb: 1.1, hits: [0.14], guard: 0.18 })),
    F('spiegelklinge', 'Spiegelklinge', M('Spiegelschlag: lange Parade nach jedem Hieb', 'cone', 'slash', 'slash', 0.95, { arc: -0.1, dmg: 0.9, kb: 0.8, guard: 0.3 }))
  ],
  'Signal-Bruch': [
    F('bruchgabel', 'Bruchgabel', M('Gabelstich: zwei Zinken, links und rechts vor dir', 'fork', 'thrust', 'fork', 1.15, { width: 0.5, spread: 0.34, kb: 0.8 })),
    F('dreizack', 'Dreizack', M('Dreizackstoß: lange, breite Bahn', 'line', 'thrust', 'thrust', 1.3, { width: 1.1, dmg: 1.0, cd: 1.08, kb: 1.3 })),
    F('stimmgabel', 'Stimmgabel', M('Klangstoß: ein Ton platzt vor dir und drängt alle weg', 'circle', 'thrust', 'fork', 1.0, { radius: 1.65, dmg: 0.9, cd: 1.12, cost: 1.05, kb: 1.8 }))
  ],
  'Druckzonen-Aufbau': [
    F('druckfaust', 'Druckfaust', M('Faustschlag: nah, schnell und mit Wucht', 'cone', 'punch', 'punch', 0.68, { arc: 0.1, dmg: 1.05, cd: 0.85, cost: 0.95, kb: 1.8 })),
    F('rammhandschuh', 'Rammhandschuh', M('Rammstoß: langsam, sehr hart, wirft Gegner zurück', 'cone', 'punch', 'punch', 0.76, { arc: 0.05, dmg: 1.55, cd: 1.45, cost: 1.2, kb: 3.0 })),
    F('klauen', 'Klauen', M('Doppelkralle: zwei Hiebe auf kurze Distanz', 'cone', 'claw', 'claw', 0.75, { arc: -0.15, dmg: 0.55, cd: 0.85, cost: 0.9, kb: 0.4, hits: [0.12] }))
  ]
};

export const FORM_BY_ID = Object.fromEntries(Object.values(FORMS).flat().map(f => [f.id, f]));
const ARCHETYPE_INDEX = { entropy: 0, matter: 1, mind: 2 };
export const formOf = ch => (FORMS[ch.mastery] || FORMS['Impuls-Parade'])[ARCHETYPE_INDEX[ch.archetype] ?? 0];

// Das Primär-Talent steht im Namen: Wasser + Lanze = Wasserlanze
const PREFIX = { feuer: 'Feuer', blitz: 'Blitz', wasser: 'Wasser', metall: 'Metall', silikat: 'Glas', gewebe: 'Sehnen', akustik: 'Schall', kaelte: 'Frost', rauch: 'Rauch', signal: 'Signal' };
export function weaponTitle(ch) {
  const name = formOf(ch).name, pre = PREFIX[ch.t1];
  if (!pre) return name;
  return /[-\s]/.test(name) ? `${pre}-${name}` : pre + name.charAt(0).toLowerCase() + name.slice(1);
}

// Dichte → Bau, Zufall → ein Detail
export const BUILDS = { low: { name: 'filigran', w: 0.68, l: 1.06 }, mid: { name: 'ausgewogen', w: 1, l: 1 }, high: { name: 'massiv', w: 1.38, l: 0.94 } };
export const DETAILS = [{ id: 'zacken', name: 'Zacken' }, { id: 'haken', name: 'Haken' }, { id: 'doppelspitze', name: 'Doppelspitze' }];
export const detailOf = ch => DETAILS[Math.floor((Number(ch.seed) || 0) / 7) % DETAILS.length];

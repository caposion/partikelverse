// Sechs Wege: Spezialität (immer) und zwei Eigenarten, von denen der Seed eine wählt. Gilt für Charaktere ab gen 2.
export const WEGE = {
  1: { spec: 'Treffer machen Gegner spröde: nach drei Treffern bricht die Panzerung', eigen: [
    ['sollbruch', 'Sollbruch-Fokus', 'Schon zwei Treffer genügen zum Bruch.'],
    ['nachbeben', 'Nachbeben-Riss', 'Ein Bruch erschüttert auch die Gegner daneben.']] },
  2: { spec: 'Eine Parade lädt die Waffe, der nächste Treffer entlädt sie', eigen: [
    ['drift', 'Thermik-Drift', 'Nach dem Entladen ist der Dash sofort wieder bereit.'],
    ['speicher', 'Parade-Speicher', 'Die Waffe hält zwei Ladungen.']] },
  3: { spec: 'Treffer spülen Gegner weg, schwere Schläge holen verbrauchte Partikel zurück', eigen: [
    ['ventil', 'Überdruck-Ventil', 'Mehr Reichweite und stärkerer Rückstoß.'],
    ['strudel', 'Strudelzug', 'Schwere Schläge ziehen Gegner in der Nähe zum Ziel.']] },
  4: { spec: 'Schwere Schläge lassen erstarrte Partikel als Hindernis stehen', eigen: [
    ['kipp', 'Kipp-Punkt', 'Am Ende kippt das Hindernis und verletzt alle daneben.'],
    ['verdichtung', 'Nachverdichtung', 'Hindernisse halten länger, drei statt zwei.']] },
  5: { spec: 'Ein Trugbild wiederholt deinen Schlag eine halbe Sekunde später', eigen: [
    ['synapsen', 'Synapsen-Störung', 'Das Trugbild verzögert die Getroffenen.'],
    ['doppel', 'Doppelgänger', 'Das Trugbild trifft auch einen Gegner daneben.']] },
  6: { spec: 'Konstrukte (ab Stufe 3) sind Relais: deine Treffer springen von ihnen weiter und schalten Technik', eigen: [
    ['rueckfluss', 'Rückfluss-Echo', 'Zurückgezogene Konstrukte entladen sich bei dir.'],
    ['relais', 'Relaissprung', 'Der Funke springt vom Relais auf zwei Gegner.']] }
};

// Werkstoff aus dem zweiten Begriff des Sekundär-Talents
export const MATERIALS = {
  feuer:   { name: 'Thermostahl', color: 0xb8452a, solid: true },
  blitz:   { name: 'Plasma', color: 0xfff1a8 },
  wasser:  { name: 'geformte Flüssigkeit', color: 0x2aa9e0, opacity: 0.72 },
  metall:  { name: 'Legierung', color: 0xaab4c2, solid: true },
  silikat: { name: 'Glas', color: 0xd6f4ff, opacity: 0.55 },
  gewebe:  { name: 'Knochen und Sehnen', color: 0xe8dcc0, solid: true },
  akustik: { name: 'Resonanzbronze', color: 0xc79a4b, solid: true },
  kaelte:  { name: 'Eis', color: 0xbfeaff, opacity: 0.82 },
  rauch:   { name: 'verdichtetes Gas', color: 0x6b7280, opacity: 0.8 },
  signal:  { name: 'Fadengitter', color: 0xfbbf24, wire: true }
};

// Ab gen 3: je Talent und Dichte drei Formen. Der Seed wählt eine, der Archetyp prägt ihr Verhalten.
export const FORM_NAMES = {
  feuer: { low: ['Rauchschleier', 'Funkenflug', 'Glutasche'], mid: ['Flackerflammen', 'Feuerzungen', 'Glutwirbel'], high: ['Weißglut-Strahl', 'Schmelzglut', 'Brennklinge'] },
  blitz: { low: ['Statikfunken', 'Ionendunst', 'Knisterstaub'], mid: ['Lichtbogen', 'Kugelblitz', 'Zackenketten'], high: ['Impulslanze', 'Plasmakern', 'Donnerkeil'] },
  wasser: { low: ['Dampf', 'Nebel', 'Sprühtropfen'], mid: ['Strömung', 'Wellen', 'Wasserkugeln'], high: ['Hochdruckstrahl', 'Strudel', 'Tiefendruck'] },
  metall: { low: ['Ferrofluid', 'Metallstaub', 'Quecksilbertropfen'], mid: ['Bandmetall', 'Kettenglieder', 'Drahtgeflecht'], high: ['Hartmetall', 'Schmiedeblöcke', 'Klingensplitter'] },
  silikat: { low: ['Glasstaub', 'Sandwirbel', 'Glitzerflocken'], mid: ['Splitterfasern', 'Scherbenschwarm', 'Glasperlen'], high: ['Kristallprismen', 'Obsidiansplitter', 'Diamantdorne'] },
  gewebe: { low: ['Zellaerosol', 'Sporen', 'Pollenwolke'], mid: ['Sehnenstränge', 'Rankenfasern', 'Muskelbänder'], high: ['Knochenpanzer', 'Chitinplatten', 'Hornstacheln'] },
  akustik: { low: ['Echorauschen', 'Summschleier', 'Flüsterwellen'], mid: ['Resonanzimpulse', 'Schallringe', 'Taktschläge'], high: ['Druckknall', 'Schallklinge', 'Bassstoß'] },
  kaelte: { low: ['Raureif', 'Schneegestöber', 'Frostdunst'], mid: ['Eissplitter', 'Hagelkörner', 'Eisnadeln'], high: ['Kryokristall', 'Gletschereis', 'Schwarzeis'] },
  rauch: { low: ['Aschenebel', 'Dunst', 'Schwadenfäden'], mid: ['Schwelrauch', 'Qualmringe', 'Rußwirbel'], high: ['Druckruß', 'Teerwolke', 'Schlackekern'] },
  signal: { low: ['Rauschen', 'Pixelstaub', 'Flimmern'], mid: ['Leitfäden', 'Datenketten', 'Gittermuster'], high: ['Nervennadeln', 'Prismennetz', 'Codeklingen'] }
};

// Drei Spielweisen, gleich stark: was eine Form an einer Stelle gewinnt, gibt sie an anderer ab
export const STYLES = [
  { name: 'Streuform', text: 'breitere Schläge, etwas weniger Schaden', arc: -0.2, range: 1, dmg: 0.93, size: 0.72, stretch: 1 },
  { name: 'Flussform', text: 'größere Reichweite, etwas weniger Schaden', arc: 0, range: 1.09, dmg: 0.95, size: 0.95, stretch: 1.5 },
  { name: 'Dichtform', text: 'härtere, engere Schläge', arc: 0.1, range: 0.96, dmg: 1.08, size: 1.35, stretch: 1 }
];

export const FLAVOR = {
  entropy: 'bricht aus: schwere und dritte Schläge splittern auf Nachbarn',
  matter: 'wuchtig: deine Treffer stoßen weiter zurück',
  mind: 'täuschend: schwere und dritte Schläge verzögern das Ziel'
};

// Sonderfarbe, wenn die Dichte um 8 oder 9 Punkte abweicht (nur Aussehen)
export const SPECIAL_COLORS = {
  feuer: [['Blau', '#3b82f6'], ['Grün', '#4ade80']], blitz: [['Violett', '#a855f7'], ['Rot', '#f43f5e']],
  wasser: [['Türkis', '#2dd4bf'], ['Tintenschwarz', '#1e1b4b']], metall: [['Gold', '#facc15'], ['Kupfer', '#c2703d']],
  silikat: [['Smaragd', '#10b981'], ['Rauchglas', '#57534e']], gewebe: [['Purpur', '#9333ea'], ['Knochenweiß', '#f5f0dc']],
  akustik: [['Gold', '#fbbf24'], ['Weiß', '#ffffff']], kaelte: [['Violett', '#8b5cf6'], ['Schwarz', '#1f2937']],
  rauch: [['Giftgrün', '#84cc16'], ['Rot', '#dc2626']], signal: [['Magenta', '#ec4899'], ['Cyan', '#06b6d4']]
};

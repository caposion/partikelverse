// Brust-Reaktionen je Zeichen und Element: nur Namen und Texte.
// Fehlt ein Element bei einem Zeichen, gilt die ursprüngliche Reaktion.
import { CHEST_REACTION } from './markEffects.js';

// Ursprüngliche Reaktion: Element, für das sie gilt, und ihr Name
const BASE = { riss: ['fire', 'STICHFLAMME'], lichtenberg: ['electric', 'ENTLADUNG'], spiral: ['water', 'SOG'], ring: ['acoustic', 'RUNDKLANG'], wabe: ['metal', 'SCHUTZGITTER'], leit: ['mind', 'FADENRISS'] };
// Dauerhafter Vorteil des Zeichens: gilt für alle Elemente
const PASSIVE = { ring: 'Schläge treffen rundum', wabe: 'Günstigere Konstrukte und Blocks' };

export const CHEST_MOVES = {
  riss: {
    electric: ['KURZSCHLUSS', 'ein Blitz zuckt rundum und lähmt kurz'],
    water: ['SCHWALL', 'eine Welle schwemmt nach vorn weg'],
    smoke: ['VERPUFFEN', 'du verschwindest in einer Qualmwolke'],
    acoustic: ['WIDERHALL', 'ein Knall wirft um, was vor dir steht'],
    frost: ['FROSTSPRUNG', 'Eisspitzen schießen nach vorn und frieren'],
    bio: ['PLATZKNOSPE', 'eine Knospe platzt und hinterlässt Gift'],
    mind: ['SCHRECK', 'nahe Gegner vergessen ihren Angriff'],
    metal: ['GEGENSCHLAG', 'ein harter Hieb trifft den Nächsten'],
    crystal: ['BERSTKANTE', 'Splitter brechen nach vorn heraus']
  },
  lichtenberg: {
    fire: ['LAUFFEUER', 'Feuer springt von Gegner zu Gegner'],
    water: ['ÜBERLAUF', 'Wasser schwappt von Gegner zu Gegner und bremst'],
    smoke: ['DUNSTADERN', 'Rauchfäden blenden mehrere Gegner'],
    acoustic: ['ECHOKETTE', 'ein Hall springt und stößt weg'],
    frost: ['RAUREIF', 'Reif wandert und friert ein'],
    bio: ['ANSTECKUNG', 'Gift springt von Gegner zu Gegner'],
    mind: ['MITLEIDEN', 'mehrere Gegner teilen deinen Schmerz'],
    metal: ['ERDUNG', 'Drähte nageln Gegner fest'],
    crystal: ['SPLITTERKETTE', 'Splitter springen weiter und werden stärker']
  },
  spiral: {
    electric: ['SPULENSCHLAG', 'ein Magnetstoß zieht heran und schockt'],
    fire: ['GLUTSOG', 'ein Glutwirbel zieht heran und brennt'],
    smoke: ['RAUCHWIRBEL', 'ein Wirbel hüllt dich ein und schleudert weg'],
    acoustic: ['SCHWINDEL', 'nahe Gegner taumeln benommen'],
    frost: ['EISWIRBEL', 'ein Schneewirbel bremst alle Nahen'],
    bio: ['WÜRGERANKE', 'Ranken ziehen heran und halten fest'],
    mind: ['VERDREHEN', 'Gegner drehen sich um und weichen zurück'],
    metal: ['SCHLEIFKRANZ', 'kreisende Späne schneiden um dich'],
    crystal: ['SCHERBENTANZ', 'tanzende Scherben werfen Geschosse zurück']
  },
  ring: {
    electric: ['SPANNUNGSFELD', 'kurz bleibt ein Feld, das schockt'],
    fire: ['GLUTWELLE', 'eine Glutwelle läuft rundum'],
    water: ['RINGFLUT', 'eine Flut spült alle weg'],
    smoke: ['NEBELRING', 'ein Nebelring nimmt Gegnern die Sicht'],
    frost: ['GEFRIERKREIS', 'ein Kreis friert alle Nahen'],
    bio: ['HEXENRING', 'ein Sporenkreis bleibt und vergiftet'],
    mind: ['BANNKREIS', 'nahe Gegner werden zurückgedrängt und stocken'],
    metal: ['GONG', 'ein Schlag, der nahe Gegner betäubt'],
    crystal: ['ZACKENKRANZ', 'Zacken wachsen rund um dich']
  },
  wabe: {
    electric: ['SCHOCKGITTER', 'ein Gitter schockt, wer dir nahe kommt'],
    fire: ['GLUTPANZER', 'eine Glutschicht verbrennt Nahe'],
    water: ['BLASENHÜLLE', 'eine Blase schluckt Geschosse und bremst Schaden'],
    smoke: ['SCHLEIER', 'Schützen verlieren dich aus dem Blick'],
    acoustic: ['SCHWINGSCHILD', 'ein Schild stößt Gegner und Geschosse ab'],
    frost: ['EISPANZER', 'du nimmst kurz weniger Schaden, Nahe frieren'],
    bio: ['RINDENHAUT', 'du nimmst kurz weniger Schaden und heilst'],
    mind: ['DOPPELGÄNGER', 'Gegner greifen kurz dein Trugbild an'],
    crystal: ['KRISTALLSCHALE', 'eine Schale wirft Geschosse zurück']
  },
  leit: {
    electric: ['ÜBERSPANNUNG', 'Ladung bricht aus und lähmt'],
    fire: ['ZÜNDFUNKE', 'kleine Explosionen'],
    water: ['STURZWELLE', 'Wasser spült Gegner fort'],
    smoke: ['QUALMZÜNDER', 'Rauchbomben, die die Sicht nehmen'],
    acoustic: ['RESONANZSCHLAG', 'ein dröhnender Schlag, der umwirft'],
    frost: ['KÄLTESCHOCK', 'eine Frostladung friert ein'],
    bio: ['AUSSAAT', 'Giftfelder bleiben liegen'],
    metal: ['SPRENGBOLZEN', 'Bolzen fliegen nach allen Seiten'],
    crystal: ['FUNKELBRUCH', 'Kristalle zerspringen in Splitter']
  }
};

const key = m => (m === 'waben' ? 'wabe' : m);
export const chestMove = (mark, elem) => CHEST_MOVES[key(mark)]?.[elem] || null;

// [Name, Text] für die Anzeigen
export function chestInfo(mark, elem) {
  const m = key(mark), move = chestMove(m, elem);
  if (!move) return BASE[m] ? [BASE[m][1], CHEST_REACTION[m]] : null;
  const via = m === 'leit' ? 'Wirst du getroffen, lösen deine Konstrukte aus (ohne Konstrukte: du selbst)' : 'Wirst du getroffen';
  return [move[0], `${PASSIVE[m] ? `${PASSIVE[m]}; ${via.toLowerCase()}` : via}: ${move[1]}.`];
}

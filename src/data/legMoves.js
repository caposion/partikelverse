// Bein-Bewegungen je Zeichen und Element: nur Namen, Texte und Kosten.
// Fehlt ein Element bei einem Zeichen, behält es die ursprüngliche Bewegung aus routing.js.

// [Partikelkosten, Abklingzeit] je Zeichen, damit kein Element im Vorteil ist
const COST = { lichtenberg: [20, 1.1], riss: [18, 0.9], spiral: [14, 1.1], ring: [24, 1.5], wabe: [24, 1.2], leit: [14, 0.8], impuls: [20, 1.0] };
const KEEP = { lichtenberg: 14, riss: 12, spiral: 10, ring: 14, wabe: 12, leit: 9, impuls: 14 };

const T = {
  lichtenberg: {
    fire: ['FUNKENSPRUNG', 'Drei kurze Sätze, von jedem Absprung zweigen Feuerspuren ab'],
    water: ['DELTA', 'Gleiten, die Spur teilt sich wie ein Flusslauf und bremst'],
    smoke: ['VERÄSTELN', 'Du löst dich auf und tauchst weiter vorn wieder auf'],
    acoustic: ['NACHHALL', 'Sprint, von deiner Bahn zweigen Schallstöße ab'],
    frost: ['EISBLUME', 'Du schlitterst, Eisäste wachsen zur Seite und bremsen'],
    bio: ['WURZELLAUF', 'Sprint, Ranken zweigen ab und halten Gegner fest'],
    mind: ['SPALTBILD', 'Zwei Trugbilder zweigen ab und lenken Gegner'],
    metal: ['BRUCHLINIE', 'Stampfschritt, Risse laufen nach vorn'],
    crystal: ['SPLITTERBAHN', 'Sprint in scharfen Winkeln, Kristalle bleiben stehen']
  },
  riss: {
    electric: ['ÜBERSCHLAG', 'Greller Satz, die Entladung am Start betäubt'],
    water: ['WASSERSTOSS', 'Flacher Schuss, die Welle am Start schiebt Gegner fort'],
    smoke: ['ÜBERDRUCK', 'Knall nach unten, hoch und weit'],
    acoustic: ['DRUCKKNALL', 'Satz, der Knall wirft Gegner um'],
    frost: ['EISBRUCH', 'Satz, am Start zerspringt eine Eisplatte'],
    bio: ['SPORENPLATZER', 'Satz, die Sporenwolke am Start vergiftet'],
    mind: ['BRUCHSPRUNG', 'Kurzer Ortswechsel, am Start verlieren Gegner dich'],
    metal: ['SPRENGSCHRITT', 'Kurz und schwer, Splitter fliegen nach hinten'],
    crystal: ['FACETTENSPRUNG', 'Satz, Splitter schießen nach hinten']
  },
  spiral: {
    electric: ['SPULENLAUF', 'Schraubsprint, zieht Gegner hinter dir zusammen'],
    fire: ['FEUERWIRBEL', 'Drehender Lauf, verbrennt ringsum'],
    metal: ['BOHRLAUF', 'Geradeaus, bricht durch Deckungen'],
    mind: ['STRUDEL', 'Du kreist um den nächsten Gegner in seinen Rücken'],
    acoustic: ['WIRBELTON', 'Drehender Lauf, lenkt Geschosse ab'],
    frost: ['PIROUETTE', 'Drehendes Rutschen, friert Nahe an'],
    bio: ['RANKENSCHRAUBE', 'An einer Ranke hochdrehen und abspringen'],
    crystal: ['PRISMENDREHER', 'Drehender Lauf, wirft Geschosse zurück']
  },
  ring: {
    electric: ['SPANNUNGSRING', 'Sprung, die Landung betäubt im Kreis'],
    fire: ['BRANDRING', 'Sprung, die Landung hinterlässt einen Feuerkreis'],
    water: ['WELLENSPRUNG', 'Sprung, die Welle schiebt weg'],
    smoke: ['RAUCHRING', 'Du gleitest durch einen Ring, der als Sichtwand bleibt'],
    mind: ['KREISSCHRITT', 'Sprung, zweiter Druck bringt dich zurück zum Start'],
    acoustic: ['SCHALLSPRUNG', 'Die Landung schickt drei Wellen nacheinander'],
    frost: ['FROSTRING', 'Die Landung hinterlässt glattes Eis im Kreis'],
    bio: ['PILZSPRUNG', 'Hoch abfedern, Sporenkreis beim Landen'],
    crystal: ['KRISTALLKRANZ', 'Die Landung stellt einen Kreis aus Spitzen auf']
  },
  wabe: {
    electric: ['GITTERLAUF', 'Sprint, Schockfelder bleiben liegen'],
    fire: ['GLUTPLATTEN', 'Sprünge von Platte zu Platte, sie glühen nach'],
    water: ['SCHOLLEN', 'Du surfst auf einer Platte'],
    smoke: ['TRITTWOLKEN', 'Sprung, zweiter Druck springt in der Luft erneut'],
    mind: ['SPIEGELSCHRITT', 'Eine Platte bleibt als Schild zurück'],
    acoustic: ['KLANGSTUFEN', 'Zwei Sprünge auf schwingenden Platten'],
    frost: ['SCHNEEKRISTALL', 'Sprung, sechs Platten bremsen ringsum'],
    bio: ['PANZERSATZ', 'Sprung in Schale, danach kurz geschützt'],
    crystal: ['DRUSENSPRUNG', 'Beim Aufschlag wächst ein Kristall als Deckung']
  },
  leit: {
    electric: ['LEITERBAHN', 'Am Faden entlang schießen, schockt alles daran'],
    fire: ['ZÜNDSCHNUR', 'Heranziehen, der Faden brennt danach'],
    water: ['SCHWUNG', 'Du pendelst im Bogen um den Ankerpunkt'],
    smoke: ['DUNSTFADEN', 'Du treibst am Faden und bist schwer zu sehen'],
    mind: ['TAUSCH', 'Du tauschst den Platz mit einem Gegner'],
    acoustic: ['SAITE', 'An der Saite losschnellen, am Ende knallt es'],
    frost: ['EISSCHIENE', 'Eine Bahn zur Wand legen und darauf rutschen'],
    bio: ['LIANE', 'An der Liane zur Wand oder Deckung schwingen'],
    crystal: ['LICHTBRÜCKE', 'Entlang eines Strahls zum Ankerpunkt']
  },
  impuls: {
    electric: ['DREITAKT', 'Drei Blitzschritte, Richtung jedes Mal neu'],
    fire: ['ZÜNDFOLGE', 'Drei Schübe, jeder schneller'],
    water: ['GEZEITEN', 'Vor, zweiter Druck zieht dich zurück'],
    smoke: ['PULSSCHWEBEN', 'Drei kleine Hüpfer in der Luft'],
    metal: ['STAMPFTAKT', 'Drei Schritte, jeder mit Stoß'],
    mind: ['ECHO', 'Sprint, zweiter Druck bringt dich zum Start'],
    acoustic: ['TAKTLAUF', 'Drei Stöße im Rhythmus, der dritte betäubt'],
    frost: ['KUFENTAKT', 'Drei lange Gleitschritte, jeder weiter'],
    bio: ['HERZSCHLAG', 'Drei Sprünge wie ein Heuschreck'],
    crystal: ['BRECHUNG', 'Drei Sprünge, jeder im Winkel gespiegelt']
  }
};

// [Name, Text, -, Kosten, Abklingzeit] wie in ROUTES
export const LEG_MOVES = {};
Object.entries(T).forEach(([mark, elems]) => {
  const [cost, cd] = COST[mark];
  Object.entries(elems).forEach(([elem, [name, text]]) => { LEG_MOVES[`${mark}_${elem}`] = [name, text, KEEP[mark], cost, cd]; });
});

export const legKey = (mark, type, elem) => {
  const m = mark === 'waben' ? 'wabe' : mark;
  return m && LEG_MOVES[`${m}_${elem}`] ? `${m}_${elem}` : type;
};

export const legTitle = (mark, elem) => {
  const own = LEG_MOVES[`${mark}_${elem}`];
  return own ? own[0][0] + own[0].slice(1).toLowerCase() : null;
};

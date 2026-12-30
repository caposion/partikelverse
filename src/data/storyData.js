// Story: Akte, Bosse und kurze Stimmen. Reine Daten. Der Bruch liegt acht Jahre zurück.
export const SPEAKERS = { lana: ['Lana', '#22d3ee'], rade: ['Rade', '#f59e0b'], echo: ['Echo', '#a78bfa'] };

export const ACTS = [
  { place: 'Hafenbecken', hint: 'Dunkles Wasser ringsum', pool: [
    ['lana', 'Die Kräne stehen seit acht Jahren still. Die Sperren darunter nicht.'],
    ['lana', 'Ich sehe dich nur auf dem Peilgerät. Geh langsam, hör aufs Summen.'],
    ['echo', '„Schleuse drei abriegeln. Keiner kommt rein, keiner raus.“'],
    ['rade', 'Hier haben wir die ersten Siegel gestochen. Damals hielten wir das für Schutz.']] },
  { place: 'Trümmerstraße', hint: 'Alte Frontlinie', pool: [
    ['rade', 'Jedes Wrack hier stand mal in einer Schlange Richtung Ausgang.'],
    ['lana', 'Die Risse im Asphalt laden noch. Fass nichts an, was blau flackert.'],
    ['echo', '„Sie haben die Wand gesprengt. Lauft, solange sie offen ist!“'],
    ['rade', 'Die Gefallenen tragen meine Nadelarbeit. Ich erkenne jeden Strich.']] },
  { place: 'Industrie-Unterdeck', hint: 'Enge Schächte unter der Stadt', pool: [
    ['lana', 'Über dir liegt die Brücke. Die Rohre führen direkt hinauf.'],
    ['rade', 'Akarin sagte: Druck hält alles zusammen. Bis er es nicht mehr tut.'],
    ['echo', '„Druck steigt. Ventile bleiben zu. Das ist ein Befehl.“'],
    ['lana', 'Hier unten ist mein Funk schwach. Wenn ich schweige, geh weiter.']] },
  { place: 'Hochbrücke', hint: 'Sturm, kein Geländer hält ewig', pool: [
    ['lana', 'Das war unsere Route. Sechs Leute, eine Nacht, keine Rückkehr.'],
    ['rade', 'Hier haben beide Seiten ihre Toten liegen gelassen.'],
    ['echo', '„Relais, hört ihr uns? Die Brücke wackelt. Wir gehen trotzdem.“'],
    ['lana', 'Der Regen stört das Signal. Aber es ist noch da. Es ist noch da.']] },
  { place: 'Asche-Viertel', hint: 'Verbrannter Stadtkern', pool: [
    ['rade', 'Atme flach. Was hier fliegt, war mal Beton und Partikel.'],
    ['echo', '„Kal, hör auf! Wenn du sie öffnest, brennt das ganze Viertel!“'],
    ['lana', 'Die Zeitstempel im Signal springen. Das gefällt mir nicht.'],
    ['rade', 'Zwei Brüder, eine Stadt. Keiner wollte nachgeben.']] },
  { place: 'Nullpunkt', hint: 'Das Zentrum des Bruchs', pool: [
    ['lana', 'Dieselben Worte. Alle vierzig Sekunden dieselben Worte.'],
    ['rade', 'Hier oben ist nichts mehr fest. Auch nicht das, was du weißt.'],
    ['echo', '„Kern halten.“ — „Nein. Lass ihn los.“'],
    ['lana', 'Ich bleib auf dem Kanal. Egal, was wir da hören.']] }
];
export const DEEP = { place: 'Tiefe Zone', hint: 'Der Riss geht weiter auf', pool: [
  ['lana', 'Das Signal ist still. Die Risse sind es nicht.'],
  ['rade', 'Die Stadt heilt nicht von allein. Irgendwer muss da runter.'],
  ['echo', '„Ist der Krieg vorbei?“'],
  ['lana', 'Neue Messwerte, tiefer als alles bisher. Sei vorsichtig.']] };

export const actFor = n => ACTS[Math.floor((n - 1) / 5)] || DEEP;

// Feste Meilensteine, je Welt einmal
export const MILESTONES = {
  1: ['lana', 'Hörst du mich? Gut. Bleib weg vom tiefen Wasser, da unten liegen noch geladene Container.'],
  5: ['lana', 'Die Schleuse ist noch abgeriegelt. Der Typ dahinter hat nie den Befehl bekommen aufzuhören.'],
  6: ['rade', 'Ab hier war Front. Wo der Asphalt blau reißt, hat Kal die Leitungen gesprengt.'],
  10: ['rade', 'Das da vorn ist kein Mensch mehr. Nur noch Kals Strom ohne Körper drumherum.'],
  11: ['lana', 'Acht Jahre war niemand hier unten. Die Schächte führen zur Brücke.'],
  15: ['rade', 'Akarin hat diesen Riegel selbst abgenommen. Brich ihn auf, dann sehen wir, was oben noch steht.'],
  16: ['lana', 'Das Signal ist echt. Es kommt aus dem Asche-Viertel. Geh über die Brücke, ich halte den Kanal.'],
  20: ['lana', 'Ich hab ein Abzeichen meines Trupps gefunden. Der Kommandant am Westkopf weiß, wo sie sind.'],
  21: ['rade', 'Akarin wollte die Stadt retten. Kal wollte verhindern, dass sie zur Waffe wird. Das ist das Ergebnis.'],
  25: ['rade', 'Drei Siegel auf einem Arm. Meine Handschrift. Er hört nicht mehr auf Schmerz. Mach es kurz.'],
  26: ['lana', 'Das ist der Bruch. Mein Trupp funkt von genau hier.'],
  30: ['lana', 'Das Signal war eine Schleife aus der Nacht des Bruchs. Aber da vorn endet es, für uns alle.']
};

export const BOSSES = {
  5: 'Schleusen-Wächter', 10: 'Kals Nachhall', 15: 'Brücken-Riegel',
  20: 'Brücken-Kommandant', 25: 'Der Ausgebrannte', 30: 'Akarin & Kal · Die Resonanz'
};
const ELITES = ['Sperr-Wächter', 'Strom-Echo', 'Überprägter'];
export const bossName = n => BOSSES[n] || ELITES[(n / 5) % ELITES.length];

// Reaktionen auf das, was gerade passiert ist
export const REACTIONS = {
  orb: ['lana', 'Deine Spur glüht noch da vorn. Hol sie dir zurück.'],
  inkLost: ['rade', 'Tinte wäscht sich ab. Narben nicht.'],
  died: ['lana', 'Du bist wieder auf dem Gerät. Lass dir diesmal Zeit.'],
  retry: ['rade', 'Du lebst noch. Also merk dir diesmal, wann die Deckung bricht.'],
  inked: ['rade', 'Die Tinte sitzt noch heiß. Nutz sie, und stirb nicht, sonst war es umsonst.'],
  marked: ['rade', 'Das bleibt. Gewöhn dich dran, bevor du dich darauf verlässt.'],
  symbiose: ['lana', 'Mein Messgerät dreht durch. Kern und Strom gleichzeitig? Das hielt seit dem Bruch niemand.']
};
export const TWIST = ['lana', 'Warte. Die Störung ist weg. Da funkt jemand, jetzt, von der anderen Seite.'];

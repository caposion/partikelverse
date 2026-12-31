// Fähigkeiten des linken Arms je Zeichen und Element: nur Namen und Texte.
// Fehlt ein Element bei einem Zeichen, gilt die ursprüngliche Fähigkeit aus HELPER.
import { HELPER } from '../combat/strikeMarks.js';

export const ARM_MOVES = {
  riss: {
    electric: ['DONNERSCHLAG', 'Stoß rundum, der betäubt'],
    water: ['FLUTSTOSS', 'Breite Welle nach vorn'],
    smoke: ['QUALMSTOSS', 'Wirft Gegner weg und hinterlässt Sichtwand'],
    acoustic: ['SCHREI', 'Schallkegel, der Gegner umwirft'],
    frost: ['EISRAMME', 'Stößt nach vorn und friert'],
    bio: ['SAMENWURF', 'Eine Kapsel platzt und vergiftet'],
    mind: ['VERSTOSSEN', 'Gegner weichen verwirrt zurück'],
    metal: ['RAMMBOCK', 'Ein Ziel, sehr hart'],
    crystal: ['SCHROTSPLITTER', 'Splitterfächer nach vorn']
  },
  lichtenberg: {
    fire: ['FEUERADERN', 'Brennende Linien am Boden'],
    water: ['RINNSALE', 'Wasserarme bremsen mehrere Gegner'],
    smoke: ['SCHWADENFINGER', 'Blendet mehrere Gegner'],
    acoustic: ['KETTENHALL', 'Ein Ton springt und stößt'],
    frost: ['REIFNETZ', 'Friert mehrere Gegner ein'],
    bio: ['WURZELGRIFF', 'Wurzeln halten fest'],
    mind: ['GEDANKENBAND', 'Zwei verbundene Gegner teilen Schaden'],
    metal: ['DRAHTSCHLINGEN', 'Ziehen mehrere Gegner zusammen'],
    crystal: ['ADERKRISTALL', 'Spitzen wachsen entlang der Äste']
  },
  spiral: {
    electric: ['MAGNETFELD', 'Zieht Gegner zusammen und schockt'],
    fire: ['FEUERSÄULE', 'Zieht Gegner in eine Flamme'],
    smoke: ['WINDHOSE', 'Wandernder Wirbel, der verdeckt'],
    acoustic: ['BRUMMKREIS', 'Zieht zusammen und lähmt'],
    frost: ['SCHNEETREIBEN', 'Zieht zusammen und friert'],
    bio: ['RANKENWINDE', 'Eine Ranke holt ein Ziel heran'],
    mind: ['SINNESTAUMEL', 'Gegner schlagen ins Leere'],
    metal: ['SPÄNESTURM', 'Scharfer Wirbel aus Metall'],
    crystal: ['PRISMA', 'Drehende Splitter werfen Geschosse zurück']
  },
  ring: {
    electric: ['FUNKENSCHIRM', 'Geschosse verglühen'],
    fire: ['HITZEWALL', 'Ring verbrennt Geschosse und Nahe'],
    water: ['WASSERGLOCKE', 'Kuppel, die Geschosse schluckt'],
    smoke: ['DUNSTKREIS', 'Schützen verlieren dich'],
    frost: ['EISREIF', 'Fängt Geschosse und friert Nahe'],
    bio: ['SPORENSCHIRM', 'Eine Wolke schluckt Geschosse'],
    mind: ['UMLENKEN', 'Geschosse drehen auf die Gegner'],
    metal: ['SCHILDRING', 'Kreisende Platten blocken'],
    crystal: ['SPIEGELKRANZ', 'Wirft Geschosse zurück']
  },
  wabe: {
    electric: ['STROMZAUN', 'Wand, die schockt'],
    fire: ['FEUERWAND', 'Brennt beim Durchlaufen'],
    water: ['WASSERVORHANG', 'Bremst Gegner und Geschosse'],
    smoke: ['RAUCHWAND', 'Breit, nimmt die Sicht'],
    acoustic: ['BRUMMWAND', 'Stößt Gegner zurück'],
    frost: ['EISWAND', 'Dicke Wand, friert Angreifer'],
    bio: ['DORNENHECKE', 'Hält fest und sticht'],
    mind: ['SCHEINWAND', 'Gegner halten sie für dich'],
    crystal: ['SPIEGELWAND', 'Deckung, die Geschosse zurückwirft']
  },
  leit: {
    electric: ['BLITZLEINE', 'An den Gegner heran und schocken'],
    fire: ['GLUTPEITSCHE', 'Gegner heranziehen, er brennt'],
    water: ['WASSERLEINE', 'Holt Gegner zu dir'],
    smoke: ['DUNSTZUG', 'Ungesehen zu einem Ziel'],
    acoustic: ['STIMMSAITE', 'Gespannte Saite, an der Gegner stolpern'],
    frost: ['EISANKER', 'Gegner festfrieren und hingleiten'],
    bio: ['FANGRANKE', 'Zieht dich zur Deckung oder Kleine zu dir'],
    mind: ['MARIONETTE', 'Ein Gegner greift seine Leute an'],
    crystal: ['LICHTFADEN', 'Ein Strahl zieht dich und schneidet']
  },
  impuls: {
    fire: ['ZÜNDTAKT', 'Drei Feuerstöße'],
    water: ['BRANDUNG', 'Zwei Wellen, hin und zurück'],
    smoke: ['ATEMZUG', 'Saugt ein und pustet aus'],
    acoustic: ['BASS', 'Drei Schläge, der letzte wirft um'],
    frost: ['KÄLTESCHUB', 'Alles Nahe wird langsam'],
    bio: ['POCHEN', 'Heilt dich, während es Gegner trifft'],
    mind: ['STILLSTAND', 'Gegner vergessen kurz anzugreifen'],
    metal: ['AMBOSS', 'Ein Hieb in den Boden'],
    crystal: ['GLOCKENSPLITTER', 'Splitter in drei Takten']
  }
};

const key = m => (m === 'waben' ? 'wabe' : m);
export const armKey = (mark, elem) => (ARM_MOVES[key(mark)]?.[elem] ? `h_${key(mark)}_${elem}` : `h_${key(mark)}`);
// [Name, Text] der Fähigkeit, die dieses Zeichen am linken Arm für dieses Element bedeutet
export const helperInfo = (mark, elem) => ARM_MOVES[key(mark)]?.[elem] || HELPER[key(mark)] || null;

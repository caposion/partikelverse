// Ränge der Zeichen (+1 bis +3): Preise, Freischaltung, Texte. Male bleiben für immer, Tattoo-Ränge halbiert der Tod.
import { state } from '../state.js';
import { save, change, saveStamp } from '../progress.js';
import { MARK_NAMES } from './universeData.js';

export const RANK_COST = { m: [500, 1200, 2500], t: [200, 500, 1000] };
export const RANK_BOSS = [10, 20, 30]; // Rang 1/2/3 nach dem Boss dieses Gebiets

// Jedes Körperteil hat eigene Aufstiege, auch beim selben Zeichen:
// Waffenarm = Angriff nach vorn, Helferarm = Kontrolle, Brust = Antwort auf Treffer, Beine = Absprung und Landung
export const BODY_RANKS = {
  rightArm: {
    riss: ['ein Riss läuft geradeaus und trifft alles auf seiner Linie', 'er bricht Deckungen und Blocks auf', 'Spaltung: der Riss teilt sich in drei'],
    lichtenberg: ['der Getroffene lädt sich auf und entlädt sich kurz darauf', 'die Entladung trifft auch Nebenstehende', 'Gewitterspitze: er entlädt sich dreimal'],
    spiral: ['Bohrer: zwei Nachtreffer', 'der Bohrer trifft auch, wer dahinter steht', 'Durchschlag: zuletzt schleudert er alle davon'],
    ring: ['Druckwelle nach vorn', 'sie drängt Gegner zurück', 'Doppelschlag: eine zweite, größere Welle'],
    wabe: ['unter dem Getroffenen wächst eine Stachelwabe', 'sie hält Gegner fest', 'Wabenfeld: drei Waben auf einmal'],
    leit: ['verbindet den Getroffenen mit dem nächsten Gegner', 'die Leitung zieht beide zusammen', 'Stromkreis: sie entlädt sich noch einmal'],
    impuls: ['betäubt länger', 'Rückschlag: dein nächster Schlag kommt sofort', 'Herzschlag: jeder Getroffene gibt Partikel zurück']
  },
  leftArm: {
    riss: ['stößt alle ringsum von dir weg', 'Weggestoßene stocken kurz', 'Kluft: vor dir bleibt ein Graben, der bremst'],
    lichtenberg: ['hinterlässt vor dir ein Blitzfeld', 'das Feld bremst', 'Käfig: am Ende lähmt es alle darin'],
    spiral: ['reißt den entferntesten Gegner heran', 'reißt zwei heran', 'Herangerissene sind kurz betäubt'],
    ring: ['ein Schallring um dich schluckt Geschosse', 'er hält doppelt so lange', 'Widerhall: er wirft sie zurück'],
    wabe: ['kurzer Schutz nach dem Einsatz', 'der Schutz fängt Geschosse im Rücken ab', 'Vorrat: endet der Schutz, bekommst du Partikel'],
    leit: ['deine Konstrukte schießen auf den nächsten Gegner', 'jedes trifft zwei Gegner', 'Rückruf: lose Partikel kommen sofort zu dir'],
    impuls: ['Gegner ringsum zögern mit dem Angriff', 'sie werden auch langsamer', 'Stillstand: wer nah steht, ist betäubt']
  },
  torso: {
    riss: ['Stoß reicht weiter', 'bricht Deckungen und Blocks auf', 'Nachbeben: der Stoß kommt ein zweites Mal'],
    lichtenberg: ['springt auf einen Gegner mehr', 'Getroffene stocken kurz', 'Gewitter: stirbt ein Getroffener, springt die Kette weiter'],
    spiral: ['Sog greift weiter', 'Herangezogene werden langsam', 'Mahlstrom: der Wirbel fängt Geschosse und schleudert sie zurück'],
    ring: ['Welle reicht weiter', 'Welle hinterlässt eine Spur deines Elements', 'Echo: die Welle läuft zurück und trifft erneut'],
    wabe: ['kurzer Schutz nach dem Einsatz', 'der Schutz fängt Geschosse im Rücken ab', 'Bienenstock: endet der Schutz, platzt er als Stoß'],
    leit: ['die Leitung erfasst einen Gegner weiter weg', 'erfasst ein zweites Ziel', 'Kurzschluss: deine Konstrukte entladen sich'],
    impuls: ['betäubt länger', 'betäubt auch Nebenstehende', 'Herzschlag: Betäubungen geben Partikel zurück']
  },
  legs: {
    riss: ['am Absprung bricht der Boden auf', 'bei der Landung noch einmal', 'Spalte: auch der Weg dazwischen reißt auf'],
    lichtenberg: ['eine Blitzspur trifft alle auf deinem Weg', 'du läufst danach kurz schneller', 'Kettensprung: der nächste Ausweichschritt ist schneller bereit'],
    spiral: ['am Absprung bleibt ein Sog, der Gegner festhält', 'Herangezogene werden langsam', 'der Sog schluckt auch Geschosse'],
    ring: ['die Landung hinterlässt ein Feld deines Elements', 'das Feld ist größer', 'es platzt am Ende'],
    wabe: ['kurzer Schutz bei der Landung', 'der Schutz fängt Geschosse im Rücken ab', 'Köder: am Absprung platzt eine Wabe'],
    leit: ['lose Partikel kommen bei der Landung zu dir', 'du läufst danach kurz schneller', 'Erdung: die Landung entlädt sich auf zwei Gegner'],
    impuls: ['wer bei der Landung nah steht, stockt', 'du läufst danach kurz schneller', 'Herzschlag: jeder davon gibt Partikel zurück']
  }
};
export const HEAD_RANKS = {
  riss: ['erkennt Brüchiges weiter weg', 'zeigt angeschlagene Gegner', 'zerschlagene Deckung splittert auf Gegner'],
  lichtenberg: ['erkennt Gruppen früher', 'zeigt den Anführer', 'fällt der Anführer, stocken die anderen'],
  spiral: ['Flugbahn länger sichtbar', 'zeigt den Einschlagpunkt', 'Parade lenkt Geschosse zum Gegner zurück'],
  ring: ['Pfeile zeigen den Abstand', 'Pfeile blinken vor einem Angriff', 'du parierst auch nach hinten'],
  wabe: ['zeigt, wie weit ein Fass reicht', 'zeigt auch Bodengefahren', 'schwere Schläge zünden Fässer aus der Ferne'],
  leit: ['größerer Markierbereich', 'Konstrukte zielen auf Markierte', 'stirbt ein Markierter, springt die Markierung weiter']
};

// Auge und Herz: je Element eigene Ränge
export const EYE_RANKS = {
  fire: ['zeigt auch angeschlagene Gegner', 'wer gerade ausholt, fängt an zu brennen', 'Feuerbestattung: Gefallene flammen auf'],
  electric: ['Angriffsbahnen sind länger', 'auch anstürmende Gegner zeigen ihre Bahn', 'Erdung: der erste Angreifer wird kurz gelähmt'],
  water: ['Partikel kommen von weiter her', 'Partikel kommen noch weiter her und schneller', 'Sog: zurückkehrende Partikel verletzen Gegner'],
  acoustic: ['hört auch nahe Gegner im Rücken', 'Pfeile warnen rot, wenn einer ausholt', 'Nachhall: ein Angreifer im Rücken wird betäubt'],
  metal: ['der Ladeschild ist größer', 'er schützt rundum', 'Gegenschlag: abgelenkte Geschosse treffen doppelt'],
  crystal: ['die Spiegelung reicht weiter', 'gespiegelte Geschosse treffen härter', 'Splitterregen: eine Parade trifft alle ringsum'],
  mind: ['sieht die nächsten zwei Angreifer', 'sieht die nächsten drei', 'Zweifel: der nächste Angreifer zögert'],
  frost: ['die Zeit bleibt länger langsam', 'noch länger', 'Eisblick: eine Parade friert Gegner ringsum ein'],
  smoke: ['das Trugbild hält länger', 'noch länger', 'Rauchbombe: das Trugbild platzt'],
  bio: ['Gegner hinterlassen öfter Zellen', 'noch öfter', 'Überfluss: bei vollem Leben geben Zellen Partikel']
};
export const HEART_RANKS = {
  metal: ['die Platte ist schneller wieder bereit', 'noch schneller', 'Bersten: die Platte sprengt Angreifer weg'],
  fire: ['Angreifer brennen länger', 'noch länger', 'Lauffeuer: der Brand springt auf Nebenstehende'],
  frost: ['Angreifer bleiben länger gefroren', 'noch länger', 'Eisbruch: auch Nebenstehende frieren ein'],
  crystal: ['Splitter reichen weiter', 'noch weiter', 'Kristallmantel: Splitter fangen auch Geschosse'],
  water: ['der Stoß beim Blocken reicht weiter', 'noch weiter', 'Quelle: Blocken heilt ein wenig'],
  bio: ['der zweite Atem gibt mehr Leben', 'noch mehr', 'Dritter Atem: zweimal je Gebiet'],
  acoustic: ['der schwere Schlag bricht Geschosse weiter weg', 'noch weiter', 'Donnerschrei: er betäubt Gegner vor dir'],
  electric: ['die Notentladung kommt früher', 'und öfter', 'Rückfluss: sie gibt Partikel zurück'],
  smoke: ['stilles Stehen wirkt schneller', 'noch schneller', 'Verschwunden: auch Nahkämpfer verlieren dich'],
  mind: ['Fäden bremsen stärker', 'noch stärker', 'Nervenbrand: gefangene Gegner nehmen Schaden']
};
export const signKey = m => (m === 'waben' ? 'wabe' : m);

// Welches Zeichen wirkt an dieser Stelle? Tattoo geht vor, schlafende Male zählen nicht
export function signAt(zone) {
  const p = state.player, ink = p.ink?.[zone === 'torso' ? 'chest' : zone];
  if (ink) return { kind: 't', sign: signKey(ink), key: `t:${zone}:${signKey(ink)}` };
  const m = p.zones?.[zone]?.m;
  return m && m !== 'none' ? { kind: 'm', sign: signKey(m), key: `m:${zone}:${signKey(m)}` } : null;
}

let cache = null, stamp = -1, owner = null;
function ranks() {
  if (!cache || stamp !== saveStamp() || owner !== state.selectedCharId) { cache = save().ranks || {}; stamp = saveStamp(); owner = state.selectedCharId; }
  return cache;
}

// Ränge gibt es nur in der Story
export function rankOf(zone) {
  if (state.gameMode !== 'story') return 0;
  const at = signAt(zone);
  return at ? ranks()[at.key] || 0 : 0;
}

// Was der nächste Rang bringt und warum er gerade nicht geht
export function rankInfo(zone) {
  const at = signAt(zone);
  if (!at || state.gameMode !== 'story') return null;
  const organ = at.sign === 'auge' ? EYE_RANKS : at.sign === 'herz' ? HEART_RANKS : null;
  const texts = organ ? organ[state.currentEval?.t1.elem] : (zone === 'head' ? HEAD_RANKS : BODY_RANKS[zone])?.[at.sign];
  if (!texts) return null;
  const s = save(), rank = s.ranks?.[at.key] || 0, next = rank + 1;
  const info = { ...at, rank, texts, name: organ ? (at.sign === 'auge' ? 'Auge' : 'Herz') : at.kind === 't' ? 'Tattoo' : MARK_NAMES[at.sign] };
  if (next > 3) return { ...info, block: 'Höchster Rang' };
  const cost = RANK_COST[at.kind][rank], other = Object.entries(s.ranks || {}).some(([k, v]) => v === 3 && k !== at.key);
  const block = (s.far || 0) < RANK_BOSS[rank] ? `erst nach dem Boss in Gebiet ${RANK_BOSS[rank]}`
    : next === 3 && other ? 'nur ein Zeichen darf auf +3'
      : s.res < cost ? `✦ ${cost - s.res} fehlen` : '';
  return { ...info, next, cost, block };
}

export function buyRank(zone) {
  const i = rankInfo(zone);
  if (!i || i.block) return false;
  const s = change(x => { x.res -= i.cost; x.ranks = { ...x.ranks, [i.key]: i.next }; });
  if (state.story) state.story.res = s.res;
  return true;
}

// Aussehen der Spielfigur: Vorgabe aus dem Skin-Generator, im Editor überschreibbar (reine Daten)
const HAIR = { tousled: 'stachel', short: 'kurz', ponytail: 'zopf', bun: 'dutt', long: 'lang', mohawk: 'irokese', bald: 'glatze' };
const hex = v => '#' + (v >>> 0).toString(16).padStart(6, '0').slice(-6);
const round = v => Math.round(v * 100) / 100;

// Körperform ist reine Optik: gleiche Werte, gleiche Fähigkeiten
export const BODIES = [['m', 'Mann'], ['f', 'Frau']];

export const HEADGEAR = [['ohne', 'Ohne'], ['headband', 'Stirnband'], ['goggles', 'Schutzbrille'], ['visor', 'Visier'], ['mask', 'Maske'], ['headphones', 'Kopfhörer'], ['hood', 'Kapuze']];

export const OUTFITS = [['vest', 'Weste'], ['suit', 'Einsatzanzug'], ['jacket', 'Jacke'], ['coat', 'Mantel'], ['parka', 'Parka'], ['armor', 'Panzer'], ['harness', 'Gurtzeug']];
export const ACCESSORIES = [['scarf', 'Schal'], ['cape', 'Umhang'], ['pauldrons', 'Schulterplatten'], ['bracers', 'Armschienen'], ['knees', 'Knieschützer'], ['bandolier', 'Schultergurt'], ['backpack', 'Rucksack'], ['tank', 'Tanks'], ['gears', 'Zahnräder']];
// Auf dem Rücken ist nur für eins davon Platz, sonst stecken die Teile ineinander
export const BACK_ITEMS = ['cape', 'backpack', 'tank', 'gears', 'riegel', 'mantel', 'nachtmantel'];
const SLOTS = [BACK_ITEMS, ['pauldrons', 'schleuse', 'glutplatten']]; // Rücken, Schultern
export function oneOnBack(acc) {
  return SLOTS.reduce((list, slot) => {
    const last = [...list].reverse().find(id => slot.includes(id));
    return list.filter(id => !slot.includes(id) || id === last);
  }, acc);
}

export const PATTERNS = [['ohne', 'Glatt'], ['abnutzung', 'Abgenutzt'], ['flicken', 'Flicken'], ['streifen', 'Streifen'], ['tarn', 'Tarnmuster'], ['zweifarbig', 'Zweifarbig']];
export const BROWS = [['normal', 'Normal'], ['dick', 'Kräftig'], ['duenn', 'Schmal'], ['ohne', 'Ohne']];
export const SCRATCHES = [['ohne', 'Ohne'], ['wange', 'Wange'], ['auge', 'Übers Auge'], ['nase', 'Nasenrücken']];
export const PAINTS = [['ohne', 'Ohne'], ['streifen', 'Wangenstreifen'], ['band', 'Augenband'], ['stirn', 'Stirnstreifen'], ['kinn', 'Kinnstrich']];

export function defaultAppearance(ch, look) {
  const b = ((ch.mass ?? 55) - 55) / 100;
  let n = 0;
  for (const c of `${ch.lookName ?? ch.name}|${ch.lookNick ?? ch.nick}|${ch.seed}|${ch.skinVariant || 0}`) n = (n * 31 + c.codePointAt(0)) >>> 0;
  let hair = HAIR[look.hair] || 'kurz';
  if (ch.skinVariant || ch.custom) {
    if (look.hair === 'long' && n % 2) hair = 'bob';
    if (look.hair === 'tousled' && n % 3 === 0) hair = 'locken';
  }
  return {
    hair, beard: look.beard ? 'voll' : 'ohne', hairColor: hex(look.hairColor), skin: hex(look.skin),
    top: look.outfit === 'vest' ? 'weste' : 'langarm', topColor: hex(look.top), pantsColor: hex(look.pants),
    boots: look.outfit === 'suit' ? 0.5 : 0.3, gloves: ['armor', 'suit', 'parka'].includes(look.outfit) ? 'ja' : 'nein',
    head: look.head || 'ohne',
    outfit: look.outfit, acc: look.extras.filter(e => ACCESSORIES.some(([id]) => id === e)),
    pattern: 'abnutzung', color2: hex(look.accent), brows: 'normal', scratch: 'ohne', paint: 'ohne', paintColor: '#b8342a',
    body: 'm', height: 1, shoulders: round(1 + b * 0.4), chest: round(1 + b * 0.45), waist: round(1 + b * 0.6), hips: round(1 + b * 0.25),
    arms: round(1 + b * 0.8), legs: round(1 + b * 0.55)
  };
}

// Die Körperform wird bei der Erschaffung festgelegt (ch.body) und bleibt
export function appearanceOf(ch, look) {
  const a = { ...defaultAppearance(ch, look), ...(ch.appearance || {}) };
  return { ...a, body: ch.body || a.body, acc: oneOnBack(a.acc) };
}

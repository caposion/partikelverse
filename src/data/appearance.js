// Aussehen der Spielfigur: Vorgabe aus dem Skin-Generator, im Editor überschreibbar (reine Daten)
const HAIR = { tousled: 'stachel', short: 'kurz', ponytail: 'zopf', bun: 'dutt', long: 'lang', mohawk: 'irokese', bald: 'glatze' };
const hex = v => '#' + (v >>> 0).toString(16).padStart(6, '0').slice(-6);
const round = v => Math.round(v * 100) / 100;

export const HEADGEAR = [['ohne', 'Ohne'], ['headband', 'Stirnband'], ['goggles', 'Schutzbrille'], ['visor', 'Visier'], ['mask', 'Maske'], ['headphones', 'Kopfhörer'], ['hood', 'Kapuze']];

export function defaultAppearance(ch, look) {
  const b = ((ch.mass ?? 55) - 55) / 100;
  let n = 0;
  for (const c of `${ch.name}|${ch.nick}|${ch.seed}|${ch.skinVariant || 0}`) n = (n * 31 + c.codePointAt(0)) >>> 0;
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
    height: 1, shoulders: round(1 + b * 0.4), chest: round(1 + b * 0.45), waist: round(1 + b * 0.6), hips: round(1 + b * 0.25),
    arms: round(1 + b * 0.8), legs: round(1 + b * 0.55)
  };
}

export const appearanceOf = (ch, look) => ({ ...defaultAppearance(ch, look), ...(ch.appearance || {}) });

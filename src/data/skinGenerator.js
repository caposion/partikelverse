// Skin-Generator: erzeugt aus Name, Fähigkeiten und DNA-Werten immer denselben Look (reine Daten, kein 3D)
import { mulberry32 } from './dnaEngine.js';

export const HAIR_STYLES = ['tousled', 'short', 'ponytail', 'bun', 'long', 'mohawk', 'bald'];

// Handgestaltete Skins der fünf Stammfiguren
const SIGNATURE = {
  'vex|feuer': { title: 'Glutklinge', skin: 0xe8ad80, hair: 'tousled', hairColor: 0x241c22, eyes: 0x241a20, outfit: 'vest', top: 0x55503f, accent: 0x3f3a35, pants: 0x57503c, leather: 0x5c4230, head: null, beard: false, extras: ['scarf'] },
  'sog|wasser': { title: 'Tiefenströmung', skin: 0xc98d68, hair: 'ponytail', hairColor: 0x1d4f66, eyes: 0x0e5a6b, outfit: 'suit', top: 0x14586e, accent: 0x2fd0c0, pants: 0x103a4c, leather: 0x0d2731, head: 'headband', beard: false, extras: ['pauldrons', 'tank'] },
  'raster|signal': { title: 'Netzwächter', skin: 0xd9a988, hair: 'short', hairColor: 0xaaa6ad, eyes: 0x5a3a86, outfit: 'coat', top: 0x2e2744, accent: 0xfbbf24, pants: 0x26202f, leather: 0x171320, head: 'visor', beard: true, extras: ['orbit'] },
  'spindel|metall': { title: 'Stahlspindel', skin: 0x9a6444, hair: 'bun', hairColor: 0x3a1f1a, eyes: 0x2b1b14, outfit: 'armor', top: 0x6f7885, accent: 0xd8dde6, pants: 0x3d424c, leather: 0x23262d, head: 'headphones', beard: false, extras: ['pauldrons', 'gears'] },
  'bob|kaelte': { title: 'Frostläufer', skin: 0xe0b298, hair: 'bald', hairColor: 0x8a8078, eyes: 0x2a6f9e, outfit: 'parka', top: 0x44627a, accent: 0xf1f4f6, pants: 0x34404c, leather: 0x2b2a30, head: 'goggles', beard: true, extras: ['orbit'] }
};

// Wörter im Namen oder Spitznamen prägen den Look mit
const NAME_HINTS = [
  [/schatten|nacht|raven|rabe|ghost|geist/i, { head: 'hood', top: 0x26222e, accent: 0x5b4a78 }],
  [/frost|eis|schnee|winter/i, { outfit: 'parka', accent: 0xf1f4f6 }],
  [/funke|glut|blaze|flamme|phoenix/i, { hair: 'mohawk', hairColor: 0xc2471c }],
  [/wolf|bär|baer|ox|stier/i, { beard: true, outfit: 'parka' }],
  [/stahl|eisen|iron|titan/i, { outfit: 'armor' }],
  [/doc|prof|weise|sage/i, { outfit: 'coat', head: 'visor' }]
];

const EFFECT = { fire: 'flame', electric: 'spark', water: 'bubble', metal: 'gear', crystal: 'shard', bio: 'leaf', acoustic: 'wave', frost: 'shard', smoke: 'smoke', mind: 'cube' };

function hash(text) {
  let h = 2166136261;
  for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mix(a, b, t) {
  const ch = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
}

export function generateSkin(evalDef) {
  const ch = evalDef.raw || {};
  const c1 = evalDef.colorHex ?? 0x38bdf8, c2 = evalDef.accentHex ?? 0xfb923c;
  const elem1 = evalDef.t1?.elem || 'fire', elem2 = evalDef.t2?.elem || 'crystal';
  const effects = { main: EFFECT[elem1] || 'shard', side: EFFECT[elem2] || 'shard', c1, c2 };

  const sig = !ch.skinVariant && SIGNATURE[`${String((ch.lookNick ?? ch.nick) || '').toLowerCase()}|${ch.t1}`];
  if (sig) return { ...sig, effects };

  const rng = mulberry32(hash([ch.lookName ?? ch.name, ch.lookNick ?? ch.nick, ch.archetype, ch.path, ch.t1, ch.t2, ch.mastery, ch.seed, ch.skinVariant || 0].join('|')));
  const pick = list => list[Math.floor(rng() * list.length)];
  const age = ch.age ?? 30;

  const outfits = { entropy: ['vest', 'vest', 'suit', 'coat'], matter: ['armor', 'armor', 'suit', 'parka', 'vest'], mind: ['coat', 'coat', 'suit', 'parka'] }[ch.archetype] || ['vest'];
  const pathExtra = { 1: 'gears', 2: 'scarf', 3: 'tank', 4: 'pauldrons', 5: 'cape', 6: 'orbit' }[ch.path] || 'scarf';
  const base = pick([0x2f3440, 0x45382f, 0x33402f, 0x40283a, 0x29384f, 0x4a4a4f]);

  const skin = {
    skin: pick([0xf2c7a5, 0xe8ad80, 0xc98d68, 0x9a6444, 0x6e4530]),
    hair: pick(HAIR_STYLES),
    hairColor: age >= 50 ? pick([0xaaa6ad, 0xd8d4d0, 0x6f6a70]) : rng() < 0.25 ? mix(c1, 0x201820, 0.45) : pick([0x241c22, 0x5a3520, 0x9a5a28, 0xd8b56a, 0x7a2c20]),
    eyes: mix(c1, 0x101014, 0.55),
    outfit: pick(outfits),
    top: mix(base, c1, 0.28),
    accent: mix(c2, 0x202020, 0.15),
    pants: mix(base, 0x15141a, 0.35),
    leather: pick([0x5c4230, 0x2b2a30, 0x171320, 0x6a4a2a]),
    head: pick([null, null, 'headband', 'goggles', 'visor', 'mask', 'headphones', 'hood']),
    beard: age >= 32 && rng() < 0.3,
    extras: [pathExtra]
  };
  if (rng() < 0.4) skin.extras.push(pick(['scarf', 'pauldrons', 'cape', 'orbit'].filter(e => e !== pathExtra)));

  const label = `${(ch.lookName ?? ch.name) || ''} ${(ch.lookNick ?? ch.nick) || ''}`;
  NAME_HINTS.forEach(([re, change]) => { if (re.test(label)) Object.assign(skin, change); });

  skin.extras = [...new Set(skin.extras)];
  skin.effects = effects;
  skin.title = `${evalDef.formName || 'Partikel'} · ${{ vest: 'Kampfweste', suit: 'Einsatzanzug', coat: 'Mantel', parka: 'Parka', armor: 'Panzer' }[skin.outfit]}`;
  return skin;
}

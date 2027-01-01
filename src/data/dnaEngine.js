import { weaponTitle, detailOf, BUILDS } from './armForms.js';
import { constructOf, constructName, BUILD, FUSIONS } from './constructForms.js';
import { STRIKE } from '../combat/strikeMarks.js';
import { moveFor } from './moves.js';
import { getTalent, QUIRKS, makeDefaultZones } from './universeData.js';
import { traitLines, DENSITY } from './traits.js';
import { weaponKindOf, WEAPON_NAMES } from './weaponKinds.js';
import { WEGE, MATERIALS } from './wege.js';
import { HEAD_SIGHT } from './markEffects.js';
import { chestInfo } from './chestMoves.js';
import { legTitle } from './legMoves.js';
import { helperInfo } from './armMoves.js';
import { FORM_NAMES, STYLES, FLAVOR, SPECIAL_COLORS } from './forms.js';

export function mulberry32(a) {
  return () => {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Seltene Zustände: je Archetyp einer, nie wählbar
export const RARE_CHANCE = 0.05;
export const RARE_STATES = {
  entropy: { id: 'plasma', name: 'Plasma', text: 'Deine Partikel glühen, Lichtbögen springen über' },
  matter: { id: 'supra', name: 'Suprafluid', text: 'Deine Partikel fließen ohne Reibung an dir hoch' },
  mind: { id: 'kondensat', name: 'Kondensat', text: 'Alle Partikel schwingen in einem einzigen Takt' }
};

export function getTier(density) {
  return density <= 35 ? 'low' : (density <= 70 ? 'mid' : 'high');
}

export function computeDnaCode(ch) {
  const a = { entropy: 'E', matter: 'M', mind: 'G' }[ch.archetype] || 'E';
  return `${a}${ch.path}-${getTalent(ch.t1).code}-${getTalent(ch.t2).code}-D${String(ch.density).padStart(2, '0')}-S${ch.seed}`;
}

export function zonesToRunMarks(zones, gen) {
  const z = zones || makeDefaultZones();
  // Ab gen 4 verändert nur der Schlagarm (rechts) die Attacke
  const armMark = (z.rightArm && z.rightArm.m !== 'none')
    ? z.rightArm.m
    : (!(gen >= 4) && z.leftArm && z.leftArm.m !== 'none' ? z.leftArm.m : 'none');
  return {
    arms: armMark,
    chest: (z.torso && z.torso.m) || 'none',
    legs: (z.legs && z.legs.m) || 'none'
  };
}

// Ab gen 3: je Körperstelle genau, was das angeborene Mal tut
const ZONE_NAMES = { head: 'Kopf', torso: 'Brust', rightArm: 'Rechter Arm', leftArm: 'Linker Arm', legs: 'Beine' };
function markLines(zones, elem, gen) {
  const glide = ['water', 'metal', 'bio', 'frost'].includes(elem);
  const fallback = { riss: 'Düsensprung', lichtenberg: 'Zickzack-Sprint', spiral: glide ? 'Gleiten' : 'Schwebe', ring: 'Ringsprung', wabe: 'Sprung mit Aufschlag', leit: 'Faden-Zug', impuls: elem === 'fire' ? 'Schub' : 'Blitz-Sprint' };
  const legs = Object.fromEntries(Object.entries(fallback).map(([m, name]) => [m, legTitle(m, elem) || name]));
  const arm = { riss: 'Düsenstoß', lichtenberg: 'Kettenfäden', spiral: glide ? 'Peitsche' : 'Nebel', ring: 'Wurfring', wabe: 'Klaue', leit: 'Zug' };
  const weapon = { riss: ' Die Waffe stößt härter.', lichtenberg: ' Schläge springen auf Nachbarn.', spiral: ' Schläge reichen weiter.' };
  return Object.entries(zones).filter(([, z]) => z.m !== 'none').map(([id, z]) => {
    if (gen >= 4 && id === 'rightArm') return `Schlagarm: ${STRIKE[z.m][1]}${z.f ? ' Erzwungen: stärker, kostet beim Auslösen Partikel.' : ''}`;
    if (gen >= 4 && id === 'leftArm') return `Linker Arm (ab Stufe 2): ${helperInfo(z.m, elem)[0]} – ${helperInfo(z.m, elem)[1]}.${z.f ? ' Erzwungen: stärker und teurer.' : ''}`;
    const text = id === 'head' ? HEAD_SIGHT[z.m] : id === 'torso' ? chestInfo(z.m, elem)?.[1]
      : id === 'legs' ? `${legs[z.m]}.`
        : `${arm[z.m]} (ab Stufe 2).${id === 'rightArm' ? weapon[z.m] || '' : ''}`;
    return `${ZONE_NAMES[id]}: ${text}`;
  });
}

export function evaluateChar(ch) {
  const t1 = getTalent(ch.t1);
  const t2 = getTalent(ch.t2);
  const zones = ch.zones || makeDefaultZones();
  const rng = mulberry32((ch.seed || 48291) + ch.density * 17 + ch.path * 97);

  // 80/20 organic density drift
  const driftRoll = rng();
  const effectiveDensity = Math.max(1, Math.min(100, ch.density + Math.round((driftRoll - 0.5) * 18)));
  const tier = getTier(effectiveDensity);
  const intendedTier = getTier(ch.density);
  const deviated = tier !== intendedTier;

  const quirkRoll = rng();
  // Ab gen 2 gehört die Eigenart zum Weg und wirkt im Kampf; ältere Charaktere bleiben wie sie waren
  const weg = ch.gen >= 2 ? WEGE[ch.path] : null;
  const eigen = weg ? weg.eigen[Math.floor(quirkRoll * weg.eigen.length)] : null;
  const quirk = eigen ? `${eigen[1]}: ${eigen[2]}` : QUIRKS[Math.floor(quirkRoll * QUIRKS.length)];

  // Ab gen 3: Form innerhalb der Dichtestufe und bei großer Abweichung eine seltene Farbe
  let form = null, special = null;
  if (ch.gen >= 3) {
    const index = Math.floor(rng() * 3);
    form = { index, ...STYLES[index], label: FORM_NAMES[t1.id][tier][index] };
    const pick = SPECIAL_COLORS[t1.id][rng() < 0.5 ? 0 : 1];
    if (Math.abs(Math.round((driftRoll - 0.5) * 18)) >= 8) special = { name: pick[0], css: pick[1], base: t1.c1 };
  }

  const css1 = (ch.overrideColors && ch.overrideColors[0]) || special?.css || t1.c1;
  const css2 = (ch.overrideColors && ch.overrideColors[1]) || t2.c1;
  const colorHex = parseInt(css1.replace('#', ''), 16);
  const accentHex = parseInt(css2.replace('#', ''), 16);

  let bindType = tier === 'low' ? 'Gasförmig' : (tier === 'mid' ? 'Fluid' : 'Kristallin');
  if (ch.archetype === 'mind') bindType = 'Fasrig';
  if (t1.id === 'metall' && tier === 'low') bindType = 'Fluid';
  // Ab gen 6: etwa jeder zwanzigste Charakter bekommt einen seltenen Zustand (nur Aussehen und Bewegung).
  // Eigener Zufall, damit alle anderen Würfe unberührt bleiben
  const rare = ch.gen >= 6 && mulberry32((ch.seed || 48291) ^ 0x5bd1e995)() < RARE_CHANCE ? RARE_STATES[ch.archetype] : null;
  if (rare) bindType = rare.name;

  const markList = Object.values(zones).map(z => z.m);
  const has = m => markList.includes(m);
  const hasForced = Object.values(zones).some(z => z.m !== 'none' && z.f);

  const mass = ch.mass ?? 55;
  const age = ch.age ?? 30;
  const dNorm = (effectiveDensity - 50) / 50;

  const hp = Math.round(92 + mass * 0.42 + (ch.archetype === 'matter' ? 18 : ch.archetype === 'mind' ? -8 : 0));
  const poolMax = Math.round(100 + (ch.archetype === 'matter' ? 28 : 0) + dNorm * 14);
  const regen = Math.max(5, Number(((ch.archetype === 'matter' ? 7.2 : ch.archetype === 'entropy' ? 8.2 : 9.6) - dNorm * 1.8 + (age - 30) * 0.04).toFixed(1)));
  const speed = Number((7.5 - (mass - 50) * 0.014 - (ch.archetype === 'matter' ? 0.45 : 0)).toFixed(2));

  const weaponKind = weaponKindOf(ch, zones);

  let rmbKind = 'dagger';
  if (ch.archetype === 'mind') rmbKind = 'prism';
  else if (t1.elem === 'water' || ch.path === 3) rmbKind = 'anchor';
  else if (t1.elem === 'metal' || ch.id === 'nadia') rmbKind = 'cluster';
  else if (t1.elem === 'frost') rmbKind = 'fan';

  // Synergies & Conflicts (revealed in Step 4)
  const insights = [];
  if (ch.gen >= 3) markLines(zones, t1.elem, ch.gen).forEach(text => insights.push({ type: 'ok', text }));
  else {
    if (has('spiral') && (ch.mastery === 'Schild-Geometrie' || ch.path === 2 || ch.path === 4)) {
      insights.push({ type: 'warn', text: 'Konflikt: Spiral-Mal verringert die flache Block-/Parade-Fläche spürbar.' });
    }
    if (has('spiral')) insights.push({ type: 'ok', text: 'Synergie: Spiral-Mal erhöht Reichweite & Drall-Durchschlag.' });
    if (has('leit')) insights.push({ type: 'ok', text: 'Synergie: Leit-Mal verkürzt Dash-Cooldown & Körper-Routing.' });
    if (has('riss')) insights.push({ type: 'ok', text: 'Synergie: Riss-Narbe erzeugt Hochdruck-Stöße (+Schaden & Rückstoß).' });
    if (has('ring')) insights.push({ type: 'ok', text: 'Synergie: Ring-Mal löst 360°-Schockwellen um den Torso aus.' });
    if (has('lichtenberg')) insights.push({ type: 'ok', text: 'Synergie: Lichtenberg-Narbe spaltet Angriffe in Ketten-Fäden.' });
    if (has('wabe')) insights.push({ type: 'ok', text: 'Synergie: Waben-Mal senkt Konstrukt- und Haltekosten (-20%).' });
  }
  if (hasForced) insights.push({ type: 'warn', text: 'Branding-Preis: Erzwungene Male bringen +12% Schaden bei +12% Verpuffung.' });

  insights.push({ type: 'ok', text: `Dichte ${effectiveDensity} % (${form ? form.label : t1[tier]}): ${DENSITY[tier]}.` });
  if (form) {
    insights.push({ type: 'ok', text: `${form.name}: ${form.text}.` });
    insights.push({ type: 'ok', text: `Archetyp ${FLAVOR[ch.archetype]}.` });
  }
  if (rare) insights.push({ type: 'ok', text: `✦ Seltener Zustand ${rare.name}: ${rare.text}.` });
  if (special) insights.push({ type: 'ok', text: `✦ Seltene Farbe: ${special.name}.` });
  insights.push(...traitLines(ch));
  if (weg) {
    insights.push({ type: 'ok', text: `Weg ${ch.path}: ${weg.spec}.` });
    insights.push({ type: 'ok', text: `Waffe aus ${MATERIALS[ch.t2].name}, Überzug aus ${t1.name.split(' / ')[0]}.` });
  }

  const legRoute = t1.elem === 'fire' ? 'Flammen-Schub & Rückstoß-Sprünge'
    : t1.elem === 'electric' ? 'Blitz-Überladungs-Sprint'
    : (t1.elem === 'water' || t1.elem === 'metal') ? 'Reibungsarmer Gleit-Film'
    : t1.elem === 'frost' ? 'Raureif-Nebel-Sprung'
    : t1.elem === 'mind' ? 'Faden-Zug & Reaktions-Schritt'
    : 'Kristall-Trittplattform';

  const armRoute = has('spiral') ? 'Rotierender Drall-Bohrer'
    : has('riss') ? 'Hochdruck-Düse'
    : has('lichtenberg') ? 'Verzweigte Ketten-Fäden'
    : has('ring') ? 'Torso-Schockwellen-Ringe'
    : `${form ? form.label : t1[tier]}-Fokus`;

  if (ch.gen >= 5) {
    insights.push({ type: 'ok', text: `Konstrukt (ab Stufe 3): ${constructName(ch, tier)}, ${BUILD[tier].name}. ${constructOf(ch).desc.replace(/^./, x => x.toUpperCase())}. Material: ${t1.name.split(' /')[0]}, Nachwirkung beim Zurückholen: ${t2.name.split(' /')[0]}.` });
    insights.push({ type: 'ok', text: `Fusion (ab Stufe 4): ${FUSIONS[ch.archetype].name}. ${FUSIONS[ch.archetype].desc}.` });
  }
  if (ch.gen >= 4) {
    insights.push({ type: 'ok', text: `Waffe: ${weaponTitle(ch)} (${BUILDS[tier].name}, mit ${detailOf(ch).name}). Sie wächst aus dem rechten Arm.` });
    if (!(zones.rightArm && zones.rightArm.m !== 'none')) insights.push({ type: 'ok', text: `Schlagarm: ${STRIKE.none[1]}` });
    if (!(zones.leftArm && zones.leftArm.m !== 'none')) insights.push({ type: 'ok', text: 'Linker Arm: keine zweite Fähigkeit, dafür kostet Blocken 20 % weniger.' });
  }
  insights.push({ type: 'ok', text: `Angriff: ${moveFor(weaponKind).text}.` });

  return {
    raw: ch,
    dnaCode: computeDnaCode(ch),
    t1, t2, tier, effectiveDensity, deviated,
    eigen: eigen ? eigen[0] : null,
    formName: form ? form.label : t1[tier],
    form, special,
    bindType, state: rare ? rare.id : null, rare, quirk,
    css1, css2, colorHex, accentHex, armorColor: 0x1e293b,
    hp, poolMax, regen, speed,
    has, hasForced, insights, legRoute, armRoute,
    runMarks: zonesToRunMarks(zones, ch.gen),
    weaponKind, rmbKind, construct: ch.gen >= 5 ? constructOf(ch) : null,
    lmbName: ch.lmbName || (ch.gen >= 4 ? weaponTitle(ch) : WEAPON_NAMES[weaponKind]),
    rmbName: (ch.gen >= 5 ? constructName(ch, tier) : null) || ch.rmbName || (rmbKind === 'prism' ? 'Prismen-Relais' : rmbKind === 'anchor' ? 'Gezeiten-Anker' : rmbKind === 'cluster' ? 'Metall-Cluster' : rmbKind === 'fan' ? 'Splitterfächer' : 'Splitter-Dolch'),
    recName: ch.recName || (rmbKind === 'cluster' && !(ch.gen >= 5) ? 'Kipp-Punkt' : 'Recycling'),
    bars: {
      kern: Math.min(95, Math.max(10, effectiveDensity + (has('wabe') ? 10 : 0) - (has('spiral') ? 10 : 0))),
      cap: Math.min(95, Math.max(10, Math.round(effectiveDensity * 0.7 + (ch.archetype === 'matter' ? 20 : 0)))),
      mass
    }
  };
}

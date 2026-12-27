// Anlagen aus dem GDD: Meisterschaft, Zweit-Talent, Male, Physis und Archetyp wirken im Kampf
export const MASTERY_TRAITS = {
  'Klingen-Präzision': ['Konter- und Flankentreffer +25 %', m => { m.counterBonus += 0.25; }],
  'Schwerwaffen-Wucht': ['Schwere Schläge deutlich härter, laden etwas länger', m => { m.heavyMult += 0.35; m.chargeMs += 80; }],
  'Fein-Skalpell': ['Leichte Schläge günstiger, dritter Schlag härter', m => { m.lightCost *= 0.75; m.finisherMult += 0.3; }],
  'Schild-Geometrie': ['Blocken kostet 30 % weniger Partikel', m => { m.blockCost *= 0.7; }],
  'Nadel-Fokus': ['Reichweite +12 %', m => { m.rangeMult += 0.12; }],
  'Peitschen-Führung': ['Rückstoß +35 %', m => { m.kbMult += 0.35; }],
  'Schnell-Rückfluss': ['Konstrukte günstiger, Konstrukte treffen härter', m => { m.recallMult += 0.35; m.constructCost *= 0.85; }],
  'Impuls-Parade': ['Größeres Paradefenster, mehr Partikel zurück', m => { m.blockMult += 0.25; m.parryBonus += 8; }],
  'Signal-Bruch': ['Strom- und Trafo-Treffer +30 %', m => { m.envMult += 0.3; }],
  'Druckzonen-Aufbau': ['Jeder dritte Schlag löst eine Druckwelle aus', m => { m.finisherWave = true; }]
};

// Zweit-Talent: wirkt bei schweren Schlägen und beim dritten Schlag der Kombo
export const SECOND = {
  feuer: 'setzt das Ziel in Brand und erweicht Panzerung',
  blitz: 'springt auf einen zweiten Gegner über',
  wasser: 'schleudert das Ziel weit zurück',
  metall: 'durchschlägt Schilde (+30 % gegen Gepanzerte)',
  silikat: 'zersplittert und trifft Gegner daneben',
  gewebe: 'heilt dich um 4 HP',
  akustik: 'betäubt kurz',
  kaelte: 'unterkühlt: langsam und spröde',
  rauch: 'hinterlässt eine Sichtwand',
  signal: 'stört die Synapsen (kurzer Lag)'
};

export function traitLines(ch) {
  const lines = [];
  const m = MASTERY_TRAITS[ch.mastery];
  if (m) lines.push({ type: 'ok', text: `Meisterschaft ${ch.mastery}: ${m[0]}.` });
  if (SECOND[ch.t2]) lines.push({ type: 'ok', text: `Zweit-Talent: Schwerer und dritter Schlag ${SECOND[ch.t2]}.` });
  if (ch.archetype === 'entropy') lines.push({ type: 'warn', text: 'Entropie: Parade holt 26 % Partikel zurück statt 18 %.' });
  if (ch.archetype === 'matter') lines.push({ type: 'ok', text: 'Materie: +20 % Schaden gegen Gegner ohne Schild.' });
  const age = ch.age ?? 30;
  if (age < 28) lines.push({ type: 'ok', text: 'Jung: impulsiver Burst (+6 % Schaden, schwächeres Recycling).' });
  if (age >= 45) lines.push({ type: 'ok', text: 'Erfahren: sauberes Recycling (+25 %, etwas weniger Burst).' });
  return lines;
}

export function applyTraits(player, ev) {
  const ch = ev.raw, m = player.mods, marks = player.runMarks;
  const trait = MASTERY_TRAITS[ch.mastery];
  if (trait) trait[1](m);
  m.second = ch.t2;
  m.hitTaken = 1;
  if (ch.archetype === 'entropy') m.parryBonus += 8;
  if (ch.archetype === 'matter') m.openBonus = 1.2;
  const age = ch.age ?? 30;
  if (age < 28) { m.damageMult += 0.06; m.recallMult -= 0.1; }
  if (age >= 45) { m.recallMult += 0.25; m.damageMult -= 0.04; }
  m.dashCdMult *= 1 + ((ch.mass ?? 55) - 50) * 0.004;
  // Angeborene Male haben auch ihren Preis
  if (marks.arms === 'riss') { m.ventMult += 0.15; m.kbMult += 0.3; }
  if (marks.arms === 'spiral') m.pierce = true;
  if (marks.chest === 'wabe') { m.constructCost *= 0.8; m.blockCost *= 0.85; m.stanceDelayAdd += 0.1; }
  if (marks.legs === 'leit') { m.stanceDelayAdd -= 0.2; m.hitTaken = 1.1; }
}

export const DENSITY = {
  low:  'Verteilt: breitere Schläge, günstiger, schwerer Schlag hinterlässt einen Schleier',
  mid:  'Ausgewogen: normale Reichweite und Kosten',
  high: 'Komprimiert: engere, härtere Schläge, schwerer Schlag wird zum durchdringenden Strahl'
};

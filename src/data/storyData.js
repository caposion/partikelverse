// Story: Akte, Bosse und kurze Stimmen. Reine Daten. Der Bruch liegt acht Jahre zurück.
export const SPEAKERS = { lana: ['Lana', '#22d3ee'], rade: ['Rade', '#f59e0b'], echo: ['Echo', '#a78bfa'], akarin: ['Akarin', '#60a5fa'], kal: ['Kal', '#fb923c'] };
export const portrait = who => (who === 'echo' ? '' : `assets/portraits/${who}.jpg`);

export const ACTS = [
  { place: 'Hafenbecken', hint: 'Dunkles Wasser ringsum', pool: [
    ['lana', 'Die Kräne stehen seit acht Jahren still. Die Sperren darunter nicht.'],
    ['lana', 'Ich sehe dich nur auf dem Peilgerät. Geh langsam, hör aufs Summen.'],
    ['akarin', '„Schleuse drei abriegeln. Keiner kommt rein, keiner raus.“'],
    ['rade', 'Hier haben wir die ersten Siegel gestochen. Damals hielten wir das für Schutz.']] },
  { place: 'Trümmerstraße', hint: 'Alte Frontlinie', pool: [
    ['rade', 'Jedes Wrack hier stand mal in einer Schlange Richtung Ausgang.'],
    ['lana', 'Die Risse im Asphalt laden noch. Fass nichts an, was blau flackert.'],
    ['echo', '„Sie haben die Wand gesprengt. Lauft, solange sie offen ist!“'],
    ['rade', 'Die Gefallenen tragen meine Nadelarbeit. Ich erkenne jeden Strich.'],
    ['kal', '„Reißt sie ein. Was fließt, gehört nicht hinter eine Wand.“']] },
  { place: 'Industrie-Unterdeck', hint: 'Enge Schächte unter der Stadt', pool: [
    ['lana', 'Über dir liegt die Brücke. Die Rohre führen direkt hinauf.'],
    ['rade', 'Akarin sagte: Druck hält alles zusammen. Bis er es nicht mehr tut.'],
    ['akarin', '„Druck steigt. Ventile bleiben zu. Das ist ein Befehl.“'],
    ['lana', 'Hier unten ist mein Funk schwach. Wenn ich schweige, geh weiter.']] },
  { place: 'Hochbrücke', hint: 'Sturm, kein Geländer hält ewig', pool: [
    ['lana', 'Das war unsere Route. Sechs Leute, eine Nacht, keine Rückkehr.'],
    ['rade', 'Hier haben beide Seiten ihre Toten liegen gelassen.'],
    ['echo', '„Relais, hört ihr uns? Die Brücke wackelt. Wir gehen trotzdem.“'],
    ['lana', 'Der Regen stört die Leitung. Bleib dran, ich hör dich noch.']] },
  { place: 'Asche-Viertel', hint: 'Verbrannter Stadtkern', pool: [
    ['rade', 'Atme flach. Was hier fliegt, war mal Beton und Partikel.'],
    ['akarin', '„Kal, hör auf! Wenn du sie öffnest, brennt das ganze Viertel!“'],
    ['lana', 'Mein Gerät zeigt hier jede Uhrzeit auf einmal. Das gefällt mir nicht.'],
    ['rade', 'Zwei Brüder, eine Stadt. Keiner wollte nachgeben.']] },
  { place: 'Nullpunkt', hint: 'Das Zentrum des Bruchs', pool: [
    ['lana', 'Dieselben Worte. Alle vierzig Sekunden dieselben Worte.'],
    ['rade', 'Hier oben ist nichts mehr fest. Auch nicht das, was du weißt.'],
    ['echo', '„Kern halten.“ — „Nein. Lass ihn los.“'],
    ['lana', 'Ich bleib auf dem Kanal. Egal, was wir da hören.'],
    ['kal', '„Bruder, sieh hin. Du hältst nichts mehr. Es hält dich.“']] }
];
export const DEEP = { place: 'Tiefe Zone', hint: 'Der Riss geht weiter auf', pool: [
  ['lana', 'Das Signal ist still. Die Risse sind es nicht.'],
  ['rade', 'Die Stadt heilt nicht von allein. Irgendwer muss da runter.'],
  ['echo', '„Ist der Krieg vorbei?“'],
  ['lana', 'Neue Messwerte, tiefer als alles bisher. Sei vorsichtig.']] };

// Akt II bis V haben keine feste Reihenfolge: nach jedem Boss wählt man zwischen zwei Toren.
// ROUTE.acts = gespielte Reihenfolge, z. B. [0, 3, 1, 4, 2, 5]; noch nicht gewählte fehlen.
export const ROUTE = { acts: null };
export const actIndex = n => { const k = Math.floor((n - 1) / 5); return k < 6 ? ROUTE.acts?.[k] ?? k : k; };
// Welcher Ort der Story liegt an der n-ten Stelle des Laufs? (Stärke richtet sich nach n, Inhalt nach dem Ort)
export const placeOf = n => (n <= 30 ? actIndex(n) * 5 + (n - 1) % 5 + 1 : n);
export const actFor = n => ACTS[actIndex(n)] || DEEP;
// Was man am Tor hört und sieht: Stimme, Spur des Bosses
export const GATES = {
  1: [['rade', 'Die Trümmerstraße. Da vorn flackert Strom ohne Leitung.'], 'Stromreste am Boden'],
  2: [['lana', 'Da geht es runter ins Unterdeck. Ich höre Ketten.'], 'Zerrissene Ketten'],
  3: [['lana', 'Die Hochbrücke. Da oben stürmt es, und jemand hält noch Wache.'], 'Klingenspuren im Beton'],
  4: [['rade', 'Das Asche-Viertel. Der Boden glüht noch. Also ist er noch da.'], 'Glut am Boden']
};

// Feste Meilensteine, je Welt einmal
export const MILESTONES = {
  1: ['lana', 'Hörst du mich? Gut. Bleib weg vom tiefen Wasser, da unten liegen noch geladene Container.'],
  5: ['lana', 'Die Schleuse ist noch abgeriegelt. Der Typ dahinter hat nie den Befehl bekommen aufzuhören.'],
  6: ['rade', 'Ab hier war Front. Wo der Asphalt blau reißt, hat Kal die Leitungen gesprengt.'],
  10: ['rade', 'Das da vorn ist kein Mensch mehr. Nur noch Kals Strom ohne Körper drumherum.'],
  11: ['lana', 'Acht Jahre war niemand hier unten. Die Schächte führen zur Brücke.'],
  15: ['rade', 'Akarin hat diesen Riegel selbst abgenommen. Brich ihn auf, sonst hält er noch in hundert Jahren.'],
  16: ['lana', 'Über diese Brücke wollte mein Trupp nach Hause. Geh langsam, ich halte den Kanal.'],
  20: ['lana', 'Ich hab ein Abzeichen meines Trupps gefunden. Der Kommandant am Westkopf weiß, wo sie sind.'],
  21: ['rade', 'Akarin wollte die Stadt retten. Kal wollte verhindern, dass sie zur Waffe wird. Das ist das Ergebnis.'],
  25: ['rade', 'Drei Siegel auf einem Arm. Meine Handschrift. Er hört nicht mehr auf Schmerz. Mach es kurz.'],
  26: ['lana', 'Das ist der Bruch. Mein Trupp funkt von genau hier.'],
  30: ['lana', 'Das Signal war eine Schleife aus der Nacht des Bruchs. Was da vorn wacht, ist Akarins Siegel. Es hat nie aufgehört zu halten.']
};

export const BOSSES = {
  5: 'Schleusen-Wächter', 10: 'Kals Nachhall', 15: 'Brücken-Riegel',
  20: 'Brücken-Kommandant', 25: 'Der Ausgebrannte', 30: 'Das Siegel'
};
export const KAL_HELP = [
  ['kal', '„Ich halte es fest. Hol dir, was deins ist, und schlag zu!“'],
  ['kal', '„Mein Bruder hat es gebaut, damit es nie loslässt. Jetzt lass du nicht los.“']
];
export const BOSS_TIPS = { 15: 'Erst die Anker · Mit Schub durch die Balken', 20: 'Greif nie dreimal gleich an', 25: 'Schwere Schläge brechen die Siegel', 30: 'Ruf deine Partikel zurück, bevor es sie holt',
  5: 'Lass ihn gegen Wände rammen · Mit Schub durch die Welle',
  10: 'Nur der Echte zieht eine Stromspur · Triff ihn, bevor er zustößt'
};
// Tiefe Zonen (ab Gebiet 31): die sechs Bosse kehren der Reihe nach zurück, jedes Mal mit einer Zusatzregel
export const bossKind = n => (n <= 30 ? placeOf(n) : (((n / 5 - 7) % 6) + 1) * 5);
export const RULE_NAMES = { feuer: 'Brennender Boden', wellen: 'Schleusenflut', diebe: 'Partikeldiebe' };
export function deepRule(n) {
  if (n <= 30 || n % 5) return null;
  // Jede Runde verschiebt die Regeln, damit kein Boss zweimal dieselbe hat
  const i = n / 5 - 7, rule = ['feuer', 'diebe', 'wellen'][(i + Math.floor(i / 6)) % 3];
  return rule === 'diebe' && bossKind(n) === 30 ? 'feuer' : rule; // das Siegel stiehlt schon selbst
}
export const bossName = n => (deepRule(n) ? `${BOSSES[bossKind(n)]} · ${RULE_NAMES[deepRule(n)]}` : BOSSES[placeOf(n)]);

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
// Kals Stimme, wenn sein Nachhall Ruhe findet, und das Ende dieser Stadt
export const KAL_FREE = ['kal', '„Danke. So lange war ich nur noch Strom. Geh weiter, ich finde dich.“'];
export const ENDING = [
  ['kal', '„Der Speicher ist leer. Ich hab damals geöffnet. Mein Bruder ist einfach fortgegangen.“'],
  ['lana', 'Dann ist Akarin noch irgendwo da draußen. Und diese Stadt ist nicht die einzige mit einem Speicher.']
];
export const TWIST = ['lana', 'Warte. Die Störung ist weg. Da funkt jemand, jetzt, mitten aus der Stadt.'];

// Am Ruheort: Lana bei Aufsteigen und Speichern, Rade bei Tinte und Malen.
// point = Gebiet des Ruheorts, m = Story-Gedächtnis, level = Charakter-Level
export function restLine(tab, { point = 0, level = 1, canLevel = false, m = {} }) {
  // Ist der Boss dieses Ortes schon besiegt?
  const beat = place => { for (let n = 5; n <= Math.min(30, point); n += 5) if (placeOf(n) === place) return true; return false; };
  const turn = list => list[Math.floor(point / 5) % list.length];
  if (tab === 'level') {
    if (canLevel) return ['lana', 'Du hast genug Resonanz gesammelt. Nutz sie, bevor sie dir jemand abnimmt.'];
    if (point >= 30) return ['lana', `Die Schleife ist still. Level ${level}, und du stehst noch. Ich auch.`];
    if (point >= 25) return ['lana', 'Das Signal wiederholt sich. Ich will nicht darüber reden. Noch nicht.'];
    if (beat(20) && point >= 15) return ['lana', 'Das Abzeichen kenne ich. Wir gehen weiter, ich muss wissen, wer noch lebt.'];
    if (point >= 15) return ['lana', 'Das Signal hält. Sechs Leute hatte mein Trupp. Einer davon funkt.'];
    return ['lana', turn(['Gut gemacht. Kurz durchatmen, dann weiter landeinwärts.', 'Die Sperren reagieren auf dich. Niemand hat sie je abgeschaltet.', 'Hinter diesen Straßen ist es seit acht Jahren still.'])];
  }
  if (tab === 'save') {
    if (point >= 15) return ['lana', 'Stand gesichert. Ich halte den Kanal offen.'];
    return ['lana', 'Ich trag dich auf meiner Karte ein. Falls du nicht zurückkommst.'];
  }
  if ((m.inkDeaths || 0) >= 2) return ['rade', 'Schon wieder nackte Haut. Tinte wäscht sich ab. Narben nicht.'];
  if (tab === 'tattoo') {
    if (beat(25)) return ['rade', 'Er hat Ruhe, dank dir. Die Nadel halte ich jetzt nur noch für die Lebenden.'];
    if (point >= 20) return ['rade', 'Da drüben läuft mein schlechtestes Werk herum. Wenn du ihn triffst, erlös ihn.'];
    if (point >= 10) return ['rade', 'Die Siegel hat Akarin entworfen. Ich hab sie gestochen. Das ist nicht besser.'];
    return ['rade', turn(['Tinte hat ihren Preis. Jedes Mal ein bisschen mehr.', 'Halt still. Meine Hände sind ruhig, deine sollten es auch sein.'])];
  }
  if (point >= 20) return ['rade', 'Akarin wollte, dass jeder Körper dasselbe Siegel trägt. Deins gehört nur dir.'];
  if (point >= 10) return ['rade', 'Male kann ich nicht stechen. Die macht der Körper selbst. Zum Glück.'];
  return ['rade', 'Narben sind Leitungen, die sich gemerkt haben, wie es wehtat.'];
}

// ---------- Funk-Fragmente ----------
// area = Fundort: Bosse (5, 10 …) lassen ihres fallen, die anderen liegen am Rand des Gebiets
export const FRAGMENTS = [
  { id: 1, area: 3, who: 'akarin', title: 'Akarins Protokoll I', lines: ['Partikeldichte über den Grenzwerten.', 'Wir sperren drei Straßen, nur für eine Nacht.', 'Kal nennt das übertrieben. Er hat die Brandopfer nicht gesehen.'] },
  { id: 2, area: 5, who: 'kal', title: 'Kals Aufzeichnung I', lines: ['Aus einer Nacht sind vierzig Tage geworden.', 'Die Leute am Hafen dürfen nicht mehr raus.', 'Er sagt, es sei zu ihrem Schutz. Er glaubt das wirklich.'] },
  { id: 3, area: 8, who: 'akarin', title: 'Akarins Protokoll II', lines: ['Ungeprägte Körper verlieren unter Druck die Kontrolle.', 'Die Feld-Prägung ist ab sofort Pflicht für alle Wachen.', 'Rade stellt Fragen. Er sticht trotzdem.'] },
  { id: 4, area: 10, who: 'kal', title: 'Kals Aufzeichnung II', lines: ['Heute Nacht haben wir Schleuse drei geöffnet.', 'Zweihundert sind raus.', 'Zwei Wächter nicht. Ich sehe sie immer noch.'] },
  { id: 5, area: 13, who: 'akarin', title: 'Akarins Befehl', lines: ['Die Prägung gilt jetzt auch für Zivilisten.', 'Wer sie verweigert, bleibt hinter der Sperre.', 'Ich weiß, wie das klingt. Schalte es nicht ab, Bruder.'] },
  { id: 6, area: 15, who: 'kal', title: 'Kals Aufzeichnung III', lines: ['Unter der Brücke baut er einen Druckspeicher.', 'Damit hält er jede Sperre der Stadt. Für immer.', 'Oder er sprengt alles. Ich will nicht wissen, was von beidem.'] },
  { id: 7, area: 18, who: 'lana', title: 'Nacht des Bruchs I', lines: ['Relais, hier Trupp Sieben, wir sind zu sechst auf der Brücke.', 'Unter uns zittert alles.', 'Lana, bleib am Gerät. Wir melden uns von drüben.'] },
  { id: 8, area: 20, who: 'lana', title: 'Nacht des Bruchs II', lines: ['Wir sind drüben. Beide Brüder sind hier.', 'Sie streiten nicht mehr, sie kämpfen.', 'Geh nicht vom Kanal. Bitte.'] },
  { id: 9, area: 23, who: 'akarin', title: 'Akarins Protokoll IV', lines: ['Der Speicher hält den Druck nicht.', 'Ich kann ihn nur noch von innen halten.', 'Kal darf nicht öffnen. Er wird es tun.'] },
  { id: 10, area: 25, who: 'kal', title: 'Kals letzte Aufzeichnung', lines: ['Er steht mitten drin und hält alles fest, auch sich selbst.', 'Wenn ich öffne, ist er frei. Und das Viertel brennt.', 'Ich weiß nicht, ob ich ihn rette oder alle verliere.'] },
  { id: 11, area: 28, who: 'lana', title: 'Nacht des Bruchs III', lines: ['Relais, die Luft brennt. Drei von uns sind weg.', 'Kern und Strom prallen aufeinander.', 'Wir können nicht zurück. Hört uns jemand?'] },
  { id: 12, area: 30, who: 'lana', title: 'Nacht des Bruchs IV', lines: ['Unser Sender hängt im Riss. Er wird nicht leer.', 'Also sprechen wir drauf, solange wir können.', 'Lana, wenn du das hörst: Es war nicht deine Schuld, dass du geblieben bist.'] }
];

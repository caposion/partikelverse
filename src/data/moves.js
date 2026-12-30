import { FORM_BY_ID } from './armForms.js';

// Jede Waffe greift anders an: Trefferform, Takt und Bewegung. dmg je Treffer, cd und cost als Faktor zum Grundschlag
// shape: cone = Bogen vor dir · line = schmal und lang · fork = zwei Linien · circle = Einschlag vor dir · thrown = fliegt und kehrt zurück
export const MOVES = {
  blade:    { shape: 'cone', anim: 'slash', trail: 'slash', reach: 1, arc: 0, dmg: 1, cd: 1, cost: 1, kb: 1,
              text: 'Klingenbogen: ausgewogener Schwung nach vorn' },
  katana:   { shape: 'cone', anim: 'sweep', trail: 'sweep', reach: 1.1, arc: -0.45, dmg: 0.95, cd: 1.05, cost: 1, kb: 0.8,
              text: 'Weiter Bogenschnitt: trifft bis an die Seiten' },
  hammer:   { shape: 'circle', anim: 'slam', trail: 'slam', reach: 0.7, radius: 2.3, dmg: 1.45, cd: 1.55, cost: 1.3, kb: 1.6,
              text: 'Schmettern: langsamer Einschlag, trifft alles rundum die Aufschlagstelle' },
  daggers:  { shape: 'cone', anim: 'double', trail: 'cross', reach: 0.72, arc: -0.05, dmg: 0.5, cd: 0.8, cost: 0.85, kb: 0.4, hits: [0.1],
              text: 'Doppelstich: zwei schnelle Treffer auf kurze Distanz' },
  shield:   { shape: 'cone', anim: 'bash', trail: 'bash', reach: 0.72, arc: -0.35, dmg: 0.85, cd: 1.05, cost: 1, kb: 2.4, guard: 0.22,
              text: 'Schildstoß: breit und kurz, stößt weg und wehrt dabei ab' },
  needle:   { shape: 'line', anim: 'thrust', trail: 'thrust', reach: 1.45, width: 0.45, dmg: 1.12, cd: 0.92, cost: 1, kb: 0.5,
              text: 'Stich: sehr lang und schmal, durchbohrt alle in der Reihe' },
  whip:     { shape: 'line', anim: 'lash', trail: 'lash', reach: 1.65, width: 0.8, dmg: 0.82, cd: 1.1, cost: 1, kb: -0.9,
              text: 'Peitschenhieb: größte Weite, zieht Getroffene heran' },
  chakram:  { shape: 'thrown', anim: 'throw', trail: 'none', reach: 2.1, width: 0.7, dmg: 0.62, cd: 1.4, cost: 1.1, kb: 0.5,
              text: 'Wurfring: fliegt hin und zurück, trifft auf jedem Weg' },
  fork:     { shape: 'fork', anim: 'thrust', trail: 'fork', reach: 1.15, width: 0.5, spread: 0.34, dmg: 1, cd: 1, cost: 1, kb: 0.8,
              text: 'Gabelstich: zwei Zinken, links und rechts vor dir' },
  gauntlet: { shape: 'cone', anim: 'punch', trail: 'punch', reach: 0.68, arc: 0.1, dmg: 1.05, cd: 0.85, cost: 0.95, kb: 1.8,
              text: 'Faustschlag: nah, schnell und mit Wucht' },
  trident:  { shape: 'line', anim: 'thrust', trail: 'thrust', reach: 1.3, width: 1.05, dmg: 1, cd: 1.05, cost: 1, kb: 1.3,
              text: 'Lanzenstoß: lange, breite Bahn' },
  prism:    { shape: 'cone', anim: 'claw', trail: 'claw', reach: 0.95, arc: -0.1, dmg: 0.92, cd: 0.9, cost: 0.95, kb: 0.7,
              text: 'Klauenhieb: drei Schnitte im Wechsel' },
  claws:    { shape: 'cone', anim: 'claw', trail: 'claw', reach: 0.75, arc: -0.15, dmg: 0.55, cd: 0.85, cost: 0.9, kb: 0.4, hits: [0.12],
              text: 'Doppelkralle: zwei Hiebe auf kurze Distanz' },
  drill:    { shape: 'line', anim: 'drill', trail: 'drill', reach: 1.0, width: 0.65, dmg: 0.42, cd: 1.15, cost: 1.05, kb: 0.25, hits: [0.09, 0.18],
              text: 'Bohrstoß: drei Treffer nacheinander in einer Bahn' }
};
export const moveFor = kind => MOVES[kind] || FORM_BY_ID[kind]?.move || MOVES.blade;

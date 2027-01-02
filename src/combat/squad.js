// Gruppentaktik: eine unsichtbare Leitung verteilt Plätze, Rollen und Angriffszeichen.
// Jedes Gebiet beginnt mit einem anderen Plan. Danach wechseln sich Druck und kurze Pausen ab, damit der Kampf atmet.
import { state } from '../state.js';
import { spawnFct } from '../ui/hud.js';
import { outside } from '../world/bounds.js';

// Pläne: open = Dauer der Eröffnung in s, need = passt der Plan zu dieser Gruppe?
const PLANS = {
  wall:   { open: 2.4, need: g => g.tank && g.rest },          // Panzer vorn, der Rest dahinter
  pincer: { open: 2.2, need: g => g.swarm >= 2 },              // Zange: von beiden Seiten zugleich
  ambush: { open: 7,   need: g => g.swarm >= 2 && g.cover },   // Hinterhalt hinter Deckungen
  bait:   { open: 5,   need: g => g.swarm >= 3 },              // Einer lockt, die anderen schneiden den Weg ab
  siege:  { open: 6,   need: g => g.shots >= 2 },              // Erst Beschuss, Nahkämpfer sichern
  rush:   { open: 0.6, need: g => g.swarm >= 3 }               // Alle auf einmal, als Ausnahme
};
const LATER = ['wall', 'pincer', 'siege'];
const isShot = en => en.type === 'fluid' || en.type === 'ghost', isTank = en => en.type === 'breaker' && !en.small, isSwarm = en => en.type === 'breaker' && en.small;
const inSquad = en => en.type !== 'boss' && !en.ctl && !en.isEcho && en.type !== 'dummy' && en.type !== 'armorDummy';
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const count = list => ({ tank: list.filter(isTank).length, swarm: list.filter(isSwarm).length, shots: list.filter(isShot).length, rest: list.filter(e => !isTank(e)).length, cover: state.covers.some(c => c.alive) });
let last = '';

export function planSquad(n) {
  const list = state.enemies.filter(inSquad);
  state.squad = null;
  // Die ersten zwei Gebiete bleiben einfach
  if (!list.length || (state.gameMode === 'story' && n < 3)) return;
  const g = count(list), fits = Object.keys(PLANS).filter(k => PLANS[k].need(g) && k !== last && (state.gameMode !== 'story' || n > 5 || (k !== 'rush' && k !== 'ambush'))); // erster Akt ohne Hinterhalt und Sturm
  const plan = fits.length ? fits[Math.floor(Math.random() * fits.length)] : 'wall';
  last = plan;
  const p = state.player, cx = list.reduce((s, e) => s + e.x, 0) / list.length, cz = list.reduce((s, e) => s + e.z, 0) / list.length;
  state.squad = { n, plan, phase: 'open', t: PLANS[plan].open, front: Math.atan2(cx - p.x, cz - p.z), picked: new Set(), seats: new Map(), alive: list.length, tanks: g.tank, clock: 0, sprung: false };
  list.forEach((en, i) => { en.seat = i; en.fled = false; en.fleeT = 0; });
  seat(state.squad, list);
}

// Plätze rund um dich: Winkel zur Front und Abstand
function seat(s, list) {
  const tanks = list.filter(isTank), swarm = list.filter(isSwarm), shots = list.filter(isShot), put = (en, a, r) => s.seats.set(en, [a, r]);
  tanks.forEach((en, i) => put(en, (i - (tanks.length - 1) / 2) * 0.55, 5.6));
  const wide = { wall: 0.75, pincer: 1.75, ambush: 1.1, bait: 1.9, siege: 0.9, rush: 1.3 }[s.plan], far = { wall: 7.4, pincer: 6.6, ambush: 8.5, bait: 9, siege: 7.6, rush: 6 }[s.plan];
  swarm.forEach((en, i) => {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    if (s.plan === 'bait' && i === 0 && s.phase === 'open') put(en, 0, 4.4);
    else put(en, side * (wide + row * 0.34), far + (row % 2) * 0.9);
  });
  shots.forEach((en, i) => put(en, en.type === 'ghost' ? Math.PI * (0.72 + 0.5 * (i % 2)) : (i - (shots.length - 1) / 2) * 0.5, en.type === 'ghost' ? 8 : 9.6));
}

// Wer greift in dieser Druckphase an? Kleine zu zweit von verschiedenen Seiten, dazu höchstens ein Panzer
function choose(s, list) {
  s.picked.clear();
  const p = state.player, ready = list.filter(en => !isShot(en) && en.ai === 'position' && !(en.fleeT > 0)), side = en => Math.sign(turn(Math.atan2(en.x - p.x, en.z - p.z) - s.front)) || 1;
  const near = (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z);
  const swarm = ready.filter(isSwarm).sort(near), tank = ready.filter(isTank).sort(near)[0];
  const first = swarm[0], second = swarm.find(en => en !== first && side(en) !== side(first)) || swarm[1];
  [first, second].forEach(en => en && s.picked.add(en));
  if (tank && (swarm.length < 2 || Math.random() < 0.6)) s.picked.add(tank);
  if (s.plan === 'rush' || s.sprung) swarm.slice(2, 4).forEach(en => s.picked.add(en));
}

const press = (s, list, time = 3.6) => { s.phase = 'press'; s.t = time + Math.random(); choose(s, list); };
function lull(s, list, time = 1.3) {
  s.phase = 'lull'; s.t = time + Math.random() * 0.9; s.picked.clear(); s.sprung = false;
  // Ab und zu neu aufstellen
  if (Math.random() < 0.5) { const g = count(list), fits = LATER.filter(k => PLANS[k].need(g)); if (fits.length) s.plan = fits[Math.floor(Math.random() * fits.length)]; }
  seat(s, list);
}

export function updateSquad(dt) {
  const s = state.squad;
  if (!s) return;
  const p = state.player, list = state.enemies.filter(inSquad);
  if (!list.length) { state.squad = null; return; }
  s.t -= dt; s.clock += dt;
  // Die Front dreht sich langsam dorthin, wo die Gruppe steht. Wer schnell um sie herumläuft, bringt sie durcheinander
  const core = list.filter(e => !isSwarm(e)).length ? list.filter(e => !isSwarm(e)) : list;
  const cx = core.reduce((a, e) => a + e.x, 0) / core.length, cz = core.reduce((a, e) => a + e.z, 0) / core.length;
  s.front += Math.max(-0.5 * dt, Math.min(0.5 * dt, turn(Math.atan2(cx - p.x, cz - p.z) - s.front)));
  list.forEach(en => {
    if (!s.seats.has(en)) seat(s, list);
    if (en.fleeT > 0) en.fleeT -= dt;
    // Angeschlagene Leichte ziehen sich einmal hinter die anderen zurück
    if (!en.fled && !isTank(en) && list.length > 1 && en.hp < en.maxHp * 0.4 && en.ai === 'position') { en.fled = true; en.fleeT = 3.2; s.picked.delete(en); spawnFct('RÜCKZUG', en.x, 2.9, en.z, '#cbd5e1', 12); }
  });
  // Fällt ein Panzer, verlieren die anderen kurz den Mut
  const tanks = list.filter(isTank).length;
  if (tanks < s.tanks && list.length) { lull(s, list, 2); spawnFct('SIE ZÖGERN', cx, 3.2, cz, '#fde68a', 15); }
  if (list.length !== s.alive) seat(s, list);
  s.tanks = tanks; s.alive = list.length;

  if (s.phase === 'open') {
    const close = list.some(en => Math.hypot(en.x - p.x, en.z - p.z) < (s.plan === 'ambush' ? 6 : 4));
    if (s.t <= 0 || (close && s.clock > 0.8)) {
      if (s.plan === 'ambush') { s.sprung = true; spawnFct('HINTERHALT!', p.x, 3.3, p.z, '#f87171', 20); }
      press(s, list);
    }
  } else if (s.t <= 0) { if (s.phase === 'press') lull(s, list); else press(s, list); }
}

// Nach seinem Angriff gibt der Gegner das Zeichen ab und reiht sich wieder ein
export function squadDone(en) { state.squad?.picked.delete(en); }

// Nächste Deckung, von dir aus gesehen dahinter
function hide(en, p) {
  let best = null, bd = 1e9;
  state.covers.forEach(c => {
    if (!c.alive) return;
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1, off = Math.max(c.w, c.d) / 2 + 1.1, x = c.x + dx / d * off, z = c.z + dz / d * off, go = Math.hypot(x - en.x, z - en.z);
    if (d > 6 && go < bd && !outside(x, z, 0.8)) { bd = go; best = { x, z }; }
  });
  return best;
}

// Wohin jetzt, wie schnell, und darf er zuschlagen? null = allein kämpfen wie bisher
export function squadGoal(en, p, d) {
  const s = state.squad;
  if (!s || !s.seats.has(en)) return null;
  const shot = isShot(en), tank = isTank(en), most = shot ? (s.plan === 'siege' ? 2 : 1) : 3;
  // Dauerbeschuss gibt es nur bei der Belagerung; sonst feuern sie nicht mitten in den Nahkampf
  let strike = shot ? s.phase !== 'open' || s.plan !== 'ambush' : s.picked.has(en) && s.phase === 'press';
  // Wer dir zu nahe kommt, bekommt sofort eine Antwort
  if (!shot && d < 3.4) strike = true;
  if (s.phase === 'open' && s.plan === 'ambush' && !tank) { const spot = hide(en, p); if (spot) return { ...spot, pace: 1, strike: false, most }; }
  let [a, r] = s.seats.get(en), pace = tank ? 0.72 : 0.95;
  if (en.fleeT > 0) { a = isShot(en) ? a : a * 0.3; r = 11; pace = 1.15; strike = false; }
  let angle = s.front + a + Math.sin(s.clock * 0.7 + en.seat * 2.1) * 0.16;
  // Holst du zum schweren Schlag aus, räumen Leichte die Schlagbahn, statt hineinzulaufen
  if (state.chargeStart && !tank && d < 7) {
    const off = turn(Math.atan2(en.x - p.x, en.z - p.z) - p.angle);
    if (Math.abs(off) < 0.6) { angle = Math.atan2(en.x - p.x, en.z - p.z) + (off < 0 ? -0.9 : 0.9); pace = 1.35; r = Math.max(r, d); }
  }
  // Panzer halten die Stellung und weichen nicht vor dir zurück
  if (tank && d < r && d > 2.5) return { x: en.x, z: en.z, pace, strike, most };
  let x = p.x + Math.sin(angle) * r, z = p.z + Math.cos(angle) * r;
  // Liegt der Platz außerhalb des Gebiets, näher heran
  for (let i = 0; i < 5 && outside(x, z, 0.9); i++) { r *= 0.8; x = p.x + Math.sin(angle) * r; z = p.z + Math.cos(angle) * r; }
  if (Math.hypot(x - en.x, z - en.z) > 5) pace *= 1.2;
  return { x, z, pace, strike, most };
}

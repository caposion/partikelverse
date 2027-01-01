export const ARENA_HALF = 17;
export const MAX_WAVES = 4;

// Wer im Mini-Run noch keine Stufe 3 hat, bekommt das Konstrukt nur für den Bosskampf
export const constructTaste = () => state.gameMode === 'run' && (state.stageCap || 4) < 3 && state.wave >= MAX_WAVES;
export const constructsOn = () => state.player.stage >= 3 || constructTaste();

export const state = {
  selectedCharId: 'jonas',
  currentEval: null,
  gameMode: 'run', // 'run' | 'train' | 'story'
  deviceMode: ('ontouchstart' in window || navigator.maxTouchPoints > 0) ? 'mobile' : 'desktop',
  camFar: 1, // Kamera-Abstand (wächst bei Boss und Getümmel)
  gameState: 'menu', // 'menu' | 'editor' | 'playing' | 'upgrade' | 'victory' | 'defeat'
  editorStep: 1, // 1..4
  wave: 1,
  runSeed: 1,
  gateOpen: false,
  intro: null, // die ersten 60 Sekunden
  daily: null, // Tagesarena: Datum, Startzahl und Zeit
  story: null, // Gebiete und Fortschritt im Story-Modus

  hitstopTimer: 0,
  chargeStart: 0,
  aimHold: false,
  smokes: [],
  trails: [],
  buffered: null,
  shakeIntensity: 0,
  menuOrbit: 0,

  // Input
  keys: {},
  mouseNdc: { x: 0, y: 0 },
  aimWorld: { x: 0, y: 0, z: 0 },
  joyMove: { active: false, id: null, dx: 0, dy: 0 },
  joyAim: { active: false, id: null, dx: 0, dy: 0, moved: false },

  // DPS tracking
  dmgEvents: [],
  lastHitVal: 0,

  // World & Combat arrays
  covers: [],
  puddles: [],
  transformers: [],
  hazards: [], // Brandherde, Öl, Fässer
  projectiles: [],
  constructs: [],
  clouds: [],
  particles: [],
  followUps: [],
  motes: [],
  effects: [],
  enemies: [],
  decals: [],
  arcLines: [],
  tetherLines: [],
  fcts: [],

  // Player runtime state
  player: {
    x: 0, z: 11, vx: 0, vz: 0, r: 0.65, angle: Math.PI,
    hp: 100, maxHp: 100, pool: 100, maxPool: 100, stance: 1,
    stage: 1, resXp: 0, stanceLock: 0, sparkTimer: 0, postDashVuln: 0,
    attackCd: 0, rmbCd: 0, dashCd: 0, dashTimer: 0, dashVx: 0, dashVz: 0,
    parryWindow: 0, animTime: 0,
    poolDelay: 0, streamT: 0, useX: 0, useZ: 0, blocking: false, blockAge: 0, stunTimer: 0, combo: 0, comboTimer: 0, swingId: 0, swing: 0,
    runMarks: { arms: 'none', chest: 'none', legs: 'none' },
    ink: {}, // Tätowierungen: legs, rightArm, leftArm, chest
    mods: {
      rangeMult: 1, blockMult: 1, costMult: 1, damageMult: 1,
      parryBonus: 18, dashCdMult: 1, kbMult: 1, ventMult: 1,
      stanceDelayAdd: 0, vulnAfterDash: false, badges: [],
      heavyMult: 2.1, chargeMs: 450, lightCost: 1, finisherMult: 1.5, counterBonus: 0, blockCost: 1, dashCost: 1, constructCost: 1, recallMult: 1, envMult: 1,
    },
    stats: { parries: 0, dashes: 0, recycles: 0, env: 0, kills: 0 },
    memory: {},
    model: null
  }
};

// Ein einziger Partikel-Pool: was in Konstrukten steckt, fehlt bis zum Zurückholen
export const boundParticles = () => state.constructs.reduce((sum, c) => sum + (c.bound || 0), 0) + (state.fusion ? state.fusion.bound : 0);
export const poolCap = () => Math.max(0, state.player.maxPool - boundParticles());

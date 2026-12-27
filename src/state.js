export const ARENA_HALF = 17;
export const MAX_WAVES = 4;

export const state = {
  selectedCharId: 'jonas',
  currentEval: null,
  gameMode: 'run', // 'run' | 'train'
  deviceMode: ('ontouchstart' in window || navigator.maxTouchPoints > 0) ? 'mobile' : 'desktop',
  camPreset: 'alienation', // 'alienation' | 'brawl'
  gameState: 'menu', // 'menu' | 'editor' | 'playing' | 'upgrade' | 'victory' | 'defeat'
  editorStep: 1, // 1..4
  wave: 1,

  // Procedural City Route State
  cityRoute: [],       // Array of 4 arenas (East -> Mid -> West -> Bridge Boss)
  cityIndex: 0,        // Current arena index 0..3
  arenaPhase: 'combat', // 'combat' (barrier closed) | 'travel' (barrier open, path active)
  lastRouteSig: '',    // Prevents repeating identical route on retry
  cityLoaded: false,
  minimapVisible: true,

  hitstopTimer: 0,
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
  projectiles: [],
  constructs: [],
  clouds: [],
  particles: [],
  enemies: [],
  decals: [],
  arcLines: [],
  tetherLines: [],
  fcts: [],

  // Player runtime state
  player: {
    x: 0, z: 0, vx: 0, vz: 0, r: 0.65, angle: Math.PI,
    hp: 100, maxHp: 100, pool: 100, maxPool: 100, stance: 1,
    stage: 1, resXp: 0, stanceLock: 0, sparkTimer: 0, postDashVuln: 0,
    attackCd: 0, rmbCd: 0, dashCd: 0, dashTimer: 0, dashVx: 0, dashVz: 0,
    parryWindow: 0, animTime: 0,
    runMarks: { arms: 'none', chest: 'none', legs: 'none' },
    mods: {
      rangeMult: 1, blockMult: 1, costMult: 1, damageMult: 1,
      parryBonus: 18, dashCdMult: 1, kbMult: 1, ventMult: 1,
      stanceDelayAdd: 0, vulnAfterDash: false, badges: []
    },
    stats: { parries: 0, dashes: 0, recycles: 0, env: 0, kills: 0 },
    model: null
  }
};

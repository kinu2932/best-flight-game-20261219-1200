// STORMWING RESCUE — shared constants: canvas, palette, flight tuning, difficulty.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_SIZE = 5200;          // archipelago is WORLD_SIZE x WORLD_SIZE metres
export const SEA_LEVEL = 0;
export const CEILING = 620;              // max altitude in metres

export const PALETTE = {
  skyTop: '#2b2a55', skyMid: '#7a3b69', skyLow: '#e2703a', skyGlow: '#ffb347',
  seaDeep: '#123a5c', seaMid: '#1b5a7a', seaFoam: '#bfe8ef',
  sand: '#e8c98a', grass: '#3f7d44', grassDark: '#2c5c33', forest: '#1f4d2e',
  rock: '#5a4a52', rockDark: '#3c3138', lava: '#ff5a1f', lavaHot: '#ffd23f',
  townWall: '#f2e3c6', townRoof: '#b84a39', runway: '#33373f', runwayLine: '#f5f0dc',
  ringGold: '#ffd23f', ringGlow: 'rgba(255,190,60,0.55)',
  hudInk: '#eafff2', hudDim: '#9fd8c0', hudAmber: '#ffb347', hudRed: '#ff5a5a',
  panel: 'rgba(10,18,26,0.88)', panelEdge: '#3d6b5a',
  planeBody: '#e8572a', planeCream: '#f7ead2', planeTeal: '#177e89', planeDark: '#22303c',
};

export const FLIGHT = {
  maxSpeed: 92,          // m/s at full throttle, level
  stallSpeed: 26,        // below this the wing stops lifting
  cruiseThrottle: 0.62,
  turnRate: 0.85,        // rad/s at full bank
  pitchRate: 26,         // m/s of climb change per second of pitch input
  maxClimb: 34,
  boostDrain: 2.6,       // extra fuel per second while boosting
  fuelBurn: 0.55,        // fuel units per second at cruise
  gravitySink: 9.5,      // sink rate when stalled
};

export const DIFFICULTIES = [
  { id: 'cadet',   label: 'CADET',   fuel: 150, hull: 130, storm: 0.45, scoreMul: 1,
    blurb: 'Gentle storm, deep tanks. Learn the islands.' },
  { id: 'pilot',   label: 'PILOT',   fuel: 115, hull: 100, storm: 0.8,  scoreMul: 2,
    blurb: 'The real dusk storm. Fuel is a decision.' },
  { id: 'stormace', label: 'STORM ACE', fuel: 92, hull: 78, storm: 1.25, scoreMul: 3,
    blurb: 'Lightning, crosswind, thin hull. For heroes.' },
];

export const CONTROLS_TEXT = [
  ['W / S or Shift / Ctrl', 'throttle up / down'],
  ['Arrow keys or A D', 'bank, climb, dive'],
  ['Mouse', 'steer toward pointer (hold button)'],
  ['Space', 'drop supply crate'],
  ['B', 'boost (burns fuel)'],
  ['X', 'air brake'],
  ['C', 'chase / cockpit camera'],
  ['H', 'help overlay'],
  ['P', 'pause'],
  ['M', 'mute sound'],
  ['R', 'restart sortie'],
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(heading) {
  const d = Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
export function compassPoint(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(deg / 45) % 8];
}
// Deterministic PRNG so the archipelago is identical every sortie.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The volcanic archipelago: islands, the caldera, harbour town, runway, ships,
// stone spires and storm cells. Everything is placed once, deterministically.
import { WORLD_SIZE, seededRandom } from './config.js';

export const VOLCANO = { x: 3350, z: 3450, radius: 780, peak: 430, crater: 150 };
export const HARBOUR = { x: 1250, z: 1150 };                 // town + runway island
export const RUNWAY = { x: 1250, z: 1180, heading: 0.5, length: 600, width: 88 };
export const LIGHTHOUSE = { x: 820, z: 1620 };

const ISLAND_DEFS = [
  { x: 1250, z: 1150, r: 620, h: 46, name: 'Port Ember', town: true },
  { x: 3350, z: 3450, r: 980, h: 430, name: 'Mount Caldera', volcano: true },
  { x: 900,  z: 3300, r: 520, h: 88, name: 'Lantern Isle', village: true },
  { x: 2400, z: 1900, r: 430, h: 64, name: 'Gull Rock' },
  { x: 4200, z: 1300, r: 560, h: 102, name: 'Sister Peak', village: true },
  { x: 1900, z: 4300, r: 600, h: 120, name: 'Rainshadow Isle', village: true },
  { x: 4400, z: 4400, r: 470, h: 74, name: 'Far Shoal' },
  { x: 600,  z: 600,  r: 380, h: 52, name: 'South Cay' },
  { x: 2750, z: 800,  r: 360, h: 58, name: 'Turtle Cay' },
  { x: 4650, z: 2700, r: 420, h: 96, name: 'East Watch' },
];

export function buildWorld() {
  const rnd = seededRandom(20261219);
  const islands = ISLAND_DEFS.map((d) => ({ ...d, wobble: 0.75 + rnd() * 0.5, seed: rnd() * 100 }));
  const trees = [];
  const houses = [];
  for (const isl of islands) {
    const treeCount = isl.volcano ? 60 : 130;
    for (let i = 0; i < treeCount; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * isl.r * 0.82;
      const x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
      if (isl.town && Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 340) continue;
      trees.push({ x, z, s: 0.7 + rnd() * 0.9, hue: rnd() });
    }
    if (isl.town || isl.village) {
      const n = isl.town ? 46 : 16;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, rr = (0.25 + rnd() * 0.55) * isl.r;
        const x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
        if (isl.town && Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 300) continue;
        houses.push({ x, z, w: 26 + rnd() * 30, h: 16 + rnd() * 26, rot: rnd() * Math.PI, lit: rnd() });
      }
    }
  }
  const ships = [
    { x: 1750, z: 1500, heading: 0.9, speed: 6, name: 'MV Kestrel' },
    { x: 2900, z: 2650, heading: 2.6, speed: 4, name: 'SS Brine' },
    { x: 1100, z: 2500, heading: -0.4, speed: 5, name: 'FV Lantern' },
    { x: 3950, z: 2050, heading: 1.8, speed: 7, name: 'MV Ashfall' },
  ];
  const spires = [];
  for (let i = 0; i < 26; i++) {
    const x = 350 + rnd() * (WORLD_SIZE - 700), z = 350 + rnd() * (WORLD_SIZE - 700);
    if (islands.some((isl) => Math.hypot(x - isl.x, z - isl.z) < isl.r * 0.95)) continue;
    spires.push({ x, z, h: 70 + rnd() * 150, r: 26 + rnd() * 30 });
  }
  const stormCells = [
    { x: 2300, z: 3100, r: 620 }, { x: 3900, z: 3600, r: 560 },
    { x: 1500, z: 2100, r: 480 }, { x: 3300, z: 1100, r: 520 },
  ];
  const birds = [];
  for (let i = 0; i < 22; i++) {
    birds.push({ x: rnd() * WORLD_SIZE, z: rnd() * WORLD_SIZE, alt: 120 + rnd() * 160,
                 heading: rnd() * Math.PI * 2, speed: 9 + rnd() * 7, phase: rnd() * 9 });
  }
  return { islands, trees, houses, ships, spires, stormCells, birds };
}

// Terrain height under a point: smooth island cones, volcano with a crater dip.
export function terrainHeight(world, x, z) {
  let h = 0;
  for (const isl of world.islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d > isl.r) continue;
    const t = 1 - d / isl.r;
    let height = isl.h * t * t * (3 - 2 * t);
    if (isl.volcano && d < VOLCANO.crater) {
      const dip = 1 - d / VOLCANO.crater;
      height -= 130 * dip * dip;                       // the caldera bowl
    }
    if (height > h) h = height;
  }
  return h;
}

export function nearestIslandName(world, x, z) {
  let best = null, bestD = 1e9;
  for (const isl of world.islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestD) { bestD = d; best = isl; }
  }
  return bestD < best.r + 500 ? best.name : 'Open Sea';
}

export function insideStorm(world, x, z) {
  return world.stormCells.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
}

// Distance from a point to the runway centreline segment, and along-track position.
export function runwayRelation(x, z) {
  const dx = Math.sin(RUNWAY.heading), dz = Math.cos(RUNWAY.heading);
  const px = x - RUNWAY.x, pz = z - RUNWAY.z;
  const along = px * dx + pz * dz;
  const across = px * dz - pz * dx;
  return { along, across, onStrip: Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width };
}

export function updateWorld(world, dt, time) {
  for (const ship of world.ships) {
    ship.x += Math.sin(ship.heading) * ship.speed * dt;
    ship.z += Math.cos(ship.heading) * ship.speed * dt;
    if (ship.x < 200 || ship.x > WORLD_SIZE - 200) ship.heading = -ship.heading;
    if (ship.z < 200 || ship.z > WORLD_SIZE - 200) ship.heading = Math.PI - ship.heading;
  }
  for (const bird of world.birds) {
    bird.heading += Math.sin(time * 0.4 + bird.phase) * 0.25 * dt;
    bird.x += Math.sin(bird.heading) * bird.speed * dt;
    bird.z += Math.cos(bird.heading) * bird.speed * dt;
    if (bird.x < 0) bird.x += WORLD_SIZE; if (bird.x > WORLD_SIZE) bird.x -= WORLD_SIZE;
    if (bird.z < 0) bird.z += WORLD_SIZE; if (bird.z > WORLD_SIZE) bird.z -= WORLD_SIZE;
  }
}

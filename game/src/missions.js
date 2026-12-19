// The rescue sortie: a chain of unlike missions over the archipelago —
// ring run, beacon rescue, harbour delivery, supply drop, caldera ring.
import { VOLCANO, HARBOUR, RUNWAY } from './world.js';

export function buildMissions() {
  return [
    { kind: 'ring', title: 'RING RUN', place: 'Gull Rock gate',
      brief: 'Thread the gold ring over Gull Rock to prove the storm route.',
      x: 2400, z: 2050, alt: 185, radius: 95, points: 300 },
    { kind: 'ring', title: 'RING RUN', place: 'Lantern Isle gate',
      brief: 'Second gate, low over Lantern Isle village lights.',
      x: 1050, z: 3150, alt: 150, radius: 90, points: 300 },
    { kind: 'rescue', title: 'RESCUE', place: 'Fishing boat FV Lantern',
      brief: 'A survivor waves from a raft. Fly low and slow over the beacon to winch them up.',
      x: 1500, z: 2620, alt: 42, radius: 150, points: 600 },
    { kind: 'deliver', title: 'DELIVER', place: 'Port Ember runway',
      brief: 'Bring your survivor home. Land on the lit runway at Port Ember.',
      x: RUNWAY.x, z: RUNWAY.z, alt: 46, radius: 320, points: 700 },
    { kind: 'drop', title: 'SUPPLY DROP', place: 'Rainshadow village',
      brief: 'Rainshadow is cut off. Press SPACE to drop a crate over the village marker.',
      x: 1900, z: 4300, alt: 210, radius: 240, points: 550 },
    { kind: 'ring', title: 'RING RUN', place: 'Sister Peak gate',
      brief: 'Climb east: thread the ring beside Sister Peak in the crosswind.',
      x: 4200, z: 1500, alt: 265, radius: 88, points: 400 },
    { kind: 'rescue', title: 'RESCUE', place: 'East Watch reef',
      brief: 'A lighthouse keeper is stranded on the reef. Low and slow over the beacon.',
      x: 4520, z: 2520, alt: 48, radius: 150, points: 650 },
    { kind: 'deliver', title: 'DELIVER', place: 'Port Ember runway',
      brief: 'Home again — land at Port Ember, refuel, repair, breathe.',
      x: RUNWAY.x, z: RUNWAY.z, alt: 46, radius: 320, points: 700 },
    { kind: 'caldera', title: 'CALDERA RING', place: 'Mount Caldera crater',
      brief: 'The final gate hangs over the erupting crater. Thread it and come home a legend.',
      x: VOLCANO.x, z: VOLCANO.z, alt: 468, radius: 105, points: 1200 },
    { kind: 'deliver', title: 'HOME', place: 'Port Ember runway',
      brief: 'One last landing at Port Ember to finish the sortie.',
      x: RUNWAY.x, z: RUNWAY.z, alt: 46, radius: 320, points: 800 },
  ];
}

export function missionDistance(plane, mission) {
  return Math.hypot(plane.x - mission.x, plane.z - mission.z);
}

export function bearingTo(plane, mission) {
  return Math.atan2(mission.x - plane.x, mission.z - plane.z);
}

// Returns 'complete' when the current mission's condition is met this frame.
// crateLanded: {x,z} of a crate that just hit the ground, or null.
export function checkMission(plane, mission, crateLanded) {
  const dist = missionDistance(plane, mission);
  const altErr = Math.abs(plane.alt - mission.alt);
  switch (mission.kind) {
    case 'ring':
    case 'caldera':
      return dist < mission.radius && altErr < 78 ? 'complete' : null;
    case 'rescue':
      return dist < mission.radius && plane.alt < 95 && plane.speed < 62 ? 'complete' : null;
    case 'deliver':
      return plane.landed && dist < mission.radius ? 'complete' : null;
    case 'drop':
      if (!crateLanded) return null;
      return Math.hypot(crateLanded.x - mission.x, crateLanded.z - mission.z) < mission.radius
        ? 'complete' : 'missed';
    default:
      return null;
  }
}

export function missionHint(plane, mission) {
  const dist = Math.round(missionDistance(plane, mission));
  const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`;
  switch (mission.kind) {
    case 'ring': return `Gate ${distText} · hold ${mission.alt} m`;
    case 'caldera': return `Crater gate ${distText} · climb to ${mission.alt} m`;
    case 'rescue': return `Beacon ${distText} · below 95 m, under 62 m/s`;
    case 'deliver': return `Runway ${distText} · land slow on the lights`;
    case 'drop': return `Village ${distText} · SPACE drops a crate`;
    default: return distText;
  }
}

export const HARBOUR_POINT = HARBOUR;

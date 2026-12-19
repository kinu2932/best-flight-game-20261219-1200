// The rescue seaplane: throttle, lift, stall, bank turns, storm turbulence,
// fuel burn, hull damage, water/terrain contact and runway landings.
import { FLIGHT, CEILING, WORLD_SIZE, clamp, wrapAngle } from './config.js';
import { terrainHeight, insideStorm, runwayRelation } from './world.js';

export function createPlane(difficulty) {
  return {
    x: 1250, z: 620, alt: 210, heading: 0.5, speed: 58,
    throttle: FLIGHT.cruiseThrottle, climb: 0, bank: 0, pitchVis: 0,
    fuel: difficulty.fuel, fuelMax: difficulty.fuel,
    hull: difficulty.hull, hullMax: difficulty.hull,
    boost: false, brake: false, stalled: false, engineOn: true,
    carrying: 0, crates: 3, landed: false, propAngle: 0, shake: 0,
    damageFlash: 0, groundEffect: 0,
  };
}

export function resetPlaneForTakeoff(plane) {
  plane.x = 1250; plane.z = 620; plane.alt = 210; plane.heading = 0.5;
  plane.speed = 58; plane.throttle = FLIGHT.cruiseThrottle; plane.climb = 0; plane.bank = 0;
}

// input: {throttleDelta, bankInput, pitchInput, boost, brake}
// events: callbacks {onDamage(amount, why), onSplash(), onTouchdown(kind)}
export function updatePlane(plane, world, input, dt, time, stormStrength, events) {
  if (input.throttleDelta) plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  plane.boost = !!input.boost && plane.fuel > 0;
  plane.brake = !!input.brake;

  const targetBank = clamp(input.bankInput, -1, 1);
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 4.2);
  const turnAuthority = clamp(plane.speed / 55, 0.25, 1.15);
  plane.heading = wrapAngle(plane.heading + plane.bank * FLIGHT.turnRate * turnAuthority * dt);

  // Speed chases throttle; climbing trades speed, diving gains it, brake dumps it.
  const enginePower = plane.fuel > 0 ? plane.throttle : 0;
  let targetSpeed = 14 + enginePower * (FLIGHT.maxSpeed - 14) + (plane.boost ? 26 : 0);
  if (plane.brake) targetSpeed = Math.min(targetSpeed, 34);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.speed = clamp(plane.speed - plane.climb * dt * 0.16, 8, 128);

  plane.stalled = plane.speed < FLIGHT.stallSpeed && plane.alt > terrainHeight(world, plane.x, plane.z) + 6;
  const pitchInput = clamp(input.pitchInput, -1, 1);
  let targetClimb = pitchInput * FLIGHT.maxClimb * clamp(plane.speed / 60, 0.3, 1.1);
  if (plane.stalled) targetClimb = -FLIGHT.gravitySink - (FLIGHT.stallSpeed - plane.speed) * 0.55;
  if (plane.fuel <= 0) targetClimb = Math.min(targetClimb, -4.5);   // glide, engine dead
  plane.climb += (targetClimb - plane.climb) * Math.min(1, dt * 2.6);
  plane.pitchVis += ((plane.stalled ? -0.5 : pitchInput * 0.55 + plane.climb / 90) - plane.pitchVis) * Math.min(1, dt * 5);

  // Storm turbulence: stronger inside cells, shakes the airframe and the camera.
  const inStorm = insideStorm(world, plane.x, plane.z);
  const turb = stormStrength * (inStorm ? 1 : 0.28);
  plane.shake = turb * (0.5 + 0.5 * Math.sin(time * 13.7));
  const gustX = Math.sin(time * 1.9 + plane.z * 0.004) * 7 * turb;
  const gustZ = Math.cos(time * 1.6 + plane.x * 0.004) * 7 * turb;
  plane.alt += (plane.climb + Math.sin(time * 7.3) * 2.6 * turb) * dt;
  plane.alt = clamp(plane.alt, 0, CEILING);

  plane.x += (Math.sin(plane.heading) * plane.speed + gustX) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed + gustZ) * dt;
  plane.x = clamp(plane.x, 60, WORLD_SIZE - 60);
  plane.z = clamp(plane.z, 60, WORLD_SIZE - 60);
  plane.propAngle += dt * (6 + enginePower * 55 + (plane.boost ? 22 : 0));

  // Fuel: cruise burn, boost gulps, idle sips. Landing refills (missions.js).
  if (plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - dt * (0.12 + plane.throttle * FLIGHT.fuelBurn + (plane.boost ? FLIGHT.boostDrain : 0)));
  }
  plane.engineOn = plane.fuel > 0;
  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.2);

  handleGroundContact(plane, world, dt, events);
  handleSpireCollisions(plane, world, events);
  return { inStorm, turbulence: turb };
}

function handleGroundContact(plane, world, dt, events) {
  const ground = terrainHeight(world, plane.x, plane.z);
  const rel = runwayRelation(plane.x, plane.z);
  plane.groundEffect = clamp(1 - (plane.alt - ground) / 60, 0, 1);
  plane.landed = false;
  if (plane.alt > ground + 4.5) return;   // float height: contact begins a few metres up

  const gentle = plane.climb > -11 && Math.abs(plane.bank) < 0.55;
  if (rel.onStrip && ground > 4) {
    plane.alt = ground + 2;
    if (plane.speed < 46 && gentle) {
      plane.landed = true;
      plane.climb = Math.max(plane.climb, 0);
      plane.speed = Math.max(plane.speed - dt * (plane.throttle < 0.3 ? 44 : 20), 0);
      if (plane.throttle > 0.72 && plane.speed > 40) plane.alt = ground + 4; // roll into takeoff
      events.onTouchdown('runway');
    } else if (plane.speed >= 46) {
      plane.climb = Math.abs(plane.climb) * 0.35 + 3;   // bounce off the strip
      events.onTouchdown('bounce');
    } else {
      hurt(plane, 16, 'Hard arrival on the strip', events);
      plane.climb = 5;
    }
    return;
  }
  if (ground <= 1) {
    // Open water: a seaplane may skim or settle, fast contact hurts.
    plane.alt = 2;
    if (plane.speed < 40 && gentle) {
      plane.landed = true;
      plane.speed = Math.max(plane.speed - dt * 18, 0);
      plane.climb = Math.max(plane.climb, 0);
      events.onTouchdown('water');
    } else {
      hurt(plane, plane.speed * 0.32, 'Slammed into the swell', events);
      plane.climb = 9; plane.speed *= 0.72;
      events.onSplash();
    }
    return;
  }
  // Terrain strike.
  plane.alt = ground + 3;
  hurt(plane, 14 + plane.speed * 0.3 + Math.max(0, -plane.climb) * 1.4, 'Terrain strike', events);
  plane.climb = 13; plane.speed *= 0.68;
  events.onTouchdown('terrain');
}

function handleSpireCollisions(plane, world, events) {
  for (const spire of world.spires) {
    if (plane.alt > spire.h) continue;
    const d = Math.hypot(plane.x - spire.x, plane.z - spire.z);
    if (d < spire.r + 14) {
      hurt(plane, 18, 'Clipped a stone spire', events);
      const push = Math.atan2(plane.x - spire.x, plane.z - spire.z);
      plane.x += Math.sin(push) * 46; plane.z += Math.cos(push) * 46;
      plane.speed *= 0.7; plane.climb = Math.max(plane.climb, 8);
    }
  }
}

let lastHurtAt = -10;
export function hurt(plane, amount, why, events, time = performance.now() / 1000) {
  if (time - lastHurtAt < 0.9) return;      // one blow per moment, not per frame
  lastHurtAt = time;
  plane.hull = Math.max(0, plane.hull - amount);
  plane.damageFlash = 1;
  events.onDamage(Math.round(amount), why);
}

export function refuelAndRepair(plane, dt) {
  const before = plane.fuel;
  plane.fuel = Math.min(plane.fuelMax, plane.fuel + dt * 26);
  plane.hull = Math.min(plane.hullMax, plane.hull + dt * 9);
  plane.crates = 3;
  return plane.fuel > before + 0.01;
}

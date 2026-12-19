// STORMWING RESCUE — game state machine and main loop.
// Title -> flying the mission chain -> win/loss, with pause, help, camera
// toggle, supply crates, particles, lightning and deterministic demo scenes
// (?scene=cover|title|caldera|rescue|win|loss) used for screenshots.
import { VIEW_W, VIEW_H, DIFFICULTIES, clamp, wrapAngle } from './config.js';
import { buildWorld, updateWorld, terrainHeight, VOLCANO, RUNWAY } from './world.js';
import { createPlane, updatePlane, refuelAndRepair } from './plane.js';
import { buildMissions, checkMission } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld } from './render.js';
import { drawHud, drawTitleScreen, drawHelpOverlay, drawPauseScreen, drawEndScreen } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const params = new URLSearchParams(location.search);
const scene = params.get('scene');

const game = {
  state: 'title',               // title | flying | paused | help | won | lost
  world: buildWorld(),
  difficulties: DIFFICULTIES,
  difficultyIndex: 1,
  difficulty: DIFFICULTIES[1],
  plane: null,
  missions: buildMissions(),
  missionIndex: 0,
  score: 0, combo: 1, bestCombo: 1, level: 1,
  elapsed: 0, missionsDone: 0, survivorsDelivered: 0, gatesThreaded: 0,
  camera: 'chase',
  particles: [], cratesFalling: [],
  banner: null, toast: null, toastUntil: 0,
  lightning: 0, boltSeed: 7, nextBoltAt: 4,
  stormNow: false, loseReason: '',
  stallBeepAt: 0, lastComboAt: -99,
};
game.plane = createPlane(game.difficulty);
window.STORMWING = game;        // handy for play-testing in devtools

const input = createInput(canvas, onTap);

function startSortie() {
  game.difficulty = DIFFICULTIES[game.difficultyIndex];
  game.plane = createPlane(game.difficulty);
  game.missions = buildMissions();
  game.missionIndex = 0;
  game.score = 0; game.combo = 1; game.bestCombo = 1; game.level = 1;
  game.elapsed = 0; game.missionsDone = 0;
  game.survivorsDelivered = 0; game.gatesThreaded = 0;
  game.particles = []; game.cratesFalling = [];
  game.state = 'flying';
  audio.start();
  showBanner('RESCUE SORTIE', 'Thread the Gull Rock gate — follow the gold arrow');
  showToast('W/S throttle · arrows fly · H handbook', '#eafff2');
}

function showBanner(title, sub, duration = 3.2) {
  game.banner = { title, sub, since: performance.now() / 1000, duration };
}
function showToast(text, color) {
  game.toast = { text, color };
  game.toastUntil = performance.now() / 1000 + 3.4;
}

function onTap(code) {
  if (code === 'KeyM') {
    const muted = audio.toggleMute();
    showToast(muted ? '🔇 Sound muted' : '🔊 Sound on', '#eafff2');
    return;
  }
  if (game.state === 'title') {
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      game.difficultyIndex = Number(code.slice(-1)) - 1;
      audio.start(); audio.click();
    } else if (code === 'Enter' || code === 'Space' || code === 'MouseDown') {
      startSortie();
    }
    return;
  }
  if (game.state === 'won' || game.state === 'lost') {
    if (code === 'Enter' || code === 'KeyR') startSortie();
    if (code === 'KeyT') game.state = 'title';
    return;
  }
  if (code === 'KeyH' || code === 'Escape') {
    game.state = game.state === 'help' ? 'flying' : 'help';
    return;
  }
  if (game.state === 'help') return;
  if (code === 'KeyP') {
    game.state = game.state === 'paused' ? 'flying' : 'paused';
    return;
  }
  if (game.state !== 'flying') return;
  if (code === 'KeyC') {
    game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
    showToast(game.camera === 'cockpit' ? '🛩 Cockpit camera' : '🛩 Chase camera', '#eafff2');
  }
  if (code === 'Space') dropCrate();
  if (code === 'KeyR') startSortie();
}

function dropCrate() {
  const plane = game.plane;
  if (plane.crates <= 0) { showToast('📦 No crates left — land at Port Ember to reload', '#ffb347'); return; }
  if (plane.alt < 55) { showToast('📦 Too low to drop safely — climb first', '#ffb347'); return; }
  plane.crates--;
  game.cratesFalling.push({
    x: plane.x, z: plane.z, alt: plane.alt - 6,
    vx: Math.sin(plane.heading) * plane.speed * 0.55,
    vz: Math.cos(plane.heading) * plane.speed * 0.55,
    fall: 4,
  });
  audio.crateDrop();
  showToast(`📦 Crate away! (${plane.crates} left)`, '#7dd8ff');
}

const planeEvents = {
  onDamage(amount, why) {
    audio.damage();
    game.combo = 1;
    showToast(`💥 ${why} — hull -${amount}`, '#ff8a8a');
    burst(game.plane.x, game.plane.z, game.plane.alt, 16, ['#ffb347', '#ff5a1f', '#8a8a8a'], 26, 4);
  },
  onSplash() {
    burst(game.plane.x, game.plane.z, 6, 42, ['#bfe8ef', '#ffffff', '#7dd8ff'], 34, 5);
  },
  onTouchdown(kind) {
    if (kind === 'runway' || kind === 'water') audio.touchdown();
    if (kind === 'terrain') burst(game.plane.x, game.plane.z, game.plane.alt, 24, ['#c9a86a', '#8a6d4a'], 30, 5);
  },
};

function burst(x, z, alt, count, colors, spread, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = Math.random() * spread;
    game.particles.push({
      x, z, alt, vx: Math.sin(a) * v, vz: Math.cos(a) * v,
      valt: Math.random() * 22 - 4, life: 0.9 + Math.random() * 0.9, maxLife: 1.8,
      color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.8), grow: true,
    });
  }
  if (game.particles.length > 700) game.particles.splice(0, game.particles.length - 700);
}

function completeMission(mission, time) {
  const gained = mission.points * game.combo * game.difficulty.scoreMul;
  game.score += gained;
  game.missionsDone++;
  game.combo = Math.min(8, game.combo + 1);
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.lastComboAt = time;
  game.level = 1 + Math.floor(game.missionsDone / 3);

  if (mission.kind === 'ring') {
    game.gatesThreaded++;
    audio.ringChime(game.combo);
    showBanner('GATE THREADED!', `+${gained} · combo x${game.combo}`);
    burst(mission.x, mission.z, mission.alt, 46, ['#ffd23f', '#fff3c4', '#ff8c42'], 40, 5);
  } else if (mission.kind === 'caldera') {
    game.gatesThreaded++;
    audio.ringChime(6); audio.thunder();
    showBanner('CALDERA RING!', `+${gained} · the crater roars below you`, 4.2);
    burst(mission.x, mission.z, mission.alt, 90, ['#ffd23f', '#ff5a1f', '#fff3c4'], 55, 6);
    game.lightning = 1; game.boltSeed = Math.floor(Math.random() * 9999);
  } else if (mission.kind === 'rescue') {
    game.plane.carrying++;
    audio.rescueWinch();
    showBanner('SURVIVOR ABOARD!', `+${gained} · bring them home to Port Ember`);
    burst(mission.x, mission.z, 30, 36, ['#7dff9a', '#ffffff', '#ffd23f'], 30, 5);
  } else if (mission.kind === 'deliver') {
    if (game.plane.carrying > 0) {
      game.survivorsDelivered += game.plane.carrying;
      game.plane.carrying = 0;
    }
    audio.fanfare();
    showBanner('HOME SAFE!', `+${gained} · refuelling + repairs on the strip`);
  } else if (mission.kind === 'drop') {
    audio.crateLanded(true);
    showBanner('SUPPLIES DELIVERED!', `+${gained} · Rainshadow waves back`);
    burst(mission.x, mission.z, 130, 40, ['#7dd8ff', '#ffffff', '#ffd23f'], 34, 5);
  }
  game.missionIndex++;
  if (game.missionIndex >= game.missions.length) {
    game.state = 'won';
    game.score += Math.round(game.plane.fuel * 4 + game.plane.hull * 6) * game.difficulty.scoreMul;
    audio.fanfare();
  } else {
    const next = game.missions[game.missionIndex];
    showToast(`▶ Next: ${next.title} — ${next.place}`, '#ffd23f');
  }
}

function loseSortie(reason) {
  game.state = 'lost';
  game.loseReason = reason;
  audio.dirge();
  burst(game.plane.x, game.plane.z, game.plane.alt, 70, ['#ff5a1f', '#ffd23f', '#555555'], 46, 7);
}

function updateFlying(dt, time) {
  game.elapsed += dt;
  const sample = input.sampleFlightInput();
  const result = updatePlane(game.plane, game.world, sample, dt, time,
    game.difficulty.storm, planeEvents);
  game.stormNow = result.inStorm;
  updateWorld(game.world, dt, time);
  updateCrates(dt, time);
  updateParticles(dt);
  updateAmbience(dt, time);

  const plane = game.plane;
  if (plane.landed && Math.hypot(plane.x - RUNWAY.x, plane.z - RUNWAY.z) < 380) {
    if (refuelAndRepair(plane, dt)) showToast('⛽ Refuelling · 🛡 repairing · 📦 crates reloaded', '#7dff9a');
  }
  if (plane.stalled && time > game.stallBeepAt) {
    audio.stallAlarm();
    game.stallBeepAt = time + 0.85;
  }
  if (time - game.lastComboAt > 26 && game.combo > 1) game.combo = 1;

  const mission = game.missions[game.missionIndex];
  if (mission && checkMission(plane, mission, null) === 'complete') {
    completeMission(mission, time);
    return;
  }
  if (plane.hull <= 0) { loseSortie('The hull gave out over the storm sea.'); return; }
  if (plane.fuel <= 0 && plane.landed) {
    loseSortie('Out of fuel, down on the water, waiting for a tow.');
  }
}

function updateCrates(dt, time) {
  const mission = game.missions[game.missionIndex];
  for (let i = game.cratesFalling.length - 1; i >= 0; i--) {
    const crate = game.cratesFalling[i];
    crate.fall = Math.min(26, crate.fall + dt * 16);
    crate.alt -= crate.fall * dt;
    crate.x += crate.vx * dt; crate.z += crate.vz * dt;
    crate.vx *= (1 - dt * 0.7); crate.vz *= (1 - dt * 0.7);
    const ground = Math.max(0, terrainHeight(game.world, crate.x, crate.z));
    if (crate.alt <= ground + 2) {
      game.cratesFalling.splice(i, 1);
      burst(crate.x, crate.z, ground + 8, 20, ['#ffffff', '#7dd8ff'], 20, 4);
      if (mission && mission.kind === 'drop') {
        const verdict = checkMission(game.plane, mission, crate);
        if (verdict === 'complete') completeMission(mission, time);
        else {
          audio.crateLanded(false);
          game.combo = 1;
          showToast('📦 Crate missed the village — drop again over the marker', '#ffb347');
        }
      } else {
        audio.crateLanded(false);
        showToast('📦 Crate splashed down', '#7dd8ff');
      }
    }
  }
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) { game.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.z += p.vz * dt; p.alt += p.valt * dt;
    p.valt -= dt * 9;
  }
  // Engine exhaust + wingtip vapour in the wet storm air.
  const plane = game.plane;
  if (game.state === 'flying' && Math.random() < 0.75) {
    const back = 26;
    game.particles.push({
      x: plane.x - Math.sin(plane.heading) * back, z: plane.z - Math.cos(plane.heading) * back,
      alt: plane.alt - 2, vx: -Math.sin(plane.heading) * 12, vz: -Math.cos(plane.heading) * 12,
      valt: -2, life: 0.8, maxLife: 0.8,
      color: plane.boost ? '#ffd23f' : 'rgba(220,230,240,0.8)', size: plane.boost ? 6 : 4, grow: true,
    });
  }
  // Caldera embers rise whether you are near or not.
  if (Math.random() < 0.6) {
    game.particles.push({
      x: VOLCANO.x + (Math.random() - 0.5) * 190, z: VOLCANO.z + (Math.random() - 0.5) * 190,
      alt: 330 + Math.random() * 40, vx: 14 + Math.random() * 18, vz: (Math.random() - 0.5) * 10,
      valt: 26 + Math.random() * 30, life: 2.4, maxLife: 2.4,
      color: Math.random() < 0.5 ? '#ff5a1f' : '#ffd23f', size: 5, grow: false,
    });
  }
}

function updateAmbience(dt, time) {
  game.lightning = Math.max(0, game.lightning - dt * 3.4);
  if (time > game.nextBoltAt) {
    game.lightning = 0.85 + Math.random() * 0.15;
    game.boltSeed = Math.floor(Math.random() * 99999);
    game.nextBoltAt = time + 3.5 + Math.random() * 7 / game.difficulty.storm;
    if (game.state === 'flying') setTimeout(() => audio.thunder(), 260);
  }
  audio.updateEngine(game.plane.throttle, game.plane.speed, game.state === 'flying');
  if (game.banner && time - game.banner.since > game.banner.duration) game.banner = null;
  if (game.toast && time > game.toastUntil) game.toast = null;
}

// Title backdrop: the seaplane cruises itself over the harbour at dusk.
function updateTitleBackdrop(dt, time) {
  const plane = game.plane;
  const targetHeading = Math.atan2(2600 - plane.x, 2700 - plane.z);
  plane.heading += clamp(wrapAngle(targetHeading - plane.heading), -dt * 0.24, dt * 0.24);
  plane.bank = clamp(wrapAngle(targetHeading - plane.heading) * 1.6, -0.55, 0.55);
  plane.x += Math.sin(plane.heading) * 46 * dt;
  plane.z += Math.cos(plane.heading) * 46 * dt;
  plane.alt = 255 + Math.sin(time * 0.5) * 26;
  plane.speed = 64; plane.throttle = 0.66;
  plane.propAngle += dt * 42;
  plane.pitchVis = Math.sin(time * 0.5) * 0.12;
  if (plane.x > 4300 || plane.z > 4300 || plane.x < 500 || plane.z < 500) {
    plane.x = 950; plane.z = 780; plane.heading = 0.72;
  }
  updateWorld(game.world, dt, time);
  updateParticles(dt);
  updateAmbience(dt, time);
}

// Deterministic scenes for screenshots: real renders, posed by query param.
function applyScene(name) {
  const plane = game.plane;
  game.difficulty = DIFFICULTIES[1];
  if (name === 'title') {
    game.state = 'title';
    plane.x = 980; plane.z = 820; plane.alt = 250; plane.heading = 0.72; plane.bank = 0.3;
    return;
  }
  game.state = 'flying';
  game.score = 2450; game.combo = 3; game.bestCombo = 3; game.elapsed = 187;
  game.missionsDone = 2; game.level = 1;
  if (name === 'cover') {
    plane.x = 2320; plane.z = 2320; plane.alt = 338; plane.heading = 0.735;
    plane.speed = 71; plane.throttle = 0.78; plane.bank = 0.34; plane.pitchVis = 0.16;
    plane.fuel = 86; plane.hull = 92; plane.carrying = 1;
    game.missionIndex = 8;                       // caldera gate ahead, volcano beyond
    game.missions[8] = { ...game.missions[8], x: 2830, z: 2890, alt: 372, title: 'CALDERA RING' };
    showBanner('RESCUE SORTIE', 'Survivor aboard — thread the gate, dodge the storm', 999);
  } else if (name === 'caldera') {
    plane.x = 2760; plane.z = 2800; plane.alt = 458; plane.heading = 0.74;
    plane.speed = 78; plane.throttle = 0.86; plane.bank = -0.28; plane.pitchVis = 0.22;
    plane.fuel = 54; plane.hull = 81; plane.boost = true;
    game.missionIndex = 8; game.combo = 5; game.score = 6120; game.missionsDone = 8; game.level = 3;
    showBanner('CALDERA RING!', '+6000 · the crater roars below you', 999);
    burst(VOLCANO.x, VOLCANO.z, 400, 70, ['#ffd23f', '#ff5a1f', '#fff3c4'], 52, 6);
    game.lightning = 0.55; game.boltSeed = 12345;
  } else if (name === 'rescue') {
    plane.x = 2080; plane.z = 620; plane.alt = 305; plane.heading = -0.95;
    plane.speed = 44; plane.throttle = 0.42; plane.bank = 0.18; plane.pitchVis = -0.14;
    plane.fuel = 63; plane.hull = 88; plane.carrying = 1;
    game.missionIndex = 3; game.score = 3380; game.missionsDone = 3;
    showBanner('SURVIVOR ABOARD!', 'Final approach — land on the lit runway', 999);
  } else if (name === 'win' || name === 'loss') {
    plane.x = 2100; plane.z = 2100; plane.alt = 290; plane.heading = 0.7; plane.bank = 0.25;
    game.missionIndex = 9; game.missionsDone = name === 'win' ? 10 : 6;
    game.survivorsDelivered = 2; game.gatesThreaded = 4; game.bestCombo = 6;
    game.score = name === 'win' ? 9840 : 4210;
    game.state = name === 'win' ? 'won' : 'lost';
    game.loseReason = 'The hull gave out over the storm sea.';
  }
  if (game.banner) game.banner.since = performance.now() / 1000 - 0.6;
  game.toast = null;
}
if (scene) applyScene(scene);

let lastMs = performance.now();
function frame(nowMs) {
  const dt = clamp((nowMs - lastMs) / 1000, 0, 0.05);
  lastMs = nowMs;
  const time = nowMs / 1000;
  if (scene) {
    // Posed screenshot scenes: gentle prop/particle life, no state drift.
    game.plane.propAngle += dt * 46;
    updateWorld(game.world, dt, time);
    updateParticles(dt);
    game.lightning = Math.max(0, game.lightning - dt * 0.25);
  } else if (game.state === 'flying') {
    updateFlying(dt, time);
  } else if (game.state === 'title') {
    updateTitleBackdrop(dt, time);
  } else {
    updateAmbience(dt, time);
  }
  renderWorld(ctx, game, time);
  if (game.state === 'title') drawTitleScreen(ctx, game, time);
  else {
    drawHud(ctx, game, time);
    if (game.state === 'help') drawHelpOverlay(ctx);
    if (game.state === 'paused') drawPauseScreen(ctx);
    if (game.state === 'won') drawEndScreen(ctx, game, true);
    if (game.state === 'lost') drawEndScreen(ctx, game, false);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { game, VIEW_W, VIEW_H };
